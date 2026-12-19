<?php
/**
 * Listing data read from product meta. ACF is optional: every value falls back to post meta.
 *
 * @package BigspyTheme
 */

defined( 'ABSPATH' ) || exit;

/** The 21 listing fields of the old theme (ACF group_bigspy_listing) plus 4 entity facts: meta key => type. */
function bst_listing_fields() {
	return array(
		'tool_tagline'    => 'text',
		'pricing_model'   => 'text',
		'rating'          => 'number',
		'starting_price'  => 'text',
		'free_trial'      => 'bool',
		'api_available'   => 'bool',
		'api_url'         => 'url',
		'company_name'    => 'text',
		'founded_year'    => 'number',
		'key_features'    => 'textarea',
		'pros'            => 'textarea',
		'cons'            => 'textarea',
		'integrations'    => 'textarea',
		'faq'             => 'textarea',
		'source_url'      => 'url',
		'ai_generated'    => 'bool',
		'ai_model'        => 'text',
		'ai_generated_at' => 'text',
		'official_url'    => 'url',
		'homepage_url'    => 'url',
		'affiliate_url'   => 'url',
		'headquarters'    => 'text',
		'platforms'       => 'text',
		'free_plan'       => 'bool',
		'price_checked'   => 'text',
	);
}

function bst_listing_id( $post_id ) {
	return $post_id ? (int) $post_id : (int) get_the_ID();
}

function bst_listing_field( $key, $post_id = 0, $default = '' ) {
	$post_id = bst_listing_id( $post_id );
	if ( function_exists( 'get_field' ) ) {
		$value = get_field( $key, $post_id );
		if ( null !== $value && '' !== $value && array() !== $value && false !== $value ) {
			return $value;
		}
	}
	$value = get_post_meta( $post_id, $key, true );
	return ( '' !== $value && array() !== $value ) ? $value : $default;
}

/** A company paid for the listing: it always shows a "Sponsored" label and disclosure. */
function bst_listing_is_paid( $post_id = 0 ) {
	return '1' === (string) get_post_meta( bst_listing_id( $post_id ), '_bigspy_paid_listing', true );
}

/** Where the listing's button goes: affiliate, official site, external product URL, then the listing page. */
function bst_listing_url( $post_id = 0 ) {
	$post_id = bst_listing_id( $post_id );
	$url     = '';
	if ( function_exists( 'wc_get_product' ) ) {
		$product = wc_get_product( $post_id );
		if ( $product && $product->is_type( 'external' ) ) {
			$url = $product->get_product_url();
		}
	}
	if ( ! $url ) {
		$url = bst_listing_field( 'official_url', $post_id, '' );
	}
	$url = apply_filters( 'bigspy_listing_url', $url ? $url : get_permalink( $post_id ), $post_id );
	return (string) apply_filters( 'bst_listing_url', $url, $post_id );
}

/** The listing's outbound links earn a commission. */
function bst_listing_has_affiliate( $post_id = 0 ) {
	$post_id = bst_listing_id( $post_id );
	if ( '' !== (string) bst_listing_field( 'affiliate_url', $post_id, '' ) || '' !== (string) get_post_meta( $post_id, '_bigspy_affiliate_url', true ) ) {
		return true;
	}
	// Older listings only store the tracked link as the external product URL.
	$url = bst_listing_url( $post_id );
	return '' !== (string) wp_parse_url( $url, PHP_URL_QUERY ) && false === strpos( $url, (string) wp_parse_url( home_url(), PHP_URL_HOST ) );
}

/** Label/value rows from _bigspy_dynamic_attributes (JSON, "Label|Value" lines or an array). */
function bst_listing_attributes( $post_id = 0 ) {
	$post_id = bst_listing_id( $post_id );
	$raw     = '';
	foreach ( array( '_bigspy_dynamic_attributes', 'bigspy_dynamic_attributes', 'dynamic_attributes', 'listing_attributes' ) as $key ) {
		$raw = get_post_meta( $post_id, $key, true );
		if ( '' !== $raw && array() !== $raw && null !== $raw ) {
			break;
		}
		if ( function_exists( 'get_field' ) ) {
			$acf = get_field( $key, $post_id );
			if ( null !== $acf && '' !== $acf && array() !== $acf && false !== $acf ) {
				$raw = $acf;
				break;
			}
		}
	}
	if ( is_string( $raw ) ) {
		$decoded = json_decode( trim( $raw ), true );
		if ( JSON_ERROR_NONE === json_last_error() ) {
			$raw = $decoded;
		} else {
			$rows = array();
			foreach ( preg_split( '/\r\n|\r|\n/', $raw ) as $row ) {
				$parts = explode( '|', $row, 2 );
				if ( 2 === count( $parts ) ) {
					$rows[] = array( 'label' => trim( $parts[0] ), 'value' => trim( $parts[1] ) );
				}
			}
			$raw = $rows;
		}
	}
	$attrs = array();
	foreach ( is_array( $raw ) ? $raw : array() as $item ) {
		if ( ! is_array( $item ) ) {
			continue;
		}
		$label = $item['label'] ?? ( $item['name'] ?? '' );
		$value = $item['value'] ?? ( $item['content'] ?? '' );
		if ( is_array( $value ) ) {
			$value = implode( ', ', array_filter( array_map( 'wp_strip_all_tags', $value ) ) );
		}
		$label = trim( wp_strip_all_tags( (string) $label ) );
		$value = trim( wp_strip_all_tags( (string) $value ) );
		if ( '' === $label || '' === $value ) {
			continue;
		}
		$attrs[] = array(
			'label' => $label,
			'value' => $value,
			'icon'  => isset( $item['icon'] ) ? sanitize_key( (string) $item['icon'] ) : '',
			'type'  => isset( $item['type'] ) ? sanitize_key( (string) $item['type'] ) : 'text',
			'order' => isset( $item['order'] ) ? (int) $item['order'] : count( $attrs ),
		);
	}
	usort(
		$attrs,
		function ( $a, $b ) {
			return $a['order'] <=> $b['order'];
		}
	);
	return apply_filters( 'bigspy_dynamic_listing_attributes', $attrs, $post_id );
}

/** "From USD 10 / month", "Contact for pricing"… built from the pricing_* meta. */
function bst_listing_price_label( $post_id = 0 ) {
	$post_id = bst_listing_id( $post_id );
	$get     = function ( $key ) use ( $post_id ) {
		return (string) bst_listing_field( $key, $post_id, '' );
	};
	if ( '' !== $get( 'price_custom_text' ) ) {
		return $get( 'price_custom_text' );
	}
	$types  = array(
		'starting_at'      => bst_listing_text( 'price_from' ),
		'from'             => bst_listing_text( 'price_from' ),
		'price'            => '',
		'price_range'      => '',
		'custom'           => '',
		'contact'          => bst_listing_text( 'price_contact' ),
		'quote'            => bst_listing_text( 'price_quote' ),
		'variable'         => bst_listing_text( 'price_varies' ),
		'price_on_website' => bst_listing_text( 'price_on_website' ),
	);
	$type   = sanitize_key( $get( 'pricing_type' ) );
	$prefix = isset( $types[ $type ] ) ? $types[ $type ] : $get( 'pricing_model' );
	$value  = '' !== $get( 'price_min' ) && '' !== $get( 'price_max' ) ? $get( 'price_min' ) . '–' . $get( 'price_max' ) : $get( 'starting_price' );
	if ( '' !== $value && '' !== $get( 'price_currency' ) ) {
		$value = strtoupper( $get( 'price_currency' ) ) . ' ' . $value;
	}
	if ( '' !== $value && '' !== $get( 'price_unit' ) ) {
		$value .= ' / ' . $get( 'price_unit' );
	}
	return trim( $prefix . ( $prefix && '' !== $value ? ' ' : '' ) . $value );
}

/** Editorial rating (0–5), or the WooCommerce review average. */
function bst_listing_rating( $post_id = 0 ) {
	$post_id = bst_listing_id( $post_id );
	$rating  = bst_listing_field( 'rating', $post_id, '' );
	if ( '' === $rating && function_exists( 'wc_get_product' ) ) {
		$product = wc_get_product( $post_id );
		$rating  = $product ? $product->get_average_rating() : '';
	}
	return '' !== $rating ? max( 0, min( 5, (float) $rating ) ) : 0;
}

function bst_listing_terms( $post_id, $taxonomy ) {
	$terms = get_the_terms( $post_id, $taxonomy );
	return is_array( $terms ) ? $terms : array();
}

/** Platforms field as one line ("Web, iOS, Android"), or ''. */
function bst_listing_platforms_text( $post_id = 0 ) {
	$raw = wp_strip_all_tags( (string) bst_listing_field( 'platforms', $post_id, '' ) );
	return implode( ', ', array_filter( array_map( 'trim', preg_split( '/[,\n|]+/', $raw ) ) ) );
}

/** "Month YYYY" of the price check, from a date or "YYYY-MM" in the price_checked field, or ''. */
function bst_listing_price_checked( $post_id = 0 ) {
	$raw  = trim( (string) bst_listing_field( 'price_checked', $post_id, '' ) );
	if ( ! preg_match( '/^(\d{4})-(\d{2})(?:-(\d{2}))?$/', $raw, $parts ) || ! checkdate( (int) $parts[2], (int) ( $parts[3] ?? 1 ), (int) $parts[1] ) ) {
		return '';
	}
	return wp_date( 'F Y', gmmktime( 0, 0, 0, (int) $parts[2], 1, (int) $parts[1] ), new DateTimeZone( 'UTC' ) );
}

/**
 * Facts table rows: dynamic attributes first, else the fixed fields of older listings. The entity
 * facts answer engines quote (pricing with its check date, free plan, company, founded, HQ,
 * platforms) are added after the attributes when filled and not already there under that label.
 */
function bst_listing_facts( $post_id = 0 ) {
	$post_id  = bst_listing_id( $post_id );
	$category = bst_listing_terms( $post_id, 'product_cat' );
	$rating   = bst_listing_rating( $post_id );
	$facts    = bst_listing_attributes( $post_id );
	$custom   = (bool) $facts;
	$have     = array();
	$lower    = function_exists( 'mb_strtolower' ) ? 'mb_strtolower' : 'strtolower';
	foreach ( $facts as $fact ) {
		$have[ $lower( trim( (string) $fact['label'] ) ) ] = true;
	}
	$add = function ( $label, $value ) use ( &$facts, &$have, $lower ) {
		$key = $lower( trim( (string) $label ) );
		if ( '' !== (string) $value && ! isset( $have[ $key ] ) ) {
			$facts[]      = array( 'label' => $label, 'value' => (string) $value );
			$have[ $key ] = true;
		}
	};
	$yes_no = function ( $key ) use ( $post_id ) {
		$value = bst_listing_field( $key, $post_id, '' );
		return '' === $value ? '' : ( $value ? bst_listing_text( 'yes' ) : bst_listing_text( 'no' ) );
	};
	$price   = (string) bst_listing_price_label( $post_id );
	$checked = bst_listing_price_checked( $post_id );
	if ( '' !== $price && '' !== $checked ) {
		/* translators: 1: price such as "From $10 / month", 2: month and year */
		$price = sprintf( __( '%1$s (as of %2$s)', 'bigspy-ai-theme-wp' ), $price, $checked );
	}
	$add( bst_listing_text( 'fact_pricing' ), $price );
	$add( bst_listing_text( 'fact_free_plan' ), $yes_no( 'free_plan' ) );
	if ( ! $custom ) {
		$add( bst_listing_text( 'fact_free_trial' ), $yes_no( 'free_trial' ) );
	}
	$add( bst_listing_text( 'fact_company' ), wp_strip_all_tags( (string) bst_listing_field( 'company_name', $post_id, '' ) ) );
	$add( bst_listing_text( 'fact_founded' ), bst_listing_field( 'founded_year', $post_id, '' ) );
	$add( bst_listing_text( 'fact_headquarters' ), wp_strip_all_tags( (string) bst_listing_field( 'headquarters', $post_id, '' ) ) );
	$add( bst_listing_text( 'fact_platforms' ), bst_listing_platforms_text( $post_id ) );
	if ( ! $custom ) {
		$add( bst_listing_text( 'fact_api' ), $yes_no( 'api_available' ) );
	}
	if ( $category ) {
		$facts[] = array( 'label' => bst_listing_text( 'fact_category' ), 'value' => $category[0]->name );
	}
	if ( $rating ) {
		$facts[] = array( 'label' => bst_listing_text( 'fact_rating' ), 'value' => number_format_i18n( $rating, 1 ) . ' / 5' );
	}
	return $facts;
}

/** The listing has its own saved FAQ (not only an FAQ section inside the description). */
function bst_listing_has_faq_field( $post_id = 0 ) {
	$faq = bst_listing_field( 'faq', $post_id, array() );
	return is_string( $faq ) ? '' !== trim( $faq ) : ! empty( $faq );
}

/** Start and end offsets of the first H2 section whose heading says FAQ or "Frequently asked". */
function bst_listing_faq_section_range( $content ) {
	if ( ! is_string( $content ) || ! preg_match_all( '/<h2\b[^>]*>.*?<\/h2>/is', $content, $h, PREG_OFFSET_CAPTURE ) ) {
		return null;
	}
	$count = count( $h[0] );
	for ( $i = 0; $i < $count; $i++ ) {
		$text = strtolower( trim( wp_strip_all_tags( $h[0][ $i ][0] ) ) );
		if ( false === strpos( $text, 'faq' ) && false === strpos( $text, 'frequently asked' ) ) {
			continue;
		}
		return array( $h[0][ $i ][1], strlen( $h[0][ $i ][0] ), $i + 1 < $count ? $h[0][ $i + 1 ][1] : strlen( $content ) );
	}
	return null;
}

/** FAQ rows written by the generator into the description: <details> items, or H3–H6 questions. */
function bst_listing_faq_from_content( $content ) {
	$range = bst_listing_faq_section_range( $content );
	if ( ! $range ) {
		return array();
	}
	$section = substr( $content, $range[0] + $range[1], $range[2] - $range[0] - $range[1] );
	$clean   = function ( $html ) {
		return trim( preg_replace( '/\s+/', ' ', wp_strip_all_tags( $html ) ) );
	};
	$items = array();
	if ( preg_match_all( '/<details\b[^>]*>\s*<summary\b[^>]*>(.*?)<\/summary>(.*?)<\/details>/is', $section, $d, PREG_SET_ORDER ) ) {
		foreach ( $d as $row ) {
			if ( '' !== $clean( $row[1] ) && '' !== $clean( $row[2] ) ) {
				$items[] = array( 'question' => $clean( $row[1] ), 'answer' => $clean( $row[2] ) );
			}
		}
	}
	if ( ! $items && preg_match_all( '/<h([3-6])\b[^>]*>(.*?)<\/h\1>/is', $section, $q, PREG_OFFSET_CAPTURE ) ) {
		$count = count( $q[0] );
		for ( $i = 0; $i < $count; $i++ ) {
			$start  = $q[0][ $i ][1] + strlen( $q[0][ $i ][0] );
			$end    = $i + 1 < $count ? $q[0][ $i + 1 ][1] : strlen( $section );
			$answer = $clean( substr( $section, $start, $end - $start ) );
			if ( '' !== $clean( $q[2][ $i ][0] ) && '' !== $answer ) {
				$items[] = array( 'question' => $clean( $q[2][ $i ][0] ), 'answer' => $answer );
			}
		}
	}
	return $items;
}

/** The description without its FAQ section, used once the FAQ has its own saved field. */
function bst_listing_remove_faq_section( $content ) {
	$range = bst_listing_faq_section_range( $content );
	return $range ? substr( $content, 0, $range[0] ) . substr( $content, $range[2] ) : $content;
}

/** FAQ rows from the faq field ("Question | Answer" per line, or ACF rows); falls back to the FAQ section in the description. */
function bst_listing_faq( $post_id = 0 ) {
	$faq = bst_listing_field( 'faq', $post_id, array() );
	if ( ! bst_listing_has_faq_field( $post_id ) ) {
		$post = get_post( bst_listing_id( $post_id ) );
		return $post ? bst_listing_faq_from_content( $post->post_content ) : array();
	}
	$faq   = is_string( $faq ) ? preg_split( '/\r\n|\r|\n/', $faq ) : (array) $faq;
	$items = array();
	foreach ( $faq as $row ) {
		if ( is_array( $row ) ) {
			$question = $row['question'] ?? ( $row['q'] ?? '' );
			$answer   = $row['answer'] ?? ( $row['a'] ?? '' );
		} else {
			$parts    = explode( '|', (string) $row, 2 );
			$question = $parts[0];
			$answer   = $parts[1] ?? '';
		}
		$question = trim( wp_strip_all_tags( (string) $question ) );
		$answer   = trim( (string) $answer );
		if ( '' !== $question && '' !== trim( wp_strip_all_tags( $answer ) ) ) {
			$items[] = array( 'question' => $question, 'answer' => $answer );
		}
	}
	return $items;
}

/** Disclosure line for paid and affiliate listings, shown next to the call to action. */
function bst_listing_disclosure( $post_id = 0 ) {
	$post_id = bst_listing_id( $post_id );
	$lines   = array();
	// Customizer > Listing design: '' (default) and 'sponsored' show only the Sponsored line, 'all' adds the
	// affiliate commission line, 'none' shows neither (for sites that publish one disclosure page instead).
	$show = function_exists( 'bst_mod' ) ? (string) bst_mod( 'ld_disclosure' ) : '';
	if ( 'none' === $show ) {
		return '';
	}
	if ( bst_listing_is_paid( $post_id ) ) {
		$sponsor = trim( (string) get_post_meta( $post_id, '_bigspy_sponsor_name', true ) );
		$sponsor = '' !== $sponsor ? $sponsor : trim( wp_strip_all_tags( (string) bst_listing_field( 'company_name', $post_id, '' ) ) );
		$sponsor = '' !== $sponsor ? $sponsor : wp_strip_all_tags( get_the_title( $post_id ) );
		/* translators: 1: sponsor name, 2: site name */
		$lines[] = '<strong>' . esc_html( bst_listing_text( 'sponsored_listing' ) ) . '</strong> ' . esc_html( bst_listing_text( 'sponsored_paid', $sponsor, get_bloginfo( 'name' ) ) );
	}
	if ( 'all' === $show && bst_listing_has_affiliate( $post_id ) ) {
		$text = esc_html( bst_listing_text( 'affiliate_line' ) );
		$page = get_page_by_path( 'affiliate-disclosure' );
		if ( $page && 'publish' === $page->post_status ) {
			$text .= ' <a href="' . esc_url( get_permalink( $page ) ) . '">' . esc_html( bst_listing_text( 'learn_more' ) ) . '</a>';
		}
		$lines[] = $text;
	}
	return $lines ? '<p class="bst-listing-disclosure">' . implode( ' ', $lines ) . '</p>' : '';
}

function bst_listing_rating_html( $post_id = 0 ) {
	$rating = bst_listing_rating( $post_id );
	if ( ! $rating ) {
		return '';
	}
	/* translators: %s: rating number */
	return '<span class="bst-listing-rating" aria-label="' . esc_attr( bst_listing_text( 'rating_label', number_format_i18n( $rating, 1 ) ) ) . '"><span aria-hidden="true">★</span> ' . esc_html( number_format_i18n( $rating, 1 ) ) . '</span>';
}

/** Listing summary: tagline, rating, price, facts, button and disclosure. Used by the block and product pages. */
function bst_listing_info_html( $post_id = 0, $args = array() ) {
	$post_id = bst_listing_id( $post_id );
	if ( ! $post_id || 'product' !== get_post_type( $post_id ) ) {
		return '';
	}
	$args    = wp_parse_args( $args, array( 'tagline' => true, 'facts' => true, 'button' => true, 'limit' => 8 ) );
	$tagline = (string) bst_listing_field( 'tool_tagline', $post_id, '' );
	$price   = bst_listing_price_label( $post_id );
	$facts   = $args['facts'] ? array_slice( bst_listing_facts( $post_id ), 0, max( 1, (int) $args['limit'] ) ) : array();
	$out     = '<div class="bst-listing-info">';
	if ( bst_listing_is_paid( $post_id ) ) {
		$out .= '<span class="bst-listing-badge">' . esc_html( bst_listing_text( 'sponsored' ) ) . '</span>';
	}
	if ( $args['tagline'] && '' !== $tagline ) {
		$out .= '<p class="bst-listing-tagline">' . esc_html( $tagline ) . '</p>';
	}
	$meta = bst_listing_rating_html( $post_id ) . ( '' !== $price ? '<span class="bst-listing-price">' . esc_html( $price ) . '</span>' : '' );
	$out .= '' !== $meta ? '<div class="bst-listing-meta">' . $meta . '</div>' : '';
	if ( $facts ) {
		$out .= '<dl class="bst-listing-facts">';
		foreach ( $facts as $fact ) {
			$out .= '<div><dt>' . esc_html( $fact['label'] ) . '</dt><dd>' . esc_html( $fact['value'] ) . '</dd></div>';
		}
		$out .= '</dl>';
	}
	$url = bst_listing_url( $post_id );
	if ( $args['button'] && $url && get_permalink( $post_id ) !== $url ) {
		$rel  = bst_listing_has_affiliate( $post_id ) || bst_listing_is_paid( $post_id ) ? 'sponsored noopener' : 'noopener';
		$out .= '<p><a class="bst-listing-cta" href="' . esc_url( $url ) . '" target="_blank" rel="' . esc_attr( $rel ) . '">' . esc_html__( 'Visit website', 'bigspy-ai-theme-wp' ) . '</a></p>';
	}
	return $out . bst_listing_disclosure( $post_id ) . '</div>';
}
