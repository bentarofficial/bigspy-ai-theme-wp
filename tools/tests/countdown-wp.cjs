// Run against a disposable tools/playground-page.cjs instance.
const assert = require('node:assert/strict');
const { chromium } = require('../lib/env.cjs').playwright();

(async () => {
	const url = 'http://127.0.0.1:' + Number(process.argv[2] || 9418);
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		const editor = await browser.newPage();
		await editor.goto(url + '/?bst_autologin=1', { waitUntil: 'domcontentloaded' });
		await editor.goto(url + '/wp-admin/post-new.php', { waitUntil: 'domcontentloaded' });
		await editor.waitForFunction(() => window.wp?.blocks?.getBlockType('bst/countdown'));
		const id = await editor.evaluate(async () => {
			const expired = { deadline: '2020-01-01T00:00:00Z', ended: 'Hết hạn & đóng' };
			const content = wp.blocks.serialize([
				{ deadline: '2099-01-01T00:00:00Z', layout: 'boxes' },
				{ deadline: '2099-01-01T00:00:00Z', layout: 'bar' },
				expired, { ...expired, hideExpired: true },
				{ deadline: '2099-01-01T07:00:00+07:00', hideExpired: true },
			].map(attrs => wp.blocks.createBlock('bst/countdown', attrs)));
			const post = await wp.apiFetch({ path: '/wp/v2/pages', method: 'POST', data: {
				title: 'Countdown', status: 'publish', content,
			} });
			return post.id;
		});
		for (const javaScriptEnabled of [false, true]) {
			const page = await browser.newPage({ javaScriptEnabled });
			await page.goto(url + '/?page_id=' + id);
			const timers = page.locator('.bs-countdown time');
			assert.equal(await timers.count(), 4);
			assert.equal(await timers.nth(2).textContent(), 'Hết hạn & đóng');
			assert.equal(await timers.last().getAttribute('datetime'), '2099-01-01T00:00:00+00:00');
			assert.match(await timers.last().textContent(), javaScriptEnabled ? /ngày ·/ : /01\/01\/2099/);
			const boxes = page.locator('.bs-countdown--boxes time');
			assert.equal(await boxes.count(), 1);
			assert.equal(await page.locator('.bs-countdown--bar').count(), 1);
			if (javaScriptEnabled) {
				assert.deepEqual(await boxes.locator('small').allTextContents(), ['Ngày', 'Giờ', 'Phút', 'Giây']);
			} else {
				assert.match(await boxes.textContent(), /01\/01\/2099/);
			}
			for (const width of [320, 360, 390, 480, 768, 1024, 1440, 1920]) {
				await page.setViewportSize({ width, height: 800 });
				assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width));
			}
			await page.close();
		}
		console.log('Countdown WordPress expiry and timezone passed at 8 widths with JS on and off');
	} finally {
		await browser.close();
	}
})().catch(error => { console.error(error); process.exitCode = 1; });
