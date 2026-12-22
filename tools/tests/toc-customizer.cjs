// Run against a disposable tools/playground-page.cjs instance. Pass its port as argv[2].
const assert = require('node:assert/strict');
const { chromium } = require('../lib/env.cjs').playwright();

(async () => {
	const base = 'http://127.0.0.1:' + Number(process.argv[2] || 9418);
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
		const options = { waitUntil: 'domcontentloaded', timeout: 90000 };
		await page.goto(base + '/?bst_autologin=1', options);
		await page.goto(base + '/wp-admin/post-new.php', options);
		await page.waitForFunction(() => window.wp?.apiFetch);
		const link = await page.evaluate(async () => {
			const post = await wp.apiFetch({ path: '/wp/v2/posts', method: 'POST', data: {
				title: 'Contents test', status: 'publish',
				content: '<p class="toc-lead">Introduction</p><h2>One</h2><h3>Two</h3><h2>One</h2>'
			} });
			return post.link;
		});
		await page.goto(base + '/wp-admin/customize.php?url=' + encodeURIComponent(link), options);
		const preview = page.frameLocator('#customize-preview iframe').last();
		await preview.locator('.toc-lead').waitFor();
		await page.evaluate(() => {
			wp.customize('single_toc_after_intro').set(false);
			wp.customize('single_toc').set(false);
		});
		await preview.locator('.bs-toc').waitFor({ state: 'detached' });
		await preview.locator('.toc-lead').waitFor();
		await page.evaluate(() => wp.customize.control('single_toc').focus());
		await page.locator('#customize-control-single_toc input').check();
		await preview.locator('.bs-toc + .toc-lead').waitFor();
		await page.locator('#customize-control-single_toc_after_intro input').check();
		await preview.locator('.toc-lead + .bs-toc').waitFor();
		await page.locator('#save').click();
		await page.waitForFunction(() => wp.customize.state('saved').get());
		await page.goto(link, options);
		const toc = page.locator('.toc-lead + .bs-toc');
		await toc.waitFor();
		assert.equal(await page.locator('.bs-toc').count(), 1);
		assert.deepEqual(await toc.locator('a').evaluateAll(links => links.map(a => a.hash)), ['#one', '#two', '#one-2']);
		assert.deepEqual(await page.locator('h2[id=one], h3[id=two], h2[id=one-2]').allTextContents(), ['One', 'Two', 'One']);
		for (const width of [320, 375, 480, 768, 1024, 1280, 1440, 1920]) {
			await page.setViewportSize({ width, height: 850 });
			assert.ok(await toc.evaluate(el => el.scrollWidth <= el.clientWidth &&
				el.getBoundingClientRect().right <= innerWidth), 'Contents overflow at ' + width);
		}
		await page.goto(base + '/wp-admin/post-new.php', options);
		await page.waitForFunction(() => window.wp?.blocks?.getBlockType('bigspy/toc') && wp.data.select('core/editor').getCurrentPostId());
		const manual = await page.evaluate(async () => {
			const create = wp.blocks.createBlock;
			const blocks = [create('core/heading', { content: 'First' }), create('bigspy/toc'),
				create('core/heading', { level: 3, content: 'Last' })];
			wp.data.dispatch('core/block-editor').resetBlocks(blocks);
			const publish = content => wp.apiFetch({ path: '/wp/v2/posts', method: 'POST',
				data: { title: 'Inline contents', status: 'publish', content } });
			const empty = await publish(wp.blocks.serialize([blocks[1]]));
			const post = await publish(wp.blocks.serialize(blocks));
			return { empty: empty.content.rendered, link: post.link };
		});
		assert.doesNotMatch(manual.empty, /bs-toc|bigspy-toc/);
		const canvas = page.frameLocator('iframe[name="editor-canvas"]');
		const previewList = canvas.locator('[data-type="bigspy/toc"] li');
		await previewList.first().waitFor({ state: 'attached', timeout: 10000 });
		assert.deepEqual(await previewList.allTextContents(), ['First', 'Last']);
		const nested = await page.evaluate(async () => {
			const create = wp.blocks.createBlock;
			const group = create('core/group', {}, [
				create('bigspy/toc'),
				create('bst/title', { number: '01', text: '<strong>Overview</strong>' }),
				create('bst/heading', { tag: 'h3', kicker: 'Guide', text: 'Setup &amp; use' }),
				create('bst/heading', { tag: 'h4', text: 'Skipped' })
			]);
			wp.data.dispatch('core/block-editor').resetBlocks([group]);
			const result = await wp.apiFetch({ path: '/wp/v2/pages', method: 'POST',
				data: { title: 'Nested contents', status: 'publish', content: wp.blocks.serialize([group]) } });
			return result.link;
		});
		const labels = ['01 Overview', 'Guide Setup & use'];
		await canvas.locator('[data-type="core/group"] [data-type="bigspy/toc"] li').first().waitFor({ state: 'attached' });
		assert.deepEqual(await previewList.allTextContents(), labels);
		await page.goto(nested, options);
		const contents = page.locator('.wp-block-group .bs-toc');
		assert.deepEqual(await contents.locator('a').allTextContents(), labels);
		assert.deepEqual(await contents.locator('a').evaluateAll(links =>
			links.map(a => document.getElementById(a.hash.slice(1))?.tagName)), ['H2', 'H3']);
		for (const width of [320, 375, 480, 768, 1024, 1280, 1440, 1920]) {
			await page.setViewportSize({ width, height: 850 });
			assert.ok(await contents.evaluate(el => parseFloat(getComputedStyle(el).paddingLeft) > 0 &&
				el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth), 'Nested contents at ' + width);
		}
		await page.goto(manual.link, options);
		assert.equal(await page.locator('.bs-toc').count(), 1);
		assert.deepEqual(await page.locator('h2#first + .bs-toc a').evaluateAll(links => links.map(a => a.hash)), ['#first', '#last']);
		console.log('OK manual contents, editor, empty state and automatic placement override');
		console.log('OK Customizer contents preview, saved position and widths 320–1920');
	} finally {
		await browser.close();
	}
})().catch(error => { console.error(error); process.exitCode = 1; });
