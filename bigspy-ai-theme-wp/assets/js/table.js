/* BIGSPY AI Theme WP – Table block: optional column sorting and row search. Loaded only when a table turns them on. */
(function () {
	'use strict';
	var L = window.bstTableL10n || {};

	function cellText(row, i) {
		var c = row.children[i];
		return c ? c.textContent.trim() : '';
	}

	function toNumber(s) {
		var n = s.replace(/[^\d,.\-]/g, '');
		if (/^-?\d{1,3}([.,]\d{3})+$/.test(n)) {
			n = n.replace(/[.,]/g, '');
		}
		n = parseFloat(n.replace(',', '.'));
		return isNaN(n) ? null : n;
	}

	function initSort(fig, table) {
		var head = table.tHead;
		var body = table.tBodies[0];
		if (!head || !body) {
			return;
		}
		Array.prototype.forEach.call(head.rows[0].cells, function (th, i) {
			var btn = document.createElement('button');
			btn.type = 'button';
			btn.className = 'bs-table__sort';
			btn.setAttribute('aria-label', (L.sort || 'Sort by this column') + ': ' + th.textContent.trim());
			while (th.firstChild) {
				btn.appendChild(th.firstChild);
			}
			th.appendChild(btn);
			btn.addEventListener('click', function () {
				var asc = th.getAttribute('aria-sort') !== 'ascending';
				Array.prototype.forEach.call(head.rows[0].cells, function (o) { o.removeAttribute('aria-sort'); });
				th.setAttribute('aria-sort', asc ? 'ascending' : 'descending');
				var rows = Array.prototype.slice.call(body.rows);
				rows.sort(function (a, b) {
					var x = cellText(a, i), y = cellText(b, i);
					var nx = toNumber(x), ny = toNumber(y);
					var r = nx !== null && ny !== null ? nx - ny : x.localeCompare(y, undefined, { numeric: true, sensitivity: 'base' });
					return asc ? r : -r;
				});
				rows.forEach(function (r) { body.appendChild(r); });
			});
		});
	}

	function initSearch(fig, table) {
		var body = table.tBodies[0];
		if (!body) {
			return;
		}
		var input = document.createElement('input');
		input.type = 'search';
		input.className = 'bs-table__search';
		input.placeholder = L.search || 'Search the table';
		input.setAttribute('aria-label', input.placeholder);
		fig.insertBefore(input, fig.firstChild);
		input.addEventListener('input', function () {
			var q = input.value.trim().toLowerCase();
			Array.prototype.forEach.call(body.rows, function (r) {
				r.hidden = q !== '' && r.textContent.toLowerCase().indexOf(q) === -1;
			});
		});
	}

	// Route fare pattern: match editable row labels and vehicle headings to the local form.
	function initFares(fig, table) {
		var section = fig.closest('.bs-section');
		var forms = section && section.querySelectorAll('form[data-bs-native-form]');
		if (!forms || forms.length !== 1 || !table.tHead || !table.tBodies.length) {
			return;
		}
		var fields = ['route', 'trip', 'car'].map(function (name) {
			return forms[0].querySelector('select[name="' + name + '"]:not([data-bs-search])');
		});
		if (fields.some(function (field) { return !field; })) {
			return;
		}
		function matches(values) {
			return fields.every(function (field, i) {
				return !field.disabled && values[i] && Array.prototype.some.call(field.options, function (option) {
					return !option.disabled && option.value === values[i];
				});
			});
		}
		var fares = new Map();
		Array.prototype.forEach.call(table.tBodies[0].rows, function (row) {
			Array.prototype.forEach.call(row.cells, function (cell, i) {
				var price = cellText(row, i);
				if (i < 2 || !price || cell.children.length) {
					return;
				}
				var values = [cellText(row, 0), cellText(row, 1), cellText(table.tHead.rows[0], i)];
				if (!matches(values)) {
					return;
				}
				// Duplicate combinations cannot be quoted unambiguously.
				var key = JSON.stringify(values);
				fares.set(key, fares.has(key) ? '' : price);
				var button = document.createElement('button');
				button.type = 'button';
				button.textContent = price;
				button.setAttribute('aria-label', [price].concat(values).join(', '));
				button.style.cssText = 'background:none;border:0;padding:0;color:inherit;font:inherit;text-decoration:underline;cursor:pointer;min-height:32px';
				button.addEventListener('click', function () {
					if (!matches(values)) {
						return;
					}
					fields.forEach(function (field, index) { field.value = values[index]; });
					fields.forEach(function (field) { field.dispatchEvent(new Event('change', { bubbles: true })); });
					fields[0].focus();
				});
				cell.replaceChildren(button);
			});
		});
		if (!fares.size) {
			return;
		}
		var quote = document.createElement('output');
		quote.style.overflowWrap = 'anywhere';
		forms[0].prepend(quote);
		var surcharges = forms[0].querySelectorAll('select[name="fare_surcharge"]:not([data-bs-search]), select[name="fare_surcharge_return"]:not([data-bs-search])');
		// Only add whole amounts in the pattern's dot-grouped format.
		function amount(text) {
			return /^(?:0|[1-9]\d*|[1-9]\d{0,2}(?:\.\d{3})+)$/.test(text) ? Number(text.replace(/\./g, '')) : NaN;
		}
		function updateQuote() {
			var values = fields.map(function (field) { return field.value; });
			var price = matches(values) && fares.get(JSON.stringify(values));
			var surcharge = Array.prototype.find.call(surcharges, function (field) { return !field.disabled; });
			if (price && surcharge) {
				var fee = amount(surcharge.value);
				var total = amount(price) + fee;
				if (fee > 0 && Number.isSafeInteger(total)) {
					price += ' + ' + surcharge.value + ' = ' + total.toLocaleString('vi-VN');
				}
			}
			quote.hidden = !price;
			quote.textContent = price ? values.join(' · ') + ' — ' + price : '';
		}
		// Native Form applies visibility on document change. Read the enabled fee afterwards.
		function refreshQuote() {
			if (surcharges.length > 1 && window.bsNfApply) {
				window.bsNfApply(forms[0]);
			}
			updateQuote();
		}
		fields.forEach(function (field) { field.addEventListener('change', refreshQuote); });
		surcharges.forEach(function (field) { field.addEventListener('change', updateQuote); });
		forms[0].addEventListener('reset', function () { setTimeout(refreshQuote, 0); });
		refreshQuote();
	}

	function init() {
		document.querySelectorAll('[data-bs-table]').forEach(function (fig) {
			if (fig._bsTable) {
				return;
			}
			fig._bsTable = true;
			var table = fig.querySelector('table');
			var mode = fig.getAttribute('data-bs-table');
			if (!table) {
				return;
			}
			if (mode.indexOf('sort') !== -1) {
				initSort(fig, table);
			}
			if (mode.indexOf('search') !== -1) {
				initSearch(fig, table);
			}
			if (fig.hasAttribute('data-bs-fares')) {
				initFares(fig, table);
			}
		});
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init);
	} else {
		init();
	}
}());
