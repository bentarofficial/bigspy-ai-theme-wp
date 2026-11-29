<?php
/**
 * Rounded, pill-shaped admin controls on BIGSPY screens only (assets/css/admin-ui.css).
 *
 * @package BigspyTheme
 */

defined( 'ABSPATH' ) || exit;

/** True on a screen the theme adds: its menu pages, AI Designer, and its own post types. */
function bst_is_theme_admin_screen() {
	$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
	if ( ! $screen ) {
		return false;
	}
	if ( in_array( (string) $screen->post_type, array( 'bst_popup', 'bst_form_entry', 'blocks', 'bst_layout', 'bst_project' ), true ) && 'post' !== $screen->base ) {
		return true; // List screens; the block editor keeps its own look.
	}
	return (bool) preg_match( '/bigspy|bst-ai|bst-popup/', (string) $screen->id );
}

add_action(
	'admin_enqueue_scripts',
	function () {
		if ( bst_is_theme_admin_screen() ) {
			wp_enqueue_style( 'bst-admin-ui', BST_URI . '/assets/css/admin-ui.css', array(), bst_asset_version( 'assets/css/admin-ui.css' ) );
		}
	}
);

add_filter(
	'admin_body_class',
	function ( $classes ) {
		return bst_is_theme_admin_screen() ? $classes . ' bst-admin-ui' : $classes;
	}
);

/* ---------------------------------------------------------------- Tab groups */

/**
 * The BIGSPY AI Theme menu shows one item per group; the group's pages are tabs inside it.
 * Keys are the submenu slugs WordPress uses (page slug, or edit.php?post_type=…).
 *
 * @return array<string, array{label:string, items:array<string,string>}>
 */
function bst_admin_tab_groups() {
	return array(
		'studio'   => array(
			'label' => __( 'Studio', 'bigspy-ai-theme-wp' ),
			'items' => array(
				'bigspy-ai-theme-wp' => __( 'Studio', 'bigspy-ai-theme-wp' ),
				'bigspy-about'       => __( 'About', 'bigspy-ai-theme-wp' ),
			),
		),
		'design'   => array(
			'label' => __( 'Theme Options', 'bigspy-ai-theme-wp' ),
			'items' => array(
				'bigspy-options'                => __( 'Theme Options', 'bigspy-ai-theme-wp' ),
				'edit.php?post_type=bst_layout' => __( 'Theme Builder', 'bigspy-ai-theme-wp' ),
				'edit.php?post_type=blocks'     => __( 'UX Blocks', 'bigspy-ai-theme-wp' ),
			),
		),
		'customize' => array(
			'label' => __( 'Customize', 'bigspy-ai-theme-wp' ),
			'items' => array( 'customize.php' => __( 'Customize', 'bigspy-ai-theme-wp' ) ),
		),
		'popups'   => array(
			'label' => __( 'Popups', 'bigspy-ai-theme-wp' ),
			'items' => array(
				'edit.php?post_type=bst_popup' => __( 'Popups', 'bigspy-ai-theme-wp' ),
				'bst-popup-timelines'          => __( 'Timelines', 'bigspy-ai-theme-wp' ),
			),
		),
		'forms'    => array(
			'label' => __( 'Forms', 'bigspy-ai-theme-wp' ),
			'items' => array(
				'edit.php?post_type=bst_form_entry' => __( 'Form entries', 'bigspy-ai-theme-wp' ),
				'bigspy-form-migrate'               => __( 'Move CF7 forms', 'bigspy-ai-theme-wp' ),
			),
		),
		'settings' => array(
			'label' => __( 'Settings', 'bigspy-ai-theme-wp' ),
			'items' => array(
				'bigspy-settings'    => __( 'Settings', 'bigspy-ai-theme-wp' ),
				'bigspy-tracking'    => __( 'Tracking codes', 'bigspy-ai-theme-wp' ),
				'bigspy-features'    => __( 'Features', 'bigspy-ai-theme-wp' ),
				'bigspy-auto-detect' => __( 'Auto detect', 'bigspy-ai-theme-wp' ),
				'bigspy-status'      => __( 'System status', 'bigspy-ai-theme-wp' ),
			),
		),
	);
}

/** Submenu slug of the screen being viewed ('' when it is not a theme list or settings page). */
function bst_admin_current_slug() {
	$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
	if ( ! $screen ) {
		return '';
	}
	if ( 'edit' === $screen->base && $screen->post_type ) {
		return 'edit.php?post_type=' . $screen->post_type;
	}
	return isset( $_GET['page'] ) ? sanitize_key( wp_unslash( $_GET['page'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
}

/** The registered theme submenu entries, keyed by slug (only those this user may open). */
function bst_admin_submenu_map() {
	global $submenu;
	$out = array();
	foreach ( (array) ( $submenu['bigspy-ai-theme-wp'] ?? array() ) as $item ) {
		if ( current_user_can( $item[1] ) ) {
			$out[ $item[2] ] = $item;
		}
	}
	return $out;
}

/* Menu: one item per group, named after the group, in group order; other pages stay registered (so their URLs work) but hidden. */
add_action(
	'admin_menu',
	function () {
		global $submenu;
		$top = 'bigspy-ai-theme-wp';
		if ( empty( $submenu[ $top ] ) ) {
			return;
		}
		$by     = array();
		foreach ( $submenu[ $top ] as $item ) {
			$by[ $item[2] ] = $item;
		}
		$order  = array();
		$hidden = array();
		foreach ( bst_admin_tab_groups() as $g ) {
			$first = true;
			foreach ( array_keys( $g['items'] ) as $slug ) {
				if ( ! isset( $by[ $slug ] ) ) {
					continue;
				}
				$item = $by[ $slug ];
				if ( $first ) {
					$item[0] = esc_html( $g['label'] );
					$first   = false;
				} else {
					$hidden[] = $slug;
				}
				$order[] = $item;
				unset( $by[ $slug ] );
			}
		}
		$submenu[ $top ] = array_merge( $order, array_values( $by ) ); // phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited -- reorders the theme's own menu.
		$GLOBALS['bst_admin_hidden_tabs'] = $hidden;
	},
	999
);

add_action(
	'admin_head',
	function () {
		$css = array();
		foreach ( (array) ( $GLOBALS['bst_admin_hidden_tabs'] ?? array() ) as $slug ) {
			$href  = false !== strpos( $slug, '.php' ) ? $slug : 'admin.php?page=' . $slug;
			$css[] = '#toplevel_page_bigspy-ai-theme-wp .wp-submenu li:has(> a[href="' . esc_attr( $href ) . '"])';
		}
		if ( $css ) {
			echo '<style>' . implode( ',', $css ) . '{display:none}</style>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- built from fixed slugs.
		}
	}
);

/** Group of the current screen and its slug, or null. */
function bst_admin_current_group() {
	$cur = bst_admin_current_slug();
	if ( '' === $cur ) {
		return null;
	}
	foreach ( bst_admin_tab_groups() as $key => $g ) {
		if ( isset( $g['items'][ $cur ] ) ) {
			return array( $key, $g, $cur );
		}
	}
	return null;
}

/* Highlight the group's menu item on any of its tabs. */
add_filter(
	'submenu_file',
	function ( $file ) {
		$hit = bst_admin_current_group();
		return $hit ? (string) array_key_first( $hit[1]['items'] ) : $file;
	}
);

/* Tab bar at the top of every page of a group that has more than one page. */
add_action(
	'in_admin_header',
	function () {
		$hit = bst_admin_current_group();
		if ( ! $hit ) {
			return;
		}
		$map  = bst_admin_submenu_map();
		$tabs = array();
		foreach ( $hit[1]['items'] as $slug => $label ) {
			if ( isset( $map[ $slug ] ) ) {
				$tabs[ $slug ] = $label;
			}
		}
		if ( count( $tabs ) < 2 ) {
			return;
		}
		echo '<div class="wrap bst-group-tabs"><nav class="nav-tab-wrapper" aria-label="' . esc_attr( $hit[1]['label'] ) . '">';
		foreach ( $tabs as $slug => $label ) {
			$url = false !== strpos( $slug, '.php' ) ? admin_url( $slug ) : admin_url( 'admin.php?page=' . $slug );
			$on  = $slug === $hit[2];
			echo '<a href="' . esc_url( $url ) . '" class="nav-tab' . ( $on ? ' nav-tab-active' : '' ) . '"' . ( $on ? ' aria-current="page"' : '' ) . '>' . esc_html( $label ) . '</a>';
		}
		echo '</nav></div>';
	}
);
