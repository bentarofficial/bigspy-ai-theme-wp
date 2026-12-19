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
	$founded = (string) bst_listing_field( 'founded_year', $post_id, '' );
	if ( preg_match( '/^[0-9]{4}$/', $founded ) && (int) $founded > 1800 && (int) $founded <= (int) gmdate( 'Y' ) ) {
		$brand['foundingDate'] = $founded;
	}
	$hq = wp_strip_all_tags( (string) bst_listing_field( 'headquarters', $post_id, '' ) );
	if ( '' !== $hq ) {
		$brand['address'] = $hq;
	}
	$nodes['bigspy_listing_organization'] = $brand;
	$platforms = bst_listing_platforms_text( $post_id );

	$description = (string) get_post_meta( $post_id, 'rank_math_description', true );
	$description = '' !== $description ? $description : wp_strip_all_tags( get_post_field( 'post_excerpt', $post_id ) );

	// The listed tool itself (G-217). No aggregateRating or review: a directory must not rate itself into rich results.
	$app = array(
		'@type'               => 'SoftwareApplication',
		'@id'                 => $link . '#software',
		'name'                => $title,
		'operatingSystem'     => '' !== $platforms ? $platforms : 'Web',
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
 * a price (or range) with a currency, or a plan marked free. Otherwise nothing.
 */
function bst_listing_schema_offer( $post_id ) {
	// Read one amount only. A billing unit like "/ 10 users" is not part of the price.
	$num = function ( $value ) {
		if ( ! preg_match( '/^\s*(?:from\s+)?(?:[A-Z]{3}\s*)?[$€£¥₫₹]?\s*(\d+(?:[.,]\d+)*)(?![\d.,%]|\s+\d)/iu', (string) $value, $match ) ) {
			return null;
		}
		$amount = $match[1];
		if ( preg_match( '/^\d{1,3}(,\d{3})+(\.\d+)?$/', $amount ) ) {
			$amount = str_replace( ',', '', $amount );
		} elseif ( preg_match( '/^\d{1,3}(\.\d{3})+(,\d+)?$/', $amount ) ) {
			$amount = str_replace( '.', '', $amount );
		}
		$amount = str_replace( ',', '.', $amount );
		return is_numeric( $amount ) ? (float) $amount : null;
	};
	$currency = strtoupper( trim( (string) bst_listing_field( 'price_currency', $post_id, '' ) ) );
	$min      = $num( bst_listing_field( 'price_min', $post_id, '' ) );
	$max      = $num( bst_listing_field( 'price_max', $post_id, '' ) );
	$raw      = trim( (string) bst_listing_field( 'starting_price', $post_id, '' ) );
	$start    = $num( $raw );
	if ( ! preg_match( '/^[A-Z]{3}$/', $currency ) ) {
		$currency = '';
		// Prefer a code over an ambiguous symbol, e.g. CAD $29.
		if ( null !== $start && preg_match( '/(?:^(?:from\s+)?|^\D*\d[\d.,]*\s*)(USD|EUR|GBP|VND|AUD|CAD|INR|JPY)(?![a-z])/iu', $raw, $code ) ) {
			$currency = strtoupper( $code[1] );
		} elseif ( null !== $start && preg_match( '/^(?:from\s+)?([$€£¥₫₹])|^\d[\d.,]*\s*([$€£¥₫₹])/iu', $raw, $symbol ) ) {
			$symbols  = array( '$' => 'USD', '€' => 'EUR', '£' => 'GBP', '¥' => 'JPY', '₫' => 'VND', '₹' => 'INR' );
			$currency = $symbols[ $symbol[1] ?: $symbol[2] ];
		}
	}
	$model    = strtolower( (string) bst_listing_field( 'pricing_model', $post_id, '' ) );
	$free = '1' === (string) bst_listing_field( 'free_plan', $post_id, '' ) || in_array( trim( $model ), array( 'free', 'free plan', '100% free', 'freemium' ), true );
	if ( null === $min && $free ) {
		return array( '@type' => 'Offer', 'price' => '0', 'priceCurrency' => '' !== $currency && 3 === strlen( $currency ) ? $currency : 'USD' );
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
		$drop_product = apply_filters( 'bst_listing_drop_offerless_product', true, $post_id );
		foreach ( $data as $key => $node ) {
			$types = is_array( $node ) ? (array) ( $node['@type'] ?? array() ) : array();
			// Preserve reviews, offers and any other types attached to the same entity.
			if ( $drop_product && in_array( 'Product', $types, true ) && empty( $node['offers'] ) && empty( $node['review'] ) && empty( $node['aggregateRating'] ) ) {
				$types = array_values( array_diff( $types, array( 'Product' ) ) );
				if ( ! $types ) {
					unset( $data[ $key ] );
					continue;
				}
				$data[ $key ]['@type'] = $types;
			}
			$present = array_merge( $present, $types );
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
