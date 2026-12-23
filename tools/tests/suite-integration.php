<?php
require '/wordpress/wp-load.php';
wp_set_current_user( 1 );
$checks = get_option( 'bst_test_checks' );
function bst_suite_check( $ok, $name ) {
	if ( ! $ok ) {
		throw new Exception( $name );
	}
	$GLOBALS['checks'][] = array( 'pass' => true, 'test' => $name );
}
bst_suite_check( class_exists( 'BSI_Traffic' ) && function_exists( 'bigspy_popular_query_args' ), 'Analytics and Site Insights loaded' );
bst_suite_check( ! function_exists( 'bsl_ai_key' ) && ! function_exists( 'bst_aid_ready' ) && ! has_action( 'wp_ajax_bigspy_generate_listing' ), 'No AI connection or generation hooks' );
$id = wp_insert_post( array( 'post_type' => 'product', 'post_title' => 'Sample tool', 'post_status' => 'publish' ) );
$popular = array( 'elementType' => 'popular', 'showViewMore' => false, 'showSponsored' => false );
bst_suite_check( '' === bst_render_listing_elements( $popular ), 'Unranked products do not fill Popular' );
bst_suite_check( '' === bst_render_listing_elements( array( 'elementType' => 'featured' ) ), 'Featured hidden when empty' );
$page_id = wp_insert_post( array( 'post_type' => 'page', 'post_title' => 'Popular', 'post_name' => 'popular', 'post_status' => 'publish', 'post_content' => '<!-- wp:bigspy/elements {"elementType":"popular"} /-->' ) );
bst_suite_check( bst_listing_empty_collection( $page_id, 'popular' ), 'Empty standalone collection detected' );
$link = (object) array( 'object' => 'page', 'object_id' => $page_id, 'ID' => 91, 'menu_item_parent' => 0, 'url' => get_permalink( $page_id ) );
bst_suite_check( ! apply_filters( 'wp_nav_menu_objects', array( $link ), (object) array() ), 'Empty collection menu link hidden' );
wp_update_post( array( 'ID' => $page_id, 'post_content' => '<p>Keep this page</p>' ) );
bst_suite_check( ! bst_listing_empty_collection( $page_id, 'popular' ), 'Editorial page kept' );
$tabs = '<!-- wp:bst/tabs --><!-- wp:bst/tab {"title":"Latest"} --><!-- wp:paragraph --><p>Keep</p><!-- /wp:paragraph --><!-- /wp:bst/tab --><!-- wp:bst/tab {"title":"Empty feed"} --><!-- wp:bigspy/elements {"elementType":"popular"} /--><!-- /wp:bst/tab --><!-- /wp:bst/tabs -->';
$html = do_blocks( $tabs );
bst_suite_check( false !== strpos( $html, 'Keep' ) && false === strpos( $html, 'Empty feed' ), 'Tab and panel stay aligned' );
update_post_meta( $id, '_bigspy_popular_clicks', 4 );
bst_suite_check( false !== strpos( bst_render_listing_elements( $popular ), 'Sample tool' ), 'Clicks qualify for blended ranking' );
bst_suite_check( '' === bst_render_listing_elements( $popular + array( 'popularSource' => 'traffic' ) ), 'Traffic-only ignores clicks' );
update_post_meta( $id, '_bsi_traffic_score', 2300 );
bst_suite_check( false !== strpos( bst_render_listing_elements( $popular + array( 'popularSource' => 'traffic' ) ), 'Sample tool' ), 'Traffic ranking uses synced data' );
wp_set_object_terms( $id, 'featured', 'product_visibility' );
bst_suite_check( '' !== bst_render_listing_elements( array( 'elementType' => 'featured' ) ), 'Featured displays assigned listing' );
$nodes = bst_listing_schema_nodes( $id );
bst_suite_check( $nodes['bigspy_listing_webpage']['mainEntity']['@id'] === $nodes['bigspy_listing_software']['@id'] && false === strpos( wp_json_encode( $nodes ), '_bsi_traffic_score' ), 'Listing schema links the correct entity' );
bst_suite_check( 1 === substr_count( bst_collection_h1( '<h1>Listings</h1>' ), '<h1' ), 'Collection keeps one existing H1' );
bst_suite_check( wp_next_scheduled( 'bigspy_popular_daily_maintenance' ), 'Ranking maintenance is scheduled' );
require_once ABSPATH . 'wp-admin/includes/admin.php';
if ( ! function_exists( 'bsl_settings_page' ) ) { require_once WP_PLUGIN_DIR . '/bigspy-ai-list-suite/includes/admin.php'; }
ob_start();
bsl_settings_page();
$settings = ob_get_clean();
bst_suite_check( false !== strpos( $settings, 'Listing analytics' ) && false === strpos( $settings, 'bsl-api-key' ) && false === strpos( $settings, 'Post Writer' ), 'Suite settings render without AI controls' );
$uploads = wp_upload_dir();
file_put_contents( $uploads['basedir'] . '/bst-verification.json', wp_json_encode( compact( 'checks' ) ) );
