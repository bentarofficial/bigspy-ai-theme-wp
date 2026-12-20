// Run with tools/playground-page.cjs on a disposable local WordPress instance.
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
		await admin.close();
		for (const javaScriptEnabled of [false, true]) {
			const page = await browser.newPage({ javaScriptEnabled });
			const errors = [];
			page.on('pageerror', error => errors.push(error.message));
			await page.goto(url + '/?page_id=' + id);
			page.setDefaultTimeout(5000);
			const table = page.locator('.bs-table[data-bs-fares]');
			const form = page.locator('form[data-bs-native-form]');
			assert.equal(await table.locator('tbody tr').count(), 4);
			assert.equal(await form.locator('select').count(), 3);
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
				await table.getByRole('button', { name: /^Liên hệ,/ }).press('Enter');
				await checkSelection('Khứ hồi', '16 chỗ');
				assert.ok((await form.locator('output').textContent()).endsWith('Liên hệ'));
				await form.locator('[name=car]').selectOption('7 chỗ');
				assert.ok((await form.locator('output').textContent()).endsWith('3.100.000'));
				await form.locator('[name=route]').selectOption('Tuyến khác');
				assert.equal(await form.locator('output').textContent(), '');
			}
			async function checkSelection(trip, car) {
				assert.deepEqual(await form.locator('select').evaluateAll(fields => fields.map(f => f.value)),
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
