/* Run with the same Playwright and BST_CHROME settings as scroll-flow.cjs. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('../lib/env.cjs').playwright();
function column(position, editor, long) {
	const button = '<a href="#more" class="bs-btn">More</a>';
	const media = long
		? '<img class="bs-icon-box__img" width="200" height="600" src="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22200%22 height=%22600%22/%3E">'
		: '<svg width="160" height="160" viewBox="0 0 16 16"></svg>';
	const card = `<div class="bs-icon-box bs-icon-box--box-card bs-icon-box--icon-circle bs-icon-box--align-center bs-icon-box--${position}" style="--bs-ib-size:160px">
		<div class="bs-icon-box__icon">${media}</div>
		<div class="bs-icon-box__body"><h3 class="bs-icon-box__title">Service</h3>
		<div class="bs-icon-box__text"><p>${long ? 'Description'.repeat(60) : 'Short'}</p></div>
		${editor ? '<div class="bs-icon-box__inner">' + button + '</div>' : button}</div></div>`;
	return '<div class="bs-column">' + (editor ? '<div class="bst-column-inner">' + card + '</div>' : card) + '</div>';
}
(async () => {
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		const page = await browser.newPage({ reducedMotion: 'no-preference' });
		for (const editor of [false, true]) {
			await page.setContent('<main class="bs-content">' + ['top','left'].map(pos =>
				'<div class="bs-row">' + column(pos, editor, false) + column(pos, editor, true) + '</div>'
			).join('') + '</main>');
			for (const name of editor ? ['main','blocks','editor'] : ['main','blocks']) {
				await page.addStyleTag({ path: path.resolve(__dirname, '../../bigspy-ai-theme-wp/assets/css', name + '.css') });
			}
			for (const width of [1200, 768, 375]) {
				await page.setViewportSize({ width, height: 700 });
				await page.evaluate(() => { window.scrollTo(0, document.body.scrollHeight); window.scrollTo(0, 0); });
				const metrics = await page.locator('.bs-icon-box').evaluateAll(cards => cards.map(card => {
					const icon = card.querySelector('.bs-icon-box__icon');
					return [card.offsetHeight, card.querySelector('.bs-btn').getBoundingClientRect().bottom,
						icon.offsetWidth, icon.offsetHeight, card.scrollWidth - card.clientWidth];
				}));
				for (const [, , w, h, overflow] of metrics) {
					assert.ok(Math.abs(w - h) <= 1 && overflow <= 1, JSON.stringify({ editor, width, metrics }));
				}
				if (width > 549) for (const i of [0, 2]) {
					assert.deepEqual(metrics[i].slice(0, 2), metrics[i+1].slice(0, 2));
				}
			}
			const card = page.locator('.bs-icon-box').first();
			await page.keyboard.press('Tab');
			const transform = () => card.evaluate(el => getComputedStyle(el).transform);
			await page.waitForTimeout(350);
			assert.notEqual(await transform(), 'none');
			await page.emulateMedia({ reducedMotion: 'reduce' });
			await page.waitForTimeout(350);
			assert.equal(await transform(), 'none');
			await page.emulateMedia({ reducedMotion: 'no-preference' });
		}
		console.log('Icon Box passed');
	} finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
