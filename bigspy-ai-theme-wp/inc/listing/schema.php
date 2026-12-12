<?php
/**
 * Listing page schema: ItemPage, BreadcrumbList, the listed brand as Organization, the tool as
 * SoftwareApplication (offers only from real price fields, never a self-made rating) and FAQPage.
 * Added to Rank Math's graph when it is active, printed on its own otherwise.
 *
 * @package BigspyTheme
 */

defined( 'ABSPATH' ) || exit;

/** Rank Math primary category, else the deepest product category. */
function bst_listing_primary_category( $post_id ) {
	$primary = absint( get_post_meta( $post_id, 'rank_math_primary_product_cat', true ) );
	$best    = null;
	$depth   = -1;
	foreach ( bst_listing_terms( $post_id, 'product_cat' ) as $term ) {
		if ( (int) $term->term_id === $primary ) {
			return $term;
		}
		$d = count( get_ancestors( $term->term_id, 'product_cat', 'taxonomy' ) );
		if ( $d > $depth ) {
			$best  = $term;
			$depth = $d;
		}
	}
	return $best;
}

function bst_listing_schema_nodes( $post_id ) {
	$link   = get_permalink( $post_id );
	$home   = home_url( '/' );
	$title  = wp_strip_all_tags( get_the_title( $post_id ) );
	$crumbs = array( array( get_bloginfo( 'name' ), $home ) );
	if ( function_exists( 'wc_get_page_permalink' ) ) {
		$crumbs[] = array( __( 'Listings', 'bigspy-ai-theme-wp' ), wc_get_page_permalink( 'shop' ) );
	}
	$category = bst_listing_primary_category( $post_id );
	if ( $category ) {
		$chain   = array_reverse( get_ancestors( $category->term_id, 'product_cat', 'taxonomy' ) );
		$chain[] = $category->term_id;
		foreach ( $chain as $term_id ) {
			$term = get_term( $term_id, 'product_cat' );
			$url  = $term && ! is_wp_error( $term ) ? get_term_link( $term ) : '';
			if ( $url && ! is_wp_error( $url ) ) {
				// Rank Math HTML-encodes "&" in JSON-LD strings, so spell it out.
				$crumbs[] = array( str_replace( ' & ', ' and ', html_entity_decode( html_entity_decode( $term->name, ENT_QUOTES, 'UTF-8' ), ENT_QUOTES, 'UTF-8' ) ), $url );
			}
		}
	}
	$crumbs[] = array( $title, $link );
	$items    = array();
	foreach ( $crumbs as $i => $crumb ) {
		$items[] = array( '@type' => 'ListItem', 'position' => $i + 1, 'name' => $crumb[0], 'item' => $crumb[1] );
	}
	$nodes = array( 'bigspy_listing_breadcrumb' => array( '@type' => 'BreadcrumbList', '@id' => $link . '#breadcrumb', 'itemListElement' => $items ) );

	// The listed brand's own site, never the affiliate link, without query strings.
	$brand_url = '';
	foreach ( array( 'homepage_url', 'source_url', '_bigspy_tool_url' ) as $key ) {
		$candidate = (string) bst_listing_field( $key, $post_id, '' );
		if ( '' !== $candidate && wp_http_validate_url( $candidate ) ) {
			$brand_url = strtok( $candidate, '?#' );
			break;
		}
	}
	if ( '' === $brand_url && class_exists( 'BSI_Domain' ) && is_callable( array( 'BSI_Domain', 'for_post' ) ) ) {
		$domain    = BSI_Domain::for_post( $post_id, false );
		$brand_url = '' !== $domain ? 'https://' . $domain . '/' : '';
	}
	$company = wp_strip_all_tags( (string) bst_listing_field( 'company_name', $post_id, '' ) );
	$brand   = array( '@type' => 'Organization', '@id' => $link . '#listed-organization', 'name' => '' !== $company ? $company : $title );
	if ( '' !== $brand_url ) {
		$brand['url'] = $brand_url;
	}
	$founded = absint( bst_listing_field( 'founded_year', $post_id, '' ) );
	if ( $founded > 1800 && $founded <= (int) gmdate( 'Y' ) ) {
		$brand['foundingDate'] = (string) $founded;
	}
	$hq = wp_strip_all_tags( (string) bst_listing_field( 'headquarters', $post_id, '' ) );
	if ( '' !== $hq ) {
		$brand['address'] = $hq;
	}
	$nodes['bigspy_listing_organization'] = $brand;

	$description = (string) get_post_meta( $post_id, 'rank_math_description', true );
	$description = '' !== $description ? $description : wp_strip_all_tags( get_post_field( 'post_excerpt', $post_id ) );

	// The listed tool itself (G-217). No aggregateRating or review: a directory must not rate itself into rich results.
	$app = array(
		'@type'               => 'SoftwareApplication',
		'@id'                 => $link . '#software',
		'name'                => $title,
		'operatingSystem'     => '' !== bst_listing_platforms_text( $post_id ) ? bst_listing_platforms_text( $post_id ) : 'Web',
		'applicationCategory' => $category ? html_entity_decode( $category->name, ENT_QUOTES, 'UTF-8' ) : 'BusinessApplication',
		'publisher'           => array( '@id' => $link . '#listed-organization' ),
	);
	if ( '' !== $brand_url ) {
		$app['url'] = $brand_url;
	}
	if ( '' !== $description ) {
		$app['description'] = $description;
	}
	$thumb = get_the_post_thumbnail_url( $post_id, 'full' );
	if ( $thumb ) {
		$app['image'] = $thumb;
	}
	$offer = bst_listing_schema_offer( $post_id );
	if ( $offer ) {
		$app['offers'] = $offer;
	}
	$nodes['bigspy_listing_software'] = apply_filters( 'bst_listing_software_schema', $app, $post_id );
	$page        = array(
		'@type'         => 'ItemPage',
		'@id'           => $link . '#webpage',
		'url'           => $link,
		'name'          => $title,
		'inLanguage'    => get_bloginfo( 'language' ),
		'isPartOf'      => array( '@type' => 'WebSite', '@id' => $home . '#website', 'url' => $home, 'name' => get_bloginfo( 'name' ) ),
		'breadcrumb'    => array( '@id' => $link . '#breadcrumb' ),
		'about'         => array( '@id' => $link . '#listed-organization' ),
		'mainEntity'    => array( '@id' => $link . '#software' ),
		'datePublished' => get_post_time( DATE_W3C, true, $post_id ),
		'dateModified'  => get_post_modified_time( DATE_W3C, true, $post_id ),
	);
	if ( '' !== $description ) {
		$page['description'] = $description;
	}
	$image = get_the_post_thumbnail_url( $post_id, 'full' );
	if ( $image ) {
		$page['primaryImageOfPage'] = array( '@type' => 'ImageObject', 'url' => $image );
	}
	$nodes['bigspy_listing_webpage'] = $page;
	return $nodes;
}

/**
 * Offer from the listing's own price fields, only when the owner entered real numbers:
 * a price (or range) with a currency (or a currency sign in the starting price), or a free plan. Otherwise nothing.
 */
function bst_listing_schema_offer( $post_id ) {
	$num = function ( $v ) {
		// First number only: "$29 / 10 users" is 29. "1,299" and "1.299,50" drop the thousands mark.
		$v = preg_replace( '/(\d)[.,](\d{3})(?!\d)/', '$1$2', (string) $v );
		return preg_match( '/\d+(?:[.,]\d{1,2})?/', $v, $m ) ? (float) str_replace( ',', '.', $m[0] ) : null;
	};
	$currency = strtoupper( preg_replace( '/[^A-Za-z]/', '', (string) bst_listing_field( 'price_currency', $post_id, '' ) ) );
	$min      = $num( bst_listing_field( 'price_min', $post_id, '' ) );
	$max      = $num( bst_listing_field( 'price_max', $post_id, '' ) );
	$start    = $num( bst_listing_field( 'starting_price', $post_id, '' ) );
	$model    = strtolower( (string) bst_listing_field( 'pricing_model', $post_id, '' ) );
	if ( 3 !== strlen( $currency ) ) {
		// No currency field: read a leading symbol or code from the starting price, e.g. "$29 / month".
		$raw     = (string) bst_listing_field( 'starting_price', $post_id, '' );
		$symbols = array( '$' => 'USD', '€' => 'EUR', '£' => 'GBP', '¥' => 'JPY', '₫' => 'VND', '₹' => 'INR' );
		foreach ( $symbols as $symbol => $code ) {
			if ( false !== strpos( $raw, $symbol ) ) {
				$currency = $code;
				break;
			}
		}
		if ( 3 !== strlen( $currency ) && preg_match( '/\b(USD|EUR|GBP|VND|AUD|CAD|INR|JPY)\b/i', $raw, $code ) ) {
			$currency = strtoupper( $code[1] );
		}
	}
	$free = in_array( trim( $model ), array( 'free', 'free plan', '100% free', 'freemium' ), true ) || (bool) bst_listing_field( 'free_plan', $post_id, '' );
	if ( null === $min && $free ) {
		// A free plan is the lowest price, whatever the paid plans cost.
		return array( '@type' => 'Offer', 'price' => '0', 'priceCurrency' => 3 === strlen( $currency ) ? $currency : 'USD' );
	}
	if ( 3 !== strlen( $currency ) ) {
		return array();
	}
	if ( null !== $min && null !== $max && $max > $min ) {
		return array( '@type' => 'AggregateOffer', 'lowPrice' => (string) $min, 'highPrice' => (string) $max, 'priceCurrency' => $currency );
	}
	$price = null !== $min ? $min : $start;
	return null === $price ? array() : array( '@type' => 'Offer', 'price' => (string) $price, 'priceCurrency' => $currency );
}

/** FAQPage for the FAQ shown on the page. */
function bst_listing_faq_schema( $post_id ) {
	$entities = array();
	foreach ( bst_listing_faq( $post_id ) as $item ) {
		$answer = trim( preg_replace( '/\s+/', ' ', wp_strip_all_tags( strip_shortcodes( $item['answer'] ) ) ) );
		if ( '' !== $answer ) {
			$entities[] = array( '@type' => 'Question', 'name' => $item['question'], 'acceptedAnswer' => array( '@type' => 'Answer', 'text' => $answer ) );
		}
	}
	return $entities ? array( '@type' => 'FAQPage', '@id' => get_permalink( $post_id ) . '#faq', 'mainEntity' => $entities ) : array();
}

add_filter(
	'rank_math/json_ld',
	function ( $data ) {
		if ( ! is_array( $data ) || ! function_exists( 'is_product' ) || ! is_product() ) {
			return $data;
		}
		$post_id = get_queried_object_id();
		$present = array();
		foreach ( $data as $node ) {
			$present = array_merge( $present, is_array( $node ) && isset( $node['@type'] ) ? (array) $node['@type'] : array() );
		}
		$faq = in_array( 'FAQPage', $present, true ) ? array() : bst_listing_faq_schema( $post_id );
		if ( $faq ) {
			$data['bigspy_listing_faq'] = $faq;
		}
		// Keep richer page or breadcrumb schema Rank Math already made.
		$nodes = bst_listing_schema_nodes( $post_id );
		if ( ! array_intersect( array( 'WebPage', 'ItemPage', 'BreadcrumbList' ), $present ) ) {
			$data = array_merge( $data, $nodes );
		} elseif ( ! array_intersect( array( 'SoftwareApplication', 'WebApplication' ), $present ) ) {
			// Rank Math kept its own page: still add the tool and its publisher.
			$data['bigspy_listing_software']     = $nodes['bigspy_listing_software'];
			$data['bigspy_listing_organization'] = $nodes['bigspy_listing_organization'];
		}
		// A listing is not for sale here: an SEO plugin's Product without offers is an invalid
		// Product rich result in Search Console, and the SoftwareApplication above describes the tool.
		if ( apply_filters( 'bst_listing_drop_offerless_product', true, $post_id ) ) {
			foreach ( $data as $key => $node ) {
				if ( is_array( $node ) && in_array( 'Product', (array) ( $node['@type'] ?? array() ), true ) && empty( $node['offers'] ) ) {
					unset( $data[ $key ] );
				}
			}
		}
		return $data;
	},
	99
);

add_action(
	'wp_head',
	function () {
		if ( defined( 'RANK_MATH_VERSION' ) || ! function_exists( 'is_product' ) || ! is_product() ) {
			return;
		}
		$post_id = get_queried_object_id();
		$graph   = array_values( bst_listing_schema_nodes( $post_id ) );
		$faq     = bst_listing_faq_schema( $post_id );
		if ( $faq ) {
			$graph[] = $faq;
		}
		echo '<script type="application/ld+json">' . wp_json_encode( array( '@context' => 'https://schema.org', '@graph' => $graph ), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG ) . '</script>' . "\n";
	},
	99
);
