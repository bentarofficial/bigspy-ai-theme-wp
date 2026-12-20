// Run against tools/playground-page.cjs on localhost only.
const { chromium } = require('../lib/env.cjs').playwright();
const assert = require('node:assert/strict');
(async () => {
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		const page = await browser.newPage();
		const url = 'http://127.0.0.1:' + Number(process.argv[2] || 9418);
		await page.goto(url + '/?bst_autologin=1');
		await page.goto(url + '/wp-admin/post-new.php?post_type=page');
		await page.waitForFunction(() => window.wp?.data?.select('core/editor')?.getCurrentPostId());
		const expected = await page.evaluate(async () => {
			const cases = [
				{ overlayColor:'#123456', overlayEnd:'#abcdef', overlayAngle:0, overlayOpacity:57 },
				{ overlayColor:'#123456' },
				{ overlayColor:'', overlayEnd:'#abcdef' }
			];
			wp.data.dispatch('core/block-editor').resetBlocks(cases.map(attrs =>
				wp.blocks.createBlock('bst/banner', attrs, [wp.blocks.createBlock('core/paragraph',{content:'Hero'})])));
			const content = wp.blocks.serialize(wp.data.select("core/block-editor").getBlocks());
			const draft = await wp.apiFetch({ path:"/wp/v2/pages", method:"POST", data:{ content, status:"draft" } })
				.catch(err => { throw new Error(JSON.stringify(err)); });
			const doc = new DOMParser().parseFromString(draft.content.rendered,"text/html");
			return Array.from(doc.querySelectorAll(".bs-banner"), banner => {
				const node = banner.querySelector('.bs-banner__overlay');
				return node && [node.style.background, node.style.opacity];
			});
		});
		assert.match(expected[0][0], /linear-gradient\(0deg, rgb\(18, 52, 86\), rgb\(171, 205, 239\)\)/);
		assert.equal(expected[0][1], '0.57');
		assert.deepEqual(expected[1], ['rgb(18, 52, 86)', '0.35']);
		assert.equal(expected[2], null);
		const frame = page.locator('iframe[name="editor-canvas"]');
		const banners = frame.contentFrame().locator('.bs-banner');
		await banners.nth(2).waitFor({state:'attached'});
		for (const width of [320,375,768,1024,1920]) {
			await frame.evaluate((el,w) => el.style.cssText += ';transition:none!important;width:'+w+'px!important;min-width:'+w+'px!important;max-width:'+w+'px!important',width);
			const actual = await banners.evaluateAll(nodes => nodes.map(banner => {
				const node = banner.querySelector('.bs-banner__overlay');
				return [innerWidth, node && [node.style.background, node.style.opacity]];
			}));
			assert.deepEqual(actual, expected.map(style => [width,style]));
			console.log('Banner OK', width);
		}
	} finally { await browser.close(); }
})();
