<?php
/** Fixed-date countdown: no visitor-specific resetting or artificial urgency. */
defined( 'ABSPATH' ) || exit;
add_action( 'init', function () {
	wp_register_style( 'bst-countdown', BST_URI . '/assets/css/countdown.css', array(), bst_asset_version( 'assets/css/countdown.css' ) );
	register_block_type( 'bst/countdown', array( 'api_version' => 3, 'title' => __( 'Countdown', 'bigspy-ai-theme-wp' ), 'description' => __( 'Countdown timer to a deadline for sales, events and launches. Shows days, hours, minutes and seconds, then a custom message when time is up.', 'bigspy-ai-theme-wp' ), 'category' => 'bigspy', 'icon' => 'clock', 'editor_style' => 'bst-countdown', 'attributes' => array( 'layout' => array( 'type' => 'string', 'enum' => array( 'text', 'boxes', 'bar' ), 'default' => 'text' ), 'deadline' => array( 'type' => 'string', 'default' => '' ), 'label' => array( 'type' => 'string', 'default' => 'Thời gian còn lại' ), 'hideExpired' => array( 'type' => 'boolean', 'default' => false ), 'ended' => array( 'type' => 'string', 'default' => 'Đã kết thúc' ) ), 'editor_script' => 'bst-countdown-editor', 'render_callback' => 'bst_countdown_render' ) );
	wp_register_script( 'bst-countdown-editor', BST_URI . '/assets/js/countdown-editor.js', array( 'bst-block-previews', 'wp-blocks', 'wp-element', 'wp-block-editor', 'wp-components' ), bst_asset_version( 'assets/js/countdown-editor.js' ), true );
}, 21 );
function bst_countdown_render( $a ) {
	$date = isset( $a['deadline'] ) ? (string) $a['deadline'] : '';
	// Require a timezone so editor and visitor agree on the same instant.
	if ( ! preg_match( '/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})$/', $date ) ) { return ''; }
	$deadline = strtotime( $date );
	if ( false === $deadline ) { return ''; }
	$hide    = ! empty( $a['hideExpired'] );
	$expired = $deadline <= time();
	if ( $hide && $expired ) { return ''; }
	wp_enqueue_script( 'bst-countdown', BST_URI . '/assets/js/countdown.js', array(), bst_asset_version( 'assets/js/countdown.js' ), true );
	wp_enqueue_style( 'bst-countdown' );
	$layout   = $a['layout'] ?? 'text';
	$modifier = in_array( $layout, array( 'boxes', 'bar' ), true ) ? ' bs-countdown--' . $layout : '';
	$ended    = $a['ended'] ?? 'Đã kết thúc';
	$fallback = esc_html( $expired ? $ended : wp_date( 'd/m/Y H:i T', $deadline ) );
	if ( 'boxes' === $layout && ! $expired ) {
		// Reserve the live boxes without serving stale readings from a page cache.
		$days = max( 0, (int) floor( ( $deadline - time() ) / DAY_IN_SECONDS ) );
		$fallback = '<b class="bs-countdown-date">' . $fallback . '</b>';
		foreach ( array( 'Ngày', 'Giờ', 'Phút', 'Giây' ) as $index => $unit ) {
			$digits = 0 === $index ? max( 2, strlen( (string) $days ) ) : 2;
			$fallback .= '<span aria-hidden="true">' . str_repeat( '0', $digits ) . '<small>' . $unit . '</small></span>';
		}
	}
	return '<div class="bs-countdown' . esc_attr( $modifier ) . '"' . ( $hide ? ' data-bs-hide-expired' : '' ) . ' data-bs-deadline="' . esc_attr( gmdate( 'c', $deadline ) ) . '" data-bs-ended="' . esc_attr( $ended ) . '"><span>' . esc_html( $a['label'] ?? 'Thời gian còn lại' ) . '</span><time datetime="' . esc_attr( gmdate( 'c', $deadline ) ) . '">' . $fallback . '</time></div>';
}
add_action( 'init', function () {
	global $shortcode_tags;
	if ( shortcode_exists( 'ux_countdown' ) && '__return_empty_string' !== $shortcode_tags['ux_countdown'] ) { return; }
	add_shortcode( 'ux_countdown', function ( $a ) {
		$a = shortcode_atts( array( 'year' => '', 'month' => '', 'day' => '', 'time' => '00:00', 'text' => 'Thời gian còn lại' ), $a );
		if ( ! $a['year'] || ! $a['month'] || ! $a['day'] ) { return ''; }
		$date = sprintf( '%04d-%02d-%02d %s', absint( $a['year'] ), absint( $a['month'] ), absint( $a['day'] ), sanitize_text_field( $a['time'] ) );
		try { $deadline = new DateTimeImmutable( $date, wp_timezone() ); } catch ( Exception $e ) { return ''; }
		return bst_countdown_render( array( 'deadline' => $deadline->format( 'c' ), 'label' => $a['text'] ) );
	} );
}, 30 );
