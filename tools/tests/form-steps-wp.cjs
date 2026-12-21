// Run against tools/playground-page.cjs --test-form only.
// For a fresh CF7 install add --cf7=<unpacked plugin directory> to the server
// and run node tools/tests/form-steps-wp.cjs 9418 --cf7.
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
		const cf7 = process.argv.includes('--cf7');
		const id = await page.evaluate(async withPlugin => {
			const attrs = { provider: 'bigspy', rememberChoices: true, formKey: crypto.randomUUID(), fields: [
				{ id: 'f_phone', name: 'phone', type: 'tel', label: 'Phone', required: true, step: 'Contact' },
				{ id: 'f_options', name: 'extras', type: 'checkbox', label: 'Extras', required: true, options: 'A\nB' },
				{ id: 'f_note', name: 'message', type: 'textarea', label: 'Message', step: 'Confirm' },
			] };
			const block = data => '<!-- wp:bst/form ' + JSON.stringify(data) + ' /-->';
			let content = block(attrs);
			if (withPlugin) {
				const entry = window.bstEditor?.forms?.find(([provider]) => provider === 'cf7');
				if (!entry) throw Error('Missing Contact Form 7 in the editor picker');
				content += '\n\n' + block({ provider: 'cf7', formId: entry[1] });
			}
			const post = await wp.apiFetch({ path: '/wp/v2/pages', method: 'POST', data: {
				title: 'Steps', status: 'publish', content,
			} });
			return post.id;
		}, cf7);
		await page.goto(url + '/?page_id=' + id);
		const form = page.locator('form[data-bs-native-form]');
		const phone = form.locator('[name=phone]');
		const choice = form.locator('[type=checkbox]').last();
		const next = form.locator('[data-bs-next]');
		const plugin = page.locator('form.wpcf7-form:not([data-bs-native-form])');
		if (cf7) {
			await plugin.locator('[name=your-name]').fill('Test');
			await plugin.locator('[type=submit]').click();
			await plugin.locator('.wpcf7-not-valid-tip').first().waitFor();
			assert.equal(await form.locator('.wpcf7-not-valid-tip').count(), 0);
		}
		for (const width of [320, 375, 414, 768, 1024, 1280, 1440, 1920]) {
			await page.setViewportSize({ width, height: 800 });
			await phone.fill('0901234567');
			await next.click();
			assert.ok(await form.locator('[data-name=extras] .wpcf7-not-valid-tip').isVisible());
			await choice.check();
			await next.click();
			if (cf7) {
				assert.equal(await plugin.locator('[name=your-name]').inputValue(), 'Test');
				assert.ok(await plugin.locator('.wpcf7-not-valid-tip').first().isVisible());
			}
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
		await form.locator('.wpcf7-response-output').waitFor();
		assert.ok(await form.evaluate(el => el.classList.contains('sent')));
		assert.equal(await form.getAttribute('data-bs-at'), '0');
		assert.ok(await phone.isVisible());
		assert.equal(await phone.inputValue(), '');
		assert.equal(await choice.isChecked(), false);
		assert.deepEqual(await draft(), []);
		if (cf7) {
			assert.equal(await plugin.locator('[data-bs-next]').count(), 0);
			await plugin.locator('[name=your-name]').fill('Test');
			await plugin.locator('[name=your-email]').fill('test@example.org');
			await plugin.locator('[name=your-subject]').fill('Test');
			await plugin.locator('[name=your-message]').fill('Test');
			await plugin.locator('[type=submit]').click();
			await page.locator('form.wpcf7-form.sent:not([data-bs-native-form])').waitFor();
			assert.equal(await form.getAttribute('data-bs-at'), '0');
			console.log('OK Contact Form 7 validation and submission');
		}
		console.log('OK WordPress form steps 320–1920, PHP validation and reset');
	} finally { await browser.close(); }
})();
