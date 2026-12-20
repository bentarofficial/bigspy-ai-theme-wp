const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const theme = path.resolve(__dirname, '../../bigspy-ai-theme-wp');
const pattern = fs.readFileSync(path.join(theme, 'patterns/route-fares.php'), 'utf8');
const attrs = slug => JSON.parse(pattern.split('wp:bst/' + slug + ' ')[1].split(' /-->')[0]);
const form = { name: 'bst/form', clientId: 'booking', attributes: attrs('form') };
const section = { name: 'bst/section', innerBlocks: [form] };
let edit, click, writes = 0, warnings = 0;
const editor = {
	getBlockRootClientId: () => 'section',
	getBlock: () => section,
	updateBlockAttributes(id, patch) {
		assert.equal(id, 'booking');
		Object.assign(form.attributes, patch);
		writes++;
	},
	createWarningNotice() { warnings++; },
	createInfoNotice() {}
};
const wp = {
	blocks: { registerBlockType(name, settings) { if (name === 'bst/table') edit = settings.edit; } },
	data: { select: () => editor, dispatch: () => editor },
	i18n: { __: s => s },
	blockEditor: { useBlockProps: () => ({}) },
	components: { Button: 'Button' },
	element: { createElement(type, props, label) {
		if (type === 'Button' && label === 'Add missing fare choices to Form') click = props.onClick;
	} }
};
vm.runInNewContext(fs.readFileSync(path.join(theme, 'assets/js/blocks-more.js'), 'utf8'), { window: { wp, bstEditor: {} } });
const table = attrs('table');
edit({ attributes: table, clientId: 'table' });
click();
assert.equal(writes, 0);
const original = form.attributes.fields;
table.data += '\nĐà Nẵng | Cả ngày | 100 | 200\nA,B | Invalid | 50\nEmpty | Trip | ';
table.data = table.data.replace('4 chỗ', 'Xe mới');
click();
click();
assert.equal(writes, 1);
const fields = form.attributes.fields;
['Đà Nẵng', 'Cả ngày', 'Xe mới'].forEach((v, i) => assert.equal(fields[i].options, original[i].options + '\n' + v));
assert.equal(fields[3], original[3]);
assert.equal(warnings, 2);
warnings = 0;
section.innerBlocks.push(form);
click();
section.innerBlocks.pop();
fields[0].type = 'text';
click();
assert.equal(warnings, 2);
assert.equal(writes, 1);
console.log('OK fare editor additions, repeat, invalid labels and ambiguous forms');
