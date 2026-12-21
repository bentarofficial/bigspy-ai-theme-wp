/* Run with the same Playwright and BST_CHROME settings as scroll-flow.cjs. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('../lib/env.cjs').playwright();

function column(style, editor, long, center) {
	const quote = long ? 'Review'.repeat(42) : 'Short';
	const card = `<figure class="bs-testimonial bs-testimonial--${style} bs-testimonial--align-${center ? 'center' : 'left'}">
		<blockquote class="bs-testimonial__text">${editor ? quote : '<p>' + quote + '</p>'}</blockquote>
		<figcaption class="bs-testimonial__author"><img class="bs-testimonial__img" src="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22200%22 height=%22600%22/%3E">
		<span><strong class="bs-testimonial__name"><a href="#">${'Name'.repeat(15)}</a></strong>
		<span class="bs-testimonial__role">Role</span>
		${long ? '<span class="bs-testimonial__role"><a href="https://example.org/">View original review</a> · 2026-12-21</span>' : ''}</span></figcaption></figure>`;
	return '<div class="bs-column">' + (editor ? '<div class="bst-column-inner">' + card + '</div>' : card) + '</div>';
}

(async () => {
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		const page = await browser.newPage();
		for (const editor of [false, true]) {
			await page.setContent('<main class="bs-content">' + ['card','bubble','minimal'].map(style =>
				[false,true].map(center => '<div class="bs-row">' + column(style, editor, false, center) +
					column(style, editor, true, center) + '</div>').join('')
			).join('') + '</main>');
			for (const name of editor ? ['main','blocks','editor'] : ['main','blocks']) {
				await page.addStyleTag({ path: path.resolve(__dirname, '../../bigspy-ai-theme-wp/assets/css', name + '.css') });
			}
			for (const width of [320, 375, 549, 550, 768, 1024, 1200, 1920]) {
				await page.setViewportSize({ width, height: 700 });
				await page.evaluate(() => { window.scrollTo(0, document.body.scrollHeight); window.scrollTo(0, 0); });
				const metrics = await page.locator('figure').evaluateAll(cards => cards.map(card => {
					const author = card.querySelector('figcaption'), img = card.querySelector('img');
					return [card.offsetHeight, author.getBoundingClientRect().bottom, getComputedStyle(author).textAlign,
						img.offsetWidth, img.offsetHeight, card.scrollWidth - card.clientWidth, getComputedStyle(card.querySelector('blockquote')).borderLeftWidth];
				}));
				metrics.forEach((m, i) => {
					const context = JSON.stringify({ editor, width, i, m });
					assert.ok(m[3] === m[4] && m[3] >= 40 && m[5] <= 1 && m[6] === '0px', context);
					assert.equal(m[2] === 'center', i % 4 >= 2, context);
					if (width > 549 && i % 2) assert.deepEqual(m.slice(0,2), metrics[i-1].slice(0,2), context);
				});
			}
			await page.keyboard.press('Tab');
			assert.equal(await page.locator('a').first().evaluate(a => getComputedStyle(a).textDecorationLine), 'underline');
			const stacked = await page.locator('figure').first().evaluate(card => {
				const parent = card.parentElement;
				parent.style.height = '1200px';
				parent.append(card.cloneNode(true));
				return parent.scrollHeight <= parent.clientHeight;
			});
			assert.ok(stacked, 'Stacked testimonials overflow their column');
		}
		console.log('Testimonial passed');
	} finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
