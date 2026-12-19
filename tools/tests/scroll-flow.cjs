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
		const track = page.locator('.bs-hscroll__track');
		const unpinned = async () => {
			assert.equal(await page.locator('.bs-hscroll-holder, .bs-hscroll.is-pinned').count(), 0);
			assert(await track.evaluate(el => el.tabIndex === 0 && el.scrollWidth > el.clientWidth && getComputedStyle(el).overflowX === 'auto'));
		};
		await unpinned();
		await scroll(await track.evaluate(el => el.getBoundingClientRect().top + scrollY - 100));
		assert.equal(await track.evaluate(el => el.scrollLeft), 0);
		const box = await track.boundingBox();
		const left = () => track.evaluate(el => el.scrollLeft);
		await page.mouse.move(box.x + box.width * .8, box.y + 60);
		await page.mouse.down();
		await page.mouse.move(box.x + box.width * .4, box.y + 60, { steps: 8 });
		assert(await left() > box.width * .3);
		await page.mouse.up();
		await settle();
		assert.equal(await page.locator('.bs-hscroll.is-dragging').count(), 0);
		await scroll(0);
		await scroll(await track.evaluate(el => el.getBoundingClientRect().top + scrollY));
		assert(await left() > 0);
		assert.equal(await track.evaluate(el => getComputedStyle(el).transform), 'none');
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
		await unpinned();
		await track.evaluate(el => { el.scrollLeft = 0; });
		await settle();
		assert.equal(await left(), 0);
		await track.evaluate(el => { el.scrollLeft = el.scrollWidth; });
		await settle();
		assert(await left() > 0);
		await page.setViewportSize({ width: 1366, height: 768 });
		await settle();
		await unpinned();
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await settle();
		await unpinned();
		assert.equal(await heading.evaluate(el => getComputedStyle(el).animationName), 'none');
		assert.equal(await page.locator('.bs-zhero.is-enhanced').count(), 0);
		assert.equal(await card.evaluate(el => getComputedStyle(el).position), 'relative');
		assert.deepEqual(errors, []);
		console.log('Scroll flow passed', { opacity });
	} finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
