const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('../lib/env.cjs').playwright();

(async () => {
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		const page = await browser.newPage();
		const assets = path.resolve(__dirname, '../../bigspy-ai-theme-wp/assets');
		await page.setContent(`<!doctype html><div class="bs-form"><form data-bs-native-form class="bs-native-form">
			<p data-bs-field="a"><input value="Hanoi"></p><p data-bs-field="b"><input></p>
			<p data-bs-field="f_km" class="bs-nf-field"><label><input readonly data-bs-distance='{"from":"a","to":"b"}'
				data-distance-error="Không đo được quãng đường. Hãy kiểm tra hai địa chỉ và thử lại."></label></p>
		<div class="bs-nf-quote" data-bs-quote='{"ok":true,"types":{"f_km":"distance"},"prices":{},"symbol":"₫","decimals":0,
				"lines":[{"id":"l_distance","label":"Distance","expr":"max(15000, {f_km} * 4000)"}]}'
				data-msg-incomplete="Waiting" data-msg-total="Total"><div class="bs-nf-quote__body"></div></div>
		</form></div>`);
		await page.addStyleTag({ path: path.join(assets, 'css/blocks.css') });
		await page.evaluate(() => {
			window.pending = [];
			window.fetch = (_, { body }) => {
				window.lastBody = Object.fromEntries(body);
				return new Promise(resolve => pending.push(data => resolve({ json: () => data })));
			};
		});
		await page.addScriptTag({ path: path.join(assets, 'js/form-quote.js') });
		await page.addScriptTag({ path: path.join(assets, 'js/blocks.js') });
		const quote = page.locator('.bs-nf-quote__body');
		const waiting = async () => assert.equal(await quote.textContent(), 'Waiting');
		await waiting();
		const dest = page.locator('[data-bs-field="b"] input');
		const km = page.locator('[readonly]');
		const request = async (value, count = 1) => {
			await dest.fill(value);
			await dest.dispatchEvent('change');
			await page.waitForFunction(n => pending.length === n, count, { timeout: 2500 });
			assert.equal(await page.evaluate(() => lastBody.to), value);
		};
		const reply = (ok, km = 12) => page.evaluate(data => pending.shift()(data), { ok, km });
		const origin = page.locator('[data-bs-field="a"] input');
		const suggest = async query => {
			await origin.fill(query);
			await page.waitForFunction(() => pending.length, null, { timeout: 2000 });
			assert.equal(await page.evaluate(() => lastBody.suggest), query);
		};
		await suggest('Hà N');
		await origin.fill('Hà');
		await page.evaluate(() => pending.shift()({ suggestions: ['stale'] }));
		assert.equal(await page.locator('option').count(), 0);
		await suggest('Hà Nội');
		await page.evaluate(() => pending.shift()({ suggestions: ['Hà Nội, Việt Nam'] }));
		assert.equal(await origin.evaluate(el => el.list.options[0].value), 'Hà Nội, Việt Nam');
		await origin.fill('Hà Nội, Việt Nam');
		assert.equal(await page.locator('option').count(), 0);
		await request('Hue');
		assert.equal(await page.evaluate(() => lastBody.from), 'Hà Nội, Việt Nam');
		await dest.fill('');
		await reply(true);
		assert.equal(await km.inputValue(), '', 'cleared address');
		await request('Saigon');
		await page.evaluate(() => document.forms[0].reset());
		await page.waitForFunction(() => !document.querySelector('[data-state]'));
		await reply(true);
		assert.equal(await km.inputValue(), '', 'reset');
		await request('Unknown');
		await reply(false);
		await waiting();
		const status = page.locator('[role=status]');
		assert.match(await status.textContent({ timeout: 1500 }), /Không đo/);
		const checkWidths = async () => {
			for (const width of [320, 375, 480, 768, 1024, 1280, 1440, 1920]) {
				await page.setViewportSize({ width, height: 800 });
				assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width));
			}
		};
		await checkWidths();
		await request('Hue');
		await reply(true);
		assert.equal(await status.textContent(), '');
		assert.equal(await km.inputValue(), '12');
		const total = quote.locator('tfoot td');
		assert.equal(await total.textContent({ timeout: 1500 }), '48.000 ₫');
		await checkWidths();
		await request('Haiphong');
		await waiting();
		await request('Nearby', 2);
		// The newer route completes first. A late response must not replace its quote.
		await page.evaluate(() => pending.pop()({ ok: true, km: 2 }));
		assert.equal(await total.textContent({ timeout: 1500 }), '15.000 ₫');
		await reply(true, 50);
		assert.equal(await km.inputValue(), '2');
		assert.equal(await total.textContent(), '15.000 ₫');
		await page.evaluate(() => document.forms[0].reset());
		await page.waitForFunction(() => !document.querySelector('[data-state]'));
		await waiting();
		assert.equal(await km.inputValue(), '');
		console.log('Distance response, reset, error and recovery OK');
	} finally { await browser.close(); }
})();
