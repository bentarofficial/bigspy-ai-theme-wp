<?php
/**
 * Popups menu: popups designed with any blocks, shown one after another on a timeline.
 *
 * Each popup is a post (bst_popup) built in the block editor around one Popup block,
 * so every look option of that block applies. Timelines (BIGSPY AI Theme > Popup timelines) list the
 * popups in order: the first opens N seconds after the visitor arrives, each next one
 * N seconds after the previous one is closed. Progress carries across pages in the visit.
 *
 * @package BigspyTheme
 */

defined( 'ABSPATH' ) || exit;

const BST_POPUP_TIMELINES = 'bst_popup_timelines';

add_action(
	'init',
	function () {
		register_post_type(
			'bst_popup',
			array(
				'labels'              => array(
					'name'          => __( 'Popups', 'bigspy-ai-theme-wp' ),
					'singular_name' => __( 'Popup', 'bigspy-ai-theme-wp' ),
					'add_new'       => __( 'Add popup', 'bigspy-ai-theme-wp' ),
					'add_new_item'  => __( 'Add new popup', 'bigspy-ai-theme-wp' ),
					'edit_item'     => __( 'Edit popup', 'bigspy-ai-theme-wp' ),
					'all_items'     => __( 'Popups', 'bigspy-ai-theme-wp' ),
				),
				'public'              => false,
				'show_ui'             => true,
				'show_in_menu'        => 'bigspy-ai-theme-wp',
				'show_in_rest'        => true,
				'exclude_from_search' => true,
				'capability_type'     => 'page',
				'map_meta_cap'        => true,
				'supports'            => array( 'title', 'editor', 'revisions' ),
				// A new popup starts as one Popup block: add any blocks inside it with +.
				'template'            => array( array( 'bst/popup', array( 'trigger' => 'delay' ) ) ),
			)
		);
	}
);

/** Popups ready to be picked in a timeline. */
function bst_popup_choices() {
	$out = array();
	foreach ( get_posts( array( 'post_type' => 'bst_popup', 'post_status' => 'publish', 'numberposts' => 200, 'orderby' => 'title', 'order' => 'ASC' ) ) as $p ) {
		$out[ $p->ID ] = '' !== $p->post_title ? $p->post_title : '#' . $p->ID;
	}
	return $out;
}

/** Saved timelines, cleaned. */
function bst_popup_timelines() {
	$out = array();
	foreach ( (array) get_option( BST_POPUP_TIMELINES, array() ) as $t ) {
		if ( ! is_array( $t ) ) {
			continue;
		}
		$steps = array();
		foreach ( (array) ( $t['steps'] ?? array() ) as $s ) {
			if ( ! empty( $s['popup'] ) ) {
				$exit    = ! empty( $s['exit'] ) && ! array_filter( array_column( $steps, 'exit' ) ); // One leave popup per timeline.
			$steps[] = array( 'popup' => absint( $s['popup'] ), 'wait' => min( 3600, absint( $s['wait'] ?? 0 ) ), 'exit' => $exit );
			}
		}
		$where = (string) ( $t['where'] ?? '' );
		if ( ! preg_match( '/^page:\d+$/', $where ) && ! isset( bst_tb_rule_choices()[ $where ] ) ) {
			// Timelines saved before the page menu: first area or first ID, else the front page.
			$rules = (array) ( $t['rules'] ?? array() );
			$ids   = array_filter( array_map( 'absint', explode( ',', (string) ( $t['ids'] ?? '' ) ) ) );
			$where = $rules && isset( bst_tb_rule_choices()[ $rules[0] ] ) ? $rules[0] : ( $ids ? 'page:' . reset( $ids ) : 'front' );
		}
		$out[] = array(
			'name'        => sanitize_text_field( (string) ( $t['name'] ?? '' ) ),
			'where'       => $where,
			'on'          => ! empty( $t['on'] ),
			'rules'       => array_values( array_intersect( (array) ( $t['rules'] ?? array() ), array_keys( bst_tb_rule_choices() ) ) ),
			'ids'         => implode( ',', array_filter( array_map( 'absint', explode( ',', (string) ( $t['ids'] ?? '' ) ) ) ) ),
			'exclude_ids' => implode( ',', array_filter( array_map( 'absint', explode( ',', (string) ( $t['exclude_ids'] ?? '' ) ) ) ) ),
			'steps'       => $steps,
		);
	}
	return $out;
}

/* ---------------------------------------------------------------- Timelines screen */
add_action(
	'admin_menu',
	function () {
		add_submenu_page( 'bigspy-ai-theme-wp', __( 'Popup timelines', 'bigspy-ai-theme-wp' ), __( 'Popup timelines', 'bigspy-ai-theme-wp' ), 'edit_theme_options', 'bst-popup-timelines', 'bst_popup_timelines_page' );
	}
);

/* Popups and Timelines are tabs of one "Popups" menu item: see bst_admin_tab_groups() in inc/admin/admin-ui.php. */

add_action(
	'admin_post_bst_popup_timelines',
	function () {
		if ( ! current_user_can( 'edit_theme_options' ) ) {
			wp_die( esc_html__( 'Sorry, you are not allowed to do that.', 'bigspy-ai-theme-wp' ) );
		}
		check_admin_referer( 'bst_popup_timelines' );
		$in  = isset( $_POST['t'] ) && is_array( $_POST['t'] ) ? wp_unslash( $_POST['t'] ) : array(); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- cleaned in bst_popup_timelines().
		$out = array();
		foreach ( array_values( $in ) as $t ) {
			$steps = array();
			foreach ( (array) ( $t['popup'] ?? array() ) as $i => $pid ) {
				$steps[] = array( 'popup' => absint( $pid ), 'wait' => absint( $t['wait'][ $i ] ?? 0 ), 'exit' => '1' === (string) ( $t['exit'][ $i ] ?? '' ) );
			}
			$t['steps'] = $steps;
			$out[]      = $t;
		}
		update_option( BST_POPUP_TIMELINES, $out, false );
		update_option( BST_POPUP_TIMELINES, bst_popup_timelines(), false );
		wp_safe_redirect( admin_url( 'admin.php?page=bst-popup-timelines&saved=1' ) );
		exit;
	}
);

/** One step row of a timeline. */
function bst_popup_step_row( $ti, $step, $choices, $first ) {
	$exit = ! empty( $step['exit'] );
	$opts = '<option value="">' . esc_html__( '— Choose a popup —', 'bigspy-ai-theme-wp' ) . '</option>';
	foreach ( $choices as $id => $title ) {
		$opts .= '<option value="' . (int) $id . '"' . selected( (int) $step['popup'], (int) $id, false ) . '>' . esc_html( $title ) . '</option>';
	}
	return '<li class="bst-pt-step"><span class="bst-pt-n"></span><select name="t[' . esc_attr( $ti ) . '][popup][]">' . $opts . '</select>'
		. '<label class="bst-pt-wait"><input type="number" min="0" max="3600" name="t[' . esc_attr( $ti ) . '][wait][]" value="' . (int) $step['wait'] . '"' . ( $exit ? ' readonly aria-disabled="true"' : '' ) . '> <span class="bst-pt-when" data-first="' . esc_attr__( 'seconds after the visitor arrives', 'bigspy-ai-theme-wp' ) . '" data-next="' . esc_attr__( 'seconds after the previous popup is closed', 'bigspy-ai-theme-wp' ) . '">' . ( $first ? esc_html__( 'seconds after the visitor arrives', 'bigspy-ai-theme-wp' ) : esc_html__( 'seconds after the previous popup is closed', 'bigspy-ai-theme-wp' ) ) . '</span></label>'
		. '<label class="bst-pt-exit"><input type="hidden" name="t[' . esc_attr( $ti ) . '][exit][]" value="' . ( $exit ? '1' : '0' ) . '"><input type="checkbox" data-pt-exit' . checked( $exit, true, false ) . '> ' . esc_html__( 'When the visitor is about to leave', 'bigspy-ai-theme-wp' ) . '</label>'
		. '<button type="button" class="button-link" data-pt="up" aria-label="' . esc_attr__( 'Move up', 'bigspy-ai-theme-wp' ) . '">↑</button><button type="button" class="button-link" data-pt="down" aria-label="' . esc_attr__( 'Move down', 'bigspy-ai-theme-wp' ) . '">↓</button><button type="button" class="button-link button-link-delete" data-pt="remove">' . esc_html__( 'Remove', 'bigspy-ai-theme-wp' ) . '</button></li>';
}

/** One timeline box. */
function bst_popup_timeline_box( $ti, $t, $choices ) {
	$opts = '<optgroup label="' . esc_attr__( 'Areas', 'bigspy-ai-theme-wp' ) . '">';
	foreach ( bst_tb_rule_choices() as $k => $label ) {
		$opts .= '<option value="' . esc_attr( $k ) . '"' . selected( $t['where'], $k, false ) . '>' . esc_html( $label ) . '</option>';
	}
	$opts .= '</optgroup>';
	foreach ( array( 'page' => __( 'Pages', 'bigspy-ai-theme-wp' ), 'post' => __( 'Posts', 'bigspy-ai-theme-wp' ), 'product' => __( 'Products', 'bigspy-ai-theme-wp' ) ) as $type => $group ) {
		if ( ! post_type_exists( $type ) ) {
			continue;
		}
		$items = get_posts( array( 'post_type' => $type, 'post_status' => 'publish', 'numberposts' => 300, 'orderby' => 'title', 'order' => 'ASC' ) );
		if ( ! $items ) {
			continue;
		}
		$opts .= '<optgroup label="' . esc_attr( $group ) . '">';
		foreach ( $items as $p ) {
			$opts .= '<option value="page:' . (int) $p->ID . '"' . selected( $t['where'], 'page:' . $p->ID, false ) . '>' . esc_html( '' !== $p->post_title ? $p->post_title : '#' . $p->ID ) . '</option>';
		}
		$opts .= '</optgroup>';
	}
	$steps = '';
	foreach ( $t['steps'] as $i => $s ) {
		$steps .= bst_popup_step_row( $ti, $s, $choices, 0 === $i );
	}
	return '<div class="bst-pt-box" data-ti="' . esc_attr( $ti ) . '">'
		. '<p class="bst-pt-head"><label class="bst-pt-where"><span>' . esc_html__( 'Show on', 'bigspy-ai-theme-wp' ) . '</span> <select name="t[' . esc_attr( $ti ) . '][where]">' . $opts . '</select></label> '
		. '<label><input type="checkbox" name="t[' . esc_attr( $ti ) . '][on]" value="1"' . checked( $t['on'], true, false ) . '> ' . esc_html__( 'On', 'bigspy-ai-theme-wp' ) . '</label> <button type="button" class="button-link button-link-delete" data-pt="remove-timeline">' . esc_html__( 'Delete timeline', 'bigspy-ai-theme-wp' ) . '</button></p>'
		. '<ol class="bst-pt-steps">' . $steps . '</ol>'
		. '<p><button type="button" class="button" data-pt="add-step">+ ' . esc_html__( 'Add popup', 'bigspy-ai-theme-wp' ) . '</button></p>'
		. '<details' . ( $t['exclude_ids'] ? ' open' : '' ) . '><summary>' . esc_html__( 'More', 'bigspy-ai-theme-wp' ) . '</summary><p><label>' . esc_html__( 'Never on these page/post IDs', 'bigspy-ai-theme-wp' ) . ' <input type="text" name="t[' . esc_attr( $ti ) . '][exclude_ids]" value="' . esc_attr( $t['exclude_ids'] ) . '" placeholder="12, 34"></label></p></details>'
		. '</div>';
}

function bst_popup_timelines_page() {
	$choices   = bst_popup_choices();
	$timelines = bst_popup_timelines();
	if ( ! $timelines ) {
		$timelines[] = array( 'name' => '', 'on' => true, 'where' => 'front', 'rules' => array(), 'ids' => '', 'exclude_ids' => '', 'steps' => array( array( 'popup' => 0, 'wait' => 3 ) ) );
	}
	$blank = array( 'name' => '', 'on' => true, 'where' => 'front', 'rules' => array(), 'ids' => '', 'exclude_ids' => '', 'steps' => array( array( 'popup' => 0, 'wait' => 3 ) ) );
	echo '<div class="wrap bst-pt"><h1 class="wp-heading-inline">' . esc_html__( 'Popup timelines', 'bigspy-ai-theme-wp' ) . '</h1> <a class="page-title-action" href="' . esc_url( admin_url( 'post-new.php?post_type=bst_popup' ) ) . '">' . esc_html__( 'Add popup', 'bigspy-ai-theme-wp' ) . '</a>';
	if ( isset( $_GET['saved'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification
		echo '<div class="notice notice-success is-dismissible"><p>' . esc_html__( 'Timelines saved.', 'bigspy-ai-theme-wp' ) . '</p></div>';
	}
	echo '<p class="description">' . esc_html__( 'Choose the page, add the popups in order and set their seconds. Every time a visitor opens that page, the first popup opens some seconds after the page loads and each next one some seconds after the previous one is closed. A popup ticked "When the visitor is about to leave" (one per timeline) ignores the seconds and opens when the visitor tries to leave: Back button or back swipe on phones and browsers, or the mouse heading out of the page on computers. When it opened from Back, closing it leaves the page. A popup set to "Show again after" N days is skipped if the visitor saw it within N days (0 = every visit). When several timelines match a page, only the first one runs.', 'bigspy-ai-theme-wp' ) . '</p>';
	if ( ! $choices ) {
		echo '<div class="notice notice-info inline"><p>' . esc_html__( 'Create and publish a popup first: BIGSPY AI Theme > Popups > Add popup, then add any blocks inside it with +.', 'bigspy-ai-theme-wp' ) . '</p></div>';
	}
	echo '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '"><input type="hidden" name="action" value="bst_popup_timelines">';
	wp_nonce_field( 'bst_popup_timelines' );
	echo '<div class="bst-pt-list">';
	foreach ( $timelines as $i => $t ) {
		echo bst_popup_timeline_box( (string) $i, $t, $choices ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped while built.
	}
	echo '</div><p><button type="button" class="button" data-pt="add-timeline">+ ' . esc_html__( 'Add timeline', 'bigspy-ai-theme-wp' ) . '</button></p>';
	submit_button( __( 'Save timelines', 'bigspy-ai-theme-wp' ) );
	echo '</form>';
	echo '<template id="bst-pt-step">' . bst_popup_step_row( '__T__', array( 'popup' => 0, 'wait' => 5 ), $choices, false ) . '</template>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	echo '<template id="bst-pt-box">' . bst_popup_timeline_box( '__T__', $blank, $choices ) . '</template></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	?>
	<style>.bst-pt-box{background:#fff;border:1px solid #dcdcde;border-radius:8px;padding:12px 16px;margin:12px 0;max-width:960px}.bst-pt-steps{margin:8px 0 0 0;list-style:none;counter-reset:s}.bst-pt-step{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 0;border-top:1px solid #f0f0f1}.bst-pt-step:first-child{border-top:0}.bst-pt-n{counter-increment:s;font-weight:600;min-width:24px}.bst-pt-n:before{content:counter(s) "."}.bst-pt-step select{min-width:240px}.bst-pt-step input[type=number]{width:80px}.bst-pt-step input[type=number][readonly]{background:#f0f0f1;color:#a7aaad;cursor:not-allowed}.bst-pt-step input[readonly]+.bst-pt-when{color:#a7aaad;text-decoration:line-through}.bst-pt-exit{font-weight:600}.bst-pt-exit:has(input:disabled){color:#a7aaad;cursor:not-allowed}.bst-pt details label{margin-right:12px;display:inline-block}.bst-pt-head{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center}.bst-pt-where{display:flex;align-items:center;gap:8px;font-weight:600}.bst-pt-where select{min-width:280px;max-width:420px;font-weight:400}</style>
	<script>
	(function () {
		var list = document.querySelector('.bst-pt-list');
		var next = list.children.length;
		/* One "about to leave" popup per timeline: once one is ticked, the other ticks are locked. */
		var lockExit = function (box) {
			var boxes = box ? [box] : list.querySelectorAll('.bst-pt-box');
			[].forEach.call(boxes, function (b) {
				var ticks = b.querySelectorAll('[data-pt-exit]');
				var taken = [].some.call(ticks, function (c) { return c.checked; });
				[].forEach.call(ticks, function (c) {
					c.disabled = taken && !c.checked;
					c.closest('.bst-pt-exit').title = c.disabled ? <?php echo wp_json_encode( __( 'Only one popup per timeline can open when the visitor leaves.', 'bigspy-ai-theme-wp' ) ); ?> : '';
				});
			});
		};
		var renumber = function () {
			list.querySelectorAll('.bst-pt-steps').forEach(function (ol) {
				ol.querySelectorAll('.bst-pt-when').forEach(function (w, i) { w.textContent = w.getAttribute(i ? 'data-next' : 'data-first'); });
			});
			lockExit();
		};
		lockExit();
		document.querySelector('.bst-pt').addEventListener('change', function (e) {
			if (!e.target.matches('[data-pt-exit]')) { return; }
			var row = e.target.closest('.bst-pt-step');
			var num = row.querySelector('.bst-pt-wait input');
			row.querySelector('.bst-pt-exit input[type=hidden]').value = e.target.checked ? '1' : '0';
			num.readOnly = e.target.checked;
			num.setAttribute('aria-disabled', e.target.checked ? 'true' : 'false');
			lockExit(row.closest('.bst-pt-box'));
		});
		document.querySelector('.bst-pt').addEventListener('click', function (e) {
			var b = e.target.closest('[data-pt]');
			if (!b) { return; }
			var act = b.getAttribute('data-pt');
			var box = b.closest('.bst-pt-box');
			var row = b.closest('.bst-pt-step');
			if (act === 'add-step') {
				var t = document.getElementById('bst-pt-step').innerHTML.split('__T__').join(box.getAttribute('data-ti'));
				box.querySelector('.bst-pt-steps').insertAdjacentHTML('beforeend', t);
			} else if (act === 'add-timeline') {
				list.insertAdjacentHTML('beforeend', document.getElementById('bst-pt-box').innerHTML.split('__T__').join(String(next++)));
			} else if (act === 'remove') {
				row.remove();
			} else if (act === 'remove-timeline') {
				box.remove();
			} else if (act === 'up' && row.previousElementSibling) {
				row.parentNode.insertBefore(row, row.previousElementSibling);
			} else if (act === 'down' && row.nextElementSibling) {
				row.parentNode.insertBefore(row.nextElementSibling, row);
			}
			renumber();
		});
	}());
	</script>
	<?php
}

/* ---------------------------------------------------------------- Front end */

/** Popup HTML for a timeline step: the post's Popup block, set to wait for the timeline. */
function bst_popup_timeline_html( $post_id ) {
	$post = get_post( $post_id );
	if ( ! $post || 'bst_popup' !== $post->post_type || 'publish' !== $post->post_status ) {
		return '';
	}
	$blocks = array_values( array_filter( parse_blocks( $post->post_content ), function ( $b ) { return ! empty( $b['blockName'] ); } ) );
	$pop    = null;
	foreach ( $blocks as $b ) {
		if ( 'bst/popup' === $b['blockName'] ) {
			$pop = $b;
			break;
		}
	}
	if ( ! $pop ) { // Blocks placed without a Popup block around them: wrap them in a default one.
		$pop = array( 'blockName' => 'bst/popup', 'attrs' => array(), 'innerBlocks' => $blocks, 'innerHTML' => '', 'innerContent' => array_fill( 0, count( $blocks ), null ) );
	}
	$pop['attrs']['trigger'] = 'timeline';
	$pop['attrs']['popupId'] = 'bs-pop-' . $post->ID;
	return render_block( $pop );
}

add_action(
	'wp_footer',
	function () {
		if ( is_admin() || is_customize_preview() || ! function_exists( 'bst_tb_matches' ) ) {
			return;
		}
		foreach ( bst_popup_timelines() as $i => $t ) {
			if ( ! $t['on'] || ! $t['steps'] ) {
				continue;
			}
			$id = is_singular() ? get_queried_object_id() : ( is_front_page() ? (int) get_option( 'page_on_front' ) : 0 );
			if ( $id && in_array( $id, array_map( 'absint', explode( ',', $t['exclude_ids'] ) ), true ) ) {
				continue;
			}
			$hit = 0 === strpos( $t['where'], 'page:' ) ? ( $id && (int) substr( $t['where'], 5 ) === $id ) : bst_tb_rule_hit( $t['where'] );
			if ( ! $hit ) {
				continue;
			}
			$html  = '';
			$steps = array();
			foreach ( $t['steps'] as $s ) {
				$one = bst_popup_timeline_html( $s['popup'] );
				if ( '' !== $one ) {
					$html   .= $one;
					$steps[] = array( 'id' => 'bs-pop-' . $s['popup'], 'wait' => $s['wait'], 'exit' => $s['exit'] );
				}
			}
			if ( $steps ) {
				echo $html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- rendered blocks.
				echo '<script type="application/json" id="bs-popup-timeline" data-key="' . esc_attr( substr( md5( wp_json_encode( $t ) ), 0, 8 ) ) . '">' . wp_json_encode( $steps ) . '</script>';
			}
			return; // Only the first matching timeline runs.
		}
	},
	5
);
