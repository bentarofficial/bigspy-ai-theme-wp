(function () {
	'use strict';
	document.querySelectorAll('[data-bs-deadline]').forEach(function (node) {
		var end = Date.parse(node.dataset.bsDeadline), time = node.querySelector('time');
		if (!Number.isFinite(end) || !time) return;

		var digits;
		function tick() {
			var remaining = end - Date.now();
			if (remaining <= 0) {
				if (node.hasAttribute('data-bs-hide-expired')) {
					node.remove();
					return;
				}
				time.textContent = node.dataset.bsEnded;
				return;
			}
			var left = Math.ceil(remaining / 1000);
			var d = Math.floor(left / 86400), h = Math.floor(left % 86400 / 3600);
			var m = Math.floor(left % 3600 / 60), s = left % 60;
			if (node.classList.contains('bs-countdown--boxes')) {
				if (!digits) {
					time.textContent = '';
					digits = ['Ngày', 'Giờ', 'Phút', 'Giây'].map(function (unit) {
						var box = document.createElement('span');
						var digit = document.createTextNode('');
						var label = document.createElement('small');
						label.textContent = unit;
						box.append(digit, label);
						time.appendChild(box);
						return digit;
					});
				}
				[d, h, m, s].forEach(function (value, i) {
					var text = String(value).padStart(2, '0');
					if (digits[i].data !== text) digits[i].data = text;
				});
			} else {
				time.textContent = d + ' ngày · ' + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
			}
			// Align updates with the deadline even if the page loaded mid-second.
			setTimeout(tick, remaining % 1000 || 1000);
		}
		tick();
	});
})();
