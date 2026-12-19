/**
 * Scroll Story and Stacking Cards. Neither blocks or takes over scrolling: CSS sticky does the
 * layout, this script only marks the active story step and adds the card depth effect.
 */
(function () {
	'use strict';
	var motion = window.matchMedia('(prefers-reduced-motion: reduce)');
	// Keep the middle close to 1:1 and ease the first and last 12% into normal page flow.
	function eased(p) {
		var edge = 0.12;
		if (p < edge) { return p * p / (2 * edge * (1 - edge)); }
		if (p > 1 - edge) { return 1 - eased(1 - p); }
		return (p - edge / 2) / (1 - edge);
	}

	function story(root) {
		var steps = Array.prototype.slice.call(root.querySelectorAll(':scope > .bs-story__steps > .bs-story__step'));
		var media = Array.prototype.slice.call(root.querySelectorAll('.bs-story__media-item'));
		var dots = Array.prototype.slice.call(root.querySelectorAll('.bs-story__dot'));
		if (!steps.length) { return; }
		function activate(i) {
			steps.forEach(function (s, n) { s.classList.toggle('is-active', n === i); });
			media.forEach(function (m, n) { m.classList.toggle('is-active', n === i); });
			dots.forEach(function (d, n) { d.classList.toggle('is-active', n === i); });
		}
		// Use the actual viewport height. Percentage root margins can depend on width.
		var active = -1, ticking = false;
		function update() {
			ticking = false;
			if (window.matchMedia('(max-width: 767px)').matches) { return; }
			var middle = window.innerHeight / 2, nearest = 0, distance = Infinity;
			steps.forEach(function (step, i) {
				var r = step.getBoundingClientRect();
				var d = Math.max(0, r.top - middle, middle - r.bottom);
				if (d < distance) { nearest = i; distance = d; }
			});
			if (nearest !== active) { active = nearest; activate(active); }
		}
		function schedule() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
		new IntersectionObserver(function (entries) {
			var method = entries[entries.length - 1].isIntersecting ? 'addEventListener' : 'removeEventListener';
			window[method]('scroll', schedule, { passive: true });
			window[method]('resize', schedule);
			schedule();
		}).observe(root);
		update();
	}

	function stack(root) {
		var cards = Array.prototype.slice.call(root.querySelectorAll(':scope > .bs-stack__card'));
		cards.forEach(function (c, i) { c.style.setProperty('--i', i); });
		if (!root.classList.contains('bs-stack--scale') || cards.length < 2) { return; }
		var ticking = false;
		function update() {
			ticking = false;
			if (motion.matches) { return; }
			// Read before writing. Scaling a card changes its visual rect, not its layout height.
			var boxes = cards.map(function (card) {
				return { top: card.getBoundingClientRect().top, height: card.offsetHeight };
			});
			cards.forEach(function (card, i) {
				var a = boxes[i], b = boxes[i + 1];
				var p = b ? Math.min(1, Math.max(0, 1 - (b.top - a.top) / Math.max(1, a.height))) : 0;
				var value = eased(p).toFixed(3);
				if (card.style.getPropertyValue('--p') !== value) { card.style.setProperty('--p', value); }
			});
		}
		function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
		new IntersectionObserver(function (entries) {
			var inView = entries[entries.length - 1].isIntersecting;
			window[inView ? 'addEventListener' : 'removeEventListener']('scroll', onScroll, { passive: true });
			if (inView) { update(); }
		}).observe(root);
	}

	/* Horizontal Scroll: when the panels overflow and fit the screen height, the wrapper grows by the
	   sideways distance and the track follows vertical progress, in both directions. Otherwise it is a plain row. */
	function hscroll(root) {
		var sticky = root.firstElementChild, track = sticky && sticky.firstElementChild;
		if (!track) { return; }
		var distance = 0, pinTop = 0, ticking = false, section = root.closest('.bs-section'), holder = null;
		function headerBottom() {
			var head = document.querySelector('.bs-header.is-stuck .bs-header__sticky') || document.querySelector('.bs-header');
			return head && /sticky|fixed/.test(getComputedStyle(head).position) ? Math.max(0, head.getBoundingClientRect().bottom) : 0;
		}
		/* Pin the whole section when it is short enough, so its heading and buttons stay beside the panels instead of blank space. */
		function pinSection(gap) {
			if (!section || section.querySelectorAll('[data-bs-hscroll]').length !== 1 || section.offsetHeight > window.innerHeight * 1.5 || !section.parentNode) { return false; }
			if (!holder) {
				holder = document.createElement('div');
				holder.className = 'bs-hscroll-holder';
				section.parentNode.insertBefore(holder, section);
				holder.appendChild(section);
			}
			var h = section.offsetHeight, top = root.getBoundingClientRect().top - section.getBoundingClientRect().top;
			pinTop = h <= window.innerHeight - gap ? gap + (window.innerHeight - gap - h) / 2 : Math.min(gap, Math.max(window.innerHeight - h, (window.innerHeight + gap - sticky.offsetHeight) / 2 - top));
			section.style.position = 'sticky';
			section.style.top = pinTop.toFixed(1) + 'px';
			holder.style.height = h + distance + 'px';
			root.classList.add('is-section-pin');
			root.style.height = '';
			return true;
		}
		function unpinSection() {
			root.classList.remove('is-section-pin');
			if (holder) { holder.style.height = ''; section.style.position = ''; section.style.top = ''; }
		}
		function pinnable() {
			// Touch screens keep native sideways swiping, even while the browser toolbar resizes.
			if (motion.matches || window.matchMedia('(max-width: 767px), (pointer: coarse)').matches) { return false; }
			var was = root.classList.contains('is-pinned'), fits;
			root.classList.remove('is-pinned');
			fits = track.scrollWidth > track.clientWidth + 1 && track.offsetHeight <= window.innerHeight * 0.9;
			root.classList.toggle('is-pinned', was);
			return fits;
		}
		function measure() {
			var on = pinnable();
			root.classList.toggle('is-pinned', on);
			if (on && track.scrollLeft) { track.scrollLeft = 0; }
			if (!on) { unpinSection(); root.style.height = ''; root.style.removeProperty('--bs-hs-top'); track.style.transform = ''; distance = 0; return; }
			distance = Math.max(0, track.scrollWidth - sticky.clientWidth);
			var gap = headerBottom();
			root.style.height = '';
			if (!pinSection(gap)) {
				unpinSection();
				pinTop = gap + Math.max(0, (window.innerHeight - gap - sticky.offsetHeight) / 2);
				root.style.setProperty('--bs-hs-top', pinTop.toFixed(1) + 'px');
				root.style.height = sticky.offsetHeight + distance + 'px';
			}
			update();
		}
		function update() {
			ticking = false;
			if (!root.classList.contains('is-pinned')) { return; }
			var p = Math.min(1, Math.max(0, (pinTop - (root.classList.contains('is-section-pin') ? holder : root).getBoundingClientRect().top) / Math.max(1, distance)));
			track.style.transform = 'translate3d(' + (-eased(p) * distance).toFixed(2) + 'px,0,0)';
		}
		function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
		var startX = 0, startLeft = 0, moved = false, dragging = false;
		track.addEventListener('pointerdown', function (e) {
			if ('mouse' !== e.pointerType || 0 !== e.button || root.classList.contains('is-pinned') || track.scrollWidth <= track.clientWidth + 1) { return; }
			dragging = true;
			moved = false;
			startX = e.clientX;
			startLeft = track.scrollLeft;
		});
		window.addEventListener('pointermove', function (e) {
			if (!dragging) { return; }
			if (!moved && Math.abs(e.clientX - startX) > 5) { moved = true; root.classList.add('is-dragging'); }
			if (moved) { track.scrollLeft = startLeft - (e.clientX - startX); }
		});
		function endDrag() {
			dragging = false;
			root.classList.remove('is-dragging');
		}
		window.addEventListener('pointerup', endDrag);
		window.addEventListener('pointercancel', endDrag);
		track.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
		track.addEventListener('dragstart', function (e) { e.preventDefault(); });
		new IntersectionObserver(function (entries) {
			var inView = entries[entries.length - 1].isIntersecting;
			window[inView ? 'addEventListener' : 'removeEventListener']('scroll', onScroll, { passive: true });
			if (inView) { update(); }
		}).observe(root);
		var sizes = new ResizeObserver(measure);
		sizes.observe(track);
		if (section && section.querySelectorAll('[data-bs-hscroll]').length === 1) { sizes.observe(section); }
		if (motion.addEventListener) { motion.addEventListener('change', measure); }
		window.addEventListener('resize', measure);
		root.querySelectorAll('img').forEach(function (img) { if (!img.complete) { img.addEventListener('load', measure, { once: true }); } });
		measure();
	}

	/* Zoom Hero: --p goes 0 → 1 while the hero is scrolled through. */
	function zoomHero(root) {
		function syncMotion() {
			root.classList.toggle('is-enhanced', !motion.matches);
			update();
		}
		if (motion.addEventListener) { motion.addEventListener('change', syncMotion); }
		var ticking = false;
		function update() {
			ticking = false;
			if (motion.matches) { root.style.setProperty('--p', 1); return; }
			var travel = root.offsetHeight - root.firstElementChild.offsetHeight;
			// Finish the image reveal before the sticky frame releases, leaving text readable.
			var p = travel > 1 ? Math.min(1, Math.max(0, -root.getBoundingClientRect().top / (travel * 0.88))) : 1;
			root.style.setProperty('--p', eased(p).toFixed(3));
		}
		function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
		new IntersectionObserver(function (entries) {
			var inView = entries[entries.length - 1].isIntersecting;
			window[inView ? 'addEventListener' : 'removeEventListener']('scroll', onScroll, { passive: true });
			window[inView ? 'addEventListener' : 'removeEventListener']('resize', onScroll);
			if (inView) { update(); }
		}).observe(root);
		syncMotion();
	}

	function boot() {
		document.querySelectorAll('[data-bs-hscroll]').forEach(function (el) { if (!el.dataset.bsReady) { el.dataset.bsReady = '1'; hscroll(el); } });
		document.querySelectorAll('[data-bs-zhero]').forEach(function (el) { if (!el.dataset.bsReady) { el.dataset.bsReady = '1'; zoomHero(el); } });
		document.querySelectorAll('[data-bs-story]').forEach(function (el) { if (!el.dataset.bsReady) { el.dataset.bsReady = '1'; story(el); } });
		document.querySelectorAll('[data-bs-stack]').forEach(function (el) { if (!el.dataset.bsReady) { el.dataset.bsReady = '1'; stack(el); } });
	}
	if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot); } else { boot(); }
})();
