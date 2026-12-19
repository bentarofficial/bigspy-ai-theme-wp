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
		await page.evaluate(() => {
			const make = wp.blocks.createBlock;
			const title = 'VeryLongTitle'.repeat(10);
			wp.data.dispatch('core/block-editor').resetBlocks([
				make('bst/icon-box', { title, position:'left', iconSize:160, boxStyle:'card', text:'Service' }),
				make('bst/price-table', { title, featured:true, buttonText:'Book'.repeat(25) })
			]);
		});
		const frame = page.locator('iframe[name="editor-canvas"]');
		await frame.contentFrame().locator('.bs-price').waitFor({state:'attached'});
		for (const width of [320,375,768,1024,1920]) {
			await frame.evaluate((el,w) => el.style.cssText += ';transition:none!important;width:'+w+'px!important;min-width:'+w+'px!important;max-width:'+w+'px!important',width);
			await frame.contentFrame().locator('body').evaluate(async (_,w) => {
				await document.fonts.ready;
				for(let i=0;i<120 && innerWidth!==w;i++) await new Promise(requestAnimationFrame);
			},width);
			const metrics = await frame.contentFrame().locator('.bs-icon-box,.bs-price,.bs-price__btn').evaluateAll(nodes => nodes.map(n=>[innerWidth,n.clientWidth,n.scrollWidth]));
			console.log(width, metrics);
			assert.equal(metrics.length,3);
			for (const [viewport,box,content] of metrics) {
				assert.equal(viewport,width);
				assert.ok(box>0 && content<=box+1, `Overflow at ${width}: ${content}/${box}`);
			}
		}
	} finally { await browser.close(); }
})();
