<?php
/**
 * Built-in SEO, AEO and GEO basics for sites without an SEO plugin: meta description,
 * Open Graph / Twitter cards, a JSON-LD graph (WebSite, Organization, WebPage, BreadcrumbList,
 * BlogPosting with author and dates) and noindex on search results.
 * When Yoast, Rank Math, AIOSEO, SEOPress, The SEO Framework or Slim SEO is active, all of this
 * steps aside so nothing is printed twice. Turn off with add_filter( 'bst_seo_fallback', '__return_false' ).
 *
 * @package BigspyTheme
 */

defined( 'ABSPATH' ) || exit;

/** True when an SEO plugin handles meta tags and schema. */
function bst_seo_plugin_active() {
	$active = defined( 'WPSEO_VERSION' ) || defined( 'RANK_MATH_VERSION' ) || defined( 'AIOSEO_VERSION' ) || defined( 'SEOPRESS_VERSION' )
		|| defined( 'THE_SEO_FRAMEWORK_VERSION' ) || defined( 'SLIM_SEO_VER' ) || defined( 'SQ_VERSION' )
		|| class_exists( 'WPSEO_Options' ) || function_exists( 'aioseo' ) || function_exists( 'the_seo_framework' );
	return (bool) apply_filters( 'bst_seo_plugin_active', $active );
}

function bst_seo_fallback_on() {
	return (bool) apply_filters( 'bst_seo_fallback', ! bst_seo_plugin_active() );
}

/** Schema-only plugins leave the theme's social cards and description in place. */
function bst_seo_schema_enabled() {
	$external = defined( 'BSF_AIOSRS_PRO_VER' ) || defined( 'SASWP_VERSION' );
	return bst_seo_fallback_on() && (bool) apply_filters( 'bst_schema_fallback_enabled', ! $external );
}

/** Plain text, one line, at most $len characters, cut on a word. */
function bst_seo_clip( $text, $len = 160 ) {
	$text = trim( preg_replace( '/\s+/u', ' ', wp_strip_all_tags( strip_shortcodes( (string) $text ) ) ) );
	if ( mb_strlen( $text ) <= $len ) {
		return $text;
	}
	$cut = mb_substr( $text, 0, $len - 1 );
	$sp  = mb_strrpos( $cut, ' ' );
	return rtrim( $sp > $len * 0.6 ? mb_substr( $cut, 0, $sp ) : $cut, ' ,.;:-' ) . '…';
}

/** Description of the current view. */
function bst_seo_description() {
	$d = '';
	if ( is_singular() ) {
		$p = get_queried_object();
		$d = has_excerpt( $p ) ? $p->post_excerpt : excerpt_remove_blocks( $p->post_content );
	} elseif ( is_category() || is_tag() || is_tax() ) {
		$d = term_description();
	} elseif ( is_author() ) {
		$d = get_the_author_meta( 'description', (int) get_queried_object_id() );
	} elseif ( is_post_type_archive() ) {
		$o = get_queried_object();
		$d = $o && ! empty( $o->description ) ? $o->description : '';
	}
	if ( '' === trim( wp_strip_all_tags( (string) $d ) ) && ( is_front_page() || is_home() ) ) {
		$d = get_bloginfo( 'description' );
	}
	return bst_seo_clip( $d );
}

/** Main image URL of the current view: featured image, else the site logo. */
function bst_seo_image() {
	if ( is_singular() && has_post_thumbnail() ) {
		$src = wp_get_attachment_image_src( get_post_thumbnail_id(), 'large' );
		if ( $src ) {
			return array( 'url' => $src[0], 'width' => (int) $src[1], 'height' => (int) $src[2] );
		}
	}
	$logo = (int) get_theme_mod( 'custom_logo' );
	$src  = $logo ? wp_get_attachment_image_src( $logo, 'full' ) : false;
	return $src ? array( 'url' => $src[0], 'width' => (int) $src[1], 'height' => (int) $src[2] ) : array();
}

function bst_seo_url() {
	if ( is_singular() ) {
		return (string) wp_get_canonical_url();
	}
	if ( is_front_page() ) {
		return home_url( '/' );
	}
	$o = get_queried_object();
	if ( $o instanceof WP_Term ) {
		$u = get_term_link( $o );
		return is_wp_error( $u ) ? '' : $u;
	}
	if ( is_author() ) {
		return get_author_posts_url( (int) get_queried_object_id() );
	}
	if ( is_home() ) {
		return (string) get_permalink( (int) get_option( 'page_for_posts' ) );
	}
	return '';
}

/** Social profile URLs from Customizer > Social, for Organization.sameAs. */
function bst_seo_same_as() {
	$out = array();
	foreach ( array( 'facebook', 'instagram', 'youtube', 'tiktok', 'x', 'linkedin', 'pinterest' ) as $k ) {
		$u = esc_url_raw( (string) bst_mod( 'social_' . $k ) );
		if ( $u && preg_match( '#^https?://#', $u ) ) {
			$out[] = $u;
		}
	}
	return $out;
}

add_filter(
	'wp_robots',
	function ( $robots ) {
		if ( bst_seo_fallback_on() && is_search() ) {
			$robots['noindex'] = true;
			$robots['follow']  = true;
		}
		return $robots;
	}
);

/* Meta description, Open Graph and Twitter card. */
add_action(
	'wp_head',
	function () {
		if ( ! bst_seo_fallback_on() || is_404() || is_search() ) {
			return;
		}
		$desc  = bst_seo_description();
		$url   = bst_seo_url();
		$img   = bst_seo_image();
		$title = wp_get_document_title();
		$tags  = array();
		if ( '' !== $desc ) {
			$tags[] = array( 'name', 'description', $desc );
		}
		$tags[] = array( 'property', 'og:locale', get_locale() );
		$tags[] = array( 'property', 'og:site_name', get_bloginfo( 'name' ) );
		$tags[] = array( 'property', 'og:type', is_singular( 'post' ) ? 'article' : 'website' );
		$tags[] = array( 'property', 'og:title', $title );
		if ( '' !== $desc ) {
			$tags[] = array( 'property', 'og:description', $desc );
		}
		if ( $url ) {
			$tags[] = array( 'property', 'og:url', $url );
		}
		if ( $img ) {
			$tags[] = array( 'property', 'og:image', $img['url'] );
			$tags[] = array( 'property', 'og:image:width', (string) $img['width'] );
			$tags[] = array( 'property', 'og:image:height', (string) $img['height'] );
		}
		if ( is_singular( 'post' ) ) {
			$tags[] = array( 'property', 'article:published_time', get_the_date( 'c' ) );
			$tags[] = array( 'property', 'article:modified_time', get_the_modified_date( 'c' ) );
		}
		$tags[] = array( 'name', 'twitter:card', $img ? 'summary_large_image' : 'summary' );
		foreach ( $tags as $t ) {
			echo '<meta ' . $t[0] . '="' . esc_attr( $t[1] ) . '" content="' . esc_attr( $t[2] ) . "\" />\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- attribute names are fixed above.
		}
	},
	3
);

/** Breadcrumb trail of the current view: list of [ name, url ]. */
function bst_seo_trail() {
	$trail = array( array( __( 'Home', 'bigspy-ai-theme-wp' ), home_url( '/' ) ) );
	if ( is_front_page() ) {
		return array();
	}
	if ( is_singular() ) {
		$p = get_queried_object();
		if ( 'post' === $p->post_type ) {
			$blog = (int) get_option( 'page_for_posts' );
			if ( $blog ) {
				$trail[] = array( get_the_title( $blog ), get_permalink( $blog ) );
			}
			$cats = get_the_category( $p->ID );
			if ( $cats ) {
				$trail[] = array( $cats[0]->name, get_category_link( $cats[0] ) );
			}
		} elseif ( is_post_type_hierarchical( $p->post_type ) ) {
			foreach ( array_reverse( get_post_ancestors( $p ) ) as $anc ) {
				$trail[] = array( get_the_title( $anc ), get_permalink( $anc ) );
			}
		}
		$trail[] = array( get_the_title( $p ), get_permalink( $p ) );
	} elseif ( is_category() || is_tag() || is_tax() ) {
		$t = get_queried_object();
		foreach ( array_reverse( get_ancestors( $t->term_id, $t->taxonomy, 'taxonomy' ) ) as $anc ) {
			$a = get_term( $anc, $t->taxonomy );
			if ( $a && ! is_wp_error( $a ) ) {
				$trail[] = array( $a->name, get_term_link( $a ) );
			}
		}
		$trail[] = array( $t->name, get_term_link( $t ) );
	} elseif ( is_home() ) {
		$trail[] = array( wp_strip_all_tags( wp_get_document_title() ), bst_seo_url() );
	} else {
		return array();
	}
	return $trail;
}

/** Supported publisher types for the Customizer and stored settings. */
function bst_seo_org_types() {
	return array(
		'Organization'            => __( 'Organization', 'bigspy-ai-theme-wp' ),
		'LocalBusiness'           => __( 'Local business', 'bigspy-ai-theme-wp' ),
		'ProfessionalService'     => __( 'Professional service', 'bigspy-ai-theme-wp' ),
		'Store'                   => __( 'Store', 'bigspy-ai-theme-wp' ),
		'Restaurant'              => __( 'Restaurant', 'bigspy-ai-theme-wp' ),
		'MedicalBusiness'         => __( 'Medical business', 'bigspy-ai-theme-wp' ),
		'HealthAndBeautyBusiness' => __( 'Health and beauty business', 'bigspy-ai-theme-wp' ),
		'EducationalOrganization' => __( 'Educational organization', 'bigspy-ai-theme-wp' ),
		'Person'                  => __( 'Person', 'bigspy-ai-theme-wp' ),
	);
}

/** JSON-LD graph of the current view. */
function bst_seo_graph() {
	$home  = home_url( '/' );
	$name  = wp_specialchars_decode( get_bloginfo( 'name' ), ENT_QUOTES );
	$type  = bst_choice( bst_mod( 'schema_org_type' ), array_keys( bst_seo_org_types() ), 'Organization' );
	$title = sanitize_text_field( bst_mod( 'schema_org_name' ) );
	$org   = array( '@type' => $type, '@id' => $home . '#organization', 'name' => '' !== $title ? $title : $name, 'url' => $home );
	if ( bst_mod( 'schema_org_contact' ) ) {
		$phone   = sanitize_text_field( bst_mod( 'contact_phone' ) );
		$email   = trim( (string) bst_mod( 'contact_email' ) );
		$address = sanitize_text_field( bst_mod( 'contact_address' ) );
		if ( '' !== $phone ) {
			$org['telephone'] = $phone;
		}
		if ( is_email( $email ) ) {
			$org['email'] = $email;
		}
		if ( 'Person' !== $type && '' !== $address ) {
			$org['address'] = array( '@type' => 'PostalAddress', 'streetAddress' => $address );
		}
	}
	$logo  = (int) get_theme_mod( 'custom_logo' );
	$lsrc  = $logo ? wp_get_attachment_image_src( $logo, 'full' ) : false;
	if ( $lsrc ) {
		$org[ 'Person' === $type ? 'image' : 'logo' ] = array( '@type' => 'ImageObject', 'url' => $lsrc[0], 'width' => (int) $lsrc[1], 'height' => (int) $lsrc[2] );
	}
	if ( $lsrc && ! in_array( $type, array( 'Organization', 'EducationalOrganization', 'Person' ), true ) ) {
		$org['image'] = $lsrc[0];
	}
	$same = bst_seo_same_as();
	if ( $same ) {
		$org['sameAs'] = $same;
	}
	$site = array(
		'@type'           => 'WebSite',
		'@id'             => $home . '#website',
		'url'             => $home,
		'name'            => $name,
		'publisher'       => array( '@id' => $home . '#organization' ),
		'inLanguage'      => get_bloginfo( 'language' ),
		'potentialAction' => array(
			'@type'       => 'SearchAction',
			'target'      => array( '@type' => 'EntryPoint', 'urlTemplate' => home_url( '/?s={search_term_string}' ) ),
			'query-input' => 'required name=search_term_string',
		),
	);
	$tag = get_bloginfo( 'description' );
	if ( '' !== $tag ) {
		$site['description'] = wp_specialchars_decode( $tag, ENT_QUOTES );
	}
	$graph = array( $org, $site );

	$url = bst_seo_url();
	if ( ! $url ) {
		return $graph;
	}
	$type = 'WebPage';
	if ( is_category() || is_tag() || is_tax() || is_home() || is_author() ) {
		$type = is_author() ? 'ProfilePage' : 'CollectionPage';
	}
	$page = array(
		'@type'      => $type,
		'@id'        => $url . '#webpage',
		'url'        => $url,
		'name'       => wp_strip_all_tags( wp_get_document_title() ),
		'isPartOf'   => array( '@id' => $home . '#website' ),
		'inLanguage' => get_bloginfo( 'language' ),
	);
	$desc = bst_seo_description();
	if ( '' !== $desc ) {
		$page['description'] = $desc;
	}
	$img = bst_seo_image();
	if ( $img && is_singular() && has_post_thumbnail() ) {
		$page['primaryImageOfPage'] = array( '@type' => 'ImageObject', 'url' => $img['url'], 'width' => $img['width'], 'height' => $img['height'] );
	}
	if ( is_singular() ) {
		$page['datePublished'] = get_the_date( 'c' );
		$page['dateModified']  = get_the_modified_date( 'c' );
	}
	$trail = bst_seo_trail();
	if ( count( $trail ) > 1 ) {
		$items = array();
		foreach ( $trail as $i => $c ) {
			$item = array( '@type' => 'ListItem', 'position' => $i + 1, 'name' => wp_strip_all_tags( $c[0] ) );
			if ( $i < count( $trail ) - 1 && ! is_wp_error( $c[1] ) ) {
				$item['item'] = $c[1];
			}
			$items[] = $item;
		}
		$graph[]            = array( '@type' => 'BreadcrumbList', '@id' => $url . '#breadcrumb', 'itemListElement' => $items );
		$page['breadcrumb'] = array( '@id' => $url . '#breadcrumb' );
	}
	$graph[] = $page;

	if ( is_singular( 'post' ) ) {
		$p      = get_queried_object();
		$author = (int) $p->post_author;
		$custom = bst_author_overrides();
		$site_url = get_the_author_meta( 'user_url', $author );
		$person = array(
			'@type' => 'Person',
			'@id'   => $home . '#/person/' . ( isset( $custom['name'] ) ? 'custom' : $author ),
			'name'  => $custom['name'] ?? get_the_author_meta( 'display_name', $author ),
			'url'   => $custom['url'] ?? ( $custom && $site_url ? $site_url : get_author_posts_url( $author ) ),
		);
		$bio = $custom['bio'] ?? get_the_author_meta( 'description', $author );
		if ( $bio ) {
			$person['description'] = bst_seo_clip( $bio, 300 );
		}
		if ( isset( $custom['avatar_url'] ) ) {
			$person['image'] = esc_url_raw( $custom['avatar_url'] );
		}
		if ( $site_url && ! $custom ) {
			$person['sameAs'] = array( esc_url_raw( $site_url ) );
		}
		$article = array(
			'@type'            => 'BlogPosting',
			'@id'              => $url . '#article',
			'headline'         => bst_seo_clip( get_the_title( $p ), 110 ),
			'mainEntityOfPage' => array( '@id' => $url . '#webpage' ),
			'datePublished'    => get_the_date( 'c', $p ),
			'dateModified'     => get_the_modified_date( 'c', $p ),
			'author'           => array( '@id' => $person['@id'] ),
			'publisher'        => array( '@id' => $home . '#organization' ),
			'inLanguage'       => get_bloginfo( 'language' ),
		);
		if ( '' !== $desc ) {
			$article['description'] = $desc;
		}
		if ( $img && has_post_thumbnail( $p ) ) {
			$article['image'] = array( '@type' => 'ImageObject', 'url' => $img['url'], 'width' => $img['width'], 'height' => $img['height'] );
		}
		$cats = get_the_category( $p->ID );
		if ( $cats ) {
			$article['articleSection'] = $cats[0]->name;
		}
		$tags = get_the_tags( $p->ID );
		if ( $tags && ! is_wp_error( $tags ) ) {
			$article['keywords'] = implode( ', ', wp_list_pluck( $tags, 'name' ) );
		}
		$graph[] = $person;
		$graph[] = $article;
	}
	return $graph;
}

add_action(
	'wp_head',
	function () {
		// Products: WooCommerce and BIGSPY AI List print their own Product / listing schema.
		if ( ! bst_seo_schema_enabled() || is_404() || is_search() || is_singular( 'product' ) ) {
			return;
		}
		$graph = apply_filters( 'bst_seo_graph', bst_seo_graph() );
		if ( $graph ) {
			echo '<script type="application/ld+json">' . wp_json_encode( array( '@context' => 'https://schema.org', '@graph' => array_values( $graph ) ), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG ) . "</script>\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- JSON with HEX_TAG.
		}
	},
	4
);

/** Collect questions across accordions and drain the queue once in the footer. */
function bst_seo_accordion_faq( $items = null ) {
	static $questions = array();
	if ( null !== $items ) {
		foreach ( $items as $item ) {
			$questions[ function_exists( 'mb_strtolower' ) ? mb_strtolower( $item['name'], 'UTF-8' ) : strtolower( $item['name'] ) ] = $item;
		}
		return;
	}

	$entities  = array_values( $questions );
	$questions = array();
	if ( $entities && bst_seo_schema_enabled() ) {
		echo '<script type="application/ld+json">' . wp_json_encode( array( '@context' => 'https://schema.org', '@type' => 'FAQPage', 'mainEntity' => $entities ), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG ) . '</script>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}
}
add_action( 'wp_footer', 'bst_seo_accordion_faq', 99, 0 );
