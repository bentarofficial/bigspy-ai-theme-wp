<?php
/**
 * Public AI profile: tells any AI tool or coding agent that visits the site how to build pages
 * with this theme. Served as /llms.txt, as JSON at /wp-json/bigspy/v1/ai-profile, and linked
 * from <head>. Same source as AI Designer (ai-designer/knowledge), so both stay in step.
 * Turn off with add_filter( 'bst_ai_profile_enabled', '__return_false' ).
 */
defined( 'ABSPATH' ) || exit;

function bst_ai_profile_enabled() {
	return (bool) apply_filters( 'bst_ai_profile_enabled', true );
}

/** Block profiles (name => row) from the AI Designer knowledge, limited to registered blocks. */
function bst_ai_profile_blocks() {
	$file = BST_DIR . '/ai-designer/knowledge/blocks.php';
	$all  = file_exists( $file ) ? (array) include $file : array();
	$reg  = WP_Block_Type_Registry::get_instance();
	$out  = array();
	foreach ( $all as $name => $p ) {
		if ( ! $reg->is_registered( $name ) || ! is_array( $p ) || count( $p ) < 9 ) {
			continue;
		}
		$row = array( 'name' => $name, 'needs' => $p[0], 'use' => $p[1], 'weight' => $p[4], 'attributes' => $p[8] );
		foreach ( array( 'avoid' => 2, 'data' => 3, 'mobile' => 6, 'pairs' => 7 ) as $key => $i ) {
			if ( '' !== $p[ $i ] ) {
				$row[ $key ] = $p[ $i ];
			}
		}
		if ( $p[5] ) {
			$row['pin'] = true;
		}
		$out[] = $row;
	}
	return $out;
}

/** The rules every agent must follow, in priority order. */
function bst_ai_profile_rules() {
	return array(
		'Build every page from this theme\'s blocks (bst/* and bigspy/*) so the owner can edit it visually. Never use core/html (Custom HTML) or core/freeform for layout, sections or styling.',
		'Structure: bst/section > bst/row > bst/column, with bst/heading, bst/text, bst/buttons and bst/image inside. Spacing and backgrounds come from section options, not CSS.',
		'Hero: the first block is bst/banner or bst/slider with "align":"full". The theme then puts it flush under the header on desktop and phones. Exactly one H1 per page.',
		'Prefer dynamic blocks and turn motion on: bst/slider, bst/marquee, bigspy/ticker, bigspy/animated-text, bigspy/stack-cards, bigspy/bento, bigspy/expand-gallery, bigspy/hover-reveal, bigspy/scroll-story, bigspy/horizontal-scroll, bigspy/zoom-hero, bst/counter, bst/before-after.',
		'Any block accepts entrance motion: bsAnimation (see animations), bsAnimationDelay (ms), bsAnimationDuration (ms), bsStagger (ms between children), bsHoverEffect (see hover_effects). Give each section an entrance animation and stagger its cards.',
		'At most 2 blocks with "pin": true per page, never in adjacent sections; one or two "heavy" blocks per page.',
		'Styling order: block options, then Style presets (bsPresets), then Customizer > Additional CSS. bst/code only for small illustrations.',
		'Forms: bst/form, never a shortcode or HTML form.',
		'Use only real facts, prices, reviews and figures from the owner. Never invent them.',
		'Before writing attributes, read the block schema: /wp-json/wp/v2/block-types/<namespace>/<name> (needs an editor login).',
	);
}

function bst_ai_profile_data() {
	$guide = BST_DIR . '/ai-designer/knowledge/theme.md';
	return array(
		'theme'         => 'BIGSPY AI THEME WP',
		'version'       => BST_VERSION,
		'site'          => home_url( '/' ),
		'rules'         => bst_ai_profile_rules(),
		'animations'    => function_exists( 'bst_block_animations' ) ? bst_block_animations() : array(),
		'hover_effects' => function_exists( 'bst_block_hover_effects' ) ? bst_block_hover_effects() : array(),
		'blocks'        => bst_ai_profile_blocks(),
		'guide'         => file_exists( $guide ) ? (string) file_get_contents( $guide ) : '', // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
	);
}

function bst_ai_profile_url() {
	return rest_url( 'bigspy/v1/ai-profile' );
}

/** Public output must never depend on a visitor's post password cookie. */
function bst_llms_can_list( $post ) {
	if ( '' !== $post->post_password || '1' === get_post_meta( $post->ID, '_yoast_wpseo_meta-robots-noindex', true ) ) {
		return false;
	}
	return ! in_array( 'noindex', (array) get_post_meta( $post->ID, 'rank_math_robots', true ), true );
}

/** One Markdown link line for llms.txt. */
function bst_llms_line( $title, $url, $desc = '' ) {
	$title = trim( str_replace( array( '[', ']', "\n" ), array( '(', ')', ' ' ), wp_strip_all_tags( html_entity_decode( (string) $title, ENT_QUOTES, 'UTF-8' ) ) ) );
	$desc  = function_exists( 'bst_seo_clip' ) ? bst_seo_clip( $desc, 160 ) : '';
	return '- [' . $title . '](' . esc_url_raw( $url ) . ')' . ( '' !== $desc ? ': ' . $desc : '' ) . "\n";
}

/** Curated links replace the automatic list. Never expose unpublished post titles. */
function bst_llms_custom_pages( $raw ) {
	$lines = '';
	foreach ( array_slice( preg_split( '/\R/', $raw ), 0, 30 ) as $row ) {
		$parts = array_map( 'trim', explode( '|', wp_strip_all_tags( $row ), 2 ) );
		$url   = $parts[0];
		if ( preg_match( '#^/(?!/)#', $url ) ) {
			$url = home_url( $url );
		}
		if ( ! preg_match( '#^https?://[^\s<>]+$#i', $url ) || ! wp_parse_url( $url, PHP_URL_HOST ) ) {
			continue;
		}
		$url  = esc_url_raw( $url );
		$id   = url_to_postid( $url );
		$post = $id ? get_post( $id ) : null;
		if ( $id && ( ! $post || ! is_post_publicly_viewable( $post ) || ! bst_llms_can_list( $post ) ) ) {
			continue;
		}
		$lines .= bst_llms_line( $post ? get_the_title( $post ) : $url, $url, $parts[1] ?? '' );
	}
	return $lines;
}

function bst_llms_mode() {
	return bst_choice( bst_mod( 'llms_mode' ), array( 'site', 'theme', 'off' ), 'site' );
}

/**
 * /llms.txt (llmstxt.org): what this site is and its key pages, so AI answer engines describe it
 * correctly (GEO). Add or change lines with the 'bst_llms_txt' filter.
 */
function bst_ai_profile_text() {
	$mode = bst_llms_mode();
	if ( 'off' === $mode ) {
		return '';
	}
	if ( 'theme' === $mode ) {
		return (string) apply_filters( 'bst_llms_txt', bst_ai_profile_builder_text() );
	}
	$name = wp_specialchars_decode( get_bloginfo( 'name' ), ENT_QUOTES );
	$t    = '# ' . $name . "\n\n";
	$tag  = trim( wp_strip_all_tags( (string) bst_mod( 'llms_summary' ), true ) );
	if ( '' === $tag ) {
		$tag = wp_specialchars_decode( get_bloginfo( 'description' ), ENT_QUOTES );
	}
	$t   .= '> ' . ( '' !== $tag ? $tag : $name ) . "\n\n";
	$t   .= 'Website: ' . home_url( '/' ) . "\nLanguage: " . get_bloginfo( 'language' ) . "\n\n";

	$raw   = trim( (string) bst_mod( 'llms_pages' ) );
	$lines = '';
	if ( '' !== $raw ) {
		$lines = bst_llms_custom_pages( $raw );
	} else {
		$pages = get_pages( array( 'sort_column' => 'menu_order,post_title', 'number' => 30, 'post_status' => 'publish' ) );
		foreach ( $pages as $p ) {
			if ( ! bst_llms_can_list( $p ) ) {
				continue;
			}
			$lines .= bst_llms_line( get_the_title( $p ), get_permalink( $p ), has_excerpt( $p ) ? $p->post_excerpt : excerpt_remove_blocks( $p->post_content ) );
		}
	}
	if ( $lines ) {
		$t .= "## Pages\n\n" . $lines . "\n";
	}

	$count = max( 0, min( 50, (int) bst_mod( 'llms_posts' ) ) );
	$posts = $count ? get_posts( array( 'numberposts' => $count, 'post_status' => 'publish', 'has_password' => false ) ) : array();
	$lines = '';
	foreach ( $posts as $p ) {
		if ( ! bst_llms_can_list( $p ) ) {
			continue;
		}
		$lines .= bst_llms_line( get_the_title( $p ), get_permalink( $p ), has_excerpt( $p ) ? $p->post_excerpt : excerpt_remove_blocks( $p->post_content ) );
	}
	if ( $lines ) {
		$t .= "## Latest articles\n\n" . $lines . "\n";
	}

	$lines = '';
	foreach ( array( 'category', 'product_cat' ) as $tax ) {
		if ( ! taxonomy_exists( $tax ) ) {
			continue;
		}
		$terms = get_terms( array( 'taxonomy' => $tax, 'hide_empty' => true, 'number' => 20, 'orderby' => 'count', 'order' => 'DESC' ) );
		foreach ( is_wp_error( $terms ) ? array() : $terms as $term ) {
			if ( 'uncategorized' !== $term->slug ) {
				$lines .= bst_llms_line( $term->name, get_term_link( $term ), $term->description );
			}
		}
	}
	if ( $lines ) {
		$t .= "## Topics\n\n" . $lines . "\n";
	}

	$t .= "## Optional\n\n";
	$t .= bst_llms_line( 'Sitemap', home_url( '/wp-sitemap.xml' ) );
	$t .= bst_llms_line( 'Page builder profile for AI agents (theme blocks and rules, JSON)', bst_ai_profile_url() );
	if ( bst_mod( 'llms_append_guide' ) ) {
		$t .= "\n" . bst_ai_profile_builder_text();
	}
	return (string) apply_filters( 'bst_llms_txt', $t );
}

/** Theme building guide as text (old llms.txt body); still in the JSON profile. */
function bst_ai_profile_builder_text() {
	$d = bst_ai_profile_data();
	$t = "## Rules\n\n";
	foreach ( $d['rules'] as $r ) {
		$t .= '- ' . $r . "\n";
	}
	$t .= "\n## Animations\n\nbsAnimation: " . implode( ', ', $d['animations'] ) . "\nbsHoverEffect: " . implode( ', ', $d['hover_effects'] ) . "\n\n";
	$t .= "## Blocks\n\n";
	foreach ( $d['blocks'] as $b ) {
		$t .= '- ' . $b['name'] . ' (' . $b['weight'] . ( ! empty( $b['pin'] ) ? ', pin' : '' ) . '): ' . $b['use'];
		if ( ! empty( $b['avoid'] ) ) {
			$t .= ' Avoid: ' . $b['avoid'];
		}
		$t .= ' Attributes: ' . $b['attributes'] . "\n";
	}
	$t .= "\n## More\n\n- Full profile as JSON (rules, blocks, theme guide): " . bst_ai_profile_url() . "\n";
	return $t;
}

add_action(
	'rest_api_init',
	function () {
		if ( ! bst_ai_profile_enabled() ) {
			return;
		}
		register_rest_route(
			'bigspy/v1',
			'/ai-profile',
			array(
				'methods'             => 'GET',
				'permission_callback' => '__return_true',
				'callback'            => function () {
					return rest_ensure_response( bst_ai_profile_data() );
				},
			)
		);
	}
);

/** Yield to another llms.txt provider without disabling the JSON builder profile. */
function bst_llms_enabled( $wp = null ) {
	if ( 'off' === bst_llms_mode() || ! bst_ai_profile_enabled() || ! get_option( 'blog_public' ) ) {
		return false;
	}
	$external = ! empty( $wp->query_vars['llms_txt'] );
	if ( ! $external && is_callable( array( '\RankMath\Helper', 'is_module_active' ) ) ) {
		$external = \RankMath\Helper::is_module_active( 'llms-txt' ) || \RankMath\Helper::is_module_active( 'llms_txt' );
	}
	if ( ! $external && defined( 'WPSEO_VERSION' ) ) {
		$external = ! empty( get_option( 'wpseo' )['enable_llms_txt'] );
	}
	return ! apply_filters( 'bst_llms_handled_elsewhere', $external, $wp );
}

/** /llms.txt without rewrite rules; a real llms.txt file on the server still wins. */
add_action(
	'parse_request',
	function ( $wp ) {
		if ( empty( $_SERVER['REQUEST_URI'] ) ) {
			return;
		}
		$path = (string) wp_parse_url( wp_unslash( $_SERVER['REQUEST_URI'] ), PHP_URL_PATH ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
		$base = rtrim( (string) wp_parse_url( home_url( '/' ), PHP_URL_PATH ), '/' );
		if ( $base . '/llms.txt' !== $path || ! bst_llms_enabled( $wp ) ) {
			return;
		}
		status_header( 200 );
		header( 'Content-Type: text/plain; charset=utf-8' );
		header( 'X-Robots-Tag: noindex' );
		echo bst_ai_profile_text(); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		exit;
	},
	0
);

add_action(
	'wp_head',
	function () {
		if ( bst_llms_enabled() ) {
			echo '<link rel="help" type="text/plain" title="llms.txt" href="' . esc_url( home_url( '/llms.txt' ) ) . "\" />\n";
		}
	},
	2
);
