const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.resolve(__dirname, '../../bigspy-ai-theme-wp/assets/js/blocks-editor.js'), 'utf8');
const helpers = source.slice(source.indexOf('function nfRefs('), source.indexOf('function NfCondition('));
const { problems, users } = new Function('__', helpers + '\nreturn { problems: nfProblems, users: nfDistanceUsers };')(s => s);
const a = { id: 'f_a', name: 'a', type: 'text' };
const b = { id: 'f_b', name: 'b', type: 'select' };
const km = { id: 'f_km', name: 'km', type: 'distance', from: a.id, to: b.id, geocoder: 'https://geo.example.org', router: 'http://routes.example.org/osrm' };
const fields = [a, b, km];
assert.deepEqual(problems(fields), {});
for (const field of [a, b]) {
	assert.deepEqual(users(fields, field.id), [km]);
	assert.deepEqual(users([a, b, { ...km, type: 'number' }], field.id), []);
}
for (const patch of [{ from: '' }, { to: a.id }, { to: 'f_missing' }, { router: ' ' }, { geocoder: null }, { router: 'ftp://example.org' }, { geocoder: 'https://example.org?q=x' }]) {
	assert.equal(problems([a, b, { ...km, ...patch }])[km.id].length, 1);
}
assert.equal(problems([a, { ...b, type: 'file' }, km])[km.id].length, 1);
assert.deepEqual(problems([{ ...a, show: { rules: [{ field: km.id }] } }, b, km]), {});
console.log('Distance editor checks passed');
const presetSource = source.slice(source.indexOf('function nfPresets('), source.indexOf('function nfQuoteProblems('));
const presets = new Function('__', helpers + presetSource + '\nreturn nfPresets;')(s => s);
assert.equal(presets([]).distance.disabled, true);
assert.equal(presets([{ ...km, router: 'bad' }]).distance.disabled, true);
const demo = presets([{ ...km, geocoder: '' }, km, { ...km, router: 'https://other.example.org' }]).distance;
assert.equal(demo.disabled, false);
assert.deepEqual(problems(demo.fields), {});
const distance = demo.fields.find(f => f.type === 'distance');
assert.equal(distance.geocoder, km.geocoder);
assert.equal(distance.router, km.router);
for (const id of [distance.from, distance.to]) {
	assert.ok(demo.fields.some(f => f.id === id && f.type === 'text' && f.required));
}
global.window = {};
require('../../bigspy-ai-theme-wp/assets/js/form-quote.js');
const quote = value => window.bsQuote.compute({
	...demo.pricing, ok: true, types: { [distance.id]: 'distance' }, prices: {}
}, { visible: () => true, required: () => false, value: id => id === distance.id ? value : '' });
assert.equal(quote('').status, 'incomplete');
assert.equal(quote('2').total, 15000);
assert.equal(quote('12.5').total, 50000);
console.log('Distance preset checks passed');
