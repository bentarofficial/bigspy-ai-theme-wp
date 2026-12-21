const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('../lib/env.cjs').playwright();

(async () => {
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		const page = await browser.newPage();
		const assets = path.resolve(__dirname, '../../bigspy-ai-theme-wp/assets');
		const start = Date.parse('2026-12-20T00:00:00.500Z');
		await page.clock.install({ time: start - 10000 });
		await page.clock.pauseAt(start);
		await page.setContent('<!doctype html>' + ['2026-12-20T07:00:01+07:00', '2026-12-21T00:00:01Z', 'invalid'].map(end =>
			`<div class="bs-countdown" data-bs-deadline="${end}" data-bs-ended="Hết hạn"><span>Thời gian còn lại</span><time>fallback</time></div>`
		).join('') + ['2026-12-20T00:00:01Z', '2026-12-20T00:00:00Z'].map(end =>
			`<div class="bs-countdown" data-bs-deadline="${end}" data-bs-hide-expired><time>fallback</time></div>`
		).join(''));
		await page.addStyleTag({ path: path.join(assets, 'css/countdown.css') });
		await page.addScriptTag({ path: path.join(assets, 'js/countdown.js') });
		const hiding = page.locator('[data-bs-hide-expired]');
		assert.equal(await hiding.count(), 1, 'Already expired timer removed from cached page');
		const readings = () => page.locator('.bs-countdown:not([data-bs-hide-expired]) time').allTextContents();
		assert.deepEqual(await readings(), ['0 ngày · 00:00:01', '1 ngày · 00:00:01', 'fallback']);
		for (const width of [320, 360, 390, 480, 768, 1024, 1440, 1920]) {
			await page.setViewportSize({ width, height: 800 });
			assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width));
		}
		await page.clock.runFor(499);
		assert.ok(await hiding.isVisible());
		assert.equal((await readings())[0], '0 ngày · 00:00:01');
		await page.clock.runFor(1);
		assert.equal(await hiding.count(), 0);
		assert.deepEqual(await readings(), ['Hết hạn', '1 ngày · 00:00:00', 'fallback']);
		await page.clock.fastForward(5000);
		assert.deepEqual(await readings(), ['Hết hạn', '0 ngày · 23:59:55', 'fallback']);
		console.log('Countdown expiry, rollover, delayed tick and 8 viewport widths passed');
	} finally {
		await browser.close();
	}
})().catch(error => { console.error(error); process.exitCode = 1; });
