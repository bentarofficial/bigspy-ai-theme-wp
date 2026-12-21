// Run against tools/playground-page.cjs with the local port as argument.
const assert = require('node:assert/strict');
const { chromium } = require('../lib/env.cjs').playwright();

(async () => {
	const base = 'http://127.0.0.1:' + Number(process.argv[2] || 9418);
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		const page = await browser.newPage();
		await page.route('**/*', r => r.request().url().startsWith(base + '/') ? r.continue() : r.abort());
		const go = path => page.goto(base + path, { waitUntil: 'domcontentloaded' });
		await go('/?bst_autologin=1');
		await go('/wp-admin/post-new.php');
		await page.waitForFunction(() => window.wp?.blocks?.getBlockType('bst/testimonial'));
		const source = 'https://example.org/review?id=1&lang=vi';
		const cases = [
			{},
			{ reviewUrl: source, reviewDate: '2024-02-29' },
			{ reviewUrl: source, reviewDate: '2025-02-29' },
			{ reviewUrl: 'http://example.org/', reviewDate: '2024-02-29' },
			{ reviewUrl: 'https://bad_host.example/' }
		];
		const id = await page.evaluate(async cases => {
			const blocks = cases.map(attrs => wp.blocks.createBlock('bst/testimonial', { text: 'Review', name: 'Author', ...attrs }));
			const post = await wp.apiFetch({ path: '/wp/v2/pages', method: 'POST',
				data: { title: 'Reviews', status: 'publish', content: wp.blocks.serialize(blocks) } });
			return post.id;
		}, cases);
		await go('/wp-admin/post.php?post=' + id + '&action=edit');
		const cards = page.frameLocator('iframe[name="editor-canvas"]').locator('.bs-testimonial__author');
		await cards.nth(cases.length - 1).waitFor({ state: 'attached', timeout: 15000 });
		const preview = await cards.evaluateAll(nodes => nodes.map(n => n.querySelector('a')?.href || null));
		await go('/?page_id=' + id);
		const output = await page.locator('.bs-testimonial__author').evaluateAll(nodes => nodes.map(n => [
			n.querySelector('a[rel~="ugc"][rel~="nofollow"]')?.href || null, n.querySelector('time')?.dateTime || null
		]));
		assert.deepEqual(output, [[null, null], [source, '2024-02-29'], [source, null], [null, null], [null, null]]);
		assert.deepEqual(preview, output.map(row => row[0]));
		console.log('OK Gutenberg and frontend testimonial sources and dates');
	} finally {
		await browser.close();
	}
})().catch(error => { console.error(error); process.exitCode = 1; });
