// Run against tools/playground-page.cjs --test-form only.
const assert = require('node:assert/strict');
const { chromium } = require('../lib/env.cjs').playwright();

(async () => {
	const url = 'http://127.0.0.1:' + Number(process.argv[2] || 9418);
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		const page = await browser.newPage();
		page.setDefaultNavigationTimeout(60000);
		const response = await page.goto(url);
		assert.equal(await response.headerValue('x-bst-test-mail'), 'disabled');
		await page.goto(url + '/?bst_autologin=1', { waitUntil: 'domcontentloaded' });
		await page.goto(url + '/wp-admin/post-new.php', { waitUntil: 'domcontentloaded' });
		await page.waitForFunction(() => window.wp?.apiFetch);
		const id = await page.evaluate(async () => {
			const attrs = { provider: 'bigspy', rememberChoices: true, formKey: crypto.randomUUID(), fields: [
				{ id: 'f_phone', name: 'phone', type: 'tel', label: 'Phone', required: true, step: 'Contact' },
				{ id: 'f_options', name: 'extras', type: 'checkbox', label: 'Extras', required: true, options: 'A\nB' },
				{ id: 'f_note', name: 'message', type: 'textarea', label: 'Message', step: 'Confirm' },
			] };
			const post = await wp.apiFetch({ path: '/wp/v2/pages', method: 'POST', data: {
				title: 'Steps', status: 'publish', content: '<!-- wp:bst/form ' + JSON.stringify(attrs) + ' /-->',
			} });
			return post.id;
		});
		await page.goto(url + '/?page_id=' + id);
		const form = page.locator('form[data-bs-native-form]');
		const phone = form.locator('[name=phone]');
		const choice = form.locator('[type=checkbox]').last();
		const next = form.locator('[data-bs-next]');
		for (const width of [320, 375, 414, 768, 1024, 1280, 1440, 1920]) {
			await page.setViewportSize({ width, height: 800 });
			await phone.fill('0901234567');
			await next.click();
			assert.ok(await form.locator('[data-name=extras] .wpcf7-not-valid-tip').isVisible());
			await choice.check();
			await next.click();
			assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
			await form.locator('[data-bs-back]').click();
			assert.equal(await phone.inputValue(), '0901234567');
			assert.ok(await choice.isChecked());
			await choice.uncheck();
		}
		await choice.check();
		const draft = () => page.evaluate(() => Object.keys(sessionStorage).filter(k => k.startsWith('bs-choices:')).map(k => JSON.parse(sessionStorage[k])));
		assert.deepEqual(await draft(), [[false, true]]);
		await page.reload();
		assert.ok(await choice.isChecked());
		assert.equal(await phone.inputValue(), '');
		await phone.fill('0901234567');
		await next.click();
		await page.waitForFunction(() => Date.now() / 1000 >= Number(document.querySelector('[data-bs-native-form]').dataset.ts) + 4);
		async function submit() {
			const pending = page.waitForResponse(r => r.url().endsWith('/admin-ajax.php') && r.request().method() === 'POST');
			await form.locator('[type=submit]').click();
			return (await pending).json();
		}
		await form.evaluate(el => el.addEventListener('formdata', e => e.formData.set('phone', 'abc'), { once: true }));
		const rejected = await submit();
		assert.ok(rejected.errors?.phone, JSON.stringify(rejected));
		assert.deepEqual(await draft(), [[false, true]]);
		await form.locator('[data-name=phone] .wpcf7-not-valid-tip').waitFor();
		assert.ok(await choice.isChecked());
		await next.click();
		const result = await submit();
		assert.equal(result.ok, true, JSON.stringify(result));
		await page.locator('form.sent .wpcf7-response-output').waitFor();
		assert.equal(await form.getAttribute('data-bs-at'), '0');
		assert.ok(await phone.isVisible());
		assert.equal(await phone.inputValue(), '');
		assert.equal(await choice.isChecked(), false);
		assert.deepEqual(await draft(), []);
		console.log('OK WordPress form steps 320–1920, PHP validation and reset');
	} finally { await browser.close(); }
})();
