/* BIGSPY AI Theme WP – editor for Marquee, Before/after, Flip box, Timeline, Table, Pricing toggle,
   Lottie, Audio, Navigation menu and Banner grid. Previews are rendered by the server (render.php). */
(function (wp) {
	var B = window.bstEditor;
	var el = wp.element.createElement;
	var Fragment = wp.element.Fragment;
	var useState = wp.element.useState;
	var __ = wp.i18n.__;
	var be = wp.blockEditor;
	var c = wp.components;
	var T = 'bigspy-ai-theme-wp';
	var NB = { __nextHasNoMarginBottom: true };

	var set = function (props, key) { return function (v) { var o = {}; o[key] = v; props.setAttributes(o); }; };
	var text = function (props, label, key, help) { return el(c.TextControl, Object.assign({ label: label, help: help, value: props.attributes[key] || '', onChange: set(props, key) }, NB)); };
	var area = function (props, label, key, help, rows) { return el(c.TextareaControl, Object.assign({ label: label, help: help, rows: rows || 4, value: props.attributes[key] || '', onChange: set(props, key) }, NB)); };
	var range = function (props, label, key, min, max, step) { return el(c.RangeControl, Object.assign({ label: label, value: props.attributes[key], min: min, max: max, step: step || 1, onChange: set(props, key) }, NB)); };
	var toggle = function (props, label, key) { return el(c.ToggleControl, Object.assign({ label: label, checked: !!props.attributes[key], onChange: set(props, key) }, NB)); };
	var choice = function (props, label, key, list) {
		return el(c.SelectControl, Object.assign({ label: label, value: props.attributes[key], options: list.map(function (o) { return { value: o[0], label: o[1] }; }), onChange: set(props, key) }, NB));
	};
	var colors = function (props, list) {
		return el(B.ColorPanel, { title: __('Colors', T), settings: list.map(function (it) { return { label: it[0], value: props.attributes[it[1]], onChange: function (v) { set(props, it[1])(v || ''); } }; }) });
	};
	var media = function (props, idKey, urlKey, label, type) {
		return el(B.MediaPicker, { label: label, id: props.attributes[idKey], url: props.attributes[urlKey], allowedTypes: type ? [type] : undefined, onChange: function (m) { var o = {}; o[idKey] = m.id || 0; o[urlKey] = m.url || ''; props.setAttributes(o); } });
	};
	var preview = function (name, props, extra) {
		return el('div', be.useBlockProps(extra || {}), el(wp.serverSideRender, { block: name, attributes: props.attributes, httpMethod: 'POST' }));
	};
	var reg = function (name, edit) { wp.blocks.registerBlockType(name, { edit: edit, save: function () { return null; } }); };

	/* Repeater for array attributes: one collapsible panel per item. */
	function Repeater(props) {
		var list = props.attributes[props.attr] || [];
		var open = useState(0);
		var update = function (next) { var o = {}; o[props.attr] = next; props.setAttributes(o); };
		var change = function (i, key, v) { update(list.map(function (it, j) { if (j !== i) { return it; } var n = Object.assign({}, it); n[key] = v; return n; })); };
		var move = function (i, d) { var n = list.slice(); var t = n[i]; n[i] = n[i + d]; n[i + d] = t; update(n); open[1](i + d); };
		return el('div', { className: 'bst-repeater' },
			list.map(function (it, i) {
				var isOpen = open[0] === i;
				return el('div', { key: i, className: 'bst-repeater__item' + (isOpen ? ' is-open' : '') },
					el('div', { className: 'bst-repeater__head' },
						el(c.Button, { variant: 'tertiary', onClick: function () { open[1](isOpen ? -1 : i); } }, (i + 1) + '. ' + (String(it[props.titleKey] || '').replace(/<[^>]+>/g, '') || __('Item', T))),
						el(c.Button, { icon: 'arrow-up-alt2', label: __('Move up', T), disabled: i === 0, onClick: function () { move(i, -1); } }),
						el(c.Button, { icon: 'arrow-down-alt2', label: __('Move down', T), disabled: i === list.length - 1, onClick: function () { move(i, 1); } }),
						el(c.Button, { icon: 'trash', label: __('Remove', T), isDestructive: true, onClick: function () { update(list.filter(function (x, j) { return j !== i; })); } })
					),
					isOpen ? el('div', { className: 'bst-repeater__body' }, props.fields.map(function (f) {
						var v = it[f[0]];
						var on = function (val) { change(i, f[0], val); };
						if (f[2] === 'textarea') { return el(c.TextareaControl, Object.assign({ key: f[0], label: f[1], value: v || '', onChange: on, rows: 3 }, NB)); }
						if (f[2] === 'toggle') { return el(c.ToggleControl, Object.assign({ key: f[0], label: f[1], checked: !!v, onChange: on }, NB)); }
						if (f[2] === 'image') {
							return el(B.MediaPicker, { key: f[0], label: f[1], id: it.imageId, url: it.imageUrl, onChange: function (m) { var n = list.slice(); n[i] = Object.assign({}, it, { imageId: m.id || 0, imageUrl: m.url || '' }); update(n); } });
						}
						return el(c.TextControl, Object.assign({ key: f[0], label: f[1], value: v || '', onChange: on }, NB));
					})) : null
				);
			}),
			el(c.Button, { variant: 'secondary', icon: 'plus', onClick: function () { update(list.concat([Object.assign({}, props.blank)])); open[1](list.length); } }, props.addLabel || __('Add item', T))
		);
	}

	var ICONS = [['', __('None', T)], ['rocket', 'Rocket'], ['star', 'Star'], ['heart', 'Heart'], ['shield', 'Shield'], ['check', 'Check'], ['sparkles', 'Sparkles'], ['lightbulb', 'Lightbulb'], ['chart', 'Chart'], ['code', 'Code'], ['globe', 'Globe'], ['users', 'Users'], ['gift', 'Gift'], ['award', 'Award'], ['phone', 'Phone'], ['message', 'Message']];

	/* ---------------- Marquee */
	reg('bst/marquee', function (props) {
		return el(Fragment, null,
			el(be.InspectorControls, null,
				el(c.PanelBody, { title: __('Text', T) },
					area(props, __('Items (one per line)', T), 'items', __('Basic HTML like <strong> works.', T), 5),
					choice(props, __('Separator', T), 'separator', [['star', __('Star', T)], ['sparkles', __('Sparkle', T)], ['dot', __('Dot', T)], ['check', __('Check', T)], ['none', __('None', T)]]),
					toggle(props, __('Outlined text', T), 'outline')
				),
				el(c.PanelBody, { title: __('Motion & size', T), initialOpen: false },
					range(props, __('Seconds per loop (lower = faster)', T), 'speed', 5, 120),
					choice(props, __('Direction', T), 'direction', [['left', __('Right to left', T)], ['right', __('Left to right', T)]]),
					toggle(props, __('Pause on hover', T), 'pauseHover'),
					range(props, __('Font size (px)', T), 'size', 10, 120),
					choice(props, __('Weight', T), 'weight', [['400', '400'], ['500', '500'], ['600', '600'], ['700', '700'], ['800', '800'], ['900', '900']]),
					range(props, __('Space between items (px)', T), 'gap', 0, 160),
					range(props, __('Top / bottom padding (px)', T), 'paddingY', 0, 100)
				),
				colors(props, [[__('Text', T), 'color'], [__('Background', T), 'bgColor']])
			),
			preview('bst/marquee', props)
		);
	});

	/* ---------------- Before / after */
	reg('bst/before-after', function (props) {
		return el(Fragment, null,
			el(be.InspectorControls, null,
				el(c.PanelBody, { title: __('Images', T) },
					media(props, 'beforeId', 'beforeUrl', __('Before image', T), 'image'),
					media(props, 'afterId', 'afterUrl', __('After image', T), 'image'),
					el('p', { className: 'description' }, __('Use two images with the same size and framing.', T)),
					text(props, __('Alt text', T), 'alt')
				),
				el(c.PanelBody, { title: __('Labels & layout', T), initialOpen: false },
					text(props, __('Before label', T), 'beforeLabel'),
					text(props, __('After label', T), 'afterLabel'),
					range(props, __('Divider start position (%)', T), 'start', 0, 100),
					range(props, __('Corner radius (px)', T), 'radius', 0, 40)
				)
			),
			(props.attributes.beforeUrl && props.attributes.afterUrl) ? preview('bst/before-after', props) : el('div', be.useBlockProps({ className: 'bst-more-empty' }), __('Choose a before and an after image in the block settings.', T))
		);
	});

	/* ---------------- Flip box */
	reg('bst/flip-box', function (props) {
		var flip = useState(false);
		return el(Fragment, null,
			el(be.InspectorControls, null,
				el(c.PanelBody, { title: __('Front', T) },
					choice(props, __('Icon', T), 'icon', ICONS),
					text(props, __('Title', T), 'frontTitle'),
					area(props, __('Text', T), 'frontText', '', 3),
					media(props, 'frontImageId', 'frontImageUrl', __('Background image (optional)', T), 'image')
				),
				el(c.PanelBody, { title: __('Back', T) },
					text(props, __('Title', T), 'backTitle'),
					area(props, __('Text', T), 'backText', '', 3),
					text(props, __('Button text', T), 'buttonText'),
					text(props, __('Button link', T), 'buttonUrl')
				),
				el(c.PanelBody, { title: __('Layout', T), initialOpen: false },
					choice(props, __('Flip direction', T), 'direction', [['horizontal', __('Left / right', T)], ['vertical', __('Up / down', T)]]),
					choice(props, __('Text alignment', T), 'align', [['left', __('Left', T)], ['center', __('Center', T)], ['right', __('Right', T)]]),
					range(props, __('Height (px)', T), 'height', 160, 700, 10),
					range(props, __('Corner radius (px)', T), 'radius', 0, 40)
				),
				colors(props, [[__('Front background', T), 'frontBg'], [__('Front text', T), 'frontColor'], [__('Back background', T), 'backBg'], [__('Back text', T), 'backColor']])
			),
			el(be.BlockControls, null, el(c.ToolbarGroup, null, el(c.ToolbarButton, { isPressed: !flip[0], label: __('Show the front', T), onClick: function () { flip[1](false); } }, __('Front', T)), el(c.ToolbarButton, { isPressed: flip[0], label: __('Show the back', T), onClick: function () { flip[1](true); } }, __('Back', T)))),
			preview('bst/flip-box', props, { className: flip[0] ? 'bst-flip-preview-back' : '' })
		);
	});

	/* ---------------- Timeline */
	reg('bst/timeline', function (props) {
		return el(Fragment, null,
			el(be.InspectorControls, null,
				el(c.PanelBody, { title: __('Milestones', T) },
					el(Repeater, { attributes: props.attributes, setAttributes: props.setAttributes, attr: 'items', titleKey: 'title', blank: { date: '', title: __('New milestone', T), text: '' }, addLabel: __('Add milestone', T),
						fields: [['date', __('Date / label', T)], ['title', __('Title', T)], ['text', __('Text', T), 'textarea'], ['icon', __('Icon name (when marker = icon)', T)], ['image', __('Image', T), 'image'], ['badge', __('Badge (optional)', T)], ['link', __('Link (optional)', T)], ['btnText', __('Button text (needs a link)', T)]] })
				),
				el(c.PanelBody, { title: __('Style', T), initialOpen: false },
					choice(props, __('Layout', T), 'layout', [['alternate', __('Alternating left / right', T)], ['left', __('All on one side', T)], ['right', __('All on the right', T)], ['horizontal', __('Horizontal', T)], ['scroll', __('Horizontal, scrolls sideways', T)], ['compact', __('Compact', T)]]),
					choice(props, __('Marker', T), 'marker', [['dot', __('Dot', T)], ['number', __('Number', T)], ['icon', __('Icon', T)], ['date', __('Date', T)], ['image', __('Image', T)]]),
					choice(props, __('Card', T), 'cardStyle', [['', __('Card with shadow', T)], ['outline', __('Outline', T)], ['arrow', __('Card with arrow', T)], ['none', __('No card', T)]]),
					choice(props, __('Date position', T), 'datePos', [['', __('In the card', T)], ['opposite', __('Opposite side of the line', T)]]),
					choice(props, __('Line', T), 'lineStyle', [['', __('Solid', T)], ['dashed', __('Dashed', T)], ['dotted', __('Dotted', T)], ['none', __('Hidden', T)]]),
					range(props, __('Line thickness (px, 0 = default)', T), 'lineWidth', 0, 12),
					toggle(props, __('Line fills in as visitors scroll', T), 'lineFill')
				),
				colors(props, [[__('Accent', T), 'accent'], [__('Line', T), 'lineColor'], [__('Card background', T), 'cardBg'], [__('Title', T), 'titleColor'], [__('Date', T), 'dateColor'], [__('Text', T), 'textColor']])
			),
			preview('bst/timeline', props)
		);
	});

	function tableRows(value) {
		return String(value || '').replace(/\r/g, '').split('\n').filter(function (l) { return l.trim() !== ''; }).map(function (l) { return l.split('|').map(function (x) { return x.trim(); }); });
	}

	// Save choices in the form so native validation and no-script submissions agree.
	function addFareChoices(props) {
		var editor = wp.data.select('core/block-editor');
		var section = editor.getBlock(editor.getBlockRootClientId(props.clientId));
		var forms = section && section.name === 'bst/section' && section.innerBlocks.filter(function (b) { return b.name === 'bst/form'; });
		var form = forms && forms.length === 1 && forms[0];
		var fields = form && form.attributes.fields;
		var names = ['route', 'trip', 'car'];
		var notices = wp.data.dispatch('core/notices');
		if (!form || form.attributes.provider !== 'bigspy' || !Array.isArray(fields) || !names.every(function (name) {
			var matching = fields.filter(function (f) { return f.name === name; });
			return matching.length === 1 && matching[0].type === 'select';
		})) {
			return notices.createWarningNotice(__('Place the table and one BIGSPY Form with route, trip and car dropdowns directly in the same Section.', T));
		}
		var rows = tableRows(props.attributes.data);
		var head = rows.shift() || [];
		var choices = names.map(function () { return new Set(); });
		var skipped = false;
		rows.forEach(function (row) {
			row.forEach(function (price, i) {
				if (i < 2 || !price) return;
				var labels = [row[0], row[1], head[i]];
				if (labels.every(function (v) { return v && v !== '0' && !/[,<>]|&(#?\w+);/.test(v); })) {
					labels.forEach(function (v, j) { choices[j].add(v); });
				} else {
					skipped = true;
				}
			});
		});
		var changed = false;
		var updated = fields.map(function (field) {
			var additions = choices[names.indexOf(field.name)];
			if (!additions) return field;
			var old = field.options || '';
			old.split(/[\r\n,]/).forEach(function (v) { additions.delete(v.trim()); });
			if (!additions.size) return field;
			changed = true;
			return Object.assign({}, field, { options: (old ? old + '\n' : '') + Array.from(additions).join('\n') });
		});
		if (changed) wp.data.dispatch('core/block-editor').updateBlockAttributes(form.clientId, { fields: updated });
		if (skipped) {
			return notices.createWarningNotice(__('Some fares were skipped. Check the route, trip and car labels. Use plain text without commas.', T));
		}
		notices.createInfoNotice(changed ? __('Added missing fare choices to the form.', T) : __('No new fare choices found.', T), { type: 'snackbar' });
	}

	/* Cell grid that reads and writes the "a | b" rows string. */
	function TableGrid(props) {
		var rows = tableRows(props.value);
		if (!rows.length) {
			rows = [['', '']];
		}
		var cols = rows.reduce(function (m, r) { return Math.max(m, r.length); }, 1);
		var pad = function () { return rows.map(function (r) { var n = r.slice(); while (n.length < cols) { n.push(''); } return n; }); };
		var save = function (next) { props.onChange(next.map(function (r) { return r.join(' | '); }).join('\n')); };
		var setCell = function (i, j, v) { var n = pad(); n[i][j] = v.replace(/\|/g, '/'); save(n); };
		var blank = function () { return Array.apply(null, Array(cols)).map(function () { return ''; }); };
		return el('div', { className: 'bst-table-grid' },
			el('div', { className: 'bst-table-grid__scroll' }, el('table', null, el('tbody', null, rows.map(function (r, i) {
				return el('tr', { key: i }, blank().map(function (x, j) {
					return el('td', { key: j }, el('input', { type: 'text', value: r[j] || '', 'aria-label': (i + 1) + ':' + (j + 1), onChange: function (e) { setCell(i, j, e.target.value); } }));
				}), el('td', null, el(c.Button, { icon: 'no-alt', size: 'small', label: __('Remove row', T), onClick: function () { save(pad().filter(function (z, k) { return k !== i; })); } })));
			})))),
			el('div', { className: 'bst-table-grid__actions' },
				el(c.Button, { variant: 'secondary', size: 'small', onClick: function () { var n = pad(); n.push(blank()); save(n); } }, __('Add row', T)),
				el(c.Button, { variant: 'secondary', size: 'small', onClick: function () { save(pad().map(function (r) { return r.concat(['']); })); } }, __('Add column', T)),
				cols > 1 ? el(c.Button, { variant: 'tertiary', size: 'small', isDestructive: true, onClick: function () { save(pad().map(function (r) { return r.slice(0, cols - 1); })); } }, __('Remove last column', T)) : null
			)
		);
	}

	/* ---------------- Table */
	reg('bst/table', function (props) {
		return el(Fragment, null,
			el(be.InspectorControls, null,
				el(c.PanelBody, { title: __('Data', T) },
					el(TableGrid, { value: props.attributes.data || '', onChange: set(props, 'data') }),
					area(props, __('Rows', T), 'data', __('One row per line. Separate cells with |. Paste from a spreadsheet and replace tabs with |.', T), 8),
					text(props, __('Caption (optional)', T), 'caption')
				),
				el(c.PanelBody, { title: __('Style', T), initialOpen: false },
					toggle(props, __('First row is a header', T), 'header'),
					toggle(props, __('First column is a header', T), 'firstColumn'),
					toggle(props, __('Striped rows', T), 'striped'),
					toggle(props, __('Borders', T), 'bordered'),
					choice(props, __('Table style', T), 'tableStyle', [['', __('Classic', T)], ['minimal', __('Minimal', T)], ['card', __('Card', T)], ['compare', __('Comparison', T)]]),
					choice(props, __('Text alignment', T), 'align', [['left', __('Left', T)], ['center', __('Center', T)], ['right', __('Right', T)]]),
					range(props, __('Font size (px)', T), 'size', 11, 22),
					range(props, __('Cell padding (px, 0 = default)', T), 'cellPad', 0, 40),
					range(props, __('Corner radius (px, -1 = default)', T), 'radius', -1, 40),
					toggle(props, __('Highlight row on hover', T), 'hoverRow')
				),
				el(c.PanelBody, { title: __('Columns', T), initialOpen: false },
					range(props, __('Highlight column (0 = none)', T), 'highlightCol', 0, 12),
					text(props, __('Column alignment', T), 'colAlign', __('Comma separated, e.g. left,center,right', T)),
					text(props, __('Column widths', T), 'colWidth', __('Comma separated, e.g. 200,25%,auto', T)),
					toggle(props, __('Turn yes / no / v / x into ✓ and ✗', T), 'marks')
				),
				el(c.PanelBody, { title: __('Scrolling & mobile', T), initialOpen: false },
					toggle(props, __('Sticky header row', T), 'stickyHead'),
					toggle(props, __('Sticky first column', T), 'stickyCol'),
					choice(props, __('On phones', T), 'mobile', [['scroll', __('Scroll sideways', T)], ['cards', __('Stack rows as cards (needs a header row)', T)]]),
					toggle(props, __('Fill the route, trip and car fields from fare cells', T), 'farePicker'),
					props.attributes.farePicker && props.attributes.header && el(c.Button, { variant: 'secondary', onClick: function () { addFareChoices(props); } }, __('Add missing fare choices to Form', T)),
					toggle(props, __('Visitors can sort columns', T), 'sortable'),
					toggle(props, __('Search box above the table', T), 'search')
				),
				colors(props, [[__('Header color', T), 'accent'], [__('Header background', T), 'headBg'], [__('Header text', T), 'headColor']])
			),
			preview('bst/table', props)
		);
	});

	/* ---------------- Pricing toggle */
	reg('bst/pricing-toggle', function (props) {
		return el(Fragment, null,
			el(be.InspectorControls, null,
				el(c.PanelBody, { title: __('Switch', T) },
					text(props, __('First option', T), 'labelA'),
					text(props, __('Second option', T), 'labelB'),
					text(props, __('Badge on the second option', T), 'badgeB'),
					text(props, __('Period text – first', T), 'periodA'),
					text(props, __('Period text – second', T), 'periodB'),
					choice(props, __('Show first', T), 'start', [['a', __('First option', T)], ['b', __('Second option', T)]])
				),
				el(c.PanelBody, { title: __('Plans', T) },
					el(Repeater, { attributes: props.attributes, setAttributes: props.setAttributes, attr: 'plans', titleKey: 'title', blank: { title: __('New plan', T), priceA: '', priceB: '', desc: '', features: '', button: __('Choose', T), url: '', featured: false }, addLabel: __('Add plan', T),
						fields: [['title', __('Plan name', T)], ['priceA', __('Price – first option', T)], ['priceB', __('Price – second option', T)], ['desc', __('Short description', T)], ['features', __('Features (one per line)', T), 'textarea'], ['button', __('Button text', T)], ['url', __('Button link', T)], ['featured', __('Highlight this plan', T), 'toggle']] })
				),
				colors(props, [[__('Accent', T), 'accent']])
			),
			preview('bst/pricing-toggle', props)
		);
	});

	/* ---------------- Lottie */
	reg('bst/lottie', function (props) {
		var a = props.attributes;
		return el(Fragment, null,
			el(be.InspectorControls, null,
				el(c.PanelBody, { title: __('Animation', T) },
					text(props, __('Lottie JSON URL', T), 'src', __('Paste a .json link (e.g. from LottieFiles). Upload JSON files to Media first if your site allows it.', T)),
					toggle(props, __('Loop', T), 'loop'),
					toggle(props, __('Play automatically', T), 'autoplay'),
					toggle(props, __('Play only on hover', T), 'hover'),
					range(props, __('Speed', T), 'speed', 0.1, 3, 0.1),
					range(props, __('Max width (px)', T), 'width', 40, 1200, 10),
					choice(props, __('Alignment', T), 'align', [['left', __('Left', T)], ['center', __('Center', T)], ['right', __('Right', T)]]),
					text(props, __('Description for screen readers (optional)', T), 'label')
				)
			),
			el('div', be.useBlockProps({ className: 'bst-more-empty bst-lottie-editor' }),
				a.src ? el('span', null, '▶ ' + __('Lottie animation', T) + ': ' + a.src.split('/').pop()) : __('Paste a Lottie JSON URL in the block settings.', T),
				el('small', null, __('The animation plays on the published page.', T)))
		);
	});

	/* ---------------- Audio */
	reg('bst/audio', function (props) {
		return el(Fragment, null,
			el(be.InspectorControls, null,
				el(c.PanelBody, { title: __('Audio', T) },
					media(props, 'fileId', 'fileUrl', __('Audio file', T), 'audio'),
					text(props, __('Or audio URL', T), 'fileUrl'),
					text(props, __('Title', T), 'title'),
					text(props, __('Artist / show', T), 'artist'),
					media(props, 'coverId', 'coverUrl', __('Cover image', T), 'image')
				),
				el(c.PanelBody, { title: __('Style', T), initialOpen: false },
					choice(props, __('Style', T), 'style', [['card', __('Card', T)], ['minimal', __('Minimal', T)], ['dark', __('Dark', T)]])
				),
				colors(props, [[__('Accent', T), 'accent']])
			),
			props.attributes.fileUrl ? preview('bst/audio', props) : el('div', be.useBlockProps({ className: 'bst-more-empty' }), __('Choose an audio file in the block settings.', T))
		);
	});

	/* ---------------- Navigation menu */
	reg('bst/nav-menu', function (props) {
		var menus = wp.data.useSelect(function (select) { return select('core').getEntityRecords('root', 'menu', { per_page: 100 }) || []; }, []);
		return el(Fragment, null,
			el(be.InspectorControls, null,
				el(c.PanelBody, { title: __('Menu', T) },
					el(c.SelectControl, Object.assign({ label: __('Menu', T), value: props.attributes.menuId, options: [{ value: 0, label: __('First menu', T) }].concat(menus.map(function (m) { return { value: m.id, label: m.name }; })), onChange: function (v) { props.setAttributes({ menuId: parseInt(v, 10) || 0 }); } }, NB)),
					el('p', { className: 'description' }, el('a', { href: (window.ajaxurl || '/wp-admin/admin-ajax.php').replace('admin-ajax.php', 'nav-menus.php'), target: '_blank' }, __('Edit menus', T))),
					choice(props, __('Layout', T), 'layout', [['horizontal', __('Horizontal', T)], ['vertical', __('Vertical (sidebar)', T)]]),
					choice(props, __('Alignment', T), 'align', [['left', __('Left', T)], ['center', __('Center', T)], ['right', __('Right', T)]]),
					choice(props, __('Style', T), 'style', [['plain', __('Plain', T)], ['underline', __('Underline on hover', T)], ['pill', __('Pill on hover', T)], ['boxed', __('Boxed items', T)], ['divider', __('Separated by lines', T)], ['accordion', __('Vertical accordion', T)]]),
					choice(props, __('On phones', T), 'mobile', [['toggle', __('Collapse behind a Menu button', T)], ['drawer', __('Slide-in drawer', T)], ['accordion', __('Stacked, sub-menus fold', T)], ['stack', __('Stack items', T)], ['scroll', __('Scroll sideways', T)]]),
					choice(props, __('Open sub-menus', T), 'subOpen', [['', __('On hover', T)], ['click', __('On click', T)]]),
					range(props, __('Levels shown (0 = default)', T), 'depth', 0, 4),
					range(props, __('Space between items (px)', T), 'gap', 0, 60),
					range(props, __('Space on mobile (px, 0 = default)', T), 'gapMobile', 0, 60),
					range(props, __('Item padding (px, -1 = default)', T), 'itemPad', -1, 40),
					range(props, __('Font size (px, 0 = default)', T), 'size', 0, 32),
					choice(props, __('Font weight', T), 'weight', [['', __('Theme default', T)], ['400', __('Regular', T)], ['500', __('Medium', T)], ['600', __('Semi bold', T)], ['700', __('Bold', T)], ['800', __('Extra bold', T)]]),
					choice(props, __('Letter case', T), 'textCase', [['', __('Theme default', T)], ['uppercase', __('UPPERCASE', T)], ['capitalize', __('Capitalize', T)], ['none', __('As typed', T)]])
				),
				colors(props, [[__('Link', T), 'color'], [__('Hover', T), 'hover'], [__('Current page text', T), 'activeColor'], [__('Current page background', T), 'activeBg']])
			),
			preview('bst/nav-menu', props)
		);
	});

	/* ---------------- Banner grid */
	reg('bst/banner-grid', function (props) {
		return el(Fragment, null,
			el(be.InspectorControls, null,
				el(c.PanelBody, { title: __('Banners', T) },
					el(Repeater, { attributes: props.attributes, setAttributes: props.setAttributes, attr: 'items', titleKey: 'title', blank: { imageUrl: '', imageId: 0, title: __('New banner', T), subtitle: '', link: '' }, addLabel: __('Add banner', T),
						fields: [['image', __('Image', T), 'image'], ['title', __('Title', T)], ['subtitle', __('Small text above', T)], ['link', __('Link', T)]] })
				),
				el(c.PanelBody, { title: __('Layout', T), initialOpen: false },
					choice(props, __('Grid', T), 'layout', [['1-2', __('1 large + 2 small (right)', T)], ['2-1', __('2 small + 1 large (right)', T)], ['1-3', __('1 large + 3 small', T)], ['2x2', __('2 × 2', T)], ['row', __('One row', T)], ['mosaic', __('Mosaic (5)', T)]]),
					range(props, __('Height (px)', T), 'height', 160, 900, 10),
					range(props, __('Gap (px)', T), 'gap', 0, 40),
					range(props, __('Corner radius (px)', T), 'radius', 0, 40),
					range(props, __('Dark overlay (%)', T), 'overlay', 0, 90),
					choice(props, __('Hover effect', T), 'hover', [['zoom', __('Zoom image', T)], ['lift', __('Lift', T)], ['none', __('None', T)]])
				)
			),
			preview('bst/banner-grid', props)
		);
	});
})(window.wp);
