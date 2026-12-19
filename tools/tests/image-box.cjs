/* Run with the same Playwright and BST_CHROME settings as scroll-flow.cjs. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('../lib/env.cjs').playwright();
function column(position, editor, long) {
	const img = '<img class="bs-image-box__img" width="200" height="600" src="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22200%22 height=%22600%22/%3E">';
	const card = `<div class="bs-image-box bs-image-box--${position} bs-image-box--hover-zoom is-card">
		<div class="bs-image-box__media bs-ratio bs-ratio--16-9">${editor ? img : '<a href="#" tabindex="-1">' + img + '</a>'}</div>
		<div class="bs-image-box__body"><h3 class="bs-image-box__title" tabindex="0">Service</h3>
		<div class="bs-image-box__text">${long ? 'Description'.repeat(30) : 'Short'}</div>
		<a href="#" class="bs-image-box__more">More</a></div></div>`;
	return '<div class="bs-column">' + (editor ? '<div class="bst-column-inner">' + card + '</div>' : card) + '</div>';
}
(async () => {
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		const page = await browser.newPage({ reducedMotion: 'no-preference' });
		for (const editor of [false, true]) {
			await page.setContent('<main class="bs-content">' + ['top','left','right','overlay'].map(pos =>
				'<div class="bs-row">' + column(pos, editor, false) + column(pos, editor, true) + '</div>'
			).join('') + '</main>');
			for (const name of editor ? ['main','blocks','editor'] : ['main','blocks']) {
				await page.addStyleTag({ path: path.resolve(__dirname, '../../bigspy-ai-theme-wp/assets/css', name + '.css') });
			}
			for (const width of [1200, 768, 375]) {
				await page.setViewportSize({ width, height: 700 });
				await page.evaluate(() => { window.scrollTo(0, document.body.scrollHeight); window.scrollTo(0, 0); });
				const metrics = await page.locator('.bs-image-box').evaluateAll(cards => cards.map(card => {
					const media = card.querySelector('.bs-image-box__media');
					return [card.offsetHeight, card.querySelector('.bs-image-box__more').getBoundingClientRect().bottom,
						media.offsetWidth, media.offsetHeight, card.scrollWidth - card.clientWidth, card.scrollHeight - card.clientHeight, media.querySelector('img').offsetHeight];
				}));
				metrics.forEach(([height, , w, h, overflow, clipped, imageHeight], i) => {
					if (i >= 6) assert.equal(h, height);
					if (i < 2 || (width <= 549 && i < 6)) assert.ok(Math.abs(w * 9 / 16 - h) <= 1);
					assert.ok(overflow <= 1 && clipped <= 1 && h === imageHeight, JSON.stringify({ editor, width, metrics }));
				});
				if (width > 549) for (const i of [0, 2, 4]) {
					assert.deepEqual(metrics[i].slice(0, 2), metrics[i+1].slice(0, 2));
				}
			}
			const image = page.locator('.bs-image-box__img').first();
			await page.keyboard.press('Tab');
			const transform = () => image.evaluate(el => getComputedStyle(el).transform);
			await page.waitForTimeout(350);
			assert.notEqual(await transform(), 'none');
			await page.emulateMedia({ reducedMotion: 'reduce' });
			await page.waitForTimeout(350);
			assert.equal(await transform(), 'none');
			await page.emulateMedia({ reducedMotion: 'no-preference' });
		}
		console.log('Image Box passed');
	} finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
