<?php
/**
 * Banner block.
 *
 * @package BigspyTheme
 */

defined( 'ABSPATH' ) || exit;

$a       = (array) $attributes;
$pos_x   = bst_choice( $a['posX'] ?? 'center', array( 'left', 'center', 'right' ), 'center' );
$pos_y   = bst_choice( $a['posY'] ?? 'middle', array( 'top', 'middle', 'bottom' ), 'middle' );
$align   = bst_choice( $a['textAlign'] ?? 'center', array( 'left', 'center', 'right' ), 'center' );
$scheme  = bst_choice( $a['textScheme'] ?? 'light', array( 'light', 'dark' ), 'light' );
$hover   = bst_choice( $a['hover'] ?? 'zoom', array( 'none', 'zoom', 'glow' ), 'zoom' );
$overlay = bst_block_color( $a, 'overlayColor' );
$link    = esc_url( $a['link'] ?? '' );

$overlay_end = bst_block_color( $a, 'overlayEnd' );
if ( $overlay && $overlay_end ) {
	$overlay = sprintf( 'linear-gradient(%sdeg,%s,%s)', bst_block_num( $a, 'overlayAngle', 180, 0, 360 ), $overlay, $overlay_end );
}

$classes = "bs-banner bs-banner--x-$pos_x bs-banner--y-$pos_y bs-banner--hover-$hover is-scheme-$scheme has-text-align-$align";
$style   = bst_style_vars(
	array(
		'--bs-banner-hd'     => bst_block_num( $a, 'heightDesktop', 500, 100, 1400 ) . 'px',
		'--bs-banner-ht'     => bst_block_num( $a, 'heightTablet', 420, 100, 1400 ) . 'px',
		'--bs-banner-hm'     => bst_block_num( $a, 'heightMobile', 340, 100, 1400 ) . 'px',
		'--bs-banner-width'  => bst_block_num( $a, 'contentWidth', 70, 20, 100 ) . '%',
		'--bs-banner-radius' => bst_block_num( $a, 'radius', 0, 0, 80 ) . 'px',
	)
);
$h_mode = bst_choice( $a['heightMode'] ?? 'px', array( 'px', 'image', 'vh' ), 'px' );
if ( 'vh' === $h_mode ) {
	$style .= ';--bs-banner-hd:' . bst_block_num( $a, 'heightVhD', 100, 10, 100 ) . 'vh;--bs-banner-ht:' . bst_block_num( $a, 'heightVhT', 80, 10, 100 ) . 'vh;--bs-banner-hm:' . bst_block_num( $a, 'heightVhM', 70, 10, 100 ) . 'vh';
} elseif ( 'image' === $h_mode ) {
	$ratio = isset( $a['imgRatio'] ) ? (float) $a['imgRatio'] : 0;
	if ( $ratio <= 0 && ! empty( $a['imageId'] ) ) {
		$meta  = wp_get_attachment_metadata( (int) $a['imageId'] );
		$ratio = ! empty( $meta['width'] ) && ! empty( $meta['height'] ) ? $meta['width'] / $meta['height'] : 0;
	}
	if ( $ratio > 0 ) {
		$classes .= ' bs-banner--h-image';
		$style   .= ';--bs-banner-ar:' . round( $ratio, 4 );
	}
}
$focal = bst_block_num( $a, 'focalX', 50, 0, 100 ) . '% ' . bst_block_num( $a, 'focalY', 50, 0, 100 ) . '%';

// Load priority: auto loads the page's first large image at once (the hero) and lazy-loads the rest.
$prio  = ! empty( $a['imageId'] ) || ! empty( $a['imageUrl'] ) ? bst_image_priority( $a['loadPriority'] ?? 'auto' ) : 'lazy';
$image = '';
if ( ! empty( $a['imageId'] ) ) {
	$attr  = array( 'class' => 'bs-banner__img', 'alt' => '', 'style' => 'object-position:' . $focal, 'sizes' => '100vw' ) + bst_image_load_attrs( $prio );
	$image = wp_get_attachment_image( (int) $a['imageId'], 'full', false, $attr );
}
if ( ! $image && ! empty( $a['imageUrl'] ) ) {
	$image = '<img class="bs-banner__img" src="' . esc_url( $a['imageUrl'] ) . '" alt="" ' . bst_image_load_html( $prio ) . ' decoding="async" style="object-position:' . esc_attr( $focal ) . '">';
}

// Optional phone image (<= 549px), e.g. a portrait crop with the text area kept clear.
if ( $image ) {
	$mobile_src = '';
	$mobile_set = '';
	if ( ! empty( $a['imageMobileId'] ) ) {
		$mobile_src = (string) wp_get_attachment_image_url( (int) $a['imageMobileId'], 'large' );
		$mobile_set = (string) wp_get_attachment_image_srcset( (int) $a['imageMobileId'], 'large' );
	}
	if ( '' === $mobile_src && ! empty( $a['imageMobileUrl'] ) ) {
		$mobile_src = esc_url_raw( $a['imageMobileUrl'] );
	}
	if ( '' !== $mobile_src ) {
		$image = '<picture class="bs-banner__picture"><source media="(max-width: 549px)" srcset="' . esc_attr( '' !== $mobile_set ? $mobile_set : $mobile_src ) . '" sizes="100vw">' . $image . '</picture>';
	}
}
?>
<div <?php echo get_block_wrapper_attributes( array( 'class' => $classes, 'style' => $style ) ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>>
	<div class="bs-banner__bg" aria-hidden="true"><?php echo $image; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div>
	<?php echo bst_code_bg( $a, 'banner' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
	<?php if ( $overlay ) : ?>
		<div class="bs-banner__overlay" style="<?php echo esc_attr( 'background:' . $overlay . ';opacity:' . ( bst_block_num( $a, 'overlayOpacity', 35, 0, 100 ) / 100 ) ); ?>" aria-hidden="true"></div>
	<?php endif; ?>
	<?php if ( $link ) : ?>
		<a class="bs-banner__link" href="<?php echo esc_url( $link ); ?>"<?php echo ! empty( $a['linkNewTab'] ) ? ' target="_blank" rel="noopener"' : ''; ?> aria-label="<?php echo esc_attr( wp_strip_all_tags( $content ) ? wp_trim_words( wp_strip_all_tags( $content ), 8, '' ) : __( 'Open link', 'bigspy-ai-theme-wp' ) ); ?>"></a>
	<?php endif; ?>
	<div class="bs-banner__content"><div class="bs-banner__box"><?php echo $content; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div></div>
</div>
