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
