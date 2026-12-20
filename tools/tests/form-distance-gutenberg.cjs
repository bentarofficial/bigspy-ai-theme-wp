// Run against tools/playground-page.cjs on localhost only.
const { chromium } = require('../lib/env.cjs').playwright();
const assert = require('node:assert/strict');
(async () => {
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		const page = await browser.newPage();
		const url = 'http://127.0.0.1:' + Number(process.argv[2] || 9418);
		await page.goto(url + '/?bst_autologin=1');
		await page.goto(url + '/wp-admin/post-new.php?post_type=post');
		await page.waitForFunction(() => window.wp?.data?.select('core/editor')?.getCurrentPostId());
		page.setDefaultTimeout(12000);
		await page.locator('iframe[name=editor-canvas]').waitFor();
		await page.keyboard.press('Escape');
		await page.evaluate(() => {
			const block = wp.blocks.createBlock('bst/form', { provider:'bigspy', fields:[
				{ id:'f_a', type:'text', name:'pickup', label:'Pickup' },
				{ id:'f_b', type:'text', name:'delivery', label:'Delivery' },
				{ id:'f_d', type:'distance', name:'km', label:'Trip', from:'f_a', to:'f_b' }
			] });
			const editor = wp.data.dispatch('core/block-editor');
			editor.resetBlocks([block]);
			editor.selectBlock(block.clientId);
			wp.data.dispatch('core/edit-post').openGeneralSidebar('edit-post/block');
		});
		const panel = page.locator('.bst-nf-panel');
		const tab = name => panel.getByRole('tab', { name, exact:true }).click();
		const preset = name => panel.getByRole('button', { name });
		const delivery = preset(/Delivery by distance/);
		await tab('Price');
		assert.ok(await delivery.isDisabled());
		await tab('Fields');
		await panel.locator('.bst-nf-item__title').filter({hasText:'Trip'}).click();
		await panel.getByLabel(/Geocoder URL/).fill('https://geo.example.org');
		await panel.getByLabel(/Router URL/).fill('https://route.example.org');
		await tab('Price');
		page.on('dialog', dialog => dialog.accept());
		await delivery.click();
		const attrs = () => page.evaluate(() => wp.data.select('core/block-editor').getBlocks()[0].attributes);
		const demo = await attrs();
		const km = demo.fields.find(f => f.type === 'distance');
		assert.equal(km.geocoder, 'https://geo.example.org');
		assert.equal(km.router, 'https://route.example.org');
		assert.equal(demo.pricing.lines[0].expr, 'max(15000, {f_km} * 4000)');
		console.log('Distance OK');
		const frame = page.locator('iframe[name=editor-canvas]');
		const form = frame.contentFrame().locator('.bs-form__inner');
		await form.waitFor();
		for (const width of [320, 375, 768, 1024, 1920]) {
			await frame.evaluate((el,w) => el.style.cssText += ';transition:none!important;width:'+w+'px!important;min-width:'+w+'px!important;max-width:'+w+'px!important',width);
			const size = await form.evaluate(el => [innerWidth, el.scrollWidth - el.clientWidth]);
			assert.deepEqual(size, [width, 0]);
		}
		for (const [label, id] of [[/Car booking by route/, 'f_route'], [/Delivery by zone/, 'f_zone']]) {
			await preset(label).click();
			const fields = (await attrs()).fields;
			const index = fields.findIndex(f => f.id === id);
			assert.equal(fields[index].search, true);
			await tab('Fields');
			const title = panel.locator('.bst-nf-item__title').nth(index);
			if (!await panel.getByLabel('Search box', {exact:true}).isVisible()) await title.click();
			const toggle = panel.getByLabel('Search box', {exact:true});
			await toggle.uncheck();
			assert.equal((await attrs()).fields[index].search, false);
			await toggle.check();
			assert.equal((await attrs()).fields[index].search, true);
			await tab('Price');
			console.log(id, 'OK');
		}
	} finally { await browser.close(); }
})();
