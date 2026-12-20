// Add --submit after the port with tools/playground-page.cjs --test-form for local submissions.
const assert = require('node:assert/strict');
const { chromium } = require('../lib/env.cjs').playwright();

(async () => {
	const url = 'http://127.0.0.1:' + Number(process.argv[2] || 9418);
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		const admin = await browser.newPage();
		await admin.goto(url + '/?bst_autologin=1', { waitUntil: 'domcontentloaded' });
		await admin.goto(url + '/wp-admin/post-new.php', { waitUntil: 'domcontentloaded' });
		await admin.waitForFunction(() => window.wp?.apiFetch);
		const id = await admin.evaluate(async () => {
			const patterns = await wp.apiFetch({ path: '/wp/v2/block-patterns/patterns' });
			const pattern = patterns.find(p => p.name === 'bigspy-ai-theme-wp/route-fares');
			const page = await wp.apiFetch({ path: '/wp/v2/pages', method: 'POST',
				data: { title: 'Route fares', status: 'publish', content: pattern.content } });
			return page.id;
		});
		await admin.goto(url + '/wp-admin/post.php?post=' + id + '&action=edit', { waitUntil: 'domcontentloaded' });
		await admin.waitForFunction(() => window.wp?.data?.select('core/block-editor')?.getBlocks()
			.some(block => block.innerBlocks.some(child => child.name === 'bst/table')));
		await admin.keyboard.press('Escape');
		const original = await admin.evaluate(() => {
			const blocks = wp.data.select('core/block-editor').getBlocks().flatMap(b => b.innerBlocks);
			const table = blocks.find(b => b.name === 'bst/table');
			const form = blocks.find(b => b.name === 'bst/form');
			const editor = wp.data.dispatch('core/block-editor');
			editor.updateBlockAttributes(table.clientId, { data: table.attributes.data + '\nTest route | Test trip | 100 | 200' });
			editor.selectBlock(table.clientId);
			return { id: form.clientId, fields: form.attributes.fields };
		});
		const panel = admin.getByRole('button', { name: 'Scrolling & mobile' });
		if (await panel.getAttribute('aria-expanded') !== 'true') await panel.click();
		const sync = admin.getByRole('button', { name: 'Add missing fare choices to Form' });
		for (let i = 0; i < 2; i++) {
			await sync.click();
			const fields = await admin.evaluate(id => wp.data.select('core/block-editor').getBlockAttributes(id).fields, original.id);
			const expected = structuredClone(original.fields);
			expected[0].options += '\nTest route';
			expected[1].options += '\nTest trip';
			assert.deepEqual(fields, expected);
		}
		console.log('OK Gutenberg fare choices, repeated sync preserves existing fields');
		await admin.close();
		for (const javaScriptEnabled of [false, true]) {
			const page = await browser.newPage({ javaScriptEnabled });
			const errors = [];
			page.on('pageerror', error => errors.push(error.message));
			const response = await page.goto(url + '/?page_id=' + id);
			page.setDefaultTimeout(5000);
			const table = page.locator('.bs-table[data-bs-fares]');
			const form = page.locator('form[data-bs-native-form]');
			assert.equal(await table.locator('tbody tr').count(), 4);
			assert.equal(await form.locator('select').count(), 5);
			if (javaScriptEnabled) {
				await form.locator('[name=phone]').fill('0901234567');
				await table.locator('input[type=search]').fill('Hạ Long');
				assert.equal(await table.locator('tbody tr:visible').count(), 2);
			}
			for (const width of [320, 375, 480, 640, 768, 1024, 1440, 1920]) {
				await page.setViewportSize({ width, height: 800 });
				assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
				assert.ok(await table.getByText('Liên hệ', { exact: true }).isVisible());
				assert.ok(await form.getByText('Yêu cầu báo giá', { exact: true }).isVisible());
				if (!javaScriptEnabled) continue;
				await table.getByRole('button', { name: /^1\.800\.000,/ }).click();
				await checkSelection('Một chiều', '7 chỗ');
				assert.ok((await form.locator('output').textContent()).endsWith('1.800.000'));
				const fee = form.locator('[name=fare_surcharge]');
				await fee.selectOption('100.000');
				assert.ok((await form.locator('output').textContent()).endsWith('1.800.000 + 100.000 = 1.900.000'));
				assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
				await table.getByRole('button', { name: /^Liên hệ,/ }).press('Enter');
				await checkSelection('Khứ hồi', '16 chỗ');
				assert.ok((await form.locator('output').textContent()).endsWith('Liên hệ'));
				await form.locator('[name=car]').selectOption('7 chỗ');
				const returnFee = form.locator('[name=fare_surcharge_return]');
				assert.ok(await fee.isDisabled());
				await returnFee.selectOption('200.000');
				assert.ok((await form.locator('output').textContent()).endsWith('3.300.000'));
				await form.locator('[name=trip]').selectOption('Một chiều');
				assert.ok(await returnFee.isDisabled());
				assert.ok((await form.locator('output').textContent()).endsWith('1.900.000'));
				await fee.selectOption('Không phụ thu');
				assert.ok((await form.locator('output').textContent()).endsWith('1.800.000'));
				await form.locator('[name=route]').selectOption('Tuyến khác');
				assert.equal(await form.locator('output').textContent(), '');
			}
			if (javaScriptEnabled && process.argv.includes('--submit')) {
				assert.equal(await response.headerValue('x-bst-test-mail'), 'disabled', 'Start Playground with --test-form');
				// Respect the native spam guard's minimum three seconds.
				await page.waitForFunction(() => Date.now() / 1000 >= Number(document.querySelector('form[data-bs-native-form]').dataset.ts) + 4);
				await submitFare('Một chiều', 'fare_surcharge_return', 100000);
				await submitFare('Khứ hồi', 'fare_surcharge', 200000);
				console.log('OK server saved selected surcharges and cleared hidden fees');
			}
			async function submitFare(trip, hidden, fee) {
				await table.getByRole('button', { name: /^1\.800\.000,/ }).click();
				await form.locator('[name=phone]').fill('0901234567');
				await form.locator('[name=trip]').selectOption(trip);
				await form.locator('select[name^=fare_surcharge]:enabled').selectOption(trip === 'Một chiều' ? '100.000' : '200.000');
				// Send both fees to check PHP independently of disabled controls.
				await form.evaluate((el, name) => el.addEventListener('formdata', e => {
					e.formData.set(name, name === 'fare_surcharge' ? '100.000' : '200.000');
				}, { once: true }), hidden);
				const pending = page.waitForResponse(r => r.url().endsWith('/admin-ajax.php') && r.request().method() === 'POST');
				await form.getByRole('button', { name: 'Yêu cầu báo giá' }).click();
				const result = await pending;
				assert.ok(result.request().postData().includes('name="' + hidden + '"'));
				const body = await result.json();
				assert.equal(body.ok, true, JSON.stringify(body));
				assert.equal(await result.headerValue('x-bst-test-fee'), String(fee));
				assert.equal(await result.headerValue('x-bst-test-empty'), hidden);
			}
			async function checkSelection(trip, car) {
				assert.deepEqual(await form.locator('select:not([name^=fare_surcharge])').evaluateAll(fields => fields.map(f => f.value)),
					['Hà Nội – Hạ Long', trip, car]);
				assert.equal(await form.locator(':focus').getAttribute('name'), 'route');
				assert.equal(await form.locator('[name=phone]').inputValue(), '0901234567');
			}
			assert.deepEqual(errors, []);
			await page.close();
			console.log('OK WordPress route fares 320–1920, JS', javaScriptEnabled);
		}
	} finally {
		await browser.close();
	}
})();
