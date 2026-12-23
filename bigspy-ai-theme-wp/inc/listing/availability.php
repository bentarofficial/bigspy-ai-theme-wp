<?php
/** Availability of automatic directory views. Never rewrite saved pages or menus. */
defined( 'ABSPATH' ) || exit;

function bst_listing_ranked_query( $args, $source ) {
	if ( ! function_exists( 'bigspy_popular_query_args' ) ) {
		return array();
	}
	if ( ! in_array( $source, array( 'clicks', 'traffic', 'blend' ), true ) ) {
		$source = bst_popular_source_default();
	}
	$args = bigspy_popular_query_args( $args );
	$args['bigspy_popular_source'] = $source;
	// Older Analytics versions sort every product, including those with zero points.
	if ( empty( $args['bigspy_ranked_only'] ) ) {
		$meta = array( 'relation' => 'OR' );
		foreach ( array( 'clicks' => '_bigspy_popular_clicks', 'traffic' => '_bsi_traffic_score' ) as $kind => $key ) {
			if ( 'blend' === $source || $source === $kind ) {
				$meta[] = array( 'key' => $key, 'value' => 0, 'compare' => '>', 'type' => 'NUMERIC' );
			}
		}
		$args['meta_query'] = $meta;
	}
	return $args;
}

function bst_listing_available( $type, $attrs = array() ) {
	static $cache = array();
	$query = array( 'post_type' => 'product', 'post_status' => 'publish', 'fields' => 'ids', 'posts_per_page' => 1, 'suppress_filters' => false, 'offset' => max( 0, (int) ( $attrs['startPosition'] ?? 1 ) - 1 ) );
	$tax = array();
	if ( 'featured' === $type ) {
		$tax[] = bst_featured_filter();
	} elseif ( 'popular' === $type ) {
		$query = bst_listing_ranked_query( $query, $attrs['popularSource'] ?? 'site' );
		if ( ! $query ) {
			return false;
		}
	} else {
		return true;
	}
	if ( ! empty( $attrs['categoryId'] ) ) {
		$tax[] = array( 'taxonomy' => 'product_cat', 'field' => 'term_id', 'terms' => absint( $attrs['categoryId'] ) );
	}
	if ( $tax ) {
		$query['tax_query'] = bst_listing_tax( $tax );
	}
	$key = wp_json_encode( $query );
	if ( ! isset( $cache[ $key ] ) ) {
		$cache[ $key ] = (bool) get_posts( $query );
	}
	return $cache[ $key ];
}

// Only hide tabs dedicated to a single listing feed. Preserve editorial content.
add_filter( 'render_block_data', function ( $block ) {
	if ( empty( $block['innerBlocks'] ) || 'bst/tabs' !== ( $block['blockName'] ?? '' ) || is_admin() || is_preview() || defined( 'REST_REQUEST' ) && REST_REQUEST ) {
		return $block;
	}
	$index = 0;
	foreach ( $block['innerContent'] as $slot => $html ) {
		if ( null !== $html ) {
			continue;
		}
		$i = $index++;
		$tab = $block['innerBlocks'][ $i ] ?? array();
		if ( 'bst/tab' !== ( $tab['blockName'] ?? '' ) || 1 !== count( $tab['innerBlocks'] ) ) {
			continue;
		}
		$feed = $tab['innerBlocks'][0];
		$attrs = $feed['attrs'] ?? array();
		if ( 'bigspy/elements' === $feed['blockName'] && ! bst_listing_available( $attrs['elementType'] ?? 'featured', $attrs ) ) {
			unset( $block['innerBlocks'][ $i ], $block['innerContent'][ $slot ] );
		}
	}
	$block['innerBlocks'] = array_values( $block['innerBlocks'] );
	$block['innerContent'] = array_values( $block['innerContent'] );
	return $block;
} );

// Keep existing editorial pages reachable. Only redirect empty automatic collections.
function bst_listing_empty_collection( $id, $type ) {
	$page = get_post( $id );
	if ( ! $id || ! $page || ! empty( $page->post_password ) || 'page' !== $page->post_type || 'publish' !== $page->post_status || (int) get_option( 'page_on_front' ) === (int) $id ) {
		return false;
	}
	$feeds = array();
	foreach ( parse_blocks( $page->post_content ) as $block ) {
		if ( ! $block['blockName'] && '' === trim( $block['innerHTML'] ) ) {
			continue;
		}
		if ( 'bigspy/elements' !== $block['blockName'] || $type !== ( $block['attrs']['elementType'] ?? 'featured' ) ) {
			return false;
		}
		$feeds[] = $block['attrs'];
	}
	foreach ( $feeds ?: array( array() ) as $attrs ) {
		if ( bst_listing_available( $type, $attrs ) ) {
			return false;
		}
	}
	return true;
}

add_action( 'template_redirect', function () {
	if ( ! is_page() || is_feed() || is_embed() || is_preview() || is_front_page() || is_customize_preview() ) {
		return;
	}
	$type = bst_collection_context();
	if ( in_array( $type, array( 'popular', 'featured' ), true ) && bst_listing_empty_collection( get_queried_object_id(), $type ) ) {
		$shop = wc_get_page_id( 'shop' );
		$url = $shop > 0 && ! is_page( $shop ) && 'publish' === get_post_status( $shop ) ? get_permalink( $shop ) : home_url( '/' );
		if ( wp_safe_redirect( $url, 302 ) ) {
			exit;
		}
	}
}, 9 );

// Read cached Site Insights data locally for editors. Never expose traffic on public pages.
add_action( 'add_meta_boxes_product', function ( $post ) {
	if ( ! current_user_can( 'manage_options' ) || ! is_callable( array( 'BSI_Domain', 'for_post' ) ) || ! is_callable( array( 'BSI_Store', 'get_site' ) ) ) {
		return;
	}
	add_meta_box( 'bst-ranking-source', __( 'Popular ranking', 'bigspy-ai-theme-wp' ), function ( $post ) {
		$domain = BSI_Domain::for_post( $post->ID, false );
		$site = $domain ? BSI_Store::get_site( $domain ) : null;
		$visits = $site['data']['visits'] ?? null;
		$mid = is_array( $visits ) ? ( $visits['mid'] ?? 0 ) : $visits;
		echo '<p>' . esc_html__( 'Estimated monthly visits', 'bigspy-ai-theme-wp' ) . ' · ' . esc_html( $mid > 0 ? number_format_i18n( $mid ) : '—' ) . '</p>';
		echo '<p>' . esc_html__( 'Last collected', 'bigspy-ai-theme-wp' ) . ' · ' . esc_html( $site['fetched_at'] ?? '—' ) . '</p>';
	}, 'product', 'side' );
} );

// Match WordPress page IDs or exact local URLs. Keep custom links with filters or anchors.
add_filter( 'wp_nav_menu_objects', function ( $items ) {
	if ( is_admin() || is_customize_preview() || ! $items ) {
		return $items;
	}
	$parents = array_map( 'strval', array_column( $items, 'menu_item_parent' ) );
	foreach ( array( 'popular', 'featured' ) as $type ) {
		$id = bst_collection_page_id( $type );
		if ( ! $id ) {
			continue;
		}
		$url = untrailingslashit( get_permalink( $id ) );
		foreach ( $items as $key => $item ) {
			$matches = 'page' === $item->object && (int) $item->object_id === $id;
			if ( ! $matches && ( ! $url || untrailingslashit( $item->url ) !== $url ) ) {
				continue;
			}
			if ( ! in_array( (string) $item->ID, $parents, true ) && bst_listing_empty_collection( $id, $type ) ) {
				unset( $items[ $key ] );
			}
		}
	}
	return $items;
} );

add_action( 'admin_notices', function () {
	if ( ! current_user_can( 'manage_options' ) || function_exists( 'bigspy_popular_query_args' ) || 'bigspy-features' !== ( $_GET['page'] ?? '' ) ) {
		return;
	}
	echo '<div class="notice notice-info"><p>' . esc_html__( 'Popular is hidden. Enable Listing analytics in BIGSPY AI List Suite. For traffic estimates, also enable Site Insights.', 'bigspy-ai-theme-wp' ) . '</p></div>';
} );
