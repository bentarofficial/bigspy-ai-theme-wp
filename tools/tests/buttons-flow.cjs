/* Responsive Buttons layout with frontend links and editor spans. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('../lib/env.cjs').playwright();

(async () => {
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		const page = await browser.newPage();
		await page.setContent('<main></main>');
		for (const file of ['main', 'blocks']) {
			await page.addStyleTag({ path: path.resolve(__dirname, '../../bigspy-ai-theme-wp/assets/css', file + '.css') });
		}
		for (const width of [320, 375, 549, 550, 768, 849, 850, 1920]) {
			await page.setViewportSize({ width, height: 800 });
			for (const tag of ['a', 'span']) {
				await page.locator('main').evaluate((main, tag) => {
					const group = (mods, child = '') => '<div class="bs-buttons ' +
						mods.split(' ').map(m => 'bs-buttons--' + m).join(' ') + '">' +
						['Go', 'More details'].map(label => '<' + tag + ' class="bs-btn ' + child + '">' + label + '</' + tag + '>').join('') + '</div>';
					main.innerHTML = group('center stack-mobile') + group('right d-column t-left m-center') +
						group('left t-column m-right') + group('center m-column', 'bs-btn--m-full') +
						group('stretch m-column') + group('center d-column t-row') + group('stretch m-column', 'bs-btn--block bs-btn--m-auto') +
						group('center stack-mobile', 'bs-btn--self-right') + group('right d-column', 'bs-btn--self-left') +
						group('left t-column', 'bs-btn--self-center') + group('right d-column m-row', 'bs-btn--self-left');
				}, tag);
				const groups = page.locator('.bs-buttons');
				const boxes = await groups.evaluateAll(nodes => nodes.map(el => {
					const [a, b] = el.children;
					const rect = el.getBoundingClientRect(), btn = a.getBoundingClientRect();
					return { left: btn.left - rect.left, right: rect.right - btn.right, stacked: b.offsetTop > a.offsetTop + 10 };
				}));
				const mobile = width <= 549, tablet = width <= 849;
				const check = (i, align) => {
					const { left, right, stacked } = boxes[i];
					const msg = [width, tag, i, align, left, right].join(' ');
					assert.equal(stacked, align !== 'row', msg);
					if (align === 'center') assert.ok(left > 0 && Math.abs(left - right) < 1, msg);
					if (align === 'left') assert.ok(left === 0 && right > 0, msg);
					if (align === 'right') assert.ok(right === 0 && left > 0, msg);
					if (align === 'full') assert.equal(left + right, 0, msg);
				};
				check(0, mobile ? 'center' : 'row');
				check(1, mobile ? 'center' : tablet ? 'left' : 'right');
				check(2, mobile ? 'right' : tablet ? 'left' : 'row');
				if (mobile) { check(3, 'full'); check(4, 'full'); check(6, 'left'); }
				check(5, tablet ? 'row' : 'center');
				check(7, mobile ? 'right' : 'row');
				check(8, mobile ? 'left' : 'right');
				check(9, mobile ? 'center' : tablet ? 'left' : 'row');
				check(10, mobile ? 'row' : 'right');
				assert.equal(await groups.nth(10).locator('.bs-btn').first().evaluate(el => getComputedStyle(el).alignSelf), 'auto');
			}
		}
		console.log('Buttons layout OK');
	} finally { await browser.close(); }
})();
