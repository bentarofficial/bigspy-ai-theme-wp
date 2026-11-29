<?php
/**
 * BIGSPY AI Designer: a chat workspace where a text model designs with BIGSPY blocks,
 * writes content and creates products, and calls ImageGen for pictures.
 *
 * Self-contained: the theme loads this file with one line in functions.php. Deleting the
 * ai-designer folder removes the feature; the theme keeps working. Stored data uses the
 * bst_aid_ prefix and can be removed from Settings.
 *
 * Hard limits: the model can only call the tools registered in includes/tools.php. No tool
 * updates themes/plugins or installs themes, edits files, manages users, changes protected settings,
 * deletes permanently or touches orders, customers and payments.
 *
 * @package BigspyTheme
 */

defined( 'ABSPATH' ) || exit;

define( 'BST_AID_DIR', __DIR__ );
define( 'BST_AID_URI', BST_URI . '/ai-designer' );

require_once BST_AID_DIR . '/includes/settings.php';
require_once BST_AID_DIR . '/includes/client.php';
require_once BST_AID_DIR . '/includes/clean.php';
require_once BST_AID_DIR . '/includes/guidelines.php';
require_once BST_AID_DIR . '/includes/specialties.php';
require_once BST_AID_DIR . '/includes/context.php';
require_once BST_AID_DIR . '/includes/tools.php';
require_once BST_AID_DIR . '/includes/tools-design.php';
require_once BST_AID_DIR . '/includes/tools-images.php';
require_once BST_AID_DIR . '/includes/permissions.php';
require_once BST_AID_DIR . '/includes/tools-site.php';
require_once BST_AID_DIR . '/includes/tools-form.php';
require_once BST_AID_DIR . '/includes/prompt.php';
require_once BST_AID_DIR . '/includes/tasks.php';
require_once BST_AID_DIR . '/includes/attachments.php';
require_once BST_AID_DIR . '/includes/workspace.php';
require_once BST_AID_DIR . '/includes/abilities.php';

/** Capability needed to use the AI Designer. */
function bst_aid_cap() {
	return 'edit_pages';
}

/**
 * Admin menu: its own "BIGSPY AI Designer" menu with no sub-items. Guidelines, Settings and
 * About are tabs at the top of the AI Designer screens (registered as hidden pages, same URLs).
 */
function bst_aid_tab_pages() {
	return array(
		'bst-ai-designer'   => array( __( 'AI Designer', 'bigspy-ai-theme-wp' ), bst_aid_cap(), 'bst_aid_workspace_page', __( 'BIGSPY AI Designer', 'bigspy-ai-theme-wp' ) ),
		'bst-ai-guidelines' => array( __( 'Guidelines', 'bigspy-ai-theme-wp' ), bst_aid_cap(), 'bst_aid_guidelines_page', __( 'AI Designer guidelines', 'bigspy-ai-theme-wp' ) ),
		'bst-ai-settings'   => array( __( 'Settings', 'bigspy-ai-theme-wp' ), 'manage_options', 'bst_aid_settings_page', __( 'AI Designer settings', 'bigspy-ai-theme-wp' ) ),
		'bst-ai-about'      => array( __( 'About', 'bigspy-ai-theme-wp' ), 'edit_theme_options', 'bst_aid_about_page', __( 'About BIGSPY AI Designer', 'bigspy-ai-theme-wp' ) ),
	);
}

/** Tab bar shown above every AI Designer screen. */
function bst_aid_tabs() {
	$cur = isset( $_GET['page'] ) ? sanitize_key( wp_unslash( $_GET['page'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
	$out = '<nav class="nav-tab-wrapper bst-aid-tabs" aria-label="' . esc_attr__( 'AI Designer', 'bigspy-ai-theme-wp' ) . '">';
	foreach ( bst_aid_tab_pages() as $slug => $p ) {
		if ( ! current_user_can( $p[1] ) ) {
			continue;
		}
		$label = esc_html( $p[0] );
		if ( 'bst-ai-about' === $slug ) {
			$label = str_replace( esc_html__( 'About', 'bigspy-ai-theme-wp' ), $label, bst_welcome_label( 'designer' ) ); // Keeps the "new" badge.
		}
		$out .= '<a href="' . esc_url( admin_url( 'admin.php?page=' . $slug ) ) . '" class="nav-tab' . ( $slug === $cur ? ' nav-tab-active' : '' ) . '"' . ( $slug === $cur ? ' aria-current="page"' : '' ) . '>' . $label . '</a>';
	}
	echo $out . '</nav>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped while built.
}

add_action(
	'admin_menu',
	function () {
		$top = 'bst-ai-designer';
		foreach ( bst_aid_tab_pages() as $slug => $p ) {
			$cb   = $p[2];
			$page = function () use ( $cb ) {
				bst_aid_tabs();
				call_user_func( $cb );
			};
			if ( $slug === $top ) {
				add_menu_page( $p[3], __( 'BIGSPY AI Designer', 'bigspy-ai-theme-wp' ), $p[1], $top, $page, 'dashicons-art', 0.9 );
			} else {
				add_submenu_page( $top, $p[3], $p[0], $p[1], $slug, $page );
			}
		}
	},
	9
);

/* No fly-out list under the AI Designer menu: the same pages are tabs inside it. */
add_action(
	'admin_head',
	function () {
		echo '<style>#adminmenu #toplevel_page_bst-ai-designer .wp-submenu{display:none!important}#adminmenu #toplevel_page_bst-ai-designer .wp-menu-arrow,#adminmenu #toplevel_page_bst-ai-designer.wp-has-current-submenu>a:after{display:none}</style>';
	}
);

/* Keep the AI Designer menu highlighted on the Guidelines, Settings and About tabs. */
add_filter(
	'parent_file',
	function ( $file ) {
		$page = isset( $_GET['page'] ) ? sanitize_key( wp_unslash( $_GET['page'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
		return in_array( $page, array( 'bst-ai-guidelines', 'bst-ai-settings', 'bst-ai-about' ), true ) ? 'bst-ai-designer' : $file;
	}
);

/**
 * The Workspace is a full-screen app: other plugins' admin notices (review
 * requests, SEO warnings…) are pushed into its chat area by WordPress, so
 * drop them on this one screen only. They still show everywhere else.
 */
add_action(
	'in_admin_header',
	function () {
		$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
		if ( ! $screen || false === strpos( (string) $screen->id, '_page_bst-ai-designer' ) ) {
			return;
		}
		remove_all_actions( 'admin_notices' );
		remove_all_actions( 'all_admin_notices' );
		remove_all_actions( 'network_admin_notices' );
		remove_all_actions( 'user_admin_notices' );
	},
	1000
);

/** Read-only introduction to the AI workspace and its approval flow. */
function bst_aid_about_page() {
	bst_welcome_screen( 'designer' );
}

/** REST namespace shared by settings, guidelines and tasks. */
function bst_aid_rest_ns() {
	return 'bst-aid/v1';
}

function bst_aid_rest_can_use() {
	return current_user_can( bst_aid_cap() );
}

function bst_aid_rest_can_manage() {
	return current_user_can( 'manage_options' );
}

/** Shared admin assets for the three AI Designer screens. */
add_action(
	'admin_enqueue_scripts',
	function ( $hook ) {
		if ( false === strpos( (string) $hook, 'bst-ai-' ) && false === strpos( (string) $hook, 'bst-ai-designer' ) ) {
			return;
		}
		$ver = BST_VERSION . '.' . (int) @filemtime( BST_AID_DIR . '/assets/ai-designer.js' ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
		wp_enqueue_style( 'bst-aid', BST_AID_URI . '/assets/ai-designer.css', array(), $ver );
		if ( current_user_can( 'upload_files' ) ) {
			wp_enqueue_media(); // Attach button in the chat opens the Media Library.
		}
		wp_enqueue_script( 'bst-aid', BST_AID_URI . '/assets/ai-designer.js', array( 'wp-i18n' ), $ver, true );
		wp_localize_script(
			'bst-aid',
			'bstAid',
			array(
				'rest'        => esc_url_raw( rest_url( bst_aid_rest_ns() ) ),
				'nonce'       => wp_create_nonce( 'wp_rest' ),
				'settingsUrl' => admin_url( 'admin.php?page=bst-ai-settings' ),
				'guidesUrl'   => admin_url( 'admin.php?page=bst-ai-guidelines' ),
				'canManage'   => current_user_can( 'manage_options' ),
			)
		);
	}
);
