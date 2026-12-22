<?php
/**
 * Optional features page. Every feature is off by default and its file in inc/features/
 * is only loaded while it is on. A feature adds its settings through the bst_feature_fields filter.
 */
defined( 'ABSPATH' ) || exit;

/** Feature ids; each one has a file of the same name in inc/features/. */
function bst_feature_ids() {
	return array( 'webp', 'smtp', 'inline-related', 'code-inject', 'listing', 'abilities', 'flatsome' );
}

function bst_feature_catalog() {
	return array(
		'webp'           => array( __( 'WebP on upload', 'bigspy-ai-theme-wp' ), __( 'Convert new JPEG and PNG uploads to WebP. Existing images are not changed.', 'bigspy-ai-theme-wp' ) ),
		'smtp'           => array( __( 'SMTP email', 'bigspy-ai-theme-wp' ), __( 'Send WordPress email through your mail server.', 'bigspy-ai-theme-wp' ) ),
		'inline-related' => array( __( 'Related links in posts', 'bigspy-ai-theme-wp' ), __( 'Add a short list of related posts in the middle of each post.', 'bigspy-ai-theme-wp' ) ),
		'code-inject'    => array( __( 'Header and footer code', 'bigspy-ai-theme-wp' ), __( 'Add tracking or verification code to every front page.', 'bigspy-ai-theme-wp' ) ),
		'listing'        => array( __( 'BIGSPY AI List mode', 'bigspy-ai-theme-wp' ), __( 'Turn WooCommerce products into directory listings: listing details, facts, pricing, rating, disclosures, schema and the BIGSPY AI List blocks. Turning it off keeps all listing data.', 'bigspy-ai-theme-wp' ) ),
		'abilities'      => array( __( 'AI abilities (MCP)', 'bigspy-ai-theme-wp' ), __( 'Let outside AI apps read the site and edit pages and theme settings through the WordPress Abilities API and MCP Adapter (WordPress 6.9+). They use the same rights, approvals, block rules and undo as AI Designer.', 'bigspy-ai-theme-wp' ) ),
		'flatsome'       => array( __( 'Flatsome compatibility', 'bigspy-ai-theme-wp' ), __( 'Shows pages built with Flatsome UX Builder shortcodes, keeps UX Blocks and inherits Flatsome design settings.', 'bigspy-ai-theme-wp' ) ),
	);
}

function bst_feature_on( $id ) {
	return in_array( $id, (array) get_option( 'bst_features', array() ), true );
}

/** Saved value of one feature setting, or its default. */
function bst_feature_get( $id, $key, $default = '' ) {
	$saved = get_option( 'bst_feature_' . $id );
	return is_array( $saved ) && isset( $saved[ $key ] ) ? $saved[ $key ] : $default;
}

/** Secrets are stored encrypted with the site salt; a changed salt means typing them again. */
function bst_feature_encrypt( $value ) {
	if ( ! function_exists( 'openssl_encrypt' ) ) {
		return '';
	}
	$iv     = random_bytes( 16 );
	$cipher = openssl_encrypt( $value, 'aes-256-cbc', hash( 'sha256', wp_salt( 'auth' ), true ), OPENSSL_RAW_DATA, $iv );
	return false === $cipher ? '' : base64_encode( $iv . $cipher );
}

function bst_feature_decrypt( $value ) {
	$raw = base64_decode( (string) $value, true );
	if ( ! $raw || strlen( $raw ) < 17 || ! function_exists( 'openssl_decrypt' ) ) {
		return '';
	}
	$plain = openssl_decrypt( substr( $raw, 16 ), 'aes-256-cbc', hash( 'sha256', wp_salt( 'auth' ), true ), OPENSSL_RAW_DATA, substr( $raw, 0, 16 ) );
	return false === $plain ? '' : $plain;
}

/** One-time: sites that already rely on Flatsome content keep the compatibility layer. */
function bst_feature_flatsome_migrate() {
	if ( get_option( 'bst_flatsome_checked' ) ) {
		return;
	}
	global $wpdb;
	$needs = false;
	foreach ( wp_get_themes() as $stylesheet => $theme ) {
		if ( 'flatsome' === $theme->get_template() && get_option( 'theme_mods_' . $stylesheet ) ) {
			$needs = true;
			break;
		}
	}
	$needs = $needs || (bool) get_option( 'theme_mods_flatsome' )
		|| (bool) $wpdb->get_var( "SELECT ID FROM {$wpdb->posts} WHERE post_type = 'blocks' LIMIT 1" ) // phpcs:ignore WordPress.DB.DirectDatabaseQuery
		|| (bool) $wpdb->get_var( "SELECT ID FROM {$wpdb->posts} WHERE post_status IN ('publish','draft','private','future') AND post_type NOT IN ('revision','nav_menu_item') AND ( post_content LIKE '%[section%' OR post_content LIKE '%[ux\_%' OR post_content LIKE '%[row%' OR post_content LIKE '%[col %' ) LIMIT 1" ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
	if ( $needs ) {
		update_option( 'bst_features', array_values( array_unique( array_merge( (array) get_option( 'bst_features', array() ), array( 'flatsome' ) ) ) ) );
	}
	update_option( 'bst_flatsome_checked', 1, true );
}
bst_feature_flatsome_migrate();

foreach ( bst_feature_ids() as $bst_feature_id ) {
	if ( bst_feature_on( $bst_feature_id ) ) {
		require_once __DIR__ . '/features/' . $bst_feature_id . '.php';
	}
}

/** Turn one feature on or off, e.g. from the locked BIGSPY AI List block in the editor. */
function bst_feature_set( $id, $on ) {
	$ids = array_diff( (array) get_option( 'bst_features', array() ), array( $id ) );
	if ( $on && in_array( $id, bst_feature_ids(), true ) ) {
		$ids[] = $id;
	}
	update_option( 'bst_features', array_values( $ids ) );
}

/**
 * Listing texts (1.95.0): a site already running List mode keeps saying "tools", the word the
 * toolbar used before; a site that turns List mode on later starts with the neutral "listings".
 * Runs once, also when List mode is off, so the two cases can be told apart.
 */
function bst_listing_texts_migrate() {
	if ( get_option( 'bst_listing_texts_init' ) ) {
		return;
	}
	update_option( 'bst_listing_texts_init', 1, true );
	if ( bst_feature_on( 'listing' ) && false === get_theme_mod( 'lt_noun', false ) ) {
		set_theme_mod( 'lt_noun', 'tools' );
	}
}
add_action( 'init', 'bst_listing_texts_migrate', 5 );

// Coming from the old BIGSPY AI List theme: turn on List mode once, so listings, blocks and shortcodes keep working.
add_action(
	'after_switch_theme',
	function () {
		if ( ! get_option( 'bst_listing_auto_on' ) && false !== get_option( 'theme_mods_bigspy-ai-list', false ) && class_exists( 'WooCommerce' ) ) {
			update_option( 'bst_listing_auto_on', 1, false );
			bst_feature_set( 'listing', true );
			// Category and listing URLs need fresh rewrite rules, and a page cache can hold 404s from before the switch.
			add_action(
				'shutdown',
				function () {
					flush_rewrite_rules( false );
					do_action( 'litespeed_purge_all' );
				}
			);
		}
	}
);

add_action(
	'rest_api_init',
	function () {
		register_rest_route(
			'bst/v1',
			'/feature',
			array(
				'methods'             => 'POST',
				'permission_callback' => function () {
					return current_user_can( 'manage_options' );
				},
				'args'                => array(
					'id' => array( 'type' => 'string', 'required' => true, 'enum' => bst_feature_ids() ),
					'on' => array( 'type' => 'boolean', 'default' => true ),
				),
				'callback'            => function ( WP_REST_Request $request ) {
					bst_feature_set( $request['id'], (bool) $request['on'] );
					return array( 'features' => array_values( (array) get_option( 'bst_features', array() ) ) );
				},
			)
		);
	}
);

/** Shown in place of a saved password; the real value never reaches the page. */
const BST_FEATURE_PASSWORD_MASK = '********';

/** Clean one posted value by field type; null keeps what is stored. */
function bst_feature_clean( $field, $raw ) {
	$type = $field['type'];
	if ( 'checkbox' === $type ) {
		return null === $raw ? 0 : 1;
	}
	if ( null === $raw || 'note' === $type ) {
		return null;
	}
	$raw = wp_unslash( $raw );
	if ( 'code' === $type ) {
		return current_user_can( 'unfiltered_html' ) ? $raw : null;
	}
	if ( 'password' === $type ) {
		return '' === $raw || BST_FEATURE_PASSWORD_MASK === $raw ? null : bst_feature_encrypt( $raw );
	}
	if ( 'number' === $type ) {
		return max( $field['min'], min( $field['max'], (int) $raw ) );
	}
	if ( 'select' === $type ) {
		return isset( $field['choices'][ $raw ] ) ? $raw : $field['default'];
	}
	return 'email' === $type ? sanitize_email( $raw ) : sanitize_text_field( $raw );
}

/** Save the toggles and the settings of the features that were on when the page was opened. */
function bst_features_save( $post ) {
	$ids = array_values( array_intersect( bst_feature_ids(), array_map( 'strval', (array) ( $post['bst_on'] ?? array() ) ) ) );
	update_option( 'bst_features', $ids );
	foreach ( apply_filters( 'bst_feature_fields', array() ) as $id => $fields ) {
		$values = get_option( 'bst_feature_' . $id );
		$values = is_array( $values ) ? $values : array();
		foreach ( $fields as $key => $field ) {
			$clean = bst_feature_clean( $field, $post['bst_field'][ $id ][ $key ] ?? null );
			if ( null !== $clean ) {
				$values[ $key ] = $clean;
			}
		}
		update_option( 'bst_feature_' . $id, $values, false );
	}
}

add_action(
	'admin_post_bst_features_save',
	function () {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'You are not allowed to do this.', 'bigspy-ai-theme-wp' ) );
		}
		check_admin_referer( 'bst_features_save' );
		bst_features_save( $_POST ); // phpcs:ignore WordPress.Security.NonceVerification -- checked above; values are cleaned by field type.
		wp_safe_redirect( admin_url( 'admin.php?page=bigspy-features&bst_msg=saved' ) );
		exit;
	}
);

add_action(
	'admin_menu',
	function () {
		add_submenu_page( 'bigspy-ai-theme-wp', __( 'Features', 'bigspy-ai-theme-wp' ), __( 'Features', 'bigspy-ai-theme-wp' ), 'manage_options', 'bigspy-features', 'bst_features_page' );
	},
	20
);

function bst_feature_field_html( $id, $key, $field ) {
	$name  = 'bst_field[' . $id . '][' . $key . ']';
	$value = bst_feature_get( $id, $key, $field['default'] ?? '' );
	$label = esc_html( $field['label'] );
	$help  = empty( $field['help'] ) ? '' : '<p class="description">' . esc_html( $field['help'] ) . '</p>';
	$attr  = 'name="' . esc_attr( $name ) . '" aria-label="' . esc_attr( $field['label'] ) . '"';
	switch ( $field['type'] ) {
		case 'note':
			$input = '';
			break;
		case 'checkbox':
			$input = '<input type="checkbox" ' . $attr . ' value="1"' . checked( (int) $value, 1, false ) . '>';
			break;
		case 'number':
			$input = '<input type="number" class="small-text" ' . $attr . ' min="' . (int) $field['min'] . '" max="' . (int) $field['max'] . '" value="' . (int) $value . '">';
			break;
		case 'select':
			$input = '<select ' . $attr . '>';
			foreach ( $field['choices'] as $choice => $text ) {
				$input .= '<option value="' . esc_attr( $choice ) . '"' . selected( $value, $choice, false ) . '>' . esc_html( $text ) . '</option>';
			}
			$input .= '</select>';
			break;
		case 'password':
			$input = '<input type="password" class="regular-text" autocomplete="new-password" onfocus="this.select()" ' . $attr . ' value="' . esc_attr( $value ? BST_FEATURE_PASSWORD_MASK : '' ) . '">';
			if ( $value ) {
				$input .= '<p class="description">' . esc_html__( 'Password saved. Type a new one to change it.', 'bigspy-ai-theme-wp' ) . '</p>';
			}
			break;
		case 'code':
			$locked = current_user_can( 'unfiltered_html' ) ? '' : ' readonly';
			$input  = '<textarea class="large-text code" rows="6" ' . $attr . $locked . '>' . esc_textarea( $value ) . '</textarea>';
			break;
		default:
			$input = '<input type="' . ( 'email' === $field['type'] ? 'email' : 'text' ) . '" class="regular-text" ' . $attr . ' value="' . esc_attr( $value ) . '">';
	}
	return '<tr><th scope="row">' . $label . '</th><td>' . $input . $help . '</td></tr>';
}

function bst_features_page() {
	$fields = apply_filters( 'bst_feature_fields', array() );
	echo '<div class="wrap"><h1>' . esc_html__( 'Features', 'bigspy-ai-theme-wp' ) . '</h1>';
	echo '<p>' . esc_html__( 'Each feature is off by default and loads no code until you turn it on. Turn one on and save to see its settings.', 'bigspy-ai-theme-wp' ) . '</p>';
	$msg = sanitize_key( $_GET['bst_msg'] ?? '' ); // phpcs:ignore WordPress.Security.NonceVerification -- display only.
	if ( 'saved' === $msg ) {
		echo '<div class="notice notice-success"><p>' . esc_html__( 'Settings saved.', 'bigspy-ai-theme-wp' ) . '</p></div>';
	}
	do_action( 'bst_features_notices', $msg );
	echo '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '">';
	wp_nonce_field( 'bst_features_save' );
	echo '<input type="hidden" name="action" value="bst_features_save">';
	foreach ( bst_feature_catalog() as $id => $info ) {
		echo '<h2 id="bst-feature-' . esc_attr( $id ) . '"><label><input type="checkbox" name="bst_on[]" value="' . esc_attr( $id ) . '"' . checked( bst_feature_on( $id ), true, false ) . '> ' . esc_html( $info[0] ) . '</label></h2>';
		echo '<p>' . esc_html( $info[1] ) . '</p>';
		if ( 'inline-related' === $id && false !== has_filter( 'the_content', 'irp_the_content' ) ) {
			echo '<p class="notice notice-warning inline">' . esc_html__( 'Inline Related Posts is active. If it inserts links automatically, enable only one source to avoid duplicate suggestions.', 'bigspy-ai-theme-wp' ) . '</p>';
		}
		if ( ! empty( $fields[ $id ] ) ) {
			echo '<table class="form-table" role="presentation">';
			foreach ( $fields[ $id ] as $key => $field ) {
				echo bst_feature_field_html( $id, $key, $field ); // phpcs:ignore WordPress.Security.EscapeOutput -- escaped while building.
			}
			echo '</table>';
		}
	}
	submit_button();
	echo '</form>';
	do_action( 'bst_features_after_form' );
	echo '</div>';
}

// Flatsome compatibility registers the UX Blocks post type: rebuild permalinks on the next request after toggling it.
add_action(
	'update_option_bst_features',
	function ( $old, $new ) {
		if ( in_array( 'flatsome', (array) $old, true ) !== in_array( 'flatsome', (array) $new, true ) ) {
			delete_option( 'rewrite_rules' );
		}
	},
	10,
	2
);
