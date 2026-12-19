/* Check Marquee bounds inside Section in both stylesheets. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('../lib/env.cjs').playwright();

(async () => {
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		for (const files of [['main', 'blocks'], ['blocks', 'main'], ['editor', 'blocks']]) {
			const page = await browser.newPage();
			const ticker = '<div class="bs-marquee"><div class="bs-marquee__track">' + 'News '.repeat(150) + '</div></div>';
			const section = (mode, content = ticker) => '<section class="bs-section bs-section--' + mode +
				'"><div class="bs-section__inner">' + content + '</div></section>';
			await page.setContent('<style>body{margin:0;--bs-edge:23px}</style>' +
				section('flush') + section('full') + section('boxed') + section('boxed', section('flush')));
			for (const file of files) {
				await page.addStyleTag({ path: path.resolve(__dirname, '../../bigspy-ai-theme-wp/assets/css', file + '.css') });
			}
			for (const width of [320, 375, 549, 550, 768, 849, 850, 1920]) {
				await page.setViewportSize({ width, height: 800 });
				const gaps = await page.locator('.bs-marquee').evaluateAll(items => items.map(item => {
					const outer = item.closest('section').getBoundingClientRect();
					const inner = item.getBoundingClientRect();
					return [inner.left - outer.left, outer.right - inner.right];
				}));
				const label = files.join('/') + ' ' + width;
				assert.deepEqual(gaps[0], [0, 0], label);
				assert.deepEqual(gaps[3], [0, 0], label + ' nested');
				assert.ok(gaps[1].every(gap => gap > 0), label + ' full');
				assert.ok(gaps[2].every(gap => gap >= 15), label + ' boxed');
				assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, label);
			}
		}
		console.log('Section Marquee bounds OK');
	} finally {
		await browser.close();
	}
})();
