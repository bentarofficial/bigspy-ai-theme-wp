(function (wp) {
	'use strict';
	var el = wp.element.createElement;
	var TextControl = wp.components.TextControl;
	wp.blocks.registerBlockType('bst/countdown', {
		edit: function (p) {
			var a = p.attributes;
			return el('div', wp.blockEditor.useBlockProps(),
				el(wp.components.SelectControl, {
					label: 'Kiểu hiển thị', value: a.layout || 'text',
					options: [
						{ label: 'Chữ', value: 'text' },
						{ label: 'Ô số', value: 'boxes' },
						{ label: 'Thanh ngang', value: 'bar' }
					],
					onChange: function (layout) { p.setAttributes({ layout: layout }); }
				}),
				el('div', { className: 'bs-countdown bs-countdown--' + (a.layout || 'text'), 'aria-hidden': true },
					el('span', null, a.label),
					el('time', null, a.layout === 'boxes' ? ['Ngày', 'Giờ', 'Phút', 'Giây'].map(function (unit, i) {
						return el('span', { key: unit }, ['03', '12', '30', '00'][i], el('small', null, unit));
					}) : '3 ngày · 12:30:00')
				),
				el(TextControl, {
					label: 'Nhãn', value: a.label,
					onChange: function (v) { p.setAttributes({ label: v }); }
				}),
				el(TextControl, {
					label: 'Ngày kết thúc ISO có múi giờ',
					help: 'Ví dụ: 2026-12-31T23:59:00+07:00. Đồng hồ dừng khi hết hạn.',
					value: a.deadline,
					onChange: function (v) { p.setAttributes({ deadline: v }); }
				}),
				el(wp.components.ToggleControl, {
					label: 'Ẩn cả khối khi hết hạn', checked: !!a.hideExpired,
					onChange: function (v) { p.setAttributes({ hideExpired: v }); }
				}),
				!a.hideExpired && el(TextControl, {
					label: 'Thông báo hết hạn', value: a.ended,
					onChange: function (v) { p.setAttributes({ ended: v }); }
				})
			);
		},
		save: function () { return null; }
	});
})(window.wp);
