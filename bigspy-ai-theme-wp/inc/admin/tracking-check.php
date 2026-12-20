<?php
/** On-demand, anonymous homepage check. Never execute downloaded tags. */
defined( 'ABSPATH' ) || exit;

function bst_tracking_scan( $html ) {
	$found = array();
	$names = array(
		'msvalidate.01' => 'verify_bing', 'google-site-verification' => 'verify_google',
		'facebook-domain-verification' => 'verify_facebook', 'p:domain_verify' => 'verify_pinterest',
		'yandex-verification' => 'verify_yandex',
	);
	$tags = new WP_HTML_Tag_Processor( $html );
	while ( $tags->next_tag() ) {
		if ( 'BODY' === $tags->get_tag() ) {
			break;
		}
		if ( 'META' === $tags->get_tag() ) {
			$key = $names[ strtolower( (string) $tags->get_attribute( 'name' ) ) ] ?? '';
			$id  = (string) $tags->get_attribute( 'content' );
			if ( $key && $id && bst_tracking_clean( $id, $key ) === $id ) {
				$found[] = $key . ':' . $id;
			}
		}
	}
	// Count initialization calls, not the loader URL or GTM noscript fallback.
	$html = preg_replace( '~<!--.*?-->~s', '', $html );
	preg_match_all( '~<script\b[^>]*>(.*?)</script\s*>~is', $html, $scripts );
	$js = implode( "\n", $scripts[1] );
	preg_match_all( '~\bgtag\s*\(\s*["\x27]config["\x27]\s*,\s*["\x27]((?:GT|G|AW)-[A-Z0-9]+)["\x27]~i', $js, $matches );
	foreach ( $matches[1] as $id ) {
		$key = array( 'GT' => 'google_tag', 'G' => 'gtag_ga4', 'AW' => 'gtag_ads' )[ strtoupper( explode( '-', $id )[0] ) ];
		$found[] = $key . ':' . strtoupper( $id );
	}
	foreach ( $scripts[1] as $script ) {
		if ( false !== strpos( $script, 'gtm.js' ) ) {
			preg_match_all( '/\bGTM-[A-Z0-9]{4,12}\b/', $script, $ids );
			foreach ( $ids[0] as $id ) {
				$found[] = 'gtag_gtm:' . $id;
			}
		}
		foreach ( array( 'pixel_meta', 'pixel_tiktok', 'pixel_clarity', 'pixel_bing', 'pixel_linkedin' ) as $key ) {
			$id = bst_tracking_clean( '<script>' . $script . '</script>', $key );
			if ( $id ) {
				$found[] = $key . ':' . $id;
			}
		}
	}
	return array_count_values( $found );
}

function bst_tracking_fetch( $url ) {
	$response = wp_safe_remote_get( $url, array( 'timeout' => 6, 'redirection' => 0, 'limit_response_size' => 2097152 ) );
	$html     = wp_remote_retrieve_body( $response );
	if ( 200 !== wp_remote_retrieve_response_code( $response ) || false === stripos( $html, '</body>' ) ) {
		return null;
	}
	return bst_tracking_scan( $html );
}

function bst_tracking_check_panel() {
	if ( ! current_user_can( 'edit_theme_options' ) ) {
		return;
	}
	$cache = 'bst_cdn_result_' . get_current_user_id();
	$state = get_transient( $cache );
	if ( $state ) {
		delete_transient( $cache );
		echo '<p>' . esc_html( 'ok' === $state ? __( 'Hostinger cache cleared.', 'bigspy-ai-theme-wp' ) : __( 'Hostinger did not confirm the purge. Clear cache in hPanel.', 'bigspy-ai-theme-wp' ) ) . '</p>';
	}
	echo '<form method="post">';
	wp_nonce_field( 'bst_check_tags', 'bst_check_nonce' );
	submit_button( __( 'Check saved tags on the public homepage', 'bigspy-ai-theme-wp' ), 'secondary', 'bst_check_tags' );
	echo '</form><p class="description">' . esc_html__( 'Checks HTML only. Tags loaded inside GTM and events received by vendors are not visible here.', 'bigspy-ai-theme-wp' ) . '</p>';
	if ( ! isset( $_POST['bst_check_tags'] ) ) {
		return;
	}
	check_admin_referer( 'bst_check_tags', 'bst_check_nonce' );
	$url    = home_url( '/' );
	$public = bst_tracking_fetch( $url );
	if ( null === $public ) {
		echo '<p role="alert">' . esc_html__( 'Could not read the complete homepage. Check redirects and firewall rules.', 'bigspy-ai-theme-wp' ) . '</p>';
		return;
	}
	$expected = bst_tracking_scan( (string) bst_mod( 'scripts_head' ) . '<body>' . bst_mod( 'scripts_body' ) . bst_mod( 'scripts_footer' ) );
	$fields   = bst_tracking_fields();
	foreach ( $fields as $key => $field ) {
		$id = bst_tracking_id( $key );
		if ( $id ) {
			$expected[ $key . ':' . $id ] = 1;
		}
	}
	$fresh = array_diff_key( $expected, $public ) ? bst_tracking_fetch( add_query_arg( 'bst_check', wp_rand(), $url ) ) : array();
	if ( ! $expected && ! $public ) {
		echo '<p>' . esc_html__( 'No supported tags found.', 'bigspy-ai-theme-wp' ) . '</p>';
	}
	foreach ( $expected + $public as $tag => $unused ) {
		list( $key, $id ) = explode( ':', $tag, 2 );
		$count = $public[ $tag ] ?? 0;
		$class = 'success';
		$text  = __( 'Found in public HTML', 'bigspy-ai-theme-wp' );
		if ( $count > 1 ) {
			$class = 'warning';
			$text  = __( 'Possible duplicate. Check theme scripts, Site Kit and other plugins.', 'bigspy-ai-theme-wp' );
		} elseif ( ! $count ) {
			$class = 'warning';
			$text  = isset( $fresh[ $tag ] ) ? __( 'Only found on a new URL. Clear the CDN cache and retry.', 'bigspy-ai-theme-wp' ) : __( 'Missing from public HTML. Check the saved code and consent settings.', 'bigspy-ai-theme-wp' );
		}
		echo '<div class="notice inline notice-' . esc_attr( $class ) . '"><p><strong>' . esc_html( ( $fields[ $key ][0] ?? 'Google tag' ) . ' · ' . $id ) . '</strong> — ' . esc_html( $text ) . '</p></div>';
	}
}
