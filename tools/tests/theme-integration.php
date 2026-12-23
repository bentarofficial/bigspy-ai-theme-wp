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
update_option( 'bst_test_checks', $checks );
$uploads = wp_upload_dir();
file_put_contents( $uploads['basedir'] . '/bst-verification.json', wp_json_encode( array( 'passed' => count( $checks ), 'checks' => $checks ), JSON_PRETTY_PRINT ) );
echo wp_json_encode( array( 'passed' => count( $checks ), 'page' => $page, 'checks' => $checks ), JSON_PRETTY_PRINT );
