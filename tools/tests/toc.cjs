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
		const sidebarLinks = links.replace('</li>', '</li>' + '<li>Other section</li>'.repeat(25));
		await page.setContent(`<!doctype html><style>html{scroll-behavior:auto!important}section{height:120vh}</style>
			<p style="min-height:220px">Introduction</p><details open class="bs-toc"><summary>Contents</summary><ol class="bs-toc__list">${links}</ol></details>
			<div class="bs-layout bs-layout--right" style="--bs-sidebar-width:260px;--bs-sticky-h:60px"><main>
			<section><h2 id="first">First</h2></section><section><h3 id="second">Second</h3></section>
			<section><h2 id="last">Last</h2></section></main>
			<aside class="bs-layout__sidebar bs-sidebar--defaults"><nav class="widget bs-sbd bs-sbd--toc">
			<h3 class="widget-title">Contents</h3><ol class="bs-sbd__toc">${sidebarLinks}</ol></nav></aside></div>`);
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
				if (width >= 850 && id) {
					const state = await page.locator('.bs-sbd__toc').evaluate(list => {
						const item = list.querySelector('[aria-current]').getBoundingClientRect();
						const box = list.getBoundingClientRect();
						return {
							stuck: Math.abs(list.closest('nav').getBoundingClientRect().top - 90) < 1,
							visible: item.top >= box.top - 1 && item.bottom <= box.bottom + 1
						};
					});
					assert.deepEqual(state, { stuck: true, visible: true }, width + ' ' + id);
				}
			}
		}
		await page.evaluate(() => document.body.classList.add('bs-sidebar-static'));
		assert.equal(await page.locator('nav').evaluate(nav => getComputedStyle(nav).position), 'static');
		assert.deepEqual(errors, []);
		console.log('TOC scroll and wrapping OK');
	} finally {
		await browser.close();
	}
})();
