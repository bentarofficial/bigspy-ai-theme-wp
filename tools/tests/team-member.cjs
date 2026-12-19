/* Use the same Playwright and BST_CHROME settings as scroll-flow.cjs. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('../lib/env.cjs').playwright();

function column(style, editor, long) {
	const ratio = style === 'round' ? '1-1' : '4-3';
	const media = style === 'overlay' && !long ? '' :
		`<div class="bs-team__media bs-ratio bs-ratio--${ratio}"><img class="bs-team__img" src="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22200%22 height=%22600%22/%3E"></div>`;
	const card = `<div class="bs-team bs-team--${style} bs-team--align-center">${media}
		<div class="bs-team__body"><h3 class="bs-team__name">Name</h3><p class="bs-team__role">Role</p>
		<p class="bs-team__bio">${'Bio'.repeat(long ? 96 : 1)}</p>
		<div class="bs-team__social">${editor ? '<span>X</span>' : '<a href="#">X</a>'}</div></div></div>`;
	return '<div class="bs-column">' + (editor ? '<div class="bst-column-inner">' + card + '</div>' : card) + '</div>';
}

(async () => {
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		const page = await browser.newPage({ reducedMotion: 'reduce' });
		for (const editor of [false, true]) {
			await page.setContent('<main class="bs-content">' + ['card','round','minimal','overlay'].map(style =>
				'<div class="bs-row">' + column(style, editor, false) + column(style, editor, true) + '</div>'
			).join('') + '</main>');
			for (const name of editor ? ['main','blocks','editor'] : ['main','blocks']) {
				await page.addStyleTag({ path: path.resolve(__dirname, '../../bigspy-ai-theme-wp/assets/css', name + '.css') });
			}
			for (const width of [1200, 768, 375]) {
				await page.setViewportSize({ width, height: 700 });
				await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
				await page.evaluate(() => window.scrollTo(0, 0));
				const metrics = await page.locator('.bs-team').evaluateAll(cards => cards.map(card => {
					const body = card.lastElementChild.getBoundingClientRect(), box = card.getBoundingClientRect();
					const img = card.querySelector('img');
					return { bottom: body.bottom, fits: body.top >= box.top - 1 && body.bottom <= box.bottom + 1 &&
						card.scrollWidth <= card.clientWidth + 1, ratio: img && img.width / img.height };
				}));
				metrics.forEach((m, i) => {
					const context = JSON.stringify({ editor, width, i, m });
					assert.ok(m.fits, context);
					if (i < 6) assert.ok(Math.abs(m.ratio - (i === 2 || i === 3 ? 1 : 4/3)) < .02, context);
					if (width > 549 && i % 2) assert.equal(m.bottom, metrics[i-1].bottom, context);
				});
			}
			if (!editor) {
				await page.keyboard.press('Tab');
				assert.equal(await page.locator('a:focus').evaluate(a => getComputedStyle(a).outlineStyle), 'solid');
				assert.equal(await page.locator('img').first().evaluate(img => getComputedStyle(img).transform), 'none');
			}
		}
		console.log('Team Member OK');
	} finally { await browser.close(); }
})();
