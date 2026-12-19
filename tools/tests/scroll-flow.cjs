/* Browser regression for chained blocks. Run with node tools/tests/scroll-flow.cjs. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('../lib/env.cjs').playwright();
const assets = path.resolve(__dirname, '../../bigspy-ai-theme-wp/assets');
const panels = '<article class="bs-hscroll__panel" style="height:200px">Panel</article>'.repeat(6);
const html = `<body class="bs-animations bs-section-flow"><main class="bs-content">
<div style="height:110vh"></div>
<section class="bs-section"><div class="bs-section__inner">
<div data-bs-hscroll class="bs-hscroll"><div class="bs-hscroll__sticky"><div class="bs-hscroll__track">${panels}</div></div></div>
</div></section>
<section class="bs-section"><div class="bs-section__inner">
<h2 class="bs-heading">Services</h2><div class="bs-row">
<div class="bs-column"><div class="bs-icon-box bs-icon-box--box-card">Service</div></div>
<div class="bs-column"><p class="bs-animate">Custom motion</p></div></div>
</div></section>
<div data-bs-story class="bs-story"><div class="bs-story__steps">${'<div class="bs-story__step">Step</div>'.repeat(3)}</div></div>
<div data-bs-stack class="bs-stack bs-stack--scale">${'<div class="bs-stack__card">Card</div>'.repeat(3)}</div>
<div data-bs-zhero class="bs-zhero"><div class="bs-zhero__sticky">Hero</div></div>
<div style="height:120vh"></div></main></body>`;
(async () => {
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
		const errors = [];
		page.on('pageerror', e => errors.push(e.message));
		await page.setContent(html);
		for (const file of ['main','blocks']) await page.addStyleTag({ path: path.join(assets, 'css', file + '.css') });
		await page.addScriptTag({ path: path.join(assets, 'js/motion-scroll.js') });
		const settle = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
		const scroll = async y => { await page.evaluate(n => window.scrollTo({ top: n, behavior: 'instant' }), y); await settle(); };
		await settle();
		const dims = await page.evaluate(() => {
			const holder = document.querySelector('.bs-hscroll-holder'), section = holder.firstElementChild;
			return [holder.offsetTop - parseFloat(section.style.top), holder.offsetHeight - section.offsetHeight];
		});
		const [start, distance] = dims;
		assert(distance > 300);
		const position = () => page.locator('.bs-hscroll__track').evaluate(e => -new DOMMatrix(getComputedStyle(e).transform).m41);
		const offsets = [];
		for (const f of [0,.03,.5,.97,1,1.05,.5,0]) {
			await scroll(start + distance * f);
			offsets.push(await position());
		}
		assert(offsets[0] < 1 && offsets[1] < distance * .01);
		assert(Math.abs(offsets[2] - distance / 2) < 2 && offsets[2] === offsets[6]);
		assert(offsets[3] > distance * .99 && offsets[4] === offsets[5] && offsets[7] < 1);
		const heading = page.locator('.bs-heading');
		const y = await heading.evaluate(el => el.getBoundingClientRect().top + scrollY - innerHeight);
		await scroll(y + 12);
		const opacity = await heading.evaluate(el => Number(getComputedStyle(el).opacity));
		assert(opacity > .77 && opacity < 1, 'heading follows viewport progress');
		await scroll(y + 190);
		assert.equal(await heading.evaluate(el => getComputedStyle(el).opacity), '1');
		await scroll(y + 12);
		assert.equal(await heading.evaluate(el => Number(getComputedStyle(el).opacity)), opacity);
		await page.evaluate(() => document.body.classList.remove('bs-section-flow'));
		assert.equal(await heading.evaluate(el => getComputedStyle(el).animationName), 'none');
		await page.evaluate(() => document.body.classList.add('bs-section-flow'));
		assert.deepEqual(await page.locator('.bs-column').evaluateAll(els => els.map(el => getComputedStyle(el).animationName)), ['bs-flow-in','none']);
		const steps = page.locator('.bs-story__step');
		for (const i of [0,1,2,1]) {
			await scroll(await steps.nth(i).evaluate(el => el.getBoundingClientRect().top + scrollY + (el.offsetHeight - innerHeight) / 2));
			assert(await steps.nth(i).evaluate(el => el.classList.contains('is-active')));
		}
		const card = page.locator('.bs-stack__card').first();
		await scroll(await card.evaluate(el => el.getBoundingClientRect().top + scrollY + 110));
		const progress = () => card.evaluate(el => Number(el.style.getPropertyValue('--p')));
		const overlap = await progress();
		assert(overlap > 0 && overlap < 1);
		await page.waitForTimeout(150);
		await page.evaluate(() => dispatchEvent(new Event('scroll')));
		await settle();
		assert.equal(await progress(), overlap, 'card depth must not drift after scaling');
		await scroll(await page.locator('.bs-zhero').evaluate(el => el.offsetTop + (el.offsetHeight-innerHeight)*.91));
		assert.equal(await page.locator('.bs-zhero').evaluate(el => Number(el.style.getPropertyValue('--p'))), 1);
		await scroll(0);
		await page.setViewportSize({ width: 390, height: 844 });
		await settle();
		assert.equal(await page.locator('.bs-hscroll.is-pinned').count(), 0);
		assert(await page.locator('.bs-hscroll__track').evaluate(el => el.scrollWidth > el.clientWidth && getComputedStyle(el).overflowX === 'auto'));
		await page.locator('.bs-hscroll__track').evaluate(el => { el.scrollLeft = el.scrollWidth; });
		await settle();
		assert(await page.locator('.bs-hscroll__track').evaluate(el => el.scrollLeft > 0));
		await page.setViewportSize({ width: 1366, height: 768 });
		await settle();
		assert.equal(await page.locator('.bs-hscroll.is-pinned').count(), 1);
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await settle();
		assert.equal(await page.locator('.bs-hscroll.is-pinned').count(), 0);
		assert.equal(await heading.evaluate(el => getComputedStyle(el).animationName), 'none');
		assert.equal(await page.locator('.bs-zhero.is-enhanced').count(), 0);
		assert.equal(await card.evaluate(el => getComputedStyle(el).position), 'relative');
		assert.deepEqual(errors, []);
		console.log('Scroll flow passed', { distance, offsets, opacity });
	} finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
