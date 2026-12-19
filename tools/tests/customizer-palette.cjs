/* Exercise postMessage changes against the actual theme.json palette slugs. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../lib/env.cjs').playwright();
const theme = path.resolve(__dirname, '../../bigspy-ai-theme-wp');
const php = fs.readFileSync(path.join(theme, 'inc/blocks.php'), 'utf8');
const colors = [...php.matchAll(/'slug' => '([^']+)', .*?'color' => bst_mod\( '(color_\w+)' \)/g)]
	.map(([, slug, key]) => [slug, key]);
assert.ok(colors.length >= 8);

(async () => {
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		const page = await browser.newPage();
		await page.setContent('<style>:root{' + colors.map(([slug]) =>
			'--wp--preset--color--' + slug + ':#123456;--bs-' + slug + ':#123456;').join('') +
			'--wp--preset--color--link:#abcdef}</style>');
		await page.evaluate(colors => {
			window.handlers = {};
			window.wp = { customize: (key, callback) => callback({ bind: fn => { handlers[key] = fn; } }) };
			window.bstPreviewVars = Object.fromEntries([...colors, ['link', 'color_link']]
				.map(([slug, key]) => [key, ['--bs-' + slug, '']]));
		}, colors);
		await page.addScriptTag({ path: path.join(theme, 'assets/js/customizer-preview.js') });
		for (const width of [320, 768, 1920]) {
			await page.setViewportSize({ width, height: 800 });
			const errors = await page.evaluate(colors => {
				const css = getComputedStyle(document.documentElement);
				const read = prop => css.getPropertyValue(prop).trim();
				handlers.color_link('#111111');
				const errors = read('--wp--preset--color--link') === '#abcdef' ? [] : ['link'];
				for (const [slug, key] of colors) {
					for (const value of ['#654321', '', '#abcdef', null]) {
						handlers[key](value);
						for (const prefix of ['--bs-', '--wp--preset--color--']) {
							if (read(prefix + slug) !== (value || '#123456')) errors.push(prefix + slug);
						}
					}
				}
				return errors;
			}, colors);
			assert.deepEqual(errors, [], 'Palette at ' + width);
		}
		console.log('Customizer palette OK');
	} finally {
		await browser.close();
	}
})();
