<?php
/**
 * SEO, AEO and GEO helpers that work for any site built with the theme:
 * - Customizer > Advanced > SEO & AI: site summary and key pages for /llms.txt.
 * - Fallback structured data (Organization or LocalBusiness, WebSite, BlogPosting) printed only
 *   when no SEO plugin already prints schema, so the graph is never duplicated.
 * - H1 fallback for pages and posts whose content has no H1 (off by default).
 * - "Last updated" post meta part (off by default) with a machine-readable date.
 *
 * @package BigspyTheme
 */

defined( 'ABSPATH' ) || exit;

add_filter(
	'bst_defaults',
	function ( $d ) {
		return $d + array(
			'llms_mode'          => 'site',
			'llms_summary'       => '',
			'llms_pages'         => '',
			'llms_posts'         => 10,
			'llms_append_guide'  => false,
			'schema_fallback'    => true,
			'schema_org_type'    => 'Organization',
			'schema_org_name'    => '',
			'page_h1_fallback'   => 'off',
			'blog_meta_updated'  => false,
			'single_meta_updated' => false,
		);
	}
);

add_filter(
	'bst_customizer_sections',
	function ( $sections ) {
		$sections['bst_seo_ai'] = array(
			'title'       => __( 'SEO & AI (llms.txt, schema)', 'bigspy-ai-theme-wp' ),
			'panel'       => 'bst_advanced',
			'priority'    => 3,
			'description' => __( 'Helps search engines and AI answer engines (ChatGPT, Gemini, Perplexity…) understand and cite the site. Contact details and social profiles come from Header > Contact info & social.', 'bigspy-ai-theme-wp' ),
		);
		return $sections;
	}
);

/** Schema.org types offered for the business entity. */
function bst_seo_org_types() {
	return array(
		'Organization'         => __( 'Organization (company, brand)', 'bigspy-ai-theme-wp' ),
		'LocalBusiness'        => __( 'Local business', 'bigspy-ai-theme-wp' ),
		'ProfessionalService'  => __( 'Professional service (agency, studio, consultant)', 'bigspy-ai-theme-wp' ),
		'Store'                => __( 'Store', 'bigspy-ai-theme-wp' ),
		'Restaurant'           => __( 'Restaurant or café', 'bigspy-ai-theme-wp' ),
		'MedicalBusiness'      => __( 'Clinic or medical business', 'bigspy-ai-theme-wp' ),
		'HealthAndBeautyBusiness' => __( 'Spa, salon or beauty business', 'bigspy-ai-theme-wp' ),
		'EducationalOrganization' => __( 'School or training center', 'bigspy-ai-theme-wp' ),
		'Person'               => __( 'Person (personal brand)', 'bigspy-ai-theme-wp' ),
	);
}

add_filter(
	'bst_customizer_fields',
	function ( $fields ) {
		$s = 'bst_seo_ai';
		$fields[] = array( 'id' => 'bst_g_seo_llms', 'section' => $s, 'type' => 'heading', 'label' => __( 'llms.txt (for AI answer engines)', 'bigspy-ai-theme-wp' ), 'description' => __( 'Served at /llms.txt. A real llms.txt file on the server, or the llms.txt module of Rank Math, takes priority.', 'bigspy-ai-theme-wp' ) );
		$fields[] = array(
			'id'      => 'llms_mode',
			'section' => $s,
			'type'    => 'select',
			'label'   => __( 'llms.txt content', 'bigspy-ai-theme-wp' ),
			'choices' => array(
				'site'  => __( 'About this site: summary, key pages, latest posts (recommended)', 'bigspy-ai-theme-wp' ),
				'theme' => __( 'Theme building guide for AI agents only', 'bigspy-ai-theme-wp' ),
				'off'   => __( 'Off', 'bigspy-ai-theme-wp' ),
			),
			'description' => __( 'The building guide stays available to AI agents as JSON either way.', 'bigspy-ai-theme-wp' ),
		);
		$fields[] = array( 'id' => 'llms_summary', 'section' => $s, 'type' => 'html', 'label' => __( 'Site summary', 'bigspy-ai-theme-wp' ), 'description' => __( 'Two to four plain sentences: who you are, what you offer, for whom and where. Empty = the site tagline.', 'bigspy-ai-theme-wp' ) );
		$fields[] = array( 'id' => 'llms_pages', 'section' => $s, 'type' => 'html', 'label' => __( 'Key pages', 'bigspy-ai-theme-wp' ), 'description' => __( 'One per line: URL | short description. A URL can be full or start with /. Empty = the items of the Main menu.', 'bigspy-ai-theme-wp' ) );
		$fields[] = array( 'id' => 'llms_append_guide', 'section' => $s, 'type' => 'checkbox', 'label' => __( 'Add the theme building guide below the site profile', 'bigspy-ai-theme-wp' ), 'description' => __( 'For sites that let AI agents edit pages. Off: only a link to the guide.', 'bigspy-ai-theme-wp' ) );
		$fields[] = array( 'id' => 'llms_posts', 'section' => $s, 'type' => 'number', 'label' => __( 'Latest posts to list (0 = none)', 'bigspy-ai-theme-wp' ), 'input_attrs' => array( 'min' => 0, 'max' => 50 ) );

		$fields[] = array( 'id' => 'bst_g_seo_schema', 'section' => $s, 'type' => 'heading', 'label' => __( 'Structured data', 'bigspy-ai-theme-wp' ) );
		$fields[] = array( 'id' => 'schema_fallback', 'section' => $s, 'type' => 'checkbox', 'label' => __( 'Print basic schema when no SEO plugin does', 'bigspy-ai-theme-wp' ), 'description' => __( 'Organization or business, WebSite and BlogPosting. Turns itself off when Rank Math, Yoast, All in One SEO, SEOPress, The SEO Framework, Slim SEO or a schema plugin is active.', 'bigspy-ai-theme-wp' ) );
		$fields[] = array( 'id' => 'schema_org_type', 'section' => $s, 'type' => 'select', 'label' => __( 'The site represents', 'bigspy-ai-theme-wp' ), 'choices' => bst_seo_org_types() );
		$fields[] = array( 'id' => 'schema_org_name', 'section' => $s, 'type' => 'text', 'label' => __( 'Business or person name (empty = site title)', 'bigspy-ai-theme-wp' ) );

		$fields[] = array(
			'id'          => 'page_h1_fallback',
			'section'     => 'bst_title_bar',
			'type'        => 'select',
			'label'       => __( 'When a page or post has no H1', 'bigspy-ai-theme-wp' ),
			'choices'     => array(
				'off'     => __( 'Do nothing', 'bigspy-ai-theme-wp' ),
				'hidden'  => __( 'Add its name as an H1 for search engines and screen readers (layout unchanged)', 'bigspy-ai-theme-wp' ),
				'visible' => __( 'Show its name as a visible H1 above the content', 'bigspy-ai-theme-wp' ),
			),
			'description' => __( 'Checked on the final content, so a Heading block set to H1 always wins and nothing is added.', 'bigspy-ai-theme-wp' ),
		);
		return $fields;
	},
	24
);

/* ------------------------------------------------------------------ Detection. */

/** True when an SEO or schema plugin already prints JSON-LD for the site. */
function bst_seo_plugin_active() {
	$active = defined( 'RANK_MATH_VERSION' ) || defined( 'WPSEO_VERSION' ) || defined( 'AIOSEO_VERSION' ) || defined( 'SEOPRESS_VERSION' )
		|| defined( 'THE_SEO_FRAMEWORK_VERSION' ) || defined( 'SLIM_SEO_VER' ) || defined( 'SQ_VERSION' ) || defined( 'BSF_AIOSRS_PRO_VER' )
		|| defined( 'SASWP_VERSION' ) || class_exists( 'WPSEO_Options' ) || function_exists( 'aioseo' ) || function_exists( 'the_seo_framework' );
	return (bool) apply_filters( 'bst_seo_plugin_active', $active );
}

/** True when another plugin serves /llms.txt (Rank Math module), so the theme stays out of the way. */
function bst_llms_handled_elsewhere() {
	$other = false;
	if ( class_exists( '\RankMath\Helper' ) && method_exists( '\RankMath\Helper', 'is_module_active' ) ) {
		$other = \RankMath\Helper::is_module_active( 'llms-txt' ) || \RankMath\Helper::is_module_active( 'llms_txt' );
	}
	return (bool) apply_filters( 'bst_llms_handled_elsewhere', $other );
}

/* ------------------------------------------------------------------ llms.txt. */

function bst_llms_mode() {
	return bst_choice( bst_mod( 'llms_mode' ), array( 'site', 'theme', 'off' ), 'site' );
}

/** One line of plain text, no markdown control characters that would break a list item. */
function bst_llms_clean( $text ) {
	$text = wp_strip_all_tags( html_entity_decode( (string) $text, ENT_QUOTES, 'UTF-8' ) );
	return trim( preg_replace( '/\s+/u', ' ', $text ) );
}

/** Key pages: [ [ title, url, note ], … ] from the Customizer list or the Main menu. */
function bst_llms_key_pages() {
	$rows = array();
	$raw  = trim( (string) bst_mod( 'llms_pages' ) );
	if ( '' !== $raw ) {
		foreach ( preg_split( '/\r\n|\r|\n|<br\s*\/?>/i', $raw ) as $line ) {
			$parts = array_map( 'trim', explode( '|', wp_strip_all_tags( $line ), 2 ) );
			$url   = $parts[0];
			if ( '' !== $url && '/' === $url[0] && '/' !== ( $url[1] ?? '' ) ) {
				$url = home_url( $url );
			}
			$url = preg_match( '#^https?://\S+$#i', $url ) ? esc_url_raw( $url ) : '';
			if ( '' === $url ) {
				continue;
			}
			$id     = url_to_postid( $url );
			$title  = $id ? get_the_title( $id ) : $url;
			$rows[] = array( bst_llms_clean( $title ), $url, bst_llms_clean( $parts[1] ?? '' ) );
		}
		return $rows;
	}
	$locations = get_nav_menu_locations();
	if ( empty( $locations['primary'] ) ) {
		return $rows;
	}
	$seen = array();
	foreach ( (array) wp_get_nav_menu_items( $locations['primary'] ) as $item ) {
		$url = isset( $item->url ) ? (string) $item->url : '';
		if ( '' === $url || '#' === $url[0] || isset( $seen[ $url ] ) || count( $rows ) >= 30 ) {
			continue;
		}
		$seen[ $url ] = true;
		$note         = '';
		if ( 'post_type' === ( $item->type ?? '' ) && ! empty( $item->object_id ) ) {
			$note = bst_llms_excerpt( (int) $item->object_id );
		}
		$rows[] = array( bst_llms_clean( $item->title ), $url, $note );
	}
	return $rows;
}

/** Short description of a post: SEO plugin description, excerpt, or the start of the content. */
function bst_llms_excerpt( $post_id, $words = 30 ) {
	foreach ( array( 'rank_math_description', '_yoast_wpseo_metadesc', '_aioseo_description', '_seopress_titles_desc' ) as $key ) {
		$desc = (string) get_post_meta( $post_id, $key, true );
		if ( '' !== $desc && false === strpos( $desc, '%' ) ) {
			return bst_llms_clean( $desc );
		}
	}
	$post = get_post( $post_id );
	if ( ! $post ) {
		return '';
	}
	$text = '' !== $post->post_excerpt ? $post->post_excerpt : strip_shortcodes( excerpt_remove_blocks( $post->post_content ) );
	return bst_llms_clean( wp_trim_words( $text, $words, '…' ) );
}

/** The site profile as markdown, following the llms.txt proposal (llmstxt.org). */
function bst_llms_site_text() {
	$name    = bst_llms_clean( '' !== trim( (string) bst_mod( 'schema_org_name' ) ) ? bst_mod( 'schema_org_name' ) : get_bloginfo( 'name' ) );
	$summary = bst_llms_clean( bst_mod( 'llms_summary' ) );
	if ( '' === $summary ) {
		$summary = bst_llms_clean( get_bloginfo( 'description' ) );
	}
	$t = '# ' . $name . "\n\n";
	if ( '' !== $summary ) {
		$t .= '> ' . $summary . "\n\n";
	}
	$t .= '- Website: ' . home_url( '/' ) . "\n";
	foreach ( array( 'contact_phone' => 'Phone', 'contact_email' => 'Email', 'contact_address' => 'Address', 'contact_hours' => 'Opening hours' ) as $mod => $label ) {
		$value = bst_llms_clean( bst_mod( $mod ) );
		if ( '' !== $value ) {
			$t .= '- ' . $label . ': ' . $value . "\n";
		}
	}
	$t .= "\n";

	$pages = bst_llms_key_pages();
	if ( $pages ) {
		$t .= "## Key pages\n\n";
		foreach ( $pages as $p ) {
			$t .= '- [' . $p[0] . '](' . $p[1] . ')' . ( '' !== $p[2] ? ': ' . $p[2] : '' ) . "\n";
		}
		$t .= "\n";
	}

	$count = max( 0, min( 50, (int) bst_mod( 'llms_posts' ) ) );
	if ( $count ) {
		$posts = get_posts( array( 'numberposts' => $count, 'post_status' => 'publish', 'has_password' => false, 'suppress_filters' => false ) );
		if ( $posts ) {
			$t .= "## Latest articles\n\n";
			foreach ( $posts as $post ) {
				$note = bst_llms_excerpt( $post->ID, 25 );
				$t   .= '- [' . bst_llms_clean( get_the_title( $post ) ) . '](' . get_permalink( $post ) . ')' . ( '' !== $note ? ': ' . $note : '' ) . "\n";
			}
			$t .= "\n";
		}
	}

	$t .= "## Optional\n\n";
	$t .= '- [Sitemap](' . home_url( '/wp-sitemap.xml' ) . "): all public URLs (an SEO plugin may serve /sitemap_index.xml instead)\n";
	if ( function_exists( 'bst_ai_profile_url' ) && function_exists( 'bst_ai_profile_enabled' ) && bst_ai_profile_enabled() ) {
		$t .= '- [Page building guide for AI agents](' . bst_ai_profile_url() . "): rules and blocks to use when editing this WordPress site\n";
	}
	if ( bst_mod( 'llms_append_guide' ) && function_exists( 'bst_ai_profile_text' ) ) {
		// The guide starts with its own H1; demote it so the file keeps one H1 (the site name).
		$guide = preg_replace( '/^# .*\R+/u', '', bst_ai_profile_text(), 1 );
		$t    .= "\n## Page building guide for AI agents\n\n" . preg_replace( '/^## /mu', '### ', $guide );
	}
	return (string) apply_filters( 'bst_llms_site_text', $t );
}

/* ------------------------------------------------------------------ Structured data. */

function bst_seo_schema_enabled() {
	return bst_mod( 'schema_fallback' ) && ! bst_seo_plugin_active() && (bool) apply_filters( 'bst_schema_fallback_enabled', true );
}

/** The business or person behind the site. */
function bst_seo_org_entity() {
	$type = bst_choice( bst_mod( 'schema_org_type' ), array_keys( bst_seo_org_types() ), 'Organization' );
	$name = trim( (string) bst_mod( 'schema_org_name' ) );
	$org  = array(
		'@type' => $type,
		'@id'   => home_url( '/#organization' ),
		'name'  => '' !== $name ? $name : get_bloginfo( 'name' ),
		'url'   => home_url( '/' ),
	);
	$desc = bst_llms_clean( '' !== trim( (string) bst_mod( 'llms_summary' ) ) ? bst_mod( 'llms_summary' ) : get_bloginfo( 'description' ) );
	if ( '' !== $desc ) {
		$org['description'] = $desc;
	}
	$logo = (int) get_theme_mod( 'custom_logo' );
	$src  = $logo ? wp_get_attachment_image_src( $logo, 'full' ) : false;
	if ( $src ) {
		$org[ 'Person' === $type ? 'image' : 'logo' ] = array( '@type' => 'ImageObject', 'url' => $src[0], 'width' => (int) $src[1], 'height' => (int) $src[2] );
		if ( 'Person' !== $type && 'Organization' !== $type && 'EducationalOrganization' !== $type ) {
			$org['image'] = $src[0];
		}
	}
	$phone = trim( (string) bst_mod( 'contact_phone' ) );
	if ( '' !== $phone ) {
		$org['telephone'] = $phone;
	}
	$email = sanitize_email( (string) bst_mod( 'contact_email' ) );
	if ( '' !== $email ) {
		$org['email'] = $email;
	}
	$address = trim( (string) bst_mod( 'contact_address' ) );
	if ( '' !== $address && 'Person' !== $type ) {
		$org['address'] = array( '@type' => 'PostalAddress', 'streetAddress' => $address );
	}
	$same = array();
	foreach ( array_keys( bst_social_networks() ) as $key ) {
		$url = trim( (string) bst_mod( 'social_' . $key ) );
		if ( preg_match( '#^https?://#i', $url ) ) {
			$same[] = esc_url_raw( $url );
		}
	}
	if ( $same ) {
		$org['sameAs'] = $same;
	}
	return (array) apply_filters( 'bst_schema_organization', $org );
}

/** JSON-LD graph for the current request. */
function bst_seo_schema_graph() {
	$graph   = array( bst_seo_org_entity() );
	$graph[] = array(
		'@type'           => 'WebSite',
		'@id'             => home_url( '/#website' ),
		'url'             => home_url( '/' ),
		'name'            => get_bloginfo( 'name' ),
		'inLanguage'      => get_bloginfo( 'language' ),
		'publisher'       => array( '@id' => home_url( '/#organization' ) ),
		'potentialAction' => array(
			'@type'       => 'SearchAction',
			'target'      => array( '@type' => 'EntryPoint', 'urlTemplate' => home_url( '/?s={search_term_string}' ) ),
			'query-input' => 'required name=search_term_string',
		),
	);
	if ( is_singular( 'post' ) ) {
		$id      = get_queried_object_id();
		// wp_head runs before the loop, so point the author template tags at this post's writer.
		$GLOBALS['authordata'] = get_userdata( (int) get_post_field( 'post_author', $id ) ); // phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited
		$author  = function_exists( 'bst_author_data' ) ? bst_author_data() : array( 'name' => get_the_author_meta( 'display_name', (int) get_post_field( 'post_author', $id ) ), 'url' => '' );
		$article = array(
			'@type'            => 'BlogPosting',
			'@id'              => get_permalink( $id ) . '#article',
			'mainEntityOfPage' => get_permalink( $id ),
			'headline'         => wp_strip_all_tags( get_the_title( $id ) ),
			'datePublished'    => get_the_date( DATE_W3C, $id ),
			'dateModified'     => get_the_modified_date( DATE_W3C, $id ),
			'author'           => '' !== trim( (string) $author['name'] ) ? array_filter( array( '@type' => 'Person', 'name' => $author['name'], 'url' => $author['url'] ) ) : array( '@id' => home_url( '/#organization' ) ),
			'publisher'        => array( '@id' => home_url( '/#organization' ) ),
			'inLanguage'       => get_bloginfo( 'language' ),
		);
		$desc = bst_llms_excerpt( $id );
		if ( '' !== $desc ) {
			$article['description'] = $desc;
		}
		$thumb = get_the_post_thumbnail_url( $id, 'full' );
		if ( $thumb ) {
			$article['image'] = $thumb;
		}
		$graph[] = $article;
	}
	return (array) apply_filters( 'bst_schema_graph', $graph );
}

add_action(
	'wp_head',
	function () {
		if ( is_admin() || is_404() || is_search() || ! bst_seo_schema_enabled() ) {
			return;
		}
		if ( ! is_front_page() && ! is_home() && ! is_singular( 'post' ) ) {
			return;
		}
		$graph = bst_seo_schema_graph();
		if ( $graph ) {
			echo '<script type="application/ld+json">' . wp_json_encode( array( '@context' => 'https://schema.org', '@graph' => array_values( $graph ) ), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG ) . "</script>\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}
	},
	20
);

/* ------------------------------------------------------------------ H1 fallback. */

/** True when the theme template itself prints the H1 for the current singular view. */
function bst_seo_template_prints_h1() {
	if ( is_singular( 'post' ) ) {
		return '1' !== bst_post_option( 'hide_title' ) && ! is_page_template( 'templates/blank.php' );
	}
	return function_exists( 'bst_show_title' ) && bst_show_title();
}

add_filter(
	'the_content',
	function ( $content ) {
		$mode = bst_choice( bst_mod( 'page_h1_fallback' ), array( 'off', 'hidden', 'visible' ), 'off' );
		if ( 'off' === $mode || is_admin() || is_feed() || ! is_singular( array( 'page', 'post' ) ) || ! in_the_loop() || ! is_main_query() ) {
			return $content;
		}
		$id = get_queried_object_id();
		if ( ! $id || get_the_ID() !== $id || bst_seo_template_prints_h1() || preg_match( '/<h1[\s>]/i', (string) $content ) ) {
			return $content;
		}
		if ( ! (bool) apply_filters( 'bst_page_h1_fallback', true, $id, $mode ) ) {
			return $content;
		}
		$title = wp_kses_post( get_the_title( $id ) );
		if ( '' === trim( wp_strip_all_tags( $title ) ) ) {
			return $content;
		}
		$h1 = 'visible' === $mode
			? '<header class="bs-page-header bs-page-header--auto"><h1 class="bs-page-title">' . $title . '</h1></header>'
			: '<h1 class="screen-reader-text">' . $title . '</h1>';
		return $h1 . $content;
	},
	99
);

/* ------------------------------------------------------------------ Last updated. */

/** Modified date when the post was really updated (more than a day after publishing), else ''. */
function bst_seo_updated_html() {
	$published = (int) get_post_time( 'U', true );
	$modified  = (int) get_post_modified_time( 'U', true );
	if ( $modified - $published < DAY_IN_SECONDS ) {
		return '';
	}
	/* translators: %s: date the post was last updated */
	$label = sprintf( __( 'Updated %s', 'bigspy-ai-theme-wp' ), '<time datetime="' . esc_attr( get_the_modified_date( DATE_W3C ) ) . '">' . esc_html( get_the_modified_date() ) . '</time>' );
	return '<span class="bs-meta__updated">' . $label . '</span>';
}
