<?php
/**
 * Popups menu: popups designed with any blocks, shown one after another on a timeline.
 *
 * Each popup is a post (bst_popup) built in the block editor around one Popup block,
 * so every look option of that block applies. Timelines (Popups > Timelines) list the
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
					'all_items'     => __( 'All popups', 'bigspy-ai-theme-wp' ),
				),
				'public'              => false,
				'show_ui'             => true,
				'show_in_menu'        => true,
				'menu_position'       => 59,
				'menu_icon'           => 'dashicons-format-chat',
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
				$steps[] = array( 'popup' => absint( $s['popup'] ), 'wait' => min( 3600, absint( $s['wait'] ?? 0 ) ) );
			}
		}
		$out[] = array(
			'name'        => sanitize_text_field( (string) ( $t['name'] ?? '' ) ),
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
		add_submenu_page( 'edit.php?post_type=bst_popup', __( 'Popup timelines', 'bigspy-ai-theme-wp' ), __( 'Timelines', 'bigspy-ai-theme-wp' ), 'edit_theme_options', 'bst-popup-timelines', 'bst_popup_timelines_page' );
	}
);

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
				$steps[] = array( 'popup' => absint( $pid ), 'wait' => absint( $t['wait'][ $i ] ?? 0 ) );
			}
			$t['steps'] = $steps;
			$out[]      = $t;
		}
		update_option( BST_POPUP_TIMELINES, $out, false );
		update_option( BST_POPUP_TIMELINES, bst_popup_timelines(), false );
		wp_safe_redirect( admin_url( 'edit.php?post_type=bst_popup&page=bst-popup-timelines&saved=1' ) );
		exit;
	}
);

/** One step row of a timeline. */
function bst_popup_step_row( $ti, $step, $choices, $first ) {
	$opts = '<option value="">' . esc_html__( '— Choose a popup —', 'bigspy-ai-theme-wp' ) . '</option>';
	foreach ( $choices as $id => $title ) {
		$opts .= '<option value="' . (int) $id . '"' . selected( (int) $step['popup'], (int) $id, false ) . '>' . esc_html( $title ) . '</option>';
	}
	return '<li class="bst-pt-step"><span class="bst-pt-n"></span><select name="t[' . esc_attr( $ti ) . '][popup][]">' . $opts . '</select>'
		. '<label><input type="number" min="0" max="3600" name="t[' . esc_attr( $ti ) . '][wait][]" value="' . (int) $step['wait'] . '"> <span class="bst-pt-when" data-first="' . esc_attr__( 'seconds after the visitor arrives', 'bigspy-ai-theme-wp' ) . '" data-next="' . esc_attr__( 'seconds after the previous popup is closed', 'bigspy-ai-theme-wp' ) . '">' . ( $first ? esc_html__( 'seconds after the visitor arrives', 'bigspy-ai-theme-wp' ) : esc_html__( 'seconds after the previous popup is closed', 'bigspy-ai-theme-wp' ) ) . '</span></label>'
		. '<button type="button" class="button-link" data-pt="up" aria-label="' . esc_attr__( 'Move up', 'bigspy-ai-theme-wp' ) . '">↑</button><button type="button" class="button-link" data-pt="down" aria-label="' . esc_attr__( 'Move down', 'bigspy-ai-theme-wp' ) . '">↓</button><button type="button" class="button-link button-link-delete" data-pt="remove">' . esc_html__( 'Remove', 'bigspy-ai-theme-wp' ) . '</button></li>';
}

/** One timeline box. */
function bst_popup_timeline_box( $ti, $t, $choices ) {
	$rules = '';
	foreach ( bst_tb_rule_choices() as $k => $label ) {
		$rules .= '<label><input type="checkbox" name="t[' . esc_attr( $ti ) . '][rules][]" value="' . esc_attr( $k ) . '"' . checked( in_array( $k, $t['rules'], true ), true, false ) . '> ' . esc_html( $label ) . '</label> ';
	}
	$steps = '';
	foreach ( $t['steps'] as $i => $s ) {
		$steps .= bst_popup_step_row( $ti, $s, $choices, 0 === $i );
	}
	return '<div class="bst-pt-box" data-ti="' . esc_attr( $ti ) . '">'
		. '<p class="bst-pt-head"><input type="text" class="regular-text" name="t[' . esc_attr( $ti ) . '][name]" value="' . esc_attr( $t['name'] ) . '" placeholder="' . esc_attr__( 'Timeline name', 'bigspy-ai-theme-wp' ) . '"> <label><input type="checkbox" name="t[' . esc_attr( $ti ) . '][on]" value="1"' . checked( $t['on'], true, false ) . '> ' . esc_html__( 'On', 'bigspy-ai-theme-wp' ) . '</label> <button type="button" class="button-link button-link-delete" data-pt="remove-timeline">' . esc_html__( 'Delete timeline', 'bigspy-ai-theme-wp' ) . '</button></p>'
		. '<ol class="bst-pt-steps">' . $steps . '</ol>'
		. '<p><button type="button" class="button" data-pt="add-step">+ ' . esc_html__( 'Add popup', 'bigspy-ai-theme-wp' ) . '</button></p>'
		. '<details' . ( $t['rules'] || $t['ids'] ? '' : ' open' ) . '><summary>' . esc_html__( 'Where it runs', 'bigspy-ai-theme-wp' ) . '</summary><p>' . $rules . '</p>'
		. '<p><label>' . esc_html__( 'Also on these page/post IDs', 'bigspy-ai-theme-wp' ) . ' <input type="text" name="t[' . esc_attr( $ti ) . '][ids]" value="' . esc_attr( $t['ids'] ) . '" placeholder="12, 34"></label> '
		. '<label>' . esc_html__( 'Never on these IDs', 'bigspy-ai-theme-wp' ) . ' <input type="text" name="t[' . esc_attr( $ti ) . '][exclude_ids]" value="' . esc_attr( $t['exclude_ids'] ) . '"></label></p></details>'
		. '</div>';
}

function bst_popup_timelines_page() {
	$choices   = bst_popup_choices();
	$timelines = bst_popup_timelines();
	if ( ! $timelines ) {
		$timelines[] = array( 'name' => '', 'on' => true, 'rules' => array( 'entire' ), 'ids' => '', 'exclude_ids' => '', 'steps' => array( array( 'popup' => 0, 'wait' => 3 ) ) );
	}
	$blank = array( 'name' => '', 'on' => true, 'rules' => array( 'entire' ), 'ids' => '', 'exclude_ids' => '', 'steps' => array( array( 'popup' => 0, 'wait' => 3 ) ) );
	echo '<div class="wrap bst-pt"><h1 class="wp-heading-inline">' . esc_html__( 'Popup timelines', 'bigspy-ai-theme-wp' ) . '</h1> <a class="page-title-action" href="' . esc_url( admin_url( 'post-new.php?post_type=bst_popup' ) ) . '">' . esc_html__( 'Add popup', 'bigspy-ai-theme-wp' ) . '</a>';
	if ( isset( $_GET['saved'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification
		echo '<div class="notice notice-success is-dismissible"><p>' . esc_html__( 'Timelines saved.', 'bigspy-ai-theme-wp' ) . '</p></div>';
	}
	echo '<p class="description">' . esc_html__( 'Show popups one after another. The first opens some seconds after the visitor arrives; each next one opens some seconds after the previous one is closed, also when the visitor moves to another page. A popup already seen within its "Show again after" days is skipped. When several timelines match a page, only the first one runs.', 'bigspy-ai-theme-wp' ) . '</p>';
	if ( ! $choices ) {
		echo '<div class="notice notice-info inline"><p>' . esc_html__( 'Create and publish a popup first: Popups > Add popup, then add any blocks inside it with +.', 'bigspy-ai-theme-wp' ) . '</p></div>';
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
	<style>.bst-pt-box{background:#fff;border:1px solid #dcdcde;border-radius:8px;padding:12px 16px;margin:12px 0;max-width:960px}.bst-pt-steps{margin:8px 0 0 0;list-style:none;counter-reset:s}.bst-pt-step{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 0;border-top:1px solid #f0f0f1}.bst-pt-step:first-child{border-top:0}.bst-pt-n{counter-increment:s;font-weight:600;min-width:24px}.bst-pt-n:before{content:counter(s) "."}.bst-pt-step select{min-width:240px}.bst-pt-step input[type=number]{width:80px}.bst-pt details label{margin-right:12px;display:inline-block}</style>
	<script>
	(function () {
		var list = document.querySelector('.bst-pt-list');
		var next = list.children.length;
		var renumber = function () {
			list.querySelectorAll('.bst-pt-steps').forEach(function (ol) {
				ol.querySelectorAll('.bst-pt-when').forEach(function (w, i) { w.textContent = w.getAttribute(i ? 'data-next' : 'data-first'); });
			});
		};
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
			$m = array( 'users' => '', 'exclude' => '', 'exclude_ids' => $t['exclude_ids'], 'rules' => implode( ',', $t['rules'] ), 'ids' => $t['ids'], 'cats' => '' );
			if ( ! bst_tb_matches( $m ) ) {
				continue;
			}
			$html  = '';
			$steps = array();
			foreach ( $t['steps'] as $s ) {
				$one = bst_popup_timeline_html( $s['popup'] );
				if ( '' !== $one ) {
					$html   .= $one;
					$steps[] = array( 'id' => 'bs-pop-' . $s['popup'], 'wait' => $s['wait'] );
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
