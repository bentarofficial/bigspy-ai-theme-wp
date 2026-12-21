// Run against tools/playground-page.cjs with the local port as argument.
const assert = require('node:assert/strict');
const { chromium } = require('../lib/env.cjs').playwright();

(async () => {
	const base = 'http://127.0.0.1:' + Number(process.argv[2] || 9418);
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		const page = await browser.newPage({ reducedMotion: 'reduce' });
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
			const group = (attrs, slider = false) => wp.blocks.createBlock('bst/review-group', { slider }, attrs.map(a =>
				wp.blocks.createBlock('bst/testimonial', { text: 'Grouped', ...a })));
			blocks.push(group([cases[1], { reviewUrl: 'https://example.org/second', rating: 2 }]),
				group([cases[1], {}]), group([{ ...cases[1], rating: 0 }]),
				group([cases[1], cases[2]], true), group([cases[1]], true));
			const post = await wp.apiFetch({ path: '/wp/v2/pages', method: 'POST',
				data: { title: 'Reviews', status: 'publish', content: wp.blocks.serialize(blocks) } });
			return post.id;
		}, cases);
		await go('/wp-admin/post.php?post=' + id + '&action=edit');
		const cards = page.frameLocator('iframe[name="editor-canvas"]').locator('.bs-testimonial:not(.bs-review-group *) .bs-testimonial__author');
		await cards.nth(cases.length - 1).waitFor({ state: 'attached', timeout: 15000 });
		const preview = await cards.evaluateAll(nodes => nodes.map(n => n.querySelector('a')?.href || null));
		const editor = page.frameLocator('iframe[name="editor-canvas"]');
		await editor.locator('.bs-review-group .components-notice').nth(1).waitFor({ state: 'attached' });
		assert.match(await editor.locator('.bs-review-group summary').first().innerText(), /3[.]5 .*2/);
		const first = editor.locator('.bs-review-group').first();
		if (await page.locator('.components-modal__screen-overlay').isVisible()) await page.keyboard.press('Escape');
		const selectGroup = () => page.evaluate(() => {
			const group = wp.data.select('core/block-editor').getBlocks().find(b => b.name === 'bst/review-group');
			wp.data.dispatch('core/block-editor').selectBlock(group.clientId);
			wp.data.dispatch('core/edit-post').openGeneralSidebar('edit-post/block');
		});
		await selectGroup();
		const toggle = page.getByLabel('Slider', { exact: true });
		for (const enabled of [true, false]) {
			await toggle.click({ timeout: 5000 });
			assert.equal(await toggle.isChecked(), enabled);
			await page.evaluate(() => wp.data.dispatch('core/editor').savePost());
			const saved = await page.evaluate(async id => {
				const post = await wp.apiFetch({ path: '/wp/v2/pages/' + id + '?context=edit' });
				const group = wp.blocks.parse(post.content.raw).find(b => b.name === 'bst/review-group');
				return [group.attributes.slider, group.innerBlocks.length];
			}, id);
			assert.deepEqual(saved, [enabled, 2]);
		}
		await first.locator(':scope > button').click({ timeout: 5000 });
		await first.locator('.bs-testimonial').nth(2).waitFor({ state: 'attached', timeout: 5000 });
		await first.locator('.components-notice').waitFor({ state: 'attached', timeout: 5000 });
		assert.equal(await first.locator('summary').count(), 0);
		await page.evaluate(() => wp.data.dispatch('core/editor').undo());
		await first.locator('summary').waitFor({ state: 'attached', timeout: 5000 });
		await go('/?page_id=' + id);
		const groups = page.locator('.bs-review-group');
		assert.equal(await groups.count(), 3);
		const group = groups.first();
		assert.equal(await groups.locator('[data-bs-slider]').count(), 1);
		const slider = groups.nth(1).locator('[data-bs-slider]');
		assert.equal(await slider.getAttribute('data-autoplay'), '0');
		const track = slider.locator('[data-bs-slider-track]');
		assert.equal(await group.locator('.bs-testimonial').count(), 2);
		assert.match(await group.locator('summary').innerText(), /3[.]5 .*2/);
		await group.locator('summary').click();
		assert.deepEqual(await group.locator('meter').evaluateAll(ms => ms.map(m => m.value)), [1, 0, 0, 1, 0]);
		for (const width of [320, 375, 480, 768, 1024, 1280, 1440, 1920]) {
			await page.setViewportSize({ width, height: 840 });
			assert.ok(await track.evaluate(t => t.scrollWidth > t.clientWidth && t.getBoundingClientRect().right <= innerWidth + 1), String(width));
			assert.ok(await group.evaluate(g => g.scrollWidth <= g.clientWidth + 1 && g.getBoundingClientRect().right <= innerWidth + 1), String(width));
		}
		await slider.locator('[data-bs-slider-dots] button').nth(1).click({ timeout: 5000 });
		assert.ok(await track.evaluate(t => t.scrollLeft >= t.clientWidth && !t.parentElement.classList.contains('is-gliding')));
		const output = await page.locator('.bs-testimonial:not(.bs-review-group *) .bs-testimonial__author').evaluateAll(nodes => nodes.map(n => [
			n.querySelector('a[rel~="ugc"][rel~="nofollow"]')?.href || null, n.querySelector('time')?.dateTime || null
		]));
		assert.deepEqual(output, [[null, null], [source, '2024-02-29'], [source, null], [null, null], [null, null]]);
		assert.deepEqual(preview, output.map(row => row[0]));
		console.log('OK Gutenberg and frontend testimonial sources and dates');
	} finally {
		await browser.close();
	}
})().catch(error => { console.error(error); process.exitCode = 1; });
