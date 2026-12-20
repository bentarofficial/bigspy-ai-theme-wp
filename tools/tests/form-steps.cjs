const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('../lib/env.cjs').playwright();

(async () => {
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		const page = await browser.newPage();
		const assets = path.resolve(__dirname, '../../bigspy-ai-theme-wp/assets');
		await page.setContent(`<!doctype html><div class="bs-form"><form novalidate data-bs-native-form
			class="bs-native-form" data-msg-required="Required" data-msg-tel="Invalid phone" data-msg-email="Invalid email">
			<ol class="bs-nf-progress"><li>Contact</li><li>Confirm</li></ol>
			<div data-bs-step="0" class="bs-nf-step">
				<span class="wpcf7-form-control-wrap" data-name="phone"><input name="phone" type="tel" required></span>
				<span class="wpcf7-form-control-wrap" data-name="email" hidden><input type="email" name="email" disabled value="bad"></span>
				<button type="button" data-bs-next>Next</button>
			</div>
			<div data-bs-step="1" class="bs-nf-step" hidden>
				<button type="button" data-bs-back>Back</button><button type="submit">Send</button>
			</div>
			<div class="wpcf7-response-output" hidden></div>
		</form></div>`);
		await page.addStyleTag({ path: path.join(assets, 'css/blocks.css') });
		await page.addScriptTag({ path: path.join(assets, 'js/blocks.js') });
		await page.evaluate(() => {
			window.fetch = async () => ({ json: async () => ({ errors: { phone: 'Rejected' }, message: 'Retry' }) });
		});
		const phone = page.locator('[name=phone]');
		const tip = page.locator('.wpcf7-not-valid-tip');
		for (const width of [320, 375, 414, 768, 1024, 1280, 1440, 1920]) {
			await page.setViewportSize({ width, height: 800 });
			await phone.fill('');
			await page.click('[data-bs-next]');
			assert.deepEqual(await tip.allTextContents(), ['Required']);
			await phone.fill('abc');
			await phone.press('Enter');
			assert.deepEqual(await tip.allTextContents(), ['Invalid phone']);
			await phone.fill('+84 912345678');
			await phone.press('Enter');
			await page.click('[data-bs-back]');
			assert.equal(await phone.inputValue(), '+84 912345678');
			await page.click('[data-bs-next]');
			assert.equal(await page.textContent('[aria-current=step]'), 'Confirm');
			await page.click('[type=submit]');
			await page.waitForSelector('.wpcf7-not-valid-tip:visible', { timeout: 2000 });
			assert.deepEqual(await tip.allTextContents(), ['Rejected']);
			assert.equal(await page.textContent('[aria-current=step]'), 'Contact');
			assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
		}
		await page.evaluate(() => {
			document.querySelector('[data-bs-next]').insertAdjacentHTML('beforebegin', `
				<span data-bs-field="extras" data-bs-req="1" class="wpcf7-form-control-wrap">
					<input type="checkbox" name="extras[]" value="A"><input type="checkbox" name="extras[]" value="B">
				</span>
				<span data-bs-field="details" data-bs-req-when='{"rules":[{"field":"extras","op":"is","value":"B"}]}' class="wpcf7-form-control-wrap">
					<input type="checkbox" name="details[]" value="C">
				</span>`);
		});
		const extras = page.locator('[data-bs-field=extras] input');
		for (const width of [320, 375, 414, 768, 1024, 1280, 1440, 1920]) {
			await page.setViewportSize({ width, height: 800 });
			await page.click('[data-bs-next]');
			assert.deepEqual(await tip.allTextContents(), ['Required']);
			await extras.last().check();
			await page.click('[data-bs-next]');
			assert.equal(await page.locator('[data-bs-field=details] .wpcf7-not-valid-tip').count(), 1);
			assert.deepEqual(await tip.allTextContents(), ['Required']);
			const details = page.locator('[data-bs-field=details] input');
			await details.check();
			await page.click('[data-bs-next]');
			assert.equal(await page.textContent('[aria-current=step]'), 'Confirm');
			await page.click('[data-bs-back]');
			await details.uncheck();
			await extras.last().uncheck();
			await extras.first().check();
			await page.click('[data-bs-next]');
			assert.equal(await page.textContent('[aria-current=step]'), 'Confirm');
			await extras.first().evaluate(el => { el.checked = false; });
			await page.click('[type=submit]');
			assert.deepEqual(await tip.allTextContents(), ['Required']);
			assert.equal(await page.textContent('[aria-current=step]'), 'Contact');
		}
		console.log('Form step validation, checkbox groups, back and server errors OK at 8 widths');
	} finally { await browser.close(); }
})();
