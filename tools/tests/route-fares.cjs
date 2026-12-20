const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../lib/env.cjs').playwright();

(async () => {
	const theme = path.resolve(__dirname, '../../bigspy-ai-theme-wp');
	const pattern = fs.readFileSync(path.join(theme, 'patterns/route-fares.php'), 'utf8');
	const attrs = slug => JSON.parse(pattern.split('wp:bst/' + slug + ' ')[1].split(' /-->')[0]);
	const table = attrs('table');
	assert.equal(table.farePicker, true);
	const [head, ...rows] = table.data.split('\n').map(row => row.split(' | '));
	const cells = (row, tag) => row.map(value => '<' + tag + '>' + value + '</' + tag + '>').join('');
	const selects = attrs('form').fields.filter(f => f.type === 'select').map(f =>
		'<div data-bs-field="' + f.id + '"' + (f.show ? " data-bs-show='" + JSON.stringify(f.show) + "'" : '') +
		'><select name="' + f.name + '">' + cells(f.options.split('\n'), 'option') + '</select></div>').join('');
	const section = '<section class="bs-section"><figure class="bs-table bs-table--m-cards" data-bs-table="search" data-bs-fares>' +
		'<div class="bs-table__scroll"><table><thead><tr>' + cells(head, 'th') + '</tr></thead><tbody>' +
		rows.map(row => '<tr>' + cells(row, 'td') + '</tr>').join('') + '</tbody></table></div></figure>' +
		'<form data-bs-native-form>' + selects + '<input name="phone" value="123"></form></section>';
	const browser = await chromium.launch({ executablePath: process.env.BST_CHROME || undefined });
	try {
		const page = await browser.newPage();
		await page.setContent(section + section + section.replace('data-bs-fares', '') + section.replace('name="trip"', 'name="other"'));
		await page.addStyleTag({ path: path.join(theme, 'assets/css/blocks.css') });
		const errors = [];
		page.on('pageerror', err => errors.push(err.message));
		await page.addScriptTag({ path: path.join(theme, 'assets/js/blocks.js') });
		await page.addScriptTag({ path: path.join(theme, 'assets/js/table.js') });
		assert.equal(await page.locator('button').count(), 24);
		const target = page.locator('section').nth(1);
		await target.locator('input[type=search]').fill('Hạ Long');
		for (const width of [320, 375, 480, 768, 1024, 1280, 1440, 1920]) {
			await page.setViewportSize({ width, height: 800 });
			for (const [r, c] of [[2, 3], [3, 4]]) {
				const button = target.getByRole('button', { name: new RegExp('^' + rows[r][c] + ',') });
				if (r === 2) await button.click();
				else await button.press('Enter');
				assert.deepEqual(await target.locator('form').evaluate(f => Object.fromEntries(new FormData(f))),
					{ route: rows[r][0], trip: rows[r][1], car: head[c], [r === 2 ? 'fare_surcharge' : 'fare_surcharge_return']: 'Không phụ thu', phone: '123' });
				assert.equal(await page.locator(':focus').getAttribute('name'), 'route');
				assert.ok((await target.locator('output').textContent()).endsWith(rows[r][c]));
				assert.ok(await button.evaluate(b => b.getBoundingClientRect().right <= innerWidth), String(width));
			}
		}
		await target.locator('[name=car]').selectOption(head[3]);
		assert.ok((await target.locator('output').textContent()).endsWith(rows[3][3]));
		const fee = target.locator('[name=fare_surcharge_return]');
		await fee.selectOption('200.000');
		assert.ok((await target.locator('output').textContent()).endsWith('3.100.000 + 200.000 = 3.300.000'));
		await target.locator('[name=trip]').selectOption('Một chiều');
		assert.equal(await fee.isDisabled(), true);
		assert.equal(await target.locator('[name=fare_surcharge] option').count(), 2);
		assert.ok((await target.locator('output').textContent()).endsWith(rows[2][3]));
		await target.locator('[name=trip]').selectOption('Khứ hồi');
		await fee.evaluate(f => { f.selectedOptions[0].value = '2.50'; f.dispatchEvent(new Event('change')); });
		assert.ok((await target.locator('output').textContent()).endsWith('3.100.000'));
		await target.locator('[name=route]').selectOption('Tuyến khác');
		assert.equal(await target.locator('output').textContent(), '');
		await target.locator('form').evaluate(f => f.reset());
		await target.locator('output').waitFor({ state: 'visible' });
		assert.ok((await target.locator('output').textContent()).endsWith(rows[0][2]));
		assert.equal(await page.locator('select').first().inputValue(), rows[0][0]);
		assert.deepEqual(errors, []);
		console.log('OK route fares, keyboard, isolation and fallback, 320–1920');
	} finally {
		await browser.close();
	}
})();
