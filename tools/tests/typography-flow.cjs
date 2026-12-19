/* Compare editor and frontend defaults with non-default Customizer values. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('../lib/env.cjs').playwright();

(async () => {
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		const pages = [];
		for (const file of ['main', 'editor']) {
			const page = await browser.newPage();
			await page.setContent('<style>:root{--bs-fs-base:18px;--bs-fs-mobile:15px;--bs-fw-body:500;--bs-lh:1.6;' +
				'--bs-h1:48px;--bs-h2:36px;--bs-h3:28px;--bs-h4:22px;--bs-h5:19px;--bs-h6:17px;--bs-fw-heading:700}</style>' +
				'<p>Text</p><h1>A</h1><h2>B</h2><h3>C</h3><h4>D</h4><h5>E</h5><h6>F</h6><h2 style="font-size:23px">Custom</h2>');
			await page.addStyleTag({ path: path.resolve(__dirname, '../../bigspy-ai-theme-wp/assets/css', file + '.css') });
			pages.push(page);
		}
		for (const width of [320, 375, 549, 550, 768, 849, 850, 1920]) {
			const [front, editor] = await Promise.all(pages.map(async page => {
				await page.setViewportSize({ width, height: 800 });
				return page.locator('p,h1,h2,h3,h4,h5,h6').evaluateAll(nodes => nodes.map(node => {
					const { fontSize, fontWeight, lineHeight } = getComputedStyle(node);
					return [fontSize, fontWeight, lineHeight];
				}));
			}));
			assert.deepEqual(editor, front, 'Typography at ' + width);
		}
		console.log('Typography parity OK');
	} finally {
		await browser.close();
	}
})();
