<?php
require '/wordpress/wp-load.php';
wp_set_current_user( 1 );
// Keep the offline test canvas independent of third-party font requests.
foreach ( array( 'font_body', 'font_heading', 'font_nav', 'font_button' ) as $font ) { set_theme_mod( $font, 'system' ); }
$checks = array();
function bst_test( $ok, $label ) {
    global $checks;
    $checks[] = array( 'pass' => (bool) $ok, 'test' => $label );
    if ( ! $ok ) { throw new Exception( 'FAILED: ' . $label ); }
}
$banner = array( 'blockName' => 'bst/banner', 'attrs' => array( 'imageUrl' => 'https://example.org/full.jpg', 'imageMobileUrl' => 'https://example.org/phone.jpg' ) );
$hero = bst_image_find_hero( array( array( 'blockName' => 'bst/section', 'innerBlocks' => array( $banner ) ) ) );
bst_test( $hero['mobile']['url'] === $banner['attrs']['imageMobileUrl'] && '(max-width: 549px)' === $hero['mobile']['media'], 'Nested banner uses the phone crop for its mobile preload' );
$markup = render_block( $banner + array( 'innerBlocks' => array(), 'innerContent' => array(), 'innerHTML' => '' ) );
bst_test( false !== strpos( $markup, '<source media="(max-width: 549px)" srcset="https://example.org/phone.jpg"' ), 'Banner picture matches the preload candidate' );
$banner['attrs']['loadPriority'] = 'lazy';
bst_test( null === bst_image_find_hero( array( $banner ) ), 'Explicit lazy banner is never preloaded' );
unset( $banner, $hero, $markup );
bst_test( ! function_exists( 'bst_aid_ready' ) && ! post_type_exists( 'bst_aid_task' ), 'Designer is not loaded' );
bst_test( ! in_array( 'abilities', bst_feature_ids(), true ), 'Removed features stay disabled' );
bst_test( use_block_editor_for_post_type( 'page' ), 'Native page editor available' );
bst_test( ! empty( bst_ai_profile_blocks() ), 'Block reference remains available' );
$page = wp_insert_post( array( 'post_title' => 'Editor smoke test', 'post_type' => 'page', 'post_status' => 'publish', 'post_content' => '<!-- wp:paragraph --><p>Editable text</p><!-- /wp:paragraph -->' ) );
bst_test( false !== strpos( apply_filters( 'the_content', get_post_field( 'post_content', $page ) ), 'Editable text' ), 'Published blocks render' );
bst_test( ! empty( rest_get_server()->get_routes()['/wp/v2/pages'] ), 'WordPress page REST API available' );
// A 1200x630 cover and its old hard-cropped derivative, without external requests.
$post = get_post( $page );
$attachment = wp_insert_attachment( array( 'post_title' => 'Wide cover', 'post_mime_type' => 'image/jpeg', 'post_status' => 'inherit' ), 'cover.jpg', $page );
wp_update_attachment_metadata( $attachment, array(
	'file' => 'cover.jpg', 'width' => 1200, 'height' => 630,
	'sizes' => array(
		'medium_large' => array( 'file' => 'cover-768x403.jpg', 'width' => 768, 'height' => 403, 'mime-type' => 'image/jpeg' ),
		'bst-card' => array( 'file' => 'cover-720x480.jpg', 'width' => 720, 'height' => 480, 'mime-type' => 'image/jpeg' ),
	),
) );
set_post_thumbnail( $page, $attachment );
foreach ( array( 'contain', 'cover', 'legacy', 'scale-down', 'bad;style' ) as $fit ) {
	ob_start();
	bst_post_card( array( 'blog_image_fit' => $fit, 'blog_image_fit_mobile' => 'contain', 'excerpt' => false ) );
	$card = ob_get_clean();
	$legacy = 'legacy' === $fit;
	bst_test( str_contains( $card, $legacy ? 'cover-720x480.jpg' : 'cover-768x403.jpg' ) && ! str_contains( $card, 'bad;style' ) && str_contains( $card, '--bs-zoom-mobile:none' ), 'Image mode ' . $fit );
	if ( ! $legacy ) {
		bst_test( str_contains( $card, 'srcset=' ) && str_contains( $card, 'sizes=' ) && ! str_contains( $card, '720x480' ), 'Responsive source ' . $fit );
	}
}
$article = wp_insert_post( array( 'post_title' => 'Image check', 'post_type' => 'post', 'post_status' => 'publish' ) );
set_post_thumbnail( $article, $attachment );
set_theme_mod( 'blog_image_fit', 'legacy' );
$block = array( 'blockName' => 'bst/posts', 'attrs' => array(), 'innerBlocks' => array(), 'innerHTML' => '', 'innerContent' => array() );
bst_test( str_contains( render_block( $block ), 'cover-720x480.jpg' ), 'Posts inherits legacy selection' );
$block['attrs'] = array( 'imageFit' => 'contain', 'imagePosition' => 'left top', 'imageRatio' => '191-100', 'imageFitMobile' => 'scale-down' );
$markup = render_block( $block );
bst_test( str_contains( $markup, 'cover-768x403.jpg' ) && str_contains( $markup, 'bs-ratio--191-100' ) && str_contains( $markup, '--bs-image-position:left top' ) && str_contains( $markup, '--bs-fit-mobile:scale-down' ), 'Posts overrides site image display' );
$block['attrs'] = array();
bst_test( ! str_contains( render_block( $block ), 'alignleft' ), 'Posts default has no media float' );
$block['attrs'] = array( 'align' => 'center' );
bst_test( str_contains( render_block( $block ), 'bs-posts--center' ), 'Posts preserves legacy centered text' );
foreach ( array( 'wide', 'full' ) as $width ) {
	$block['attrs'] = array( 'align' => $width, 'cardTextAlign' => 'right' );
	$html = render_block( $block );
	bst_test( str_contains( $html, 'align' . $width ) && str_contains( $html, 'bs-posts--right' ), 'Independent Posts text and layout ' . $width );
}
remove_theme_mod( 'blog_image_fit' );
wp_delete_post( $article, true );
wp_delete_attachment( $attachment, true );
wp_reset_postdata();
update_option( 'bst_test_checks', $checks );
$uploads = wp_upload_dir();
file_put_contents( $uploads['basedir'] . '/bst-verification.json', wp_json_encode( array( 'passed' => count( $checks ), 'checks' => $checks ), JSON_PRETTY_PRINT ) );
echo wp_json_encode( array( 'passed' => count( $checks ), 'page' => $page, 'checks' => $checks ), JSON_PRETTY_PRINT );
