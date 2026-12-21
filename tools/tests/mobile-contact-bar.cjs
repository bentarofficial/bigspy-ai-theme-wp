const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('../lib/env.cjs').playwright();

(async () => {
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		for (const touch of [true, false]) {
			const page = await browser.newPage({ hasTouch: touch, reducedMotion: 'reduce' });
			await page.setContent(`<!doctype html><body class="bs-has-mobile-bar" style="margin:0">
				<main style="height:150vh"></main>
				<footer><input type="tel"><textarea></textarea><div contenteditable>Text</div>
				<input readonly><input type="checkbox"><button>Send</button></footer>
				<div class="bs-fc bs-fc--m-bar bs-fc--d-stack"><div class="bs-fc__list">
				<a class="bs-fc__btn" href="tel:123">Call</a></div></div>`);
			await page.addStyleTag({ path: path.resolve(__dirname, '../../bigspy-ai-theme-wp/assets/css/float-contact.css') });
			const bar = page.locator('.bs-fc');
			const cdp = await page.context().newCDPSession(page);
			await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: 24 } });
			for (const width of [320, 375, 414, 549, 550, 768, 1280, 1920]) {
				await page.setViewportSize({ width, height: 640 });
				await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
				if (width < 550) {
					const footer = await page.locator('footer').boundingBox();
					const box = await bar.boundingBox();
					assert.equal(box.height, 84);
					assert.ok(footer.y + footer.height <= box.y, 'footer clears bar');
				}
				for (const field of ['[type=tel]', 'textarea', '[contenteditable]', '[readonly]', '[type=checkbox]', 'button']) {
					await page.locator(field).focus();
					const editing = ['[type=tel]', 'textarea', '[contenteditable]'].includes(field);
					assert.equal(await bar.isVisible(), !(touch && width < 550 && editing), `${touch} ${width} ${field}`);
				}
				await page.keyboard.press('Tab');
				assert.equal(await page.evaluate(() => document.activeElement.tagName), 'A');
			}
			await page.addStyleTag({ path: path.resolve(__dirname, '../../bigspy-ai-theme-wp/assets/css/woocommerce.css') });
			await page.evaluate(() => {
				document.body.classList.add('bs-product-mobile-bar');
				document.body.insertAdjacentHTML('afterbegin', '<form class="cart"><input></form>');
				document.body.insertAdjacentHTML('beforeend', '<div class="bs-product-mobile-purchase" data-product-purchase-bar><button data-product-purchase-trigger>Buy</button></div>');
			});
			await page.addScriptTag({ path: path.resolve(__dirname, '../../bigspy-ai-theme-wp/assets/js/woocommerce-product.js') });
			const buy = page.locator('[data-product-purchase-bar]');
			for (const width of [320, 549, 550, 767, 768, 1920]) {
				await page.setViewportSize({ width, height: 640 });
				await page.evaluate(() => window.scrollTo(0, 0));
				await page.waitForSelector('.is-form-visible', { state: 'attached' });
				if (width >= 768) {
					assert.equal(await buy.isVisible(), false);
					continue;
				}
				await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
				await page.waitForSelector('.is-form-visible', { state: 'detached' });
				await buy.evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
				const purchase = await buy.boundingBox();
				const contact = await bar.boundingBox();
				const footer = await page.locator('footer').boundingBox();
				assert.ok(contact.y + contact.height <= purchase.y + 1, 'contact clears purchase');
				assert.ok(footer.y + footer.height <= (width < 550 ? contact.y : purchase.y) + 1, 'footer clears fixed bars');
				await page.locator('textarea').focus();
				assert.equal(await buy.isVisible(), !touch);
				await page.locator('textarea').blur();
			}
			await page.setViewportSize({ width: 320, height: 640 });
			await page.locator('form.cart').evaluate(form => {
				form.innerHTML = '<select><option>Red</option></select><select disabled><option value=""></option></select>' +
					'<select name="size"><option value="">Size</option><option>L</option></select>' +
					'<button type="button" class="single_add_to_cart_button disabled">Add</button>';
				form.querySelector('button').onclick = () => form.dataset.added = 'yes';
			});
			const trigger = buy.locator('button');
			await trigger.evaluate(button => button.click());
			assert.equal(await page.evaluate(() => document.activeElement.name), 'size');
			await page.locator('[name=size]').selectOption('L');
			await trigger.evaluate(button => button.click());
			assert.equal(await page.locator('form.cart').getAttribute('data-added'), null);
			await page.locator('.single_add_to_cart_button').evaluate(button => button.classList.remove('disabled'));
			await trigger.evaluate(button => button.click());
			assert.equal(await page.locator('form.cart').getAttribute('data-added'), 'yes');
			await page.close();
		}
		console.log('Mobile bar: touch and mouse, 320–1920, footer, safe area and keyboard OK');
	} finally {
		await browser.close();
	}
})().catch(error => { console.error(error); process.exitCode = 1; });
