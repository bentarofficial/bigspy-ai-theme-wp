const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('../lib/env.cjs').playwright();
const assets = path.resolve(__dirname, '../../bigspy-ai-theme-wp/assets');

(async () => {
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		const page = await browser.newPage();
		const errors = [];
		page.on('pageerror', error => errors.push(error.message));
		const links = ['first', 'second', 'last'].map(id =>
			'<li><a href="#' + id + '">' + id.repeat(32) + '</a></li>').join('');
		await page.setContent(`<!doctype html><style>html{scroll-behavior:auto!important}section{height:120vh}</style>
			<p style="min-height:220px">Introduction</p><details open class="bs-toc"><summary>Contents</summary><ol class="bs-toc__list">${links}</ol></details>
			<aside class="bs-sidebar--defaults"><nav class="bs-sbd--toc"><ol class="bs-sbd__toc">${links}</ol></nav></aside>
			<section><h2 id="first">First</h2></section><section><h3 id="second">Second</h3></section>
			<section><h2 id="last">Last</h2></section>`);
		for (const css of ['main', 'blocks']) {
			await page.addStyleTag({ path: path.join(assets, 'css', css + '.css') });
		}
		await page.addScriptTag({ path: path.join(assets, 'js/main.js') });
		for (const width of [320, 375, 480, 768, 849, 850, 1280, 1920]) {
			await page.setViewportSize({ width, height: 680 });
			assert.equal(await page.locator('nav').isVisible(), width >= 850);
			assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width));
			for (const id of ['last', 'second', 'first', '']) {
				await page.evaluate(id => id ? document.querySelector(`.bs-toc a[href="#${id}"]`).click() : scrollTo(0, 0), id);
				await page.waitForFunction(id => {
					const active = [...document.querySelectorAll('[aria-current="location"]')];
					return id ? active.length === 2 && active.every(a => a.hash === '#' + id) : !active.length;
				}, id, { timeout: 2000 });
			}
		}
		assert.deepEqual(errors, []);
		console.log('TOC scroll and wrapping OK');
	} finally {
		await browser.close();
	}
})();
