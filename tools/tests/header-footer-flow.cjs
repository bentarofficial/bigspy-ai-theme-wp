/* Responsive builder regression. Run with node tools/tests/header-footer-flow.cjs. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('../lib/env.cjs').playwright();

(async () => {
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		const page = await browser.newPage();
		const icon = '<div class="bs-header-el"><button class="bs-icon-btn">+</button></div>';
		await page.setContent(`<!doctype html><style>body{margin:0;--bs-mobile-h:64px}</style>
			<header class="bs-header-row bs-header-row--main"><div class="bs-container bs-header-row__inner has-center">
				<div class="bs-header-zone bs-header-zone--left">${icon}</div>
				<div class="bs-header-zone bs-header-zone--center"><div class="bs-header-el bs-header-el--logo">
					<a class="bs-logo" href="/"><span class="bs-logo__text">${'Brand'.repeat(12)}</span></a>
				</div></div>
				<div class="bs-header-zone bs-header-zone--right">${icon}</div>
			</div></header>
			<footer class="bs-footer"><div class="bs-fb-row bs-fb-row--bottom bs-fb-row--m-two">
				<div class="bs-container bs-fb-grid" style="--bs-fb-n:2">
					<div class="bs-fb-col"><div class="bs-copyright">support@${'example'.repeat(6)}.org</div></div>
					<div class="bs-fb-col">Links</div>
				</div></div></footer>`);
		await page.addStyleTag({ path: path.resolve(__dirname, '../../bigspy-ai-theme-wp/assets/css/main.css') });
		for (const width of [320, 375, 600, 768, 849, 850, 1024, 1920]) {
			await page.setViewportSize({ width, height: 800 });
			const checks = await page.evaluate(() => {
				const [left, right] = [...document.querySelectorAll('button')].map(el => el.getBoundingClientRect());
				const logo = document.querySelector('.bs-logo').getBoundingClientRect();
				const title = document.querySelector('.bs-logo__text');
				const col = document.querySelector('.bs-fb-col');
				return [
					title.clientWidth > 0 && (innerWidth !== 1920 || title.scrollWidth <= title.clientWidth),
					left.left >= 0 && left.right <= logo.left && logo.right <= right.left && right.right <= innerWidth,
					col.scrollWidth <= col.clientWidth + 1,
					document.documentElement.scrollWidth <= innerWidth
				];
			});
			assert.deepEqual(checks, [true, true, true, true], width + 'px title, header, footer, page');
		}
		console.log('Header/footer OK');
	} finally {
		await browser.close();
	}
})();
