<?php
/**
 * Search and AI-answer basics every site needs, kept out of the way of SEO plugins:
 * a content /llms.txt when no SEO plugin serves one, BreadcrumbList data for the theme's own
 * breadcrumb trail, and one FAQPage per page for FAQ accordions.
 *
 * Filters: bst_seo_plugin, bst_llms_txt_external, bst_llms_txt_sections, bst_llms_txt,
 * bst_breadcrumb_schema.
 */
defined( 'ABSPATH' ) || exit;

/** Request path relative to the site root, e.g. 'llms.txt'. */
function bst_request_path() {
	if ( empty( $_SERVER['REQUEST_URI'] ) ) {
		return '';
	}
	$path = (string) wp_parse_url( wp_unslash( $_SERVER['REQUEST_URI'] ), PHP_URL_PATH ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
	$base = rtrim( (string) wp_parse_url( home_url( '/' ), PHP_URL_PATH ), '/' ) . '/';
	return 0 === strpos( $path, $base ) ? (string) substr( $path, strlen( $base ) ) : '';
}

/** Slug of the active SEO plugin, or '' when none. */
function bst_seo_plugin() {
	$plugin = '';
	foreach ( array( 'RANK_MATH_VERSION' => 'rank-math', 'WPSEO_VERSION' => 'yoast', 'AIOSEO_VERSION' => 'aioseo', 'SEOPRESS_VERSION' => 'seopress', 'THE_SEO_FRAMEWORK_VERSION' => 'the-seo-framework', 'SLIM_SEO_VER' => 'slim-seo' ) as $constant => $slug ) {
		if ( defined( $constant ) ) {
			$plugin = $slug;
			break;
		}
	}
	return (string) apply_filters( 'bst_seo_plugin', $plugin );
}

/*
 * ---------------------------------------------------------------------------
 * llms.txt
 * ---------------------------------------------------------------------------
 */

/** auto: serve only when no SEO plugin does; theme: always; off: never. */
function bst_llms_txt_mode() {
	return bst_choice( (string) bst_mod( 'llms_txt' ), array( 'auto', 'theme', 'off' ), 'auto' );
}

/**
 * True when another plugin serves /llms.txt: Rank Math (llms.txt module), Yoast SEO and
 * All in One SEO (llms.txt setting), or any plugin using the llms_txt rewrite query var.
 *
 * @param WP|null $wp Parsed request.
 */
function bst_llms_txt_external( $wp = null ) {
	$external = $wp instanceof WP && ! empty( $wp->query_vars['llms_txt'] );
	if ( ! $external && class_exists( '\RankMath\Helper' ) && method_exists( '\RankMath\Helper', 'is_module_active' ) ) {
		$external = (bool) \RankMath\Helper::is_module_active( 'llms-txt' );
	}
	if ( ! $external && defined( 'WPSEO_VERSION' ) ) {
		$yoast    = get_option( 'wpseo' );
		$external = is_array( $yoast ) && ! empty( $yoast['enable_llms_txt'] );
	}
	if ( ! $external && function_exists( 'aioseo' ) ) {
		try {
			$external = (bool) aioseo()->options->sitemap->llms->enable;
		} catch ( \Throwable $e ) {
			$external = false;
		}
	}
	return (bool) apply_filters( 'bst_llms_txt_external', $external, $wp );
}

/** Posts an SEO plugin marks noindex stay out of llms.txt. */
function bst_llms_txt_noindex( $post_id ) {
	$rank_math = get_post_meta( $post_id, 'rank_math_robots', true );
	if ( is_array( $rank_math ) && in_array( 'noindex', $rank_math, true ) ) {
		return true;
	}
	return '1' === (string) get_post_meta( $post_id, '_yoast_wpseo_meta-robots-noindex', true );
}

/** One-line summary: SEO description, excerpt, then the start of the content. */
function bst_llms_txt_summary( $post ) {
	foreach ( array( 'rank_math_description', '_yoast_wpseo_metadesc', '_aioseo_description', '_seopress_titles_desc' ) as $key ) {
		$text = trim( (string) get_post_meta( $post->ID, $key, true ) );
		if ( '' !== $text && false === strpos( $text, '%' ) && false === strpos( $text, '#' ) ) {
			break;
		}
		$text = '';
	}
	if ( '' === $text ) {
		$text = '' !== trim( $post->post_excerpt ) ? $post->post_excerpt : wp_trim_words( strip_shortcodes( excerpt_remove_blocks( $post->post_content ) ), 30, '…' );
	}
	return trim( preg_replace( '/\s+/u', ' ', html_entity_decode( wp_strip_all_tags( $text ), ENT_QUOTES, 'UTF-8' ) ) );
}

/** Markdown list line: - [Title](url): summary */
function bst_llms_txt_line( $title, $url, $summary = '' ) {
	$title = trim( str_replace( array( '[', ']', "\n", "\r" ), array( '(', ')', ' ', '' ), html_entity_decode( wp_strip_all_tags( (string) $title ), ENT_QUOTES, 'UTF-8' ) ) );
	return '- [' . ( '' !== $title ? $title : $url ) . '](' . esc_url_raw( $url ) . ')' . ( '' !== $summary ? ': ' . $summary : '' );
}

/** Lines for the published, public posts of one type. */
function bst_llms_txt_posts( $type, $limit, $orderby ) {
	$lines = array();
	$posts = get_posts(
		array(
			'post_type'        => $type,
			'post_status'      => 'publish',
			'has_password'     => false,
			'posts_per_page'   => $limit,
			'orderby'          => $orderby,
			'order'            => 'date' === $orderby ? 'DESC' : 'ASC',
			'suppress_filters' => false,
		)
	);
	foreach ( $posts as $post ) {
		if ( ! bst_llms_txt_noindex( $post->ID ) ) {
			$lines[] = bst_llms_txt_line( get_the_title( $post ), get_permalink( $post ), bst_llms_txt_summary( $post ) );
		}
	}
	return $lines;
}

/** The site's llms.txt (https://llmstxt.org): what the site is about and its main content. */
function bst_llms_txt() {
	$cached = get_transient( 'bst_llms_txt' );
	if ( is_string( $cached ) && '' !== $cached ) {
		return $cached;
	}
	$sections = array(
		__( 'Pages', 'bigspy-ai-theme-wp' ) => bst_llms_txt_posts( 'page', 50, 'menu_order title' ),
		__( 'Posts', 'bigspy-ai-theme-wp' ) => bst_llms_txt_posts( 'post', 30, 'date' ),
	);
	if ( post_type_exists( 'product' ) ) {
		$sections[ __( 'Products', 'bigspy-ai-theme-wp' ) ] = bst_llms_txt_posts( 'product', 30, 'date' );
	}
	$cats = array();
	foreach ( get_categories( array( 'hide_empty' => true, 'number' => 30, 'orderby' => 'count', 'order' => 'DESC' ) ) as $cat ) {
		$cats[] = bst_llms_txt_line( $cat->name, get_category_link( $cat ), trim( wp_strip_all_tags( $cat->description ) ) );
	}
	$sections[ __( 'Categories', 'bigspy-ai-theme-wp' ) ] = $cats;
	if ( bst_ai_profile_enabled() ) {
		$sections['Optional'] = array( bst_llms_txt_line( __( 'Page building guide for AI agents', 'bigspy-ai-theme-wp' ), home_url( '/' . bst_ai_profile_path() ), __( 'How to edit this site with its theme blocks. Not about the site content.', 'bigspy-ai-theme-wp' ) ) );
	}
	$sections = (array) apply_filters( 'bst_llms_txt_sections', $sections );

	$desc = trim( wp_strip_all_tags( get_bloginfo( 'description' ) ) );
	$text = '# ' . html_entity_decode( wp_strip_all_tags( get_bloginfo( 'name' ) ), ENT_QUOTES, 'UTF-8' ) . "\n\n";
	$text .= '' !== $desc ? '> ' . html_entity_decode( $desc, ENT_QUOTES, 'UTF-8' ) . "\n\n" : '';
	foreach ( $sections as $title => $lines ) {
		if ( $lines ) {
			$text .= '## ' . $title . "\n\n" . implode( "\n", (array) $lines ) . "\n\n";
		}
	}
	$text = (string) apply_filters( 'bst_llms_txt', rtrim( $text ) . "\n" );
	set_transient( 'bst_llms_txt', $text, 12 * HOUR_IN_SECONDS );
	return $text;
}

function bst_llms_txt_flush() {
	delete_transient( 'bst_llms_txt' );
}
foreach ( array( 'save_post', 'deleted_post', 'edited_term', 'created_term', 'delete_term', 'update_option_blogname', 'update_option_blogdescription' ) as $bst_llms_hook ) {
	add_action( $bst_llms_hook, 'bst_llms_txt_flush' );
}

/** /llms.txt without rewrite rules. A real llms.txt file on the server still wins. */
add_action(
	'parse_request',
	function ( $wp ) {
		if ( 'llms.txt' !== bst_request_path() ) {
			return;
		}
		$mode = bst_llms_txt_mode();
		if ( 'off' === $mode || ( 'auto' === $mode && bst_llms_txt_external( $wp ) ) ) {
			return;
		}
		status_header( 200 );
		header( 'Content-Type: text/plain; charset=utf-8' );
		header( 'X-Robots-Tag: noindex' );
		echo bst_llms_txt(); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		exit;
	},
	1
);

/*
 * ---------------------------------------------------------------------------
 * Structured data
 * ---------------------------------------------------------------------------
 */

/**
 * BreadcrumbList for the theme's own trail. SEO plugins print their own, so it is skipped
 * while one is active.
 *
 * @param array $crumbs List of array( url, label ); the current page has an empty url.
 */
function bst_breadcrumb_schema( $crumbs ) {
	static $done = false;
	if ( $done || count( $crumbs ) < 2 || ! apply_filters( 'bst_breadcrumb_schema', '' === bst_seo_plugin() ) ) {
		return '';
	}
	$done  = true;
	$items = array();
	foreach ( array_values( $crumbs ) as $i => $crumb ) {
		$item = array( '@type' => 'ListItem', 'position' => $i + 1, 'name' => wp_strip_all_tags( (string) $crumb[1] ) );
		if ( '' !== (string) $crumb[0] ) {
			$item['item'] = esc_url_raw( $crumb[0] );
		}
		$items[] = $item;
	}
	return '<script type="application/ld+json">' . wp_json_encode( array( '@context' => 'https://schema.org', '@type' => 'BreadcrumbList', 'itemListElement' => $items ), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG ) . '</script>';
}

/**
 * Collects FAQ items from every accordion on the page. Google reads one FAQPage per page,
 * so they are printed together in the footer, without repeated questions.
 *
 * @param array|null $items Question entities to add; null returns the collected list.
 */
function bst_faq_schema( $items = null ) {
	static $faq = array();
	if ( null === $items ) {
		return $faq;
	}
	foreach ( (array) $items as $item ) {
		$faq[ md5( strtolower( (string) $item['name'] ) ) ] = $item;
	}
	return $faq;
}

add_action(
	'wp_footer',
	function () {
		$faq = array_values( bst_faq_schema() );
		if ( $faq ) {
			echo '<script type="application/ld+json">' . wp_json_encode( array( '@context' => 'https://schema.org', '@type' => 'FAQPage', 'mainEntity' => $faq ), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG ) . "</script>\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}
	},
	5
);

/*
 * ---------------------------------------------------------------------------
 * Customizer
 * ---------------------------------------------------------------------------
 */

add_filter(
	'bst_defaults',
	function ( $d ) {
		$d['llms_txt'] = 'auto';
		return $d;
	}
);

add_filter(
	'bst_customizer_sections',
	function ( $sections ) {
		$sections['bst_seo'] = array( 'title' => __( 'SEO & AI search', 'bigspy-ai-theme-wp' ), 'panel' => 'bst_advanced', 'priority' => 3 );
		return $sections;
	}
);

add_filter(
	'bst_customizer_fields',
	function ( $fields ) {
		$fields[] = array(
			'id'          => 'llms_txt',
			'section'     => 'bst_seo',
			'type'        => 'select',
			'label'       => __( 'llms.txt for AI search', 'bigspy-ai-theme-wp' ),
			'description' => __( 'llms.txt tells ChatGPT, Perplexity, Gemini and other AI tools what your site is about and links its main pages and posts. Automatic: the theme serves one only when your SEO plugin (Rank Math, Yoast, All in One SEO) does not. A real llms.txt file on the server always wins.', 'bigspy-ai-theme-wp' ),
			'choices'     => array(
				'auto'  => __( 'Automatic (let the SEO plugin serve it)', 'bigspy-ai-theme-wp' ),
				'theme' => __( 'Always the theme’s llms.txt', 'bigspy-ai-theme-wp' ),
				'off'   => __( 'Off', 'bigspy-ai-theme-wp' ),
			),
		);
		return $fields;
	}
);
