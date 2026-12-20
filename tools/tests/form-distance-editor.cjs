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
