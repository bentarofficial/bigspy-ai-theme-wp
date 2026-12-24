<?php
/**
 * Template helpers: layout wrappers, title bar, breadcrumbs, post parts.
 *
 * @package BigspyTheme
 */

defined( 'ABSPATH' ) || exit;

/**
 * Open the content + sidebar layout.
 */
function bst_layout_open() {
	/** Full-width content above the page layout, such as the homepage hero. */
	do_action( 'bst_before_layout' );
	$sidebar = bst_sidebar_position();
	echo '<div class="bs-container bs-layout bs-layout--' . esc_attr( $sidebar ) . '"><div class="bs-layout__content">';
}

function bst_layout_close() {
	echo '</div>';
	$sidebar = bst_sidebar_position();
	if ( 'none' !== $sidebar ) {
		$id = bst_sidebar_id();
		$is_shop_sidebar = function_exists( 'is_woocommerce' ) && ! is_product() && ( is_shop() || is_product_taxonomy() );
		$sidebar_id      = $is_shop_sidebar ? 'bs-shop-sidebar' : 'bs-layout-sidebar';
		$defaults        = $is_shop_sidebar || is_active_sidebar( $id ) || ! function_exists( 'bst_sidebar_default_html' ) ? '' : bst_sidebar_default_html();
		$sidebar_class   = 'bs-layout__sidebar widget-area' . ( $is_shop_sidebar ? ' bs-shop-sidebar' : '' ) . ( '' !== $defaults ? ' bs-sidebar--defaults' : '' );
		echo '<aside id="' . esc_attr( $sidebar_id ) . '" class="' . esc_attr( $sidebar_class ) . '" aria-label="' . esc_attr( $is_shop_sidebar ? __( 'Product filters and shop widgets', 'bigspy-ai-theme-wp' ) : __( 'Sidebar', 'bigspy-ai-theme-wp' ) ) . '"' . ( $is_shop_sidebar ? ' tabindex="-1"' : '' ) . bst_sidebar_edit_attr( $id ) . '>';
		if ( is_active_sidebar( $id ) ) {
			dynamic_sidebar( $id );
		} elseif ( '' !== $defaults ) {
			echo $defaults; // phpcs:ignore WordPress.Security.EscapeOutput -- escaped while building.
		} elseif ( current_user_can( 'edit_theme_options' ) ) {
			echo '<p class="bs-header-hint"><a href="' . esc_url( admin_url( 'widgets.php' ) ) . '">' . esc_html__( 'Add widgets to this sidebar', 'bigspy-ai-theme-wp' ) . '</a></p>';
		}
		echo '</aside>';
	}
	echo '</div>';
}

/**
 * Title of the current view.
 */
function bst_get_title() {
	if ( function_exists( 'is_shop' ) && is_shop() ) {
		return woocommerce_page_title( false );
	}
	if ( is_home() ) {
		$page = (int) get_option( 'page_for_posts' );
		return $page ? get_the_title( $page ) : __( 'Blog', 'bigspy-ai-theme-wp' );
	}
	if ( is_search() ) {
		/* translators: %s: search query */
		return sprintf( __( 'Search results for “%s”', 'bigspy-ai-theme-wp' ), get_search_query() );
	}
	if ( is_404() ) {
		return __( 'Page not found', 'bigspy-ai-theme-wp' );
	}
	if ( is_archive() ) {
		return get_the_archive_title();
	}
	return get_the_title();
}

add_filter( 'get_the_archive_title_prefix', '__return_empty_string' );

/**
 * Whether the current view should print its title.
 */
function bst_show_title() {
	if ( is_front_page() && ! is_home() ) {
		$show = false;
	} elseif ( is_page_template( array( 'templates/full-width.php', 'templates/blank.php' ) ) ) {
		$show = false;
	} elseif ( is_page() && ! bst_mod( 'page_title_h1' ) && ! ( function_exists( 'is_woocommerce' ) && ( is_cart() || is_checkout() || is_account_page() ) ) ) {
		// Page names are only names: the H1 is whatever heading the user puts in the content (like the homepage).
		$show = false;
	} elseif ( function_exists( 'is_shop' ) && is_shop() && ! bst_mod( 'page_title_h1' ) && '' !== trim( (string) get_post_field( 'post_content', wc_get_page_id( 'shop' ) ) ) ) {
		// The shop page has its own content, so its heading block is the H1 (same rule as pages).
		$show = false;
	} elseif ( '1' === bst_post_option( 'hide_title' ) ) {
		$show = false;
	} else {
		$show = 'none' !== bst_mod( 'title_bar_style' );
	}
	return (bool) apply_filters( 'bst_show_title', $show );
}

/**
 * Full-width title bar printed above the layout ("bar" style).
 */
function bst_title_bar() {
	if ( 'bar' !== bst_mod( 'title_bar_style' ) || ( is_singular( 'post' ) ) || ( function_exists( 'is_product' ) && is_product() ) ) {
		return;
	}
	if ( ! bst_show_title() ) {
		bst_page_crumbs_only();
		return;
	}
	$above = bst_breadcrumb_above( 'bar' );
	echo bst_title_bar_open() . '<div class="bs-container bs-title-bar__inner">'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped in bst_title_bar_open().
	if ( $above ) {
		bst_breadcrumbs();
	}
	echo '<h1 class="bs-title-bar__title">' . wp_kses_post( bst_get_title() ) . '</h1>';
	bst_archive_description();
	if ( ! $above ) {
		bst_breadcrumbs();
	}
	echo '</div></div>';
}

/**
 * Simple in-content title ("simple" style).
 */
function bst_simple_title() {
	if ( 'simple' !== bst_mod( 'title_bar_style' ) ) {
		return;
	}
	if ( ! bst_show_title() ) {
		bst_page_crumbs_only();
		return;
	}
	$above = bst_breadcrumb_above( 'simple' );
	echo '<header class="bs-page-header">';
	if ( $above ) {
		bst_breadcrumbs();
	}
	echo '<h1 class="bs-page-title">' . wp_kses_post( bst_get_title() ) . '</h1>';
	bst_archive_description();
	if ( ! $above ) {
		bst_breadcrumbs();
	}
	echo '</header>';
}

/**
 * Pages whose H1 is a Heading block (the title is off) can still show the breadcrumb trail above the content.
 * Opt-in: Customizer > Page title & breadcrumbs. Never on the front page, the blank/full-width templates or
 * cart, checkout and account pages.
 */
function bst_page_crumbs_only() {
	if ( ! ( is_page() || ( function_exists( 'is_shop' ) && is_shop() ) ) || is_front_page() || ! bst_mod( 'breadcrumbs' ) || ! bst_mod( 'breadcrumbs_pages' ) || is_page_template( array( 'templates/full-width.php', 'templates/blank.php' ) ) || '1' === bst_post_option( 'hide_title' ) ) {
		return;
	}
	if ( function_exists( 'is_woocommerce' ) && ( is_cart() || is_checkout() || is_account_page() ) ) {
		return;
	}
	echo '<div class="bs-page-crumbs bs-container">';
	bst_breadcrumbs();
	echo '</div>';
}

function bst_archive_description() {
	if ( is_archive() && ! ( function_exists( 'is_shop' ) && is_shop() ) ) {
		$description = get_the_archive_description();
		if ( $description ) {
			echo '<div class="bs-archive-description">' . wp_kses_post( $description ) . '</div>';
		}
	}
}

/**
 * Breadcrumbs: uses Rank Math / Yoast / WooCommerce when available.
 */
function bst_breadcrumbs() {
	if ( ! bst_mod( 'breadcrumbs' ) || is_front_page() ) {
		return;
	}
	// An SEO plugin's breadcrumb module can be switched off and then prints nothing: fall back to the theme's own trail.
	if ( function_exists( 'rank_math_the_breadcrumbs' ) ) {
		ob_start();
		rank_math_the_breadcrumbs();
		$seo_trail = trim( ob_get_clean() );
		if ( '' !== $seo_trail ) {
			echo '<div class="bs-breadcrumbs">' . $seo_trail . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			return;
		}
	}
	if ( function_exists( 'yoast_breadcrumb' ) ) {
		$seo_trail = trim( (string) yoast_breadcrumb( '<div class="bs-breadcrumbs">', '</div>', false ) );
		if ( '' !== $seo_trail ) {
			echo $seo_trail; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			return;
		}
	}
	if ( function_exists( 'woocommerce_breadcrumb' ) && function_exists( 'is_woocommerce' ) && is_woocommerce() ) {
		woocommerce_breadcrumb( array( 'wrap_before' => '<nav class="bs-breadcrumbs" aria-label="' . esc_attr__( 'Breadcrumb', 'bigspy-ai-theme-wp' ) . '">', 'wrap_after' => '</nav>', 'delimiter' => '<span class="bs-breadcrumbs__sep" aria-hidden="true">' . esc_html( bst_breadcrumb_sep() ) . '</span>' ) );
		return;
	}

	$crumbs   = array( array( home_url( '/' ), __( 'Home', 'bigspy-ai-theme-wp' ) ) );
	$blog_url = get_option( 'page_for_posts' ) ? get_permalink( get_option( 'page_for_posts' ) ) : '';

	if ( is_singular( 'post' ) ) {
		if ( $blog_url ) {
			$crumbs[] = array( $blog_url, get_the_title( get_option( 'page_for_posts' ) ) );
		}
		$cats = get_the_category();
		if ( $cats ) {
			$crumbs[] = array( get_category_link( $cats[0] ), $cats[0]->name );
		}
		$crumbs[] = array( '', get_the_title() );
	} elseif ( is_page() ) {
		foreach ( array_reverse( get_post_ancestors( get_queried_object_id() ) ) as $ancestor ) {
			$crumbs[] = array( get_permalink( $ancestor ), get_the_title( $ancestor ) );
		}
		$crumbs[] = array( '', get_the_title() );
	} elseif ( is_singular() ) {
		$type = get_post_type_object( get_post_type() );
		if ( $type && $type->has_archive ) {
			$crumbs[] = array( get_post_type_archive_link( $type->name ), $type->labels->name );
		}
		$crumbs[] = array( '', get_the_title() );
	} else {
		if ( ( is_category() || is_tag() || is_author() || is_date() ) && $blog_url ) {
			$crumbs[] = array( $blog_url, get_the_title( get_option( 'page_for_posts' ) ) );
		}
		$crumbs[] = array( '', wp_strip_all_tags( bst_get_title() ) );
	}

	$items = array();
	foreach ( $crumbs as $crumb ) {
		$items[] = $crumb[0] ? '<a href="' . esc_url( $crumb[0] ) . '">' . esc_html( $crumb[1] ) . '</a>' : '<span aria-current="page">' . esc_html( $crumb[1] ) . '</span>';
	}
	echo '<nav class="bs-breadcrumbs" aria-label="' . esc_attr__( 'Breadcrumb', 'bigspy-ai-theme-wp' ) . '">' . implode( '<span class="bs-breadcrumbs__sep" aria-hidden="true">' . esc_html( bst_breadcrumb_sep() ) . '</span>', $items ) . '</nav>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
}

/**
 * Post meta line: category, date, author, comments.
 */
function bst_post_meta( $parts = array( 'date', 'author', 'comments' ) ) {
	$out = array();
	foreach ( $parts as $part ) {
		switch ( $part ) {
			case 'date':
				$out[] = '<time datetime="' . esc_attr( get_the_date( DATE_W3C ) ) . '">' . esc_html( get_the_date() ) . '</time>';
				break;
			case 'updated':
				$published = get_post_datetime();
				$modified  = get_post_datetime( null, 'modified' );
				if ( $published && $modified && $modified->format( 'Y-m-d' ) > $published->format( 'Y-m-d' ) ) {
					$time = '<time datetime="' . esc_attr( get_the_modified_date( DATE_W3C ) ) . '">' . esc_html( get_the_modified_date() ) . '</time>';
					/* translators: %s: last modification date. */
					$out[] = '<span class="bs-meta__updated">' . sprintf( esc_html__( 'Updated %s', 'bigspy-ai-theme-wp' ), $time ) . '</span>';
				}
				break;
			case 'author':
				$out[] = '<span class="bs-meta__author">' . esc_html( get_the_author() ) . '</span>';
				break;
			case 'category':
				$cats = get_the_category();
				if ( $cats ) {
					$out[] = '<a class="bs-meta__cat" href="' . esc_url( get_category_link( $cats[0] ) ) . '">' . esc_html( $cats[0]->name ) . '</a>';
				}
				break;
			case 'readtime':
				$words = str_word_count( wp_strip_all_tags( (string) get_post_field( 'post_content', get_the_ID() ) ) );
				/* translators: %s: minutes */
				$out[] = '<span class="bs-meta__time">' . esc_html( sprintf( __( '%s min read', 'bigspy-ai-theme-wp' ), max( 1, (int) ceil( $words / 220 ) ) ) ) . '</span>';
				break;
			case 'comments':
				if ( comments_open() && get_comments_number() ) {
					/* translators: %s: comment count */
					$out[] = '<span>' . esc_html( sprintf( _n( '%s comment', '%s comments', get_comments_number(), 'bigspy-ai-theme-wp' ), number_format_i18n( get_comments_number() ) ) ) . '</span>';
				}
				break;
		}
	}
	if ( $out ) {
		echo '<div class="bs-meta">' . implode( '<span class="bs-meta__sep" aria-hidden="true">•</span>', $out ) . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}
}

/**
 * Post card used by the blog archive, related posts and the Posts block.
 *
 * @param array $args Display options.
 */
function bst_post_card( $args = array() ) {
	$args = wp_parse_args(
		$args,
		array(
			'style'   => bst_mod( 'blog_card_style' ),
			'ratio'   => bst_mod( 'blog_image_ratio' ),
			'blog_image_fit' => bst_mod( 'blog_image_fit' ),
			'blog_image_position' => bst_mod( 'blog_image_position' ),
			'blog_image_fit_tablet' => bst_mod( 'blog_image_fit_tablet' ),
			'blog_image_fit_mobile' => bst_mod( 'blog_image_fit_mobile' ),
			'meta'    => bst_mod( 'blog_show_meta' ),
			'excerpt' => bst_mod( 'blog_show_excerpt' ),
			'more'    => bst_mod( 'blog_read_more' ),
			'heading' => 'h2',
			'show'        => null,
			'date_badge'  => false,
			'cat_badge'   => false,
			'excerpt_len' => 0,
			'more_style'  => 'link',
			'image'       => true,
		)
	);
	// The untouched default label follows the site language (the Posts block passes it as its own default).
	if ( 'Read more' === $args['more'] ) {
		$args['more'] = __( 'Read more', 'bigspy-ai-theme-wp' );
	}
	$heading = bst_choice( $args['heading'], array( 'h2', 'h3', 'h4', 'h5' ), 'h2' );
	?>
	<?php do_action( 'bst_before_post_card', $args ); ?>
	<article id="post-<?php the_ID(); ?>" <?php post_class( 'bs-card bs-card--' . sanitize_html_class( $args['style'] ) ); ?>>
		<?php if ( $args['image'] && has_post_thumbnail() ) : ?>
			<?php
			// Start with an uncropped source. CSS cannot restore pixels lost in bst-card.
			$fits     = array( 'contain', 'cover', 'scale-down' );
			$fit      = bst_choice( $args['blog_image_fit'], array_merge( $fits, array( 'legacy' ) ), 'contain' );
			$legacy   = 'legacy' === $fit;
			$desktop  = $legacy ? 'cover' : $fit;
			$tablet   = bst_choice( $args['blog_image_fit_tablet'], $fits, $desktop );
			$mobile   = bst_choice( $args['blog_image_fit_mobile'], $fits, $tablet );
			$position = bst_choice( $args['blog_image_position'], array( 'left top', 'center top', 'right top', 'left center', 'center', 'right center', 'left bottom', 'center bottom', 'right bottom' ), 'center' );
			$vars     = "--bs-fit:{$desktop};--bs-fit-tablet:{$tablet};--bs-fit-mobile:{$mobile};--bs-image-position:{$position}";
			foreach ( array( 'desktop' => $desktop, 'tablet' => $tablet, 'mobile' => $mobile ) as $device => $mode ) {
				$vars .= ';--bs-zoom-' . $device . ':' . ( 'cover' === $mode ? 'scale(1.05)' : 'none' );
			}
			$size     = $legacy ? 'bst-card' : 'medium_large';
			?>
			<a style="<?php echo esc_attr( $vars ); ?>" class="bs-card__media bs-ratio bs-ratio--<?php echo esc_attr( $args['ratio'] ); ?>" href="<?php the_permalink(); ?>" tabindex="-1" aria-hidden="true">
				<?php the_post_thumbnail( $size, array( 'alt' => '' ) ); ?>
				<?php if ( $args['date_badge'] ) : ?>
					<span class="bs-card__date-badge"><b><?php echo esc_html( get_the_date( 'd' ) ); ?></b><?php echo esc_html( get_the_date( 'M' ) ); ?></span>
				<?php endif; ?>
				<?php
				if ( $args['cat_badge'] ) {
					$bst_cats = get_the_category();
					if ( $bst_cats ) {
						echo '<span class="bs-card__cat-badge">' . esc_html( $bst_cats[0]->name ) . '</span>';
					}
				}
				?>
			</a>
		<?php endif; ?>
		<div class="bs-card__body">
			<?php
			if ( is_array( $args['show'] ) ) {
				if ( $args['show'] ) {
					bst_post_meta( $args['show'] );
				}
			} elseif ( $args['meta'] ) {
				bst_post_meta( array( 'category', 'date' ) );
			}
			printf( '<%1$s class="bs-card__title"><a href="%2$s">%3$s</a></%1$s>', esc_html( $heading ), esc_url( get_permalink() ), esc_html( get_the_title() ) );
			if ( $args['excerpt'] ) {
				$bst_excerpt = $args['excerpt_len'] ? wp_trim_words( get_the_excerpt(), (int) $args['excerpt_len'], '&hellip;' ) : get_the_excerpt();
				echo '<div class="bs-card__excerpt">' . wp_kses_post( wpautop( $bst_excerpt ) ) . '</div>';
			}
			if ( $args['more'] && 'none' !== $args['more_style'] ) {
				echo '<a class="bs-card__more' . ( 'button' === $args['more_style'] ? ' bs-card__more--button' : '' ) . '" href="' . esc_url( get_permalink() ) . '">' . esc_html( $args['more'] ) . bst_icon( 'arrow-right', 16 ) . '<span class="screen-reader-text"> ' . esc_html( get_the_title() ) . '</span></a>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			}
			?>
		</div>
	</article>
	<?php
	do_action( 'bst_after_post_card', $args );
}

function bst_pagination() {
	the_posts_pagination(
		array(
			'mid_size'  => 1,
			'prev_text' => bst_icon( 'chevron-left', 18 ) . '<span class="screen-reader-text">' . __( 'Previous', 'bigspy-ai-theme-wp' ) . '</span>',
			'next_text' => '<span class="screen-reader-text">' . __( 'Next', 'bigspy-ai-theme-wp' ) . '</span>' . bst_icon( 'chevron-right', 18 ),
			'class'     => 'bs-pagination',
		)
	);
}

/**
 * @param string $where 'bottom' (template call), 'top' or 'float' (G-208 positions).
 */
function bst_share_buttons( $where = 'bottom' ) {
	if ( ! bst_mod( 'single_share' ) ) {
		return;
	}
	$position = function_exists( 'bst_share_position' ) ? bst_share_position() : 'bottom';
	if ( 'bottom' === $where && ! in_array( $position, array( 'bottom', 'both' ), true ) ) {
		return;
	}
	$links = function_exists( 'bst_share_links' ) ? bst_share_links() : array();
	$style = bst_choice( (string) get_theme_mod( 'share_style', 'default' ), array( 'default', 'round', 'brand' ), 'default' );
	echo '<div class="bs-share bs-share--' . esc_attr( $style ) . ' bs-share--at-' . esc_attr( $where ) . '"><span class="bs-share__label">' . esc_html__( 'Share:', 'bigspy-ai-theme-wp' ) . '</span>';
	foreach ( $links as $network => $link ) {
		if ( 'copy' === $network ) {
			echo '<button type="button" class="bs-share__link bs-share__copy" data-bs-copy="' . esc_attr( $link ) . '" aria-label="' . esc_attr__( 'Copy link', 'bigspy-ai-theme-wp' ) . '">' . bst_icon( 'check', 16 ) . '<span>' . esc_html__( 'Copy link', 'bigspy-ai-theme-wp' ) . '</span></button>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			continue;
		}
		$icon = bst_icon( $network, 16 );
		echo '<a class="bs-share__link bs-share__link--' . esc_attr( $network ) . '" href="' . esc_url( $link, array( 'https', 'mailto' ) ) . '" target="_blank" rel="noopener nofollow" aria-label="' . esc_attr( ucfirst( $network ) ) . '">' . ( $icon ? $icon : '<span class="bs-share__text">' . esc_html( ucfirst( $network ) ) . '</span>' ) . '</a>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}
	echo '</div>';
}

function bst_author_box() {
	if ( ! bst_mod( 'single_author_box' ) ) {
		return;
	}
	$author = bst_author_data();
	if ( '' === $author['name'] ) {
		return;
	}
	$label = trim( (string) bst_mod( 'author_box_title' ) );
	$style = bst_choice( (string) bst_mod( 'author_box_style' ), array( 'card', 'bordered', 'accent' ), 'card' );
	$rel   = bst_author_custom_mode() ? ' rel="author noopener"' : ' rel="author"';
	?>
	<section class="bs-author-box bs-author-box--<?php echo esc_attr( $style ); ?>">
		<?php echo $author['avatar']; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped in bst_author_data(). ?>
		<div class="bs-author-box__body">
			<span class="bs-author-box__label"><?php echo esc_html( '' !== $label ? $label : __( 'Written by', 'bigspy-ai-theme-wp' ) ); ?></span>
			<h2 class="bs-author-box__name"><a href="<?php echo esc_url( $author['url'] ); ?>"<?php echo $rel; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>><?php echo esc_html( $author['name'] ); ?></a></h2>
			<?php if ( $author['bio'] ) : ?>
				<div class="bs-author-box__bio"><?php echo wp_kses_post( wpautop( $author['bio'] ) ); ?></div>
			<?php endif; ?>
		</div>
	</section>
	<?php
}

function bst_related_posts() {
	if ( ! bst_mod( 'single_related' ) ) {
		return;
	}
	$query = new WP_Query( bst_related_query_args() );
	if ( ! $query->have_posts() ) {
		return;
	}
	$title = trim( (string) bst_mod( 'single_related_title' ) );
	echo '<section class="bs-related"><h2 class="bs-related__title">' . esc_html( '' !== $title ? $title : __( 'Related posts', 'bigspy-ai-theme-wp' ) ) . '</h2><div class="bs-grid" style="--bs-cols:' . (int) bst_choice( (string) bst_mod( 'single_related_cols' ), array( '2', '3', '4' ), '3' ) . '">';
	while ( $query->have_posts() ) {
		$query->the_post();
		bst_post_card( array( 'excerpt' => false, 'more' => '', 'heading' => 'h3' ) );
	}
	echo '</div></section>';
	wp_reset_postdata();
}
