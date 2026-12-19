#!/usr/bin/env node
/**
 * Warn about block attributes that nothing uses (G-129).
 *
 * For every bigspy-ai-theme-wp/blocks/<slug>/block.json, each attribute should appear
 * in the renderer or a delegated source for this block, and in at
 * least one editor script. Attributes read through bst_part_vars( $a, '<block>', '<part>' )
 * / bstEditor.partVars(a, '<block>', '<part>') count as used when they start with <part>.
 * Only prints warnings; always exits 0.
 *
 * Run from the repository root:  node tools/check-block-options.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const THEME = path.join(__dirname, '..', 'bigspy-ai-theme-wp');
const BLOCKS = path.join(THEME, 'blocks');
const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch (e) { return ''; } };

const editorFiles = fs.readdirSync(path.join(THEME, 'assets', 'js'))
	.filter((f) => /^(blocks-|block-design|editor-|search-editor)/.test(f) && f.endsWith('.js'))
	.map((f) => read(path.join(THEME, 'assets', 'js', f)));
const editorSrc = editorFiles.join('\n');
// Include only renderers reached by this block. A search setting must not
// hide an unrelated block's missing implementation just because it has the same name.
function renderSource(slug) {
	const src = read(path.join(BLOCKS, slug, 'render.php'));
	const files = [];
	if (/\bbst_render_(?:category_grid|listing_grid|listing_elements|listing_search)\s*\(/.test(src)) files.push('inc/listing/blocks.php');
	if (/\bbst_render_(?:listing_search|search_form)\s*\(/.test(src)) files.push('inc/search-block.php');
	if (/\bbst_render_(?:listing_grid|listing_elements|sponsored)\s*\(/.test(src)) files.push('inc/listing/sponsored.php');
	if (/\bbst_native_form_markup\s*\(/.test(src)) files.push('inc/form-native.php');
	// The parent builds the tab buttons from the individual panels' attributes.
	if (slug === 'tab') files.push('blocks/tabs/render.php');
	return [src, ...files.map((f) => read(path.join(THEME, f)))].join('\n');
}

function used(src, name) {
	return new RegExp("['\"]" + name + "['\"]|\\b(a|attributes|attrs|props\\.attributes)\\." + name + '\\b').test(src);
}

function partPrefixes(src) {
	const out = [];
	const re = /(?:bst_part_vars|partVars)\s*\(\s*\$?[\w.]+\s*,\s*['"][\w-]+['"]\s*,\s*['"](\w+)['"]/g;
	let m;
	while ((m = re.exec(src))) out.push(m[1]);
	return out;
}

const editorParts = partPrefixes(editorSrc);
let warnings = 0;
let blocks = 0;
for (const slug of fs.readdirSync(BLOCKS).sort()) {
	const json = read(path.join(BLOCKS, slug, 'block.json'));
	if (!json) continue;
	let attrs, metadata;
	try { metadata = JSON.parse(json); attrs = metadata.attributes || {}; } catch (e) { console.log(`! ${slug}: block.json is not valid JSON`); warnings++; continue; }
	blocks++;
	const render = renderSource(slug);
	const renderParts = partPrefixes(render);
	const provided = new Set(Object.values(metadata.providesContext || {}));
	for (const name of Object.keys(attrs)) {
		const viaPart = (parts) => parts.some((p) => name.startsWith(p) && name !== p);
		const responsive = /^(align|direction)(Tablet|Mobile)$/.exec(name);
		const deviceKey = slug === 'buttons' && responsive && render.includes("'" + responsive[1] + "' . $dev") && render.includes("'" + responsive[2] + "'");
		const inRender = provided.has(name) || deviceKey || used(render, name) || viaPart(renderParts);
		const inEditor = used(editorSrc, name) || viaPart(editorParts);
		if (!inRender || !inEditor) {
			warnings++;
			console.log(`! ${slug}.${name}: not found in ${[!inRender && 'render', !inEditor && 'editor'].filter(Boolean).join(' + ')}`);
		}
	}
}
console.log(`check-block-options: ${blocks} blocks, ${warnings} warning(s).`);
process.exit(0);
