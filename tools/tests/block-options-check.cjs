/** Verify the option audit on tiny fixtures, including truly unused attributes. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bst-options-'));
function write(file, text) {
	const target = path.join(root, 'bigspy-ai-theme-wp', file);
	fs.mkdirSync(path.dirname(target), { recursive: true });
	fs.writeFileSync(target, text);
}
function block(slug, render, ...keys) {
	write('blocks/' + slug + '/block.json', JSON.stringify({
		attributes: Object.fromEntries(keys.map(k => [k, {}])),
		providesContext: slug === 'accordion' ? { 'bst/accordionTitleTag': 'titleTag' } : {}
	}));
	write('blocks/' + slug + '/render.php', render);
}
try {
	const checker = path.join(root, 'tools/check-block-options.js');
	fs.mkdirSync(path.dirname(checker));
	fs.copyFileSync(path.join(__dirname, '../check-block-options.js'), checker);
	write('assets/js/blocks-test.js', 'a.formKey; a.liveCount; a.buttonColor; a.disabled; a.titleTag; a.alignMobile; a.unused;');
	write('inc/form-native.php', "$a['formKey']");
	write('inc/search-block.php', "$a['liveCount']");
	write('inc/listing/sponsored.php', "$a['buttonColor']");
	write('blocks/tabs/render.php', "$ia['disabled']");
	block('form', 'bst_native_form_markup($a)', 'formKey', 'unused');
	block('listing-search', 'bst_render_listing_search($a)', 'liveCount');
	block('listing-grid', 'bst_render_listing_grid($a)', 'buttonColor');
	block('tab', '', 'disabled');
	block('accordion', '', 'titleTag');
	block('buttons', "foreach (array('Mobile'=>'m') as $dev=>$v) $a['align' . $dev];", 'alignMobile');
	block('unrelated', '', 'liveCount', 'buttonColor', 'formKey');
	const result = execFileSync(process.execPath, [checker], { encoding: 'utf8' });
	assert.deepEqual(result.trim().split(/\r?\n/), [
		'! form.unused: not found in render',
		'! unrelated.liveCount: not found in render',
		'! unrelated.buttonColor: not found in render',
		'! unrelated.formKey: not found in render',
		'check-block-options: 7 blocks, 4 warning(s).'
	]);
	console.log('Block option audit fixtures passed.');
} finally {
	fs.rmSync(root, { recursive: true, force: true });
}
