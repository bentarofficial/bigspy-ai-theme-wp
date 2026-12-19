/* Use the same Playwright and BST_CHROME settings as scroll-flow.cjs. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('../lib/env.cjs').playwright();

function column(style, editor, long) {
	const tag = editor ? 'span' : 'a href="#"';
	const card = `<div class="bs-price bs-price--${style} bs-price--align-center${long ? ' is-featured' : ''}">
		${long ? '<span class="bs-price__badge">Popular</span>' : ''}
		<h3 class="bs-price__title">Plan</h3>
		<div class="bs-price__amount"><span class="bs-price__value">$90</span><span class="bs-price__period">/month</span></div>
		<ul class="bs-price__features"><li><span>${'Feature'.repeat(long ? 45 : 1)}</span></li></ul>
		<${tag} class="bs-btn bs-price__btn">${editor ? '<span>Buy</span>' : 'Buy'.repeat(long ? 30 : 1)}</${editor ? 'span' : 'a'}></div>`;
	return '<div class="bs-column">' + (editor ? '<div class="bst-column-inner">' + card + '</div>' : card) + '</div>';
}

(async () => {
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		const page = await browser.newPage({ reducedMotion: 'reduce' });
		for (const editor of [false, true]) {
			await page.setContent('<main class="bs-content"><p class="bs-price">$90</p>' + ['card','bordered','minimal','gradient'].map(style =>
				'<div class="bs-row">' + column(style, editor, false) + column(style, editor, true) + '</div>'
			).join('') + '</main>');
			for (const name of editor ? ['main','blocks','editor'] : ['main','blocks']) {
				await page.addStyleTag({ path: path.resolve(__dirname, '../../bigspy-ai-theme-wp/assets/css', name + '.css') });
			}
			for (const width of [1920, 1200, 768, 375, 320]) {
				await page.setViewportSize({ width, height: 700 });
				await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
				await page.evaluate(() => window.scrollTo(0, 0));
				const legacy = page.locator('p.bs-price');
				assert.equal(await legacy.evaluate(p => getComputedStyle(p).display), 'block');
				const metrics = await page.locator('div.bs-price').evaluateAll(cards => cards.map(card => ({
					bottom: card.lastElementChild.getBoundingClientRect().bottom,
					fits: card.scrollWidth <= card.clientWidth + 1,
					size: getComputedStyle(card).fontSize === getComputedStyle(card.parentElement).fontSize,
					still: getComputedStyle(card).transform === 'none' && getComputedStyle(card).transitionDuration === '0s'
				})));
				metrics.forEach((m, i) => {
					const context = JSON.stringify({ editor, width, i, m });
					assert.ok(m.fits && m.size && m.still, context);
					if (width > 549 && i % 2) assert.equal(m.bottom, metrics[i-1].bottom, context);
				});
			}
			if (!editor) {
				await page.keyboard.press('Tab');
				assert.equal(await page.locator('a:focus').evaluate(a => getComputedStyle(a).outlineStyle), 'solid');
			}
		}
		console.log('Price Table OK');
	} finally { await browser.close(); }
})();
