/* BIGSPY AI Theme WP – editor UI for all theme blocks (no build step required). */
(function (wp) {
	'use strict';

	var B = window.bstEditor;
	var el = B.el;
	var Fragment = B.Fragment;
	var __ = wp.i18n.__;
	var be = wp.blockEditor;
	var c = wp.components;
	var InnerBlocks = be.InnerBlocks;
	var Inspector = be.InspectorControls;
	var RichText = be.RichText;
	var useBlockProps = be.useBlockProps;
	var useInnerBlocksProps = be.useInnerBlocksProps;
	var useSelect = wp.data.useSelect;
	var useDispatch = wp.data.useDispatch;
	var useState = wp.element.useState;
	var SSR = wp.serverSideRender;
	var Panel = c.PanelBody;
	var Select = B.Select;
	var Range = B.Range;
	var Toggle = B.Toggle;
	var Text = B.Text;
	var LOAD_PRIORITY = { auto: __('Automatic', 'bigspy-ai-theme-wp'), high: __('Top of page (load first)', 'bigspy-ai-theme-wp'), lazy: __('Load later', 'bigspy-ai-theme-wp') };

	var saveInner = function () {
		return el(InnerBlocks.Content);
	};
	var saveNull = function () {
		return null;
	};

	function register(name, edit, save) {
		wp.blocks.registerBlockType('bst/' + name, { edit: edit, save: save || saveNull });
	}

	function styleVars(map) {
		var out = {};
		Object.keys(map).forEach(function (k) {
			if (map[k] !== '' && map[k] !== null && typeof map[k] !== 'undefined') {
				out[k] = map[k];
			}
		});
		return out;
	}

	/**
	 * Editable HTML preview (contentEditable). Markup is only pushed into the
	 * element when it changes from outside, so the caret never jumps while typing.
	 * The last selection inside the editor is remembered so toolbar selects and
	 * color pickers (which take focus) still apply to the selected text.
	 */
	function VisualHtml(props) {
		var ref = wp.element.useRef(null);
		// Last markup this editor emitted. A value equal to it is our own typing
		// echoed back (leave the DOM alone so the caret and IME composition stay
		// put); any other value came from outside – undo/redo, AI, sidebar – and
		// must be shown even while the editor has focus.
		var emitted = wp.element.useRef(null);
		wp.element.useEffect(function () {
			var node = ref.current;
			var value = props.value || '';
			if (node && node.innerHTML !== value && value !== emitted.current) {
				node.innerHTML = value;
			}
		}, [props.value]);
		wp.element.useEffect(function () {
			var node = ref.current;
			if (!node) {
				return;
			}
			if (props.editorRef) {
				props.editorRef.current = node;
			}
			if (props.onReady) {
				props.onReady(node);
			}
			var doc = node.ownerDocument;
			var remember = function () {
				var sel = doc.getSelection();
				if (sel && sel.rangeCount && node.contains(sel.anchorNode)) {
					node._bstRange = sel.getRangeAt(0).cloneRange();
				}
			};
			doc.addEventListener('selectionchange', remember);
			// Vietnamese IMEs (Unikey/EVKey Telex: "aa" -> "â") replace the last
			// letter by sending Shift+Left or Backspace before the accented one.
			// Bubbling to the block editor, Shift+Left multi-selected the block
			// above and dropped focus mid-word. Plain typing/caret keys stay inside
			// this editor; Ctrl/Cmd/Alt shortcuts (undo, save...), Escape and Tab
			// still reach Gutenberg.
			var keep = function (e) {
				if (!e.ctrlKey && !e.metaKey && !e.altKey && 'Escape' !== e.key && 'Tab' !== e.key) {
					e.stopPropagation();
				}
			};
			node.addEventListener('keydown', keep);
			node.addEventListener('keypress', keep);
			return function () {
				doc.removeEventListener('selectionchange', remember);
				node.removeEventListener('keydown', keep);
				node.removeEventListener('keypress', keep);
			};
		}, []);
		var sync = function (e) {
			emitted.current = e.currentTarget.innerHTML;
			props.onChange(emitted.current);
		};
		var paste = function (e) {
			if (!props.plainPaste) {
				return;
			}
			var text = (e.clipboardData || window.clipboardData).getData('text/plain');
			e.preventDefault();
			e.currentTarget.ownerDocument.execCommand('insertText', false, text);
		};
		wp.element.useEffect(function () {
			var node = ref.current;
			if (!node) {
				return;
			}
			return attachImageTools(node, function (html) { props.onChange(html); }, {
				drag: __('Drag to resize', 'bigspy-ai-theme-wp'),
				left: __('Float left', 'bigspy-ai-theme-wp'),
				center: __('Center', 'bigspy-ai-theme-wp'),
				right: __('Float right', 'bigspy-ai-theme-wp'),
				inline: __('Inline (no alignment)', 'bigspy-ai-theme-wp'),
				original: __('Original size', 'bigspy-ai-theme-wp'),
				remove: __('Remove image', 'bigspy-ai-theme-wp')
			});
		}, []);
		return el('div', { className: 'bst-visual-wrap' },
			el('div', {
				ref: ref,
				className: 'bst-code-editor__visual ' + (props.className || ''),
				contentEditable: true,
				suppressContentEditableWarning: true,
				role: 'textbox',
				'aria-multiline': 'true',
				'aria-label': props.label,
				onInput: sync,
				onBlur: sync,
				onPaste: paste
			})
		);
	}

	/*
	 * Image tools for a contentEditable editor: click an image to get a resize
	 * handle on its corner plus a small toolbar (align, quick widths, remove).
	 * Plain DOM so it works inside the editor iframe whatever React does.
	 */
	function attachImageTools(node, commit, labels) {
		var doc = node.ownerDocument;
		var wrap = node.parentNode;
		var img = null;
		var box = doc.createElement('div');
		box.className = 'bst-img-resize';
		box.setAttribute('contenteditable', 'false');
		box.hidden = true;
		box.innerHTML = '<span class="bst-img-resize__size"></span><span class="bst-img-resize__handle" title="' + labels.drag + '"></span><div class="bst-img-resize__bar"></div>';
		wrap.appendChild(box);
		var size = box.querySelector('.bst-img-resize__size');
		var handle = box.querySelector('.bst-img-resize__handle');
		var bar = box.querySelector('.bst-img-resize__bar');
		var place = function () {
			if (!img || !node.contains(img)) {
				hide();
				return;
			}
			var w = wrap.getBoundingClientRect();
			var r = img.getBoundingClientRect();
			box.style.left = (r.left - w.left) + 'px';
			box.style.top = (r.top - w.top) + 'px';
			box.style.width = r.width + 'px';
			box.style.height = r.height + 'px';
			size.textContent = Math.round(r.width) + ' × ' + Math.round(r.height);
		};
		var hide = function () {
			img = null;
			box.hidden = true;
		};
		var show = function (target) {
			img = target;
			box.hidden = false;
			place();
		};
		var save = function () {
			commit(node.innerHTML);
			place();
		};
		var tools = [
			['⇤', labels.left, function () { setAlign('left'); }],
			['↔', labels.center, function () { setAlign('center'); }],
			['⇥', labels.right, function () { setAlign('right'); }],
			['∅', labels.inline, function () { setAlign(''); }],
			['25%', '25%', function () { setWidth('25%'); }],
			['50%', '50%', function () { setWidth('50%'); }],
			['100%', '100%', function () { setWidth('100%'); }],
			['↺', labels.original, function () { setWidth(''); }],
			['✕', labels.remove, function () { var i = img; hide(); i.parentNode.removeChild(i); commit(node.innerHTML); }]
		];
		tools.forEach(function (t) {
			var b = doc.createElement('button');
			b.type = 'button';
			b.textContent = t[0];
			b.title = t[1];
			b.setAttribute('aria-label', t[1]);
			b.addEventListener('mousedown', function (e) { e.preventDefault(); e.stopPropagation(); });
			b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (img) { t[2](); } });
			bar.appendChild(b);
		});
		var setAlign = function (mode) {
			img.classList.remove('alignleft', 'alignright', 'aligncenter');
			if (mode) {
				img.classList.add('align' + mode);
			}
			save();
		};
		var setWidth = function (w) {
			img.removeAttribute('width');
			img.removeAttribute('height');
			img.style.width = w;
			img.style.height = w ? 'auto' : '';
			save();
		};
		var onPick = function (e) {
			var t = e.target;
			if (t && t.tagName === 'IMG' && node.contains(t)) {
				show(t);
			} else if (!box.contains(t)) {
				hide();
			}
		};
		handle.addEventListener('pointerdown', function (e) {
			if (!img) {
				return;
			}
			e.preventDefault();
			e.stopPropagation();
			try { handle.setPointerCapture(e.pointerId); } catch (err) {}
			var startX = e.clientX;
			var startW = img.getBoundingClientRect().width;
			var max = node.getBoundingClientRect().width;
			var move = function (ev) {
				var w = Math.round(Math.max(16, Math.min(max, startW + ev.clientX - startX)));
				img.removeAttribute('height');
				img.setAttribute('width', w);
				img.style.width = w + 'px';
				img.style.height = 'auto';
				place();
			};
			var up = function () {
				handle.removeEventListener('pointermove', move);
				handle.removeEventListener('pointerup', up);
				handle.removeEventListener('pointercancel', up);
				save();
			};
			handle.addEventListener('pointermove', move);
			handle.addEventListener('pointerup', up);
			handle.addEventListener('pointercancel', up);
		});
		node.addEventListener('mousedown', onPick);
		node.addEventListener('click', onPick);
		node.addEventListener('keydown', hide);
		node.addEventListener('input', place);
		doc.addEventListener('mousedown', function (e) { if (!node.contains(e.target) && !box.contains(e.target)) { hide(); } });
		var win = doc.defaultView;
		win.addEventListener('resize', place);
		win.addEventListener('scroll', place, true);
		return function () {
			win.removeEventListener('resize', place);
			win.removeEventListener('scroll', place, true);
			if (box.parentNode) {
				box.parentNode.removeChild(box);
			}
		};
	}

	/* Insert an image at the caret of a visual (contentEditable) editor. */
	function insertImageInto(node, media) {
		if (!node || !media || !media.url) {
			return;
		}
		var doc = node.ownerDocument;
		node.focus();
		var range = node._bstRange;
		var sel = doc.getSelection();
		if (range && node.contains(range.startContainer)) {
			sel.removeAllRanges();
			sel.addRange(range);
		} else {
			range = doc.createRange();
			range.selectNodeContents(node);
			range.collapse(false);
			sel.removeAllRanges();
			sel.addRange(range);
		}
		var w = media.width ? Math.min(media.width, 320) : 240;
		var html = '<img src="' + media.url + '" alt="' + (media.alt || '').replace(/"/g, '&quot;') + '" width="' + w + '" style="width:' + w + 'px;height:auto" class="wp-image-' + (media.id || 0) + '">';
		doc.execCommand('insertHTML', false, html);
		node.dispatchEvent(new (doc.defaultView.Event)('input', { bubbles: true }));
	}

	function editorTabs(tabs, current, setTab, label) {
		if (!tabs.length) {
			return el('div', { className: 'bst-code-editor__tabs' }, el('span', { className: 'bst-code-editor__tab is-active' }, label));
		}
		return el('div', { className: 'bst-code-editor__tabs', role: 'tablist' },
			tabs.map(function (t) {
				return el('button', {
					key: t[0],
					type: 'button',
					role: 'tab',
					'aria-selected': current === t[0],
					className: 'bst-code-editor__tab' + (current === t[0] ? ' is-active' : ''),
					onClick: function () { setTab(t[0]); }
				}, t[1]);
			})
		);
	}

	var FB_SIZES = ['', '12', '13', '14', '15', '16', '18', '20', '22', '24', '28', '32', '36', '40', '48', '56', '64'];
	var FB_FONTS = [['', __('Font', 'bigspy-ai-theme-wp')], ['var(--bs-font-body)', __('Body font', 'bigspy-ai-theme-wp')], ['var(--bs-font-heading)', __('Heading font', 'bigspy-ai-theme-wp')], ['Arial, sans-serif', 'Arial'], ['Georgia, serif', 'Georgia'], ['"Times New Roman", serif', 'Times New Roman'], ['Tahoma, sans-serif', 'Tahoma'], ['Verdana, sans-serif', 'Verdana'], ['"Courier New", monospace', 'Courier New']];
	var FB_CHARS = ['©', '®', '™', '°', '±', '×', '÷', '…', '–', '—', '“', '”', '‘', '’', '«', '»', '•', '→', '←', '↑', '↓', '✓', '✔', '✗', '★', '☆', '♥', '☎', '✉', '€', '$', '₫', '%', '½', '¼', '²', '³', '§', '¶', '∞'];

	/**
	 * Formatting toolbar for the Text element (like the classic TinyMCE toolbar Flatsome uses):
	 * block format, font, size, inline styles, colors, lists, indent, alignment, link,
	 * table, horizontal line, special characters, plain-text paste, clear, undo / redo.
	 */
	function FormatBar(props) {
		var charsOpen = wp.element.useState(false);
		var codeOpen = wp.element.useState('');
		var codeValue = wp.element.useState('');
		var codeError = wp.element.useState(false);
		var getEditor = function () {
			return props.editorRef && props.editorRef.current;
		};
		var restore = function () {
			var node = getEditor();
			if (!node) {
				return null;
			}
			var doc = node.ownerDocument;
			node.focus();
			if (node._bstRange) {
				var sel = doc.getSelection();
				sel.removeAllRanges();
				sel.addRange(node._bstRange);
			}
			return doc;
		};
		var after = function () {
			var node = getEditor();
			if (node && props.onChange) {
				props.onChange(node.innerHTML);
			}
		};
		var exec = function (command, value, css) {
			var doc = restore();
			if (!doc) {
				return;
			}
			doc.execCommand('styleWithCSS', false, !!css);
			doc.execCommand(command, false, value === undefined ? null : value);
			doc.execCommand('styleWithCSS', false, false);
			after();
		};
		/* Wrap the selection in a span with an inline style (font size / family). */
		var wrapStyle = function (prop, value) {
			var doc = restore();
			if (!doc || !value) {
				return;
			}
			var sel = doc.getSelection();
			if (!sel.rangeCount || sel.isCollapsed) {
				return;
			}
			doc.execCommand('styleWithCSS', false, false);
			doc.execCommand('fontSize', false, '7');
			getEditor().querySelectorAll('font[size="7"]').forEach(function (f) {
				var span = doc.createElement('span');
				span.style[prop] = value;
				while (f.firstChild) {
					span.appendChild(f.firstChild);
				}
				f.parentNode.replaceChild(span, f);
			});
			after();
		};
		var btn = function (label, title, onRun, extra) {
			return el('button', Object.assign({ key: title, type: 'button', className: 'bst-format-bar__btn', title: title, 'aria-label': title, onMouseDown: function (e) { e.preventDefault(); onRun(e); } }, extra || {}), label);
		};
		var cmd = function (label, title, command, value) {
			return btn(label, title, function () { exec(command, value); });
		};
		var sep = function (k) { return el('span', { key: 'sep' + k, className: 'bst-format-bar__sep' }); };
		var ic = function (name) { return el('span', { className: 'dashicons dashicons-' + name, 'aria-hidden': true }); };
		var group = function (k, kids) { return el('span', { key: 'g' + k, className: 'bst-format-bar__group' }, kids); };
		var select = function (key, title, options, onPick) {
			return el('select', {
				key: key, className: 'bst-format-bar__select', title: title, 'aria-label': title, value: '',
				onMouseDown: function () { var n = getEditor(); if (n && n.ownerDocument.getSelection().rangeCount) { var s = n.ownerDocument.getSelection(); if (n.contains(s.anchorNode)) { n._bstRange = s.getRangeAt(0).cloneRange(); } } },
				onChange: function (e) { var v = e.target.value; e.target.value = ''; onPick(v); }
			}, options.map(function (o) { return el('option', { key: o[0] + o[1], value: o[0] }, o[1]); }));
		};
		var saveRange = function () {
			var n = getEditor();
			if (n && n.ownerDocument.getSelection().rangeCount) {
				var s = n.ownerDocument.getSelection();
				if (n.contains(s.anchorNode)) {
					n._bstRange = s.getRangeAt(0).cloneRange();
				}
			}
		};
		/* Color already used on the selected words (inline style or <font color>), as HEX; '' when none. */
		var toHex = function (v) {
			var m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/.exec(String(v || '').trim());
			if (!m) {
				return String(v || '').trim();
			}
			if (m[4] !== undefined && 0 === parseFloat(m[4])) {
				return '';
			}
			return '#' + [m[1], m[2], m[3]].map(function (n) { return ('0' + parseInt(n, 10).toString(16)).slice(-2); }).join('');
		};
		var usedColor = function (command) {
			var root = getEditor();
			var range = root && root._bstRange;
			var node = range && range.startContainer;
			if (node && 3 === node.nodeType && range.startOffset === node.length && node.nextSibling) {
				node = node.nextSibling;
			}
			node = node && (1 === node.nodeType ? node : node.parentElement);
			for (; node && node !== root && root.contains(node); node = node.parentElement) {
				if ('foreColor' === command) {
					if (node.style && node.style.color) {
						return toHex(node.style.color);
					}
					if ('FONT' === node.tagName && node.getAttribute('color')) {
						return toHex(node.getAttribute('color'));
					}
				} else if (node.style && node.style.backgroundColor) {
					return toHex(node.style.backgroundColor);
				}
			}
			return '';
		};
		/* Color swatch plus a "#" box to paste a color code (HEX, rgb(), hsl() or a name) and apply it.
		 * The box opens with the color of the selected words, and keeps the code after Apply. */
		var color = function (key, title, label, command) {
			var apply = function () {
				var v = String(codeValue[0] || '').trim();
				if (/^[0-9a-f]{3,8}$/i.test(v)) {
					v = '#' + v;
				}
				if (!v || !(window.CSS && CSS.supports('color', v))) {
					codeError[1](true);
					return;
				}
				codeError[1](false);
				exec(command, v, true);
			};
			return el('span', { key: key, className: 'bst-format-bar__colorwrap' },
				el('label', { className: 'bst-format-bar__color', title: title, onMouseDown: saveRange },
					el('span', { 'aria-hidden': true }, label),
					el('input', { type: 'color', 'aria-label': title, defaultValue: command === 'foreColor' ? '#e53935' : '#fff59d', onChange: function (e) { codeValue[1](e.target.value); exec(command, e.target.value, true); } })
				),
				btn('#', title + ' – ' + __('color code', 'bigspy-ai-theme-wp'), function () { saveRange(); codeError[1](false); if (codeOpen[0] !== key) { codeValue[1](usedColor(command) || codeValue[0]); } codeOpen[1](codeOpen[0] === key ? '' : key); }, { className: 'bst-format-bar__btn bst-format-bar__codebtn' + (codeOpen[0] === key ? ' is-active' : '') }),
				codeOpen[0] === key && el('span', { className: 'bst-format-bar__code' },
					el('input', {
						type: 'text', autoFocus: true, placeholder: '#e53935', 'aria-label': __('Color code', 'bigspy-ai-theme-wp'), value: codeValue[0],
						className: codeError[0] ? 'is-invalid' : '',
						onChange: function (e) { codeValue[1](e.target.value); },
						onKeyDown: function (e) { if ('Enter' === e.key) { e.preventDefault(); apply(); } else if ('Escape' === e.key) { codeOpen[1](''); } }
					}),
					el('button', { type: 'button', className: 'button button-primary button-small', onMouseDown: function (e) { e.preventDefault(); apply(); } }, __('Apply', 'bigspy-ai-theme-wp'))
				)
			);
		};
		/* "Count-up number": the selected number counts up from 0 on the site (class bs-countup). */
		var countUp = function () {
			var doc = restore();
			if (!doc) {
				return;
			}
			var sel = doc.getSelection();
			var node = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement);
			var current = node && node.closest('.bs-countup');
			if (current) {
				current.replaceWith(doc.createTextNode(current.textContent));
			} else {
				var text = sel.toString();
				if (!/\d/.test(text)) {
					doc.defaultView.alert(__('Select a number first, e.g. 11.256', 'bigspy-ai-theme-wp'));
					return;
				}
				doc.execCommand('insertHTML', false, '<span class="bs-countup">' + text.replace(/[<>&]/g, '') + '</span>');
			}
			var editor = getEditor();
			if (editor) {
				editor.dispatchEvent(new (doc.defaultView.Event)('input', { bubbles: true }));
			}
		};
		var link = function () {
			var doc = restore();
			if (!doc) {
				return;
			}
			var url = doc.defaultView.prompt(__('Link URL (https://, tel:, mailto:)', 'bigspy-ai-theme-wp'), 'https://');
			if (!url) {
				return;
			}
			var blank = /^https?:/i.test(url) && doc.defaultView.confirm(__('Open in a new tab?', 'bigspy-ai-theme-wp'));
			doc.execCommand('createLink', false, url);
			if (blank) {
				var sel = doc.getSelection();
				var a = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement);
				a = a && a.closest('a');
				if (a) {
					a.target = '_blank';
					a.rel = 'noopener';
				}
			}
			after();
		};
		var table = function () {
			var doc = restore();
			if (!doc) {
				return;
			}
			var size = doc.defaultView.prompt(__('Table size: columns x rows', 'bigspy-ai-theme-wp'), '3x3');
			var m = size && size.match(/(\d+)\s*[x×*]\s*(\d+)/i);
			if (!m) {
				return;
			}
			var cols = Math.min(10, +m[1]);
			var rows = Math.min(30, +m[2]);
			var html = '<table class="bs-table"><thead><tr>' + new Array(cols + 1).join('<th>' + __('Heading', 'bigspy-ai-theme-wp') + '</th>') + '</tr></thead><tbody>';
			for (var r = 1; r < rows; r++) {
				html += '<tr>' + new Array(cols + 1).join('<td>&nbsp;</td>') + '</tr>';
			}
			doc.execCommand('insertHTML', false, html + '</tbody></table><p><br></p>');
			after();
		};

		return el('div', { className: 'bst-format-bar', role: 'toolbar', 'aria-label': __('Text formatting', 'bigspy-ai-theme-wp') },
			el('div', { className: 'bst-format-bar__row' },
				group(1, [
					select('block', __('Paragraph format', 'bigspy-ai-theme-wp'), [['', __('Paragraph style', 'bigspy-ai-theme-wp')], ['p', __('Paragraph', 'bigspy-ai-theme-wp')], ['h1', 'Heading 1'], ['h2', 'Heading 2'], ['h3', 'Heading 3'], ['h4', 'Heading 4'], ['h5', 'Heading 5'], ['h6', 'Heading 6'], ['blockquote', __('Quote', 'bigspy-ai-theme-wp')], ['pre', __('Preformatted', 'bigspy-ai-theme-wp')]], function (v) { if (v) { exec('formatBlock', v); } }),
					select('font', __('Font family', 'bigspy-ai-theme-wp'), FB_FONTS, function (v) { wrapStyle('fontFamily', v); }),
					select('size', __('Font size', 'bigspy-ai-theme-wp'), FB_SIZES.map(function (s) { return [s, s ? s + 'px' : __('Size', 'bigspy-ai-theme-wp')]; }), function (v) { wrapStyle('fontSize', v ? v + 'px' : ''); })
				]),
				group(2, [
					cmd(ic('editor-bold'), __('Bold', 'bigspy-ai-theme-wp'), 'bold'),
					cmd(ic('editor-italic'), __('Italic', 'bigspy-ai-theme-wp'), 'italic'),
					cmd(ic('editor-underline'), __('Underline', 'bigspy-ai-theme-wp'), 'underline'),
					cmd(ic('editor-strikethrough'), __('Strikethrough', 'bigspy-ai-theme-wp'), 'strikeThrough'),
					cmd(el('span', { className: 'bst-fb-txt' }, 'x', el('sup', null, '2')), __('Superscript', 'bigspy-ai-theme-wp'), 'superscript'),
					cmd(el('span', { className: 'bst-fb-txt' }, 'x', el('sub', null, '2')), __('Subscript', 'bigspy-ai-theme-wp'), 'subscript')
				]),
				group(3, [
					color('fore', __('Text color', 'bigspy-ai-theme-wp'), ic('editor-textcolor'), 'foreColor'),
					color('back', __('Highlight color', 'bigspy-ai-theme-wp'), ic('admin-customizer'), 'hiliteColor')
				]),
				group(4, [
					cmd(ic('undo'), __('Undo', 'bigspy-ai-theme-wp'), 'undo'),
					cmd(ic('redo'), __('Redo', 'bigspy-ai-theme-wp'), 'redo')
				])
			),
			el('div', { className: 'bst-format-bar__row' },
				group(5, [
					cmd(ic('editor-ul'), __('Bulleted list', 'bigspy-ai-theme-wp'), 'insertUnorderedList'),
					cmd(ic('editor-ol'), __('Numbered list', 'bigspy-ai-theme-wp'), 'insertOrderedList'),
					cmd(ic('editor-outdent'), __('Decrease indent', 'bigspy-ai-theme-wp'), 'outdent'),
					cmd(ic('editor-indent'), __('Increase indent', 'bigspy-ai-theme-wp'), 'indent')
				]),
				group(6, [
					cmd(ic('editor-alignleft'), __('Align left', 'bigspy-ai-theme-wp'), 'justifyLeft'),
					cmd(ic('editor-aligncenter'), __('Align center', 'bigspy-ai-theme-wp'), 'justifyCenter'),
					cmd(ic('editor-alignright'), __('Align right', 'bigspy-ai-theme-wp'), 'justifyRight'),
					cmd(ic('editor-justify'), __('Justify', 'bigspy-ai-theme-wp'), 'justifyFull')
				]),
				group(7, [
					btn(ic('chart-line'), __('Count-up number (select a number; it counts up from 0 on the site)', 'bigspy-ai-theme-wp'), countUp),
					btn(ic('admin-links'), __('Insert link', 'bigspy-ai-theme-wp'), link),
					cmd(ic('editor-unlink'), __('Remove link', 'bigspy-ai-theme-wp'), 'unlink'),
					el(be.MediaUploadCheck, { key: 'img' }, el(be.MediaUpload, {
						allowedTypes: ['image'],
						onSelect: function (m) { insertImageInto(getEditor(), m); },
						render: function (o) { return btn(ic('format-image'), __('Insert image (click it, then drag its corner to resize)', 'bigspy-ai-theme-wp'), o.open); }
					}))
				]),
				group(8, [
					cmd(ic('editor-quote'), __('Quote', 'bigspy-ai-theme-wp'), 'formatBlock', 'blockquote'),
					cmd(ic('minus'), __('Horizontal line', 'bigspy-ai-theme-wp'), 'insertHorizontalRule'),
					btn(ic('editor-table'), __('Insert table', 'bigspy-ai-theme-wp'), table),
					el('span', { key: 'chars', className: 'bst-format-bar__chars' },
						btn(ic('editor-customchar'), __('Special characters', 'bigspy-ai-theme-wp'), function () { charsOpen[1](!charsOpen[0]); }),
						charsOpen[0] ? el('div', { className: 'bst-format-bar__charmap' }, FB_CHARS.map(function (ch) {
							return el('button', { key: ch, type: 'button', onMouseDown: function (e) { e.preventDefault(); exec('insertText', ch); charsOpen[1](false); } }, ch);
						})) : null
					)
				]),
				group(9, [
					btn(ic('editor-paste-text'), __('Paste as plain text', 'bigspy-ai-theme-wp') + (props.plainPaste ? ' ✓' : ''), function () { props.onTogglePlain(!props.plainPaste); }, { 'aria-pressed': !!props.plainPaste, className: 'bst-format-bar__btn' + (props.plainPaste ? ' is-active' : '') }),
					cmd(ic('editor-removeformatting'), __('Clear formatting', 'bigspy-ai-theme-wp'), 'removeFormat')
				]),
				props.clientId ? el('span', { key: 'more', className: 'bst-format-bar__more' }, el(BlockActionsMenu, { clientId: props.clientId })) : null
			)
		);
	}


	/* "⋮" block actions inside the format bar: same jobs as the block toolbar menu. */
	function BlockActionsMenu(props) {
		var id = props.clientId;
		var ed = useDispatch('core/block-editor');
		var block = useSelect(function (select) { return select('core/block-editor').getBlock(id); }, [id]);
		if (!block) {
			return null;
		}
		var T = 'bigspy-ai-theme-wp';
		var notice = function (msg) {
			wp.data.dispatch('core/notices').createNotice('snackbar', msg, { type: 'snackbar' });
		};
		var copy = function () {
			var text = wp.blocks.serialize([block]);
			var done = function () { notice(__('Copied block to clipboard.', T)); };
			if (navigator.clipboard && navigator.clipboard.writeText) {
				navigator.clipboard.writeText(text).then(done, function () { window.prompt(__('Copy this block:', T), text); });
			} else {
				window.prompt(__('Copy this block:', T), text);
			}
		};
		var a = block.attributes || {};
		var locked = !!(a.lock && (a.lock.move || a.lock.remove));
		var hidden = !!(a.bsHideDesktop && a.bsHideTablet && a.bsHideMobile);
		var sc = function (keys) { return wp.keycodes ? keys : ''; };
		var groups = [
			[
				{ title: __('Copy', T), shortcut: 'Ctrl+C', onClick: copy },
				{ title: __('Cut', T), shortcut: 'Ctrl+X', onClick: function () { copy(); ed.removeBlock(id, false); } },
				{ title: __('Duplicate', T), shortcut: 'Ctrl+Shift+D', onClick: function () { ed.duplicateBlocks([id]); } },
				{ title: __('Add before', T), shortcut: 'Ctrl+Alt+T', onClick: function () { ed.insertBeforeBlock ? ed.insertBeforeBlock(id) : ed.insertDefaultBlock({}, wp.data.select('core/block-editor').getBlockRootClientId(id), wp.data.select('core/block-editor').getBlockIndex(id)); } },
				{ title: __('Add after', T), shortcut: 'Ctrl+Alt+Y', onClick: function () { ed.insertAfterBlock ? ed.insertAfterBlock(id) : ed.insertDefaultBlock({}, wp.data.select('core/block-editor').getBlockRootClientId(id), wp.data.select('core/block-editor').getBlockIndex(id) + 1); } }
			],
			[
				{ title: __('Group', T), onClick: function () { ed.replaceBlocks([id], wp.blocks.createBlock('core/group', {}, [wp.blocks.cloneBlock(block)])); } },
				{ title: locked ? __('Unlock', T) : __('Lock', T), icon: locked ? 'unlock' : 'lock', onClick: function () { ed.updateBlockAttributes(id, { lock: locked ? undefined : { move: true, remove: true } }); } },
				{ title: __('Rename', T), shortcut: 'Ctrl+Alt+R', onClick: function () {
					var cur = (a.metadata && a.metadata.name) || '';
					var name = window.prompt(__('Block name (shown in List View):', T), cur);
					if (name !== null) {
						ed.updateBlockAttributes(id, { metadata: Object.assign({}, a.metadata || {}, { name: name || undefined }) });
					}
				} },
				{ title: hidden ? __('Show', T) : __('Hide', T), shortcut: 'Ctrl+Shift+H', onClick: function () { ed.updateBlockAttributes(id, { bsHideDesktop: !hidden, bsHideTablet: !hidden, bsHideMobile: !hidden }); notice(hidden ? __('Block shown again.', T) : __('Block hidden on all devices (still editable here).', T)); } },
				{ title: __('Create pattern', T), icon: 'layout', onClick: function () {
					var title = window.prompt(__('Pattern name:', T), (a.metadata && a.metadata.name) || __('My pattern', T));
					if (!title) {
						return;
					}
					wp.data.dispatch('core').saveEntityRecord('postType', 'wp_block', { title: title, content: wp.blocks.serialize([block]), status: 'publish' }).then(function () { notice(__('Pattern created. Find it under Patterns → My patterns.', T)); });
				} }
			],
			[
				{ title: __('Delete', T), shortcut: 'Shift+Alt+Z', isDestructive: true, onClick: function () { ed.removeBlock(id, true); } }
			]
		];
		return el(c.DropdownMenu, { icon: 'ellipsis', label: __('More block actions', T), className: 'bst-format-bar__more-menu', popoverProps: { placement: 'bottom-end' }, toggleProps: { size: 'compact' } },
			function (o) {
				return groups.map(function (g, gi) {
					return el(c.MenuGroup, { key: gi }, g.map(function (item) {
						return el(c.MenuItem, { key: item.title, onClick: function () { item.onClick(); o.onClose(); }, shortcut: sc(item.shortcut), icon: item.icon, isDestructive: item.isDestructive, className: item.isDestructive ? 'is-destructive' : '' }, item.title);
					}));
				});
			}
		);
	}

	var ALIGN3 = { left: __('Left', 'bigspy-ai-theme-wp'), center: __('Center', 'bigspy-ai-theme-wp'), right: __('Right', 'bigspy-ai-theme-wp') };

	/* ================================================================ Section */
	var SHAPES = {"wave": ["M0,60 C150,100 350,0 500,40 C650,80 850,20 1000,50 L1000,100 L0,100 Z"], "waves": ["M0,40 C200,90 400,0 600,50 C800,100 900,30 1000,40 L1000,100 L0,100 Z", "M0,70 C200,100 450,30 650,70 C850,100 950,60 1000,70 L1000,100 L0,100 Z"], "curve": ["M0,100 C300,0 700,0 1000,100 Z"], "curve-inverse": ["M0,0 C300,100 700,100 1000,0 L1000,100 L0,100 Z"], "tilt": ["M0,100 L1000,0 L1000,100 Z"], "triangle": ["M0,100 L500,0 L1000,100 Z"], "arrow": ["M0,100 L0,70 L470,70 L500,30 L530,70 L1000,70 L1000,100 Z"], "mountains": ["M0,100 L0,60 L150,20 L300,70 L450,10 L600,60 L750,30 L900,70 L1000,40 L1000,100 Z"], "zigzag": ["M0,100 L0,70 L50,40 L100,70 L150,40 L200,70 L250,40 L300,70 L350,40 L400,70 L450,40 L500,70 L550,40 L600,70 L650,40 L700,70 L750,40 L800,70 L850,40 L900,70 L950,40 L1000,70 L1000,100 Z"], "clouds": ["M0,100 L0,70 C40,50 80,80 120,65 C160,40 220,60 250,70 C290,45 340,55 370,68 C410,40 470,55 500,70 C540,45 600,58 630,68 C670,42 730,55 760,70 C800,48 860,60 890,70 C930,50 970,62 1000,60 L1000,100 Z"], "drops": ["M0,100 L0,40 Q25,95 50,40 Q75,55 100,40 Q125,95 150,40 Q175,55 200,40 Q225,95 250,40 Q275,55 300,40 Q325,95 350,40 Q375,55 400,40 Q425,95 450,40 Q475,55 500,40 Q525,95 550,40 Q575,55 600,40 Q625,95 650,40 Q675,55 700,40 Q725,95 750,40 Q775,55 800,40 Q825,95 850,40 Q875,55 900,40 Q925,95 950,40 Q975,55 1000,40 L1000,100 Z"], "pyramids": ["M0,100 L0,80 L120,30 L240,80 L360,20 L480,80 L600,35 L720,80 L840,25 L1000,80 L1000,100 Z"], "book": ["M0,100 L0,60 C200,60 400,40 500,100 C600,40 800,60 1000,60 L1000,100 Z"], "split": ["M0,100 L0,60 L460,60 L500,100 L540,60 L1000,60 L1000,100 Z"], "waves-pattern": ["M0,100 L0,60 C20,30 40,90 62,60 C82,30 102,90 124,60 C144,30 164,90 186,60 C206,30 226,90 248,60 C268,30 288,90 310,60 C330,30 350,90 372,60 C392,30 412,90 434,60 C454,30 474,90 496,60 C516,30 536,90 558,60 C578,30 598,90 620,60 C640,30 660,90 682,60 C702,30 722,90 744,60 C764,30 784,90 806,60 C826,30 846,90 868,60 C888,30 908,90 930,60 C950,30 970,90 992,60 C1012,30 1032,90 1054,60 L1000,100 Z"]};
	var SHAPE_LABELS = { '': __('None', 'bigspy-ai-theme-wp'), wave: __('Wave', 'bigspy-ai-theme-wp'), waves: __('Layered waves', 'bigspy-ai-theme-wp'), curve: __('Curve', 'bigspy-ai-theme-wp'), 'curve-inverse': __('Curve (inverse)', 'bigspy-ai-theme-wp'), tilt: __('Tilt', 'bigspy-ai-theme-wp'), triangle: __('Triangle', 'bigspy-ai-theme-wp'), arrow: __('Arrow', 'bigspy-ai-theme-wp'), mountains: __('Mountains', 'bigspy-ai-theme-wp'), zigzag: __('Zigzag', 'bigspy-ai-theme-wp'), clouds: __('Clouds', 'bigspy-ai-theme-wp'), drops: __('Drops', 'bigspy-ai-theme-wp'), pyramids: __('Pyramids', 'bigspy-ai-theme-wp'), book: __('Book', 'bigspy-ai-theme-wp'), split: __('Split', 'bigspy-ai-theme-wp'), 'waves-pattern': __('Wave pattern', 'bigspy-ai-theme-wp') };
	function shapeDivider(a, key, pos) {
		var paths = SHAPES[a['divider' + key]];
		if (!paths) {
			return null;
		}
		return el('div', { className: 'bs-shape bs-shape--' + pos + (a['divider' + key + 'Flip'] ? ' is-flipped' : '') + (a['divider' + key + 'Front'] ? ' is-front' : ''), style: { color: a['divider' + key + 'Color'] || '#ffffff', '--bs-shape-h': a['divider' + key + 'Height'] + 'px' }, 'aria-hidden': true },
			el('svg', { viewBox: '0 0 1000 100', preserveAspectRatio: 'none', fill: 'currentColor' },
				paths.map(function (d, i) { return el('path', { key: i, d: d, opacity: i < paths.length - 1 ? 0.45 : 1 }); })
			)
		);
	}
	function shapePanel(a, props, bind, key, title) {
		return el(Panel, { title: title, initialOpen: false },
			el(Select, Object.assign({ label: __('Shape', 'bigspy-ai-theme-wp'), options: SHAPE_LABELS }, bind('divider' + key))),
			a['divider' + key] ? el(Range, Object.assign({ label: __('Height (px)', 'bigspy-ai-theme-wp'), min: 10, max: 400 }, bind('divider' + key + 'Height'))) : null,
			a['divider' + key] ? el(Toggle, Object.assign({ label: __('Flip horizontally', 'bigspy-ai-theme-wp') }, bind('divider' + key + 'Flip', true))) : null,
			a['divider' + key] ? el(Toggle, Object.assign({ label: __('Bring to front (over content)', 'bigspy-ai-theme-wp') }, bind('divider' + key + 'Front', true))) : null,
			a['divider' + key] ? el(B.ColorPanel, { title: __('Shape color', 'bigspy-ai-theme-wp'), settings: [{ label: __('Color (usually the next/previous section background)', 'bigspy-ai-theme-wp'), value: a['divider' + key + 'Color'], onChange: function (v) { var o = {}; o['divider' + key + 'Color'] = v || ''; props.setAttributes(o); } }] }) : null
		);
	}
	var SECTION_BGS = [["soft-primary", "Soft primary"], ["soft-secondary", "Soft secondary"], ["primary", "Primary"], ["gradient", "Brand gradient"], ["gradient-soft", "Soft gradient"], ["sunrise", "Sunrise"], ["ocean", "Ocean"], ["mint", "Mint"], ["peach", "Peach"], ["lavender", "Lavender"], ["dark", "Dark"], ["dots", "Dots"], ["grid", "Grid"], ["mesh", "Mesh"]];
	var SECTION_DARK = ['primary', 'gradient', 'sunrise', 'ocean', 'dark'];
	function SectionBgPicker(props) {
		var a = props.attributes;
		return el('div', { className: 'bst-bg-presets' },
			el('button', { type: 'button', className: 'bst-bg-presets__item bst-bg-presets__item--none' + (!a.bgPreset ? ' is-selected' : ''), onClick: function () { props.setAttributes({ bgPreset: '' }); }, title: __('None', 'bigspy-ai-theme-wp') }, '∅'),
			SECTION_BGS.map(function (bg) {
				return el('button', { key: bg[0], type: 'button', className: 'bst-bg-presets__item bs-bg--' + bg[0] + (a.bgPreset === bg[0] ? ' is-selected' : ''), title: bg[1], 'aria-label': bg[1], onClick: function () { props.setAttributes({ bgPreset: bg[0] }); } });
			})
		);
	}

	/* Code background (animated CSS / canvas / custom code), shared by Section and Banner. */
	var CODE_BG = {
		'': __('None', 'bigspy-ai-theme-wp'),
		gradient: __('Animated gradient', 'bigspy-ai-theme-wp'),
		aurora: __('Aurora', 'bigspy-ai-theme-wp'),
		blobs: __('Floating blobs (mesh)', 'bigspy-ai-theme-wp'),
		grid: __('Moving grid (perspective)', 'bigspy-ai-theme-wp'),
		dots: __('Drifting dots', 'bigspy-ai-theme-wp'),
		rays: __('Rotating light rays', 'bigspy-ai-theme-wp'),
		particles: __('Particles network (canvas)', 'bigspy-ai-theme-wp'),
		waves: __('Flowing lines (canvas)', 'bigspy-ai-theme-wp'),
		stars: __('Starfield (canvas)', 'bigspy-ai-theme-wp'),
		snow: __('Snow falling (canvas)', 'bigspy-ai-theme-wp'),
		dust: __('Floating dust / sparkles (canvas)', 'bigspy-ai-theme-wp'),
		wind: __('Gentle wind streaks (canvas)', 'bigspy-ai-theme-wp'),
		fireflies: __('Fireflies (canvas)', 'bigspy-ai-theme-wp'),
		bubbles: __('Rising bubbles (canvas)', 'bigspy-ai-theme-wp'),
		rain: __('Rain (canvas)', 'bigspy-ai-theme-wp'),
		petals: __('Falling petals / leaves (canvas)', 'bigspy-ai-theme-wp'),
		confetti: __('Confetti (canvas)', 'bigspy-ai-theme-wp'),
		meteors: __('Shooting stars (canvas)', 'bigspy-ai-theme-wp'),
		custom: __('Custom code (CSS + HTML/SVG)', 'bigspy-ai-theme-wp')
	};
	var CODE_BG_CANVAS = ['particles', 'waves', 'stars', 'snow', 'dust', 'wind', 'fireflies', 'bubbles', 'rain', 'petals', 'confetti', 'meteors'];
	function codeBgPanels(a, props, bind) {
		var set = function (k) { return function (v) { var o = {}; o[k] = v || ''; props.setAttributes(o); }; };
		var on = !!a.codeBg;
		var mono = { fontFamily: 'monospace', fontSize: 12 };
		return [
			el(Panel, { key: 'cbg', title: __('Code background (animated)', 'bigspy-ai-theme-wp'), initialOpen: on },
				el(Select, Object.assign({ label: __('Style', 'bigspy-ai-theme-wp'), help: __('Drawn with code, no image or video needed. Sits above the background image and below the overlay. Stops animating for visitors who prefer reduced motion.', 'bigspy-ai-theme-wp'), options: CODE_BG }, bind('codeBg'))),
				on && a.codeBg !== 'custom' ? el(Range, Object.assign({ label: __('Speed (%)', 'bigspy-ai-theme-wp'), min: 10, max: 400, reset: 100 }, bind('codeBgSpeed'))) : null,
				on && ['grid', 'dots'].concat(CODE_BG_CANVAS).indexOf(a.codeBg) !== -1 ? el(Range, Object.assign({ label: __('Density', 'bigspy-ai-theme-wp'), min: 5, max: 100, reset: 50 }, bind('codeBgDensity'))) : null,
				on ? el(Range, Object.assign({ label: __('Layer opacity (%)', 'bigspy-ai-theme-wp'), max: 100, reset: 100 }, bind('codeBgOpacity'))) : null,
				on ? el(Toggle, Object.assign({ label: __('Show on mobile', 'bigspy-ai-theme-wp') }, bind('codeBgMobile', true))) : null,
				a.codeBg === 'custom' ? el(c.TextareaControl, { label: __('Custom CSS', 'bigspy-ai-theme-wp'), help: __('Scoped to this layer: use :scope for the layer itself and @keyframes for animation. Colors: var(--cbg-c1), var(--cbg-c2), var(--cbg-c3).', 'bigspy-ai-theme-wp'), rows: 8, value: a.codeBgCss || '', onChange: set('codeBgCss'), style: mono }) : null,
				a.codeBg === 'custom' ? el(c.TextareaControl, { label: __('Custom HTML / SVG', 'bigspy-ai-theme-wp'), help: __('HTML and animated SVG (<animate>) are allowed; scripts and event handlers are removed.', 'bigspy-ai-theme-wp'), rows: 6, value: a.codeBgHtml || '', onChange: set('codeBgHtml'), style: mono }) : null
			),
			on ? el(B.ColorPanel, { key: 'cbgc', title: __('Code background colors', 'bigspy-ai-theme-wp'), initialOpen: false, settings: [
				{ label: __('Color 1', 'bigspy-ai-theme-wp'), value: a.codeBgC1, onChange: set('codeBgC1') },
				{ label: __('Color 2', 'bigspy-ai-theme-wp'), value: a.codeBgC2, onChange: set('codeBgC2') },
				{ label: __('Color 3', 'bigspy-ai-theme-wp'), value: a.codeBgC3, onChange: set('codeBgC3') }
			] }) : null
		];
	}
	function codeBgLayer(a, block, id) {
		if (!a.codeBg || !CODE_BG[a.codeBg]) {
			return null;
		}
		var uid = 'bs-cbg-' + id;
		var st = { '--cbg-speed': String(Math.round(100 / (a.codeBgSpeed || 100) * 1000) / 1000), '--cbg-density': String(a.codeBgDensity || 50) };
		if (a.codeBgC1) { st['--cbg-c1'] = a.codeBgC1; }
		if (a.codeBgC2) { st['--cbg-c2'] = a.codeBgC2; }
		if (a.codeBgC3) { st['--cbg-c3'] = a.codeBgC3; }
		if (a.codeBgOpacity != null && a.codeBgOpacity !== 100) { st.opacity = a.codeBgOpacity / 100; }
		var p = { key: a.codeBg, id: uid, className: 'bs-codebg bs-codebg--' + a.codeBg + ' bs-' + block + '__codebg', style: st, 'aria-hidden': true };
		if (CODE_BG_CANVAS.indexOf(a.codeBg) !== -1) {
			p['data-bs-codebg'] = a.codeBg;
			p['data-speed'] = (a.codeBgSpeed || 100) / 100;
			p['data-density'] = a.codeBgDensity || 50;
			/* Start the painter inside the editor iframe as soon as the node exists. */
			p.ref = function (n) {
				var w = n && n.ownerDocument && n.ownerDocument.defaultView;
				var tries = 0;
				(function go() {
					if (!w || !n.isConnected) {
						return;
					}
					if (w.bstCodeBg) {
						w.bstCodeBg.scan(n.parentNode);
					} else if (tries++ < 50) {
						setTimeout(go, 200); /* iframe scripts may load after the blocks render */
					}
				})();
			};
			return el('div', p, el('canvas'));
		}
		if (a.codeBg === 'custom') {
			var css = String(a.codeBgCss || '').replace(/[<>]/g, '').replace(/@import[^;]*;?|expression\s*\(|javascript\s*:/gi, '');
			var html = String(a.codeBgHtml || '').replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\son\w+\s*=/gi, ' data-x=');
			p.dangerouslySetInnerHTML = { __html: (css ? '<style>@scope (#' + uid + ') {' + css + '}</style>' : '') + html };
			return el('div', p);
		}
		return el('div', p, el('i'), el('i'), el('i'));
	}

	register('section', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var classes = ['bs-section', 'bs-section--' + a.contentWidth, 'bs-section--valign-' + a.verticalAlign];
		if (a.bgPreset) {
			classes.push('bs-bg--' + a.bgPreset);
		}
		var scheme = a.textScheme || (SECTION_DARK.indexOf(a.bgPreset) !== -1 ? 'light' : '');
		if (scheme) {
			classes.push('is-scheme-' + scheme);
		}
		var blockProps = useBlockProps({
			className: classes.join(' '),
			style: styleVars({
				'--bs-sec-pd': a.paddingDesktop + 'px',
				'--bs-sec-pt': a.paddingTablet + 'px',
				'--bs-sec-pm': a.paddingMobile + 'px',
				'--bs-sec-min': a.minHeight ? a.minHeight + a.minHeightUnit : ''
			})
		});
		var innerProps = useInnerBlocksProps({ className: 'bs-section__inner' }, {
			template: [['bst/title', { text: __('Section title', 'bigspy-ai-theme-wp') }], ['core/paragraph', { placeholder: __('Add content, Rows, Banners…', 'bigspy-ai-theme-wp') }]],
			templateLock: false
		});

		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Layout', 'bigspy-ai-theme-wp') },
					el(Select, Object.assign({ label: __('Content width', 'bigspy-ai-theme-wp'), options: { boxed: __('Container', 'bigspy-ai-theme-wp'), narrow: __('Narrow (800px)', 'bigspy-ai-theme-wp'), full: __('Full width', 'bigspy-ai-theme-wp'), flush: __('Edge to edge', 'bigspy-ai-theme-wp') } }, bind('contentWidth'))),
					el(Range, Object.assign({ label: __('Padding top/bottom – desktop', 'bigspy-ai-theme-wp'), max: 300, reset: 80 }, bind('paddingDesktop'))),
					el(Range, Object.assign({ label: __('Padding top/bottom – tablet', 'bigspy-ai-theme-wp'), max: 300, reset: 60 }, bind('paddingTablet'))),
					el(Range, Object.assign({ label: __('Padding top/bottom – mobile', 'bigspy-ai-theme-wp'), max: 300, reset: 40 }, bind('paddingMobile'))),
					el(Range, Object.assign({ label: __('Minimum height', 'bigspy-ai-theme-wp'), max: a.minHeightUnit === 'vh' ? 100 : 1200 }, bind('minHeight'))),
					el(Select, Object.assign({ label: __('Height unit', 'bigspy-ai-theme-wp'), options: { px: 'px', vh: __('% of screen (vh)', 'bigspy-ai-theme-wp') } }, bind('minHeightUnit'))),
					el(Select, Object.assign({ label: __('Vertical align', 'bigspy-ai-theme-wp'), options: { top: __('Top', 'bigspy-ai-theme-wp'), center: __('Middle', 'bigspy-ai-theme-wp'), bottom: __('Bottom', 'bigspy-ai-theme-wp') } }, bind('verticalAlign')))
				),
				el(Panel, { title: __('Background color style', 'bigspy-ai-theme-wp') },
					el(SectionBgPicker, props),
					el('p', { className: 'description' }, __('Colors follow your site palette (Customizer → Colors). Dark styles switch the text to white automatically.', 'bigspy-ai-theme-wp'))
				),
				el(Panel, { title: __('Background image & overlay', 'bigspy-ai-theme-wp'), initialOpen: false },
					el(B.MediaPicker, {
						label: __('Background image', 'bigspy-ai-theme-wp'),
						id: a.bgImageId,
						url: a.bgImage,
						onChange: function (m) {
							props.setAttributes({ bgImageId: m.id, bgImage: m.url });
						}
					}),
					a.bgImage ? el(Select, Object.assign({ label: __('Size', 'bigspy-ai-theme-wp'), options: { cover: __('Cover', 'bigspy-ai-theme-wp'), contain: __('Contain', 'bigspy-ai-theme-wp'), auto: __('Original', 'bigspy-ai-theme-wp') } }, bind('bgSize'))) : null,
					a.bgImage ? el(Select, Object.assign({ label: __('Position', 'bigspy-ai-theme-wp'), options: { 'center center': __('Center', 'bigspy-ai-theme-wp'), 'center top': __('Top', 'bigspy-ai-theme-wp'), 'center bottom': __('Bottom', 'bigspy-ai-theme-wp'), 'left center': __('Left', 'bigspy-ai-theme-wp'), 'right center': __('Right', 'bigspy-ai-theme-wp') } }, bind('bgPosition'))) : null,
					a.bgImage ? el(Toggle, Object.assign({ label: __('Fixed background', 'bigspy-ai-theme-wp') }, bind('bgFixed', true))) : null,
					a.bgImage && !a.bgFixed ? el(Range, Object.assign({ label: __('Smooth parallax strength (%, 0 = off)', 'bigspy-ai-theme-wp'), help: __('The background moves slower than the page while scrolling. Works on phones too.', 'bigspy-ai-theme-wp'), max: 60 }, bind('parallax'))) : null,
					a.bgImage ? el(Range, Object.assign({ label: __('Background blur (px)', 'bigspy-ai-theme-wp'), help: __('Adds a frosted blur layer over the photo (the photo itself is not zoomed) so text stays easy to read.', 'bigspy-ai-theme-wp'), max: 30, reset: 0 }, bind('bgBlur'))) : null,
					a.bgImage ? el(Range, Object.assign({ label: __('Background brightness (%)', 'bigspy-ai-theme-wp'), help: __('Below 100 darkens the photo, above 100 lightens it.', 'bigspy-ai-theme-wp'), min: 20, max: 150, reset: 100 }, bind('bgBrightness'))) : null,
					el(Range, Object.assign({ label: __('Overlay opacity (%)', 'bigspy-ai-theme-wp'), max: 100, reset: 50 }, bind('overlayOpacity'))),
					el(Select, Object.assign({ label: __('Text color scheme', 'bigspy-ai-theme-wp'), options: { '': __('Default', 'bigspy-ai-theme-wp'), light: __('Light text (for dark backgrounds)', 'bigspy-ai-theme-wp'), dark: __('Dark text', 'bigspy-ai-theme-wp') } }, bind('textScheme')))
				),
				el(B.ColorPanel, { title: __('Overlay color', 'bigspy-ai-theme-wp'), settings: [{ label: __('Overlay', 'bigspy-ai-theme-wp'), value: a.overlayColor, onChange: function (v) { props.setAttributes({ overlayColor: v || '' }); } }] }),
				el(Panel, { title: __('Background video', 'bigspy-ai-theme-wp'), initialOpen: false },
					el(Text, Object.assign({ label: __('YouTube URL or .mp4/.webm file URL', 'bigspy-ai-theme-wp'), help: __('Plays muted and looped behind the content. Set a background image too as the poster/fallback.', 'bigspy-ai-theme-wp') }, bind('videoUrl'))),
					a.videoUrl ? el(Toggle, Object.assign({ label: __('Also play on mobile', 'bigspy-ai-theme-wp') }, bind('videoMobile', true))) : null
				),
				codeBgPanels(a, props, bind),
				shapePanel(a, props, bind, 'Top', __('Shape divider – top', 'bigspy-ai-theme-wp')),
				shapePanel(a, props, bind, 'Bottom', __('Shape divider – bottom', 'bigspy-ai-theme-wp'))
			),
			el('section', blockProps,
				shapeDivider(a, 'Top', 'top'),
				shapeDivider(a, 'Bottom', 'bottom'),
				a.bgImage ? el('div', { className: 'bs-section__bg', style: { backgroundImage: 'url(' + a.bgImage + ')', backgroundSize: a.bgSize, backgroundPosition: a.bgPosition, filter: a.bgBrightness != null && a.bgBrightness !== 100 ? 'brightness(' + a.bgBrightness / 100 + ')' : undefined } }) : null,
				codeBgLayer(a, 'section', props.clientId),
				a.bgImage && a.bgBlur ? el('div', { className: 'bs-section__blur', style: { '--bs-bg-blur': a.bgBlur + 'px' } }) : null,
				a.overlayColor ? el('div', { className: 'bs-section__overlay', style: { background: a.overlayColor, opacity: a.overlayOpacity / 100 } }) : null,
				el('div', innerProps)
			)
		);
	}, saveInner);

	/* Editor device preview → attribute suffix ('Desktop' | 'Tablet' | 'Mobile'). */
	function useDevice() {
		return useSelect(function (select) {
			var ed = select('core/editor');
			if (ed && ed.getDeviceType) {
				return ed.getDeviceType() || 'Desktop';
			}
			/* WP < 6.5: device preview lives in edit-post / edit-site stores. */
			var post = select('core/edit-post');
			if (post && post.__experimentalGetPreviewDeviceType) {
				return post.__experimentalGetPreviewDeviceType() || 'Desktop';
			}
			var site = select('core/edit-site');
			if (site && site.__experimentalGetPreviewDeviceType) {
				return site.__experimentalGetPreviewDeviceType() || 'Desktop';
			}
			return 'Desktop';
		}, []);
	}

	/* Switch the editor's device preview (WP 6.5+ and older stores). */
	function useSetDevice() {
		var editor = useDispatch('core/editor');
		var post = useDispatch('core/edit-post');
		return function (d) {
			if (editor && editor.setDeviceType) {
				editor.setDeviceType(d);
			} else if (post && post.__experimentalSetPreviewDeviceType) {
				post.__experimentalSetPreviewDeviceType(d);
			}
		};
	}

	/**
	 * Column width: device pills synced with the preview, one slider for the
	 * device being viewed, plus a summary of all three widths.
	 */
	function ColumnSpanControl(props) {
		var a = props.attributes;
		var device = useDevice();
		var setDevice = useSetDevice();
		var autoT = Math.max(a.spanDesktop || 6, 6);
		var devices = [
			{ id: 'Desktop', label: __('Desktop', 'bigspy-ai-theme-wp'), key: 'spanDesktop', min: 1, value: a.spanDesktop || 6 },
			{ id: 'Tablet', label: __('Tablet', 'bigspy-ai-theme-wp'), key: 'spanTablet', min: 0, value: a.spanTablet || autoT, auto: !a.spanTablet },
			{ id: 'Mobile', label: __('Mobile', 'bigspy-ai-theme-wp'), key: 'spanMobile', min: 1, value: a.spanMobile || 12 }
		];
		var cur = devices.filter(function (d) { return d.id === device; })[0] || devices[0];
		return el('div', { className: 'bst-span-control' },
			el('div', { className: 'bst-span-control__tabs', role: 'group' }, devices.map(function (d) {
				return el('button', {
					key: d.id,
					type: 'button',
					className: 'bst-span-control__tab' + (d.id === cur.id ? ' is-active' : ''),
					'aria-pressed': d.id === cur.id,
					onClick: function () { setDevice(d.id); }
				}, d.label, el('span', { className: 'bst-span-control__val' }, d.value + '/12' + (d.auto ? '*' : '')));
			})),
			el(Range, Object.assign({
				label: cur.id === 'Tablet' ? __('Tablet width (0 = auto)', 'bigspy-ai-theme-wp') : cur.label + ' ' + __('width', 'bigspy-ai-theme-wp'),
				min: cur.min,
				max: 12
			}, props.bind(cur.key))),
			el('p', { className: 'description' }, __('Each device keeps its own width. Choosing a device also switches the preview. * = automatic.', 'bigspy-ai-theme-wp'))
		);
	}

	/**
	 * Drag the right edge of a Column to change its width (snaps to 12ths).
	 * Follows the editor's device preview: desktop, tablet or mobile span.
	 */
	function ColumnResizer(props) {
		var device = useDevice();
		var key = device === 'Tablet' ? 'spanTablet' : (device === 'Mobile' ? 'spanMobile' : 'spanDesktop');
		var autoSpan = function (attrs) {
			var d = attrs.spanDesktop || 6;
			if (key === 'spanTablet') { return attrs.spanTablet || Math.max(d, 6); }
			if (key === 'spanMobile') { return attrs.spanMobile || 12; }
			return d;
		};
		var current = autoSpan(props.attributes);
		var drag = wp.element.useState(null);
		var ed = useDispatch('core/block-editor');
		var info = useSelect(function (select) {
			var store = select('core/block-editor');
			var root = store.getBlockRootClientId(props.clientId);
			var ids = store.getBlockOrder(root);
			var i = ids.indexOf(props.clientId);
			var next = ids[i + 1] ? store.getBlock(ids[i + 1]) : null;
			return { next: next && next.name === 'bst/column' ? next : null };
		}, [props.clientId]);
		var spanOf = function (attrs) {
			return autoSpan(attrs);
		};
		var onDown = function (e) {
			if (e.button !== 0) {
				return;
			}
			e.preventDefault();
			e.stopPropagation();
			var handle = e.currentTarget;
			var col = handle.closest('.bs-column');
			var row = col && col.parentElement;
			if (!row) {
				return;
			}
			try { handle.setPointerCapture(e.pointerId); } catch (err) {}
			var rowRect = row.getBoundingClientRect();
			var colRect = col.getBoundingClientRect();
			var unit = rowRect.width / 12;
			var start = current;
			var next = info.next;
			var nextStart = next ? spanOf(next.attributes) : 0;
			// Elementor-style: the column on the right gives / takes the space (unless Alt is held or they don't share a line).
			var pair = !!next && !e.altKey && start + nextStart <= 12;
			var last = start;
			var move = function (ev) {
				var span = Math.max(1, Math.min(12, Math.round((ev.clientX - colRect.left) / unit)));
				var nextSpan = 0;
				if (pair && !ev.altKey) {
					span = Math.min(span, start + nextStart - 1);
					nextSpan = start + nextStart - span;
				}
				if (span !== last) {
					last = span;
					var o = {};
					o[key] = span;
					props.setAttributes(o);
					if (nextSpan) {
						var n = {};
						n[key] = nextSpan;
						ed.updateBlockAttributes(next.clientId, n);
					}
				}
				drag[1](nextSpan ? span + ' | ' + nextSpan : String(span));
			};
			var up = function () {
				handle.removeEventListener('pointermove', move);
				handle.removeEventListener('pointerup', up);
				handle.removeEventListener('pointercancel', up);
				drag[1](null);
			};
			handle.addEventListener('pointermove', move);
			handle.addEventListener('pointerup', up);
			handle.addEventListener('pointercancel', up);
			drag[1](String(start));
		};
		var label = drag[0] ? drag[0].split(' | ').map(function (n) { return n + '/12'; }).join('  ·  ') : current + '/12';
		// A column touching the row's / canvas's right edge keeps its handle inside, so it is never clipped.
		var ref = wp.element.useRef(null);
		var edge = wp.element.useState(false);
		wp.element.useEffect(function () {
			var h = ref.current;
			var col = h && h.closest('.bs-column');
			var row = col && col.parentElement;
			if (!row) {
				return;
			}
			var doc = h.ownerDocument;
			var check = function () {
				var c = col.getBoundingClientRect();
				var r = row.getBoundingClientRect();
				var w = doc.documentElement.clientWidth;
				edge[1](c.right >= r.right - 4 || c.right + 14 >= w);
			};
			check();
			var win = doc.defaultView;
			var ro = win && win.ResizeObserver ? new win.ResizeObserver(check) : null;
			if (ro) {
				ro.observe(row);
				ro.observe(col);
				ro.observe(doc.documentElement);
			}
			return function () { if (ro) { ro.disconnect(); } };
		}, [device, current]);
		return el('div', {
			ref: ref,
			className: 'bst-col-resizer' + (drag[0] ? ' is-dragging' : '') + (edge[0] ? ' is-edge' : ''),
			onPointerDown: onDown,
			onDoubleClick: function (e) {
				e.stopPropagation();
				var o = {};
				o[key] = device === 'Desktop' ? 6 : 0;
				props.setAttributes(o);
			},
			title: __('Drag to resize. The next column adjusts too; hold Alt to resize only this one. Double-click to reset.', 'bigspy-ai-theme-wp'),
			contentEditable: false
		},
			el('span', { className: 'bst-col-resizer__grip', 'aria-hidden': true }),
			el('span', { className: 'bst-col-resizer__badge' }, label + (device !== 'Desktop' ? ' · ' + (device === 'Tablet' ? __('Tablet', 'bigspy-ai-theme-wp') : __('Mobile', 'bigspy-ai-theme-wp')) : ''))
		);
	}

	/* ================================================================ Row & Column */
	var PRESETS = {
		'12': [12],
		'6-6': [6, 6],
		'4-4-4': [4, 4, 4],
		'3-3-3-3': [3, 3, 3, 3],
		'8-4': [8, 4],
		'4-8': [4, 8],
		'3-9': [3, 9],
		'9-3': [9, 3],
		'3-6-3': [3, 6, 3]
	};

	register('row', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var inner = useSelect(function (select) {
			return select('core/block-editor').getBlocks(props.clientId);
		}, [props.clientId]);
		var replaceInnerBlocks = useDispatch('core/block-editor').replaceInnerBlocks;

		var applyPreset = function (key) {
			var spans = PRESETS[key];
			var blocks = spans.map(function (span, i) {
				var existing = inner[i];
				var tablet = spans.length > 2 ? 6 : 0;
				if (existing) {
					return wp.blocks.createBlock('bst/column', Object.assign({}, existing.attributes, { spanDesktop: span, spanTablet: tablet }), existing.innerBlocks);
				}
				return wp.blocks.createBlock('bst/column', { spanDesktop: span, spanTablet: tablet });
			});
			// Keep the content of removed columns by moving it into the last column.
			if (inner.length > spans.length) {
				var last = blocks[blocks.length - 1];
				inner.slice(spans.length).forEach(function (col) {
					last.innerBlocks = last.innerBlocks.concat(col.innerBlocks);
				});
			}
			replaceInnerBlocks(props.clientId, blocks, false);
		};

		var classes = 'bs-row bs-row--gap-' + a.gap + ' bs-row--valign-' + a.verticalAlign + ' bs-row--justify-' + a.justify + (a.reverseMobile ? ' bs-row--reverse-mobile' : '');
		var blockProps = useBlockProps({ className: classes });
		var innerProps = useInnerBlocksProps(blockProps, {
			allowedBlocks: ['bst/column'],
			template: [['bst/column', { spanDesktop: 6 }], ['bst/column', { spanDesktop: 6 }]],
			orientation: 'horizontal'
		});

		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Column layout', 'bigspy-ai-theme-wp') },
					el('div', { className: 'bst-row-presets' },
						Object.keys(PRESETS).map(function (key) {
							return el(c.Button, {
								key: key,
								className: 'bst-row-preset',
								label: key.split('-').map(function (s) { return s + '/12'; }).join(' + '),
								showTooltip: true,
								onClick: function () {
									applyPreset(key);
								}
							}, PRESETS[key].map(function (span, i) {
								return el('span', { key: i, style: { flexGrow: span } });
							}));
						})
					),
					el('p', { className: 'description' }, __('Fine-tune each column width (per device) by selecting the column.', 'bigspy-ai-theme-wp'))
				),
				el(Panel, { title: __('Row settings', 'bigspy-ai-theme-wp') },
					el(Select, Object.assign({ label: __('Gap between columns', 'bigspy-ai-theme-wp'), options: { none: __('None', 'bigspy-ai-theme-wp'), small: __('Small', 'bigspy-ai-theme-wp'), medium: __('Medium', 'bigspy-ai-theme-wp'), large: __('Large', 'bigspy-ai-theme-wp') } }, bind('gap'))),
					el(Select, Object.assign({ label: __('Vertical align', 'bigspy-ai-theme-wp'), options: { stretch: __('Equal height', 'bigspy-ai-theme-wp'), top: __('Top', 'bigspy-ai-theme-wp'), center: __('Middle', 'bigspy-ai-theme-wp'), bottom: __('Bottom', 'bigspy-ai-theme-wp') } }, bind('verticalAlign'))),
					el(Select, Object.assign({ label: __('Horizontal align (when columns do not fill 12)', 'bigspy-ai-theme-wp'), options: { start: __('Left', 'bigspy-ai-theme-wp'), center: __('Center', 'bigspy-ai-theme-wp'), end: __('Right', 'bigspy-ai-theme-wp') } }, bind('justify'))),
					el(Toggle, Object.assign({ label: __('Reverse column order on mobile', 'bigspy-ai-theme-wp') }, bind('reverseMobile', true)))
				)
			),
			el('div', innerProps)
		);
	}, saveInner);

	// Inserter presets use ordinary rows so every column remains editable.
	if (wp.blocks.registerBlockVariation) {
		wp.blocks.registerBlockVariation('bst/row', {
			name: 'numbered-steps',
			title: __('Numbered Steps', 'bigspy-ai-theme-wp'),
			icon: 'editor-ol',
			scope: ['inserter'],
			innerBlocks: ['01', '02', '03'].map(function (number) {
				return ['bst/column', { spanDesktop: 4, spanTablet: 4, spanMobile: 12 }, [
					['bst/heading', { text: number, tag: 'p', size: 44 }],
					['bst/heading', { tag: 'h3', size: 22 }],
					['bst/text']
				]];
			})
		});
		wp.blocks.registerBlockVariation('bst/row', {
			name: 'project-grid',
			title: __('Project Grid', 'bigspy-ai-theme-wp'),
			icon: 'screenoptions',
			scope: ['inserter'],
			innerBlocks: [1, 2, 3, 4].map(function () {
				return ['bst/column', { spanDesktop: 6, spanTablet: 6, spanMobile: 12 }, [
					['bst/image'],
					['bst/heading', { tag: 'h3', size: 24 }],
					['bst/text']
				]];
			})
		});
	}

	register('column', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var hasChildren = useSelect(function (select) {
			return select('core/block-editor').getBlockCount(props.clientId) > 0;
		}, [props.clientId]);
		var blockProps = useBlockProps({
			className: 'bs-column bs-column--valign-' + a.verticalAlign + (a.textAlign ? ' has-text-align-' + a.textAlign : ''),
			style: { '--bs-span-d': a.spanDesktop, '--bs-span-t': a.spanTablet || Math.max(a.spanDesktop || 6, 6), '--bs-span-m': a.spanMobile }
		});
		var innerProps = useInnerBlocksProps({ className: 'bst-column-inner' }, {
			templateLock: false,
			renderAppender: hasChildren ? undefined : InnerBlocks.ButtonBlockAppender
		});
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Column width (out of 12)', 'bigspy-ai-theme-wp') },
					el(ColumnSpanControl, { attributes: a, bind: bind }),
					el(Select, Object.assign({ label: __('Vertical align', 'bigspy-ai-theme-wp'), options: { top: __('Top', 'bigspy-ai-theme-wp'), center: __('Middle', 'bigspy-ai-theme-wp'), bottom: __('Bottom', 'bigspy-ai-theme-wp') } }, bind('verticalAlign'))),
					el(Select, Object.assign({ label: __('Text align', 'bigspy-ai-theme-wp'), options: B.assign({ '': __('Default', 'bigspy-ai-theme-wp') }, ALIGN3) }, bind('textAlign'))),
					el('p', { className: 'description' }, __('Tip: drag the right edge of the column on the canvas. Switch the preview to Tablet/Mobile to set those widths.', 'bigspy-ai-theme-wp'))
				)
			),
			el('div', blockProps, el('div', innerProps), el(ColumnResizer, props))
		);
	}, saveInner);

	/* ================================================================ Banner */
	register('banner', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var overlay = a.overlayColor;
		if (overlay && a.overlayEnd) {
			overlay = 'linear-gradient(' + Math.max(0, Math.min(360, a.overlayAngle)) + 'deg,' + overlay + ',' + a.overlayEnd + ')';
		}
		var classes = 'bs-banner bs-banner--x-' + a.posX + ' bs-banner--y-' + a.posY + ' is-scheme-' + a.textScheme + ' has-text-align-' + a.textAlign + (a.heightMode === 'image' && a.imgRatio ? ' bs-banner--h-image' : '');
		var blockProps = useBlockProps({
			className: classes,
			style: {
				'--bs-banner-hd': a.heightMode === 'vh' ? a.heightVhD + 'vh' : a.heightDesktop + 'px',
				'--bs-banner-ht': a.heightMode === 'vh' ? a.heightVhT + 'vh' : a.heightTablet + 'px',
				'--bs-banner-hm': a.heightMode === 'vh' ? a.heightVhM + 'vh' : a.heightMobile + 'px',
				'--bs-banner-ar': a.heightMode === 'image' && a.imgRatio ? a.imgRatio : undefined,
				'--bs-banner-width': a.contentWidth + '%',
				'--bs-banner-radius': a.radius + 'px'
			}
		});
		var innerProps = useInnerBlocksProps({ className: 'bs-banner__box' }, {
			template: [
				['core/heading', { level: 2, placeholder: __('Banner title', 'bigspy-ai-theme-wp') }],
				['core/paragraph', { placeholder: __('Short description…', 'bigspy-ai-theme-wp') }],
				['core/buttons', {}, [['core/button', { text: __('Learn more', 'bigspy-ai-theme-wp') }]]]
			]
		});
		var setImage = function (m) {
			props.setAttributes({ imageId: m.id, imageUrl: m.url, imgRatio: m.width && m.height ? Math.round(m.width / m.height * 10000) / 10000 : 0 });
		};

		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Image', 'bigspy-ai-theme-wp') },
					el(B.MediaPicker, { id: a.imageId, url: a.imageUrl, onChange: setImage }),
					a.imageUrl ? el(B.MediaPicker, { label: __('Mobile image (optional)', 'bigspy-ai-theme-wp'), id: a.imageMobileId, url: a.imageMobileUrl, onChange: function (m) { props.setAttributes({ imageMobileId: m.id, imageMobileUrl: m.url }); } }) : null,
					a.imageUrl ? el(c.FocalPointPicker, {
						label: __('Focal point', 'bigspy-ai-theme-wp'),
						url: a.imageUrl,
						value: { x: a.focalX / 100, y: a.focalY / 100 },
						onChange: function (v) {
							props.setAttributes({ focalX: Math.round(v.x * 100), focalY: Math.round(v.y * 100) });
						}
					}) : null,
					el(Select, Object.assign({ label: __('Hover effect', 'bigspy-ai-theme-wp'), options: { none: __('None', 'bigspy-ai-theme-wp'), zoom: __('Zoom image', 'bigspy-ai-theme-wp'), glow: __('Lighten overlay', 'bigspy-ai-theme-wp') } }, bind('hover'))),
					el(Select, Object.assign({ label: __('Load priority', 'bigspy-ai-theme-wp'), help: __('Use "Top of page" only for the first image visitors see.', 'bigspy-ai-theme-wp'), options: LOAD_PRIORITY }, bind('loadPriority')))
				),
				el(Panel, { title: __('Size', 'bigspy-ai-theme-wp') },
					sliderChoice(props, __('Height', 'bigspy-ai-theme-wp'), 'heightMode', [['px', __('Fixed (px)', 'bigspy-ai-theme-wp')], ['vh', __('% of screen', 'bigspy-ai-theme-wp')], ['image', __('Fit image', 'bigspy-ai-theme-wp')]]),
					a.heightMode === 'image' ? el('p', { className: 'description' }, a.imgRatio ? __('The banner follows the image proportions, so the whole image shows. Inside a slider with a common height, that height wins.', 'bigspy-ai-theme-wp') : __('Re-select the image once so its proportions are known.', 'bigspy-ai-theme-wp')) : null,
					a.heightMode === 'vh' ? el(Range, Object.assign({ label: __('Height – desktop (% of block)', 'bigspy-ai-theme-wp'), min: 10, max: 100, reset: 100 }, bind('heightVhD'))) : null,
					a.heightMode === 'vh' ? el(Range, Object.assign({ label: __('Height – tablet (% of block)', 'bigspy-ai-theme-wp'), min: 10, max: 100, reset: 80 }, bind('heightVhT'))) : null,
					a.heightMode === 'vh' ? el(Range, Object.assign({ label: __('Height – mobile (% of block)', 'bigspy-ai-theme-wp'), min: 10, max: 100, reset: 70 }, bind('heightVhM'))) : null,
					!a.heightMode || a.heightMode === 'px' ? el(Range, Object.assign({ label: __('Height – desktop (px)', 'bigspy-ai-theme-wp'), min: 100, max: 1200, reset: 500 }, bind('heightDesktop'))) : null,
					!a.heightMode || a.heightMode === 'px' ? el(Range, Object.assign({ label: __('Height – tablet (px)', 'bigspy-ai-theme-wp'), min: 100, max: 1200, reset: 420 }, bind('heightTablet'))) : null,
					!a.heightMode || a.heightMode === 'px' ? el(Range, Object.assign({ label: __('Height – mobile (px)', 'bigspy-ai-theme-wp'), min: 100, max: 1200, reset: 340 }, bind('heightMobile'))) : null,
					el(Range, Object.assign({ label: __('Corner radius (px)', 'bigspy-ai-theme-wp'), max: 60 }, bind('radius')))
				),
				el(Panel, { title: __('Content position', 'bigspy-ai-theme-wp') },
					el(Select, Object.assign({ label: __('Horizontal', 'bigspy-ai-theme-wp'), options: ALIGN3 }, bind('posX'))),
					el(Select, Object.assign({ label: __('Vertical', 'bigspy-ai-theme-wp'), options: { top: __('Top', 'bigspy-ai-theme-wp'), middle: __('Middle', 'bigspy-ai-theme-wp'), bottom: __('Bottom', 'bigspy-ai-theme-wp') } }, bind('posY'))),
					el(Range, Object.assign({ label: __('Content width (%)', 'bigspy-ai-theme-wp'), min: 20, max: 100, reset: 70 }, bind('contentWidth'))),
					el(Select, Object.assign({ label: __('Text align', 'bigspy-ai-theme-wp'), options: ALIGN3 }, bind('textAlign'))),
					el(Select, Object.assign({ label: __('Text color', 'bigspy-ai-theme-wp'), options: { light: __('Light', 'bigspy-ai-theme-wp'), dark: __('Dark', 'bigspy-ai-theme-wp') } }, bind('textScheme')))
				),
				el(Panel, { title: __('Overlay & link', 'bigspy-ai-theme-wp'), initialOpen: false },
					el(Range, Object.assign({ label: __('Overlay opacity (%)', 'bigspy-ai-theme-wp'), max: 100, reset: 35 }, bind('overlayOpacity'))),
					a.overlayColor && a.overlayEnd ? el(Range, Object.assign({ label: __('Gradient angle (°)', 'bigspy-ai-theme-wp'), min: 0, max: 360, reset: 180 }, bind('overlayAngle'))) : null,
					el(Text, Object.assign({ label: __('Link the whole banner (URL)', 'bigspy-ai-theme-wp'), type: 'url' }, bind('link'))),
					a.link ? el(Toggle, Object.assign({ label: __('Open in new tab', 'bigspy-ai-theme-wp') }, bind('linkNewTab', true))) : null
				),
				el(B.ColorPanel, { title: __('Overlay color', 'bigspy-ai-theme-wp'), settings: [
					{ label: __('Overlay', 'bigspy-ai-theme-wp'), value: a.overlayColor, onChange: function (v) { props.setAttributes({ overlayColor: v || '' }); } },
					{ label: __('Gradient end', 'bigspy-ai-theme-wp'), value: a.overlayEnd, onChange: function (v) { props.setAttributes({ overlayEnd: v || '' }); } }
				] }),
				codeBgPanels(a, props, bind)
			),
			el('div', blockProps,
				el('div', { className: 'bs-banner__bg' },
					a.imageUrl ? el('img', { className: 'bs-banner__img', src: a.imageUrl, alt: '', style: { objectPosition: a.focalX + '% ' + a.focalY + '%' } }) :
						// The upload box only fills an empty banner; once it has text it would sit under that text
						// (a colour-only banner is valid). The image can always be picked in the sidebar.
						a.codeBg || wp.data.select('core/block-editor').getBlockCount(props.clientId) > 0 ? null : el(be.MediaPlaceholder, { icon: 'format-image', labels: { title: __('Banner image', 'bigspy-ai-theme-wp') }, accept: 'image/*', allowedTypes: ['image'], onSelect: function (m) { setImage({ id: m.id, url: m.url }); } })
				),
				codeBgLayer(a, 'banner', props.clientId),
				overlay ? el('div', { className: 'bs-banner__overlay', style: { background: overlay, opacity: a.overlayOpacity / 100 } }) : null,
				el('div', { className: 'bs-banner__content' }, el('div', innerProps))
			)
		);
	}, saveInner);

	/* ================================================================ Slider */
	/* Button-row picker used by the slider, accordion and posts panels. */
	function sliderChoice(props, label, key, list) {
		var a = props.attributes;
		return el('div', { className: 'bst-choice' },
			el('span', { className: 'bst-choice__label' }, label),
			el('div', { className: 'bst-choice__row' }, list.map(function (o) {
				return el('button', { key: o[0], type: 'button', className: 'bst-choice__item' + ((a[key] || list[0][0]) === o[0] ? ' is-selected' : ''), onClick: function () { var x = {}; x[key] = o[0]; props.setAttributes(x); } }, o[1]);
			}))
		);
	}


	/* ================================================================ Slide navigator (Flatsome-style) */
	var SLIDE_ADD = [['bst/banner', __('Banner', 'bigspy-ai-theme-wp')], ['bst/image', __('Image', 'bigspy-ai-theme-wp')], ['bst/section', __('Section', 'bigspy-ai-theme-wp')], ['bst/row', __('Grid (row)', 'bigspy-ai-theme-wp')]];
	function useSlideNav(clientId) {
		var state = wp.element.useState(0);
		var single = wp.element.useState(true);
		var data = useSelect(function (select) {
			var store = select('core/block-editor');
			var ids = store.getBlockOrder(clientId);
			var selected = store.getSelectedBlockClientId();
			var owner = -1;
			if (selected) {
				var chain = [selected].concat(store.getBlockParents(selected, true));
				for (var i = 0; i < chain.length && owner < 0; i++) {
					owner = ids.indexOf(chain[i]);
				}
			}
			return {
				ids: ids,
				owner: owner,
				focused: selected === clientId || owner >= 0,
				names: ids.map(function (id) {
					var block = store.getBlock(id);
					var type = block && wp.blocks.getBlockType(block.name);
					var meta = block && block.attributes && block.attributes.metadata;
					return (meta && meta.name) || (type ? type.title : '?');
				})
			};
		}, [clientId]);
		var active = Math.min(state[0], Math.max(0, data.ids.length - 1));
		wp.element.useEffect(function () {
			if (data.owner >= 0 && data.owner !== state[0]) {
				state[1](data.owner);
			}
		}, [data.owner]);
		return {
			ids: data.ids,
			names: data.names,
			focused: data.focused,
			active: active,
			setActive: state[1],
			single: single[0] && data.ids.length > 1,
			setSingle: single[1],
			showAll: !single[0],
			style: single[0] && data.ids.length > 1 ? el('style', null, '#block-' + clientId + ' > .bst-slider-editor__track > .block-editor-block-list__block:not([data-block="' + data.ids[active] + '"]){display:none!important}') : null
		};
	}

	function slideNavBar(nav, clientId) {
		var ed = wp.data.dispatch('core/block-editor');
		var go = function (i, select) {
			nav.setActive(i);
			if (select && nav.ids[i]) {
				ed.selectBlock(nav.ids[i]);
			}
		};
		var add = function (name) {
			var block = wp.blocks.createBlock(name);
			ed.insertBlocks(block, nav.ids.length, clientId);
			nav.setActive(nav.ids.length);
		};
		var id = nav.ids[nav.active];
		var stop = function (e) { e.stopPropagation(); };
		return el('div', { className: 'bst-slidenav', contentEditable: false, onMouseDown: stop, onClick: stop },
			el('span', { className: 'bst-slidenav__title' }, __('Slider', 'bigspy-ai-theme-wp')),
			el('div', { className: 'bst-slidenav__chips', role: 'tablist' },
				nav.ids.map(function (sid, i) {
					return el('button', { key: sid, type: 'button', role: 'tab', 'aria-selected': i === nav.active, className: 'bst-slidenav__chip' + (i === nav.active ? ' is-active' : ''), onClick: function () { go(i, true); }, title: __('Show and edit this slide', 'bigspy-ai-theme-wp') },
						el('b', null, i + 1), ' ', nav.names[i]);
				})
			),
			el(c.Dropdown, {
				className: 'bst-slidenav__add',
				popoverProps: { placement: 'bottom-end' },
				renderToggle: function (t) {
					return el('button', { type: 'button', className: 'bst-slidenav__plus', onClick: t.onToggle, 'aria-expanded': t.isOpen, title: __('Add slide', 'bigspy-ai-theme-wp') }, '+');
				},
				renderContent: function (t) {
					return el('div', { className: 'bst-slidenav__menu' },
						SLIDE_ADD.map(function (opt) {
							return el(c.Button, { key: opt[0], onClick: function () { add(opt[0]); t.onClose(); } }, opt[1]);
						}),
						el(c.Button, { variant: 'link', onClick: function () {
							t.onClose();
							var store = wp.data.dispatch('core/editor') || wp.data.dispatch('core/edit-post');
							if (store && store.setIsInserterOpened) {
								store.setIsInserterOpened({ rootClientId: clientId, insertionIndex: nav.ids.length });
							}
						} }, __('Any block…', 'bigspy-ai-theme-wp'))
					);
				}
			}),
			id ? el('span', { className: 'bst-slidenav__tools' },
				el(c.Button, { icon: 'arrow-left-alt2', label: __('Move slide left', 'bigspy-ai-theme-wp'), size: 'small', disabled: nav.active === 0, onClick: function () { ed.moveBlocksUp([id], clientId); nav.setActive(nav.active - 1); } }),
				el(c.Button, { icon: 'arrow-right-alt2', label: __('Move slide right', 'bigspy-ai-theme-wp'), size: 'small', disabled: nav.active >= nav.ids.length - 1, onClick: function () { ed.moveBlocksDown([id], clientId); nav.setActive(nav.active + 1); } }),
				el(c.Button, { icon: 'admin-page', label: __('Duplicate slide', 'bigspy-ai-theme-wp'), size: 'small', onClick: function () { ed.duplicateBlocks([id]); nav.setActive(nav.active + 1); } }),
				el(c.Button, { icon: 'trash', label: __('Delete slide', 'bigspy-ai-theme-wp'), size: 'small', isDestructive: true, disabled: nav.ids.length < 2, onClick: function () { ed.removeBlock(id, false); nav.setActive(Math.max(0, nav.active - 1)); } }),
				el(c.Button, { icon: nav.showAll ? 'visibility' : 'grid-view', label: nav.showAll ? __('Show one slide', 'bigspy-ai-theme-wp') : __('Show all slides', 'bigspy-ai-theme-wp'), size: 'small', isPressed: nav.showAll, onClick: function () { nav.setSingle(nav.showAll); } })
			) : null
		);
	}

	register('slider', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var nav = useSlideNav(props.clientId);
		var blockProps = useBlockProps({ className: 'bs-slider-block bst-slider-editor' + (nav.single ? ' is-single' : '') + (a.slideHeightD ? ' bs-slider--same-h' : ''), style: { '--bs-slides-d': nav.single ? 1 : a.slidesDesktop, '--bs-slide-gap': a.gap + 'px', '--bs-sh-d': a.slideHeightD ? a.slideHeightD + 'px' : undefined, '--bs-sh-t': a.slideHeightD ? (a.slideHeightT || a.slideHeightD) + 'px' : undefined, '--bs-sh-m': a.slideHeightD ? (a.slideHeightM || a.slideHeightT || a.slideHeightD) + 'px' : undefined } });
		var innerProps = useInnerBlocksProps({ className: 'bst-slider-editor__track' }, {
			template: [['bst/banner', {}], ['bst/banner', {}]],
			orientation: 'horizontal'
		});
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Slides', 'bigspy-ai-theme-wp') },
					el('p', { className: 'description' }, __('Every block inside the slider is one slide. Banners work great.', 'bigspy-ai-theme-wp')),
					el(Range, Object.assign({ label: __('Slides per view – desktop', 'bigspy-ai-theme-wp'), min: 1, max: 6 }, bind('slidesDesktop'))),
					el(Range, Object.assign({ label: __('Slides per view – tablet', 'bigspy-ai-theme-wp'), min: 1, max: 4 }, bind('slidesTablet'))),
					el(Range, Object.assign({ label: __('Slides per view – mobile', 'bigspy-ai-theme-wp'), min: 1, max: 3 }, bind('slidesMobile'))),
					el(Range, Object.assign({ label: __('Gap (px)', 'bigspy-ai-theme-wp'), max: 80 }, bind('gap')))
				),
				el(Panel, { title: __('Effect & motion', 'bigspy-ai-theme-wp') },
					sliderChoice(props, __('Transition', 'bigspy-ai-theme-wp'), 'effect', [['slide', __('Slide', 'bigspy-ai-theme-wp')], ['fade', __('Fade', 'bigspy-ai-theme-wp')], ['zoom', __('Fade and zoom', 'bigspy-ai-theme-wp')], ['flip', __('Flip', 'bigspy-ai-theme-wp')], ['coverflow', __('Coverflow (slide)', 'bigspy-ai-theme-wp')]]),
					a.effect !== 'fade' ? el(Range, Object.assign({ label: __('Peek next slide (%)', 'bigspy-ai-theme-wp'), help: __('Shows part of the next slide so visitors know they can swipe.', 'bigspy-ai-theme-wp'), max: 40 }, bind('peek'))) : null,
					el(Range, Object.assign({ label: __('Autoplay every (seconds, 0 = off)', 'bigspy-ai-theme-wp'), max: 30 }, bind('autoplay'))),
					a.autoplay ? el(Toggle, Object.assign({ label: __('Pause when the mouse is over the slider', 'bigspy-ai-theme-wp') }, bind('pauseHover', true))) : null,
					a.autoplay ? el(Select, {
						label: __('Timer (time until next slide)', 'bigspy-ai-theme-wp'),
						value: a.timer || (a.progress ? 'bar' : 'off'),
						options: {
							off: __('Off', 'bigspy-ai-theme-wp'),
							bar: __('Progress bar – bottom', 'bigspy-ai-theme-wp'),
							'bar-top': __('Progress bar – top', 'bigspy-ai-theme-wp'),
							'bar-thick': __('Thick progress bar – bottom', 'bigspy-ai-theme-wp'),
							'line-left': __('Vertical line – left edge', 'bigspy-ai-theme-wp'),
							circle: __('Countdown ring – top right', 'bigspy-ai-theme-wp'),
							dot: __('Active dot fills up', 'bigspy-ai-theme-wp'),
							number: __('Slide number 01 / 05 with line', 'bigspy-ai-theme-wp')
						},
						onChange: function (v) { props.setAttributes({ timer: v, progress: false }); }
					}) : null,
					a.autoplay && a.timer === 'dot' && !a.dots ? el('p', { className: 'components-base-control__help' }, __('Turn on dots to see this timer.', 'bigspy-ai-theme-wp')) : null,
					el(Toggle, Object.assign({ label: __('Loop', 'bigspy-ai-theme-wp') }, bind('loop', true))),
					el(Range, Object.assign({ label: __('Same height for all slides – desktop (px, 0 = each slide its own)', 'bigspy-ai-theme-wp'), help: __('Every slide gets this height and its image stretches and crops to fill it, so the slider never jumps between tall and short slides.', 'bigspy-ai-theme-wp'), max: 1200, step: 10, reset: 0 }, bind('slideHeightD'))),
					a.slideHeightD ? el(Range, Object.assign({ label: __('Same height – tablet (px, 0 = as desktop)', 'bigspy-ai-theme-wp'), max: 1200, step: 10, reset: 0 }, bind('slideHeightT'))) : null,
					a.slideHeightD ? el(Range, Object.assign({ label: __('Same height – mobile (px, 0 = as tablet)', 'bigspy-ai-theme-wp'), max: 1200, step: 10, reset: 0 }, bind('slideHeightM'))) : null,
					!a.slideHeightD ? el(Range, Object.assign({ label: __('Minimum height (px, 0 = auto)', 'bigspy-ai-theme-wp'), max: 1200, step: 10 }, bind('minHeight'))) : null,
					el(Range, Object.assign({ label: __('Slide corner radius (px)', 'bigspy-ai-theme-wp'), max: 60 }, bind('slideRadius')))
				),
				el(Panel, { title: __('Arrows', 'bigspy-ai-theme-wp') },
					el(Toggle, Object.assign({ label: __('Show arrows', 'bigspy-ai-theme-wp') }, bind('arrows', true))),
					a.arrows ? el(Fragment, null,
						sliderChoice(props, __('Style', 'bigspy-ai-theme-wp'), 'arrowStyle', [['circle', __('Circle', 'bigspy-ai-theme-wp')], ['square', __('Square', 'bigspy-ai-theme-wp')], ['line', __('Line', 'bigspy-ai-theme-wp')], ['minimal', __('Minimal', 'bigspy-ai-theme-wp')]]),
						sliderChoice(props, __('Position', 'bigspy-ai-theme-wp'), 'arrowPosition', [['inside', __('Inside', 'bigspy-ai-theme-wp')], ['outside', __('Outside', 'bigspy-ai-theme-wp')], ['bottom', __('Below', 'bigspy-ai-theme-wp')]]),
						sliderChoice(props, __('Color', 'bigspy-ai-theme-wp'), 'arrowColor', [['light', __('Light', 'bigspy-ai-theme-wp')], ['dark', __('Dark', 'bigspy-ai-theme-wp')], ['brand', __('Brand', 'bigspy-ai-theme-wp')]]),
						sliderChoice(props, __('Size', 'bigspy-ai-theme-wp'), 'arrowSize', [['sm', 'S'], ['md', 'M'], ['lg', 'L']]),
						el(Toggle, Object.assign({ label: __('Always visible (not only on hover)', 'bigspy-ai-theme-wp') }, bind('arrowsAlways', true))),
						el(Toggle, Object.assign({ label: __('Arrows on mobile', 'bigspy-ai-theme-wp') }, bind('arrowsMobile', true)))
					) : null
				),
				el(Panel, { title: __('Dots', 'bigspy-ai-theme-wp') },
					el(Toggle, Object.assign({ label: __('Show dots', 'bigspy-ai-theme-wp') }, bind('dots', true))),
					a.dots ? sliderChoice(props, __('Style', 'bigspy-ai-theme-wp'), 'dotStyle', [['pill', __('Pill', 'bigspy-ai-theme-wp')], ['dot', __('Dot', 'bigspy-ai-theme-wp')], ['dash', __('Dash', 'bigspy-ai-theme-wp')], ['square', __('Square', 'bigspy-ai-theme-wp')]]) : null,
					a.dots ? el(Toggle, Object.assign({ label: __('Dots over the slides', 'bigspy-ai-theme-wp') }, bind('dotsInside', true))) : null
				)
			),
			el('div', blockProps, nav.focused ? slideNavBar(nav, props.clientId) : null, nav.style, el('div', innerProps))
		);
	}, saveInner);

	/* ================================================================ Icon box */
	register('icon-box', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var blockProps = useBlockProps({
			className: 'bs-icon-box bs-icon-box--' + a.position + ' bs-icon-box--align-' + a.align + ' bs-icon-box--icon-' + a.iconStyle + ' bs-icon-box--box-' + a.boxStyle,
			style: styleVars({ '--bs-ib-size': a.iconSize + 'px', '--bs-ib-color': a.iconColor, '--bs-ib-bg': a.iconBg })
		});
		var innerProps = useInnerBlocksProps({ className: 'bs-icon-box__inner' }, { templateLock: false, renderAppender: props.isSelected ? InnerBlocks.ButtonBlockAppender : false });
		var media = a.imageUrl ? el('img', { className: 'bs-icon-box__img', src: a.imageUrl, alt: '' }) : el(B.Icon, { name: a.icon, size: a.iconSize });

		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Icon', 'bigspy-ai-theme-wp') },
					el(B.IconPicker, bind('icon')),
					el(B.MediaPicker, {
						label: __('…or use an image instead', 'bigspy-ai-theme-wp'),
						id: a.imageId,
						url: a.imageUrl,
						onChange: function (m) {
							props.setAttributes({ imageId: m.id, imageUrl: m.url });
						}
					}),
					el(Select, Object.assign({ label: __('Icon style', 'bigspy-ai-theme-wp'), options: { plain: __('Plain', 'bigspy-ai-theme-wp'), circle: __('Filled circle', 'bigspy-ai-theme-wp'), square: __('Filled square', 'bigspy-ai-theme-wp'), outline: __('Outline circle', 'bigspy-ai-theme-wp') } }, bind('iconStyle'))),
					el(Range, Object.assign({ label: __('Icon size (px)', 'bigspy-ai-theme-wp'), min: 12, max: 160, reset: 32 }, bind('iconSize')))
				),
				el(Panel, { title: __('Layout', 'bigspy-ai-theme-wp') },
					el(Select, Object.assign({ label: __('Icon position', 'bigspy-ai-theme-wp'), options: { top: __('Top', 'bigspy-ai-theme-wp'), left: __('Left', 'bigspy-ai-theme-wp') } }, bind('position'))),
					el(Select, Object.assign({ label: __('Align', 'bigspy-ai-theme-wp'), options: { left: __('Left', 'bigspy-ai-theme-wp'), center: __('Center', 'bigspy-ai-theme-wp') } }, bind('align'))),
					el(Select, Object.assign({ label: __('Box style', 'bigspy-ai-theme-wp'), options: { none: __('None', 'bigspy-ai-theme-wp'), card: __('Card with shadow', 'bigspy-ai-theme-wp'), bordered: __('Bordered', 'bigspy-ai-theme-wp') } }, bind('boxStyle'))),
					el(Select, Object.assign({ label: __('Title tag', 'bigspy-ai-theme-wp'), options: { h2: 'H2', h3: 'H3', h4: 'H4', h5: 'H5', p: 'P' } }, bind('titleTag'))),
					el(Text, Object.assign({ label: __('Title link (URL)', 'bigspy-ai-theme-wp'), type: 'url' }, bind('link')))
				),
				el(B.ColorPanel, {
					title: __('Icon colors', 'bigspy-ai-theme-wp'),
					settings: [
						{ label: __('Icon', 'bigspy-ai-theme-wp'), value: a.iconColor, onChange: function (v) { props.setAttributes({ iconColor: v || '' }); } },
						{ label: __('Icon background', 'bigspy-ai-theme-wp'), value: a.iconBg, onChange: function (v) { props.setAttributes({ iconBg: v || '' }); } }
					]
				})
			),
			el('div', blockProps,
				media ? el('div', { className: 'bs-icon-box__icon' }, media) : null,
				el('div', { className: 'bs-icon-box__body' },
					el(RichText, { tagName: a.titleTag === 'p' ? 'p' : a.titleTag, className: 'bs-icon-box__title', value: a.title, placeholder: __('Title', 'bigspy-ai-theme-wp'), onChange: function (v) { props.setAttributes({ title: v }); } }),
					el(RichText, { tagName: 'div', className: 'bs-icon-box__text', value: a.text, placeholder: __('Description…', 'bigspy-ai-theme-wp'), onChange: function (v) { props.setAttributes({ text: v }); } }),
					el('div', innerProps)
				)
			)
		);
	}, saveInner);

	/* ================================================================ Section title */
	register('title', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var T = 'bigspy-ai-theme-wp';
		var px = function (v) { return v ? v + 'px' : ''; };
		var blockProps = useBlockProps({
			className: 'bs-title bs-title--' + a.style + ' bs-title--align-' + a.align,
			style: styleVars({ '--bs-title-size': px(a.size), '--bs-title-color': a.color, '--bs-title-line': a.lineColor,
				'--bs-title-size-t': px(a.sizeTablet), '--bs-title-size-m': px(a.sizeMobile), '--bs-title-sub-fs': px(a.subtitleSize), '--bs-title-sub-c': a.subtitleColor,
				'--bs-title-line-w': px(a.lineWidth), '--bs-title-line-l': px(a.lineLength) })
		});
		var bar = function (x, w, h) { return '<rect x="' + x + '" y="4" width="' + w + '" height="5" rx="1" fill="currentColor" opacity=".35"/>' + (h || ''); };
		var STYLES = [
			{ value: 'plain', label: __('Plain', T), svg: bar(10, 36) },
			{ value: 'bottom-line', label: __('Short line below', T), svg: bar(10, 36, '<rect x="10" y="14" width="10" height="2" fill="currentColor"/>') },
			{ value: 'center-line', label: __('Lines on both sides', T), svg: bar(18, 20, '<path d="M2 6.5H14M42 6.5H54" stroke="currentColor"/>') },
			{ value: 'left-bar', label: __('Bar on the left', T), svg: bar(14, 34, '<rect x="8" y="2" width="2.5" height="9" fill="currentColor"/>') },
			{ value: 'underline-full', label: __('Full-width underline', T), svg: bar(4, 30, '<path d="M2 15H54" stroke="currentColor" stroke-width="1.5"/>') },
			{ value: 'double', label: __('Double underline', T), svg: bar(10, 36, '<path d="M10 13H46M10 16H46" stroke="currentColor"/>') },
			{ value: 'label', label: __('Label background', T), svg: '<rect x="8" y="1" width="40" height="12" rx="3" fill="currentColor"/><rect x="14" y="5" width="28" height="4" rx="1" fill="#fff"/>' },
			{ value: 'dots', label: __('Dots', T), svg: bar(18, 20, [3, 8, 13, 43, 48, 53].map(function (x) { return '<circle cx="' + x + '" cy="6.5" r="1.6" fill="currentColor"/>'; }).join('')) },
			{ value: 'gradient', label: __('Gradient bar', T), svg: '<defs><linearGradient id="bstg"><stop offset="0" stop-color="currentColor"/><stop offset="1" stop-color="currentColor" stop-opacity=".1"/></linearGradient></defs>' + bar(10, 36, '<rect x="10" y="13" width="36" height="3" rx="1.5" fill="url(#bstg)"/>') }
		];
		var lineStyle = a.style !== 'plain';
		var pre = (a.number ? el('span', { className: 'bs-title__num' }, a.number) : null);
		var ico = a.icon ? el('span', { className: 'bs-title__icon' }, el(B.Icon, { name: a.icon, size: 24 })) : null;
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Title', T) },
					el(Select, Object.assign({ label: __('Tag', T), options: { h1: 'H1', h2: 'H2', h3: 'H3', h4: 'H4', h5: 'H5', h6: 'H6', p: 'P', div: 'DIV' } }, bind('tag'))),
					el(Text, Object.assign({ label: __('Number before the title (optional)', T), help: __('For example 01 for step-by-step sections.', T) }, bind('number'))),
					el(B.IconPicker, { label: __('Icon before the title (optional)', T), value: a.icon, onChange: function (v) { props.setAttributes({ icon: v || '' }); } }),
					el(Text, Object.assign({ label: __('Title', T) + ' URL', type: 'url' }, bind('titleUrl')))
				),
				el(Panel, { title: __('Links', T) },
					el(Text, Object.assign({ label: __('“View all” text', T) }, bind('linkText'))),
					el(Text, Object.assign({ label: __('“View all” link', T), type: 'url' }, bind('linkUrl'))),
					el(Toggle, Object.assign({ label: __('Open in new tab', T) }, bind('newTab', true))),
					el(Toggle, Object.assign({ label: 'rel="nofollow"' }, bind('nofollow', true)))
				)
			),
			el(B.StyleTab, null,
				el(Panel, { title: __('Title style', T) },
					el(B.StylePicker, { label: __('Style', T), value: a.style, options: STYLES, onChange: function (v) { props.setAttributes({ style: v }); } }),
					el(Select, Object.assign({ label: __('Align', T), options: ALIGN3 }, bind('align'))),
					el(B.Resp, { props: props, name: 'size', label: __('Font size (px, 0 = default)', T), min: 0, max: 120, reset: 0 }),
					lineStyle ? el(Range, Object.assign({ label: __('Line thickness (px, 0 = default)', T), min: 0, max: 20, reset: 0 }, bind('lineWidth'))) : null,
					['bottom-line', 'gradient', 'dots'].indexOf(a.style) > -1 ? el(Range, Object.assign({ label: __('Line length (px, 0 = default)', T), min: 0, max: 600, reset: 0 }, bind('lineLength'))) : null
				),
				el(B.ColorPanel, {
					settings: [
						{ label: __('Text', T), value: a.color, onChange: function (v) { props.setAttributes({ color: v || '' }); } },
						{ label: a.style === 'label' ? __('Label background', T) : __('Line / accent', T), value: a.lineColor, onChange: function (v) { props.setAttributes({ lineColor: v || '' }); } },
						{ label: __('Subtitle', T), value: a.subtitleColor, onChange: function (v) { props.setAttributes({ subtitleColor: v || '' }); } }
					]
				}),
				el(Panel, { title: __('Subtitle', T), initialOpen: false },
					el(Range, Object.assign({ label: __('Subtitle size (px, 0 = default)', T), min: 0, max: 60, reset: 0 }, bind('subtitleSize')))
				)
			),
			el('div', blockProps,
				el(RichText, { tagName: 'p', className: 'bs-title__subtitle', value: a.subtitle, placeholder: __('Subtitle (optional)', T), onChange: function (v) { props.setAttributes({ subtitle: v }); } }),
				el('div', { className: 'bs-title__row' },
					pre || ico ? el(a.tag, { className: 'bs-title__text has-pre' }, pre, ico, el(RichText, { tagName: 'span', value: a.text, placeholder: __('Section title', T), onChange: function (v) { props.setAttributes({ text: v }); } }))
						: el(RichText, { tagName: a.tag, className: 'bs-title__text', value: a.text, placeholder: __('Section title', T), onChange: function (v) { props.setAttributes({ text: v }); } }),
					a.linkText ? el('span', { className: 'bs-title__link' }, a.linkText) : null
				)
			)
		);
	});

	/* ================================================================ Tabs */
	/* Same classes and variables as blocks/tabs/render.php (G-133-a). */
	function tabsLook(a) {
		var px = function (v) { return typeof v === 'number' && v >= 0 ? v + 'px' : ''; };
		var pos = function (v) { return v > 0 ? v + 'px' : ''; };
		var cls = 'bs-tabs bs-tabs--' + a.style + ' bs-tabs--align-' + a.align + (a.stretch ? ' bs-tabs--stretch' : '') +
			(!a.transition && a.fade ? ' bs-tabs--fade' : '') + (a.navPosition ? ' bs-tabs--nav-' + a.navPosition : '') +
			(a.mobile ? ' bs-tabs--m-' + a.mobile : '') + (a.transition ? ' bs-tabs--tr-' + a.transition : '') +
			(a.iconPosition && a.iconPosition !== 'left' ? ' bs-tabs--ipos-' + a.iconPosition : '') + (a.iconOnlyMobile ? ' bs-tabs--icon-only-m' : '') +
			(a.sticky ? ' bs-tabs--sticky' : '') + (a.equalHeight ? ' bs-tabs--equal' : '');
		return { className: cls, style: styleVars({
			'--bs-tabs-size': a.navSize ? a.navSize + 'px' : '', '--bs-tabs-active': a.activeColor, '--bs-tabs-active-text': a.activeText,
			'--bs-tabs-fst': pos(a.navSizeTablet), '--bs-tabs-fsm': pos(a.navSizeMobile), '--bs-tabs-fw': a.navWeight, '--bs-tabs-tt': a.navTransform,
			'--bs-tabs-ls': a.navLetterSpacing ? a.navLetterSpacing + 'px' : '', '--bs-tabs-side': pos(a.sideWidth), '--bs-tabs-stop': a.sticky ? pos(a.stickyTop) : '',
			'--bs-tabs-ms': a.transitionMs > 0 ? a.transitionMs + 'ms' : '', '--bs-tabs-gap': px(a.navGap), '--bs-tabs-padx': px(a.navPadX), '--bs-tabs-pady': px(a.navPadY),
			'--bs-tabs-rad': px(a.navRadius), '--bs-tabs-navbg': a.navBg, '--bs-tabs-navbc': a.navBorderColor, '--bs-tabs-navbw': px(a.navBorderWidth),
			'--bs-tabs-tcol': a.tabColor, '--bs-tabs-hcol': a.tabColorHover, '--bs-tabs-tbg': a.tabBg, '--bs-tabs-hbg': a.tabBgHover, '--bs-tabs-abg': a.tabBgActive,
			'--bs-tabs-indc': a.indicatorColor, '--bs-tabs-indw': pos(a.indicatorSize), '--bs-tabs-isz': pos(a.iconSize),
			'--bs-tabs-pbg': a.panelBg, '--bs-tabs-pbc': a.panelBorderColor, '--bs-tabs-pbw': px(a.panelBorderWidth), '--bs-tabs-prad': px(a.panelRadius),
			'--bs-tabs-ppad': px(a.panelPadding), '--bs-tabs-mpad': px(a.panelPaddingMobile), '--bs-tabs-pminh': pos(a.panelMinHeight)
		}) };
	}

	register('tabs', function (props) {
		var a = props.attributes;
		var T = 'bigspy-ai-theme-wp';
		var bind = B.binder(props);
		var set = function (k) { return function (v) { var o = {}; o[k] = v; props.setAttributes(o); }; };
		var tabs = useSelect(function (select) {
			return select('core/block-editor').getBlocks(props.clientId);
		}, [props.clientId]);
		var look = tabsLook(a);
		var initialTab = tabs[Math.min(tabs.length, a.defaultTab || 1) - 1];
		var hasLink = a.linkText && (a.linkUrl || (initialTab && initialTab.attributes.link));
		var blockProps = useBlockProps({ className: look.className + ' bst-tabs-editor', style: look.style });
		var innerProps = useInnerBlocksProps({ className: 'bs-tabs__panels' }, {
			allowedBlocks: ['bst/tab'],
			template: [['bst/tab', { title: __('Tab 1', T) }], ['bst/tab', { title: __('Tab 2', T) }]]
		});
		var nav = function (inner) { return '<rect x="2" y="2" width="52" height="16" rx="2" fill="none" stroke="currentColor" stroke-opacity=".25"/>' + inner; };
		var STYLES = [
			{ value: 'underline', label: __('Underline', T), svg: nav('<rect x="6" y="12" width="14" height="2" fill="currentColor"/><path d="M4 14H52" stroke="currentColor" stroke-opacity=".3"/>') },
			{ value: 'underline-thick', label: __('Thick underline', T), svg: nav('<rect x="6" y="11" width="14" height="4" fill="currentColor"/>') },
			{ value: 'line-top', label: __('Line on top', T), svg: nav('<rect x="6" y="3" width="14" height="3" fill="currentColor"/><rect x="6" y="6" width="14" height="9" fill="currentColor" fill-opacity=".15"/>') },
			{ value: 'pills', label: __('Pills', T), svg: '<rect x="4" y="5" width="18" height="10" rx="5" fill="currentColor"/><rect x="26" y="7" width="12" height="6" rx="3" fill="currentColor" fill-opacity=".3"/>' },
			{ value: 'segmented', label: __('Segmented', T), svg: '<rect x="2" y="3" width="52" height="14" rx="5" fill="currentColor" fill-opacity=".15"/><rect x="4" y="5" width="17" height="10" rx="4" fill="currentColor"/>' },
			{ value: 'boxed', label: __('Boxed', T), svg: '<path d="M4 17V5h16v12M20 8h14v9" fill="none" stroke="currentColor"/>' },
			{ value: 'folder', label: __('Folder', T), svg: '<path d="M4 17V7q0-3 3-3h10q3 0 3 3v10M22 17V9q0-2 2-2h8q2 0 2 2v8M2 17H54" fill="none" stroke="currentColor"/>' },
			{ value: 'outline', label: __('Outline', T), svg: '<rect x="4" y="5" width="18" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="26" y="5" width="18" height="10" rx="2" fill="none" stroke="currentColor" stroke-opacity=".3"/>' },
			{ value: 'cards', label: __('Cards', T), svg: '<rect x="3" y="3" width="16" height="14" rx="3" fill="currentColor"/><rect x="22" y="3" width="16" height="14" rx="3" fill="none" stroke="currentColor" stroke-opacity=".4"/>' },
			{ value: 'icon-top', label: __('Icon on top', T), svg: '<circle cx="12" cy="7" r="3" fill="currentColor"/><rect x="6" y="12" width="12" height="2" fill="currentColor"/><circle cx="32" cy="7" r="3" fill="currentColor" fill-opacity=".3"/>' },
			{ value: 'vertical', label: __('Vertical', T), svg: '<rect x="4" y="3" width="14" height="4" fill="currentColor"/><rect x="4" y="9" width="14" height="3" fill="currentColor" fill-opacity=".3"/><rect x="22" y="3" width="30" height="14" fill="currentColor" fill-opacity=".12"/>' }
		];
		var opts = function (list) { var o = {}; list.forEach(function (x) { o[x[0]] = x[1]; }); return o; };
		var side = a.navPosition === 'left' || a.navPosition === 'right' || (!a.navPosition && a.style === 'vertical');
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Tabs', T) },
					el(Text, Object.assign({ label: __('Heading', T) }, bind('heading'))),
					a.heading && el(Select, Object.assign({ label: __('HTML tag', T), options: { h2: 'H2', h3: 'H3', h4: 'H4', h5: 'H5', h6: 'H6', p: 'P', div: 'DIV' } }, bind('headingTag'))),
					a.heading && el(Range, { label: __('Font size', T), min: 12, max: 80, allowReset: true, value: a.headingSize || undefined, onChange: function (v) { set('headingSize')(v || 0); } }),
					el(Text, Object.assign({ label: __('Link text', T) }, bind('linkText'))),
					el(Text, Object.assign({ label: __('Link URL', T) }, bind('linkUrl'))),
					el(Select, Object.assign({ label: __('Tab bar position', T), options: opts([['', __('Default (from style)', T)], ['top', __('Top', T)], ['bottom', __('Bottom', T)], ['left', __('Left', T)], ['right', __('Right', T)]]) }, bind('navPosition'))),
					el(Select, Object.assign({ label: __('Align', T), options: opts([['left', __('Left', T)], ['center', __('Center', T)], ['right', __('Right', T)], ['justify', __('Fill the row', T)]]) }, bind('align'))),
					sliderChoice(props, __('Open a tab on', T), 'event', [['click', __('Click', T)], ['hover', __('Hover', T)]]),
					el(Range, { label: __('Tab open at start', T), min: 1, max: Math.max(1, tabs.length), value: a.defaultTab || 1, onChange: set('defaultTab') }),
					el(Toggle, Object.assign({ label: __('Stretch tabs to full width', T) }, bind('stretch', true))),
					el('p', { className: 'description' }, __('Select a tab inside to rename it, give it an icon, image, badge or link anchor.', T))
				),
				el(Panel, { title: __('Mobile', T), initialOpen: false },
					el(Select, Object.assign({ label: __('On phones (under 550px)', T), options: opts([['', __('Wrap tabs (default)', T)], ['scroll', __('Scroll sideways', T)], ['stack', __('Stack tabs', T)], ['accordion', __('Turn into accordion', T)], ['dropdown', __('Drop-down list', T)]]) }, bind('mobile'))),
					a.mobile === 'accordion' && el(Range, Object.assign({ label: __('Corner radius (px)', T), min: 0, max: 32 }, bind('accordionRadius'))),
					a.mobile === 'accordion' && el(Range, Object.assign({ label: __('Gap (px)', T), min: 0, max: 32 }, bind('accordionGap'))),
					el(Toggle, Object.assign({ label: __('Only show icons on phones', T), help: __('Tabs without an icon keep their text.', T) }, bind('iconOnlyMobile', true)))
				),
				el(Panel, { title: __('Behaviour', T), initialOpen: false },
					el(Toggle, Object.assign({ label: __('Open a tab from the page link (#anchor)', T), help: __('Give the tab a link anchor in its own settings.', T) }, bind('deepLink', true))),
					el(Toggle, Object.assign({ label: __('Remember the last tab during the visit', T) }, bind('remember', true))),
					el(Range, Object.assign({ label: __('Switch tabs automatically (seconds, 0 = off)', T), min: 0, max: 60 }, bind('autoplay'))),
					a.autoplay > 0 ? el(Toggle, Object.assign({ label: __('Pause on hover', T) }, bind('pauseHover', true))) : null,
					el(Toggle, Object.assign({ label: __('Sticky tab bar while scrolling', T) }, bind('sticky', true))),
					a.sticky ? el(Range, Object.assign({ label: __('Distance from the top (px)', T), min: 0, max: 300 }, bind('stickyTop'))) : null,
					el(Toggle, Object.assign({ label: __('Same height for every panel', T) }, bind('equalHeight', true)))
				)
			),
			el(B.StyleTab, null,
				el(Panel, { title: __('Tab style', T) },
					el(B.StylePicker, { label: __('Style', T), value: a.style, options: STYLES, onChange: set('style') }),
					el(Select, Object.assign({ label: __('Panel animation', T), options: opts([['', __('Default (fade setting)', T)], ['slide', __('Slide', T)], ['zoom', __('Zoom', T)], ['none', __('None', T)]]) }, bind('transition'))),
					!a.transition ? el(Toggle, Object.assign({ label: __('Fade between tabs', T) }, bind('fade', true))) : null,
					a.transition !== 'none' ? el(Range, Object.assign({ label: __('Animation time (ms, 0 = default)', T), min: 0, max: 2000, step: 50 }, bind('transitionMs'))) : null,
					side ? el(Range, Object.assign({ label: __('Tab column width (px, 0 = default)', T), min: 0, max: 600 }, bind('sideWidth'))) : null
				),
				el(Panel, { title: __('Tab text', T), initialOpen: false },
					el(B.Resp, { props: props, name: 'navSize', label: __('Tab text size (px, 0 = default)', T), min: 0, max: 30 }),
					el(Select, Object.assign({ label: __('Weight', T), options: { '': __('Default', T), '400': '400', '500': '500', '600': '600', '700': '700', '800': '800' } }, bind('navWeight'))),
					el(Select, Object.assign({ label: __('Transform', T), options: { '': __('Default', T), none: __('None', T), uppercase: 'ABC', lowercase: 'abc', capitalize: 'Abc' } }, bind('navTransform'))),
					el(Range, Object.assign({ label: __('Letter spacing (px)', T), min: -5, max: 20, step: 0.5 }, bind('navLetterSpacing'))),
					el(Select, Object.assign({ label: __('Icon position', T), options: opts([['', __('Left', T)], ['right', __('Right', T)], ['top', __('Top', T)]]) }, bind('iconPosition'))),
					el(Range, Object.assign({ label: __('Icon / image size (px, 0 = default)', T), min: 0, max: 80 }, bind('iconSize')))
				),
				el(Panel, { title: __('Tab colors', T), initialOpen: false },
					el(B.ColorPanel, { title: __('Heading', T), settings: [
						{ label: __('Heading', T), value: a.headingColor, onChange: function (v) { set('headingColor')(v || ''); } }
					] }),
					el(B.ColorStates, { props: props, states: [''], title: __('Normal', T), fields: [{ key: 'tabColor', label: __('Text', T) }, { key: 'tabBg', label: __('Background', T) }] }),
					el(B.ColorPanel, { title: __('Hover', T), settings: [
						{ label: __('Text', T), value: a.tabColorHover, onChange: function (v) { props.setAttributes({ tabColorHover: v || '' }); } },
						{ label: __('Background', T), value: a.tabBgHover, onChange: function (v) { props.setAttributes({ tabBgHover: v || '' }); } }
					] }),
					el(B.ColorPanel, { title: __('Active tab colors', T), settings: [
						{ label: __('Active tab', T), value: a.activeColor, onChange: function (v) { props.setAttributes({ activeColor: v || '' }); } },
						{ label: __('Active tab text', T), value: a.activeText, onChange: function (v) { props.setAttributes({ activeText: v || '' }); } },
						{ label: __('Active background', T), value: a.tabBgActive, onChange: function (v) { props.setAttributes({ tabBgActive: v || '' }); } },
						{ label: __('Indicator line', T), value: a.indicatorColor, onChange: function (v) { props.setAttributes({ indicatorColor: v || '' }); } }
					] }),
					el(Range, Object.assign({ label: __('Indicator thickness (px, 0 = default)', T), min: 0, max: 12 }, bind('indicatorSize')))
				),
				el(Panel, { title: __('Tab bar', T), initialOpen: false },
					el(Range, Object.assign({ label: __('Space between tabs (px, -1 = default)', T), min: -1, max: 60 }, bind('navGap'))),
					el(Range, Object.assign({ label: __('Tab padding left/right (px, -1 = default)', T), min: -1, max: 60 }, bind('navPadX'))),
					el(Range, Object.assign({ label: __('Tab padding top/bottom (px, -1 = default)', T), min: -1, max: 40 }, bind('navPadY'))),
					el(Range, Object.assign({ label: __('Tab corner radius (px, -1 = default)', T), min: -1, max: 40 }, bind('navRadius'))),
					el(Range, Object.assign({ label: __('Bar border width (px, -1 = default)', T), min: -1, max: 10 }, bind('navBorderWidth'))),
					el(B.ColorPanel, { title: __('Bar colors', T), settings: [
						{ label: __('Bar background', T), value: a.navBg, onChange: function (v) { props.setAttributes({ navBg: v || '' }); } },
						{ label: __('Bar border', T), value: a.navBorderColor, onChange: function (v) { props.setAttributes({ navBorderColor: v || '' }); } }
					] })
				),
				el(Panel, { title: __('Content area', T), initialOpen: false },
					el(B.Resp, { props: props, name: 'panelPadding', label: __('Padding (px, -1 = default)', T), min: -1, max: 100 }),
					el(Range, Object.assign({ label: __('Corner radius (px, -1 = default)', T), min: -1, max: 60 }, bind('panelRadius'))),
					el(Range, Object.assign({ label: __('Border width (px, -1 = default)', T), min: -1, max: 10 }, bind('panelBorderWidth'))),
					el(Range, Object.assign({ label: __('Minimum height (px, 0 = auto)', T), min: 0, max: 1200, step: 10 }, bind('panelMinHeight'))),
					el(B.ColorPanel, { title: __('Content colors', T), settings: [
						{ label: __('Background', T), value: a.panelBg, onChange: function (v) { props.setAttributes({ panelBg: v || '' }); } },
						{ label: __('Border', T), value: a.panelBorderColor, onChange: function (v) { props.setAttributes({ panelBorderColor: v || '' }); } }
					] })
				)
			),
			el('div', blockProps,
				(a.heading || hasLink) && el('div', { className: 'bs-tabs__header' },
					a.heading && el(/^(h[2-6]|p|div)$/.test(a.headingTag) ? a.headingTag : 'h2', { className: 'bs-tabs__heading', style: { color: a.headingColor || undefined, fontSize: a.headingSize || undefined } }, a.heading),
					hasLink && el('span', { className: 'bs-tabs__more' }, a.linkText)
				),
				el('div', { className: 'bs-tabs__nav' },
					tabs.map(function (tab, i) {
						var t = tab.attributes;
						var media = t.imageUrl ? el('img', { className: 'bs-tabs__img', src: t.imageUrl, alt: '' }) : (t.icon ? el(B.Icon, { name: t.icon, size: 18 }) : null);
						return el('span', { key: tab.clientId, className: 'bs-tabs__tab' + (i === Math.min(tabs.length, a.defaultTab || 1) - 1 ? ' is-active' : ''), style: t.color ? { '--bs-tab-c': t.color } : undefined },
							media, el('span', null, t.title || __('Tab', T)),
							t.subtitle ? el('small', { className: 'bs-tabs__sub' }, t.subtitle) : null,
							t.badge ? el('span', { className: 'bs-tabs__badge', style: t.badgeColor ? { background: t.badgeColor } : undefined }, t.badge) : null);
					})
				),
				el('div', innerProps)
			)
		);
	}, saveInner);

	register('tab', function (props) {
		var a = props.attributes;
		var T = 'bigspy-ai-theme-wp';
		var set = function (k) { return function (v) { var o = {}; o[k] = v; props.setAttributes(o); }; };
		var blockProps = useBlockProps({ className: 'bs-tab bst-tab-editor' });
		var innerProps = useInnerBlocksProps({ className: 'bst-tab-editor__content' }, { template: [['core/paragraph', { placeholder: __('Tab content…', T) }]] });
		return el('div', blockProps,
			el(Inspector, null, el(Panel, { title: __('Tab', T) },
				el(Text, { label: __('Tab title', T), value: a.title, onChange: set('title') }),
				el(Text, { label: __('Link URL', T), value: a.link, onChange: set('link') }),
				el(Text, { label: __('Small text under the title (optional)', T), value: a.subtitle, onChange: set('subtitle') }),
				el(B.IconPicker, { label: __('Tab icon (optional)', T), value: a.icon, onChange: function (v) { props.setAttributes({ icon: v || '' }); } }),
				el(B.MediaPicker, { label: __('Image instead of the icon (optional)', T), id: a.imageId, url: a.imageUrl, onChange: function (m) { props.setAttributes({ imageId: m && m.id ? m.id : 0, imageUrl: m && m.url ? m.url : '' }); } }),
				el(Text, { label: __('Badge (e.g. New, -20%)', T), value: a.badge, onChange: set('badge') }),
				el(Text, { label: __('Link anchor (opens this tab from #anchor)', T), value: a.anchor, onChange: function (v) { props.setAttributes({ anchor: (v || '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-') }); } }),
				el(Toggle, { label: __('Disabled (shown but cannot be opened)', T), checked: !!a.disabled, onChange: set('disabled') })
			)),
			el(B.StyleTab, null, el(B.ColorPanel, { title: __('This tab', T), settings: [
				{ label: __('Tab color', T), value: a.color, onChange: function (v) { props.setAttributes({ color: v || '' }); } },
				{ label: __('Badge color', T), value: a.badgeColor, onChange: function (v) { props.setAttributes({ badgeColor: v || '' }); } }
			] })),
			el('div', { className: 'bst-tab-label' }, a.icon ? el(B.Icon, { name: a.icon, size: 14 }) : null, a.title || __('Tab', T), a.disabled ? ' (' + __('disabled', T) + ')' : ''),
			el('div', innerProps)
		);
	}, saveInner);

	/* ================================================================ Accordion */
	register('accordion', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var T = 'bigspy-ai-theme-wp';
		var box = function (inner) { return '<rect x="2" y="2" width="52" height="16" rx="2" fill="none" stroke="currentColor" stroke-opacity=".15"/>' + inner; };
		var STYLES = [
			{ value: 'bordered', label: __('Bordered', T), svg: box('<rect x="6" y="4" width="44" height="12" rx="2" fill="none" stroke="currentColor"/><path d="M6 10H50" stroke="currentColor"/>') },
			{ value: 'separated', label: __('Separated boxes', T), svg: box('<rect x="6" y="3" width="44" height="6" rx="2" fill="none" stroke="currentColor"/><rect x="6" y="11" width="44" height="6" rx="2" fill="none" stroke="currentColor"/>') },
			{ value: 'minimal', label: __('Minimal lines', T), svg: box('<path d="M6 9H50M6 16H50" stroke="currentColor"/>') },
			{ value: 'shadow', label: __('Shadow cards', T), svg: box('<rect x="7" y="4" width="42" height="5" rx="2" fill="currentColor" fill-opacity=".2"/><rect x="6" y="3" width="42" height="5" rx="2" fill="#fff" stroke="currentColor" stroke-opacity=".4"/><rect x="7" y="12" width="42" height="5" rx="2" fill="currentColor" fill-opacity=".2"/><rect x="6" y="11" width="42" height="5" rx="2" fill="#fff" stroke="currentColor" stroke-opacity=".4"/>') },
			{ value: 'solid', label: __('Solid background', T), svg: box('<rect x="6" y="3" width="44" height="6" rx="2" fill="currentColor" fill-opacity=".25"/><rect x="6" y="11" width="44" height="6" rx="2" fill="currentColor" fill-opacity=".25"/>') },
			{ value: 'underline', label: __('Underline', T), svg: box('<path d="M6 9H50" stroke="currentColor" stroke-width="2"/><path d="M6 16H50" stroke="currentColor" stroke-opacity=".3"/>') },
			{ value: 'leftbar', label: __('Bar on the left', T), svg: box('<rect x="6" y="3" width="3" height="6" fill="currentColor"/><rect x="6" y="11" width="3" height="6" fill="currentColor" fill-opacity=".3"/><path d="M12 6H40M12 14H40" stroke="currentColor" stroke-opacity=".4"/>') },
			{ value: 'bignum', label: __('Big numbers', T), svg: box('<text x="6" y="14" font-size="10" font-weight="800" fill="currentColor">01</text><path d="M22 10H50" stroke="currentColor" stroke-opacity=".4"/>') }
		];
		var blockProps = useBlockProps({
			className: 'bs-accordion bs-accordion--' + a.style + ' bs-accordion--icon-' + (a.iconStyle || 'chevron') + ' bs-accordion--icon-' + (a.iconPosition || 'right') + (a.numbered ? ' bs-accordion--numbered' : '') + (a.columns === 2 ? ' bs-accordion--cols-2' : ''),
			style: styleVars({ '--bs-acc-title-size': a.titleSize ? a.titleSize + 'px' : '', '--bs-acc-title': a.titleColor, '--bs-acc-title-bg': a.titleBg, '--bs-acc-active': a.activeColor, '--bs-acc-active-bg': a.activeBg, '--bs-acc-content-bg': a.contentBg, '--bs-acc-radius': a.radius >= 0 ? a.radius + 'px' : '', '--bs-acc-gap': a.gap >= 0 ? a.gap + 'px' : '',
				'--bs-acc-icon-c': a.iconColor, '--bs-acc-icon-size': a.iconSize ? a.iconSize + 'px' : '', '--bs-acc-title-fw': a.titleWeight ? String(a.titleWeight) : '', '--bs-acc-title-pad': a.titlePad >= 0 ? a.titlePad + 'px' : '', '--bs-acc-title-hover': a.titleHover, '--bs-acc-border-c': a.borderColor, '--bs-acc-border-w': a.borderWidth >= 0 ? a.borderWidth + 'px' : '', '--bs-acc-content-c': a.contentColor, '--bs-acc-content-fs': a.contentSize ? a.contentSize + 'px' : '' })
		});
		var innerProps = useInnerBlocksProps(blockProps, {
			allowedBlocks: ['bst/accordion-item'],
			template: [
				['bst/accordion-item', { title: __('Question 1?', T), open: true }],
				['bst/accordion-item', { title: __('Question 2?', T) }],
				['bst/accordion-item', { title: __('Question 3?', T) }]
			]
		});
		var color = function (label, key) { return { label: label, value: a[key], onChange: function (v) { var o = {}; o[key] = v || ''; props.setAttributes(o); } }; };
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Accordion', T) },
					el(Toggle, Object.assign({ label: __('Only one item open at a time', T) }, bind('single', true))),
					el(Select, Object.assign({ label: __('Open on page load', T), options: { '': __('As set on each item', T), first: __('First item', T), all: __('All items', T), none: __('None', T) } }, bind('openMode'))),
					el(Select, { label: __('Columns', T), help: __('Two columns become one under 850px.', T), options: { 1: '1', 2: '2' }, value: String(a.columns || 1), onChange: function (v) { props.setAttributes({ columns: parseInt(v, 10) || 1 }); } }),
					el(Toggle, Object.assign({ label: __('“Open all / Close all” button', T) }, bind('expandAll', true))),
					el(Toggle, Object.assign({ label: __('Search box to filter questions', T) }, bind('search', true))),
					el(Toggle, Object.assign({ label: __('Link to each item (#question opens it)', T) }, bind('deepLink', true))),
					el(Toggle, Object.assign({ label: __('Add FAQ schema (Google rich results)', T), help: __('Turn off if an SEO plugin already outputs FAQ schema for this page.', T) }, bind('faqSchema', true))),
					el(Toggle, Object.assign({ label: __('Smooth open / close animation', T) }, bind('smooth', true))),
					el(Toggle, Object.assign({ label: __('Number the items (01, 02…)', T) }, bind('numbered', true))),
					el(Select, Object.assign({ label: __('Question tag for all items (SEO)', T), help: __('Each item can override it in its own settings.', T), options: { div: __('Normal text (div)', T), p: __('Paragraph (p)', T), h2: 'H2', h3: 'H3', h4: 'H4', h5: 'H5', h6: 'H6' } }, bind('titleTag')))
				)
			),
			el(B.StyleTab, null,
				el(Panel, { title: __('Accordion style', T) },
					el(B.StylePicker, { label: __('Style', T), value: a.style, options: STYLES, onChange: function (v) { props.setAttributes({ style: v }); } }),
					el(Range, Object.assign({ label: __('Corner radius (px, -1 = style default)', T), min: -1, max: 40 }, bind('radius'))),
					el(Range, Object.assign({ label: __('Space between items (px, -1 = default)', T), min: -1, max: 40 }, bind('gap'))),
					el(Range, Object.assign({ label: __('Border width (px, -1 = default)', T), min: -1, max: 8 }, bind('borderWidth')))
				),
				el(Panel, { title: __('Icon', T), initialOpen: false },
					sliderChoice(props, __('Icon', T), 'iconStyle', [['chevron', '⌄ ' + __('Chevron', T)], ['plus', '+ ' + __('Plus', T)], ['circle', '⊕ ' + __('Circle', T)], ['arrow', '→ ' + __('Arrow', T)], ['none', __('None', T)]]),
					sliderChoice(props, __('Position', T), 'iconPosition', [['right', __('Right', T)], ['left', __('Left', T)]]),
					el(Range, Object.assign({ label: __('Icon size (px, 0 = default)', T), max: 48 }, bind('iconSize')))
				),
				el(Panel, { title: __('Question', T), initialOpen: false },
					el(Range, Object.assign({ label: __('Title size (px, 0 = default)', T), max: 40 }, bind('titleSize'))),
					el(Select, { label: __('Weight', T), options: { 0: __('Default', T), 400: '400', 500: '500', 600: '600', 700: '700', 800: '800' }, value: String(a.titleWeight || 0), onChange: function (v) { props.setAttributes({ titleWeight: parseInt(v, 10) || 0 }); } }),
					el(Range, Object.assign({ label: __('Top and bottom padding (px, -1 = default)', T), min: -1, max: 48 }, bind('titlePad')))
				),
				el(Panel, { title: __('Answer', T), initialOpen: false },
					el(Range, Object.assign({ label: __('Text size (px, 0 = default)', T), max: 28 }, bind('contentSize')))
				),
				el(B.ColorPanel, { title: __('Colors', T), settings: [
					color(__('Title', T), 'titleColor'), color(__('Title on hover', T), 'titleHover'), color(__('Title background', T), 'titleBg'),
					color(__('Open item – title', T), 'activeColor'), color(__('Open item – background', T), 'activeBg'),
					color(__('Icon', T), 'iconColor'), color(__('Border', T), 'borderColor'),
					color(__('Answer text', T), 'contentColor'), color(__('Answer background', T), 'contentBg')
				] })
			),
			el('div', innerProps)
		);
	}, saveInner);

	register('accordion-item', function (props) {
		var a = props.attributes;
		var blockProps = useBlockProps({ className: 'bs-accordion__item bst-accordion-editor' + (a.open ? ' is-open' : '') });
		var innerProps = useInnerBlocksProps({ className: 'bs-accordion__content' }, { template: [['core/paragraph', { placeholder: __('Answer…', 'bigspy-ai-theme-wp') }]] });
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Item', 'bigspy-ai-theme-wp') },
					el(Toggle, { label: __('Open by default', 'bigspy-ai-theme-wp'), checked: a.open, onChange: function (v) { props.setAttributes({ open: v }); } }),
					el(c.TextControl, { label: __('Subtitle under the question', 'bigspy-ai-theme-wp'), value: a.subtitle || '', onChange: function (v) { props.setAttributes({ subtitle: v }); }, __nextHasNoMarginBottom: true }),
					el(c.TextControl, { label: __('Label next to the question (e.g. New)', 'bigspy-ai-theme-wp'), value: a.badge || '', onChange: function (v) { props.setAttributes({ badge: v }); }, __nextHasNoMarginBottom: true }),
					el(c.SelectControl, { label: __('Question tag (SEO)', 'bigspy-ai-theme-wp'), help: __('Same as accordion = the tag set on the Accordion block.', 'bigspy-ai-theme-wp'), value: a.titleTag || '', options: [{ value: '', label: __('Same as accordion', 'bigspy-ai-theme-wp') + (props.context && props.context['bst/accordionTitleTag'] ? ' (' + props.context['bst/accordionTitleTag'].toUpperCase() + ')' : '') }, { value: 'div', label: __('Normal text (div)', 'bigspy-ai-theme-wp') }, { value: 'p', label: __('Paragraph (p)', 'bigspy-ai-theme-wp') }, { value: 'h2', label: 'H2' }, { value: 'h3', label: 'H3' }, { value: 'h4', label: 'H4' }, { value: 'h5', label: 'H5' }, { value: 'h6', label: 'H6' }], onChange: function (v) { props.setAttributes({ titleTag: v }); }, __nextHasNoMarginBottom: true })
				)
			),
			el('div', blockProps,
				el('div', { className: 'bs-accordion__title' },
					el(RichText, { tagName: 'span', className: 'bs-accordion__text', value: a.title, placeholder: __('Question / title', 'bigspy-ai-theme-wp'), onChange: function (v) { props.setAttributes({ title: v }); } }),
					a.badge ? el('span', { className: 'bs-accordion__badge' }, a.badge) : null,
					a.subtitle ? el('span', { className: 'bs-accordion__sub' }, a.subtitle) : null,
					el('span', { className: 'bst-acc-tag', title: __('Question tag', 'bigspy-ai-theme-wp') }, (a.titleTag || (props.context && props.context['bst/accordionTitleTag']) || 'div').toUpperCase()),
					el('span', { className: 'bs-accordion__icon', 'aria-hidden': true, onClick: function () { props.setAttributes({ open: !a.open }); } }, el(B.Icon, { name: 'chevron-down', size: 18 }))
				),
				el('div', innerProps)
			)
		);
	}, saveInner);

	/* ================================================================ Dynamic: posts & products */
	function useTerms(taxonomy) {
		return useSelect(function (select) {
			return select('core').getEntityRecords('taxonomy', taxonomy, { per_page: 100, hide_empty: false, _fields: 'id,name' }) || [];
		}, [taxonomy]);
	}

	function termOptions(terms) {
		return [{ value: 0, label: __('All', 'bigspy-ai-theme-wp') }].concat(terms.map(function (t) {
			return { value: t.id, label: t.name };
		}));
	}

	/*
	 * Server-rendered preview. Attributes are sent as they are: several BIGSPY blocks have their
	 * own "style" attribute (a string), which skipBlockSupportAttributes would mangle into
	 * an object and the REST API would reject ("Lỗi tải khối: [object Object]").
	 */
	function previewError(props) {
		var err = props && props.response;
		var msg = err && (err.message || (err.data && err.data.message)) ? (err.message || err.data.message) : __('The preview could not be loaded. Save the page and reload the editor.', 'bigspy-ai-theme-wp');
		return el(c.Placeholder, { icon: 'warning', label: __('Preview unavailable', 'bigspy-ai-theme-wp'), instructions: String(msg) });
	}
	function previewLoading() {
		return el('div', { className: 'bst-ssr-loading' }, el(c.Spinner, null), el('span', null, __('Loading preview…', 'bigspy-ai-theme-wp')));
	}
	function dynamicPreview(name, props) {
		return el('div', useBlockProps({ className: 'bst-ssr-preview' }), el(SSR, {
			block: 'bst/' + name,
			attributes: props.attributes,
			httpMethod: 'POST',
			ErrorResponsePlaceholder: previewError,
			LoadingResponsePlaceholder: previewLoading
		}));
	}

	register('posts', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var cats = useTerms('category');
		var tags = useTerms('post_tag');
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Query', 'bigspy-ai-theme-wp') },
					el(Range, Object.assign({ label: __('Number of posts', 'bigspy-ai-theme-wp'), min: 1, max: 24 }, bind('count'))),
					el(c.SelectControl, { label: __('Category', 'bigspy-ai-theme-wp'), value: a.category, options: termOptions(cats), onChange: function (v) { props.setAttributes({ category: parseInt(v, 10) || 0 }); }, __nextHasNoMarginBottom: true }),
					el(Select, Object.assign({ label: __('Order by', 'bigspy-ai-theme-wp'), options: { date: __('Newest', 'bigspy-ai-theme-wp'), modified: __('Recently updated', 'bigspy-ai-theme-wp'), comment_count: __('Most commented', 'bigspy-ai-theme-wp'), rand: __('Random', 'bigspy-ai-theme-wp'), title: __('Title A–Z', 'bigspy-ai-theme-wp') } }, bind('orderBy'))),
					el(Range, Object.assign({ label: __('Skip first N posts', 'bigspy-ai-theme-wp'), max: 20 }, bind('offset'))),
					el(c.SelectControl, { label: __('Tag', 'bigspy-ai-theme-wp'), value: a.tag, options: termOptions(tags), onChange: function (v) { props.setAttributes({ tag: parseInt(v, 10) || 0 }); }, __nextHasNoMarginBottom: true }),
					el(Text, Object.assign({ label: __('Specific post IDs (comma separated)', 'bigspy-ai-theme-wp') }, bind('ids'))),
					el(Toggle, Object.assign({ label: __('Hide the post being viewed', 'bigspy-ai-theme-wp') }, bind('excludeCurrent', true)))
				),
				el(Panel, { title: __('Layout', 'bigspy-ai-theme-wp') },
					sliderChoice(props, __('Layout', 'bigspy-ai-theme-wp'), 'layout', [['grid', __('Grid', 'bigspy-ai-theme-wp')], ['magazine', __('Magazine', 'bigspy-ai-theme-wp')], ['list', __('List', 'bigspy-ai-theme-wp')], ['slider', __('Slider', 'bigspy-ai-theme-wp')]]),
					a.layout !== 'list' ? el(Range, Object.assign({ label: __('Columns – desktop', 'bigspy-ai-theme-wp'), min: 1, max: 6 }, bind('columns'))) : null,
					a.layout !== 'list' ? el(Range, Object.assign({ label: __('Columns – tablet', 'bigspy-ai-theme-wp'), min: 1, max: 4 }, bind('columnsTablet'))) : null,
					a.layout !== 'list' ? el(Range, Object.assign({ label: __('Columns – mobile', 'bigspy-ai-theme-wp'), min: 1, max: 2 }, bind('columnsMobile'))) : null,
					a.layout === 'slider' ? el(Fragment, null,
						el(Range, Object.assign({ label: __('Autoplay (seconds, 0 = off)', 'bigspy-ai-theme-wp'), max: 30 }, bind('autoplay'))),
						el(Range, Object.assign({ label: __('Peek next card (%)', 'bigspy-ai-theme-wp'), max: 40 }, bind('peek'))),
						el(Toggle, Object.assign({ label: __('Arrows', 'bigspy-ai-theme-wp') }, bind('arrows', true))),
						el(Toggle, Object.assign({ label: __('Dots', 'bigspy-ai-theme-wp') }, bind('dots', true)))
					) : null,
					el(Range, Object.assign({ label: __('Gap between cards (px, -1 = default)', 'bigspy-ai-theme-wp'), min: -1, max: 60 }, bind('gap')))
				),
				el(Panel, { title: __('Card style', 'bigspy-ai-theme-wp') },
					el('div', { className: 'bst-post-styles' },
						[['', __('Theme', 'bigspy-ai-theme-wp')], ['shadow', __('Shadow', 'bigspy-ai-theme-wp')], ['bordered', __('Bordered', 'bigspy-ai-theme-wp')], ['plain', __('Plain', 'bigspy-ai-theme-wp')], ['minimal', __('Minimal', 'bigspy-ai-theme-wp')], ['soft', __('Soft color', 'bigspy-ai-theme-wp')], ['gradient', __('Gradient', 'bigspy-ai-theme-wp')], ['overlay', __('Text on image', 'bigspy-ai-theme-wp')]].map(function (s) {
							return el('button', { key: s[0] || 'theme', type: 'button', className: 'bst-post-styles__item bst-post-styles__item--' + (s[0] || 'theme') + (a.cardStyle === s[0] ? ' is-selected' : ''), onClick: function () { props.setAttributes({ cardStyle: s[0] }); } }, el('span', { className: 'bst-post-styles__img' }), el('span', { className: 'bst-post-styles__line' }), el('span', { className: 'bst-post-styles__line is-short' }), el('em', null, s[1]));
						})
					),
					el(Select, Object.assign({ label: __('Image ratio', 'bigspy-ai-theme-wp'), options: { '191-100': '1.91:1', '21-9': '21:9', '9-16': '9:16', '3-4': '3:4', '16-9': '16:9', '4-3': '4:3', '3-2': '3:2', '1-1': '1:1', auto: __('Original', 'bigspy-ai-theme-wp') } }, bind('imageRatio'))),
					el(Select, Object.assign({ label: __('Image display', 'bigspy-ai-theme-wp'), options: { '': __('Use site setting', 'bigspy-ai-theme-wp'), 'contain': __('Show whole image', 'bigspy-ai-theme-wp'), 'cover': __('Fill frame', 'bigspy-ai-theme-wp'), 'scale-down': __('Only shrink', 'bigspy-ai-theme-wp'), 'legacy': __('Legacy crop (720 × 480)', 'bigspy-ai-theme-wp') } }, bind('imageFit'))),
					el(Select, Object.assign({ label: __('Image position', 'bigspy-ai-theme-wp'), options: { '': __('Use site setting', 'bigspy-ai-theme-wp'), 'left top': __('Top left', 'bigspy-ai-theme-wp'), 'center top': __('Top center', 'bigspy-ai-theme-wp'), 'right top': __('Top right', 'bigspy-ai-theme-wp'), 'left center': __('Center left', 'bigspy-ai-theme-wp'), 'center': __('Center', 'bigspy-ai-theme-wp'), 'right center': __('Center right', 'bigspy-ai-theme-wp'), 'left bottom': __('Bottom left', 'bigspy-ai-theme-wp'), 'center bottom': __('Bottom center', 'bigspy-ai-theme-wp'), 'right bottom': __('Bottom right', 'bigspy-ai-theme-wp') } }, bind('imagePosition'))),
					el(Select, Object.assign({ label: __('Tablet image display', 'bigspy-ai-theme-wp'), options: { '': __('Use site setting', 'bigspy-ai-theme-wp'), 'default': __('Follow larger screen', 'bigspy-ai-theme-wp'), 'contain': __('Show whole image', 'bigspy-ai-theme-wp'), 'cover': __('Fill frame', 'bigspy-ai-theme-wp'), 'scale-down': __('Only shrink', 'bigspy-ai-theme-wp') } }, bind('imageFitTablet'))),
					el(Select, Object.assign({ label: __('Mobile image display', 'bigspy-ai-theme-wp'), options: { '': __('Use site setting', 'bigspy-ai-theme-wp'), 'default': __('Follow larger screen', 'bigspy-ai-theme-wp'), 'contain': __('Show whole image', 'bigspy-ai-theme-wp'), 'cover': __('Fill frame', 'bigspy-ai-theme-wp'), 'scale-down': __('Only shrink', 'bigspy-ai-theme-wp') } }, bind('imageFitMobile'))),
					sliderChoice(props, __('Image hover', 'bigspy-ai-theme-wp'), 'imageHover', [['zoom', __('Zoom', 'bigspy-ai-theme-wp')], ['lift', __('Lift card', 'bigspy-ai-theme-wp')], ['grayscale', __('Gray → color', 'bigspy-ai-theme-wp')], ['none', __('None', 'bigspy-ai-theme-wp')]]),
					el(Select, {
						label: __('Text align', 'bigspy-ai-theme-wp'),
						options: { left: __('Left', 'bigspy-ai-theme-wp'), center: __('Center', 'bigspy-ai-theme-wp'), right: __('Right', 'bigspy-ai-theme-wp') },
						value: a.cardTextAlign || (['center', 'right'].includes(a.align) ? a.align : 'left'),
						onChange: function (value) {
							var change = { cardTextAlign: value };
							if (['left', 'center', 'right'].includes(a.align)) change.align = undefined;
							props.setAttributes(change);
						}
					}),
					el(Toggle, Object.assign({ label: __('Date badge on the image', 'bigspy-ai-theme-wp') }, bind('dateBadge', true))),
					el(Toggle, Object.assign({ label: __('Category badge on the image', 'bigspy-ai-theme-wp') }, bind('catBadge', true)))
				),
				el(Panel, { title: __('Content', 'bigspy-ai-theme-wp'), initialOpen: false },
					el(Range, Object.assign({ label: __('Title size (px, 0 = default)', 'bigspy-ai-theme-wp'), max: 48 }, bind('titleSize'))),
					el(Range, Object.assign({ label: __('Title lines (0 = no limit)', 'bigspy-ai-theme-wp'), max: 4 }, bind('titleLines'))),
					el(Toggle, Object.assign({ label: __('Show meta line', 'bigspy-ai-theme-wp') }, bind('showMeta', true))),
					a.showMeta ? el(Fragment, null,
						el(Toggle, Object.assign({ label: __('– Category', 'bigspy-ai-theme-wp') }, bind('showCategory', true))),
						el(Toggle, Object.assign({ label: __('– Date', 'bigspy-ai-theme-wp') }, bind('showDate', true))),
						el(Toggle, Object.assign({ label: __('– Author', 'bigspy-ai-theme-wp') }, bind('showAuthor', true))),
						el(Toggle, Object.assign({ label: __('– Reading time', 'bigspy-ai-theme-wp') }, bind('showReadTime', true)))
					) : null,
					el(Toggle, Object.assign({ label: __('Show excerpt', 'bigspy-ai-theme-wp') }, bind('showExcerpt', true))),
					a.showExcerpt ? el(Range, Object.assign({ label: __('Excerpt length (words, 0 = default)', 'bigspy-ai-theme-wp'), max: 80 }, bind('excerptLength'))) : null,
					el(Text, Object.assign({ label: __('“Read more” text', 'bigspy-ai-theme-wp') }, bind('readMore'))),
					sliderChoice(props, __('“Read more” style', 'bigspy-ai-theme-wp'), 'moreStyle', [['link', __('Link', 'bigspy-ai-theme-wp')], ['button', __('Button', 'bigspy-ai-theme-wp')], ['none', __('Hidden', 'bigspy-ai-theme-wp')]])
				),
				el(B.ColorPanel, { title: __('Colors', 'bigspy-ai-theme-wp'), settings: [
					{ label: __('Accent (badges, links, buttons)', 'bigspy-ai-theme-wp'), value: a.accent, onChange: function (v) { props.setAttributes({ accent: v || '' }); } },
					{ label: __('Card background', 'bigspy-ai-theme-wp'), value: a.cardBg, onChange: function (v) { props.setAttributes({ cardBg: v || '' }); } }
				] })
			),
			dynamicPreview('posts', props)
		);
	});

	/* ================================================================ Code / HTML */
	register('code', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var setCode = function (v) {
			props.setAttributes({ code: v });
		};
		var snippet = a.mode === 'snippet';
		var blockProps = useBlockProps({ className: 'bst-code-block bst-code-block--' + a.mode + (snippet ? ' bs-code bs-code--' + (a.theme || 'dark') : '') });
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Code / HTML', 'bigspy-ai-theme-wp') },
					el(Select, Object.assign({ label: __('Mode', 'bigspy-ai-theme-wp'), options: { html: __('Render HTML on the page', 'bigspy-ai-theme-wp'), snippet: __('Show as code snippet', 'bigspy-ai-theme-wp') } }, bind('mode'))),
					el(c.TextareaControl, {
						className: 'bst-side-code',
						label: snippet ? __('Code to display', 'bigspy-ai-theme-wp') : __('HTML', 'bigspy-ai-theme-wp'),
						value: a.code,
						rows: 14,
						spellCheck: false,
						onChange: setCode,
						help: snippet ? __('Displayed as text with a copy button – nothing is executed.', 'bigspy-ai-theme-wp') : __('HTML, inline CSS and shortcodes. Scripts only work for administrators / editors. You can also type directly on the page.', 'bigspy-ai-theme-wp'),
						__nextHasNoMarginBottom: true
					}),
					snippet ? el(Text, Object.assign({ label: __('Language label', 'bigspy-ai-theme-wp'), placeholder: 'HTML, CSS, JS, PHP…' }, bind('language'))) : null,
					snippet ? el(Select, Object.assign({ label: __('Color theme', 'bigspy-ai-theme-wp'), options: { dark: __('Dark', 'bigspy-ai-theme-wp'), light: __('Light', 'bigspy-ai-theme-wp') } }, bind('theme'))) : null,
					snippet ? el(Toggle, Object.assign({ label: __('Copy button', 'bigspy-ai-theme-wp') }, bind('showCopy', true))) : null,
					snippet ? el(Toggle, Object.assign({ label: __('Wrap long lines', 'bigspy-ai-theme-wp') }, bind('wrap', true))) : null,
					snippet ? el(Range, Object.assign({ label: __('Max height (px, 0 = auto)', 'bigspy-ai-theme-wp'), max: 1200, step: 20 }, bind('maxHeight'))) : null
				),
				!snippet ? el(Panel, { title: __('Custom CSS', 'bigspy-ai-theme-wp'), initialOpen: false },
					el(c.TextareaControl, {
						className: 'bst-side-code',
						value: a.css,
						rows: 8,
						spellCheck: false,
						placeholder: 'selector h2 {\n  color: #0a4d8c;\n}',
						onChange: function (v) { props.setAttributes({ css: v }); },
						help: __('Use “selector” to target this block only.', 'bigspy-ai-theme-wp'),
						__nextHasNoMarginBottom: true
					})
				) : null
			),
			snippet
				? el('div', blockProps, el('div', { className: 'bs-code__bar' }, el('span', { className: 'bs-code__lang' }, a.language || __('Code', 'bigspy-ai-theme-wp')), a.showCopy ? el('span', { className: 'bs-code__copy' }, __('Copy', 'bigspy-ai-theme-wp')) : null), el('pre', { className: 'bs-code__pre', style: { whiteSpace: a.wrap ? 'pre-wrap' : 'pre' } }, el('code', null, a.code)))
				: el('div', blockProps,
					a.code ? el(VisualHtml, { value: a.code, onChange: setCode, className: 'bst-inline-edit', label: __('Editable HTML preview', 'bigspy-ai-theme-wp') })
						: el(c.Placeholder, { icon: 'editor-code', label: __('Code / HTML', 'bigspy-ai-theme-wp'), instructions: __('Paste HTML in the sidebar (Code / HTML panel).', 'bigspy-ai-theme-wp') }),
					a.css ? el('style', null, String(a.css).replace(/selector/g, '#block-' + props.clientId)) : null
				)
		);
	});

	/* ================================================================ Heading */
	function headingEffects(props) {
		var a = props.attributes;
		var bind = B.binder(props);
		return el(Fragment, null,
			el(Panel, { title: __('Text effects', 'bigspy-ai-theme-wp'), initialOpen: !!(a.gradient || a.highlight) },
				el(Toggle, Object.assign({ label: __('Gradient text', 'bigspy-ai-theme-wp') }, bind('gradient', true))),
				a.gradient ? el(Range, Object.assign({ label: __('Gradient angle (°)', 'bigspy-ai-theme-wp'), min: 0, max: 360 }, bind('gradientAngle'))) : null,
				sliderChoice(props, __('Animated highlight', 'bigspy-ai-theme-wp'), 'highlight', [['', __('None', 'bigspy-ai-theme-wp')], ['underline', __('Underline', 'bigspy-ai-theme-wp')], ['marker', __('Marker', 'bigspy-ai-theme-wp')], ['brush', __('Brush', 'bigspy-ai-theme-wp')], ['strike', __('Strike', 'bigspy-ai-theme-wp')], ['circle', __('Circle', 'bigspy-ai-theme-wp')], ['box', __('Box', 'bigspy-ai-theme-wp')]]),
				sliderChoice(props, __('Text motion', 'bigspy-ai-theme-wp'), 'textMotion', [['', __('None', 'bigspy-ai-theme-wp')], ['reveal', __('Light up word by word while scrolling', 'bigspy-ai-theme-wp')], ['words', __('Words appear one by one', 'bigspy-ai-theme-wp')], ['scramble', __('Scramble then reveal', 'bigspy-ai-theme-wp')]]),
				el('p', { className: 'description' }, __('The highlight draws itself when the heading scrolls into view.', 'bigspy-ai-theme-wp'))
			),
			(a.gradient || a.highlight) ? el(B.ColorPanel, { title: __('Effect colors', 'bigspy-ai-theme-wp'), settings: [
				{ label: __('Gradient start', 'bigspy-ai-theme-wp'), value: a.gradientFrom, onChange: function (v) { props.setAttributes({ gradientFrom: v || '' }); } },
				{ label: __('Gradient end', 'bigspy-ai-theme-wp'), value: a.gradientTo, onChange: function (v) { props.setAttributes({ gradientTo: v || '' }); } },
				{ label: __('Highlight', 'bigspy-ai-theme-wp'), value: a.highlightColor, onChange: function (v) { props.setAttributes({ highlightColor: v || '' }); } }
			] }) : null
		);
	}

	register('heading', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var T = 'bigspy-ai-theme-wp';
		var px = function (v) { return v ? v + 'px' : ''; };
		var shadow = a.shadowColor ? (a.shadowX || 0) + 'px ' + (a.shadowY || 0) + 'px ' + (a.shadowBlur || 0) + 'px ' + a.shadowColor : '';
		var blockProps = useBlockProps({
			className: 'bs-heading' + (a.gradient ? ' bs-heading--gradient' : '') + (a.highlight ? ' bs-heading--hl is-drawn bs-heading--hl-' + a.highlight : '') + '' + (a.balance ? ' bs-heading--balanced' : '') + (a.align ? ' has-text-align-' + a.align : '')
				+ (a.strokeWidth ? ' bs-heading--stroke' + (a.strokeHollow ? ' bs-heading--hollow' : '') : '') + (a.decor ? ' bs-heading--decor bs-heading--decor-' + a.decor : '') + (a.kicker ? ' has-kicker' : ''),
			style: styleVars(B.assign({ '--bs-heading-size': a.size ? a.size + 'px' : '', '--bs-heading-size-tablet': a.sizeTablet ? a.sizeTablet + 'px' : '', '--bs-heading-size-mobile': a.sizeMobile ? a.sizeMobile + 'px' : '', '--bs-heading-leading': a.lineHeight || '', '--bs-heading-max': a.maxWidth ? a.maxWidth + 'px' : '', '--bs-heading-color': a.color, '--bs-heading-weight': a.weight || '', '--bs-grad-from': a.gradientFrom, '--bs-grad-to': a.gradientTo, '--bs-grad-angle': a.gradient ? (a.gradientAngle || 90) + 'deg' : '', '--bs-hl-color': a.highlightColor,
				'--bs-heading-stroke-w': px(a.strokeWidth), '--bs-heading-stroke-c': a.strokeWidth ? a.strokeColor : '', '--bs-heading-decor-c': a.decor ? a.decorColor : '', '--bs-heading-decor-l': a.decor ? px(a.decorLength) : '', '--bs-heading-decor-w': a.decor ? px(a.decorWidth) : '', '--bs-heading-shadow': shadow },
				B.partVars(a, 'heading', 'kicker', ['Size', 'Color']), a.icon ? B.partVars(a, 'heading', 'icon', ['Size', 'Color']) : {}))
		});
		var wrapText = !!(a.kicker || a.icon || a.decor || a.gradient || a.highlight);
		var textEl = el(RichText, { tagName: 'span', className: 'bs-heading__text', value: a.text, placeholder: __('Write a heading…', T), onChange: function (v) { props.setAttributes({ text: v }); } });
		var line = (a.icon || a.decor) ? el('span', { className: 'bs-heading__line' }, a.icon ? el('span', { className: 'bs-heading__icon' }, el(B.Icon, { name: a.icon, size: 24 })) : null, el('span', { className: 'bs-heading__body' }, textEl)) : textEl;
		var DECOR = [
			{ value: '', label: __('None', T), svg: '<rect x="14" y="4" width="28" height="5" rx="1" fill="currentColor" opacity=".35"/>' },
			{ value: 'before', label: __('Line before', T), svg: '<path d="M4 6.5H16" stroke="currentColor" stroke-width="2"/><rect x="20" y="4" width="28" height="5" rx="1" fill="currentColor" opacity=".35"/>' },
			{ value: 'after', label: __('Line after', T), svg: '<rect x="8" y="4" width="28" height="5" rx="1" fill="currentColor" opacity=".35"/><path d="M40 6.5H52" stroke="currentColor" stroke-width="2"/>' },
			{ value: 'both', label: __('Lines on both sides', T), svg: '<path d="M2 6.5H14M42 6.5H54" stroke="currentColor" stroke-width="2"/><rect x="18" y="4" width="20" height="5" rx="1" fill="currentColor" opacity=".35"/>' }
		];
		return el(Fragment, null,
			el(be.BlockControls, null,
				el(c.ToolbarGroup, null,
					['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map(function (t) {
						return el(c.ToolbarButton, { key: t, isPressed: a.tag === t, onClick: function () { props.setAttributes({ tag: t }); } }, t.toUpperCase());
					})
				),
				el(be.AlignmentToolbar, { value: a.align, onChange: function (v) { props.setAttributes({ align: v || '' }); } })
			),
			el(Inspector, null,
				headingEffects(props),
				el(Panel, { title: __('Heading', 'bigspy-ai-theme-wp') },
					el(Select, Object.assign({ label: __('HTML tag', 'bigspy-ai-theme-wp'), options: { h1: 'H1', h2: 'H2', h3: 'H3', h4: 'H4', h5: 'H5', h6: 'H6', p: 'P', div: 'DIV' } }, bind('tag'))),
					el(Range, Object.assign({ label: __('Font size (px, 0 = default)', 'bigspy-ai-theme-wp'), max: 120 }, bind('size'))),
					el(Range, Object.assign({ label: __('Tablet font size (px, 0 = inherit)', 'bigspy-ai-theme-wp'), max: 120 }, bind('sizeTablet'))),
					el(Range, Object.assign({ label: __('Mobile font size (px, 0 = inherit)', 'bigspy-ai-theme-wp'), max: 120 }, bind('sizeMobile'))),
					el(Range, Object.assign({ label: __('Line height (0 = theme default)', 'bigspy-ai-theme-wp'), max: 2.5, step: 0.05 }, bind('lineHeight'))),
					el(Range, Object.assign({ label: __('Heading max width (px, 0 = full)', 'bigspy-ai-theme-wp'), max: 1600, step: 20 }, bind('maxWidth'))),
					el(Toggle, Object.assign({ label: __('Balance heading lines', 'bigspy-ai-theme-wp') }, bind('balance', true))),
					el(Select, Object.assign({ label: __('Font weight', 'bigspy-ai-theme-wp'), options: { '': __('Default', 'bigspy-ai-theme-wp'), '300': '300', '400': '400', '500': '500', '600': '600', '700': '700', '800': '800', '900': '900' } }, bind('weight'))),
					el(Text, Object.assign({ label: __('Link (URL)', 'bigspy-ai-theme-wp'), type: 'url' }, bind('link')))
				),
				el(Panel, { title: __('Kicker and icon', T), initialOpen: !!(a.kicker || a.icon) },
					el(Text, Object.assign({ label: __('Small line above (kicker)', T) }, bind('kicker'))),
					el(B.IconPicker, { label: __('Icon before the heading (optional)', T), value: a.icon, onChange: function (v) { props.setAttributes({ icon: v || '' }); } })
				),
				el(B.ColorPanel, { settings: [{ label: __('Text', 'bigspy-ai-theme-wp'), value: a.color, onChange: function (v) { props.setAttributes({ color: v || '' }); } }] })
			),
			el(B.StyleTab, null,
				el(Panel, { title: __('Decorative lines', T), initialOpen: !!a.decor },
					el(B.StylePicker, { label: __('Lines', T), value: a.decor, options: DECOR, columns: 2, onChange: function (v) { props.setAttributes({ decor: v }); } }),
					a.decor ? el(Range, Object.assign({ label: __('Line length (px, 0 = default)', T), min: 0, max: 600, reset: 0 }, bind('decorLength'))) : null,
					a.decor ? el(Range, Object.assign({ label: __('Line thickness (px, 0 = default)', T), min: 0, max: 20, reset: 0 }, bind('decorWidth'))) : null,
					a.decor ? el(B.ColorPanel, { settings: [{ label: __('Line', T), value: a.decorColor, onChange: function (v) { props.setAttributes({ decorColor: v || '' }); } }] }) : null
				),
				el(Panel, { title: __('Text outline', T), initialOpen: false },
					el(Range, Object.assign({ label: __('Outline thickness (px, 0 = off)', T), min: 0, max: 10, step: 0.5, reset: 0 }, bind('strokeWidth'))),
					a.strokeWidth ? el(Toggle, Object.assign({ label: __('Outline only (hollow letters)', T) }, bind('strokeHollow', true))) : null,
					a.strokeWidth ? el(B.ColorPanel, { settings: [{ label: __('Outline', T), value: a.strokeColor, onChange: function (v) { props.setAttributes({ strokeColor: v || '' }); } }] }) : null
				),
				el(Panel, { title: __('Text shadow', T), initialOpen: false },
					el(B.ColorPanel, { settings: [{ label: __('Shadow (set a color to turn on)', T), value: a.shadowColor, onChange: function (v) { props.setAttributes({ shadowColor: v || '' }); } }] }),
					a.shadowColor ? el(Range, Object.assign({ label: __('Horizontal offset (px)', T), min: -50, max: 50 }, bind('shadowX'))) : null,
					a.shadowColor ? el(Range, Object.assign({ label: __('Vertical offset (px)', T), min: -50, max: 50 }, bind('shadowY'))) : null,
					a.shadowColor ? el(Range, Object.assign({ label: __('Blur (px)', T), min: 0, max: 100 }, bind('shadowBlur'))) : null
				),
				a.kicker || a.icon ? el(Panel, { title: __('Kicker and icon style', T), initialOpen: false },
					a.kicker ? el(Range, Object.assign({ label: __('Kicker size (px, 0 = default)', T), min: 0, max: 60, reset: 0 }, bind('kickerSize'))) : null,
					a.icon ? el(Range, Object.assign({ label: __('Icon size (px, 0 = same as text)', T), min: 0, max: 160, reset: 0 }, bind('iconSize'))) : null,
					el(B.ColorPanel, { settings: [].concat(
						a.kicker ? [{ label: __('Kicker', T), value: a.kickerColor, onChange: function (v) { props.setAttributes({ kickerColor: v || '' }); } }] : [],
						a.icon ? [{ label: __('Icon', T), value: a.iconColor, onChange: function (v) { props.setAttributes({ iconColor: v || '' }); } }] : []) })
				) : null
			),
			wrapText ? el(a.tag === 'div' ? 'div' : a.tag, blockProps,
				a.kicker ? el('span', { className: 'bs-heading__kicker' }, a.kicker) : null,
				line)
				: el(RichText, Object.assign({ tagName: a.tag === 'div' ? 'div' : a.tag, value: a.text, placeholder: __('Write a heading…', 'bigspy-ai-theme-wp'), onChange: function (v) { props.setAttributes({ text: v }); } }, blockProps))
		);
	});

	/* ================================================================ Text */
	register('text', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var anchorState = wp.element.useState(null);
		var setHtml = function (v) {
			props.setAttributes({ html: v });
		};
		var editorRef = wp.element.useRef(null);
		var blockProps = useBlockProps({
			className: 'bs-text bst-text-inline' + (a.align ? ' has-text-align-' + a.align : '') + (a.columns > 1 ? ' has-columns' : '') + (a.dropCap ? ' has-drop-cap' : '')
				+ (a.listStyle ? ' bs-text--list-' + a.listStyle : '') + (a.quoteStyle ? ' bs-text--quote-' + a.quoteStyle : '') + (a.linkStyle ? ' bs-text--link-' + a.linkStyle : '') + (a.columns > 1 && a.columnRuleColor ? ' has-column-rule' : ''),
			style: styleVars({
				'--bs-text-size': a.size ? a.size + 'px' : '', '--bs-text-color': a.color, '--bs-text-max': a.maxWidth ? a.maxWidth + 'px' : '',
				'--bs-text-lh': a.lineHeight ? a.lineHeight : '', '--bs-text-ls': a.letterSpacing ? a.letterSpacing + 'px' : '', '--bs-text-weight': a.weight, '--bs-text-transform': a.transform,
				'--bs-text-link': a.linkColor, '--bs-text-cols': a.columns > 1 ? a.columns : '',
				'--bs-text-link-h': a.linkColorHover, '--bs-text-col-gap': a.columns > 1 && a.columnGap ? a.columnGap + 'px' : '', '--bs-text-col-rule': a.columns > 1 ? a.columnRuleColor : ''
			})
		});
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Text', 'bigspy-ai-theme-wp') },
					el(Select, Object.assign({ label: __('Align', 'bigspy-ai-theme-wp'), options: B.assign({ '': __('Default', 'bigspy-ai-theme-wp') }, ALIGN3, { justify: __('Justify', 'bigspy-ai-theme-wp') }) }, bind('align'))),
					el(Range, Object.assign({ label: __('Max width (px, 0 = full)', 'bigspy-ai-theme-wp'), max: 1400, step: 10 }, bind('maxWidth'))),
					el(Range, Object.assign({ label: __('Text columns', 'bigspy-ai-theme-wp'), min: 1, max: 4 }, bind('columns'))),
					a.columns > 1 ? el(Toggle, Object.assign({ label: __('Keep columns on mobile', 'bigspy-ai-theme-wp') }, bind('columnsMobile', true))) : null,
					a.columns > 1 ? el(Range, Object.assign({ label: __('Gap between columns (px, 0 = default)', 'bigspy-ai-theme-wp'), min: 0, max: 200, reset: 0 }, bind('columnGap'))) : null,
					el(Range, Object.assign({ label: __('Limit to lines with “Read more” (0 = off)', 'bigspy-ai-theme-wp'), help: __('The editor shows all the text; the page shows the limit.', 'bigspy-ai-theme-wp'), min: 0, max: 40, reset: 0 }, bind('clampLines'))),
					a.clampLines ? el(Text, Object.assign({ label: __('“Read more” text', 'bigspy-ai-theme-wp'), placeholder: __('Read more', 'bigspy-ai-theme-wp') }, bind('moreText'))) : null,
					el(Toggle, Object.assign({ label: __('Large first letter (drop cap)', 'bigspy-ai-theme-wp') }, bind('dropCap', true))),
					el(Toggle, Object.assign({ label: __('Paste as plain text (removes Word/web formatting)', 'bigspy-ai-theme-wp') }, bind('plainPaste', true)))
				),
				el(Panel, { title: __('HTML (advanced)', 'bigspy-ai-theme-wp'), initialOpen: false },
					el(c.TextareaControl, { className: 'bst-side-code', label: __('Edit the HTML of this text', 'bigspy-ai-theme-wp'), value: a.html, rows: 10, spellCheck: false, onChange: setHtml, __nextHasNoMarginBottom: true })
				),
				el(Panel, { title: __('Typography', 'bigspy-ai-theme-wp') },
					el(Range, Object.assign({ label: __('Font size – desktop (px, 0 = default)', 'bigspy-ai-theme-wp'), max: 80 }, bind('size'))),
					el(Range, Object.assign({ label: __('Font size – tablet (px, 0 = same)', 'bigspy-ai-theme-wp'), max: 80 }, bind('sizeTablet'))),
					el(Range, Object.assign({ label: __('Font size – mobile (px, 0 = same)', 'bigspy-ai-theme-wp'), max: 80 }, bind('sizeMobile'))),
					el(Range, Object.assign({ label: __('Line height (0 = default)', 'bigspy-ai-theme-wp'), min: 0, max: 3, step: 0.05 }, bind('lineHeight'))),
					el(Range, Object.assign({ label: __('Letter spacing (px)', 'bigspy-ai-theme-wp'), min: -2, max: 10, step: 0.1 }, bind('letterSpacing'))),
					el(Select, Object.assign({ label: __('Font weight', 'bigspy-ai-theme-wp'), options: { '': __('Default', 'bigspy-ai-theme-wp'), 300: __('Light 300', 'bigspy-ai-theme-wp'), 400: __('Normal 400', 'bigspy-ai-theme-wp'), 500: __('Medium 500', 'bigspy-ai-theme-wp'), 600: __('Semi-bold 600', 'bigspy-ai-theme-wp'), 700: __('Bold 700', 'bigspy-ai-theme-wp'), 800: __('Extra-bold 800', 'bigspy-ai-theme-wp') } }, bind('weight'))),
					el(Select, Object.assign({ label: __('Letter case', 'bigspy-ai-theme-wp'), options: { '': __('As typed', 'bigspy-ai-theme-wp'), uppercase: __('UPPERCASE', 'bigspy-ai-theme-wp'), lowercase: __('lowercase', 'bigspy-ai-theme-wp'), capitalize: __('Capitalize', 'bigspy-ai-theme-wp') } }, bind('transform')))
				),
				el(B.ColorPanel, { title: __('Colors', 'bigspy-ai-theme-wp'), settings: [
					{ label: __('Text', 'bigspy-ai-theme-wp'), value: a.color, onChange: function (v) { props.setAttributes({ color: v || '' }); } },
					{ label: __('Links', 'bigspy-ai-theme-wp'), value: a.linkColor, onChange: function (v) { props.setAttributes({ linkColor: v || '' }); } },
					{ label: __('Links on hover', 'bigspy-ai-theme-wp'), value: a.linkColorHover, onChange: function (v) { props.setAttributes({ linkColorHover: v || '' }); } }
				].concat(a.columns > 1 ? [{ label: __('Line between columns', 'bigspy-ai-theme-wp'), value: a.columnRuleColor, onChange: function (v) { props.setAttributes({ columnRuleColor: v || '' }); } }] : []) })
			),
			el(B.StyleTab, null,
				el(Panel, { title: __('Lists, quotes and links', 'bigspy-ai-theme-wp'), initialOpen: !!(a.listStyle || a.quoteStyle || a.linkStyle) },
					el(B.StylePicker, { label: __('List style', 'bigspy-ai-theme-wp'), value: a.listStyle, onChange: function (v) { props.setAttributes({ listStyle: v }); }, options: [
						{ value: '', label: __('Default', 'bigspy-ai-theme-wp'), svg: '<circle cx="8" cy="4" r="1.5" fill="currentColor"/><circle cx="8" cy="10" r="1.5" fill="currentColor"/><rect x="13" y="3" width="30" height="2" fill="currentColor" opacity=".4"/><rect x="13" y="9" width="24" height="2" fill="currentColor" opacity=".4"/>' },
						{ value: 'check', label: __('Check marks', 'bigspy-ai-theme-wp'), svg: '<path d="M5 4l2 2 3-3M5 10l2 2 3-3" stroke="currentColor" stroke-width="1.5" fill="none"/><rect x="13" y="3" width="30" height="2" fill="currentColor" opacity=".4"/><rect x="13" y="9" width="24" height="2" fill="currentColor" opacity=".4"/>' },
						{ value: 'arrow', label: __('Arrows', 'bigspy-ai-theme-wp'), svg: '<path d="M4 4h6M8 2l2 2-2 2M4 10h6M8 8l2 2-2 2" stroke="currentColor" fill="none"/><rect x="13" y="3" width="30" height="2" fill="currentColor" opacity=".4"/><rect x="13" y="9" width="24" height="2" fill="currentColor" opacity=".4"/>' },
						{ value: 'number', label: __('Numbers in circles', 'bigspy-ai-theme-wp'), svg: '<circle cx="7" cy="4" r="3" fill="currentColor"/><circle cx="7" cy="11" r="3" fill="currentColor"/><rect x="13" y="3" width="30" height="2" fill="currentColor" opacity=".4"/><rect x="13" y="10" width="24" height="2" fill="currentColor" opacity=".4"/>' }
					] }),
					el(B.StylePicker, { label: __('Quote style', 'bigspy-ai-theme-wp'), value: a.quoteStyle, onChange: function (v) { props.setAttributes({ quoteStyle: v }); }, options: [
						{ value: '', label: __('Default', 'bigspy-ai-theme-wp'), svg: '<rect x="6" y="1" width="44" height="13" fill="currentColor" opacity=".12"/><rect x="6" y="1" width="2" height="13" fill="currentColor"/>' },
						{ value: 'card', label: __('Card', 'bigspy-ai-theme-wp'), svg: '<rect x="6" y="1" width="44" height="13" rx="3" fill="currentColor" opacity=".2"/><rect x="12" y="6" width="30" height="2" fill="currentColor" opacity=".6"/>' },
						{ value: 'big', label: __('Big quote mark', 'bigspy-ai-theme-wp'), svg: '<text x="4" y="13" font-size="16" font-family="Georgia" fill="currentColor">“</text><rect x="16" y="6" width="32" height="2" fill="currentColor" opacity=".5"/>' },
						{ value: 'line', label: __('Thin line', 'bigspy-ai-theme-wp'), svg: '<rect x="6" y="1" width="1" height="13" fill="currentColor"/><rect x="11" y="6" width="34" height="2" fill="currentColor" opacity=".5"/>' }
					] }),
					el(Select, Object.assign({ label: __('Link style', 'bigspy-ai-theme-wp'), options: { '': __('Default', 'bigspy-ai-theme-wp'), underline: __('Underlined', 'bigspy-ai-theme-wp'), hover: __('Underline on hover', 'bigspy-ai-theme-wp'), highlight: __('Highlighted', 'bigspy-ai-theme-wp') } }, bind('linkStyle')))
				)
			),
			el(be.BlockControls, { group: 'other' },
				el(be.MediaUploadCheck, null, el(be.MediaUpload, {
					allowedTypes: ['image'],
					onSelect: function (m) { insertImageInto(editorRef.current, m); },
					render: function (o) { return el(c.ToolbarButton, { icon: 'format-image', label: __('Add image into the text (drag its corner to resize)', 'bigspy-ai-theme-wp'), onClick: o.open }); }
				}))
			),
			el('div', blockProps,
				el(VisualHtml, { value: a.html, onChange: setHtml, editorRef: editorRef, onReady: anchorState[1], plainPaste: a.plainPaste, className: 'bs-text__content bst-inline-edit', label: __('Text content', 'bigspy-ai-theme-wp') })
			),
			props.isSelected && anchorState[0] ? el(c.Popover, {
				anchor: anchorState[0],
				placement: 'top-start',
				offset: 10,
				focusOnMount: false,
				animate: false,
				variant: 'unstyled',
				className: 'bst-format-popover',
				resize: false,
				flip: true,
				shift: true
			}, el(FormatBar, { clientId: props.clientId, editorRef: editorRef, onChange: setHtml, plainPaste: a.plainPaste, onTogglePlain: function (v) { props.setAttributes({ plainPaste: v }); } })) : null
		);
	});

	/* ================================================================ Image */
	register('image', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var setImage = function (m) {
			props.setAttributes({ imageId: m.id || 0, imageUrl: m.url || '', alt: a.alt || m.alt || '' });
		};
		var blockProps = useBlockProps({
			className: 'bs-image bs-image--' + a.align + ' bs-image--hover-' + a.hover + (a.shadow ? ' has-shadow' : ''),
			style: { '--bs-image-width': a.width + '%', '--bs-image-radius': a.radius + 'px', '--bs-image-position': a.focalX + '% ' + a.focalY + '%' }
		});
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Image', 'bigspy-ai-theme-wp') },
					el(B.MediaPicker, { id: a.imageId, url: a.imageUrl, onChange: setImage }),
					el(Text, Object.assign({ label: __('Alt text (describes the image)', 'bigspy-ai-theme-wp') }, bind('alt'))),
					el(Select, Object.assign({ label: __('Resolution', 'bigspy-ai-theme-wp'), options: { thumbnail: __('Thumbnail', 'bigspy-ai-theme-wp'), medium: __('Medium', 'bigspy-ai-theme-wp'), medium_large: __('Medium large', 'bigspy-ai-theme-wp'), large: __('Large', 'bigspy-ai-theme-wp'), full: __('Full size', 'bigspy-ai-theme-wp') } }, bind('size'))),
					el(Select, Object.assign({ label: __('Load priority', 'bigspy-ai-theme-wp'), help: __('Use "Top of page" only for the first image visitors see.', 'bigspy-ai-theme-wp'), options: LOAD_PRIORITY }, bind('loadPriority'))),
					!a.imageId && a.imageUrl ? el(Text, { label: __('Original width (px)', 'bigspy-ai-theme-wp'), type: 'number', value: a.urlWidth || '', onChange: function (v) { props.setAttributes({ urlWidth: Math.max(0, parseInt(v, 10) || 0) }); } }) : null,
					!a.imageId && a.imageUrl ? el(Text, { label: __('Original height (px)', 'bigspy-ai-theme-wp'), help: __('Reserves space so the page does not jump while the image loads.', 'bigspy-ai-theme-wp'), type: 'number', value: a.urlHeight || '', onChange: function (v) { props.setAttributes({ urlHeight: Math.max(0, parseInt(v, 10) || 0) }); } }) : null
				),
				el(Panel, { title: __('Layout & style', 'bigspy-ai-theme-wp') },
					el(Range, Object.assign({ label: __('Width (%)', 'bigspy-ai-theme-wp'), min: 5, max: 100 }, bind('width'))),
					el(Select, Object.assign({ label: __('Align', 'bigspy-ai-theme-wp'), options: ALIGN3 }, bind('align'))),
					el(Select, Object.assign({ label: __('Crop ratio', 'bigspy-ai-theme-wp'), options: { auto: __('Original', 'bigspy-ai-theme-wp'), '1-1': '1:1', '4-3': '4:3', '3-2': '3:2', '16-9': '16:9', '3-4': '3:4' } }, bind('ratio'))),
					a.ratio !== 'auto' ? el(Range, Object.assign({ label: __('Crop focus horizontal (%)', 'bigspy-ai-theme-wp'), max: 100 }, bind('focalX'))) : null,
					a.ratio !== 'auto' ? el(Range, Object.assign({ label: __('Crop focus vertical (%)', 'bigspy-ai-theme-wp'), max: 100 }, bind('focalY'))) : null,
					el(Range, Object.assign({ label: __('Corner radius (px)', 'bigspy-ai-theme-wp'), max: 200 }, bind('radius'))),
					el(Toggle, Object.assign({ label: __('Shadow', 'bigspy-ai-theme-wp') }, bind('shadow', true))),
					el(Select, Object.assign({ label: __('Hover effect', 'bigspy-ai-theme-wp'), options: { none: __('None', 'bigspy-ai-theme-wp'), zoom: __('Zoom', 'bigspy-ai-theme-wp'), 'zoom-fade': __('Zoom & fade', 'bigspy-ai-theme-wp'), lift: __('Lift', 'bigspy-ai-theme-wp'), grayscale: __('Grayscale to color', 'bigspy-ai-theme-wp'), blur: __('Blur to sharp', 'bigspy-ai-theme-wp'), brighten: __('Brighten', 'bigspy-ai-theme-wp'), darken: __('Darken', 'bigspy-ai-theme-wp') } }, bind('hover'))),
					a.ratio === 'auto' ? el(Text, Object.assign({ label: __('Fixed height (e.g. 300px, 60vh) – crops to fill', 'bigspy-ai-theme-wp') }, bind('height'))) : null
				),
				el(B.ColorPanel, { title: __('Overlay', 'bigspy-ai-theme-wp'), settings: [{ label: __('Overlay color', 'bigspy-ai-theme-wp'), value: a.overlay, onChange: function (v) { props.setAttributes({ overlay: v || '' }); } }] }),
				a.overlay ? el(Panel, { title: __('Overlay options', 'bigspy-ai-theme-wp') },
					el(Range, Object.assign({ label: __('Overlay opacity (%)', 'bigspy-ai-theme-wp'), max: 100 }, bind('overlayOpacity'))),
					el(Toggle, Object.assign({ label: __('Show overlay only on hover', 'bigspy-ai-theme-wp') }, bind('overlayHover', true)))
				) : null,
				el(Panel, { title: __('Link', 'bigspy-ai-theme-wp'), initialOpen: false },
					el(Text, Object.assign({ label: __('Link (URL)', 'bigspy-ai-theme-wp'), type: 'url' }, bind('link'))),
					a.link ? el(Toggle, Object.assign({ label: __('Open in new tab', 'bigspy-ai-theme-wp') }, bind('newTab', true))) : null,
					a.link ? el(Select, Object.assign({ label: __('Link rel', 'bigspy-ai-theme-wp'), options: { '': __('Default', 'bigspy-ai-theme-wp'), nofollow: 'nofollow', sponsored: 'sponsored', 'nofollow sponsored': 'nofollow sponsored' } }, bind('linkRel'))) : null,
					!a.link ? el(Toggle, Object.assign({ label: __('Open full image in lightbox on click', 'bigspy-ai-theme-wp') }, bind('lightbox', true))) : null
				)
			),
			el('figure', blockProps,
				a.imageUrl
					? el('span', { className: 'bs-image__frame' + (a.ratio !== 'auto' ? ' bs-ratio bs-ratio--' + a.ratio : '') + (a.ratio === 'auto' && a.height ? ' has-height' : ''), style: a.ratio === 'auto' && a.height ? { '--bs-image-h': /^[0-9.]+$/.test(a.height) ? a.height + 'px' : a.height } : {} }, el('img', { className: 'bs-image__img', src: a.imageUrl, alt: '' }), props.isSelected ? el('span', { className: 'bst-img-corner', title: __('Drag to resize (width %)', 'bigspy-ai-theme-wp'), onPointerDown: function (e) {
						e.preventDefault();
						e.stopPropagation();
						var h = e.currentTarget;
						try { h.setPointerCapture(e.pointerId); } catch (err) {}
						var fig = h.closest('figure');
						var parentW = fig.parentElement.getBoundingClientRect().width || 1;
						var left = fig.querySelector('.bs-image__frame').getBoundingClientRect().left;
						var move = function (ev) { props.setAttributes({ width: Math.max(5, Math.min(100, Math.round((ev.clientX - left) / parentW * 100))) }); };
						var up = function () { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); };
						h.addEventListener('pointermove', move);
						h.addEventListener('pointerup', up);
					} }, el('em', null, a.width + '%')) : null, a.overlay ? el('span', { className: 'bs-image__overlay' + (a.overlayHover ? ' is-hover' : ''), style: { background: a.overlay, '--bs-ov-o': a.overlayOpacity / 100 } }) : null)
					: el(be.MediaPlaceholder, { icon: 'format-image', labels: { title: __('Image', 'bigspy-ai-theme-wp') }, accept: 'image/*', allowedTypes: ['image'], onSelect: setImage }),
				a.imageUrl ? el(RichText, { tagName: 'figcaption', className: 'bs-image__caption', value: a.caption, placeholder: __('Caption (optional)', 'bigspy-ai-theme-wp'), onChange: function (v) { props.setAttributes({ caption: v }); } }) : null
			)
		);
	});

	/* ================================================================ Buttons & Button */
	register('buttons', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var T = 'bigspy-ai-theme-wp';
		var cls = 'bs-buttons bs-buttons--' + a.align + (a.stackMobile ? ' bs-buttons--stack-mobile' : '');
		[['Tablet', 't'], ['Mobile', 'm']].forEach(function (d) { if (a['align' + d[0]]) { cls += ' bs-buttons--' + d[1] + '-' + a['align' + d[0]]; } });
		[['', 'd'], ['Tablet', 't'], ['Mobile', 'm']].forEach(function (d) { if (a['direction' + d[0]]) { cls += ' bs-buttons--' + d[1] + '-' + a['direction' + d[0]]; } });
		cls += (a.noWrap ? ' bs-buttons--nowrap' : '') + (a.equalWidth ? ' bs-buttons--equal' : '') + (a.separator ? ' has-separator' : '');
		var st = { '--bs-buttons-gap': a.gap + 'px' };
		if (a.gapMobile) { st['--bs-buttons-gap-m'] = a.gapMobile + 'px'; }
		if (a.separator) { st['--bs-buttons-sep'] = '"' + String(a.separator).slice(0, 20).replace(/["\\;]/g, '') + '"'; }
		var blockProps = useBlockProps({ className: cls, style: st });
		var innerProps = useInnerBlocksProps(blockProps, {
			allowedBlocks: ['bst/button'],
			template: [['bst/button', { text: __('Get started', T) }], ['bst/button', { text: __('Learn more', T), style: 'outline' }]],
			orientation: a.direction === 'column' ? 'vertical' : 'horizontal'
		});
		var alignOpts = B.assign({}, ALIGN3, { stretch: __('Stretch (equal width)', T) });
		var inherit = { '': __('Same as larger screen', T) };
		var dirs = { row: __('Horizontal', T), column: __('Vertical', T) };
		var pill = function (x, y, o) { return '<rect x="' + x + '" y="' + y + '" width="16" height="7" rx="2" fill="currentColor"' + (o ? ' opacity=".5"' : '') + '/>'; };
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Buttons', T) },
					el(B.StylePicker, { label: __('Direction', T), value: a.direction || 'row', options: [{ value: 'row', label: __('Horizontal', T), svg: pill(4, 6) + pill(36, 6, 1) }, { value: 'column', label: __('Vertical', T), svg: pill(20, 1) + pill(20, 11, 1) }], onChange: function (v) { props.setAttributes({ direction: v === 'row' ? '' : v }); } }),
					el(Select, Object.assign({ label: __('Align', T), options: alignOpts }, bind('align'))),
					el(Range, Object.assign({ label: __('Gap (px)', T), max: 60 }, bind('gap'))),
					el(Toggle, Object.assign({ label: __('Equal button widths', T) }, bind('equalWidth', true))),
					el(Toggle, Object.assign({ label: __('Keep on one line (scroll if too wide)', T) }, bind('noWrap', true))),
					el(Text, Object.assign({ label: __('Separator text between buttons', T), help: __('For example "or". Leave empty for none.', T) }, bind('separator')))
				),
				el(Panel, { title: __('Tablet & mobile', T), initialOpen: false },
					el(Select, Object.assign({ label: __('Align on tablet', T), options: B.assign({}, inherit, alignOpts) }, bind('alignTablet'))),
					el(Select, Object.assign({ label: __('Direction on tablet', T), options: B.assign({}, inherit, dirs) }, bind('directionTablet'))),
					el(Select, Object.assign({ label: __('Align on mobile', T), options: B.assign({}, inherit, alignOpts) }, bind('alignMobile'))),
					el(Select, Object.assign({ label: __('Direction on mobile', T), options: B.assign({}, inherit, dirs) }, bind('directionMobile'))),
					el(Toggle, Object.assign({ label: __('Stack on mobile', T) }, bind('stackMobile', true))),
					el(Range, Object.assign({ label: __('Gap on mobile (px, 0 = same)', T), max: 60 }, bind('gapMobile')))
				)
			),
			el('div', innerProps)
		);
	}, saveInner);

	var BTN_STYLES = [['primary', __('Solid', 'bigspy-ai-theme-wp')], ['secondary', __('Secondary', 'bigspy-ai-theme-wp')], ['outline', __('Outline', 'bigspy-ai-theme-wp')], ['soft', __('Soft', 'bigspy-ai-theme-wp')], ['gradient', __('Gradient', 'bigspy-ai-theme-wp')], ['shade', __('3D shade', 'bigspy-ai-theme-wp')], ['bevel', __('Bevel', 'bigspy-ai-theme-wp')], ['gloss', __('Gloss', 'bigspy-ai-theme-wp')], ['glass', __('Glass', 'bigspy-ai-theme-wp')], ['white', __('White', 'bigspy-ai-theme-wp')], ['underline', __('Underline', 'bigspy-ai-theme-wp')], ['link', __('Text link', 'bigspy-ai-theme-wp')], ['pop3d', __('3D press', 'bigspy-ai-theme-wp')], ['neon', __('Neon', 'bigspy-ai-theme-wp')], ['dotted', __('Dashed border', 'bigspy-ai-theme-wp')], ['slide', __('Slide fill', 'bigspy-ai-theme-wp')], ['arrow-circle', __('Arrow in circle', 'bigspy-ai-theme-wp')]];
	var BTN_CUSTOM = ['gradient', 'soft', 'shade', 'bevel', 'gloss', 'underline', 'glass', 'pop3d', 'neon', 'dotted', 'slide', 'arrow-circle'];

	register('button', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var inButtons = useSelect(function (select) {
			var editor = select('core/block-editor');
			return editor.getBlockName(editor.getBlockRootClientId(props.clientId)) === 'bst/buttons';
		}, [props.clientId]);
		var T = 'bigspy-ai-theme-wp';
		var inherit = { '': __('Default', T) };
		var widths = Object.assign({}, inherit, { auto: __('Auto', T), full: __('Full width', T) });
		var hasColors = a.bgColor || a.textColor || a.borderColor || a.hoverBg || a.hoverText || a.scheme || BTN_CUSTOM.indexOf(a.style) !== -1;
		var cls = 'bs-btn bs-btn--' + a.style + (a.size !== 'md' ? ' bs-btn--' + a.size : '') + (a.fullWidth ? ' bs-btn--block' : '') + (hasColors ? ' has-custom-colors' : '') + (a.letterCase ? ' bs-btn--case-' + a.letterCase : '') + (a.scheme ? ' bs-btn--c-' + a.scheme : '') + (a.hoverEffect ? ' bs-btn--fx-' + a.hoverEffect : '') + (a.widthTablet ? ' bs-btn--t-' + a.widthTablet : '') + (a.widthMobile ? ' bs-btn--m-' + a.widthMobile : '') + (a.stackAlignMobile ? ' bs-btn--self-' + a.stackAlignMobile : '') + (a.badge ? ' has-badge' : '');
		var bstyle = styleVars({ '--bsb-bg': a.bgColor, '--bsb-c': a.textColor, '--bsb-bc': a.borderColor, '--bsb-hbg': a.hoverBg, '--bsb-hc': a.hoverText, '--bsb-hbc': a.hoverBorder, '--bsb-hsh': a.hoverShadow ? '0 10px 26px -6px ' + a.hoverShadow : '', '--bsb-bg2': a.bgColor2, '--bsb-angle': a.style === 'gradient' ? a.gradientAngle + 'deg' : '' });
		if (a.radius >= 0) {
			bstyle.borderRadius = a.radius + 'px';
		}
		var px = function (v) { return v > 0 ? v + 'px' : ''; };
		var SHADOWS = { sm: '0 2px 6px rgba(0,0,0,.12)', md: '0 8px 20px -6px rgba(0,0,0,.25)', lg: '0 16px 34px -10px rgba(0,0,0,.35)', glow: '0 6px 22px -4px color-mix(in srgb, var(--bsb-bg, var(--bs-primary)) 60%, transparent)' };
		var sizing = styleVars({ '--bsb-h': px(a.btnHeight), '--bsb-hm': px(a.btnHeightMobile), '--bsb-w': px(a.btnWidth), '--bsb-px': a.padX >= 0 ? a.padX + 'px' : '', '--bsb-fs': px(a.fontSize), '--bsb-fsm': px(a.fontSizeMobile), '--bsb-fw': a.fontWeight, '--bsb-bw': a.borderWidth >= 0 ? a.borderWidth + 'px' : '', '--bsb-sh': SHADOWS[a.btnShadow] || '', '--bsb-is': px(a.iconSize) });
		if (Object.keys(sizing).length) {
			Object.assign(bstyle, sizing);
			cls += ' bs-btn--sized';
		}
		var blockProps = useBlockProps({ className: cls, style: bstyle });
		var icon = (a.icon || a.style === 'arrow-circle') ? el(B.Icon, { name: a.icon || 'arrow-right', size: a.size === 'lg' ? 20 : 17 }) : null;
		if (a.iconOnly && icon) {
			cls += ' bs-btn--icon-only';
		}
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Button', 'bigspy-ai-theme-wp') },
					el(Text, Object.assign({ label: __('Link (URL, tel:, mailto:)', 'bigspy-ai-theme-wp') }, bind('url'))),
					el(Toggle, Object.assign({ label: __('Open in new tab', 'bigspy-ai-theme-wp') }, bind('newTab', true))),
					el(Text, Object.assign({ label: __('Small second line (optional, e.g. phone number)', 'bigspy-ai-theme-wp') }, bind('subtext'))),
					el('div', { className: 'bst-btn-styles' },
						el('p', { className: 'bst-btn-styles__label' }, __('Style', 'bigspy-ai-theme-wp')),
						el('div', { className: 'bst-btn-styles__grid' },
							BTN_STYLES.map(function (s) {
								return el('button', { key: s[0], type: 'button', className: 'bst-btn-styles__item' + (a.style === s[0] ? ' is-selected' : ''), onClick: function () { props.setAttributes({ style: s[0] }); }, title: s[1] },
									el('span', { className: 'bs-btn bs-btn--sm bs-btn--' + s[0] + (BTN_CUSTOM.indexOf(s[0]) !== -1 ? ' has-custom-colors' : '') }, s[1])
								);
							})
						)
					),
					el(Select, Object.assign({ label: __('Color', 'bigspy-ai-theme-wp'), options: { '': __('Theme default', 'bigspy-ai-theme-wp'), primary: __('Primary', 'bigspy-ai-theme-wp'), secondary: __('Secondary', 'bigspy-ai-theme-wp'), success: __('Success (green)', 'bigspy-ai-theme-wp'), alert: __('Alert (red)', 'bigspy-ai-theme-wp'), warning: __('Warning (orange)', 'bigspy-ai-theme-wp'), dark: __('Dark', 'bigspy-ai-theme-wp'), white: __('White', 'bigspy-ai-theme-wp') } }, bind('scheme'))),
					el(Select, Object.assign({ label: __('Hover effect', 'bigspy-ai-theme-wp'), options: { '': __('Default', 'bigspy-ai-theme-wp'), lift: __('Lift', 'bigspy-ai-theme-wp'), grow: __('Grow', 'bigspy-ai-theme-wp'), shine: __('Shine sweep', 'bigspy-ai-theme-wp'), pulse: __('Pulse (attention)', 'bigspy-ai-theme-wp'), fill: __('Fill from left', 'bigspy-ai-theme-wp'), 'icon-move': __('Move icon', 'bigspy-ai-theme-wp'), 'icon-reveal': __('Reveal icon on hover', 'bigspy-ai-theme-wp') } }, bind('hoverEffect'))),
					a.style === 'gradient' ? el(Range, Object.assign({ label: __('Gradient angle (°)', 'bigspy-ai-theme-wp'), min: 0, max: 360 }, bind('gradientAngle'))) : null,
					el(Select, Object.assign({ label: __('Size', 'bigspy-ai-theme-wp'), options: { xs: __('Extra small', 'bigspy-ai-theme-wp'), sm: __('Small', 'bigspy-ai-theme-wp'), md: __('Medium', 'bigspy-ai-theme-wp'), lg: __('Large', 'bigspy-ai-theme-wp'), xl: __('Extra large', 'bigspy-ai-theme-wp') } }, bind('size'))),
					el(Select, Object.assign({ label: __('Letter case', 'bigspy-ai-theme-wp'), options: { '': __('Theme default', 'bigspy-ai-theme-wp'), uppercase: __('UPPERCASE', 'bigspy-ai-theme-wp'), capitalize: __('Capitalize', 'bigspy-ai-theme-wp'), none: __('As typed', 'bigspy-ai-theme-wp') } }, bind('letterCase'))),
					el(Toggle, Object.assign({ label: __('Full width', 'bigspy-ai-theme-wp') }, bind('fullWidth', true))),
					el(Select, Object.assign({ label: __('Width on tablet', T), options: widths }, bind('widthTablet'))),
					el(Select, Object.assign({ label: __('Width on mobile', T), options: widths }, bind('widthMobile'))),
					inButtons && el(Select, Object.assign({ label: __('Align on mobile', T) + ' (' + __('Vertical', T) + ')', options: Object.assign({}, inherit, ALIGN3) }, bind('stackAlignMobile')))
				),
				el(Panel, { title: __('Size & shape', 'bigspy-ai-theme-wp') },
					el(Range, Object.assign({ label: __('Corner radius (px, -1 = theme default, 99 = pill)', 'bigspy-ai-theme-wp'), min: -1, max: 99, reset: -1 }, bind('radius'))),
					el(Range, Object.assign({ label: __('Height (px, 0 = auto)', 'bigspy-ai-theme-wp'), max: 120, reset: 0 }, bind('btnHeight'))),
					el(Range, Object.assign({ label: __('Height on mobile (px, 0 = same)', 'bigspy-ai-theme-wp'), max: 120, reset: 0 }, bind('btnHeightMobile'))),
					!a.fullWidth ? el(Range, Object.assign({ label: __('Minimum width (px, 0 = auto)', 'bigspy-ai-theme-wp'), max: 600, step: 5, reset: 0 }, bind('btnWidth'))) : null,
					el(Range, Object.assign({ label: __('Side padding (px, -1 = size default)', 'bigspy-ai-theme-wp'), min: -1, max: 80, reset: -1 }, bind('padX'))),
					el(Range, Object.assign({ label: __('Font size (px, 0 = size default)', 'bigspy-ai-theme-wp'), max: 40, reset: 0 }, bind('fontSize'))),
					el(Range, Object.assign({ label: __('Font size on mobile (px, 0 = same)', 'bigspy-ai-theme-wp'), max: 40, reset: 0 }, bind('fontSizeMobile'))),
					el(Select, Object.assign({ label: __('Font weight', 'bigspy-ai-theme-wp'), options: { '': __('Theme default', 'bigspy-ai-theme-wp'), 400: __('Regular', 'bigspy-ai-theme-wp'), 500: __('Medium', 'bigspy-ai-theme-wp'), 600: __('Semi bold', 'bigspy-ai-theme-wp'), 700: __('Bold', 'bigspy-ai-theme-wp'), 800: __('Extra bold', 'bigspy-ai-theme-wp') } }, bind('fontWeight'))),
					el(Range, Object.assign({ label: __('Border width (px, -1 = style default)', 'bigspy-ai-theme-wp'), min: -1, max: 10, reset: -1 }, bind('borderWidth'))),
					el(Select, Object.assign({ label: __('Shadow', 'bigspy-ai-theme-wp'), options: { '': __('Style default', 'bigspy-ai-theme-wp'), sm: __('Small', 'bigspy-ai-theme-wp'), md: __('Medium', 'bigspy-ai-theme-wp'), lg: __('Large', 'bigspy-ai-theme-wp'), glow: __('Colored glow', 'bigspy-ai-theme-wp') } }, bind('btnShadow'))),
					a.icon ? el(Range, Object.assign({ label: __('Icon size (px, 0 = auto)', 'bigspy-ai-theme-wp'), max: 48, reset: 0 }, bind('iconSize'))) : null
				),
				el(B.ColorPanel, { title: __('Button colors', 'bigspy-ai-theme-wp'), settings: [
					{ label: __('Background', 'bigspy-ai-theme-wp'), value: a.bgColor, onChange: function (v) { props.setAttributes({ bgColor: v || '' }); } },
					{ label: __('Gradient end (gradient style)', 'bigspy-ai-theme-wp'), value: a.bgColor2, onChange: function (v) { props.setAttributes({ bgColor2: v || '' }); } },
					{ label: __('Text', 'bigspy-ai-theme-wp'), value: a.textColor, onChange: function (v) { props.setAttributes({ textColor: v || '' }); } },
					{ label: __('Border', 'bigspy-ai-theme-wp'), value: a.borderColor, onChange: function (v) { props.setAttributes({ borderColor: v || '' }); } },
					{ label: __('Hover background', 'bigspy-ai-theme-wp'), value: a.hoverBg, onChange: function (v) { props.setAttributes({ hoverBg: v || '' }); } },
					{ label: __('Hover text', 'bigspy-ai-theme-wp'), value: a.hoverText, onChange: function (v) { props.setAttributes({ hoverText: v || '' }); } }
				] }),
				el(Panel, { title: __('Link & accessibility', 'bigspy-ai-theme-wp'), initialOpen: false },
					el(Select, Object.assign({ label: __('Link rel', 'bigspy-ai-theme-wp'), options: { '': __('Default', 'bigspy-ai-theme-wp'), nofollow: 'nofollow', sponsored: 'sponsored', 'nofollow sponsored': 'nofollow sponsored' } }, bind('linkRel'))),
					el(Text, Object.assign({ label: __('Accessible label (aria-label)', 'bigspy-ai-theme-wp') }, bind('ariaLabel')))
				),
				el(Panel, { title: __('Icon', 'bigspy-ai-theme-wp'), initialOpen: false },
					el(B.IconPicker, bind('icon')),
					a.icon ? el(Select, Object.assign({ label: __('Icon position', 'bigspy-ai-theme-wp'), options: { before: __('Before text', 'bigspy-ai-theme-wp'), after: __('After text', 'bigspy-ai-theme-wp') } }, bind('iconPosition'))) : null
				)
			),
			a.iconOnly && icon ? el('span', blockProps, icon, a.badge ? el('span', { className: 'bs-btn__badge', style: a.badgeColor ? { background: a.badgeColor } : undefined }, a.badge) : null) : el('span', blockProps,
				a.iconPosition === 'before' && a.style !== 'arrow-circle' ? icon : null,
				a.subtext ? el('span', { className: 'bs-btn__text' },
					el(RichText, { tagName: 'span', value: a.text, placeholder: __('Button text', 'bigspy-ai-theme-wp'), allowedFormats: ['core/bold', 'core/italic'], withoutInteractiveFormatting: true, onChange: function (v) { props.setAttributes({ text: v }); } }),
					el('small', { className: 'bs-btn__sub' }, a.subtext)
				) : el(RichText, { tagName: 'span', value: a.text, placeholder: __('Button text', 'bigspy-ai-theme-wp'), allowedFormats: ['core/bold', 'core/italic'], withoutInteractiveFormatting: true, onChange: function (v) { props.setAttributes({ text: v }); } }),
				a.iconPosition !== 'before' || a.style === 'arrow-circle' ? icon : null,
				a.badge ? el('span', { className: 'bs-btn__badge', style: a.badgeColor ? { background: a.badgeColor } : undefined }, a.badge) : null
			)
		);
	});

	/* ================================================================ Divider & Spacer */
	register('divider', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var T = 'bigspy-ai-theme-wp';
		var shape = ['wave', 'zigzag', 'dots', 'thick-thin', 'shadow'].indexOf(a.style) > -1;
		var unit = a.widthUnit === 'px' ? 'px' : '%';
		var w = function (v) { return typeof v === 'number' && v > 0 ? v + unit : ''; };
		var sp = function (v) { return typeof v === 'number' ? v + 'px' : ''; };
		var mods = (a.gradient ? ' is-gradient' : '') + (a.style === 'fade' ? ' is-fade' : '') + (shape ? ' is-' + a.style : '') + (a.draw ? ' is-draw' : '');
		var vars = Object.assign(styleVars({
			'--bs-divider-width': a.width + unit, '--bs-divider-size': a.thickness + 'px', '--bs-divider-color': a.color, '--bs-divider-spacing': a.spacing + 'px', '--bs-divider-style': shape ? 'solid' : a.style,
			'--bs-divider-width-t': w(a.widthTablet), '--bs-divider-width-m': w(a.widthMobile), '--bs-divider-spacing-t': sp(a.spacingTablet), '--bs-divider-spacing-m': sp(a.spacingMobile),
			'--bs-divider-from': a.gradientFrom, '--bs-divider-to': a.gradientTo, '--bs-divider-icon-size': a.iconSize ? a.iconSize + 'px' : '', '--bs-divider-icon-bg': a.iconBg
		}), B.partVars(a, 'divider', 'text', ['Size', 'Weight', 'LetterSpacing', 'Transform']));
		var blockProps = useBlockProps({ className: 'bs-divider bs-divider--' + a.align, style: vars });
		var hasContent = !!(a.text || a.icon);
		var line = function (d, sw) { return '<path d="' + d + '" fill="none" stroke="currentColor" stroke-width="' + (sw || 2) + '"/>'; };
		var STYLES = [
			{ value: 'solid', label: __('Solid', T), svg: line('M2 10H54') },
			{ value: 'dashed', label: __('Dashed', T), svg: '<path d="M2 10H54" stroke="currentColor" stroke-width="2" stroke-dasharray="6 4"/>' },
			{ value: 'dotted', label: __('Dotted', T), svg: '<path d="M2 10H54" stroke="currentColor" stroke-width="2" stroke-dasharray="2 3"/>' },
			{ value: 'double', label: __('Double', T), svg: line('M2 8H54') + line('M2 12H54') },
			{ value: 'fade', label: __('Fade at both ends', T), svg: '<defs><linearGradient id="bsdf"><stop offset="0" stop-color="currentColor" stop-opacity="0"/><stop offset=".5" stop-color="currentColor"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><rect x="2" y="9" width="52" height="2" fill="url(#bsdf)"/>' },
			{ value: 'wave', label: __('Wave', T), svg: line('M2 10Q8 4 14 10T26 10T38 10T50 10') },
			{ value: 'zigzag', label: __('Zigzag', T), svg: line('M2 13L8 7L14 13L20 7L26 13L32 7L38 13L44 7L50 13') },
			{ value: 'dots', label: __('Round dots', T), svg: [4, 12, 20, 28, 36, 44, 52].map(function (x) { return '<circle cx="' + x + '" cy="10" r="2.5" fill="currentColor"/>'; }).join('') },
			{ value: 'thick-thin', label: __('Thick & thin', T), svg: line('M2 8H54', 3.5) + line('M2 13H54', 1) },
			{ value: 'shadow', label: __('Shadow', T), svg: '<rect x="2" y="12" width="52" height="4" rx="2" fill="currentColor" opacity=".2"/>' + line('M2 9H54') }
		];
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Divider', T) },
					el(Text, Object.assign({ label: __('Text in the middle (optional)', T) }, bind('text'))),
					el(B.IconPicker, { label: __('Icon in the middle (optional)', T), value: a.icon, onChange: function (v) { props.setAttributes({ icon: v }); } }),
					hasContent ? el(Select, Object.assign({ label: __('Text / icon position', T), options: { '': __('Center', T), left: __('Left', T), right: __('Right', T) } }, bind('contentPosition'))) : null,
					el(Toggle, Object.assign({ label: __('Draw in when scrolled into view', T), help: __('Skipped when the visitor prefers reduced motion.', T) }, bind('draw', true)))
				)
			),
			el(B.StyleTab, null,
				el(Panel, { title: __('Line', T) },
					el(B.StylePicker, { label: __('Line style', T), value: a.style, options: STYLES, onChange: function (v) { props.setAttributes({ style: v }); } }),
					el(Select, Object.assign({ label: __('Width unit', T), options: { '': '%', px: 'px' } }, bind('widthUnit'))),
					el(B.Resp, { props: props, name: 'width', label: unit === 'px' ? __('Width (px)', T) : __('Width (%)', T), min: 1, max: unit === 'px' ? 1200 : 100 }),
					el(Range, Object.assign({ label: __('Thickness (px)', T), min: 1, max: 20 }, bind('thickness'))),
					el(B.Resp, { props: props, name: 'spacing', label: __('Space above & below (px)', T), min: 0, max: 200 }),
					el(Select, Object.assign({ label: __('Align', T), options: ALIGN3 }, bind('align'))),
					el(Toggle, Object.assign({ label: __('Gradient line', T) }, bind('gradient', true)))
				),
				el(B.ColorPanel, { settings: [
					{ label: __('Line color', T), value: a.color, onChange: function (v) { props.setAttributes({ color: v || '' }); } },
					{ label: __('Text / icon color', T), value: a.contentColor, onChange: function (v) { props.setAttributes({ contentColor: v || '' }); } }
				].concat(a.gradient ? [
					{ label: __('Gradient from', T), value: a.gradientFrom, onChange: function (v) { props.setAttributes({ gradientFrom: v || '' }); } },
					{ label: __('Gradient to', T), value: a.gradientTo, onChange: function (v) { props.setAttributes({ gradientTo: v || '' }); } }
				] : []).concat(a.icon ? [
					{ label: __('Icon round background', T), value: a.iconBg, onChange: function (v) { props.setAttributes({ iconBg: v || '' }); } }
				] : []) }),
				a.text ? el(Panel, { title: __('Text', T), initialOpen: false },
					el(B.Resp, { props: props, name: 'textSize', label: __('Font size (px)', T), min: 8, max: 60, reset: 0 }),
					el(Select, Object.assign({ label: __('Weight', T), options: { '': __('Default', T), '400': '400', '500': '500', '600': '600', '700': '700', '800': '800', '900': '900' } }, bind('textWeight'))),
					el(Range, Object.assign({ label: __('Letter spacing (px)', T), min: -2, max: 10, step: 0.5, reset: 0 }, bind('textLetterSpacing'))),
					el(Select, Object.assign({ label: __('Transform', T), options: { '': __('Default', T), none: __('None', T), uppercase: 'ABC', lowercase: 'abc', capitalize: 'Abc' } }, bind('textTransform')))
				) : null,
				a.icon ? el(Panel, { title: __('Icon', T), initialOpen: false },
					el(Range, Object.assign({ label: __('Icon size (px)', T), min: 8, max: 120, reset: 0 }, bind('iconSize')))
				) : null
			),
			hasContent ? el('div', Object.assign({}, blockProps, { className: blockProps.className.replace('bs-divider bs-divider--', 'bs-divider-x bs-divider-x--') + mods + (a.contentPosition ? ' is-content-' + a.contentPosition : '') + (a.iconBg ? ' has-icon-bg' : ''), style: Object.assign({}, blockProps.style, styleVars({ '--bs-divider-content': a.contentColor })) }),
				el('span', { className: 'bs-divider-x__content' }, a.icon ? el(B.Icon, { name: a.icon, size: a.iconSize || 20 }) : null, a.text ? el('span', null, a.text) : null)
			) : el('div', Object.assign({}, blockProps, { className: blockProps.className.replace('bs-divider bs-divider--', 'bs-divider-wrap bs-divider-wrap--') }), el('hr', { className: 'bs-divider bs-divider--' + a.align + mods }))
		);
	});

	register('spacer', function (props) {
		var bind = B.binder(props);
		var a = props.attributes;
		var T = 'bigspy-ai-theme-wp';
		var u = a.unit || 'px';
		var max = u === 'vh' ? 100 : (u === 'rem' ? 40 : 600);
		var blockProps = useBlockProps({ className: 'bs-spacer' + (a.showGuide === false ? ' bst-spacer-editor is-plain' : ' bst-spacer-editor'), style: { '--bs-spacer-d': a.heightDesktop + u, '--bs-spacer-t': a.heightTablet + u, '--bs-spacer-m': a.heightMobile + u } });
		var range = function (key, label) { return el(Range, Object.assign({ label: label + ' (' + u + ')', min: -max, max: max, step: u === 'rem' ? 0.5 : 1 }, bind(key))); };
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Height', T) },
					el(Select, Object.assign({ label: __('Unit', T), options: { '': 'px', vh: __('vh (% of screen height)', T), rem: 'rem' } }, bind('unit'))),
					range('heightDesktop', __('Desktop', T)),
					range('heightTablet', __('Tablet', T)),
					range('heightMobile', __('Mobile', T)),
					el('p', { className: 'components-base-control__help' }, __('A negative value pulls the next block up so the two overlap.', T)),
					el(Toggle, Object.assign({ label: __('Show striped guide in the editor', T) }, bind('showGuide', true)))
				)
			),
			el('div', blockProps,
				el(SpacerHandle, props)
			)
		);
	});

	function SpacerHandle(props) {
		var device = useDevice();
		var key = device === 'Tablet' ? 'heightTablet' : (device === 'Mobile' ? 'heightMobile' : 'heightDesktop');
		var h = props.attributes[key];
		var u = props.attributes.unit || 'px';
		var label = h + u + (h < 0 ? ' · ' + __('overlap', 'bigspy-ai-theme-wp') : '') + (device !== 'Desktop' ? ' · ' + device : '');
		if (u !== 'px' || h < 0) {
			return el('div', { className: 'bst-spacer-resize', style: { height: h < 0 ? '16px' : h + u } }, el('span', { className: 'bst-spacer-resize__label' }, label));
		}
		return el(c.ResizableBox, {
			className: 'bst-spacer-resize',
			size: { height: h, width: '100%' },
			minHeight: 0,
			maxHeight: 600,
			enable: { bottom: true },
			showHandle: props.isSelected,
			onResizeStop: function (event, direction, elt, delta) {
				var o = {};
				o[key] = Math.max(0, Math.min(600, Math.round(h + delta.height)));
				props.setAttributes(o);
			}
		}, el('span', { className: 'bst-spacer-resize__label' }, label));
	}

	/* ================================================================ Shop blocks (WooCommerce) */
	// Always registered so existing pages never show "unsupported block" when
	// WooCommerce is switched off; hidden from the inserter until it is active.
	function registerShop(name, edit) {
		wp.blocks.registerBlockType('bst/' + name, {
			supports: { inserter: !!B.hasWoo },
			edit: function (props) {
				if (!B.hasWoo) {
					return el('div', useBlockProps(), el(c.Placeholder, {
						icon: 'cart',
						label: __('WooCommerce required', 'bigspy-ai-theme-wp'),
						instructions: __('Install and activate WooCommerce to display products here. This block shows nothing on the site until then.', 'bigspy-ai-theme-wp')
					}));
				}
				return edit(props);
			},
			save: saveNull
		});
	}

	function columnsPanel(bind, a, max, extra) {
		return el(Panel, { title: __('Layout', 'bigspy-ai-theme-wp') },
			el(Select, Object.assign({ label: __('Layout', 'bigspy-ai-theme-wp'), options: Object.assign({ grid: __('Grid', 'bigspy-ai-theme-wp'), slider: __('Slider', 'bigspy-ai-theme-wp') }, extra || {}) }, bind('layout'))),
			el(Range, Object.assign({ label: __('Columns – desktop', 'bigspy-ai-theme-wp'), min: 1, max: max[0] }, bind('columns'))),
			el(Range, Object.assign({ label: __('Columns – tablet', 'bigspy-ai-theme-wp'), min: 1, max: max[1] }, bind('columnsTablet'))),
			el(Range, Object.assign({ label: __('Columns – mobile', 'bigspy-ai-theme-wp'), min: 1, max: max[2] }, bind('columnsMobile'))),
			a.layout === 'slider' ? el(Range, Object.assign({ label: __('Autoplay (seconds, 0 = off)', 'bigspy-ai-theme-wp'), max: 30 }, bind('autoplay'))) : null
		);
	}

	registerShop('products', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var cats = useTerms('product_cat');
		var tags = useTerms('product_tag');
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Products', 'bigspy-ai-theme-wp') },
					el(Select, Object.assign({ label: __('Show', 'bigspy-ai-theme-wp'), options: { latest: __('Latest', 'bigspy-ai-theme-wp'), featured: __('Featured', 'bigspy-ai-theme-wp'), sale: __('On sale', 'bigspy-ai-theme-wp'), best_selling: __('Best selling', 'bigspy-ai-theme-wp'), top_rated: __('Top rated', 'bigspy-ai-theme-wp'), random: __('Random', 'bigspy-ai-theme-wp') } }, bind('type'))),
					el(c.SelectControl, { label: __('Category', 'bigspy-ai-theme-wp'), value: a.category, options: termOptions(cats), onChange: function (v) { props.setAttributes({ category: parseInt(v, 10) || 0 }); }, __nextHasNoMarginBottom: true }),
					el(Select, Object.assign({ label: __('Order by', 'bigspy-ai-theme-wp'), options: { '': __('Default (follows “Show”)', 'bigspy-ai-theme-wp'), menu_order: __('Custom order (drag & drop in WooCommerce)', 'bigspy-ai-theme-wp'), date: __('Newest', 'bigspy-ai-theme-wp'), title: __('Name A–Z', 'bigspy-ai-theme-wp'), price: __('Price: low to high', 'bigspy-ai-theme-wp'), 'price-desc': __('Price: high to low', 'bigspy-ai-theme-wp'), popularity: __('Best selling', 'bigspy-ai-theme-wp'), rating: __('Top rated', 'bigspy-ai-theme-wp'), rand: __('Random', 'bigspy-ai-theme-wp') } }, bind('orderBy'))),
					el(Range, Object.assign({ label: __('Number of products', 'bigspy-ai-theme-wp'), min: 1, max: 48 }, bind('count'))),
					a.layout === 'grid' ? el(Toggle, Object.assign({ label: __('“Load more” button', 'bigspy-ai-theme-wp'), help: __('Loads the next products without reloading the page.', 'bigspy-ai-theme-wp') }, bind('loadMore', true))) : null,
					a.layout === 'grid' ? el(Select, Object.assign({ label: __('Pagination', 'bigspy-ai-theme-wp'), options: { '': __('As above (button or none)', 'bigspy-ai-theme-wp'), infinite: __('Infinite scroll', 'bigspy-ai-theme-wp') }, help: __('Infinite scroll loads more products automatically when the visitor reaches the end of the list.', 'bigspy-ai-theme-wp') }, bind('pagination'))) : null,
					el(Select, Object.assign({ label: __('Out-of-stock products', 'bigspy-ai-theme-wp'), options: { include: __('Show in normal order', 'bigspy-ai-theme-wp'), last: __('Show at the end', 'bigspy-ai-theme-wp'), exclude: __('Hide', 'bigspy-ai-theme-wp') } }, bind('stock')))
				),
				el(Panel, { title: __('Filter', 'bigspy-ai-theme-wp'), initialOpen: false },
					el(c.SelectControl, { label: __('Tag', 'bigspy-ai-theme-wp'), value: a.tag, options: termOptions(tags), onChange: function (v) { props.setAttributes({ tag: parseInt(v, 10) || 0 }); }, __nextHasNoMarginBottom: true }),
					el(Text, Object.assign({ label: __('Specific product IDs (comma separated)', 'bigspy-ai-theme-wp'), help: __('Shows exactly these products, in this order.', 'bigspy-ai-theme-wp') }, bind('ids'))),
					el(Range, Object.assign({ label: __('Skip the first N products', 'bigspy-ai-theme-wp'), max: 50 }, bind('offset')))
				),
				columnsPanel(bind, a, [6, 4, 2], { list: __('Compact list (small image)', 'bigspy-ai-theme-wp') }),
				el(Panel, { title: __('Product card', 'bigspy-ai-theme-wp') },
					el('div', { className: 'bst-card-styles' },
						[['', __('Theme', 'bigspy-ai-theme-wp')], ['bordered', __('Bordered', 'bigspy-ai-theme-wp')], ['shadow', __('Shadow', 'bigspy-ai-theme-wp')], ['boxed', __('Boxed', 'bigspy-ai-theme-wp')], ['minimal', __('Minimal', 'bigspy-ai-theme-wp')], ['colorful', __('Colorful', 'bigspy-ai-theme-wp')]].map(function (s) {
							return el('button', { key: s[0] || 'theme', type: 'button', className: 'bst-card-styles__item bst-card-styles__item--' + (s[0] || 'theme') + (a.cardStyle === s[0] ? ' is-selected' : ''), onClick: function () { props.setAttributes({ cardStyle: s[0] }); } }, el('span', { className: 'bst-card-styles__img' }), el('span', { className: 'bst-card-styles__line' }), el('em', null, s[1]));
						})
					),
					el(Select, Object.assign({ label: __('Text align', 'bigspy-ai-theme-wp'), options: { '': __('Left', 'bigspy-ai-theme-wp'), center: __('Center', 'bigspy-ai-theme-wp') } }, bind('align'))),
					el(Range, Object.assign({ label: __('Gap between cards (px, -1 = theme)', 'bigspy-ai-theme-wp'), min: -1, max: 60 }, bind('gap'))),
					el(Range, Object.assign({ label: __('Title lines (0 = no limit)', 'bigspy-ai-theme-wp'), max: 4 }, bind('titleLines'))),
					el(Select, Object.assign({ label: __('Text size', 'bigspy-ai-theme-wp'), options: { xs: 'XS', s: 'S', '': 'M', l: 'L', xl: 'XL' } }, bind('textSize'))),
					el(Range, Object.assign({ label: __('Shadow depth', 'bigspy-ai-theme-wp'), max: 5 }, bind('depth'))),
					el(Range, Object.assign({ label: __('Shadow depth on hover', 'bigspy-ai-theme-wp'), max: 5 }, bind('depthHover'))),
					el(Toggle, Object.assign({ label: __('Equal card heights', 'bigspy-ai-theme-wp'), help: __('Buttons line up even when titles have different lengths.', 'bigspy-ai-theme-wp') }, bind('equalize', true))),
					el(Toggle, Object.assign({ label: __('Category', 'bigspy-ai-theme-wp') }, bind('showCat', true))),
					el(Toggle, Object.assign({ label: __('Title', 'bigspy-ai-theme-wp') }, bind('showTitle', true))),
					el(Toggle, Object.assign({ label: __('Rating stars', 'bigspy-ai-theme-wp') }, bind('showRating', true))),
					el(Toggle, Object.assign({ label: __('Price', 'bigspy-ai-theme-wp') }, bind('showPrice', true))),
					el(Toggle, Object.assign({ label: __('Add to cart button', 'bigspy-ai-theme-wp') }, bind('showButton', true))),
					el(Toggle, Object.assign({ label: __('Sale / new badges', 'bigspy-ai-theme-wp') }, bind('showBadge', true)))
				),
				el(Panel, { title: __('Product image', 'bigspy-ai-theme-wp'), initialOpen: false },
					el(Select, Object.assign({ label: __('Image ratio', 'bigspy-ai-theme-wp'), options: { '': __('Theme setting', 'bigspy-ai-theme-wp'), '1-1': '1:1', '3-4': '3:4', '4-3': '4:3', '3-2': '3:2', '16-9': '16:9', '2-3': '2:3', auto: __('Original', 'bigspy-ai-theme-wp') } }, bind('imageRatio'))),
					el(Range, Object.assign({ label: __('Image corner radius (px, -1 = theme)', 'bigspy-ai-theme-wp'), min: -1, max: 40 }, bind('imageRadius'))),
					el(Select, Object.assign({ label: __('Hover effect', 'bigspy-ai-theme-wp'), options: { '': __('Theme setting', 'bigspy-ai-theme-wp'), none: __('None', 'bigspy-ai-theme-wp'), zoom: __('Zoom', 'bigspy-ai-theme-wp'), swap: __('Show second image', 'bigspy-ai-theme-wp'), fade: __('Fade', 'bigspy-ai-theme-wp'), gray: __('Grayscale to color', 'bigspy-ai-theme-wp'), lift: __('Lift card', 'bigspy-ai-theme-wp') } }, bind('imageHover')))
				),
				el(B.ColorPanel, { title: __('Card colors', 'bigspy-ai-theme-wp'), settings: [
					{ label: __('Card background', 'bigspy-ai-theme-wp'), value: a.cardBg, onChange: function (v) { props.setAttributes({ cardBg: v || '' }); } },
					{ label: __('Price', 'bigspy-ai-theme-wp'), value: a.priceColor, onChange: function (v) { props.setAttributes({ priceColor: v || '' }); } },
					{ label: __('Sale badge', 'bigspy-ai-theme-wp'), value: a.badgeColor, onChange: function (v) { props.setAttributes({ badgeColor: v || '' }); } },
					{ label: __('Button', 'bigspy-ai-theme-wp'), value: a.buttonColor, onChange: function (v) { props.setAttributes({ buttonColor: v || '' }); } }
				] })
			),
			dynamicPreview('products', props)
		);
	});

	registerShop('products-list', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var cats = useTerms('product_cat');
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Products list', 'bigspy-ai-theme-wp') },
					el(Text, Object.assign({ label: __('Heading above the list', 'bigspy-ai-theme-wp') }, bind('heading'))),
					el(Select, Object.assign({ label: __('Show', 'bigspy-ai-theme-wp'), options: { latest: __('Latest', 'bigspy-ai-theme-wp'), featured: __('Featured', 'bigspy-ai-theme-wp'), sale: __('On sale', 'bigspy-ai-theme-wp'), best_selling: __('Best selling', 'bigspy-ai-theme-wp'), top_rated: __('Top rated', 'bigspy-ai-theme-wp'), random: __('Random', 'bigspy-ai-theme-wp') } }, bind('type'))),
					el(c.SelectControl, { label: __('Category', 'bigspy-ai-theme-wp'), value: a.category, options: termOptions(cats), onChange: function (v) { props.setAttributes({ category: parseInt(v, 10) || 0 }); }, __nextHasNoMarginBottom: true }),
					el(Range, Object.assign({ label: __('Number of products', 'bigspy-ai-theme-wp'), min: 1, max: 12 }, bind('count'))),
					el(Select, Object.assign({ label: __('Out-of-stock products', 'bigspy-ai-theme-wp'), options: { include: __('Show in normal order', 'bigspy-ai-theme-wp'), last: __('Show at the end', 'bigspy-ai-theme-wp'), exclude: __('Hide', 'bigspy-ai-theme-wp') } }, bind('stock')))
				)
			),
			dynamicPreview('products-list', props)
		);
	});

	var CAT_STYLES = [['overlay', __('Name on image', 'bigspy-ai-theme-wp')], ['gradient', __('Color gradient', 'bigspy-ai-theme-wp')], ['card', __('Card', 'bigspy-ai-theme-wp')], ['tile', __('Colored tile', 'bigspy-ai-theme-wp')], ['circle', __('Circle', 'bigspy-ai-theme-wp')], ['ring', __('Circle + ring', 'bigspy-ai-theme-wp')], ['pill', __('Pill chip', 'bigspy-ai-theme-wp')], ['split', __('Image + text row', 'bigspy-ai-theme-wp')], ['minimal', __('Minimal', 'bigspy-ai-theme-wp')]];

	registerShop('product-categories', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var cats = useTerms('product_cat');
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Categories', 'bigspy-ai-theme-wp') },
					el(Range, Object.assign({ label: __('Number of categories', 'bigspy-ai-theme-wp'), min: 1, max: 60 }, bind('count'))),
					el(c.SelectControl, { label: __('Only children of', 'bigspy-ai-theme-wp'), value: a.parent, options: termOptions(cats), onChange: function (v) { props.setAttributes({ parent: parseInt(v, 10) || 0 }); }, __nextHasNoMarginBottom: true }),
					!a.parent ? el(Toggle, Object.assign({ label: __('Top-level categories only', 'bigspy-ai-theme-wp') }, bind('topLevelOnly', true))) : null,
					el(Toggle, Object.assign({ label: __('Hide empty categories', 'bigspy-ai-theme-wp') }, bind('hideEmpty', true))),
					el(Select, Object.assign({ label: __('Order by', 'bigspy-ai-theme-wp'), options: { menu_order: __('Custom order (drag & drop in WooCommerce)', 'bigspy-ai-theme-wp'), name: __('Name', 'bigspy-ai-theme-wp'), count: __('Most products', 'bigspy-ai-theme-wp') } }, bind('orderBy')))
				),
				el(Panel, { title: __('Style', 'bigspy-ai-theme-wp') },
					el('div', { className: 'bst-cat-styles' },
						CAT_STYLES.map(function (s) {
							return el('button', { key: s[0], type: 'button', className: 'bst-cat-styles__item bst-cat-styles__item--' + s[0] + (a.style === s[0] ? ' is-selected' : ''), onClick: function () { props.setAttributes({ style: s[0] }); } }, el('span', { className: 'bst-cat-styles__img' }), el('em', null, s[1]));
						})
					),
					el(Select, Object.assign({ label: __('Hover effect', 'bigspy-ai-theme-wp'), options: { zoom: __('Zoom image', 'bigspy-ai-theme-wp'), lift: __('Lift', 'bigspy-ai-theme-wp'), none: __('None', 'bigspy-ai-theme-wp') } }, bind('hover'))),
					el(Range, Object.assign({ label: __('Name size (px, 0 = default)', 'bigspy-ai-theme-wp'), max: 40 }, bind('nameSize'))),
					el(B.ColorPanel, { title: __('Accent color', 'bigspy-ai-theme-wp'), settings: [{ label: __('Accent (tiles, rings, pills)', 'bigspy-ai-theme-wp'), value: a.accent, onChange: function (v) { props.setAttributes({ accent: v || '' }); } }] }),
					el(Select, Object.assign({ label: __('Image ratio', 'bigspy-ai-theme-wp'), options: { '1-1': '1:1', '4-3': '4:3', '3-4': '3:4', '16-9': '16:9' } }, bind('ratio'))),
					el(Toggle, Object.assign({ label: __('Show product count', 'bigspy-ai-theme-wp') }, bind('showCount', true)))
				),
				columnsPanel(bind, a, [8, 6, 3])
			),
			dynamicPreview('product-categories', props)
		);
	});

	/* ================================================================ Testimonial */
	function validReviewSource(source) {
		var linked = false;
		if (/^https:\/\/[^/\s]+/i.test(source) && !/[^\x21-\x7e]/.test(source)) {
			try {
				// URL accepts host labels that PHP FILTER_VALIDATE_URL rejects.
				var host = new URL(source).hostname;
				linked = host.charAt(0) === '[' || host.replace(/\.$/, '').split('.').every(function (label) {
					return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label);
				});
			} catch (error) { linked = false; }
		}
		return linked;
	}

	register('review-group', function (props) {
		var canAdd = useSelect(function (select) {
			return select('core/block-editor').canInsertBlockType('bst/testimonial', props.clientId);
		}, [props.clientId]);
		var cards = useSelect(function (select) {
			return select('core/block-editor').getBlocks(props.clientId);
		}, [props.clientId]);
		var counts = [0, 0, 0, 0, 0, 0];
		var total = 0;
		var ready = cards.length && cards.every(function (card) {
			var a = card.attributes;
			if (card.name !== 'bst/testimonial' || !validReviewSource((a.reviewUrl || '').trim()) ||
				!Number.isInteger(a.rating) || a.rating < 1 || a.rating > 5) return false;
			counts[a.rating]++;
			total += a.rating;
			return true;
		});
		return el('div', useBlockProps({ className: 'bs-review-group' }),
			el(Inspector, null,
				el(Panel, { title: __('Layout', 'bigspy-ai-theme-wp') },
					el(Toggle, Object.assign({ label: __('Slider', 'bigspy-ai-theme-wp') }, B.binder(props)('slider', true)))
				)
			),
			ready ? el('details', null,
				el('summary', null, (Math.round(total * 10 / cards.length) / 10).toFixed(1) + ' / 5 · ' + wp.i18n.sprintf(wp.i18n._n('%d review', '%d reviews', cards.length, 'bigspy-ai-theme-wp'), cards.length)),
				[5, 4, 3, 2, 1].map(function (n) {
					return el('div', { key: n }, n + ' ★ ', el('meter', { max: cards.length, value: counts[n] }), ' ' + counts[n]);
				})
			) : el(c.Notice, { status: 'warning', isDismissible: false },
				__('This group stays hidden until every testimonial has an HTTPS source and a 1–5 star rating.', 'bigspy-ai-theme-wp')),
			el(InnerBlocks, {
				allowedBlocks: ['bst/testimonial'],
				template: [['bst/testimonial']],
				renderAppender: false
			}),
			el(c.Button, {
				variant: 'secondary',
				icon: 'plus',
				disabled: !canAdd,
				onClick: function () {
					wp.data.dispatch('core/block-editor').insertBlock(wp.blocks.createBlock('bst/testimonial'), cards.length, props.clientId);
				}
			}, __('Testimonial', 'bigspy-ai-theme-wp'))
		);
	}, saveInner);

	register('testimonial', function (props) {
		var a = props.attributes;
		var source = (a.reviewUrl || '').trim();
		var linked = validReviewSource(source);
		var date = a.reviewDate || '';
		var dated = /^\d{4}-\d{2}-\d{2}$/.test(date) && !date.startsWith('0000') &&
			!isNaN(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
		var bind = B.binder(props);
		var blockProps = useBlockProps({ className: 'bs-testimonial bs-testimonial--' + a.style + ' bs-testimonial--align-' + a.align });
		var stars = [];
		for (var i = 1; i <= 5; i++) {
			stars.push(el('span', { key: i, className: i <= a.rating ? 'is-on' : 'is-off' }, el(B.Icon, { name: 'star', size: 16 })));
		}
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Testimonial', 'bigspy-ai-theme-wp') },
					el(B.MediaPicker, { label: __('Photo', 'bigspy-ai-theme-wp'), id: a.imageId, url: a.imageUrl, onChange: function (m) { props.setAttributes({ imageId: m.id, imageUrl: m.url }); } }),
					el(c.TextControl, Object.assign({ label: __('Original review URL (HTTPS)', 'bigspy-ai-theme-wp'), type: 'url' }, bind('reviewUrl'))),
					source && !linked ? el(c.Notice, { status: 'warning', isDismissible: false }, __('Enter a valid HTTPS URL.', 'bigspy-ai-theme-wp')) : null,
					linked ? el(c.TextControl, Object.assign({ label: __('Review date', 'bigspy-ai-theme-wp'), type: 'date' }, bind('reviewDate'))) : null,
					el(Range, Object.assign({ label: __('Star rating (0 = hide)', 'bigspy-ai-theme-wp'), max: 5 }, bind('rating'))),
					el(Select, Object.assign({ label: __('Style', 'bigspy-ai-theme-wp'), options: { card: __('Card', 'bigspy-ai-theme-wp'), bubble: __('Speech bubble', 'bigspy-ai-theme-wp'), minimal: __('Minimal', 'bigspy-ai-theme-wp') } }, bind('style'))),
					el(Select, Object.assign({ label: __('Align', 'bigspy-ai-theme-wp'), options: { left: __('Left', 'bigspy-ai-theme-wp'), center: __('Center', 'bigspy-ai-theme-wp') } }, bind('align')))
				)
			),
			el('figure', blockProps,
				a.rating ? el('div', { className: 'bs-testimonial__rating' }, stars) : null,
				el(RichText, { tagName: 'blockquote', className: 'bs-testimonial__text', value: a.text, placeholder: __('What did the customer say?', 'bigspy-ai-theme-wp'), onChange: function (v) { props.setAttributes({ text: v }); } }),
				el('figcaption', { className: 'bs-testimonial__author' },
					a.imageUrl ? el('img', { className: 'bs-testimonial__img', src: a.imageUrl, alt: '' }) : null,
					el('span', null,
						el(RichText, { tagName: 'strong', className: 'bs-testimonial__name', value: a.name, placeholder: __('Name', 'bigspy-ai-theme-wp'), onChange: function (v) { props.setAttributes({ name: v }); } }),
						el(RichText, { tagName: 'span', className: 'bs-testimonial__role', value: a.role, placeholder: __('Position, company', 'bigspy-ai-theme-wp'), onChange: function (v) { props.setAttributes({ role: v }); } }),
						linked ? el('span', { className: 'bs-testimonial__role' },
							el('a', { href: source, onClick: function (event) { event.preventDefault(); } }, __('View original review', 'bigspy-ai-theme-wp')),
							dated ? ' · ' + date : null
						) : null
					)
				)
			)
		);
	});

	/* ================================================================ Counter */
	register('counter', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var blockProps = useBlockProps({ className: 'bs-counter has-text-align-' + a.align + (a.layout === 'inline' ? ' bs-counter--inline' : '') + (a.style ? ' bs-counter--' + a.style : '') + (a.icon ? ' has-icon' : ''), style: styleVars({ '--bs-counter-size': a.size + 'px', '--bs-counter-color': a.color, '--bs-counter-text-size': a.textSize ? a.textSize + 'px' : '', '--bs-counter-text-color': a.textColor, '--bs-counter-affix-size': a.affixSize ? a.affixSize + 'px' : '', '--bs-counter-affix-color': a.affixColor, '--bs-counter-weight': a.weight, '--bs-counter-icon-size': a.iconSize ? a.iconSize + 'px' : '', '--bs-counter-icon-color': a.iconColor }) });
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Counter', 'bigspy-ai-theme-wp') },
					el(Text, Object.assign({ label: __('Number', 'bigspy-ai-theme-wp') }, bind('number'))),
					el(Text, Object.assign({ label: __('Prefix', 'bigspy-ai-theme-wp') }, bind('prefix'))),
					el(Text, Object.assign({ label: __('Suffix', 'bigspy-ai-theme-wp') }, bind('suffix'))),
					el(Select, Object.assign({ label: __('Thousands separator', 'bigspy-ai-theme-wp'), options: { '.': '1.000', ',': '1,000', ' ': '1 000', '': '1000' } }, bind('separator'))),
					el(Range, Object.assign({ label: __('Animation duration (ms)', 'bigspy-ai-theme-wp'), min: 200, max: 6000, step: 100 }, bind('duration'))),
					el(Range, Object.assign({ label: __('Number size (px)', 'bigspy-ai-theme-wp'), min: 16, max: 140 }, bind('size'))),
					el(Select, Object.assign({ label: __('Align', 'bigspy-ai-theme-wp'), options: ALIGN3 }, bind('align'))),
					el(Select, Object.assign({ label: __('Layout', 'bigspy-ai-theme-wp'), options: { stack: __('Label under the number', 'bigspy-ai-theme-wp'), inline: __('Inside one sentence', 'bigspy-ai-theme-wp') }, help: __('Inside one sentence: prefix, number, suffix and label read as one line, e.g. "Over 3,000 happy customers".', 'bigspy-ai-theme-wp') }, bind('layout'))),
					el(Range, Object.assign({ label: __('Start counting from', 'bigspy-ai-theme-wp'), min: 0, max: Math.max(100, parseFloat(a.number) || 0) }, bind('from'))),
					el(Select, Object.assign({ label: __('Counting style', 'bigspy-ai-theme-wp'), options: { out: __('Fast, then slows down', 'bigspy-ai-theme-wp'), linear: __('Steady', 'bigspy-ai-theme-wp'), bounce: __('Overshoot and settle', 'bigspy-ai-theme-wp') } }, bind('ease'))),
					el(Range, Object.assign({ label: __('Text size for prefix, suffix and label (px, 0 = automatic)', 'bigspy-ai-theme-wp'), min: 0, max: 80 }, bind('textSize')))
				),
				el(Panel, { title: __('Look', 'bigspy-ai-theme-wp'), initialOpen: false },
					el(Select, Object.assign({ label: __('Box style', 'bigspy-ai-theme-wp'), options: { '': __('Plain', 'bigspy-ai-theme-wp'), card: __('Card', 'bigspy-ai-theme-wp'), divided: __('With divider line', 'bigspy-ai-theme-wp'), side: __('Icon beside the number', 'bigspy-ai-theme-wp') } }, bind('style'))),
					el(Text, Object.assign({ label: __('Icon name (optional)', 'bigspy-ai-theme-wp') }, bind('icon'))),
					a.icon ? el(Range, Object.assign({ label: __('Icon size (px, 0 = default)', 'bigspy-ai-theme-wp'), max: 160, reset: 0 }, bind('iconSize'))) : null,
					el(Select, Object.assign({ label: __('Number weight', 'bigspy-ai-theme-wp'), options: { '': __('Theme default', 'bigspy-ai-theme-wp'), 400: __('Regular', 'bigspy-ai-theme-wp'), 500: __('Medium', 'bigspy-ai-theme-wp'), 600: __('Semi bold', 'bigspy-ai-theme-wp'), 700: __('Bold', 'bigspy-ai-theme-wp'), 800: __('Extra bold', 'bigspy-ai-theme-wp'), 900: __('Black', 'bigspy-ai-theme-wp') } }, bind('weight'))),
					el(Range, Object.assign({ label: __('Prefix and suffix size (px, 0 = same as number)', 'bigspy-ai-theme-wp'), max: 140, reset: 0 }, bind('affixSize'))),
					el(Toggle, Object.assign({ label: __('Count again each time it scrolls into view', 'bigspy-ai-theme-wp') }, bind('replay', true)))
				),
				el(B.ColorPanel, { title: __('Icon and affix colors', 'bigspy-ai-theme-wp'), initialOpen: false, settings: [
					{ label: __('Icon', 'bigspy-ai-theme-wp'), value: a.iconColor, onChange: function (v) { props.setAttributes({ iconColor: v || '' }); } },
					{ label: __('Prefix and suffix', 'bigspy-ai-theme-wp'), value: a.affixColor, onChange: function (v) { props.setAttributes({ affixColor: v || '' }); } }
				] }),
				el(B.ColorPanel, { settings: [{ label: __('Number color', 'bigspy-ai-theme-wp'), value: a.color, onChange: function (v) { props.setAttributes({ color: v || '' }); } }, { label: __('Text color', 'bigspy-ai-theme-wp'), value: a.textColor, onChange: function (v) { props.setAttributes({ textColor: v || '' }); } }] })
			),
			el('div', blockProps,
				a.icon ? el('span', { className: 'bs-counter__icon' }, el(B.Icon, { name: a.icon, size: 32 })) : null,
				el('div', { className: 'bs-counter__value' },
					a.prefix ? el('span', { className: 'bs-counter__affix' }, a.prefix) : null,
					el('span', { className: 'bs-counter__number' }, a.number),
					a.suffix ? el('span', { className: 'bs-counter__affix' }, a.suffix) : null
				),
				el(RichText, { tagName: 'div', className: 'bs-counter__label', value: a.label, placeholder: __('Label (e.g. Happy customers)', 'bigspy-ai-theme-wp'), onChange: function (v) { props.setAttributes({ label: v }); } })
			)
		);
	});

	/* ================================================================ Map */
	register('map', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var blockProps = useBlockProps({ className: 'bs-map' + (a.grayscale ? ' is-grayscale' : '') + ((a.boxTitle || a.boxText) ? ' has-box bs-map--box-' + (a.boxPosition || 'left') : '') + (a.ratio ? ' has-ratio' : '') + (a.shadow ? ' has-shadow' : '') + (a.fullWidth ? ' bs-map--full' : ''), style: styleVars({ '--bs-map-h': a.height + 'px', '--bs-map-radius': a.radius + 'px', '--bs-map-ratio': a.ratio, '--bs-map-bbg': a.boxBg, '--bs-map-bc': a.boxColor, '--bs-map-bdc': a.borderColor, '--bs-map-bw': a.borderWidth ? a.borderWidth + 'px' : '' }) });
		var embedSrc = '';
		var embedOk = null;
		if (a.embed && a.embed.trim()) {
			var m = a.embed.match(/src=["']([^"']+)["']/i);
			var raw = (m ? m[1] : a.embed.trim()).replace(/&amp;/g, '&');
			embedOk = /^https:\/\/(www\.)?google\.[a-z.]+\/maps\/embed\?/i.test(raw) || /^https:\/\/maps\.google\.[a-z.]+\/maps\?.*output=embed/i.test(raw);
			embedSrc = embedOk ? raw : '';
		}
		var where = a.lat && a.lng ? a.lat + ',' + a.lng : a.address;
		var src = embedSrc || (where ? 'https://maps.google.com/maps?q=' + encodeURIComponent(where) + '&z=' + a.zoom + '&output=embed' : '');
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Map', 'bigspy-ai-theme-wp') },
					el(c.TextareaControl, {
						label: __('Google Maps embed code (recommended)', 'bigspy-ai-theme-wp'),
						help: __('On Google Maps: open your place → Share → Embed a map → Copy HTML, then paste it here. The exact pin, name and reviews are shown. Leave empty to use the address below.', 'bigspy-ai-theme-wp'),
						value: a.embed,
						rows: 4,
						placeholder: '<iframe src="https://www.google.com/maps/embed?pb=…"></iframe>',
						onChange: function (v) { props.setAttributes({ embed: v }); },
						__nextHasNoMarginBottom: true
					}),
					embedOk === false ? el(c.Notice, { status: 'warning', isDismissible: false }, __('This is not a Google Maps embed code. Copy it from Share → Embed a map.', 'bigspy-ai-theme-wp')) : null,
					!embedSrc ? el(Text, Object.assign({ label: __('…or an address', 'bigspy-ai-theme-wp'), help: __('Empty = address from Customizer → Header → Contact info.', 'bigspy-ai-theme-wp') }, bind('address'))) : null,
					!embedSrc ? el('div', { className: 'bst-two' }, el(Text, Object.assign({ label: __('Latitude (optional)', 'bigspy-ai-theme-wp') }, bind('lat'))), el(Text, Object.assign({ label: __('Longitude', 'bigspy-ai-theme-wp') }, bind('lng')))) : null,
					el(Toggle, Object.assign({ label: __('Black & white map', 'bigspy-ai-theme-wp') }, bind('grayscale', true))),
					el(Range, Object.assign({ label: __('Zoom', 'bigspy-ai-theme-wp'), min: 1, max: 21 }, bind('zoom'))),
					el(Range, Object.assign({ label: __('Height (px)', 'bigspy-ai-theme-wp'), min: 150, max: 1000 }, bind('height'))),
					el(Range, Object.assign({ label: __('Corner radius (px)', 'bigspy-ai-theme-wp'), max: 60 }, bind('radius'))),
					el(Range, Object.assign({ label: __('Height on tablet (px, 0 = same)', 'bigspy-ai-theme-wp'), max: 1200, reset: 0 }, bind('heightTablet'))),
					el(Range, Object.assign({ label: __('Height on mobile (px, 0 = same)', 'bigspy-ai-theme-wp'), max: 1200, reset: 0 }, bind('heightMobile'))),
					el(Select, Object.assign({ label: __('Aspect ratio (instead of height)', 'bigspy-ai-theme-wp'), options: { '': '—', '16/9': '16:9', '21/9': '21:9', '4/3': '4:3', '1/1': '1:1', '3/4': '3:4' } }, bind('ratio'))),
					el(Toggle, Object.assign({ label: __('Load the map only after a click', 'bigspy-ai-theme-wp') }, bind('clickToLoad', true))),
					a.clickToLoad ? el(B.MediaPicker, { label: __('Placeholder image', 'bigspy-ai-theme-wp'), id: a.placeholderId, url: a.placeholderUrl, onChange: function (m) { props.setAttributes({ placeholderId: m.id || 0, placeholderUrl: m.url || '' }); } }) : null,
					el(Toggle, Object.assign({ label: __('Full width', 'bigspy-ai-theme-wp') }, bind('fullWidth', true))),
					el(Toggle, Object.assign({ label: __('Shadow', 'bigspy-ai-theme-wp') }, bind('shadow', true))),
					el(Range, Object.assign({ label: __('Border width (px)', 'bigspy-ai-theme-wp'), max: 10 }, bind('borderWidth')))
				),
				el(Panel, { title: __('Info box on the map', 'bigspy-ai-theme-wp'), initialOpen: false },
					el(Text, Object.assign({ label: __('Title (e.g. shop name)', 'bigspy-ai-theme-wp') }, bind('boxTitle'))),
					el(c.TextareaControl, { label: __('Text (address, hours, phone)', 'bigspy-ai-theme-wp'), value: a.boxText, onChange: function (v) { props.setAttributes({ boxText: v }); }, __nextHasNoMarginBottom: true }),
					el(Select, Object.assign({ label: __('Layout', 'bigspy-ai-theme-wp'), options: { left: __('Left', 'bigspy-ai-theme-wp'), right: __('Right', 'bigspy-ai-theme-wp'), side: __('Info box beside the map (left)', 'bigspy-ai-theme-wp'), 'side-right': __('Info box beside the map (right)', 'bigspy-ai-theme-wp'), top: __('Info box above the map', 'bigspy-ai-theme-wp'), bottom: __('Info box below the map', 'bigspy-ai-theme-wp') } }, bind('boxPosition'))),
					el(Toggle, Object.assign({ label: __('“Get directions” button', 'bigspy-ai-theme-wp') }, bind('directions', true))),
					el(Select, Object.assign({ label: __('Directions button', 'bigspy-ai-theme-wp'), options: { '': __('Solid', 'bigspy-ai-theme-wp'), outline: __('Outline', 'bigspy-ai-theme-wp'), link: __('Text link', 'bigspy-ai-theme-wp') } }, bind('btnStyle'))),
					el(B.ColorPanel, { title: __('Colors', 'bigspy-ai-theme-wp'), settings: [
						{ label: __('Info box background', 'bigspy-ai-theme-wp'), value: a.boxBg, onChange: function (v) { props.setAttributes({ boxBg: v || '' }); } },
						{ label: __('Info box text', 'bigspy-ai-theme-wp'), value: a.boxColor, onChange: function (v) { props.setAttributes({ boxColor: v || '' }); } },
						{ label: __('Border', 'bigspy-ai-theme-wp'), value: a.borderColor, onChange: function (v) { props.setAttributes({ borderColor: v || '' }); } }
					] })
				)
			),
			el('div', blockProps,
				(a.boxTitle || a.boxText) ? el('div', { className: 'bs-map__box' }, a.boxTitle ? el('h3', { className: 'bs-map__title' }, a.boxTitle) : null, a.boxText ? el('div', { className: 'bs-map__text' }, a.boxText) : null) : null,
				src ? el('iframe', { src: src, title: a.address, style: { pointerEvents: 'none' } }) :
					el(c.Placeholder, { icon: 'location-alt', label: __('Google Map', 'bigspy-ai-theme-wp'), instructions: __('Enter an address in the block settings (or leave empty to use the site address).', 'bigspy-ai-theme-wp') })
			)
		);
	});
	/* ================================================================ Gallery */
	register('gallery', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var pick = function (list) {
			props.setAttributes({ images: list.map(function (m) { return { id: m.id, url: (m.sizes && m.sizes.large ? m.sizes.large.url : m.url), alt: m.alt || '', caption: m.caption || '' }; }) });
		};
		var setItem = function (i, key, v) {
			var list = a.images.slice();
			list[i] = Object.assign({}, list[i]);
			list[i][key] = v;
			props.setAttributes({ images: list });
		};
		var blockProps = useBlockProps({ className: 'bs-gallery bs-gallery--' + (a.layout === 'slider' ? 'grid' : a.layout) + ' bs-gallery--hover-' + a.hover, style: { '--bs-gal-cols': a.columns, '--bs-gal-gap': a.gap + 'px', '--bs-gal-radius': a.radius + 'px' } });
		var ratio = a.layout === 'masonry' ? 'auto' : a.ratio;
		var picker = function (label) {
			return el(be.MediaUploadCheck, null, el(be.MediaUpload, {
				multiple: true, gallery: true, addToGallery: !!a.images.length, allowedTypes: ['image'],
				value: a.images.map(function (i) { return i.id; }),
				onSelect: pick,
				render: function (o) { return el(c.Button, { variant: 'secondary', onClick: o.open }, label); }
			}));
		};
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Images', 'bigspy-ai-theme-wp') },
					picker(a.images.length ? __('Edit / add images', 'bigspy-ai-theme-wp') : __('Choose images', 'bigspy-ai-theme-wp')),
					a.images.map(function (img, i) {
						return el('details', { key: img.id || i, className: 'bst-gallery-item' },
							el('summary', null, (i + 1) + '. ' + (img.alt || img.url.split('/').pop())),
							el(Text, { label: __('Alt text', 'bigspy-ai-theme-wp'), value: img.alt || '', onChange: function (v) { setItem(i, 'alt', v); } }),
							el(Text, { label: __('Caption', 'bigspy-ai-theme-wp'), value: img.caption || '', onChange: function (v) { setItem(i, 'caption', v); } }),
							el(Text, { label: __('Custom link (replaces lightbox)', 'bigspy-ai-theme-wp'), value: img.link || '', onChange: function (v) { setItem(i, 'link', v); } })
						);
					})
				),
				el(Panel, { title: __('Layout', 'bigspy-ai-theme-wp') },
					el(Select, Object.assign({ label: __('Layout', 'bigspy-ai-theme-wp'), options: { grid: __('Grid', 'bigspy-ai-theme-wp'), masonry: __('Masonry', 'bigspy-ai-theme-wp'), slider: __('Slider', 'bigspy-ai-theme-wp') } }, bind('layout'))),
					el(Range, Object.assign({ label: __('Columns – desktop', 'bigspy-ai-theme-wp'), min: 1, max: 8 }, bind('columns'))),
					el(Range, Object.assign({ label: __('Columns – tablet', 'bigspy-ai-theme-wp'), min: 1, max: 6 }, bind('columnsTablet'))),
					el(Range, Object.assign({ label: __('Columns – mobile', 'bigspy-ai-theme-wp'), min: 1, max: 4 }, bind('columnsMobile'))),
					el(Range, Object.assign({ label: __('Gap (px)', 'bigspy-ai-theme-wp'), max: 80 }, bind('gap'))),
					a.layout !== 'masonry' ? el(Select, Object.assign({ label: __('Crop ratio', 'bigspy-ai-theme-wp'), options: { auto: __('Original', 'bigspy-ai-theme-wp'), '1-1': '1:1', '4-3': '4:3', '3-2': '3:2', '16-9': '16:9', '3-4': '3:4' } }, bind('ratio'))) : null,
					el(Select, Object.assign({ label: __('Resolution', 'bigspy-ai-theme-wp'), options: { medium: __('Medium', 'bigspy-ai-theme-wp'), medium_large: __('Medium large', 'bigspy-ai-theme-wp'), large: __('Large', 'bigspy-ai-theme-wp'), full: __('Full size', 'bigspy-ai-theme-wp') } }, bind('size'))),
					el(Range, Object.assign({ label: __('Corner radius (px)', 'bigspy-ai-theme-wp'), max: 100 }, bind('radius'))),
					el(Select, Object.assign({ label: __('Hover effect', 'bigspy-ai-theme-wp'), options: { none: __('None', 'bigspy-ai-theme-wp'), zoom: __('Zoom', 'bigspy-ai-theme-wp'), lift: __('Lift', 'bigspy-ai-theme-wp'), grayscale: __('Grayscale to color', 'bigspy-ai-theme-wp'), darken: __('Darken', 'bigspy-ai-theme-wp') } }, bind('hover'))),
					el(Toggle, Object.assign({ label: __('Open in lightbox', 'bigspy-ai-theme-wp') }, bind('lightbox', true))),
					el(Toggle, Object.assign({ label: __('Show captions', 'bigspy-ai-theme-wp') }, bind('captions', true)))
				),
				a.layout === 'slider' ? el(Panel, { title: __('Slider', 'bigspy-ai-theme-wp') },
					el(Range, Object.assign({ label: __('Autoplay (seconds, 0 = off)', 'bigspy-ai-theme-wp'), max: 30 }, bind('autoplay'))),
					el(Toggle, Object.assign({ label: __('Arrows', 'bigspy-ai-theme-wp') }, bind('arrows', true))),
					el(Toggle, Object.assign({ label: __('Dots', 'bigspy-ai-theme-wp') }, bind('dots', true)))
				) : null
			),
			a.images.length ? el('div', blockProps,
				el('div', { className: 'bs-gallery__grid' },
					a.images.map(function (img, i) {
						return el('figure', { key: i, className: 'bs-gallery__item' },
							el('span', { className: 'bs-gallery__frame' + (ratio !== 'auto' ? ' bs-ratio bs-ratio--' + ratio : '') }, el('img', { className: 'bs-gallery__img', src: img.url, alt: '' })),
							a.captions && img.caption ? el('figcaption', { className: 'bs-gallery__caption' }, img.caption) : null
						);
					})
				)
			) : el('div', useBlockProps(), el(c.Placeholder, { icon: 'format-gallery', label: __('Gallery', 'bigspy-ai-theme-wp'), instructions: __('Choose images from the media library.', 'bigspy-ai-theme-wp') }, picker(__('Choose images', 'bigspy-ai-theme-wp'))))
		);
	});

	/* ================================================================ Video */
	register('video', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var yt = (a.url || '').match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
		var poster = a.posterUrl || (yt ? 'https://i.ytimg.com/vi/' + yt[1] + '/hqdefault.jpg' : '');
		var blockProps = useBlockProps({ className: 'bs-video bs-ratio bs-ratio--' + a.ratio, style: { '--bs-video-radius': a.radius + 'px' } });
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Video', 'bigspy-ai-theme-wp') },
					el(Text, Object.assign({ label: __('YouTube, Vimeo or .mp4 URL', 'bigspy-ai-theme-wp') }, bind('url'))),
					el(Text, Object.assign({ label: __('Title (accessibility)', 'bigspy-ai-theme-wp') }, bind('title'))),
					el(Select, Object.assign({ label: __('Ratio', 'bigspy-ai-theme-wp'), options: { '16-9': '16:9', '4-3': '4:3', '1-1': '1:1', '9-16': '9:16 (Shorts/Reels)', '21-9': '21:9' } }, bind('ratio'))),
					el(Range, Object.assign({ label: __('Corner radius (px)', 'bigspy-ai-theme-wp'), max: 60 }, bind('radius'))),
					el(B.MediaPicker, { label: __('Poster image (loads the player only on click – faster pages)', 'bigspy-ai-theme-wp'), id: a.posterId, url: a.posterUrl, onChange: function (m) { props.setAttributes({ posterId: m.id || 0, posterUrl: m.url || '' }); } })
				),
				el(Panel, { title: __('Playback', 'bigspy-ai-theme-wp'), initialOpen: false },
					el(Toggle, Object.assign({ label: __('Autoplay (muted)', 'bigspy-ai-theme-wp') }, bind('autoplay', true))),
					el(Toggle, Object.assign({ label: __('Muted', 'bigspy-ai-theme-wp') }, bind('muted', true))),
					el(Toggle, Object.assign({ label: __('Loop', 'bigspy-ai-theme-wp') }, bind('loop', true))),
					el(Toggle, Object.assign({ label: __('Show controls', 'bigspy-ai-theme-wp') }, bind('controls', true)))
				)
			),
			el('div', blockProps,
				a.url ? (poster ? el('span', { className: 'bs-video__poster' }, el('img', { src: poster, alt: '' }), el('span', { className: 'bs-video__play' }, el(B.Icon, { name: 'play', size: 30 }))) : el('div', { className: 'bst-video-placeholder' }, a.url))
					: el(c.Placeholder, { icon: 'video-alt3', label: __('Video', 'bigspy-ai-theme-wp'), instructions: __('Paste a YouTube, Vimeo or .mp4 URL in the block settings.', 'bigspy-ai-theme-wp') })
			)
		);
	});

	/* ================================================================ Social follow */
	var NETWORKS = { facebook: 'Facebook', instagram: 'Instagram', youtube: 'YouTube', tiktok: 'TikTok', zalo: 'Zalo (link or phone)', messenger: 'Messenger', whatsapp: 'WhatsApp', x: 'X (Twitter)', linkedin: 'LinkedIn', pinterest: 'Pinterest', mail: 'Email', phone: 'Phone', telegram: 'Telegram', threads: 'Threads', github: 'GitHub', discord: 'Discord', shopee: 'Shopee', lazada: 'Lazada', maps: 'Google Maps', website: 'Website' };
	var NET_ICON = { maps: 'pin', website: 'globe' };
	register('social', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var set = Object.keys(NETWORKS).filter(function (k) { return a[k]; });
		var blockProps = useBlockProps({
			className: 'bs-follow bs-follow--' + a.style + ' bs-follow--' + a.shape + ' bs-follow--align-' + a.align + (a.brand ? ' is-brand' : '') + (a.layout ? ' bs-follow--' + a.layout : '') + (a.showText ? ' has-text' : '') + (a.hover ? ' bs-follow--hover-' + a.hover : ''),
			style: styleVars({ '--bs-follow-size': a.size + 'px', '--bs-follow-gap': a.gap + 'px', '--bs-follow-color': a.color, '--bs-follow-bg': a.bgColor, '--bs-follow-bc': a.borderColor })
		});
		var custom = a.custom || [];
		var setCustom = function (i, k, v) { var n = custom.slice(); n[i] = Object.assign({}, n[i]); n[i][k] = v; props.setAttributes({ custom: n }); };
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Profiles', 'bigspy-ai-theme-wp') },
					Object.keys(NETWORKS).map(function (k) { return el(Text, Object.assign({ key: k, label: NETWORKS[k] }, bind(k))); })
				),
				el(Panel, { title: __('Custom links', 'bigspy-ai-theme-wp'), initialOpen: false },
					custom.map(function (it, i) {
						return el('div', { key: i, className: 'bst-il-item-panel' },
							el(Text, { label: __('Label', 'bigspy-ai-theme-wp'), value: it.label || '', onChange: function (v) { setCustom(i, 'label', v); } }),
							el(Text, { label: __('Link', 'bigspy-ai-theme-wp'), value: it.url || '', placeholder: 'https://', onChange: function (v) { setCustom(i, 'url', v); } }),
							el(Text, { label: __('Icon name', 'bigspy-ai-theme-wp'), value: it.icon || '', placeholder: 'link', onChange: function (v) { setCustom(i, 'icon', v); } }),
							el(c.ColorPalette, { value: it.color || undefined, onChange: function (v) { setCustom(i, 'color', v || ''); }, clearable: true }),
							el(c.Button, { variant: 'link', isDestructive: true, onClick: function () { props.setAttributes({ custom: custom.filter(function (x, j) { return j !== i; }) }); } }, __('Remove', 'bigspy-ai-theme-wp'))
						);
					}),
					el(c.Button, { variant: 'secondary', icon: 'plus', onClick: function () { props.setAttributes({ custom: custom.concat([{ label: '', url: '', icon: 'link', color: '' }]) }); } }, __('Add custom link', 'bigspy-ai-theme-wp'))
				),
				el(Panel, { title: __('Layout & effects', 'bigspy-ai-theme-wp'), initialOpen: false },
					el(Select, Object.assign({ label: __('Layout', 'bigspy-ai-theme-wp'), options: { '': __('Row', 'bigspy-ai-theme-wp'), grid: __('Grid', 'bigspy-ai-theme-wp'), vertical: __('Vertical list', 'bigspy-ai-theme-wp') } }, bind('layout'))),
					el(Toggle, Object.assign({ label: __('Show network name next to the icon', 'bigspy-ai-theme-wp') }, bind('showText', true))),
					el(Select, Object.assign({ label: __('Hover effect', 'bigspy-ai-theme-wp'), options: { '': __('Lift a little', 'bigspy-ai-theme-wp'), lift: __('Lift with shadow', 'bigspy-ai-theme-wp'), color: __('Change color', 'bigspy-ai-theme-wp'), rotate: __('Spin', 'bigspy-ai-theme-wp'), none: __('None', 'bigspy-ai-theme-wp') } }, bind('hover'))),
					el(Range, Object.assign({ label: __('Icon size (px, 0 = automatic)', 'bigspy-ai-theme-wp'), max: 64, reset: 0 }, bind('iconSize'))),
					el(Toggle, Object.assign({ label: __('Tooltip with the name on hover', 'bigspy-ai-theme-wp') }, bind('tooltip', true))),
					el(Select, Object.assign({ label: __('Align on mobile', 'bigspy-ai-theme-wp'), options: { '': __('Same as desktop', 'bigspy-ai-theme-wp'), left: __('Left', 'bigspy-ai-theme-wp'), center: __('Center', 'bigspy-ai-theme-wp'), right: __('Right', 'bigspy-ai-theme-wp') } }, bind('alignMobile'))),
					el(Range, Object.assign({ label: __('Gap on mobile (px, 0 = same)', 'bigspy-ai-theme-wp'), max: 40, reset: 0 }, bind('gapMobile'))),
					el(B.ColorPanel, { title: __('Box colors', 'bigspy-ai-theme-wp'), settings: [
						{ label: __('Background', 'bigspy-ai-theme-wp'), value: a.bgColor, onChange: function (v) { props.setAttributes({ bgColor: v || '' }); } },
						{ label: __('Border', 'bigspy-ai-theme-wp'), value: a.borderColor, onChange: function (v) { props.setAttributes({ borderColor: v || '' }); } }
					] })
				),
				el(Panel, { title: __('Style', 'bigspy-ai-theme-wp') },
					el(Text, Object.assign({ label: __('Label before icons (optional)', 'bigspy-ai-theme-wp') }, bind('label'))),
					el(Select, Object.assign({ label: __('Style', 'bigspy-ai-theme-wp'), options: { fill: __('Filled', 'bigspy-ai-theme-wp'), outline: __('Outline', 'bigspy-ai-theme-wp'), plain: __('Icon only', 'bigspy-ai-theme-wp') } }, bind('style'))),
					el(Select, Object.assign({ label: __('Shape', 'bigspy-ai-theme-wp'), options: { circle: __('Circle', 'bigspy-ai-theme-wp'), rounded: __('Rounded', 'bigspy-ai-theme-wp'), square: __('Square', 'bigspy-ai-theme-wp') } }, bind('shape'))),
					el(Range, Object.assign({ label: __('Size (px)', 'bigspy-ai-theme-wp'), min: 24, max: 96 }, bind('size'))),
					el(Range, Object.assign({ label: __('Gap (px)', 'bigspy-ai-theme-wp'), max: 40 }, bind('gap'))),
					el(Select, Object.assign({ label: __('Align', 'bigspy-ai-theme-wp'), options: ALIGN3 }, bind('align'))),
					el(Toggle, Object.assign({ label: __('Brand colors', 'bigspy-ai-theme-wp') }, bind('brand', true))),
					!a.brand ? el(B.ColorPanel, { title: __('Icon color', 'bigspy-ai-theme-wp'), settings: [{ label: __('Color', 'bigspy-ai-theme-wp'), value: a.color, onChange: function (v) { props.setAttributes({ color: v || '' }); } }] }) : null
				)
			),
			el('div', blockProps,
				a.label ? el('span', { className: 'bs-follow__label' }, a.label) : null,
				set.length || custom.length ? el('div', { className: 'bs-follow__icons' }, set.map(function (k) {
					return el('span', { key: k, className: 'bs-follow__link bs-follow__link--' + k }, el(B.Icon, { name: NET_ICON[k] || k, size: a.iconSize || Math.round(a.size * 0.48) }), a.showText ? el('span', { className: 'bs-follow__text' }, NETWORKS[k].replace(/ \(.*\)$/, '')) : null);
				}).concat(custom.filter(function (it) { return it.url; }).map(function (it, i) {
					return el('span', { key: 'c' + i, className: 'bs-follow__link', style: it.color ? { '--c': it.color } : undefined }, el(B.Icon, { name: it.icon || 'link', size: a.iconSize || Math.round(a.size * 0.48) }), a.showText ? el('span', { className: 'bs-follow__text' }, it.label) : null);
				}))) : el('em', null, __('Add profile links in the block settings.', 'bigspy-ai-theme-wp'))
			)
		);
	});
	/* ================================================================ Icon list */
	function IconDropdown(props) {
		return el(c.Dropdown, {
			className: 'bst-icon-dropdown',
			contentClassName: 'bst-icon-dropdown__content',
			popoverProps: { placement: 'bottom-start' },
			renderToggle: function (o) {
				return el('button', { type: 'button', className: 'bs-icon-list__icon bst-icon-toggle', onClick: o.onToggle, 'aria-expanded': o.isOpen, title: __('Change icon', 'bigspy-ai-theme-wp') }, props.value ? el(B.Icon, { name: props.value, size: props.size }) : el('span', { className: 'bst-icon-toggle__empty' }, '+'));
			},
			renderContent: function () {
				return el('div', { style: { padding: 8, width: 260 } }, el(B.IconPicker, { value: props.value, onChange: props.onChange }));
			}
		});
	}

	register('icon-list', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var items = a.items || [];
		var setItem = function (i, key, v) {
			var list = items.slice();
			list[i] = Object.assign({}, list[i]);
			list[i][key] = v;
			props.setAttributes({ items: list });
		};
		var remove = function (i) {
			props.setAttributes({ items: items.filter(function (x, j) { return j !== i; }) });
		};
		var add = function (after) {
			var list = items.slice();
			var icon = items.length ? items[items.length - 1].icon : 'check';
			list.splice(after + 1, 0, { icon: icon, text: '', link: '' });
			props.setAttributes({ items: list });
		};
		// The item being edited, so the toolbar link button edits that item's link.
		var active = useState(-1);
		var linkOpen = useState(false);
		var current = active[0] > -1 && active[0] < items.length ? items[active[0]] : null;
		var LinkUI = be.LinkControl || be.__experimentalLinkControl;
		var linkButton = current ? el(c.ToolbarGroup, null,
			el(c.ToolbarButton, {
				icon: 'admin-links',
				label: current.link ? __('Item link: ', 'bigspy-ai-theme-wp') + current.link : __('Link this item', 'bigspy-ai-theme-wp'),
				isPressed: !!current.link,
				onClick: function () { linkOpen[1](!linkOpen[0]); }
			}),
			linkOpen[0] ? el(c.Popover, { placement: 'bottom', onClose: function () { linkOpen[1](false); }, focusOnMount: 'firstElement' },
				LinkUI ? el(LinkUI, {
					value: { url: current.link || '' },
					forceIsEditingLink: !current.link,
					onChange: function (v) { setItem(active[0], 'link', (v && v.url) || ''); },
					onRemove: function () { setItem(active[0], 'link', ''); linkOpen[1](false); },
					settings: []
				}) : el('div', { style: { padding: 12, width: 280 } }, el(c.TextControl, { label: __('Link', 'bigspy-ai-theme-wp'), value: current.link || '', placeholder: 'https://', onChange: function (v) { setItem(active[0], 'link', v); }, __nextHasNoMarginBottom: true }))
			) : null
		) : null;
		var blockProps = useBlockProps({
			className: 'bs-icon-list bs-icon-list--' + a.layout + ' bs-icon-list--align-' + a.align + (a.divider ? ' has-divider' : '') + (a.iconBg ? ' has-icon-bg' : '') + (a.iconShape ? ' bs-icon-list--shape-' + a.iconShape : '') + (a.iconAlign === 'center' ? ' bs-icon-list--icon-center' : '') + (a.numbered ? ' is-numbered' : '') + (a.dividerStyle ? ' bs-icon-list--div-' + a.dividerStyle : '') + (a.separator && a.layout === 'inline' ? ' has-separator' : ''),
			style: styleVars({ '--bs-il-size': a.iconSize + 'px', '--bs-il-color': a.iconColor, '--bs-il-gap': a.gap + 'px', '--bs-il-cols': a.columns, '--bs-il-text': a.textSize ? a.textSize + 'px' : '', '--bs-il-colgap': a.colGap ? a.colGap + 'px' : '', '--bs-il-dc': a.dividerColor, '--bs-il-hover': a.linkHover, '--bs-il-sub': a.subColor, '--bs-il-sep': a.separator && a.layout === 'inline' ? '"' + a.separator.replace(/["\\<>]/g, '').slice(0, 3) + '"' : '' })
		});
		return el(Fragment, null,
			props.isSelected ? el(be.BlockControls, null, linkButton) : null,
			el(Inspector, null,
				el(Panel, { title: __('List', 'bigspy-ai-theme-wp') },
					el(Select, Object.assign({ label: __('Layout', 'bigspy-ai-theme-wp'), options: { vertical: __('Vertical', 'bigspy-ai-theme-wp'), inline: __('Inline (one line)', 'bigspy-ai-theme-wp'), columns: __('Columns', 'bigspy-ai-theme-wp') } }, bind('layout'))),
					a.layout === 'columns' ? el(Range, Object.assign({ label: __('Columns', 'bigspy-ai-theme-wp'), min: 1, max: 4 }, bind('columns'))) : null,
					el(Select, Object.assign({ label: __('Align', 'bigspy-ai-theme-wp'), options: ALIGN3 }, bind('align'))),
					el(Range, Object.assign({ label: __('Space between items (px)', 'bigspy-ai-theme-wp'), max: 60 }, bind('gap'))),
					el(Range, Object.assign({ label: __('Icon size (px)', 'bigspy-ai-theme-wp'), min: 10, max: 64 }, bind('iconSize'))),
					el(Range, Object.assign({ label: __('Text size (px, 0 = default)', 'bigspy-ai-theme-wp'), max: 40 }, bind('textSize'))),
					el(Toggle, Object.assign({ label: __('Icon in a soft circle', 'bigspy-ai-theme-wp') }, bind('iconBg', true))),
					el(Toggle, Object.assign({ label: __('Divider between items', 'bigspy-ai-theme-wp') }, bind('divider', true))),
					a.divider ? el(Select, Object.assign({ label: __('Divider style', 'bigspy-ai-theme-wp'), options: { '': __('Solid', 'bigspy-ai-theme-wp'), dashed: __('Dashed', 'bigspy-ai-theme-wp'), dotted: __('Dotted', 'bigspy-ai-theme-wp') } }, bind('dividerStyle'))) : null
				),
				el(Panel, { title: __('Icons & layout', 'bigspy-ai-theme-wp'), initialOpen: false },
					el(Select, Object.assign({ label: __('Icon shape', 'bigspy-ai-theme-wp'), options: { '': __('Plain (or soft circle above)', 'bigspy-ai-theme-wp'), circle: __('Filled circle', 'bigspy-ai-theme-wp'), square: __('Filled square', 'bigspy-ai-theme-wp') } }, bind('iconShape'))),
					el(Select, Object.assign({ label: __('Icon position', 'bigspy-ai-theme-wp'), options: { '': __('With the first line', 'bigspy-ai-theme-wp'), center: __('Vertically centered', 'bigspy-ai-theme-wp') } }, bind('iconAlign'))),
					el(Toggle, Object.assign({ label: __('Number the items instead of icons', 'bigspy-ai-theme-wp') }, bind('numbered', true))),
					a.layout === 'columns' ? el(Range, Object.assign({ label: __('Columns on tablet (0 = same)', 'bigspy-ai-theme-wp'), max: 4, reset: 0 }, bind('columnsTablet'))) : null,
					a.layout === 'columns' ? el(Range, Object.assign({ label: __('Columns on mobile (0 = 1)', 'bigspy-ai-theme-wp'), max: 4, reset: 0 }, bind('columnsMobile'))) : null,
					a.layout !== 'vertical' ? el(Range, Object.assign({ label: __('Space between columns (px, 0 = default)', 'bigspy-ai-theme-wp'), max: 120, reset: 0 }, bind('colGap'))) : null,
					a.layout === 'inline' ? el(Text, Object.assign({ label: __('Separator between items (e.g. • or |)', 'bigspy-ai-theme-wp') }, bind('separator'))) : null
				),
				el(B.ColorPanel, { title: __('Colors', 'bigspy-ai-theme-wp'), settings: [
					{ label: __('Icon', 'bigspy-ai-theme-wp'), value: a.iconColor, onChange: function (v) { props.setAttributes({ iconColor: v || '' }); } },
					{ label: __('Second line', 'bigspy-ai-theme-wp'), value: a.subColor, onChange: function (v) { props.setAttributes({ subColor: v || '' }); } },
					{ label: __('Link hover', 'bigspy-ai-theme-wp'), value: a.linkHover, onChange: function (v) { props.setAttributes({ linkHover: v || '' }); } },
					{ label: __('Divider', 'bigspy-ai-theme-wp'), value: a.dividerColor, onChange: function (v) { props.setAttributes({ dividerColor: v || '' }); } }
				] }),
				el(Panel, { title: __('Items', 'bigspy-ai-theme-wp'), initialOpen: false },
					items.map(function (it, i) {
						return el('div', { key: i, className: 'bst-il-item-panel' },
							el('strong', null, (i + 1) + '. ' + (String(it.text || '').replace(/<[^>]+>/g, '').slice(0, 30) || __('(empty)', 'bigspy-ai-theme-wp'))),
							el(Text, { label: __('Link', 'bigspy-ai-theme-wp'), value: it.link || '', placeholder: 'https://', onChange: function (v) { setItem(i, 'link', v); } }),
							el(Text, { label: __('Second line (optional)', 'bigspy-ai-theme-wp'), value: it.sub || '', onChange: function (v) { setItem(i, 'sub', v); } }),
							el(Text, { label: __('Badge (optional)', 'bigspy-ai-theme-wp'), value: it.badge || '', onChange: function (v) { setItem(i, 'badge', v); } }),
							el(c.ColorPalette, { value: it.color || undefined, onChange: function (v) { setItem(i, 'color', v || ''); }, clearable: true })
						);
					})
				)
			),
			el('ul', blockProps,
				items.map(function (it, i) {
					return el('li', { key: i, className: 'bs-icon-list__item bst-il-item' + (it.link ? ' has-link' : '') + (i === active[0] && props.isSelected ? ' is-active' : ''), onFocus: function () { if (active[0] !== i) { active[1](i); linkOpen[1](false); } } },
						a.numbered ? el('span', { className: 'bs-icon-list__icon bs-icon-list__num', style: it.color ? { '--bs-il-color': it.color } : undefined }, i + 1) : (it.icon || props.isSelected ? el('span', { style: it.color ? { '--bs-il-color': it.color, display: 'contents' } : { display: 'contents' } }, el(IconDropdown, { value: it.icon, size: a.iconSize, onChange: function (v) { setItem(i, 'icon', v); } })) : null),
						el(RichText, {
							tagName: 'span', className: 'bs-icon-list__text', value: it.text, placeholder: __('List item…', 'bigspy-ai-theme-wp'),
							allowedFormats: ['core/bold', 'core/italic', 'core/link'],
							onChange: function (v) { setItem(i, 'text', v); },
							onSplit: undefined,
							__unstableOnSplitAtEnd: function () { add(i); },
							onRemove: function () { remove(i); }
						}),
						it.badge ? el('span', { className: 'bs-icon-list__badge' }, it.badge) : null,
						it.sub ? el('span', { className: 'bs-icon-list__sub bst-il-sub' }, it.sub) : null,
						props.isSelected && it.link ? el('span', { className: 'bst-il-linkmark', title: it.link }, el(c.Dashicon, { icon: 'admin-links', size: 14 })) : null,
						props.isSelected ? el('button', { type: 'button', className: 'bst-il-remove', onClick: function () { remove(i); }, 'aria-label': __('Remove item', 'bigspy-ai-theme-wp') }, '×') : null
					);
				}),
				props.isSelected ? el('li', { className: 'bst-il-add' }, el(c.Button, { variant: 'secondary', size: 'small', icon: 'plus', onClick: function () { add(items.length - 1); } }, __('Add item', 'bigspy-ai-theme-wp'))) : null
			)
		);
	});

	/* ================================================================ Image box */
	register('image-box', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var setImage = function (m) { props.setAttributes({ imageId: m.id || 0, imageUrl: (m.sizes && m.sizes.large ? m.sizes.large.url : m.url) || '', alt: a.alt || m.alt || '' }); };
		var blockProps = useBlockProps({
			className: 'bs-image-box bs-image-box--' + a.layout + ' bs-image-box--align-' + a.align + ' bs-image-box--hover-' + a.hover + (a.card ? ' is-card' : ''),
			style: { '--bs-ib-radius': a.radius + 'px', '--bs-ib-img-w': a.imageWidth + '%' }
		});
		return el(Fragment, null,
			el(be.BlockControls, null, el(c.ToolbarGroup, null,
				el(be.MediaReplaceFlow, { mediaId: a.imageId, mediaURL: a.imageUrl, allowedTypes: ['image'], accept: 'image/*', onSelect: setImage, name: a.imageUrl ? __('Replace image', 'bigspy-ai-theme-wp') : __('Add image', 'bigspy-ai-theme-wp') })
			)),
			el(Inspector, null,
				el(Panel, { title: __('Image box', 'bigspy-ai-theme-wp') },
					el(B.MediaPicker, { id: a.imageId, url: a.imageUrl, onChange: setImage }),
					el(Text, Object.assign({ label: __('Alt text', 'bigspy-ai-theme-wp') }, bind('alt'))),
					el(Select, Object.assign({ label: __('Layout', 'bigspy-ai-theme-wp'), options: { top: __('Image on top', 'bigspy-ai-theme-wp'), left: __('Image left', 'bigspy-ai-theme-wp'), right: __('Image right', 'bigspy-ai-theme-wp'), overlay: __('Text over image', 'bigspy-ai-theme-wp') } }, bind('layout'))),
					a.layout === 'left' || a.layout === 'right' ? el(Range, Object.assign({ label: __('Image width (%)', 'bigspy-ai-theme-wp'), min: 15, max: 70 }, bind('imageWidth'))) : null,
					el(Select, Object.assign({ label: __('Image ratio', 'bigspy-ai-theme-wp'), options: { auto: __('Original', 'bigspy-ai-theme-wp'), '1-1': '1:1', '4-3': '4:3', '3-2': '3:2', '16-9': '16:9', '3-4': '3:4' } }, bind('ratio'))),
					el(Select, Object.assign({ label: __('Text align', 'bigspy-ai-theme-wp'), options: { left: __('Left', 'bigspy-ai-theme-wp'), center: __('Center', 'bigspy-ai-theme-wp') } }, bind('align'))),
					el(Select, Object.assign({ label: __('Title tag', 'bigspy-ai-theme-wp'), options: { h2: 'H2', h3: 'H3', h4: 'H4', p: __('Paragraph', 'bigspy-ai-theme-wp') } }, bind('titleTag'))),
					el(Range, Object.assign({ label: __('Corner radius (px)', 'bigspy-ai-theme-wp'), max: 60 }, bind('radius'))),
					el(Select, Object.assign({ label: __('Hover effect', 'bigspy-ai-theme-wp'), options: { none: __('None', 'bigspy-ai-theme-wp'), zoom: __('Zoom image', 'bigspy-ai-theme-wp'), lift: __('Lift card', 'bigspy-ai-theme-wp') } }, bind('hover'))),
					el(Toggle, Object.assign({ label: __('Card style (background + shadow)', 'bigspy-ai-theme-wp') }, bind('card', true)))
				),
				el(Panel, { title: __('Link', 'bigspy-ai-theme-wp') },
					el(Text, Object.assign({ label: __('Link (URL)', 'bigspy-ai-theme-wp') }, bind('link'))),
					el(Text, Object.assign({ label: __('"Read more" text (optional)', 'bigspy-ai-theme-wp') }, bind('linkText'))),
					a.link ? el(Toggle, Object.assign({ label: __('Open in new tab', 'bigspy-ai-theme-wp') }, bind('newTab', true))) : null
				)
			),
			el('div', blockProps,
				a.imageUrl ? el('div', { className: 'bs-image-box__media' + (a.ratio !== 'auto' ? ' bs-ratio bs-ratio--' + a.ratio : '') }, el('img', { className: 'bs-image-box__img', src: a.imageUrl, alt: '' }))
					: el(be.MediaPlaceholder, { icon: 'format-image', labels: { title: __('Image', 'bigspy-ai-theme-wp') }, accept: 'image/*', allowedTypes: ['image'], onSelect: setImage }),
				el('div', { className: 'bs-image-box__body' },
					el(RichText, { tagName: a.titleTag === 'p' ? 'p' : a.titleTag, className: 'bs-image-box__title', value: a.title, placeholder: __('Title', 'bigspy-ai-theme-wp'), onChange: function (v) { props.setAttributes({ title: v }); } }),
					el(RichText, { tagName: 'div', className: 'bs-image-box__text', value: a.text, placeholder: __('Short description…', 'bigspy-ai-theme-wp'), onChange: function (v) { props.setAttributes({ text: v }); } }),
					a.link && a.linkText ? el('span', { className: 'bs-image-box__more' }, a.linkText, el(B.Icon, { name: 'arrow-right', size: 16 })) : null
				)
			)
		);
	});

	/* ================================================================ Message box */
	register('alert', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var ICONS = { info: 'lightbulb', success: 'check', warning: 'shield', error: 'close', custom: 'message' };
		var blockProps = useBlockProps({
			className: 'bs-alert bs-alert--' + a.type + ' bs-alert--' + a.style,
			style: styleVars({ '--bs-alert-bg': a.bgColor, '--bs-alert-color': a.textColor, '--bs-alert-accent': a.accent, '--bs-alert-radius': a.radius >= 0 ? a.radius + 'px' : '', '--bs-alert-bw': a.borderWidth >= 0 ? a.borderWidth + 'px' : '', '--bs-alert-is': a.iconSize > 0 ? a.iconSize + 'px' : '' })
		});
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Message box', 'bigspy-ai-theme-wp') },
					el(Select, Object.assign({ label: __('Type', 'bigspy-ai-theme-wp'), options: { info: __('Info', 'bigspy-ai-theme-wp'), success: __('Success', 'bigspy-ai-theme-wp'), warning: __('Warning', 'bigspy-ai-theme-wp'), error: __('Error', 'bigspy-ai-theme-wp'), custom: __('Custom colors', 'bigspy-ai-theme-wp') } }, bind('type'))),
					el(Select, Object.assign({ label: __('Style', 'bigspy-ai-theme-wp'), options: { soft: __('Soft background', 'bigspy-ai-theme-wp'), solid: __('Solid', 'bigspy-ai-theme-wp'), outline: __('Outline', 'bigspy-ai-theme-wp'), 'left-bar': __('Left bar', 'bigspy-ai-theme-wp'), gradient: __('Gradient', 'bigspy-ai-theme-wp'), glass: __('Frosted glass', 'bigspy-ai-theme-wp'), bar: __('Full-width bar', 'bigspy-ai-theme-wp'), toast: __('Corner toast (floating)', 'bigspy-ai-theme-wp') } }, bind('style'))),
					a.style === 'toast' ? el(Select, Object.assign({ label: __('Toast position', 'bigspy-ai-theme-wp'), options: { 'bottom-right': __('Bottom right', 'bigspy-ai-theme-wp'), 'bottom-left': __('Bottom left', 'bigspy-ai-theme-wp'), 'top-right': __('Top right', 'bigspy-ai-theme-wp'), 'top-left': __('Top left', 'bigspy-ai-theme-wp') } }, bind('toastPos'))) : null,
					el(Toggle, Object.assign({ label: __('Show icon', 'bigspy-ai-theme-wp') }, bind('showIcon', true))),
					a.showIcon ? el(Text, Object.assign({ label: __('Icon name (empty = by type)', 'bigspy-ai-theme-wp') }, bind('icon'))) : null,
					a.showIcon ? el(Range, Object.assign({ label: __('Icon size (px, 0 = default)', 'bigspy-ai-theme-wp'), max: 64, reset: 0 }, bind('iconSize'))) : null,
					el(Select, Object.assign({ label: __('Title tag', 'bigspy-ai-theme-wp'), options: { p: 'p', h2: 'H2', h3: 'H3', h4: 'H4', h5: 'H5', strong: 'strong' } }, bind('titleTag'))),
					el(Toggle, Object.assign({ label: __('Visitors can close it', 'bigspy-ai-theme-wp') }, bind('dismiss', true))),
					a.dismiss ? el(Range, Object.assign({ label: __('Stay closed for (days, 0 = until reload)', 'bigspy-ai-theme-wp'), max: 365, reset: 0 }, bind('rememberDays'))) : null
				),
				el(Panel, { title: __('Button & shape', 'bigspy-ai-theme-wp'), initialOpen: false },
					el(Text, Object.assign({ label: __('Button text (optional)', 'bigspy-ai-theme-wp') }, bind('btnText'))),
					a.btnText ? el(Text, Object.assign({ label: __('Button link', 'bigspy-ai-theme-wp') }, bind('btnUrl'))) : null,
					el(Range, Object.assign({ label: __('Corner radius (px, -1 = default)', 'bigspy-ai-theme-wp'), min: -1, max: 60, reset: -1 }, bind('radius'))),
					el(Range, Object.assign({ label: __('Border width (px, -1 = default)', 'bigspy-ai-theme-wp'), min: -1, max: 10, reset: -1 }, bind('borderWidth')))
				),
				a.type === 'custom' ? el(B.ColorPanel, { title: __('Colors', 'bigspy-ai-theme-wp'), settings: [
					{ label: __('Background', 'bigspy-ai-theme-wp'), value: a.bgColor, onChange: function (v) { props.setAttributes({ bgColor: v || '' }); } },
					{ label: __('Text', 'bigspy-ai-theme-wp'), value: a.textColor, onChange: function (v) { props.setAttributes({ textColor: v || '' }); } },
					{ label: __('Accent (icon, border)', 'bigspy-ai-theme-wp'), value: a.accent, onChange: function (v) { props.setAttributes({ accent: v || '' }); } }
				] }) : null
			),
			el('div', blockProps,
				a.showIcon ? el('span', { className: 'bs-alert__icon' }, el(B.Icon, { name: a.icon || ICONS[a.type] || 'message', size: 22 })) : null,
				el('div', { className: 'bs-alert__body' },
					el(RichText, { tagName: 'p', className: 'bs-alert__title', value: a.title, placeholder: __('Title (optional)', 'bigspy-ai-theme-wp'), onChange: function (v) { props.setAttributes({ title: v }); } }),
					el(RichText, { tagName: 'div', className: 'bs-alert__text', value: a.text, placeholder: __('Message…', 'bigspy-ai-theme-wp'), onChange: function (v) { props.setAttributes({ text: v }); } }),
					a.btnText ? el('span', { className: 'bs-alert__btn' }, a.btnText) : null
				),
				a.dismiss ? el('span', { className: 'bs-alert__close' }, el(B.Icon, { name: 'close', size: 16 })) : null
			)
		);
	});

	/* ================================================================ Progress bars */
	register('progress', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var items = a.items || [];
		var setItem = function (i, key, v) {
			var list = items.slice();
			list[i] = Object.assign({}, list[i]);
			list[i][key] = v;
			props.setAttributes({ items: list });
		};
		var plain = !a.layout || a.layout === 'bar';
		var blockProps = useBlockProps(plain ? {
			className: 'bs-progress is-visible' + (a.striped ? ' is-striped' : '') + (a.labelInside ? ' has-label-inside' : '') + (a.labelBelow ? ' has-label-below' : ''),
			style: styleVars({ '--bs-pg-h': a.height + 'px', '--bs-pg-radius': a.radius + 'px', '--bs-pg-color': a.color, '--bs-pg-track': a.track, '--bs-pg-color2': a.color2 })
		} : { className: 'bst-ssr-preview' });
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Bars', 'bigspy-ai-theme-wp') },
					items.map(function (it, i) {
						return el('div', { key: i, className: 'bst-progress-row' },
							el(Text, { label: __('Label', 'bigspy-ai-theme-wp'), value: it.label || '', onChange: function (v) { setItem(i, 'label', v); } }),
							el(Range, { label: (it.label || __('Bar', 'bigspy-ai-theme-wp') + ' ' + (i + 1)) + ' (' + (a.suffix || '') + ')', min: 0, max: a.max > 0 ? a.max : 100, value: it.value, onChange: function (v) { setItem(i, 'value', v); } }),
							el(c.ColorPalette, { value: it.color || undefined, onChange: function (v) { setItem(i, 'color', v || ''); }, clearable: true, disableCustomColors: false }),
							el(c.Button, { variant: 'link', isDestructive: true, onClick: function () { props.setAttributes({ items: items.filter(function (x, j) { return j !== i; }) }); } }, __('Remove', 'bigspy-ai-theme-wp'))
						);
					}),
					el(c.Button, { variant: 'secondary', icon: 'plus', onClick: function () { props.setAttributes({ items: items.concat([{ label: __('New bar', 'bigspy-ai-theme-wp'), value: 80, color: '' }]) }); } }, __('Add bar', 'bigspy-ai-theme-wp'))
				),
				el(Panel, { title: __('Style', 'bigspy-ai-theme-wp') },
					el(Select, Object.assign({ label: __('Layout', 'bigspy-ai-theme-wp'), options: { bar: __('Bar', 'bigspy-ai-theme-wp'), circle: __('Circle', 'bigspy-ai-theme-wp'), semi: __('Half circle', 'bigspy-ai-theme-wp'), steps: __('Steps', 'bigspy-ai-theme-wp'), dashed: __('Dashed bar', 'bigspy-ai-theme-wp') } }, bind('layout'))),
					a.layout === 'steps' ? el(Range, Object.assign({ label: __('Number of steps', 'bigspy-ai-theme-wp'), min: 2, max: 30 }, bind('steps'))) : null,
					a.layout === 'circle' || a.layout === 'semi' ? el(Range, Object.assign({ label: __('Circle size (px)', 'bigspy-ai-theme-wp'), min: 50, max: 400 }, bind('circleSize'))) : null,
					el(Range, Object.assign({ label: __('Maximum value', 'bigspy-ai-theme-wp'), min: 1, max: 1000 }, bind('max'))),
					el(Text, Object.assign({ label: __('Value suffix (%, /10, pts…)', 'bigspy-ai-theme-wp') }, bind('suffix'))),
					el(Range, Object.assign({ label: __('Bar height (px)', 'bigspy-ai-theme-wp'), min: 2, max: 60 }, bind('height'))),
					el(Range, Object.assign({ label: __('Corner radius (px)', 'bigspy-ai-theme-wp'), max: 60 }, { value: Math.min(a.radius, 60), onChange: function (v) { props.setAttributes({ radius: v }); } })),
					el(Toggle, Object.assign({ label: __('Show percentage', 'bigspy-ai-theme-wp') }, bind('showValue', true))),
					el(Toggle, Object.assign({ label: __('Label inside the bar', 'bigspy-ai-theme-wp') }, bind('labelInside', true))),
					el(Toggle, Object.assign({ label: __('Striped', 'bigspy-ai-theme-wp') }, bind('striped', true))),
					el(Toggle, Object.assign({ label: __('Label below the bar', 'bigspy-ai-theme-wp') }, bind('labelBelow', true))),
					el(Toggle, Object.assign({ label: __('Animate when scrolled into view', 'bigspy-ai-theme-wp') }, bind('animate', true))),
					a.animate ? el(Range, Object.assign({ label: __('Animation time (ms, 0 = default)', 'bigspy-ai-theme-wp'), max: 10000, step: 100, reset: 0 }, bind('duration'))) : null
				),
				el(B.ColorPanel, { title: __('Colors', 'bigspy-ai-theme-wp'), settings: [
					{ label: __('Bar', 'bigspy-ai-theme-wp'), value: a.color, onChange: function (v) { props.setAttributes({ color: v || '' }); } },
					{ label: __('Gradient end (optional)', 'bigspy-ai-theme-wp'), value: a.color2, onChange: function (v) { props.setAttributes({ color2: v || '' }); } },
					{ label: __('Track', 'bigspy-ai-theme-wp'), value: a.track, onChange: function (v) { props.setAttributes({ track: v || '' }); } }
				] })
			),
			!plain ? el('div', blockProps, el(SSR, { block: 'bst/progress', attributes: Object.assign({}, a, { animate: false }), httpMethod: 'POST' })) : el('div', blockProps,
				items.map(function (it, i) {
					return el('div', { key: i, className: 'bs-progress__item' },
						el('div', { className: 'bs-progress__head' },
							el(RichText, { tagName: 'span', className: 'bs-progress__label', value: it.label, allowedFormats: [], placeholder: __('Label', 'bigspy-ai-theme-wp'), onChange: function (v) { setItem(i, 'label', v); } }),
							a.showValue ? el('span', { className: 'bs-progress__value' }, it.value + (a.suffix === undefined ? '%' : a.suffix)) : null
						),
						el('div', { className: 'bs-progress__track' }, el('div', { className: 'bs-progress__fill', style: styleVars({ '--v': Math.min(100, it.value / (a.max > 0 ? a.max : 100) * 100) + '%', '--bs-pg-color': it.color }) }))
					);
				})
			)
		);
	});

	/* ================================================================ Star rating */
	register('star-rating', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var hover = wp.element.useState(null);
		var shown = hover[0] !== null ? hover[0] : a.rating;
		var T = 'bigspy-ai-theme-wp';
		var SHAPES = {
			'': 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z',
			heart: 'M12 20.5s-7.4-4.5-9.3-9.1C1.3 8 3.4 4.3 7 4.3c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.6 0 5.7 3.7 4.3 7.1-1.9 4.6-9.3 9.1-9.3 9.1z',
			thumb: 'M2.5 10h3.5v10.5H2.5zM8 20.5h9.3a2 2 0 0 0 2-1.6l1.4-6.9A2 2 0 0 0 18.7 9.5h-5.2l.8-3.9a1.9 1.9 0 0 0-3.4-1.5L8 9.6z',
			dot: 'M12 4.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 1 0 0-15z'
		};
		var shape = SHAPES[a.icon] ? a.icon : '';
		var fillVal = a.round === 'half' ? Math.round(shown * 2) / 2 : (a.round === 'whole' ? Math.round(shown) : shown);
		var blockProps = useBlockProps({
			className: 'bs-stars bs-stars--align-' + a.align + (shape ? ' bs-stars--icon-' + shape : '') + (a.layout ? ' bs-stars--' + a.layout : '') + (a.labelPosition ? ' bs-stars--label-' + a.labelPosition : ''),
			style: styleVars({ '--bs-star-size': a.size + 'px', '--bs-star-color': a.color, '--bs-star-empty': a.emptyColor, '--bs-star-fill': (fillVal / a.max * 100) + '%', '--bs-star-gap': a.gap ? a.gap + 'px' : '' })
		});
		var star = function (i) {
			return el('svg', { key: i, viewBox: '0 0 24 24', 'aria-hidden': true }, el('path', { d: SHAPES[shape] }));
		};
		var mini = function (d) { return '<g transform="translate(4 1) scale(.5)"><path d="' + d + '" fill="currentColor"/></g><g transform="translate(17 1) scale(.5)"><path d="' + d + '" fill="currentColor"/></g><g transform="translate(30 1) scale(.5)"><path d="' + d + '" fill="currentColor" opacity=".3"/></g>'; };
		var stars = []; for (var i = 0; i < a.max; i++) { stars.push(star(i)); }
		var pick = function (e) {
			var r = e.currentTarget.getBoundingClientRect();
			var v = Math.round(((e.clientX - r.left) / r.width) * a.max * 2) / 2;
			return Math.max(0.5, Math.min(a.max, v));
		};
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Rating', 'bigspy-ai-theme-wp') },
					el(Range, Object.assign({ label: __('Rating', 'bigspy-ai-theme-wp'), min: 0, max: a.max, step: 0.1 }, bind('rating'))),
					el(Range, Object.assign({ label: __('Number of stars', 'bigspy-ai-theme-wp'), min: 1, max: 10 }, bind('max'))),
					el(Range, Object.assign({ label: __('Size (px)', 'bigspy-ai-theme-wp'), min: 10, max: 80 }, bind('size'))),
					el(Select, Object.assign({ label: __('Align', 'bigspy-ai-theme-wp'), options: ALIGN3 }, bind('align'))),
					el(Text, Object.assign({ label: __('Label (e.g. 4.9/5 from 320 reviews)', 'bigspy-ai-theme-wp') }, bind('label'))),
					el(Toggle, Object.assign({ label: __('Show the number', 'bigspy-ai-theme-wp') }, bind('showNumber', true))),
					el(Range, Object.assign({ label: __('Number of reviews (0 = hide)', T), min: 0, max: 100000, reset: 0 }, bind('count'))),
					el(Select, Object.assign({ label: __('Round the filled part', T), options: { '': __('Exact', T), half: __('To half points', T), whole: __('To whole points', T) } }, bind('round'))),
					el('p', { className: 'description' }, __('Tip: click the stars on the canvas to set the rating (half stars supported).', 'bigspy-ai-theme-wp'))
				),
				el(B.ColorPanel, { title: __('Colors', 'bigspy-ai-theme-wp'), settings: [
					{ label: __('Stars', 'bigspy-ai-theme-wp'), value: a.color, onChange: function (v) { props.setAttributes({ color: v || '' }); } },
					{ label: __('Empty stars', 'bigspy-ai-theme-wp'), value: a.emptyColor, onChange: function (v) { props.setAttributes({ emptyColor: v || '' }); } }
				] })
			),
			el(B.StyleTab, null,
				el(Panel, { title: __('Rating style', T) },
					el(B.StylePicker, { label: __('Icon', T), value: shape, columns: 4, onChange: function (v) { props.setAttributes({ icon: v }); }, options: [
						{ value: '', label: __('Stars', T), svg: mini(SHAPES['']) },
						{ value: 'heart', label: __('Hearts', T), svg: mini(SHAPES.heart) },
						{ value: 'thumb', label: __('Thumbs', T), svg: mini(SHAPES.thumb) },
						{ value: 'dot', label: __('Dots', T), svg: mini(SHAPES.dot) }
					] }),
					el(B.StylePicker, { label: __('Layout', T), value: a.layout, onChange: function (v) { props.setAttributes({ layout: v }); }, options: [
						{ value: '', label: __('Icons only', T), svg: mini(SHAPES['']) },
						{ value: 'score', label: __('Score 4.8/5', T), svg: '<text x="2" y="12" font-size="11" font-weight="700" fill="currentColor">4.8</text>' + '<g transform="translate(24 2) scale(.45)"><path d="' + SHAPES[''] + '" fill="currentColor"/></g><g transform="translate(36 2) scale(.45)"><path d="' + SHAPES[''] + '" fill="currentColor"/></g>' },
						{ value: 'badge', label: __('Badge', T), svg: '<rect x="2" y="1" width="52" height="13" rx="6.5" fill="currentColor" opacity=".18"/><text x="7" y="11" font-size="9" font-weight="700" fill="currentColor">4.8</text><g transform="translate(26 3) scale(.38)"><path d="' + SHAPES[''] + '" fill="currentColor"/></g><g transform="translate(37 3) scale(.38)"><path d="' + SHAPES[''] + '" fill="currentColor"/></g>' }
					] }),
					el(Select, Object.assign({ label: __('Label position', T), options: { '': __('Right', T), left: __('Left', T), above: __('Above', T), below: __('Below', T) } }, bind('labelPosition'))),
					el(Range, Object.assign({ label: __('Gap between icons (px, 0 = default)', T), min: 0, max: 40, reset: 0 }, bind('gap')))
				)
			),
			el('div', blockProps,
				a.layout ? el('span', { className: 'bs-stars__score' }, el('b', null, (Math.round(a.rating * 10) / 10).toFixed(1)), el('span', null, '/' + a.max)) : null,
				el('span', {
					className: 'bs-stars__icons bst-stars-pick',
					onMouseMove: function (e) { hover[1](pick(e)); },
					onMouseLeave: function () { hover[1](null); },
					onClick: function (e) { props.setAttributes({ rating: pick(e) }); }
				}, el('span', { className: 'bs-stars__empty' }, stars), el('span', { className: 'bs-stars__full' }, stars)),
				a.showNumber ? el('span', { className: 'bs-stars__number' }, shown) : null,
				el('span', { className: 'bs-stars__label' },
					el(RichText, { tagName: 'span', value: a.label, allowedFormats: [], placeholder: __('Label (optional)', 'bigspy-ai-theme-wp'), onChange: function (v) { props.setAttributes({ label: v }); } }),
					a.count ? el('span', { className: 'bs-stars__count' }, (a.label ? ' ' : '') + wp.i18n.sprintf(__('(%s reviews)', T), a.count.toLocaleString())) : null)
			)
		);
	});
	/* ================================================================ Form (Contact Form 7 / WPForms) */
	var FORM_RESET = { accent: '', accent2: '', fieldBg: '', borderColor: '', labelColor: '', textColor: '', boxBg: '', radius: -1, borderWidth: -1, gap: -1, buttonBg: '', buttonText: '', buttonHoverBg: '', buttonHoverText: '', boxBorderColor: '', boxBorderWidth: -1, boxShadow: -1, focusColor: '' };
	var FORM_SHADOWS = { 1: '0 1px 3px -2px rgba(0,0,0,.12),0 1px 1px rgba(0,0,0,.08)', 2: '0 3px 6px -4px rgba(0,0,0,.16),0 3px 6px rgba(0,0,0,.1)', 3: '0 10px 20px rgba(0,0,0,.12),0 6px 6px rgba(0,0,0,.1)', 4: '0 14px 28px rgba(0,0,0,.18),0 10px 10px rgba(0,0,0,.12)', 5: '0 19px 38px rgba(0,0,0,.22),0 15px 12px rgba(0,0,0,.14)' };
	var FORM_EFFECTS = [['none', __('None', 'bigspy-ai-theme-wp')], ['lift', __('Lift', 'bigspy-ai-theme-wp')], ['grow', __('Grow', 'bigspy-ai-theme-wp')], ['shine', __('Shine', 'bigspy-ai-theme-wp')], ['pulse', __('Pulse', 'bigspy-ai-theme-wp')], ['fill', __('Fill', 'bigspy-ai-theme-wp')], ['bounce', __('Bounce', 'bigspy-ai-theme-wp')]];

	/* Same CSS variables as blocks/form/render.php, for the on-canvas sample. */
	function formVars(a) {
		var n = function (v, unit) { return v !== undefined && v >= 0 ? v + unit : ''; };
		return styleVars({
			'--bs-form-accent': a.accent, '--bs-form-accent2': a.accent2, '--bs-form-field': a.fieldBg, '--bs-form-border': a.borderColor, '--bs-form-label': a.labelColor, '--bs-form-text': a.textColor, '--bs-form-boxbg': a.boxBg,
			'--bs-form-radius': n(a.radius, 'px'), '--bs-form-gap': n(a.gap, 'px'), '--bs-form-bw': n(a.borderWidth, 'px'), '--bs-form-max': a.maxWidth ? a.maxWidth + 'px' : '',
			'--bs-form-btn': a.buttonBg, '--bs-form-btn-text': a.buttonText, '--bs-form-btn-hbg': a.buttonHoverBg, '--bs-form-btn-htext': a.buttonHoverText, '--bs-form-focus': a.focusColor,
			'--bs-form-box-bc': a.boxBorderColor, '--bs-form-box-bw': n(a.boxBorderWidth, 'px'), '--bs-form-box-pad': n(a.boxPadding, 'px'),
			'--bs-form-box-shadow': a.boxShadow === 0 ? 'none' : (FORM_SHADOWS[a.boxShadow] || '')
		});
	}
	var FORM_TEMPLATES = [
		['modern', __('Modern card', 'bigspy-ai-theme-wp'), { boxStyle: 'card', formStyle: 'default', layout: '2col', labelStyle: 'small', fieldSize: 'md', buttonStyle: 'gradient', buttonAlign: 'full', radius: 10 }],
		['pastel', __('Soft pastel', 'bigspy-ai-theme-wp'), { boxStyle: 'soft', formStyle: 'rounded', layout: 'stack', labelStyle: 'hidden', fieldSize: 'lg', buttonStyle: 'pill', buttonAlign: 'full' }],
		['dark', __('Dark glow', 'bigspy-ai-theme-wp'), { boxStyle: 'dark', formStyle: 'filled', layout: '2col', labelStyle: 'small', fieldSize: 'md', buttonStyle: 'glow', buttonAlign: 'full', radius: 10 }],
		['glass', __('Glass on image', 'bigspy-ai-theme-wp'), { boxStyle: 'glass', formStyle: 'filled', layout: 'stack', labelStyle: 'hidden', fieldSize: 'lg', buttonStyle: 'pill', buttonAlign: 'full', imagePosition: 'background' }],
		['minimal', __('Minimal lines', 'bigspy-ai-theme-wp'), { boxStyle: 'none', formStyle: 'underline', layout: '2col', labelStyle: 'small', fieldSize: 'md', buttonStyle: 'outline', buttonAlign: 'left' }],
		['newsletter', __('Inline newsletter', 'bigspy-ai-theme-wp'), { boxStyle: 'gradient', formStyle: 'rounded', layout: 'inline', labelStyle: 'hidden', fieldSize: 'lg', buttonStyle: 'pill', buttonAlign: 'left', align: 'center' }],
		['split', __('Image + form', 'bigspy-ai-theme-wp'), { boxStyle: 'card', formStyle: 'shadow', layout: 'stack', labelStyle: 'small', fieldSize: 'md', buttonStyle: 'shade', buttonAlign: 'full', imagePosition: 'left', radius: 12 }],
		['border', __('Gradient border', 'bigspy-ai-theme-wp'), { boxStyle: 'gradient-border', formStyle: 'shadow', layout: 'stack', labelStyle: 'top', fieldSize: 'md', buttonStyle: 'gradient', buttonAlign: 'center', radius: 12 }]
	];

	function formClasses(a) {
		return ['bs-form', 'bs-form--fx-' + (a.buttonEffect || 'lift'), a.buttonIcon ? 'has-btn-arrow' : '', (a.buttonBg || a.buttonText) ? 'has-btn-colors' : '', a.imageUrl ? 'has-image bs-form--image-' + (a.imagePosition || 'left') : '', 'bs-form--' + (a.formStyle || 'default'), 'bs-form--box-' + (a.boxStyle || 'none'), 'bs-form--layout-' + (a.layout || 'stack'), 'bs-form--labels-' + (a.labelStyle || 'top'), 'bs-form--size-' + (a.fieldSize || 'md'), 'bs-form--btn-' + (a.buttonStyle || 'solid'), 'bs-form--btn-align-' + (a.buttonAlign || 'left'), 'bs-form--align-' + (a.align || 'left')].join(' ');
	}

	/* Mini preview of a template for the picker (fake fields, same CSS classes). */
	function FormThumb(props) {
		var t = props.template;
		var a = Object.assign({ formStyle: 'default', boxStyle: 'none', layout: 'stack', labelStyle: 'top', fieldSize: 'md', buttonStyle: 'solid', buttonAlign: 'left', align: 'left' }, t[2]);
		var field = function (k, ph) {
			return el('p', { key: k }, el('label', null, a.labelStyle === 'hidden' ? null : ph, el('input', { type: 'text', placeholder: ph, readOnly: true, tabIndex: -1 })));
		};
		return el('div', { className: formClasses(a) + (a.imagePosition ? ' has-image bs-form--image-' + a.imagePosition : '') + ' bst-form-thumb', 'aria-hidden': true },
			a.imagePosition ? el('div', { className: 'bs-form__image bst-form-thumb__img' }) : null,
			el('div', { className: 'bs-form__inner' },
				el('div', { className: 'bs-form__body' },
					el('div', { className: 'wpcf7' }, el('form', { className: 'wpcf7-form', onSubmit: function (e) { e.preventDefault(); } },
						a.layout === 'inline' ? null : field('n', 'Name'),
						field('e', 'Email'),
						el('p', null, el('input', { type: 'submit', value: a.layout === 'inline' ? 'OK' : 'Send', tabIndex: -1, readOnly: true }))
					))
				)
			)
		);
	}

	function FormSample(props) {
		var a = props.attributes;
		var field = function (k, label, type) {
			return el('p', { key: k }, el('label', null, label, el('br'), el('span', { className: 'wpcf7-form-control-wrap' }, type === 'textarea' ? el('textarea', { placeholder: label, readOnly: true, rows: 3 }) : el('input', { type: type, placeholder: label, readOnly: true }))));
		};
		var inline = a.layout === 'inline';
		return el('div', useBlockProps({ className: formClasses(a) + ' bst-form-sample', style: formVars(a) }),
			a.imageUrl ? el('div', { className: 'bs-form__image', style: { backgroundImage: 'url(' + a.imageUrl + ')' } }) : null,
			el('div', { className: 'bs-form__inner' },
				a.kicker ? el('p', { className: 'bs-form__kicker' }, a.kicker) : null,
				el(RichText, { tagName: 'h3', className: 'bs-form__title', value: a.title, placeholder: __('Form title', 'bigspy-ai-theme-wp'), onChange: function (v) { props.setAttributes({ title: v }); } }),
				el(RichText, { tagName: 'p', className: 'bs-form__desc', value: a.description, placeholder: __('Short description (optional)', 'bigspy-ai-theme-wp'), onChange: function (v) { props.setAttributes({ description: v }); } }),
				el('div', { className: 'bs-form__body' }, el('div', { className: 'wpcf7' }, el('form', { className: 'wpcf7-form', onSubmit: function (e) { e.preventDefault(); } },
					inline ? null : field('n', __('Your name', 'bigspy-ai-theme-wp'), 'text'),
					inline ? null : field('p', __('Phone', 'bigspy-ai-theme-wp'), 'tel'),
					field('e', __('Email', 'bigspy-ai-theme-wp'), 'email'),
					inline ? null : field('m', __('Message', 'bigspy-ai-theme-wp'), 'textarea'),
					el('p', null, el('input', { type: 'submit', value: inline ? __('Subscribe', 'bigspy-ai-theme-wp') : __('Send', 'bigspy-ai-theme-wp'), readOnly: true }))
				))),
				a.note ? el('p', { className: 'bs-form__note' }, el('span', null, a.note)) : null,
				el('p', { className: 'bst-form-sample__hint' }, props.hint)
			)
		);
	}

	/* Toolbar dropdown: pick colors right on the block. */
	function FormColorsDropdown(props) {
		var a = props.attributes;
		var colors = wp.data.useSelect(function (select) { return select(be.store).getSettings().colors || []; }, []);
		var row = function (label, key) {
			return el('div', { key: key, className: 'bst-form-colors__row' },
				el('span', { className: 'bst-form-colors__label' }, el('i', { style: { background: a[key] || 'transparent' } }), label),
				el(c.ColorPalette, { colors: colors, value: a[key] || undefined, enableAlpha: true, onChange: function (v) { var o = {}; o[key] = v || ''; props.setAttributes(o); } })
			);
		};
		return el(c.Dropdown, {
			popoverProps: { placement: 'bottom-start' },
			renderToggle: function (o) { return el(c.ToolbarButton, { icon: 'art', label: __('Form colors', 'bigspy-ai-theme-wp'), onClick: o.onToggle, isPressed: o.isOpen }, __('Colors', 'bigspy-ai-theme-wp')); },
			renderContent: function () {
				return el('div', { className: 'bst-form-colors' },
					row(__('Button', 'bigspy-ai-theme-wp'), 'buttonBg'),
					row(__('Button text', 'bigspy-ai-theme-wp'), 'buttonText'),
					row(__('Button on hover', 'bigspy-ai-theme-wp'), 'buttonHoverBg'),
					row(__('Accent / focus', 'bigspy-ai-theme-wp'), 'accent'),
					row(__('Box border', 'bigspy-ai-theme-wp'), 'boxBorderColor'),
					row(__('Box background', 'bigspy-ai-theme-wp'), 'boxBg'),
					row(__('Field background', 'bigspy-ai-theme-wp'), 'fieldBg'),
					row(__('Field border', 'bigspy-ai-theme-wp'), 'borderColor'),
					row(__('Text', 'bigspy-ai-theme-wp'), 'textColor')
				);
			}
		});
	}


	/*
	 * "Sending & after submit" for the Form block: who receives the email (saved into the
	 * Contact Form 7 form itself through its REST API), redirect / success message, and SMTP status.
	 */

	/*
	 * Built-in form (provider "bigspy"): Contact Form 7 style tabs inside the block –
	 * Fields, Mail, Mail (2), Messages, Actions. Empty texts fall back to the defaults.
	 */
	var NF_TYPES = [['text', 'Text'], ['email', 'Email'], ['tel', 'Phone'], ['textarea', 'Paragraph'], ['select', 'Dropdown'], ['radio', 'Radio buttons'], ['checkbox', 'Checkboxes'], ['acceptance', 'Consent checkbox'], ['number', 'Number'], ['date', 'Date'], ['time', 'Time'], ['datetime', 'Date and time'], ['url', 'URL'], ['file', 'File upload'], ['distance', 'Distance (km)']];
	function nfSlug(label, taken) {
		var base = String(label || 'field').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'field';
		var n = base, i = 2;
		while (taken.indexOf(n) !== -1) { n = base + '-' + i++; }
		return n;
	}
	/* Form schema (G-57): stable IDs, conditions and dependency checks; same rules as inc/form-schema.php. */
	var NF_SCHEMA = 1;
	function nfIds(fields) {
		var seen = {};
		return fields.map(function (f) {
			var id = /^f_[a-z0-9_-]{1,60}$/.test(String(f.id || '')) ? f.id : 'f_' + String(f.name || 'field').replace(/[^a-z0-9_-]/g, '').slice(0, 58);
			var base = id, n = 2;
			while (seen[id]) { id = base + '_' + n++; }
			seen[id] = true;
			return id === f.id ? f : Object.assign({}, f, { id: id });
		});
	}
	function nfRefs(f) {
		var out = [];
		['show', 'requiredWhen'].forEach(function (k) { ((f[k] && f[k].rules) || []).forEach(function (r) { if (out.indexOf(r.field) === -1) { out.push(r.field); } }); });
		return out;
	}
	function nfAddressField(f) {
		return f && ['text', 'textarea', 'select'].indexOf(f.type) !== -1;
	}
	function nfDistanceUsers(fields, id) {
		return fields.filter(function (x) { return x.id !== id && x.type === 'distance' && (x.from === id || x.to === id); });
	}
	function nfServiceUrl(value) {
		var raw = String(value || '').trim();
		if (!/^https?:\/\//.test(raw) || /[?#]/.test(raw)) { return false; }
		try {
			var url = new URL(raw);
			return !!url.hostname && !url.username && !url.password;
		} catch (e) { return false; }
	}
	function nfProblems(fields) {
		var ids = {}, names = {}, out = {};
		var add = function (id, msg) { (out[id] = out[id] || []).push(msg); };
		fields.forEach(function (f) { ids[f.id] = f; });
		fields.forEach(function (f) {
			if (names[f.name]) { add(f.id, __('Another field already uses this field name.', 'bigspy-ai-theme-wp')); }
			names[f.name] = true;
			if (f.type === 'distance') {
				if (f.from === f.to || !nfAddressField(ids[f.from]) || !nfAddressField(ids[f.to])) {
					add(f.id, __('Choose two different address fields.', 'bigspy-ai-theme-wp'));
				}
				if (!nfServiceUrl(f.geocoder) || !nfServiceUrl(f.router)) {
					add(f.id, __('Enter valid Photon and OSRM URLs without credentials or query parameters.', 'bigspy-ai-theme-wp'));
				}
			}
			nfRefs(f).forEach(function (r) {
				if (r === f.id) { add(f.id, __('A condition reads this same field.', 'bigspy-ai-theme-wp')); } else if (!ids[r]) { add(f.id, __('A condition reads a field that no longer exists.', 'bigspy-ai-theme-wp')); }
			});
		});
		var state = {}, stack = [];
		var visit = function (id) {
			state[id] = 1; stack.push(id);
			nfRefs(ids[id]).forEach(function (to) {
				if (to === id || !ids[to]) { return; }
				if (state[to] === 1) { stack.slice(stack.indexOf(to)).forEach(function (c) { add(c, __('Conditions form a loop with other fields.', 'bigspy-ai-theme-wp')); }); } else if (!state[to]) { visit(to); }
			});
			stack.pop(); state[id] = 2;
		};
		fields.forEach(function (f) { if (!state[f.id]) { visit(f.id); } });
		return out;
	}
	var NF_OPS = [['is', 'is'], ['is_not', 'is not'], ['empty', 'is empty'], ['not_empty', 'is filled'], ['contains', 'contains'], ['gt', 'greater than'], ['lt', 'less than']];
	function NfCondition(p) {
		var T = 'bigspy-ai-theme-wp';
		var c = p.value || null;
		var others = p.fields.filter(function (x) { return x.id !== p.self; });
		var set = function (next) { p.onChange(next && next.rules && next.rules.length ? next : undefined); };
		var rules = c ? c.rules : [];
		var upRule = function (j, k, v) { set({ logic: c.logic || 'all', rules: rules.map(function (r, n) { if (n !== j) { return r; } var o = Object.assign({}, r); o[k] = v; return o; }) }); };
		return el('div', { className: 'bst-nf-cond' },
			el('p', { className: 'bst-nf-cond__title' }, el('strong', null, p.title)),
			rules.length > 1 ? el(wp.components.SelectControl, { label: __('Match', T), value: c.logic || 'all', options: [{ value: 'all', label: __('All rules', T) }, { value: 'any', label: __('Any rule', T) }], onChange: function (v) { set({ logic: v, rules: rules }); }, __nextHasNoMarginBottom: true }) : null,
			rules.map(function (r, j) {
				var src = p.fields.filter(function (x) { return x.id === r.field; })[0];
				var opts = src && ['select', 'radio', 'checkbox'].indexOf(src.type) !== -1 ? String(src.options || '').split(/\r\n|\r|\n|,/).map(function (o) { return o.trim(); }).filter(Boolean) : [];
				var needsValue = ['empty', 'not_empty'].indexOf(r.op) === -1;
				return el('div', { key: j, className: 'bst-nf-cond__rule' },
					el(wp.components.SelectControl, { label: __('Field', T), value: r.field, options: [{ value: '', label: '—' }].concat(others.map(function (x) { return { value: x.id, label: x.label || x.name }; })).concat(src || !r.field ? [] : [{ value: r.field, label: __('(deleted field)', T) }]), onChange: function (v) { upRule(j, 'field', v); }, __nextHasNoMarginBottom: true }),
					el(wp.components.SelectControl, { label: __('Condition', T), value: r.op || 'is', options: NF_OPS.map(function (o) { return { value: o[0], label: __(o[1], T) }; }), onChange: function (v) { upRule(j, 'op', v); }, __nextHasNoMarginBottom: true }),
					needsValue ? (opts.length && ['is', 'is_not'].indexOf(r.op || 'is') !== -1
						? el(wp.components.SelectControl, { label: __('Value', T), value: r.value || '', options: [{ value: '', label: '—' }].concat(opts.map(function (o) { return { value: o, label: o }; })), onChange: function (v) { upRule(j, 'value', v); }, __nextHasNoMarginBottom: true })
						: el(wp.components.TextControl, { label: __('Value', T), value: r.value || '', onChange: function (v) { upRule(j, 'value', v); }, __nextHasNoMarginBottom: true })) : null,
					el(wp.components.Button, { variant: 'link', isDestructive: true, onClick: function () { set({ logic: c.logic || 'all', rules: rules.filter(function (x, n) { return n !== j; }) }); } }, __('Remove rule', T))
				);
			}),
			el(wp.components.Button, { variant: 'secondary', size: 'small', disabled: !others.length, onClick: function () { set({ logic: (c && c.logic) || 'all', rules: rules.concat([{ field: others[0] ? others[0].id : '', op: 'is', value: '' }]) }); } }, rules.length ? __('Add rule', T) : p.addLabel)
		);
	}
	/* Form price presets (G-58). Every price is demo data the owner must replace. */
	function nfPresets(fields) {
		var service = fields.find(function (f) {
			return f.type === 'distance' && nfServiceUrl(f.geocoder) && nfServiceUrl(f.router);
		});
		var T = 'bigspy-ai-theme-wp';
		var contact = [
			{ id: 'f_your-name', type: 'text', name: 'your-name', label: __('Full name', T), placeholder: '', required: true, width: 'half' },
			{ id: 'f_your-phone', type: 'tel', name: 'your-phone', label: __('Phone', T), placeholder: '', required: true, width: 'half' }
		];
		return {
			laundry: {
				label: __('Laundry by kg (demo prices)', T),
				fields: contact.concat([
					{ id: 'f_kg', type: 'number', name: 'kg', label: __('Weight (kg)', T), placeholder: '3', required: true, width: 'half' },
					{ id: 'f_speed', type: 'radio', name: 'speed', label: __('Speed', T), options: __('Standard', T) + '\n' + __('Express', T), required: false, width: 'half' },
					{ id: 'f_delivery', type: 'checkbox', name: 'delivery', label: __('Pickup and delivery', T), options: __('Pickup and delivery', T), prices: __('Pickup and delivery', T) + ' = 25000', required: false, width: 'full' },
					{ id: 'f_address', type: 'text', name: 'address', label: __('Address', T), required: false, width: 'full', show: { logic: 'all', rules: [{ field: 'f_delivery', op: 'not_empty', value: '' }] }, requiredWhen: { logic: 'all', rules: [{ field: 'f_delivery', op: 'not_empty', value: '' }] } }
				]),
				pricing: { enabled: true, symbol: '₫', decimals: 0, note: __('Demo prices: replace them with your own before publishing.', T), lines: [
					{ id: 'l_wash', label: __('Washing', T), expr: '{f_kg} * 18000' },
					{ id: 'l_express', label: __('Express (+20% of washing)', T), expr: '{l_wash} * 0.2 * {f_speed=' + __('Express', T) + '}' },
					{ id: 'l_delivery', label: __('Pickup and delivery', T), expr: '{f_delivery}' }
				] }
			},
			cleaning: {
				label: __('Cleaning by area (demo prices)', T),
				fields: contact.concat([
					{ id: 'f_area', type: 'number', name: 'area', label: __('Area (m²)', T), placeholder: '60', required: true, width: 'half' },
					{ id: 'f_package', type: 'select', name: 'package', label: __('Package', T), options: __('Basic', T) + '\n' + __('Deep cleaning', T), prices: __('Basic', T) + ' = 12000\n' + __('Deep cleaning', T) + ' = 20000', placeholder: __('Choose a package', T), required: true, width: 'half' },
					{ id: 'f_date', type: 'date', name: 'date', label: __('Preferred date', T), required: false, width: 'full' }
				]),
				pricing: { enabled: true, symbol: '₫', decimals: 0, note: __('Demo prices: replace them with your own before publishing.', T), lines: [
					{ id: 'l_clean', label: __('Cleaning (minimum 300.000)', T), expr: 'max({f_area} * {f_package}, 300000)' }
				] }
			},
			ride: (function () {
				// Free: route distances typed by the owner, no map service or API key.
				var r = [[__('City centre → Airport', T), 30], [__('City → Beach town', T), 120], [__('City → Mountain town', T), 300]];
				var car = [[__('4-seat car', T), 1], [__('7-seat car', T), 1.15], [__('16-seat van', T), 1.4]];
				var trip = [[__('One way', T), 1], [__('Round trip', T), 1.6]];
				var opts = function (a) { return a.map(function (x) { return x[0]; }).join('\n'); };
				var vals = function (a) { return a.map(function (x) { return x[0] + ' = ' + x[1]; }).join('\n'); };
				return {
					label: __('Car booking by route (demo prices)', T),
					fields: contact.concat([
						{ id: 'f_route', type: 'select', name: 'route', label: __('Route', T), options: opts(r), prices: vals(r), placeholder: __('Choose a route', T), search: true, required: true, width: 'full' },
						{ id: 'f_car', type: 'radio', name: 'car', label: __('Vehicle', T), options: opts(car), prices: vals(car), required: true, width: 'half' },
						{ id: 'f_trip', type: 'radio', name: 'trip', label: __('Trip', T), options: opts(trip), prices: vals(trip), required: true, width: 'half' },
						{ id: 'f_pickup', type: 'datetime', name: 'pickup', label: __('Pickup time', T), required: true, width: 'full' },
						{ id: 'f_address', type: 'text', name: 'address', label: __('Pickup address', T), required: false, width: 'full' }
					]),
					pricing: { enabled: true, symbol: '₫', decimals: 0, note: __('Demo prices: replace them with your own before publishing. Route option values are kilometres; tolls not included.', T), lines: [
						{ id: 'l_fare', label: __('Fare (minimum 300.000)', T), expr: 'max({f_route} * tier({f_route}, 50, 18000, 150, 15000, 12000) * {f_car} * {f_trip}, 300000)' }
					] }
				};
			}()),
			distance: {
				label: __('Delivery by distance (demo prices)', T),
				disabled: !service,
				fields: contact.concat([
					{ id: 'f_pickup', type: 'text', name: 'pickup', label: __('Pickup address', T), required: true, width: 'full' },
					{ id: 'f_address', type: 'text', name: 'address', label: __('Delivery address', T), required: true, width: 'full' },
					{ id: 'f_km', type: 'distance', name: 'km', label: __('Distance', T), from: 'f_pickup', to: 'f_address', geocoder: service ? service.geocoder.trim() : '', router: service ? service.router.trim() : '', required: false, width: 'full' }
				]),
				pricing: { enabled: true, symbol: '₫', decimals: 0, note: __('Demo prices: replace them with your own before publishing.', T), lines: [
					{ id: 'l_distance', label: __('Distance', T), expr: 'max(15000, {f_km} * 4000)' }
				] }
			},
			delivery: (function () {
				// Same idea for shipping: zones with a distance, weight bands with tier().
				var z = [[__('Inner city (up to 5 km)', T), 5], [__('Suburbs (about 15 km)', T), 15], [__('Neighbouring province (about 60 km)', T), 60]];
				return {
					label: __('Delivery by zone and weight (demo prices)', T),
					fields: contact.concat([
						{ id: 'f_zone', type: 'select', name: 'zone', label: __('Delivery zone', T), options: z.map(function (x) { return x[0]; }).join('\n'), prices: z.map(function (x) { return x[0] + ' = ' + x[1]; }).join('\n'), placeholder: __('Choose a zone', T), search: true, required: true, width: 'half' },
						{ id: 'f_weight', type: 'number', name: 'weight', label: __('Weight (kg)', T), placeholder: '2', required: true, width: 'half' },
						{ id: 'f_cod', type: 'checkbox', name: 'cod', label: __('Cash on delivery', T), options: __('Collect cash on delivery', T), prices: __('Collect cash on delivery', T) + ' = 10000', required: false, width: 'full' },
						{ id: 'f_address', type: 'text', name: 'address', label: __('Delivery address', T), required: true, width: 'full' }
					]),
					pricing: { enabled: true, symbol: '₫', decimals: 0, note: __('Demo prices: replace them with your own before publishing. Zone option values are kilometres.', T), lines: [
						{ id: 'l_distance', label: __('Distance', T), expr: 'max(15000, {f_zone} * tier({f_zone}, 10, 4000, 30, 3500, 3000))' },
						{ id: 'l_weight', label: __('Weight surcharge', T), expr: 'tier({f_weight}, 3, 0, 10, 10000, 20000 + ceil({f_weight} - 10) * 2000)' },
						{ id: 'l_cod', label: __('Cash on delivery', T), expr: '{f_cod}' }
					] }
				};
			}())
		};
	}
	/* Pricing problems per line, same codes as bst_quote_validate(). */
	function nfQuoteProblems(pricing, fields) {
		var T = 'bigspy-ai-theme-wp', out = {}, ids = {}, lines = {}, graph = {};
		var Q = window.bsQuote;
		fields.forEach(function (f) { ids[f.id] = f; });
		(pricing.lines || []).forEach(function (l) { lines[l.id] = l; });
		var add = function (id, msg) { (out[id] = out[id] || []).push(msg); };
		var refs = function (n, acc) { if (n[0] === 'ref') { acc.push([n[1], n[2]]); } else if (n[0] === 'neg') { refs(n[1], acc); } else if (n[0] === 'bin') { refs(n[2], acc); refs(n[3], acc); } else if (n[0] === 'fn') { n[2].forEach(function (x) { refs(x, acc); }); } return acc; };
		(pricing.lines || []).forEach(function (l) {
			graph[l.id] = [];
			var tree;
			try { tree = Q.parse(String(l.expr || '')); } catch (e) { add(l.id, __('The formula cannot be read.', T)); return; }
			refs(tree, []).forEach(function (r) {
				if (lines[r[0]] && r[1] === null) { graph[l.id].push(r[0]); } else if (!ids[r[0]]) { add(l.id, __('Uses a field that no longer exists:', T) + ' ' + r[0]); } else if (r[1] !== null && String(ids[r[0]].options || '').split(/\r\n|\r|\n|,/).map(function (o) { return o.trim(); }).indexOf(r[1]) === -1) { add(l.id, __('Unknown option:', T) + ' ' + r[1]); }
			});
		});
		var state = {}, stack = [];
		var visit = function (id) {
			state[id] = 1; stack.push(id);
			graph[id].forEach(function (to) {
				if (state[to] === 1) { stack.slice(stack.indexOf(to)).forEach(function (c) { add(c, __('Lines use each other in a loop.', T)); }); } else if (!state[to]) { visit(to); }
			});
			stack.pop(); state[id] = 2;
		};
		Object.keys(graph).forEach(function (id) { if (!state[id]) { visit(id); } });
		return out;
	}
	function nfFieldUsedByPrice(pricing, id) {
		return (pricing && pricing.enabled ? pricing.lines || [] : []).filter(function (l) { return String(l.expr || '').indexOf('{' + id + '}') !== -1 || String(l.expr || '').indexOf('{' + id + '=') !== -1; });
	}
	function NativeFormPanels(props) {
		var a = props.attributes;
		var T = 'bigspy-ai-theme-wp';
		var D = B.formNative || {};
		var mail = B.formMail || {};
		wp.element.useEffect(function () {
			var patch = {};
			if (!a.formKey) { patch.formKey = 'f' + Math.random().toString(36).slice(2, 10); }
			var base = a.fields && a.fields.length ? a.fields : (D.fields || []).map(function (f) { return Object.assign({}, f); });
			var withIds = nfIds(base);
			if (!a.fields || !a.fields.length || withIds.some(function (f, i) { return f !== base[i]; })) { patch.fields = withIds; }
			if (a.formSchema !== NF_SCHEMA) { patch.formSchema = NF_SCHEMA; }
			if (Object.keys(patch).length) { props.setAttributes(patch); }
		}, []);
		var tab = useState('fields');
		var openField = useState(0);
		var fields = nfIds(a.fields && a.fields.length ? a.fields : (D.fields || []));
		var problems = nfProblems(fields);
		var pricing = a.pricing && typeof a.pricing === 'object' ? a.pricing : {};
		var setPricing = function (patch) { props.setAttributes({ pricing: Object.assign({}, pricing, patch) }); };
		var test = useState({});
		var setFields = function (next) { props.setAttributes({ fields: next }); };
		var upd = function (i, key, v) {
			setFields(fields.map(function (f, j) { if (j !== i) { return f; } var n = Object.assign({}, f); n[key] = v; if (key === 'label' && f.autoName !== false && !f.lockName) { n.name = nfSlug(v, fields.filter(function (x, k) { return k !== i; }).map(function (x) { return x.name; })); } return n; }));
		};
		var move = function (i, d) { var n = fields.slice(); var t = n[i]; n[i] = n[i + d]; n[i + d] = t; setFields(n); openField[1](i + d); };
		var txt = function (key, label, help, rows) {
			var ctl = rows ? c.TextareaControl : c.TextControl;
			return el(ctl, { label: label, help: help, rows: rows, value: a[key] || '', placeholder: D[key] || '', onChange: function (v) { var o = {}; o[key] = v; props.setAttributes(o); }, __nextHasNoMarginBottom: true });
		};
		var tog = function (key, label) { return el(c.ToggleControl, { label: label, checked: a[key] === undefined ? !!D[key] : !!a[key], onChange: function (v) { var o = {}; o[key] = v; props.setAttributes(o); }, __nextHasNoMarginBottom: true }); };
		var tags = '[all-fields] ' + fields.map(function (f) { return '[' + f.name + ']'; }).join(' ') + ' [_site_title] [_site_url] [_site_admin_email] [_date] [_time] [_url] [_remote_ip]' + (pricing.enabled ? ' [_quote] [_quote_total]' : '');
		var TABS = [['fields', __('Fields', T)], ['pricing', __('Price', T)], ['mail', __('Email to you', T)], ['mail2', __('Auto-reply', T)], ['messages', __('Messages', T)]];
		var body;
		if (['fields', 'pricing', 'mail', 'mail2', 'messages'].indexOf(tab[0]) === -1) { tab[0] = 'fields'; }
		if (tab[0] === 'fields') {
			body = el(Fragment, null,
				fields.some(function (f, i) { return i > 0 && f.step !== undefined && f.step !== false; }) ? tog('rememberChoices', __('Remember preset choices in this tab until submission', T)) : null,
				fields.map(function (f, i) {
					var open = openField[0] === i;
					var needsOpts = ['select', 'radio', 'checkbox', 'file'].indexOf(f.type) !== -1;
					return el('div', { key: i, className: 'bst-nf-item' + (open ? ' is-open' : '') },
						el('div', { className: 'bst-nf-item__head' },
							el('button', { type: 'button', className: 'bst-nf-item__title', onClick: function () { openField[1](open ? -1 : i); } }, i > 0 && f.step !== undefined && f.step !== false ? el('span', { className: 'bst-nf-step-mark' }, '⤷ ' + __('New step', T) + ' · ') : null, el('strong', null, f.label || f.name), el('small', null, __((NF_TYPES.filter(function (t) { return t[0] === f.type; })[0] || ['', f.type])[1], T) + (f.required ? ' · ' + __('required', T) : '') + (f.show ? ' · ' + __('conditional', T) : '')), problems[f.id] ? el('small', { className: 'bst-nf-item__error' }, '⚠ ' + problems[f.id].join(' ')) : null),
							el(c.Button, { size: 'small', icon: 'arrow-up-alt2', label: __('Move up', T), disabled: i === 0, onClick: function () { move(i, -1); } }),
							el(c.Button, { size: 'small', icon: 'arrow-down-alt2', label: __('Move down', T), disabled: i === fields.length - 1, onClick: function () { move(i, 1); } })
						),
						open ? el('div', { className: 'bst-nf-item__body' },
							el(c.SelectControl, { label: __('Type', T), value: f.type, options: NF_TYPES.map(function (t) { return { value: t[0], label: __(t[1], T) }; }), onChange: function (v) { upd(i, 'type', v); }, __nextHasNoMarginBottom: true }),
							el(c.TextControl, { label: __('Label', T), value: f.label || '', onChange: function (v) { upd(i, 'label', v); }, __nextHasNoMarginBottom: true }),
							el(c.TextControl, { label: f.type === 'acceptance' ? __('Consent text', T) : __('Placeholder', T), value: f.placeholder || '', onChange: function (v) { upd(i, 'placeholder', v); }, __nextHasNoMarginBottom: true }),
							needsOpts ? el(c.TextareaControl, { label: __('Options (one per line)', T), value: f.options || '', rows: 4, onChange: function (v) { upd(i, 'options', v); }, __nextHasNoMarginBottom: true }) : null,
							pricing.enabled && ['select', 'radio', 'checkbox'].indexOf(f.type) !== -1 ? el(c.TextareaControl, { label: __('Option prices', T), help: __('One per line: Option = number (a price, a distance in km or a multiplier). Use the field in a price formula as', T) + ' {' + f.id + '}', value: f.prices || '', rows: 3, onChange: function (v) { upd(i, 'prices', v); }, __nextHasNoMarginBottom: true }) : null,
							el(c.TextControl, { label: __('Field name (mail tag)', T), help: '[' + f.name + ']', value: f.name, onChange: function (v) { var n = fields.slice(); n[i] = Object.assign({}, f, { name: nfSlug(v, []), lockName: true }); setFields(n); }, __nextHasNoMarginBottom: true }),
							el('div', { className: 'bst-nf-row' },
								el(c.ToggleControl, { label: __('Required', T), checked: !!f.required, onChange: function (v) { upd(i, 'required', v); }, __nextHasNoMarginBottom: true }),
								el(c.ToggleControl, { label: __('Half width', T), checked: f.width === 'half', onChange: function (v) { upd(i, 'width', v ? 'half' : 'full'); }, __nextHasNoMarginBottom: true })
							),
							i > 0 ? el(c.ToggleControl, { label: __('Start a new step here', T), help: __('Splits the form into steps with Next and Back buttons. This field and the ones below it, up to the next step, show on one screen.', T), checked: f.step !== undefined && f.step !== false, onChange: function (v) { upd(i, 'step', v ? (f.label || '') : undefined); }, __nextHasNoMarginBottom: true }) : null,
							i === 0 && fields.some(function (x, k) { return k > 0 && x.step !== undefined && x.step !== false; }) ? el(c.TextControl, { label: __('First step title', T), help: __('Shown in the progress bar at the top of the form.', T), value: f.step || '', onChange: function (v) { upd(i, 'step', v); }, __nextHasNoMarginBottom: true }) : null,
							i > 0 && f.step !== undefined && f.step !== false ? el(c.TextControl, { label: __('Step title', T), help: __('Shown in the progress bar at the top of the form.', T), value: f.step || '', onChange: function (v) { upd(i, 'step', v); }, __nextHasNoMarginBottom: true }) : null,
							f.type === 'distance' ? el('div', { className: 'bst-nf-distance-set' },
								el('p', { className: 'description' }, __('Driving distance between two address fields, measured by your own free OpenStreetMap services (Photon and OSRM). No paid API. Use this field in a price formula as', T) + ' {' + f.id + '}'),
								[['from', __('Start address field', T)], ['to', __('End address field', T)]].map(function (p) { return el(c.SelectControl, { key: p[0], label: p[1], value: f[p[0]] || '', options: [{ value: '', label: '—' }].concat(fields.filter(nfAddressField).map(function (x) { return { value: x.id, label: x.label || x.name }; })), onChange: function (v) { upd(i, p[0], v); }, __nextHasNoMarginBottom: true }); }),
								el(c.TextControl, { label: __('Geocoder URL (Photon)', T), help: __('For example https://photon.example.com – your own server.', T), value: f.geocoder || '', onChange: function (v) { upd(i, 'geocoder', v); }, __nextHasNoMarginBottom: true }),
								el(c.TextControl, { label: __('Router URL (OSRM)', T), help: __('For example https://osrm.example.com – your own server. If it cannot measure, no price is shown and the visitor can still send the form.', T), value: f.router || '', onChange: function (v) { upd(i, 'router', v); }, __nextHasNoMarginBottom: true })
							) : null,
							f.type === 'select' ? el(c.ToggleControl, { label: __('Search box', T), help: __('Visitors type to filter the options. Good for long lists such as routes, zones or branches.', T), checked: !!f.search, onChange: function (v) { upd(i, 'search', v); }, __nextHasNoMarginBottom: true }) : null,
							el(NfCondition, { title: __('Show this field', T), addLabel: __('Only show when…', T), self: f.id, fields: fields, value: f.show, onChange: function (v) { upd(i, 'show', v); } }),
							f.required ? null : el(NfCondition, { title: __('Required', T), addLabel: __('Required only when…', T), self: f.id, fields: fields, value: f.requiredWhen, onChange: function (v) { upd(i, 'requiredWhen', v); } }),
							(function () {
								var routes = nfDistanceUsers(fields, f.id);
								if (routes.length) {
									return el(c.Notice, { status: 'warning', isDismissible: false }, __('Change the address selection before removing this field. Used by:', T) + ' ' + routes.map(function (x) { return x.label || x.name; }).join(', '));
								}
								var users = fields.filter(function (x) { return x.id !== f.id && nfRefs(x).indexOf(f.id) !== -1; }).concat(nfFieldUsedByPrice(pricing, f.id));
								return users.length
									? el(c.Notice, { status: 'warning', isDismissible: false }, __('Used by the conditions of:', T) + ' ' + users.map(function (x) { return x.label || x.name; }).join(', ') + '. ' + __('Change those conditions before removing this field.', T))
									: el(c.Button, { variant: 'link', isDestructive: true, onClick: function () { setFields(fields.filter(function (x, j) { return j !== i; })); openField[1](-1); } }, __('Remove field', T));
							})()
						) : null
					);
				}),
				el(c.DropdownMenu, {
					icon: 'plus',
					text: __('Add field', T),
					label: __('Add field', T),
					className: 'bst-nf-add',
					toggleProps: { variant: 'secondary' },
					controls: NF_TYPES.map(function (t) {
						return { title: __(t[1], T), onClick: function () {
							var label = __(t[1], T);
							var nf = { id: 'f_' + Math.random().toString(36).slice(2, 10), type: t[0], label: label, name: nfSlug(label, fields.map(function (x) { return x.name; })), placeholder: '', required: false, width: 'full' };
							if (['select', 'radio', 'checkbox'].indexOf(t[0]) !== -1) { nf.options = __('Option 1', T) + '\n' + __('Option 2', T); }
							var n = fields.concat([nf]); setFields(n); openField[1](n.length - 1);
						} };
					})
				}),
				txt('submitText', __('Send button text', T)),
				txt('formName', __('Form name (shown in Form entries)', T)),
				a.formKey ? el(c.TextControl, {
					label: __('Shortcode of this form', T),
					help: __('Copy it to show this same form on another page, post or product (paste in a Shortcode/Code block, or in "Import form" of another Form block to copy it as a new form). The page holding this form must be published.', T),
					value: '[bst_form id="' + a.formKey + '"]',
					readOnly: true,
					onFocus: function (e) { e.target.select(); if (navigator.clipboard) { navigator.clipboard.writeText(e.target.value); } },
					__nextHasNoMarginBottom: true
				}) : null
			);
		} else if (tab[0] === 'pricing') {
			var lines = pricing.lines || [];
			var qProblems = nfQuoteProblems(pricing, fields);
			var setLine = function (j, k, v) { setPricing({ lines: lines.map(function (l, n) { if (n !== j) { return l; } var o = Object.assign({}, l); o[k] = v; return o; }) }); };
			var refOpts = [{ value: '', label: __('Insert a field or line…', T) }].concat(fields.map(function (x) { return { value: '{' + x.id + '}', label: (x.label || x.name) + ' {' + x.id + '}' }; })).concat(lines.map(function (l) { return { value: '{' + l.id + '}', label: __('Line', T) + ': ' + (l.label || l.id) }; }));
			var preview = null;
			if (pricing.enabled && lines.length && window.bsQuote) {
				var cfg = { ok: !Object.keys(qProblems).length, lines: lines, symbol: pricing.symbol === undefined ? '₫' : pricing.symbol, decimals: pricing.decimals || 0, types: {}, prices: {} };
				fields.forEach(function (x) { cfg.types[x.id] = x.type; cfg.prices[x.id] = {}; String(x.prices || '').split(/\r\n|\r|\n/).forEach(function (row) { var at = row.lastIndexOf('='); var n = at === -1 ? null : window.bsQuote.number(row.slice(at + 1)); if (n !== null && row.slice(0, at).trim()) { cfg.prices[x.id][row.slice(0, at).trim()] = n; } }); });
				var q = window.bsQuote.compute(cfg, { visible: function () { return true; }, required: function (id) { var x = fields.filter(function (y) { return y.id === id; })[0]; return !!(x && x.required); }, value: function (id) { return String(test[0][id] || ''); } });
				var used = fields.filter(function (x) { return lines.some(function (l) { return String(l.expr || '').indexOf('{' + x.id) !== -1; }); });
				preview = el('div', { className: 'bst-nf-test' },
					el('p', null, el('strong', null, __('Try it', T))),
					used.map(function (x) { return el(c.TextControl, { key: x.id, label: (x.label || x.name) + (x.options ? ' (' + String(x.options).split(/\r\n|\r|\n/).join(' / ') + ')' : ''), value: test[0][x.id] || '', onChange: function (v) { var o = Object.assign({}, test[0]); o[x.id] = v; test[1](o); }, __nextHasNoMarginBottom: true }); }),
					q.status === 'ok'
						? el('table', { className: 'bst-nf-test__table' }, el('tbody', null, q.lines.map(function (l, n) { return el('tr', { key: n }, el('td', null, l.label), el('td', null, window.bsQuote.money(l.amount, cfg))); }), el('tr', null, el('th', null, __('Estimated total', T)), el('th', null, window.bsQuote.money(q.total, cfg)))))
						: el('p', { className: 'description' }, q.status === 'incomplete' ? __('Fill the required fields to see the price.', T) : __('Price to be confirmed: check the formulas and test values.', T))
				);
			}
			var presets = nfPresets(fields);
			body = el(Fragment, null,
				el(c.ToggleControl, { label: __('Show a price quote before sending', T), help: __('The visitor sees an estimate; the server computes it again when the form is sent. No booking or payment.', T), checked: !!pricing.enabled, onChange: function (v) { setPricing({ enabled: v, lines: lines.length ? lines : [{ id: 'l_' + Math.random().toString(36).slice(2, 8), label: __('Price', T), expr: '' }] }); }, __nextHasNoMarginBottom: true }),
				el('div', { className: 'bst-nf-row' }, Object.keys(presets).map(function (k) {
					return el(c.Button, { key: k, disabled: !!presets[k].disabled, variant: 'secondary', size: 'small', onClick: function () { if (window.confirm(__('Replace the fields and prices of this form with the preset?', T))) { props.setAttributes({ fields: presets[k].fields, pricing: presets[k].pricing }); } } }, presets[k].label);
				})),
				presets.distance.disabled ? el('p', { className: 'description' }, __('To enable delivery by distance, add a distance field and enter valid Photon and OSRM URLs.', T)) : null,
				pricing.enabled ? el(Fragment, null,
					el('div', { className: 'bst-nf-row' },
						el(c.TextControl, { label: __('Currency symbol', T), value: pricing.symbol === undefined ? '₫' : pricing.symbol, onChange: function (v) { setPricing({ symbol: v }); }, __nextHasNoMarginBottom: true }),
						el(c.SelectControl, { label: __('Decimals', T), value: String(pricing.decimals || 0), options: [0, 1, 2, 3].map(function (n) { return { value: String(n), label: String(n) }; }), onChange: function (v) { setPricing({ decimals: parseInt(v, 10) }); }, __nextHasNoMarginBottom: true })
					),
					el('p', { className: 'description' }, __('Formulas: + − × ÷ ( ), min(), max(), round(x, digits), ceil(), floor(), if(condition, then, else), tier(x, below, value, …, otherwise), comparisons > < >= <= == !=. {f_…} is a field (its number, or the price of the picked options), {f_…=Option} is 1 when that option is picked, {l_…} is another line.', T)),
					lines.map(function (l, j) {
						return el('div', { key: l.id || j, className: 'bst-nf-item is-open' },
							el('div', { className: 'bst-nf-item__body' },
								el(c.TextControl, { label: __('Line label', T), value: l.label || '', onChange: function (v) { setLine(j, 'label', v); }, __nextHasNoMarginBottom: true }),
								el(c.TextareaControl, { label: __('Formula', T) + ' {' + l.id + '}', value: l.expr || '', rows: 2, onChange: function (v) { setLine(j, 'expr', v); }, __nextHasNoMarginBottom: true }),
								el(c.SelectControl, { label: __('Insert', T), value: '', options: refOpts.filter(function (o) { return o.value !== '{' + l.id + '}'; }), onChange: function (v) { if (v) { setLine(j, 'expr', String(l.expr || '') + (l.expr ? ' ' : '') + v); } }, __nextHasNoMarginBottom: true }),
								qProblems[l.id] ? el(c.Notice, { status: 'error', isDismissible: false }, qProblems[l.id].join(' ')) : null,
								el('div', { className: 'bst-nf-row' },
									el(c.Button, { size: 'small', icon: 'arrow-up-alt2', label: __('Move up', T), disabled: j === 0, onClick: function () { var n = lines.slice(); n.splice(j - 1, 0, n.splice(j, 1)[0]); setPricing({ lines: n }); } }),
									el(c.Button, { variant: 'link', isDestructive: true, onClick: function () { setPricing({ lines: lines.filter(function (x, n) { return n !== j; }) }); } }, __('Remove line', T))
								)
							)
						);
					}),
					el(c.Button, { variant: 'secondary', icon: 'plus', onClick: function () { setPricing({ lines: lines.concat([{ id: 'l_' + Math.random().toString(36).slice(2, 8), label: __('New line', T), expr: '' }]) }); } }, __('Add price line', T)),
					el(c.TextControl, { label: __('Note under the price', T), help: __('For example what is included or not.', T), value: pricing.note || '', onChange: function (v) { setPricing({ note: v }); }, __nextHasNoMarginBottom: true }),
					txt('msgPriceChanged', __('Message when prices changed while the visitor was on the page', T)),
					preview
				) : null
			);
		} else if (tab[0] === 'mail') {
			body = el(Fragment, null,
				el('p', { className: 'description' }, __('Mail tags you can use:', T), el('code', { className: 'bst-nf-tags' }, tags)),
				txt('mailTo', __('To', T), __('Comma for several addresses.', T)),
				txt('mailFrom', __('From', T), __('Use an address on your own domain so SMTP accepts it.', T)),
				txt('mailSubject', __('Subject', T)),
				txt('mailHeaders', __('Additional headers', T), 'Reply-To / Cc / Bcc', 3),
				txt('mailBody', __('Message body', T), null, 9),
				tog('mailExcludeBlank', __('Exclude lines with blank mail tags', T)),
				tog('mailHtml', __('Use HTML content type', T))
			);
		} else if (tab[0] === 'mail2') {
			body = el(Fragment, null,
				el('p', { className: 'description' }, __('Mail (2) is an extra email, e.g. an auto-reply to the visitor.', T)),
				tog('mail2Active', __('Use Mail (2)', T)),
				(a.mail2Active) ? el(Fragment, null,
					txt('mail2To', __('To', T), __('[your-email] = the visitor’s email field.', T)),
					txt('mail2From', __('From', T)),
					txt('mail2Subject', __('Subject', T)),
					txt('mail2Headers', __('Additional headers', T), null, 3),
					txt('mail2Body', __('Message body', T), null, 8)
				) : null
			);
		} else if (tab[0] === 'messages') {
			body = el(Fragment, null,
				txt('msgSuccess', __('Sender’s message was sent successfully', T)),
				txt('msgError', __('Sender’s message failed to send', T)),
				txt('msgInvalid', __('Validation errors occurred', T)),
				txt('msgRequired', __('There is a field the sender must fill in', T)),
				txt('msgEmail', __('Email address that the sender entered is invalid', T)),
				txt('msgTel', __('Telephone number that the sender entered is invalid', T)),
				txt('msgSpam', __('Submission was referred to as spam', T))
			);
		}
		var smtpOk = mail.smtp && mail.mailer && mail.mailer !== 'mail';
		return el(Panel, { title: __('Fields & email', T), initialOpen: true, className: 'bst-nf-panel' },
			el('div', { className: 'bst-nf-tabs', role: 'tablist' }, TABS.map(function (t) { return el('button', { key: t[0], type: 'button', role: 'tab', 'aria-selected': tab[0] === t[0], className: 'bst-nf-tab' + (tab[0] === t[0] ? ' is-active' : ''), onClick: function () { tab[1](t[0]); } }, t[1]); })),
			body,
			el('div', { className: 'bst-form-send__smtp ' + (smtpOk ? 'is-ok' : 'is-warn'), style: { marginTop: 14 } },
				el('strong', null, mail.notice || (smtpOk ? __('Emails go through WP Mail SMTP', T) : __('Install / set up WP Mail SMTP so emails are delivered', T))),
				mail.smtp ? el('span', { className: 'bst-form-send__links' }, el(c.ExternalLink, { href: mail.settings }, __('SMTP settings', T)), ' · ', el(c.ExternalLink, { href: mail.test }, __('Send a test email', T))) : el(c.ExternalLink, { href: mail.install }, __('Install WP Mail SMTP', T))
			)
		);
	}

	// Import form: copy fields, mail, messages and price of a form made before into this block; it becomes its own form.
	function FormImport(props) {
		var T = 'bigspy-ai-theme-wp';
		var st = useState({ code: '', busy: false, msg: '', ok: false });
		var s = st[0];
		var set = function (p) { st[1](Object.assign({}, s, p)); };
		var run = function () {
			var m = /id\s*=\s*["']?([a-z0-9_-]+)/i.exec(s.code);
			var key = (m ? m[1] : s.code.trim()).toLowerCase();
			if (!key) { return; }
			if (key === props.attributes.formKey) { set({ msg: __('That is this form.', T), ok: false }); return; }
			set({ busy: true, msg: '' });
			wp.apiFetch({ path: '/bst-form/v1/source?id=' + encodeURIComponent(key) }).then(function (src) {
				src.formKey = 'f' + Math.random().toString(36).slice(2, 10);
				props.setAttributes(src);
				st[1]({ code: '', busy: false, ok: true, msg: __('Imported. This is now its own form with a new shortcode: edit it freely, the original stays as it was.', T) });
			}, function (e) { set({ busy: false, ok: false, msg: (e && e.message) || __('Form not found.', T) }); });
		};
		return el(Panel, { title: __('Import form', T), initialOpen: false },
			el(c.TextControl, { label: __('Paste a form shortcode', T), help: __('Copies the fields, emails, messages and price of a form you made before into this block. To show the same form unchanged, paste the shortcode in a Shortcode or Code block instead.', T), value: s.code, placeholder: '[bst_form id="…"]', onChange: function (v) { set({ code: v, msg: '' }); }, __nextHasNoMarginBottom: true }),
			el(c.Button, { variant: 'primary', isBusy: s.busy, disabled: s.busy || !s.code.trim(), onClick: run, style: { marginTop: 8 } }, __('Import', T)),
			s.msg ? el(c.Notice, { status: s.ok ? 'success' : 'error', isDismissible: false }, s.msg) : null
		);
	}

	function FormSending(props) {
		var a = props.attributes;
		var T = 'bigspy-ai-theme-wp';
		var mail = B.formMail || {};
		var st = wp.element.useState({ loading: false, recipient: '', subject: '', loadedFor: 0, saving: false, msg: '' });
		var s = st[0];
		var set = function (o) { st[1](function (prev) { return Object.assign({}, prev, o); }); };
		var isCf7 = (a.provider || 'cf7') === 'cf7' && a.formId;
		wp.element.useEffect(function () {
			if (!isCf7 || s.loadedFor === a.formId) {
				return;
			}
			set({ loading: true, msg: '' });
			wp.apiFetch({ path: '/contact-form-7/v1/contact-forms/' + a.formId }).then(function (f) {
				var m = (f.properties && f.properties.mail) || {};
				set({ loading: false, loadedFor: a.formId, recipient: m.recipient || '', subject: m.subject || '' });
			}).catch(function () { set({ loading: false, loadedFor: a.formId, msg: __('Could not read the form. Open it in Contact Form 7 to edit the mail settings.', T) }); });
		}, [a.formId, a.provider]);
		var saveMail = function () {
			set({ saving: true, msg: '' });
			wp.apiFetch({ path: '/contact-form-7/v1/contact-forms/' + a.formId }).then(function (f) {
				var props2 = f.properties || {};
				var m = Object.assign({}, props2.mail || {}, { recipient: s.recipient, subject: s.subject });
				return wp.apiFetch({ path: '/contact-form-7/v1/contact-forms/' + a.formId, method: 'POST', data: { title: f.title, locale: f.locale, form: props2.form, mail: m, mail_2: props2.mail_2, messages: props2.messages, additional_settings: props2.additional_settings } });
			}).then(function () { set({ saving: false, msg: __('Saved to the form.', T) }); })
				.catch(function (e) { set({ saving: false, msg: (e && e.message) || __('Could not save. Edit it in Contact Form 7.', T) }); });
		};
		var mailerNames = { mail: __('PHP mail (default, may land in spam)', T), smtp: 'Other SMTP', gmail: 'Google / Gmail', outlook: 'Microsoft 365 / Outlook', sendlayer: 'SendLayer', smtpcom: 'SMTP.com', sendinblue: 'Brevo', mailgun: 'Mailgun', sendgrid: 'SendGrid', postmark: 'Postmark', sparkpost: 'SparkPost', amazonses: 'Amazon SES', zoho: 'Zoho Mail', elasticemail: 'Elastic Email', mailjet: 'Mailjet', smtp2go: 'SMTP2GO', resend: 'Resend' };
		var smtpOk = mail.smtp && mail.mailer && mail.mailer !== 'mail';
		return el(Panel, { title: __('Email notification', T), initialOpen: !!a.formId },
			!a.formId ? el('p', { className: 'description' }, __('Choose a form first.', T)) : null,
			isCf7 ? el(Fragment, null,
				el('p', { className: 'bst-form-send__label' }, __('Email notification', T)),
				s.loading ? el(c.Spinner) : el(Fragment, null,
					el(c.TextControl, { label: __('Send to (comma for several)', T), value: s.recipient, placeholder: 'you@example.com', onChange: function (v) { set({ recipient: v }); }, help: __('[_site_admin_email] = the site admin email.', T), __nextHasNoMarginBottom: true }),
					el(c.TextControl, { label: __('Email subject', T), value: s.subject, onChange: function (v) { set({ subject: v }); }, __nextHasNoMarginBottom: true }),
					el('div', { className: 'bst-form-send__row' },
						el(c.Button, { variant: 'secondary', isBusy: s.saving, disabled: s.saving, onClick: saveMail }, __('Save to form', T)),
						el(c.ExternalLink, { href: (B.formEditUrl || '') + a.formId }, __('All form & mail settings', T))
					)
				),
				s.msg ? el('p', { className: 'bst-form-send__msg' }, s.msg) : null
			) : (a.formId ? el(c.ExternalLink, { href: B.formNewUrl }, __('Edit this form in WPForms', T)) : null),
			el('p', { className: 'bst-form-send__label' }, __('Email delivery (SMTP)', T)),
			el('div', { className: 'bst-form-send__smtp ' + (smtpOk ? 'is-ok' : 'is-warn') },
				el('strong', null, mail.notice || (smtpOk ? __('Sending through WP Mail SMTP', T) : (mail.smtp ? __('WP Mail SMTP is active but not set up', T) : __('No SMTP plugin', T)))),
				mail.mailer && el('span', null, __('Mailer:', T) + ' ' + (mailerNames[mail.mailer] || mail.mailer) + (mail.from ? ' · ' + __('From:', T) + ' ' + mail.from : '')),
				mail.smtp ? el('span', { className: 'bst-form-send__links' }, el(c.ExternalLink, { href: mail.settings }, __('SMTP settings', T)), ' · ', el(c.ExternalLink, { href: mail.test }, __('Send a test email', T)))
					: el(c.ExternalLink, { href: mail.install }, __('Install WP Mail SMTP (recommended)', T))
			)
		);
	}

	/* After sending: show a thank-you message, or go to a thank-you page picked from the site's pages. */
	function FormAfterSend(props) {
		var a = props.attributes;
		var T = 'bigspy-ai-theme-wp';
		var D = B.formNative || {};
		var native = a.provider === 'bigspy';
		var mode = useState(a.redirectUrl ? 'page' : 'message');
		var search = useState('');
		var busy = useState(false);
		var pages = wp.data.useSelect(function (sel) {
			return sel('core').getEntityRecords('postType', 'page', { per_page: 20, search: search[0] || undefined, status: 'publish', _fields: 'id,title,link' }) || [];
		}, [search[0]]);
		var path = function (link) { try { var u = new URL(link); return u.origin === window.location.origin ? u.pathname : link; } catch (e) { return link; } };
		var opts = pages.map(function (pg) { return { value: path(pg.link), label: (pg.title && pg.title.rendered ? pg.title.rendered.replace(/<[^>]+>/g, '') : '#' + pg.id) + ' — ' + path(pg.link) }; });
		if (a.redirectUrl && !opts.some(function (o) { return o.value === a.redirectUrl; })) { opts.unshift({ value: a.redirectUrl, label: a.redirectUrl }); }
		var tog = function (key, label) { return el(c.ToggleControl, { label: label, checked: a[key] === undefined ? !!D[key] : !!a[key], onChange: function (v) { var o = {}; o[key] = v; props.setAttributes(o); }, __nextHasNoMarginBottom: true }); };
		var makePage = function () {
			busy[1](true);
			wp.apiFetch({ path: '/wp/v2/pages', method: 'POST', data: { title: __('Thank you', T), status: 'publish', content: '<!-- wp:heading {"textAlign":"center"} --><h2 class="wp-block-heading has-text-align-center">' + __('Thank you!', T) + '</h2><!-- /wp:heading --><!-- wp:paragraph {"align":"center"} --><p class="has-text-align-center">' + __('We have received your information and will contact you shortly.', T) + '</p><!-- /wp:paragraph -->' } })
				.then(function (pg) { busy[1](false); props.setAttributes({ redirectUrl: path(pg.link) }); })
				.catch(function () { busy[1](false); });
		};
		return el(Panel, { title: __('After sending', T), initialOpen: false },
			el(c.RadioControl, { label: __('When the visitor sends the form', T), selected: mode[0], options: [{ value: 'message', label: __('Show a thank-you message', T) }, { value: 'page', label: __('Go to a thank-you page', T) }], onChange: function (v) { mode[1](v); if (v === 'message') { props.setAttributes({ redirectUrl: '' }); } } }),
			mode[0] === 'page' ? el(Fragment, null,
				el(c.ComboboxControl, { label: __('Thank-you page', T), help: __('Type to search your pages. A thank-you page lets Google Ads, Analytics or the Facebook Pixel count conversions.', T), value: a.redirectUrl || '', options: opts, onFilterValueChange: function (v) { search[1](v); }, onChange: function (v) { props.setAttributes({ redirectUrl: v || '' }); }, __nextHasNoMarginBottom: true }),
				el(c.TextControl, { label: __('Or a link', T), value: a.redirectUrl || '', placeholder: '/cam-on/', onChange: function (v) { props.setAttributes({ redirectUrl: v }); }, __nextHasNoMarginBottom: true }),
				el(c.Button, { variant: 'secondary', size: 'small', isBusy: busy[0], disabled: busy[0], onClick: makePage }, __('Create a thank-you page', T)),
				a.redirectUrl ? el(c.RangeControl, { label: __('Wait before going (seconds)', T), min: 0, max: 30, value: a.redirectDelay || 0, onChange: function (v) { props.setAttributes({ redirectDelay: v || 0 }); }, __nextHasNoMarginBottom: true }) : null,
				a.redirectUrl && native ? tog('redirectNewTab', __('Open in a new tab', T)) : null,
				a.redirectUrl && native ? tog('redirectPass', __('Send the answers to the page in the link (for a personal greeting)', T)) : null
			) : null,
			el(c.TextControl, { label: __('Thank-you message', T), value: a.successText || '', placeholder: native ? (D.msgSuccess || '') : __('Thanks! We will call you back shortly.', T), onChange: function (v) { props.setAttributes({ successText: v }); }, __nextHasNoMarginBottom: true }),
			el(c.ToggleControl, { label: __('Hide the form after sending', T), checked: !!a.hideOnSuccess, onChange: function (v) { props.setAttributes({ hideOnSuccess: v }); }, __nextHasNoMarginBottom: true }),
			native ? tog('saveEntries', __('Save every entry in Form entries', T)) : null,
			native ? el(c.ExternalLink, { href: B.formEntries }, __('Open Form entries', T)) : null
		);
	}

	register('form', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var forms = B.forms || [];
		var providers = B.formProviders || {};
		var options = [{ value: '', label: __('— Choose a form —', 'bigspy-ai-theme-wp') }, { value: 'bigspy:0', label: __('★ Built-in form (no plugin needed)', 'bigspy-ai-theme-wp') }].concat(forms.map(function (f) {
			return { value: f[0] + ':' + f[1], label: f[2] + (Object.keys(providers).length > 1 ? ' (' + providers[f[0]] + ')' : '') };
		}));
		var pick = el(c.SelectControl, {
			label: __('Form', 'bigspy-ai-theme-wp'),
			value: a.provider === 'bigspy' ? 'bigspy:0' : (a.formId ? a.provider + ':' + a.formId : ''),
			options: options,
			onChange: function (v) { var p = v.split(':'); props.setAttributes({ provider: p[0] || 'cf7', formId: parseInt(p[1], 10) || 0 }); },
			__nextHasNoMarginBottom: true
		});
		var noPlugin = false;
		var applyTemplate = function (t) {
			var next = Object.assign({}, FORM_RESET, { imagePosition: a.imagePosition || 'left', align: 'left' }, t[2]);
			if (!t[2].imagePosition && a.imagePosition === 'background') {
				next.imagePosition = 'left';
			}
			props.setAttributes(next);
		};
		var choice = function (label, key, list) {
			return el('div', { className: 'bst-choice' },
				el('span', { className: 'bst-choice__label' }, label),
				el('div', { className: 'bst-choice__row' }, list.map(function (o) {
					return el('button', { key: o[0], type: 'button', className: 'bst-choice__item' + ((a[key] || list[0][0]) === o[0] ? ' is-selected' : ''), onClick: function () { var x = {}; x[key] = o[0]; props.setAttributes(x); } }, o[1]);
				}))
			);
		};
		var blockPreview = a.formId || a.provider === 'bigspy' ? dynamicPreview('form', props) : el(FormSample, Object.assign({}, props, {
			hint: noPlugin ? __('Preview with sample fields. Install Contact Form 7 to collect real messages.', 'bigspy-ai-theme-wp') : __('Preview with sample fields — choose your form in the toolbar or sidebar.', 'bigspy-ai-theme-wp')
		}));
		var toolbar = el(be.BlockControls, null,
			el(c.ToolbarGroup, null,
				el(c.Dropdown, {
					popoverProps: { placement: 'bottom-start' },
					renderToggle: function (o) { return el(c.ToolbarButton, { icon: 'layout', label: __('Form look', 'bigspy-ai-theme-wp'), onClick: o.onToggle, isPressed: o.isOpen }, __('Look', 'bigspy-ai-theme-wp')); },
					renderContent: function (o) {
						return el('div', { className: 'bst-form-templates bst-form-templates--popover' }, FORM_TEMPLATES.map(function (t) {
							return el('button', { key: t[0], type: 'button', className: 'bst-form-templates__item', onClick: function () { applyTemplate(t); o.onClose(); } }, el(FormThumb, { template: t }), el('em', null, t[1]));
						}));
					}
				}),
				el(FormColorsDropdown, props),
				el(c.ToolbarDropdownMenu, {
					icon: 'controls-play',
					label: __('Button hover effect', 'bigspy-ai-theme-wp'),
					controls: FORM_EFFECTS.map(function (fx) { return { title: fx[1], isActive: (a.buttonEffect || 'lift') === fx[0], onClick: function () { props.setAttributes({ buttonEffect: fx[0] }); } }; })
				})
			),
			!noPlugin ? el(c.ToolbarGroup, null, el(c.Dropdown, {
				popoverProps: { placement: 'bottom-start' },
				renderToggle: function (o) { return el(c.ToolbarButton, { icon: 'feedback', label: __('Choose form', 'bigspy-ai-theme-wp'), onClick: o.onToggle, isPressed: o.isOpen }, a.formId ? __('Form', 'bigspy-ai-theme-wp') + ' ✓' : __('Choose form', 'bigspy-ai-theme-wp')); },
				renderContent: function () { return el('div', { style: { padding: 12, minWidth: 260 } }, pick, el(c.ExternalLink, { href: B.formNewUrl }, __('Create a new form', 'bigspy-ai-theme-wp'))); }
			})) : null
		);

		return el(Fragment, null,
			toolbar,
			el(Inspector, null,
				el(Panel, { title: __('Form', 'bigspy-ai-theme-wp') },
					noPlugin ? el('p', null, __('Install and activate Contact Form 7 (or WPForms) to use this block.', 'bigspy-ai-theme-wp')) : pick,
					el(c.ExternalLink, { href: B.formNewUrl }, noPlugin ? __('Install Contact Form 7', 'bigspy-ai-theme-wp') : __('Create a new form', 'bigspy-ai-theme-wp'))
				),
				a.provider === 'bigspy' ? el(FormImport, props) : null,
				a.provider === 'bigspy' ? el(NativeFormPanels, props) : el(FormSending, props),
				el(FormAfterSend, props),
				el(Panel, { title: __('Heading & text', 'bigspy-ai-theme-wp'), initialOpen: false },
					el(Text, Object.assign({ label: __('Small label above the title', 'bigspy-ai-theme-wp') }, bind('kicker'))),
					el(Text, Object.assign({ label: __('Title', 'bigspy-ai-theme-wp') }, bind('title'))),
					el(c.TextareaControl, { label: __('Description', 'bigspy-ai-theme-wp'), value: a.description, onChange: function (v) { props.setAttributes({ description: v }); }, __nextHasNoMarginBottom: true }),
					el(Text, Object.assign({ label: __('Note under the form (e.g. "We never share your phone number")', 'bigspy-ai-theme-wp') }, bind('note'))),
					el(Select, Object.assign({ label: __('Heading align', 'bigspy-ai-theme-wp'), options: { left: __('Left', 'bigspy-ai-theme-wp'), center: __('Center', 'bigspy-ai-theme-wp') } }, bind('align')))
				)
			),
			el(be.InspectorControls, { group: 'styles' },
				el(Panel, { title: __('Ready-made looks', 'bigspy-ai-theme-wp') },
					el('p', { className: 'description' }, __('Click a look to apply it, then fine-tune below.', 'bigspy-ai-theme-wp')),
					el('div', { className: 'bst-form-templates' }, FORM_TEMPLATES.map(function (t) {
						return el('button', { key: t[0], type: 'button', className: 'bst-form-templates__item', onClick: function () { applyTemplate(t); } }, el(FormThumb, { template: t }), el('em', null, t[1]));
					}))
				),
				el(Panel, { title: __('Input fields', 'bigspy-ai-theme-wp'), initialOpen: false },
					choice(__('Field style', 'bigspy-ai-theme-wp'), 'formStyle', [['default', __('Theme', 'bigspy-ai-theme-wp')], ['outline', __('Outline', 'bigspy-ai-theme-wp')], ['underline', __('Line', 'bigspy-ai-theme-wp')], ['filled', __('Filled', 'bigspy-ai-theme-wp')], ['rounded', __('Pill', 'bigspy-ai-theme-wp')], ['shadow', __('Shadow', 'bigspy-ai-theme-wp')]]),
					el(Range, Object.assign({ label: __('Corner radius (px, -1 = style default)', 'bigspy-ai-theme-wp'), min: -1, max: 40 }, bind('radius'))),
					choice(__('Field size', 'bigspy-ai-theme-wp'), 'fieldSize', [['sm', 'S'], ['md', 'M'], ['lg', 'L']]),
					choice(__('Labels', 'bigspy-ai-theme-wp'), 'labelStyle', [['top', __('Above', 'bigspy-ai-theme-wp')], ['small', __('Small caps', 'bigspy-ai-theme-wp')], ['hidden', __('Hidden', 'bigspy-ai-theme-wp')]]),
					el(Range, Object.assign({ label: __('Border width (px, -1 = default)', 'bigspy-ai-theme-wp'), min: -1, max: 4 }, bind('borderWidth'))),
					el(Range, Object.assign({ label: __('Space between fields (px, -1 = default)', 'bigspy-ai-theme-wp'), min: -1, max: 40 }, bind('gap')))
				),
				el(B.ColorPanel, { title: __('Field colors', 'bigspy-ai-theme-wp'), settings: [
					{ label: __('Field background', 'bigspy-ai-theme-wp'), value: a.fieldBg, onChange: function (v) { props.setAttributes({ fieldBg: v || '' }); } },
					{ label: __('Field border', 'bigspy-ai-theme-wp'), value: a.borderColor, onChange: function (v) { props.setAttributes({ borderColor: v || '' }); } },
					{ label: __('Field focus ring', 'bigspy-ai-theme-wp'), value: a.focusColor, onChange: function (v) { props.setAttributes({ focusColor: v || '' }); } },
					{ label: __('Labels', 'bigspy-ai-theme-wp'), value: a.labelColor, onChange: function (v) { props.setAttributes({ labelColor: v || '' }); } }
				] }),
				el(Panel, { title: __('Submit button', 'bigspy-ai-theme-wp'), initialOpen: false },
					choice(__('Style', 'bigspy-ai-theme-wp'), 'buttonStyle', [['solid', __('Solid', 'bigspy-ai-theme-wp')], ['gradient', __('Gradient', 'bigspy-ai-theme-wp')], ['pill', __('Pill', 'bigspy-ai-theme-wp')], ['outline', __('Outline', 'bigspy-ai-theme-wp')], ['shade', '3D'], ['glow', __('Glow', 'bigspy-ai-theme-wp')]]),
					choice(__('Position', 'bigspy-ai-theme-wp'), 'buttonAlign', [['left', __('Left', 'bigspy-ai-theme-wp')], ['center', __('Center', 'bigspy-ai-theme-wp')], ['right', __('Right', 'bigspy-ai-theme-wp')], ['full', __('Full', 'bigspy-ai-theme-wp')]]),
					choice(__('Hover effect', 'bigspy-ai-theme-wp'), 'buttonEffect', FORM_EFFECTS),
					el(Toggle, Object.assign({ label: __('Arrow on the button', 'bigspy-ai-theme-wp') }, bind('buttonIcon', true)))
				),
				el(B.ColorPanel, { title: __('Button colors', 'bigspy-ai-theme-wp'), settings: [
					{ label: __('Button', 'bigspy-ai-theme-wp'), value: a.buttonBg, onChange: function (v) { props.setAttributes({ buttonBg: v || '' }); } },
					{ label: __('Button text', 'bigspy-ai-theme-wp'), value: a.buttonText, onChange: function (v) { props.setAttributes({ buttonText: v || '' }); } },
					{ label: __('Button on hover', 'bigspy-ai-theme-wp'), value: a.buttonHoverBg, onChange: function (v) { props.setAttributes({ buttonHoverBg: v || '' }); } },
					{ label: __('Button text on hover', 'bigspy-ai-theme-wp'), value: a.buttonHoverText, onChange: function (v) { props.setAttributes({ buttonHoverText: v || '' }); } }
				] }),
				el(Panel, { title: __('Layout, box & image', 'bigspy-ai-theme-wp'), initialOpen: false },
					choice(__('Layout', 'bigspy-ai-theme-wp'), 'layout', [['stack', __('Stacked', 'bigspy-ai-theme-wp')], ['2col', __('2 columns', 'bigspy-ai-theme-wp')], ['inline', __('One line', 'bigspy-ai-theme-wp')]]),
					el(Range, Object.assign({ label: __('Max width (px, 0 = full)', 'bigspy-ai-theme-wp'), max: 1400, step: 10 }, bind('maxWidth'))),
					choice(__('Box', 'bigspy-ai-theme-wp'), 'boxStyle', [['none', __('None', 'bigspy-ai-theme-wp')], ['card', __('Card', 'bigspy-ai-theme-wp')], ['soft', __('Soft', 'bigspy-ai-theme-wp')], ['gradient', __('Gradient', 'bigspy-ai-theme-wp')], ['gradient-border', __('Gradient border', 'bigspy-ai-theme-wp')], ['glass', __('Glass', 'bigspy-ai-theme-wp')], ['dark', __('Dark', 'bigspy-ai-theme-wp')]]),
					el(B.MediaPicker, { label: __('Image (side or background)', 'bigspy-ai-theme-wp'), id: a.imageId, url: a.imageUrl, onChange: function (m) { props.setAttributes({ imageId: m.id || 0, imageUrl: m.url || '', imageAlt: m.alt || '' }); } }),
					a.imageUrl ? choice(__('Image position', 'bigspy-ai-theme-wp'), 'imagePosition', [['left', __('Left', 'bigspy-ai-theme-wp')], ['right', __('Right', 'bigspy-ai-theme-wp')], ['background', __('Background', 'bigspy-ai-theme-wp')]]) : null,
					el(Range, Object.assign({ label: __('Box border width (px, -1 = style default)', 'bigspy-ai-theme-wp'), min: -1, max: 8 }, bind('boxBorderWidth'))),
					el(Range, Object.assign({ label: __('Box shadow (-1 = style default, 0 = none)', 'bigspy-ai-theme-wp'), min: -1, max: 5 }, bind('boxShadow'))),
					el(Range, Object.assign({ label: __('Box padding (px, -1 = auto)', 'bigspy-ai-theme-wp'), min: -1, max: 100 }, bind('boxPadding')))
				),
				el(B.ColorPanel, { title: __('Box & text colors', 'bigspy-ai-theme-wp'), settings: [
					{ label: __('Accent (button, focus)', 'bigspy-ai-theme-wp'), value: a.accent, onChange: function (v) { props.setAttributes({ accent: v || '' }); } },
					{ label: __('Second accent (gradients)', 'bigspy-ai-theme-wp'), value: a.accent2, onChange: function (v) { props.setAttributes({ accent2: v || '' }); } },
					{ label: __('Box background', 'bigspy-ai-theme-wp'), value: a.boxBg, onChange: function (v) { props.setAttributes({ boxBg: v || '' }); } },
					{ label: __('Box border', 'bigspy-ai-theme-wp'), value: a.boxBorderColor, onChange: function (v) { props.setAttributes({ boxBorderColor: v || '' }); } },
					{ label: __('Text', 'bigspy-ai-theme-wp'), value: a.textColor, onChange: function (v) { props.setAttributes({ textColor: v || '' }); } }
				] })
			),
			blockPreview
		);
	});
	/* ================================================================ Team member */
	register('team-member', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var setImage = function (m) { props.setAttributes({ imageId: m.id || 0, imageUrl: (m.sizes && m.sizes.large ? m.sizes.large.url : m.url) || '' }); };
		var blockProps = useBlockProps({ className: 'bs-team bs-team--' + a.style + ' bs-team--align-' + a.align, style: styleVars({ '--bs-team-accent': a.accent }) });
		var ratio = a.style === 'round' ? '1-1' : a.ratio;
		var nets = ['facebook', 'zalo', 'instagram', 'tiktok', 'linkedin', 'mail', 'phone'];
		return el(Fragment, null,
			el(be.BlockControls, null, el(c.ToolbarGroup, null, el(be.MediaReplaceFlow, { mediaId: a.imageId, mediaURL: a.imageUrl, allowedTypes: ['image'], accept: 'image/*', onSelect: setImage, name: a.imageUrl ? __('Replace photo', 'bigspy-ai-theme-wp') : __('Add photo', 'bigspy-ai-theme-wp') }))),
			el(Inspector, null,
				el(Panel, { title: __('Team member', 'bigspy-ai-theme-wp') },
					el(B.MediaPicker, { id: a.imageId, url: a.imageUrl, onChange: setImage }),
					sliderChoice(props, __('Style', 'bigspy-ai-theme-wp'), 'style', [['card', __('Card', 'bigspy-ai-theme-wp')], ['overlay', __('Overlay', 'bigspy-ai-theme-wp')], ['round', __('Round photo', 'bigspy-ai-theme-wp')], ['minimal', __('Minimal', 'bigspy-ai-theme-wp')]]),
					a.style !== 'round' ? sliderChoice(props, __('Photo ratio', 'bigspy-ai-theme-wp'), 'ratio', [['1-1', '1:1'], ['3-4', '3:4'], ['4-3', '4:3']]) : null,
					sliderChoice(props, __('Align', 'bigspy-ai-theme-wp'), 'align', [['center', __('Center', 'bigspy-ai-theme-wp')], ['left', __('Left', 'bigspy-ai-theme-wp')]])
				),
				el(Panel, { title: __('Social links', 'bigspy-ai-theme-wp'), initialOpen: false }, nets.map(function (k) { return el(Text, Object.assign({ key: k, label: k.charAt(0).toUpperCase() + k.slice(1) }, bind(k))); })),
				el(B.ColorPanel, { title: __('Accent color', 'bigspy-ai-theme-wp'), settings: [{ label: __('Accent', 'bigspy-ai-theme-wp'), value: a.accent, onChange: function (v) { props.setAttributes({ accent: v || '' }); } }] })
			),
			el('div', blockProps,
				a.imageUrl ? el('div', { className: 'bs-team__media bs-ratio bs-ratio--' + ratio }, el('img', { className: 'bs-team__img', src: a.imageUrl, alt: '' }))
					: el(be.MediaPlaceholder, { icon: 'businessperson', labels: { title: __('Photo', 'bigspy-ai-theme-wp') }, accept: 'image/*', allowedTypes: ['image'], onSelect: setImage }),
				el('div', { className: 'bs-team__body' },
					el(RichText, { tagName: 'h3', className: 'bs-team__name', value: a.name, allowedFormats: [], placeholder: __('Name', 'bigspy-ai-theme-wp'), onChange: function (v) { props.setAttributes({ name: v }); } }),
					el(RichText, { tagName: 'p', className: 'bs-team__role', value: a.role, allowedFormats: [], placeholder: __('Role', 'bigspy-ai-theme-wp'), onChange: function (v) { props.setAttributes({ role: v }); } }),
					el(RichText, { tagName: 'p', className: 'bs-team__bio', value: a.bio, allowedFormats: [], placeholder: __('Short bio (optional)', 'bigspy-ai-theme-wp'), onChange: function (v) { props.setAttributes({ bio: v }); } }),
					el('div', { className: 'bs-team__social' }, nets.filter(function (k) { return a[k]; }).map(function (k) { return el('span', { key: k }, el(B.Icon, { name: k, size: 16 })); }))
				)
			)
		);
	});

	/* ================================================================ Price table */
	register('price-table', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var lines = String(a.features || '').split(/\n/).map(function (l) { return l.trim(); }).filter(Boolean);
		var blockProps = useBlockProps({ className: 'bs-price bs-price--' + a.style + (a.featured ? ' is-featured' : '') + ' bs-price--align-' + a.align, style: styleVars({ '--bs-price-accent': a.accent }) });
		var rt = function (key, tag, cls, ph) {
			return el(RichText, { tagName: tag, className: cls, value: a[key], allowedFormats: [], placeholder: ph, onChange: function (v) { var o = {}; o[key] = v; props.setAttributes(o); } });
		};
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Price table', 'bigspy-ai-theme-wp') },
					sliderChoice(props, __('Style', 'bigspy-ai-theme-wp'), 'style', [['card', __('Card', 'bigspy-ai-theme-wp')], ['bordered', __('Bordered', 'bigspy-ai-theme-wp')], ['gradient', __('Gradient', 'bigspy-ai-theme-wp')], ['minimal', __('Minimal', 'bigspy-ai-theme-wp')]]),
					el(Toggle, Object.assign({ label: __('Highlight this plan (popular)', 'bigspy-ai-theme-wp') }, bind('featured', true))),
					a.featured ? el(Text, Object.assign({ label: __('Badge text', 'bigspy-ai-theme-wp') }, bind('badge'))) : null,
					el(Text, Object.assign({ label: __('Old price (crossed out, optional)', 'bigspy-ai-theme-wp') }, bind('oldPrice'))),
					el(c.TextareaControl, { label: __('Features – one per line. Start a line with “-” for a feature NOT included.', 'bigspy-ai-theme-wp'), value: a.features, rows: 6, onChange: function (v) { props.setAttributes({ features: v }); }, __nextHasNoMarginBottom: true }),
					el(Text, Object.assign({ label: __('Button link', 'bigspy-ai-theme-wp') }, bind('buttonUrl'))),
					sliderChoice(props, __('Align', 'bigspy-ai-theme-wp'), 'align', [['center', __('Center', 'bigspy-ai-theme-wp')], ['left', __('Left', 'bigspy-ai-theme-wp')]])
				),
				el(B.ColorPanel, { title: __('Accent color', 'bigspy-ai-theme-wp'), settings: [{ label: __('Accent', 'bigspy-ai-theme-wp'), value: a.accent, onChange: function (v) { props.setAttributes({ accent: v || '' }); } }] })
			),
			el('div', blockProps,
				a.featured && a.badge ? el('span', { className: 'bs-price__badge' }, a.badge) : null,
				rt('title', 'h3', 'bs-price__title', __('Plan name', 'bigspy-ai-theme-wp')),
				rt('description', 'p', 'bs-price__desc', __('Short description (optional)', 'bigspy-ai-theme-wp')),
				el('div', { className: 'bs-price__amount' }, a.oldPrice ? el('del', { className: 'bs-price__old' }, a.oldPrice) : null, rt('price', 'span', 'bs-price__value', '0đ'), rt('period', 'span', 'bs-price__period', '/ month')),
				el('ul', { className: 'bs-price__features' }, lines.map(function (l, i) {
					var off = l.charAt(0) === '-';
					return el('li', { key: i, className: off ? 'is-off' : 'is-on' }, el(B.Icon, { name: off ? 'close' : 'check', size: 16 }), el('span', null, l.replace(/^[-+\s]+/, '')));
				})),
				el('span', { className: 'bs-btn bs-price__btn' + (a.featured ? '' : ' bs-btn--outline') }, rt('buttonText', 'span', '', __('Button', 'bigspy-ai-theme-wp')))
			)
		);
	});

	/* ================================================================ Video popup */
	register('video-button', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var yt = (a.url || '').match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
		var img = a.imageUrl || (yt ? 'https://i.ytimg.com/vi/' + yt[1] + '/hqdefault.jpg' : '');
		var blockProps = useBlockProps({ className: 'bs-vbtn bs-vbtn--align-' + a.align, style: styleVars({ '--bs-vbtn-size': a.size + 'px', '--bs-vbtn-color': a.color, '--bs-vbtn-radius': a.radius + 'px' }) });
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Video popup', 'bigspy-ai-theme-wp') },
					el(Text, Object.assign({ label: __('YouTube, Vimeo or .mp4 URL', 'bigspy-ai-theme-wp') }, bind('url'))),
					el(B.MediaPicker, { label: __('Cover image (optional — YouTube thumbnail is used otherwise)', 'bigspy-ai-theme-wp'), id: a.imageId, url: a.imageUrl, onChange: function (m) { props.setAttributes({ imageId: m.id || 0, imageUrl: m.url || '' }); } }),
					el(Text, Object.assign({ label: __('Text next to the button (optional)', 'bigspy-ai-theme-wp') }, bind('label'))),
					el(Range, Object.assign({ label: __('Button size (px)', 'bigspy-ai-theme-wp'), min: 40, max: 140 }, bind('size'))),
					el(Toggle, Object.assign({ label: __('Pulse animation', 'bigspy-ai-theme-wp') }, bind('pulse', true))),
					img ? sliderChoice(props, __('Image ratio', 'bigspy-ai-theme-wp'), 'ratio', [['16-9', '16:9'], ['4-3', '4:3'], ['1-1', '1:1'], ['21-9', '21:9']]) : null,
					img ? el(Range, Object.assign({ label: __('Corner radius (px)', 'bigspy-ai-theme-wp'), max: 60 }, bind('radius'))) : null,
					sliderChoice(props, __('Align', 'bigspy-ai-theme-wp'), 'align', [['left', __('Left', 'bigspy-ai-theme-wp')], ['center', __('Center', 'bigspy-ai-theme-wp')], ['right', __('Right', 'bigspy-ai-theme-wp')]])
				),
				el(B.ColorPanel, { title: __('Button color', 'bigspy-ai-theme-wp'), settings: [{ label: __('Play button', 'bigspy-ai-theme-wp'), value: a.color, onChange: function (v) { props.setAttributes({ color: v || '' }); } }] })
			),
			el('div', blockProps,
				a.url ? el('span', { className: 'bs-vbtn__trigger' + (img ? ' has-image bs-ratio bs-ratio--' + a.ratio : '') },
					img ? el('img', { src: img, alt: '' }) : null,
					el('span', { className: 'bs-vbtn__inner' }, el('span', { className: 'bs-vbtn__play' + (a.pulse ? ' is-pulse' : '') }, el(B.Icon, { name: 'play', size: 28 })), a.label ? el('span', { className: 'bs-vbtn__label' }, a.label) : null)
				) : el(c.Placeholder, { icon: 'controls-play', label: __('Video popup', 'bigspy-ai-theme-wp'), instructions: __('Paste a YouTube, Vimeo or .mp4 URL in the block settings.', 'bigspy-ai-theme-wp') })
			)
		);
	});

	/* ================================================================ Share buttons */
	register('share', function (props) {
		var a = props.attributes;
		var bind = B.binder(props);
		var all = [['facebook', 'Facebook'], ['zalo', 'Zalo'], ['x', 'X'], ['linkedin', 'LinkedIn'], ['pinterest', 'Pinterest'], ['whatsapp', 'WhatsApp'], ['mail', 'Email'], ['telegram', 'Telegram'], ['messenger', 'Messenger'], ['copy', __('Copy link', 'bigspy-ai-theme-wp')], ['print', __('Print', 'bigspy-ai-theme-wp')]];
		var on = String(a.networks || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
		var toggle = function (k, v) {
			var next = all.map(function (n) { return n[0]; }).filter(function (n) { return n === k ? v : on.indexOf(n) !== -1; });
			props.setAttributes({ networks: next.join(',') });
		};
		var blockProps = useBlockProps({ className: 'bs-follow bs-share-block bs-follow--' + a.style + ' bs-follow--' + a.shape + ' bs-follow--align-' + a.align + (a.brand ? ' is-brand' : '') + (a.layout ? ' bs-share--' + a.layout : '') + (a.showText ? ' has-text' : '') + (a.labelPos ? ' bs-share--label-' + a.labelPos : ''), style: { '--bs-follow-color': a.color || undefined, '--bs-follow-bg': a.bgColor || undefined, '--bs-follow-gap': a.gap ? a.gap + 'px' : undefined, '--bs-follow-size': a.size + 'px' } });
		return el(Fragment, null,
			el(Inspector, null,
				el(Panel, { title: __('Share buttons', 'bigspy-ai-theme-wp') },
					el(Text, Object.assign({ label: __('Label', 'bigspy-ai-theme-wp') }, bind('label'))),
					all.map(function (n) { return el(Toggle, { key: n[0], label: n[1], checked: on.indexOf(n[0]) !== -1, onChange: function (v) { toggle(n[0], v); } }); })
				),
				el(Panel, { title: __('Style', 'bigspy-ai-theme-wp') },
					sliderChoice(props, __('Style', 'bigspy-ai-theme-wp'), 'style', [['fill', __('Filled', 'bigspy-ai-theme-wp')], ['outline', __('Outline', 'bigspy-ai-theme-wp')], ['plain', __('Icon only', 'bigspy-ai-theme-wp')]]),
					sliderChoice(props, __('Shape', 'bigspy-ai-theme-wp'), 'shape', [['circle', __('Circle', 'bigspy-ai-theme-wp')], ['rounded', __('Rounded', 'bigspy-ai-theme-wp')], ['square', __('Square', 'bigspy-ai-theme-wp')]]),
					el(Range, Object.assign({ label: __('Size (px)', 'bigspy-ai-theme-wp'), min: 24, max: 80 }, bind('size'))),
					sliderChoice(props, __('Align', 'bigspy-ai-theme-wp'), 'align', [['left', __('Left', 'bigspy-ai-theme-wp')], ['center', __('Center', 'bigspy-ai-theme-wp')], ['right', __('Right', 'bigspy-ai-theme-wp')]]),
					el(Toggle, Object.assign({ label: __('Brand colors', 'bigspy-ai-theme-wp') }, bind('brand', true))),
					el(Select, Object.assign({ label: __('Position', 'bigspy-ai-theme-wp'), options: { '': __('In the content', 'bigspy-ai-theme-wp'), float: __('Floating bar on the left (bottom bar on phones)', 'bigspy-ai-theme-wp'), bottom: __('Bottom bar on phones only', 'bigspy-ai-theme-wp') } }, bind('layout'))),
					el(Toggle, Object.assign({ label: __('Show network names (pill buttons)', 'bigspy-ai-theme-wp') }, bind('showText', true))),
					el(Select, Object.assign({ label: __('Label position', 'bigspy-ai-theme-wp'), options: { '': __('Before the buttons', 'bigspy-ai-theme-wp'), top: __('Above the buttons', 'bigspy-ai-theme-wp'), hidden: __('Hidden (screen readers only)', 'bigspy-ai-theme-wp') } }, bind('labelPos'))),
					el(Range, Object.assign({ label: __('Gap (px, 0 = default)', 'bigspy-ai-theme-wp'), max: 40, reset: 0 }, bind('gap'))),
					!a.brand ? el(B.ColorPanel, { title: __('Colors', 'bigspy-ai-theme-wp'), settings: [
						{ label: __('Buttons', 'bigspy-ai-theme-wp'), value: a.color, onChange: function (v) { props.setAttributes({ color: v || '' }); } },
						{ label: __('Background', 'bigspy-ai-theme-wp'), value: a.bgColor, onChange: function (v) { props.setAttributes({ bgColor: v || '' }); } }
					] }) : null
				)
			),
			el('div', blockProps,
				a.label ? el('span', { className: 'bs-follow__label' }, a.label) : null,
				el('div', { className: 'bs-follow__icons' }, on.map(function (k) { return el('span', { key: k, className: 'bs-follow__link bs-follow__link--' + k }, el(B.Icon, { name: k === 'copy' ? (a.showText ? 'link' : 'check') : k, size: Math.round(a.size * 0.45) }), a.showText ? el('span', { className: 'bs-follow__text' }, (all.filter(function (n) { return n[0] === k; })[0] || [k, k])[1]) : null); }))
			)
		);
	});
})(window.wp);
