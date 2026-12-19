/* Browser regression for banner grids and sticky section links. Run with node tools/tests/banner-flow.cjs. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('../lib/env.cjs').playwright();
const assets = path.resolve(__dirname, '../../bigspy-ai-theme-wp/assets');
const cards = ['icon-box', 'image-box', 'testimonial', 'team', 'price'].map(name =>
	`<div class="bs-column"><div class="bs-${name}"><p>Service</p><a class="bs-btn" href="#quote">Quote</a></div></div>`).join('');
const cell = i => `<a href="#quote" class="bs-bgrid__item bs-bgrid__item--${i}">
	<span class="bs-bgrid__bg"></span><span class="bs-bgrid__text"><span class="bs-bgrid__sub">Services</span>
	<span class="bs-bgrid__title">${'Long campaign headline '.repeat(5)}</span></span></a>`;
(async () => {
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		const page = await browser.newPage();
		await page.setContent(`<body style="--bs-sticky-h:108px">
			<header id="masthead" class="bs-header has-sticky"><div class="bs-header__sticky"><div style="height:108px">Menu</div></div></header>
			<main class="bs-main bs-content"><div class="bs-banner"><a href="#quote">Quote</a></div>
			<h2 class="bs-heading">Services</h2><div class="bs-bgrid bs-bgrid--hover-lift">${[1,2,3].map(cell).join('')}</div>
			<div class="bs-gallery bs-gallery--hover-zoom"><div class="bs-gallery__grid">
				${'<figure class="bs-gallery__item"><a href="#quote"><span class="bs-gallery__frame"><img class="bs-gallery__img" width="400" height="200" alt=""></span></a><figcaption class="bs-gallery__caption">'.concat('campaign'.repeat(12), '</figcaption></figure>').repeat(4)}
			</div></div>
			<div class="bs-marquee"><div class="bs-marquee__track"><span>Services</span></div>
				<div class="bs-marquee__track" aria-hidden="true"><span>Services</span></div></div>
			<div class="bs-ticker bs-ticker--fade" tabindex="0" data-bs-ticker='{"mode":"loop","widths":["50%","65%","85%"],"speed":50}'>
				<div class="bs-ticker__track"><div class="bs-ticker__sequence">
					${'<div class="bs-ticker__slide"><a href="#quote">Quote</a></div>'.repeat(4)}
				</div></div>
			</div>
			<div class="bs-posts-block bs-posts--center bs-posts-hover--lift">
				<div class="bs-block-grid bs-posts bs-posts--grid">
					${['Project'.repeat(12), 'Short', 'Third'].map(title => `<article class="bs-card bs-card--shadow">
						<div class="bs-card__body"><h3 class="bs-card__title"><a href="#quote">${title}</a></h3>
						<a class="bs-card__more bs-card__more--button" href="#quote">Read more</a></div></article>`).join('')}
				</div>
			</div>
			<div class="bs-products-wrap bs-product-card--elevated bs-product-hover--zoom">
				<div class="bs-products-block woocommerce">
					<ul class="products bs-products-grid" style="--bs-cols-m:2">
						<li class="product bs-product">
							<div class="bs-product__media bs-ratio--1-1"><img class="bs-product__img" alt=""></div>
							<div class="bs-product__body"><h3 class="bs-product__title">Product</h3>
								<div class="bs-product__actions"><a class="button" href="#quote">View product options</a></div>
							</div>
						</li>
					</ul>
				</div>
			</div>
			<div class="bs-row">${cards}</div><section class="bs-section" id="quote"><a class="bs-btn" href="#masthead">Back</a></section>
			<footer style="height:120vh"></footer></main></body>`);
		for (const file of ['main','blocks','woocommerce']) await page.addStyleTag({ path: path.join(assets, 'css', file + '.css') });
		await page.addScriptTag({ path: path.join(assets, 'js/main.js') });
		await page.addScriptTag({ path: path.join(assets, 'js/marquee.js') });
		await page.addScriptTag({ path: path.join(assets, '../blocks/ticker/view.js') });
		const ticker = page.locator('.bs-ticker');
		for (const width of [320, 375, 768, 1200, 1920]) {
			await page.setViewportSize({ width, height: 760 });
			await page.emulateMedia({ reducedMotion: 'reduce' });
			const item = page.locator('.bs-bgrid__item').first();
			await item.hover();
			assert.equal(await item.evaluate(el => getComputedStyle(el).transform), 'none');
			assert.ok(await page.locator('.bs-bgrid__text').evaluateAll(nodes => nodes.every(el =>
				el.offsetHeight <= el.parentElement.clientHeight && el.scrollWidth <= el.parentElement.clientWidth)), 'clipped title at ' + width);
			const photo = page.locator('.bs-gallery__img').first();
			await photo.hover();
			assert.equal(await photo.evaluate(el => getComputedStyle(el).transform), 'none');
			const gallery = await page.locator('.bs-gallery__item').evaluateAll(items => ({
				gap: items[1].getBoundingClientRect().left - items[0].getBoundingClientRect().right,
				columns: items.filter(el => el.offsetTop === items[0].offsetTop).length,
				fits: items.every(el => el.scrollWidth <= el.clientWidth)
			}));
			assert.deepEqual(gallery, { gap: 12, columns: width <= 375 ? 2 : width === 768 ? 3 : 4, fits: true });
			assert.equal(await page.locator('.bs-marquee__track').first().evaluate(el => parseFloat(getComputedStyle(el).animationDuration) / el.childElementCount), 60);
			await page.waitForFunction(() => document.querySelectorAll('.bs-ticker__sequence').length === 1);
			assert.ok(await ticker.evaluate(el => { el.scrollLeft = 240; return el.scrollLeft > 0; }));
			await page.emulateMedia({ reducedMotion: 'no-preference' });
			await ticker.locator('[inert]').first().waitFor({ state: 'attached' });
			assert.equal(await ticker.evaluate(el => el.scrollLeft), 0);
			await ticker.focus();
			for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
			assert.ok(await ticker.evaluate(el => el.scrollLeft > 0 && el.contains(document.activeElement)));
			await page.keyboard.press('Tab');
			assert.equal(await ticker.evaluate(el => el.scrollLeft), 0);
			await page.emulateMedia({ reducedMotion: 'reduce' });
			const more = page.locator('.bs-card__more').first();
			await more.hover();
			assert.ok(await page.locator('.bs-card').evaluateAll(cards => cards.every(card => {
				const button = card.querySelector('.bs-card__more');
				return card.scrollWidth <= card.clientWidth && getComputedStyle(card).transform === 'none' &&
					getComputedStyle(button).transform === 'none' &&
					Math.abs(button.offsetLeft * 2 + button.offsetWidth - card.clientWidth) <= 2;
			})), 'post layout or reduced motion at ' + width);
			const product = page.locator('.bs-product__actions .button');
			await product.hover();
			assert.ok(await page.locator('.bs-product, .bs-product__img, .bs-product__actions .button')
				.evaluateAll(nodes => nodes.length === 3 && nodes.every(el => getComputedStyle(el).transform === 'none')),
				'product hover motion at ' + width);
			await (width === 768 ? more : width === 320 ? product : item).click();
			await page.waitForSelector('.is-stuck');
			await page.waitForFunction(() => document.querySelector('#quote').getBoundingClientRect().top < 200);
			const gap = await page.evaluate(() => document.querySelector('#quote').getBoundingClientRect().top -
				document.querySelector('.bs-header__sticky').getBoundingClientRect().bottom);
			assert.ok(gap >= 0 && gap <= 24, 'sticky gap ' + gap);
			await page.locator('#quote a').click();
			await page.waitForFunction(() => scrollY === 0);
			assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
		}
		await page.emulateMedia({ reducedMotion: 'no-preference' });
		await page.locator('.bs-bgrid__title').evaluateAll(nodes => nodes.forEach(el => { el.textContent = 'Short'; }));
		assert.equal(await page.locator('.bs-bgrid').evaluate(el => el.offsetHeight), 460);
		await page.locator('.bs-bgrid__item').first().hover();
		await page.waitForFunction(() => getComputedStyle(document.querySelector('.bs-bgrid__item')).transform !== 'none');
		await page.locator('.bs-product__actions .button').hover();
		await page.waitForFunction(() => getComputedStyle(document.querySelector('.bs-product')).transform !== 'none');
		console.log('Banner flow OK');
	} finally { await browser.close(); }
})();
