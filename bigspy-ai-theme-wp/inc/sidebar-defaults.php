<?php
/**
 * Default blog sidebar: when the blog widget areas are empty, posts and archives still get a
 * useful sidebar instead of a blank column. Single posts: tools (listings) the post links to,
 * latest posts and a sticky "On this page" list from the H2/H3. Archives: search, latest posts,
 * categories. Any widget added in Appearance → Widgets replaces all of it.
 *
 * @package BigspyTheme
 */

defined( 'ABSPATH' ) || exit;

add_filter(
	'bst_defaults',
	function ( $defaults ) {
		return $defaults + array( 'sidebar_defaults' => true );
	}
);

add_filter(
	'bst_customizer_fields',
	function ( $fields ) {
		$fields[] = array(
			'id'          => 'sidebar_defaults',
			'section'     => 'bst_sidebar',
			'type'        => 'checkbox',
			'label'       => __( 'Default blog sidebar when no widgets are added', 'bigspy-ai-theme-wp' ),
			'description' => __( 'Posts show the tools they link to, latest posts and a sticky "On this page" list. Archives show search, latest posts and categories. Adding any widget replaces them.', 'bigspy-ai-theme-wp' ),
		);
		return $fields;
	}
);

/** The empty blog sidebar is printed on this view, so the default blocks apply. */
function bst_sidebar_defaults_apply() {
	if ( ! bst_mod( 'sidebar_defaults' ) || is_page() || ( is_front_page() && ! is_home() ) || ( function_exists( 'is_woocommerce' ) && is_woocommerce() ) ) {
		return false;
	}
	if ( ! ( is_singular( 'post' ) || is_home() || is_archive() || is_search() ) ) {
		return false;
	}
	return ! is_active_sidebar( bst_sidebar_id() );
}

/** Headings of the current post found by the_content (see bst_toc_apply()). */
function bst_sidebar_toc_items() {
	return isset( $GLOBALS['bst_toc_items'] ) && is_array( $GLOBALS['bst_toc_items'] ) ? $GLOBALS['bst_toc_items'] : array();
}

// Give the post's H2/H3 ids for the sidebar list when the in-post table of contents is off.
add_filter(
	'the_content',
	function ( $content ) {
		if ( get_the_ID() !== get_queried_object_id() || bst_mod( 'single_toc' ) || ! is_singular( 'post' ) || ! in_the_loop() || ! is_main_query() || 'none' === bst_sidebar_position() || ! bst_sidebar_defaults_apply() ) {
			return $content;
		}
		$content = bst_toc_apply( $content, PHP_INT_MAX, $items );
		$GLOBALS['bst_toc_items'] = $items;
		return $content;
	},
	20
);

/** Published listings (products) the post links to, in link order. */
function bst_sidebar_linked_listings( $post_id, $limit = 4 ) {
	if ( post_password_required( $post_id ) || ! function_exists( 'bst_listing_price_label' ) || ! post_type_exists( 'product' ) ) {
		return array();
	}
	$content = (string) get_post_field( 'post_content', $post_id, 'raw' );
	if ( ! preg_match_all( '/href=["\']([^"\'#]+)/i', $content, $m ) ) {
		return array();
	}
	$home  = untrailingslashit( home_url() );
	$found = array();
	foreach ( array_unique( $m[1] ) as $url ) {
		if ( 0 === strpos( $url, '/' ) && 0 !== strpos( $url, '//' ) ) {
			$url = preg_replace( '~^(https?://[^/]+).*~', '$1', $home ) . $url;
		}
		if ( 0 !== strpos( $url, $home . '/' ) ) {
			continue;
		}
		$id = url_to_postid( $url );
		if ( $id && $id !== (int) $post_id && 'product' === get_post_type( $id ) && 'publish' === get_post_status( $id ) && ! post_password_required( $id ) && ! in_array( $id, $found, true ) ) {
			$found[] = $id;
			if ( count( $found ) >= $limit ) {
				break;
			}
		}
	}
	return $found;
}

function bst_sidebar_widget( $class, $title, $body ) {
	return '<section class="widget bs-sbd ' . esc_attr( $class ) . '"><h3 class="widget-title">' . esc_html( $title ) . '</h3>' . $body . '</section>';
}

/** Default blocks for the empty blog sidebar, or '' when they do not apply. */
function bst_sidebar_default_html() {
	if ( ! bst_sidebar_defaults_apply() ) {
		return '';
	}
	$out     = '';
	$current = is_singular( 'post' ) ? get_queried_object_id() : 0;

	if ( ! $current ) {
		$out .= bst_sidebar_widget( 'bs-sbd--search', __( 'Search', 'bigspy-ai-theme-wp' ), get_search_form( array( 'echo' => false ) ) );
	}

	if ( $current ) {
		$items = '';
		foreach ( bst_sidebar_linked_listings( $current ) as $id ) {
			$price = (string) bst_listing_price_label( $id );
			$thumb = get_the_post_thumbnail( $id, 'thumbnail', array( 'class' => 'bs-sbd__logo', 'loading' => 'lazy', 'alt' => '' ) );
			$items .= '<li><a class="bs-sbd__tool" href="' . esc_url( get_permalink( $id ) ) . '">' . $thumb . '<span><strong>' . esc_html( get_the_title( $id ) ) . '</strong>' . ( '' !== $price ? '<small>' . esc_html( $price ) . '</small>' : '' ) . '</span></a></li>';
		}
		if ( '' !== $items ) {
			$out .= bst_sidebar_widget( 'bs-sbd--tools', __( 'Tools in this article', 'bigspy-ai-theme-wp' ), '<ul class="bs-sbd__list">' . $items . '</ul>' );
		}
	}

	$recent = get_posts(
		array(
			'posts_per_page'      => $current ? 4 : 5,
			'post__not_in'        => $current ? array( $current ) : array(),
			'ignore_sticky_posts' => true,
			'no_found_rows'       => true,
		)
	);
	if ( $recent ) {
		$items = '';
		foreach ( $recent as $post ) {
			$thumb  = get_the_post_thumbnail( $post, 'thumbnail', array( 'class' => 'bs-sbd__thumb', 'loading' => 'lazy', 'alt' => '' ) );
			$items .= '<li><a class="bs-sbd__post" href="' . esc_url( get_permalink( $post ) ) . '">' . $thumb . '<span>' . esc_html( get_the_title( $post ) ) . '<time datetime="' . esc_attr( get_the_date( DATE_W3C, $post ) ) . '">' . esc_html( get_the_date( '', $post ) ) . '</time></span></a></li>';
		}
		$out .= bst_sidebar_widget( 'bs-sbd--recent', __( 'Latest posts', 'bigspy-ai-theme-wp' ), '<ul class="bs-sbd__list">' . $items . '</ul>' );
	}

	$toc = $current && ! bst_mod( 'single_toc' ) ? bst_sidebar_toc_items() : array();
	if ( count( $toc ) < 2 ) {
		$cats = wp_list_categories(
			array(
				'echo'       => false,
				'title_li'   => '',
				'show_count' => true,
				'orderby'    => 'count',
				'order'      => 'DESC',
				'number'     => 8,
				'depth'      => 1,
			)
		);
		if ( $cats && false === strpos( $cats, 'cat-item-none' ) ) {
			$out .= bst_sidebar_widget( 'bs-sbd--cats', __( 'Categories', 'bigspy-ai-theme-wp' ), '<ul class="bs-sbd__cats">' . $cats . '</ul>' );
		}
	} else {
		$list = '';
		foreach ( $toc as $item ) {
			$list .= '<li class="bs-sbd__h' . (int) $item[0] . '"><a href="#' . esc_attr( $item[1] ) . '">' . esc_html( $item[2] ) . '</a></li>';
		}
		$out .= '<nav class="widget bs-sbd bs-sbd--toc" aria-label="' . esc_attr__( 'On this page', 'bigspy-ai-theme-wp' ) . '"><h3 class="widget-title">' . esc_html__( 'On this page', 'bigspy-ai-theme-wp' ) . '</h3><ol class="bs-sbd__toc">' . $list . '</ol></nav>';
		// Highlight the section being read.
		$out .= "<script>(function(){var l=document.querySelectorAll('.bs-sbd__toc a'),m=new Map();if(!l.length||!('IntersectionObserver' in window))return;var o=new IntersectionObserver(function(e){e.forEach(function(x){if(x.isIntersecting){l.forEach(function(a){a.removeAttribute('aria-current')});m.get(x.target).setAttribute('aria-current','true')}})},{rootMargin:'0px 0px -70% 0px'});l.forEach(function(a){var h=document.getElementById(a.getAttribute('href').slice(1));if(h){m.set(h,a);o.observe(h)}})})();</script>";
	}
	return $out;
}
