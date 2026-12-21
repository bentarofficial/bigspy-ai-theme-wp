const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('../lib/env.cjs').playwright();

(async () => {
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		for (const blocked of [false, true]) {
			const page = await browser.newPage();
			const errors = [];
			page.on('pageerror', err => errors.push(err.message));
			if (blocked) {
				await page.addInitScript(() => Object.defineProperty(window, 'sessionStorage', {
					get() { throw new DOMException('Storage blocked', 'SecurityError'); }
				}));
			}
			await page.route('https://form.test/', route => route.fulfill({
				contentType: 'text/html',
				body: `<!doctype html><form data-bs-native-form data-bs-choices="schema">
					<div data-bs-step="0" class="bs-nf-step">
						<span data-bs-field="trip"><input type="radio" name="trip" value="return"></span>
						<span data-bs-field="city"><select name="city" data-bs-search>
							<option value="">City</option><option value="hn">Hanoi</option>
						</select></span>
						<button type="button" data-bs-next>Next</button>
					</div>
					<div data-bs-step="1" class="bs-nf-step" hidden>Confirm</div>
				</form>
				<form class="wpcf7-form"><input type="radio" name="external"></form>`
			}));
			const load = async () => {
				await page.goto('https://form.test/');
				await page.addScriptTag({ path: path.resolve(__dirname, '../../bigspy-ai-theme-wp/assets/js/blocks.js') });
			};
			const combo = page.getByRole('combobox');
			const trip = page.locator('[name=trip]');
			await load();
			await page.check('[name=external]');
			if (!blocked) assert.equal(await page.evaluate(() => sessionStorage.length), 0);
			await trip.check();
			await combo.fill('Han');
			await combo.press('Enter');
			assert.equal(await page.inputValue('select'), 'hn');
			assert.ok(await combo.isVisible(), 'Choosing an option must stay on the current step');
			await combo.press('Enter');
			assert.ok(await page.isVisible('[data-bs-step="1"]'));
			await load();
			assert.equal(await trip.isChecked(), !blocked);
			assert.equal(await combo.inputValue(), blocked ? '' : 'Hanoi');
			await page.evaluate(() => document.forms[0].reset());
			if (!blocked) assert.equal(await page.evaluate(() => sessionStorage.length), 0);
			assert.deepEqual(errors, []);
			await page.close();
		}
		console.log('Keyboard selection, radio and select restore, blocked storage and reset OK');
	} finally { await browser.close(); }
})();
