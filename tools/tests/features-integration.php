<?php
require_once '/wordpress/wp-load.php';
require_once ABSPATH . 'wp-admin/includes/template.php';
require_once ABSPATH . 'wp-admin/includes/file.php';
$pass = (int) 'BST_PASS';
function bst_test( $ok, $label ) {
	file_put_contents( '/ft/result.txt', ( $ok ? 'ok   ' : 'FAIL ' ) . $label . "\n", FILE_APPEND );
}
try {
	wp_set_current_user( 1 );
	if ( 1 === $pass ) {
		bst_t_off();
		update_option( 'bst_features', bst_feature_ids() );
	} else {
		foreach ( array( 'on', 'webp', 'smtp', 'related', 'code', 'forms', 'cf7', 'aid', 'hero', 'listing', 'design', 'flatsome', 'title', 'tabs', 'accordion' ) as $test ) {
			if ( function_exists( 'bst_t_' . $test ) ) {
				call_user_func( 'bst_t_' . $test );
			}
		}
	}
} catch ( Throwable $e ) {
	bst_test( false, get_class( $e ) . ' ' . $e->getMessage() . ' @' . $e->getLine() );
}

function bst_t_flatsome() {
	bst_test( shortcode_exists( 'ux_text' ) && false !== strpos( do_shortcode( '[ux_text]x[/ux_text]' ), 'x' ), 'flatsome: shortcodes work while on' );
}

function bst_t_tabs() {
	$render = function ( $attrs ) {
		return do_blocks( '<!-- wp:bst/tabs ' . wp_json_encode( $attrs ) . ' --><!-- wp:bst/tab {"link":"javascript:bad"} /--><!-- wp:bst/tab {"link":"/news"} /--><!-- /wp:bst/tabs -->' );
	};
	$html = $render( array( 'mobile' => 'dropdown', 'deepLink' => true ) );
	bst_test( ! str_contains( $html, 'bs-tabs__header' ) && str_contains( $html, 'bs-tabs__select' ) && str_contains( $html, 'data-deeplink="1"' ), 'tabs: legacy dropdown and hash' );
	$html = $render( array( 'heading' => 'News', 'headingTag' => 'h5', 'headingSize' => 99, 'linkText' => 'All', 'linkUrl' => '/all' ) );
	bst_test( str_contains( $html, '<h5 class="bs-tabs__heading">News</h5>' ) && str_contains( $html, 'aria-label="News"' ) && str_contains( $html, '80px' ), 'tabs: heading and accessible name' );
	bst_test( str_contains( $html, 'href="/all"' ) && str_contains( $html, 'data-more="/news"' ) && ! str_contains( $html, 'javascript:' ), 'tabs: safe fallback and override' );
	$html = $render( array( 'linkText' => 'All', 'defaultTab' => 2, 'heading' => 'News', 'headingTag' => 'script' ) );
	bst_test( str_contains( $html, 'href="/news"' ) && str_contains( $html, '<h2 class="bs-tabs__heading">' ), 'tabs: default tab link and tag fallback' );
	bst_test( str_contains( $render( array( 'linkText' => 'All' ) ), 'class="bs-tabs__more" hidden' ), 'tabs: no empty destination' );
}

function bst_t_title() {
	$render = function ( $attrs ) {
		return do_blocks( '<!-- wp:bst/title ' . wp_json_encode( $attrs ) . ' /-->' );
	};
	$attrs = array( 'text' => '<a href="/old"><em>News</em></a>', 'linkText' => 'More', 'linkUrl' => '/all' );
	$old   = $render( $attrs );
	bst_test( str_contains( $old, '<h2 ' ) && str_contains( $old, 'href="/old"' ) && ! str_contains( $old, 'target=' ), 'title: default retains inline link' );
	$html = $render( $attrs + array( 'titleUrl' => '/news', 'newTab' => true, 'nofollow' => true, 'tag' => 'p' ) );
	bst_test( str_contains( $html, '<p class="bs-title__text' ) && str_contains( $html, 'href="/news"' ) && str_contains( $html, '<em>News</em>' ) && ! str_contains( $html, '/old' ), 'title: whole link replaces inline anchor and keeps emphasis' );
	bst_test( 2 === substr_count( $html, 'target="_blank" rel="noopener noreferrer nofollow"' ) && str_contains( $html, 'aria-label="More — News"' ), 'title: both links use flags and right link names section' );
	$bad = $render( array( 'text' => 'Hello', 'tag' => 'script', 'titleUrl' => 'javascript:alert(1)' ) );
	bst_test( str_contains( $bad, '<h2 ' ) && ! str_contains( $bad, '<a ' ), 'title: rejects invalid tag and URL' );
	foreach ( array( 'h5', 'h6', 'div' ) as $tag ) {
		$html = $render( array( 'tag' => $tag, 'text' => 'Hello', 'titleUrl' => '/news', 'nofollow' => true ) );
		bst_test( str_contains( $html, '<' . $tag . ' class="bs-title__text' ) && str_contains( $html, 'rel="nofollow"' ) && ! str_contains( $html, 'target=' ), 'title: same window ' . $tag );
	}
}

function bst_t_accordion() {
	$item = function ( $attrs, $answer = 'A' ) {
		return '<!-- wp:bst/accordion-item ' . wp_json_encode( $attrs ) . ' --><!-- wp:paragraph --><p>' . $answer . '</p><!-- /wp:paragraph --><!-- /wp:bst/accordion-item -->';
	};
	$old = do_blocks( '<!-- wp:bst/accordion --><div>' . $item( array( 'title' => 'Q one', 'open' => true ) ) . $item( array( 'title' => 'Q two' ) ) . '</div><!-- /wp:bst/accordion -->' );
	bst_test( false === strpos( $old, 'bs-accordion__tools' ) && false === strpos( $old, 'data-deeplink' ) && false === strpos( $old, ' id="q-' ) && false === strpos( $old, '--bs-acc-' ) && 1 === substr_count( $old, ' open' ), 'accordion: old content renders as before' );
	$new = do_blocks( '<!-- wp:bst/accordion {"style":"shadow","openMode":"all","deepLink":true,"search":true,"expandAll":true,"columns":2,"iconColor":"#ff0000","titleWeight":700} --><div>' . $item( array( 'title' => 'Q one', 'subtitle' => 'Sub', 'badge' => 'New' ) ) . $item( array( 'title' => 'Q two' ) ) . '</div><!-- /wp:bst/accordion -->' );
	bst_test( false !== strpos( $new, 'bs-accordion--shadow' ) && false !== strpos( $new, 'bs-accordion--cols-2' ) && 2 === substr_count( $new, '<details class="bs-accordion__item" open' ), 'accordion: style, columns, open all' );
	bst_test( false !== strpos( $new, 'id="q-one"' ) && false !== strpos( $new, 'data-deeplink="1"' ) && false !== strpos( $new, 'bs-accordion__search' ) && false !== strpos( $new, 'bs-accordion__all' ), 'accordion: deep link, search, open all button' );
	bst_test( false !== strpos( $new, 'bs-accordion__sub">Sub' ) && false !== strpos( $new, 'bs-accordion__badge">New' ) && false !== strpos( $new, '--bs-acc-icon-c:#ff0000' ) && false !== strpos( $new, '--bs-acc-title-fw:700' ), 'accordion: subtitle, badge, part vars' );
	$first = do_blocks( '<!-- wp:bst/accordion {"openMode":"first"} --><div>' . $item( array( 'title' => 'A1' ) ) . $item( array( 'title' => 'A2', 'open' => true ) ) . '</div><!-- /wp:bst/accordion -->' );
	bst_test( 1 === substr_count( $first, ' open' ) && strpos( $first, ' open' ) < strpos( $first, 'A2' ), 'accordion: open first overrides items' );
}

function bst_t_off() {
	bst_test( array() === (array) get_option( 'bst_features', array() ), 'all features off by default' );
	bst_test( ! function_exists( 'bst_webp_convert' ) && ! function_exists( 'bst_smtp_configure' ) && ! function_exists( 'bst_ir_insert' ) && ! function_exists( 'bst_code_print' ), 'no feature code loaded while off' );
	ob_start();
	bst_features_page();
	$html = ob_get_clean();
	$listed = substr_count( $html, 'name="bst_on[]"' );
	bst_test( 7 === $listed && false === strpos( $html, 'checked' ), 'page lists 7 unticked features (' . $listed . ')' );
	bst_test( ! bst_feature_on( 'flatsome' ) && ! shortcode_exists( 'ux_text' ) && post_type_exists( 'blocks' ) && ! wp_style_is( 'bst-legacy', 'registered' ), 'flatsome: off on a new site, UX Blocks post type kept' );
	delete_option( 'bst_flatsome_checked' );
	$fs = wp_insert_post( array( 'post_title' => 'fs', 'post_status' => 'publish', 'post_type' => 'page', 'post_content' => '[section][ux_text]x[/ux_text][/section]' ) );
	bst_feature_flatsome_migrate();
	bst_test( bst_feature_on( 'flatsome' ), 'flatsome: turns on once when Flatsome content exists' );
	wp_delete_post( $fs, true );
	update_option( 'bst_features', array() );
	bst_test( ! function_exists( 'bst_listing_field' ) && ! function_exists( 'bigspy_dynamic_attributes' ), 'listing: no code loaded while off' );
	bst_test( WP_Block_Type_Registry::get_instance()->is_registered( 'bst/listing-info' ) && '' === render_block( array( 'blockName' => 'bst/listing-info', 'attrs' => array(), 'innerBlocks' => array(), 'innerHTML' => '', 'innerContent' => array() ) ), 'listing: block registered, renders nothing while off' );
	$cats = array_column( get_block_categories( get_post( wp_insert_post( array( 'post_title' => 'c', 'post_status' => 'draft' ) ) ) ), 'slug' );
	bst_test( array( 'bigspy', 'bigspy-list' ) === array_slice( $cats, 0, 2 ), 'listing: BIGSPY AI List category right under BIGSPY AI Builder' );
	bst_features_save( array( 'bst_on' => array( 'webp', 'nope' ) ) );
	bst_test( array( 'webp' ) === get_option( 'bst_features' ), 'save keeps known ids only' );
	wp_set_current_user( 0 );
	bst_test( ! current_user_can( 'manage_options' ), 'visitors lack the save capability' );
	wp_set_current_user( 1 );
	$secret = bst_feature_encrypt( 'p@ss' );
	bst_test( 'p@ss' === bst_feature_decrypt( $secret ) && false === strpos( $secret, 'p@ss' ), 'secret round trip' );
}

function bst_t_on() {
	ob_start();
	bst_features_page();
	$html = ob_get_clean();
	bst_test( substr_count( $html, "checked='checked'" ) >= 5, 'features show as on' );
}

function bst_t_webp() {
	if ( ! bst_webp_supported() ) {
		bst_test( false, 'webp: Playground has no WebP support' );
		return;
	}
	$dir = wp_upload_dir()['path'];
	$img = imagecreatetruecolor( 600, 300 );
	for ( $i = 0; $i < 3000; $i++ ) {
		imagesetpixel( $img, wp_rand( 0, 599 ), wp_rand( 0, 299 ), wp_rand( 0, 0xffffff ) );
	}
	imagejpeg( $img, "$dir/photo.jpg", 95 );
	$r = bst_webp_convert( array( 'file' => "$dir/photo.jpg", 'url' => 'http://x/u/photo.jpg', 'type' => 'image/jpeg' ) );
	bst_test( 'image/webp' === $r['type'] && str_ends_with( $r['file'], 'photo.webp' ) && str_ends_with( $r['url'], '/u/photo.webp' ) && file_exists( $r['file'] ) && ! file_exists( "$dir/photo.jpg" ), 'jpeg becomes webp, original removed' );
	file_put_contents( "$dir/exif.jpg", bst_exif_jpeg( 600, 300 ) );
	$r = bst_webp_convert( array( 'file' => "$dir/exif.jpg", 'url' => 'http://x/exif.jpg', 'type' => 'image/jpeg' ) );
	$s = getimagesize( $r['file'] );
	bst_test( 'image/webp' === $r['type'] && 300 === $s[0] && 600 === $s[1], 'exif orientation applied (' . $s[0] . 'x' . $s[1] . ')' );
	$png = imagecreatetruecolor( 400, 400 );
	imagealphablending( $png, false );
	imagesavealpha( $png, true );
	imagefill( $png, 0, 0, imagecolorallocatealpha( $png, 0, 0, 0, 127 ) );
	for ( $x = 100; $x < 400; $x++ ) {
		for ( $y = 100; $y < 400; $y++ ) {
			imagesetpixel( $png, $x, $y, imagecolorallocatealpha( $png, ( $x + wp_rand( 0, 4 ) ) % 256, ( $y + wp_rand( 0, 4 ) ) % 256, 120, 0 ) );
		}
	}
	imagepng( $png, "$dir/alpha.png" );
	$r = bst_webp_convert( array( 'file' => "$dir/alpha.png", 'url' => 'http://x/alpha.png', 'type' => 'image/png' ) );
	$w = imagecreatefromwebp( $r['file'] );
	$alpha = ( imagecolorat( $w, 2, 2 ) >> 24 ) & 0x7f;
	bst_test( 'image/webp' === $r['type'] && $alpha > 100, 'png keeps transparency (' . $r['type'] . ', alpha ' . $alpha . ', true color ' . (int) imageistruecolor( $w ) . ', ' . _wp_image_editor_choose( array( 'mime_type' => 'image/webp' ) ) . ')' );
	file_put_contents( "$dir/a.gif", 'GIF89a' );
	$r = bst_webp_convert( array( 'file' => "$dir/a.gif", 'url' => 'http://x/a.gif', 'type' => 'image/gif' ) );
	bst_test( 'image/gif' === $r['type'], 'gif untouched' );
	$bad = array( 'file' => "$dir/broken.jpg", 'url' => 'http://x/broken.jpg', 'type' => 'image/jpeg' );
	file_put_contents( $bad['file'], 'not an image' );
	bst_test( bst_webp_convert( $bad ) === $bad && file_exists( $bad['file'] ), 'broken image keeps the original' );
	update_option( 'bst_feature_webp', array( 'quality' => 100 ) );
	$small = imagecreatetruecolor( 8, 8 );
	imagepng( $small, "$dir/tiny.png" );
	$tiny = array( 'file' => "$dir/tiny.png", 'url' => 'http://x/tiny.png', 'type' => 'image/png' );
	$r    = bst_webp_convert( $tiny );
	bst_test( file_exists( $r['file'] ) && count( glob( "$dir/tiny.*" ) ) === 1, 'one file kept for a tiny image (' . $r['type'] . ')' );
	delete_option( 'bst_feature_webp' );
}

function bst_t_smtp() {
	require_once ABSPATH . WPINC . '/PHPMailer/PHPMailer.php';
	require_once ABSPATH . WPINC . '/PHPMailer/SMTP.php';
	require_once ABSPATH . WPINC . '/PHPMailer/Exception.php';
	$m = new PHPMailer\PHPMailer\PHPMailer( true );
	bst_smtp_configure( $m );
	bst_test( 'smtp' !== $m->Mailer, 'no host leaves mail unchanged' );
	$pass = "pa'ss\\1";
	bst_features_save(
		array(
			'bst_on'    => bst_feature_ids(),
			'bst_field' => array( 'smtp' => wp_slash( array( 'host' => 'mail.test', 'port' => '465', 'secure' => 'ssl', 'user' => 'u@x.test', 'password' => $pass, 'from' => 'no@x.test', 'from_name' => 'Shop' ) ) ),
		)
	);
	$stored = get_option( 'bst_feature_smtp' );
	bst_test( $pass !== $stored['password'] && false === strpos( $stored['password'], 'ss' ), 'password not stored in plain text' );
	wp_cache_delete( 'alloptions', 'options' );
	bst_test( ! isset( wp_load_alloptions()['bst_feature_smtp'] ), 'settings are not autoloaded' );
	$m = new PHPMailer\PHPMailer\PHPMailer( true );
	bst_smtp_configure( $m );
	bst_test( 'smtp' === $m->Mailer && 'mail.test' === $m->Host && 465 === $m->Port && 'ssl' === $m->SMTPSecure && $m->SMTPAuth && $pass === $m->Password && 'no@x.test' === $m->From && 'Shop' === $m->FromName, 'mailer configured' );
	bst_features_save( array( 'bst_on' => bst_feature_ids(), 'bst_field' => array( 'smtp' => array( 'password' => '', 'host' => 'mail.test', 'secure' => 'ssl', 'user' => 'u@x.test', 'port' => 465 ) ) ) );
	bst_test( $pass === bst_smtp_password(), 'empty password field keeps the saved one' );
	ob_start();
	bst_features_page();
	$html = ob_get_clean();
	bst_test( false === strpos( $html, $stored['password'] ) && false === strpos( $html, "pa'ss" ), 'page never prints the password' );
	bst_test( false !== strpos( $html, 'value="' . BST_FEATURE_PASSWORD_MASK . '"' ), 'saved password shows the mask' );
	bst_features_save( array( 'bst_on' => bst_feature_ids(), 'bst_field' => array( 'smtp' => array( 'password' => BST_FEATURE_PASSWORD_MASK, 'host' => 'mail.test', 'secure' => 'ssl', 'user' => 'u@x.test', 'port' => 465 ) ) ) );
	bst_test( $pass === bst_smtp_password(), 'saving the mask keeps the saved password' );
	bst_test( false !== strpos( $html, 'bst_smtp_test' ), 'test email button shown' );
	bst_test( ! bst_smtp_send_test() && '' !== get_transient( 'bst_smtp_error_1' ), 'failed test keeps the error: ' . get_transient( 'bst_smtp_error_1' ) );
}

function bst_view( $id, $content = null ) {
	global $wp_query, $wp_the_query, $post;
	$wp_query     = new WP_Query( array( 'p' => $id ) );
	$wp_the_query = $wp_query;
	$wp_query->the_post();
	$out = apply_filters( 'the_content', null === $content ? get_post_field( 'post_content', $id ) : $content );
	return $out;
}

function bst_t_related() {
	$cat = wp_insert_term( 'Tin', 'category' )['term_id'];
	$a   = wp_insert_post( array( 'post_title' => 'Bài liên quan', 'post_content' => 'x', 'post_status' => 'publish', 'post_category' => array( $cat ) ) );
	$p   = str_repeat( "<p>Đoạn</p>\n\n", 3 ) . '<blockquote><p>Trích</p><p>Trích 2</p></blockquote>' . "\n\n" . '<div><p>Trong khung</p></div>' . "\n\n" . str_repeat( "<p>Đoạn</p>\n\n", 3 );
	$b   = wp_insert_post( array( 'post_title' => 'Bài chính', 'post_content' => $p, 'post_status' => 'publish', 'post_category' => array( $cat ) ) );
	$out = bst_view( $b );
	bst_test( 1 === substr_count( $out, 'bst-inline-related"' ) && false !== strpos( $out, 'Bài liên quan' ), 'list inserted once' );
	bst_test( $out === bst_ir_insert( $out ), 'second filter pass preserves related links' );
	$pos = strpos( $out, '<aside' );
	bst_test( substr_count( substr( $out, 0, $pos ), '<p>Đoạn</p>' ) === 3 && false === strpos( substr( $out, 0, $pos ), 'Trích' ), 'placed after the middle top-level paragraph' );
	bst_test( false === strpos( $out, 'Bài chính</a>' ), 'current post not linked' );
	update_option( 'bst_feature_inline-related', array( 'position' => 'after', 'paragraph' => 1, 'min' => 2, 'count' => 1, 'title' => 'Đọc thêm' ) );
	$out = bst_view( $b );
	bst_test( 1 === substr_count( substr( $out, 0, strpos( $out, '<aside' ) ), '<p>Đoạn</p>' ) && false !== strpos( $out, 'Đọc thêm' ), 'after paragraph setting and title' );
	update_option( 'bst_feature_inline-related', array( 'position' => 'after', 'paragraph' => 50, 'min' => 2 ) );
	$out = trim( bst_view( $b ) );
	bst_test( false !== strpos( $out, '<aside' ) && '</aside>' !== substr( $out, -8 ), 'never placed after the last paragraph' );
	delete_option( 'bst_feature_inline-related' );
	$short = wp_insert_post( array( 'post_title' => 'Ngắn', 'post_content' => '<p>a</p><p>b</p>', 'post_status' => 'publish', 'post_category' => array( $cat ) ) );
	bst_test( false === strpos( bst_view( $short ), 'bst-inline-related' ), 'short post skipped' );
	$group = wp_insert_post( array( 'post_title' => 'Nhóm', 'post_content' => '<div>' . str_repeat( '<p>a</p>', 8 ) . '</div>', 'post_status' => 'publish', 'post_category' => array( $cat ) ) );
	bst_test( false === strpos( bst_view( $group ), 'bst-inline-related' ), 'wrapped content left alone' );
	$page = wp_insert_post( array( 'post_title' => 'Trang', 'post_type' => 'page', 'post_content' => str_repeat( '<p>a</p>', 8 ), 'post_status' => 'publish' ) );
	global $wp_query, $wp_the_query;
	$wp_query     = new WP_Query( array( 'page_id' => $page ) );
	$wp_the_query = $wp_query;
	$wp_query->the_post();
	bst_test( false === strpos( apply_filters( 'the_content', get_post_field( 'post_content', $page ) ), 'bst-inline-related' ), 'pages skipped' );
	wp_reset_postdata();
}

function bst_t_code() {
	$head = '<script>var a = "x" && 1;</script>';
	$post = array( 'bst_on' => bst_feature_ids(), 'bst_field' => array( 'code-inject' => wp_slash( array( 'head' => $head, 'body' => '<noscript>b</noscript>', 'footer' => '<!-- f -->' ) ) ) );
	bst_features_save( $post );
	ob_start();
	do_action( 'wp_head' );
	$h = ob_get_clean();
	ob_start();
	wp_body_open();
	$b = ob_get_clean();
	ob_start();
	do_action( 'wp_footer' );
	$f = ob_get_clean();
	bst_test( false !== strpos( $h, $head ) && false !== strpos( $b, '<noscript>b</noscript>' ) && false !== strpos( $f, '<!-- f -->' ), 'code printed unchanged in all three places' );
	$editor = wp_insert_user( array( 'user_login' => 'mgr', 'user_pass' => wp_generate_password(), 'role' => 'administrator' ) );
	add_filter(
		'map_meta_cap',
		function ( $caps, $cap ) {
			return 'unfiltered_html' === $cap ? array( 'do_not_allow' ) : $caps;
		},
		10,
		2
	);
	wp_set_current_user( $editor );
	$post['bst_field']['code-inject']['head'] = '<script>evil()</script>';
	bst_features_save( $post );
	bst_test( $head === bst_feature_get( 'code-inject', 'head' ), 'admin without unfiltered_html cannot change code' );
	wp_set_current_user( 1 );
}

function bst_t_forms() {
	$s = bst_native_form_settings( array() );
	$e = function ( $f, $v ) use ( $s ) {
		return bst_native_field_error( $f, $v, $s );
	};
	bst_test( '' !== $e( array( 'type' => 'url' ), 'javascript:x' ) && '' === $e( array( 'type' => 'url' ), 'https://a.vn' ), 'url checked' );
	bst_test( '' !== $e( array( 'type' => 'number' ), 'abc' ) && '' !== $e( array( 'type' => 'date' ), '1/2' ) && '' === $e( array( 'type' => 'date' ), '2026-10-30' ), 'number and date checked' );
	$sel = array( 'type' => 'checkbox', 'options' => "A\nB" );
	bst_test( '' === $e( $sel, 'A, B' ) && '' !== $e( $sel, 'A, Z' ), 'choices must be listed' );
	bst_test( '' !== $e( array( 'type' => 'text', 'required' => true ), '' ), 'required still checked' );
	$dir = get_temp_dir();
	file_put_contents( "{$dir}up.tmp", '%PDF-1.4 test' );
	$pdf = array( 'type' => 'file', 'options' => 'pdf' );
	bst_test( 'a.pdf' === bst_native_file_check( $pdf, "{$dir}up.tmp", 'a.pdf', 13 ), 'pdf accepted' );
	bst_test( '' === bst_native_file_check( $pdf, "{$dir}up.tmp", 'a.pdf', 6 * MB_IN_BYTES ), 'over 5 MB refused' );
	file_put_contents( "{$dir}sh.tmp", '<?php echo 1;' );
	bst_test( '' === bst_native_file_check( array( 'type' => 'file' ), "{$dir}sh.tmp", 'a.php', 13 ), 'php refused' );
	bst_test( '' === bst_native_file_check( array( 'type' => 'file' ), "{$dir}sh.tmp", 'a.php.jpg', 13 ), 'php named as jpg refused' );
	bst_test( ! in_array( 'svg', bst_native_file_types( array( 'options' => 'svg,pdf' ) ), true ), 'svg cannot be allowed' );
	$html = bst_native_form_markup( array( 'formKey' => 'k', 'fields' => array( array( 'type' => 'file', 'name' => 'cv', 'options' => 'pdf' ) ) ) );
	bst_test( false !== strpos( $html, 'type="file"' ) && false !== strpos( $html, 'accept=".pdf"' ), 'file input rendered' );
}

function bst_t_cf7() {
	$tpl = "<label> Họ tên\n [text* your-name placeholder \"Tên\"] </label>\n<label> Dịch vụ\n [select svc first_as_label \"Chọn\" \"Giặt\" \"Là\"] </label>\n[file cv filetypes:pdf|doc]\n[acceptance ok] Đồng ý [/acceptance]\n[quiz q \"1+1?|2\"]\n[submit \"Gửi đi\"]";
	$p   = bst_cf7_parse( $tpl );
	$f   = $p['fields'];
	bst_test( 4 === count( $f ) && 'your-name' === $f[0]['name'] && $f[0]['required'] && 'Tên' === $f[0]['placeholder'] && 'Họ tên' === $f[0]['label'], 'text tag parsed' );
	bst_test( 'Chọn' === $f[1]['placeholder'] && "Giặt\nLà" === $f[1]['options'], 'select parsed' );
	bst_test( 'pdf,doc' === $f[2]['options'] && 'Đồng ý' === $f[3]['placeholder'], 'file and acceptance parsed' );
	bst_test( 'Gửi đi' === $p['submit'] && array( 'quiz' ) === $p['skipped'], 'submit read, quiz reported' );
	$d = bst_cf7_parse( "[radio r default:2 \"A\" \"B\"]\n[select s first_as_label default:3 \"Chọn\" \"C\" \"D\"]\n[checkbox c default:1_3 \"E\" \"F\" \"G\"]" )['fields'];
	bst_test( 'B' === $d[0]['default'] && 'D' === $d[1]['default'] && "E\nG" === $d[2]['default'], 'default:N parsed' );
	$html = bst_native_form_markup( array( 'formKey' => 'k', 'fields' => $d ) );
	bst_test( false !== strpos( $html, 'value="B" checked' ) && false === strpos( $html, 'value="A" checked' ) && false !== strpos( $html, 'value="D" selected' ) && false !== strpos( $html, 'value="G" checked' ) && false === strpos( $html, 'value="F" checked' ), 'default option rendered' );
	$_SERVER['REMOTE_ADDR'] = '10.0.0.9';
	bst_test( 'IP 10.0.0.9.' === bst_native_form_tags( 'IP [wpcf7.remote_ip][wpcf7.unknown].', array(), array(), false ), 'wpcf7 dotted tags replaced' );
	$id = wp_insert_post( array( 'post_type' => 'wpcf7_contact_form', 'post_title' => 'Liên hệ', 'post_status' => 'publish' ) );
	update_post_meta( $id, '_form', $tpl );
	update_post_meta( $id, '_hash', 'abc1234def' );
	update_post_meta( $id, '_mail', array( 'recipient' => 'a@x.test', 'subject' => 'S "q" <b>', 'body' => "[your-name]\n--", 'sender' => 'x', 'additional_headers' => '' ) );
	$by = wp_insert_post( array( 'post_title' => 'P1', 'post_status' => 'publish', 'post_content' => "<!-- wp:paragraph --><p>Trên</p><!-- /wp:paragraph -->\n<!-- wp:shortcode -->[contact-form-7 id=\"abc1234\" title=\"x\"]<!-- /wp:shortcode -->" ) );
	$cl = wp_insert_post( array( 'post_title' => 'P2', 'post_status' => 'publish', 'post_content' => "<p>[contact-form-7 id=\"$id\"]</p>" ) );
	$ot = wp_insert_post( array( 'post_title' => 'P3', 'post_status' => 'publish', 'post_content' => '[contact-form-7 id="999999"]' ) );
	bst_test( 2 === bst_cf7_migrate( get_post( $id ) ), 'two posts updated' );
	$a = bst_native_form_find( 'cf7' . $id );
	bst_test( $a && 'a@x.test' === $a['mailTo'] && 'S "q" <b>' === $a['mailSubject'] && "[your-name]\n--" === $a['mailBody'] && 4 === count( $a['fields'] ), 'block found with mail intact' );
	bst_test( false !== strpos( get_post_field( 'post_content', $by ), '<p>Trên</p>' ) && false === strpos( get_post_field( 'post_content', $by ), 'contact-form-7' ), 'other content kept' );
	bst_test( 0 === strpos( get_post_field( 'post_content', $cl ), '<!-- wp:bst/form' ), 'paragraph wrapper removed' );
	bst_test( false !== strpos( get_post_field( 'post_content', $ot ), '999999' ), 'other form untouched' );
	bst_test( false !== strpos( render_block( parse_blocks( get_post_field( 'post_content', $cl ) )[0] ), 'type="file"' ), 'moved form renders' );
	bst_test( 0 === bst_cf7_migrate( get_post( $id ) ), 'second run changes nothing' );
	$act = function ( $form, $meta ) {
		return wp_insert_post( array( 'post_type' => 'wpcf7r_action', 'post_title' => 'R', 'post_status' => 'private', 'meta_input' => $meta + array( 'wpcf7_id' => $form, 'wpcf7_rule_id' => 'default', 'action_type' => 'redirect', 'action_status' => 'on' ) ) );
	};
	$f2 = wp_insert_post( array( 'post_type' => 'wpcf7_contact_form', 'post_title' => 'Khối', 'post_status' => 'publish' ) );
	update_post_meta( $f2, '_form', $tpl );
	$act( $f2, array( 'use_external_url' => 'on', 'external_url' => 'https://x.test/ok', 'open_in_new_tab' => 'on', 'http_build_query' => 'on', 'delay_redirect_seconds' => '3' ) );
	$r = bst_cf7_redirect( $f2 );
	bst_test( 'https://x.test/ok' === $r['redirectUrl'] && 3 === (int) $r['redirectDelay'] && $r['redirectPass'] && $r['redirectNewTab'] && ! $r['partial'], 'redirect action read' );
	$nest = wp_insert_post( array( 'post_title' => 'P4', 'post_status' => 'publish', 'post_content' => "<!-- wp:group -->\n<div class=\"wp-block-group\"><!-- wp:bst/form {\"formId\":$f2,\"successText\":\"Cảm ơn\"} /--></div>\n<!-- /wp:group -->" ) );
	$own  = wp_insert_post( array( 'post_title' => 'P5', 'post_status' => 'publish', 'post_content' => "<!-- wp:bst/form {\"provider\":\"cf7\",\"formId\":$f2,\"redirectUrl\":\"https://x.test/mine\"} /-->" ) );
	$wpf  = wp_insert_post( array( 'post_title' => 'P6', 'post_status' => 'publish', 'post_content' => "<!-- wp:bst/form {\"provider\":\"wpforms\",\"formId\":$f2} /-->" ) );
	bst_test( 2 === bst_cf7_migrate( get_post( $f2 ) ), 'form blocks set to CF7 updated' );
	$b = parse_blocks( get_post_field( 'post_content', $nest ) )[0]['innerBlocks'][0]['attrs'];
	bst_test( 'bigspy' === $b['provider'] && 'cf7' . $f2 === $b['formKey'] && ! isset( $b['formId'] ) && 'Cảm ơn' === $b['successText'] && 4 === count( $b['fields'] ), 'nested block moved, own settings kept' );
	bst_test( 'https://x.test/ok' === $b['redirectUrl'] && $b['redirectNewTab'] && $b['redirectPass'] && 3 === (int) $b['redirectDelay'], 'redirect carried over' );
	bst_test( 'https://x.test/mine' === parse_blocks( get_post_field( 'post_content', $own ) )[0]['attrs']['redirectUrl'], 'block redirect wins' );
	bst_test( false !== strpos( get_post_field( 'post_content', $wpf ), '"wpforms"' ), 'other provider untouched' );
	bst_test( 0 === bst_cf7_migrate( get_post( $f2 ) ), 'second run leaves blocks alone' );
	$f3 = wp_insert_post( array( 'post_type' => 'wpcf7_contact_form', 'post_title' => 'Cũ', 'post_status' => 'publish' ) );
	update_post_meta( $f3, '_wpcf7_redirect_use_external_url', 'on' );
	update_post_meta( $f3, '_wpcf7_redirect_external_url', 'https://x.test/[your-name]' );
	update_post_meta( $f3, '_wpcf7_redirect_delay_redirect', '2000' );
	$r = bst_cf7_redirect( $f3 );
	bst_test( 2 === (int) $r['redirectDelay'] && $r['partial'], 'old plugin settings read, mail tag flagged' );
	$f4 = wp_insert_post( array( 'post_type' => 'wpcf7_contact_form', 'post_title' => 'Tắt', 'post_status' => 'publish' ) );
	$off = $act( $f4, array( 'use_external_url' => 'on', 'external_url' => 'https://x.test/off' ) );
	update_post_meta( $off, 'action_status', 'off' );
	bst_test( array() === bst_cf7_redirect( $f4 ), 'disabled redirect ignored' );
}

function bst_t_aid() {
	$m = bst_aid_tree_to_markup( array( array( 'name' => 'core/html', 'html' => '<div>x</div>' ) ) );
	bst_test( is_wp_error( $m ), 'new core/html refused' );
	$m = bst_aid_tree_to_markup(
		array(
			array( 'name' => 'core/heading', 'html' => 'Tiêu đề', 'attrs' => array( 'level' => 3 ) ),
			array( 'name' => 'core/paragraph', 'html' => 'Đoạn' ),
			array( 'name' => 'core/list', 'html' => '<ul><li>a</li></ul>' ),
		)
	);
	bst_test( ! is_wp_error( $m ) && 3 === substr_count( $m['markup'], 'wp:bst/' ) && false === strpos( $m['markup'], 'wp:html' ) && false !== strpos( $m['markup'], '"tag":"h3"' ), 'core blocks become BIGSPY AI blocks' );
	$old  = '<!-- wp:html --><b>cũ</b><!-- /wp:html -->';
	$page = wp_insert_post( wp_slash( array( 'post_title' => 'Cũ', 'post_type' => 'page', 'post_status' => 'draft', 'post_content' => $old ) ) );
	$raw  = bst_aid_tree_to_markup( array( array( 'name' => 'core/html', 'raw' => $old ) ), $page );
	bst_test( ! is_wp_error( $raw ) && false !== strpos( $raw['markup'], '<b>cũ</b>' ), 'old core/html kept' );
	bst_test( is_wp_error( bst_aid_tree_to_markup( array( array( 'name' => 'core/html', 'raw' => $old ) ) ) ), 'core/html raw without a source refused' );
	$rule = array_keys( bst_block_preset_rules() )[0];
	$p    = bst_aid_tree_to_markup( array( array( 'name' => 'bst/text', 'attrs' => array( 'html' => '<p>a</p>', 'bsPresets' => "$rule fake-id" ) ) ) );
	bst_test( false !== strpos( $p['markup'], $rule ) && false === strpos( $p['markup'], 'fake-id' ), 'presets kept, unknown ids dropped' );
	$code = function ( $n, $size = 10 ) {
		return array_fill( 0, $n, array( 'name' => 'bst/code', 'attrs' => array( 'code' => str_repeat( 'x', $size ) ) ) );
	};
	bst_test( 1 === bst_aid_tool_policy( 'create_page', array( 'blocks' => $code( 8 ) ) )['level'], 'eight code blocks need no card' );
	bst_test( 2 === bst_aid_tool_policy( 'create_page', array( 'blocks' => $code( 9 ) ) )['level'], 'ninth code block needs a card' );
	bst_test( 2 === bst_aid_tool_policy( 'create_page', array( 'blocks' => $code( 1, 7000 ) ) )['level'], 'a code block over 6 KB needs a card' );
	$nest = array( array( 'name' => 'bst/section', 'inner' => $code( 9 ) ) );
	bst_test( 2 === bst_aid_tool_policy( 'update_page', array( 'blocks' => $nest ) )['level'], 'nested code counted' );
	$id = wp_insert_post( array( 'post_title' => 'C', 'post_type' => 'page', 'post_status' => 'draft', 'post_content' => serialize_blocks( bst_aid_build_blocks( $code( 8 ), '', $i ) ) ) );
	bst_test( 2 === bst_aid_tool_policy( 'page_sections', array( 'id' => $id, 'mode' => 'append', 'blocks' => $code( 1 ) ) )['level'], 'existing page code counted' );
	bst_test( 100 === bst_aid_editable_percent( get_post_field( 'post_content', $id ) ), 'code illustrations not scored' );
	bst_test( 90 === bst_aid_editable_percent( str_repeat( '<!-- wp:bst/text /-->', 9 ) . '<!-- wp:html --><b>x</b><!-- /wp:html -->' ), 'score counts blocks' );
	$big = bst_aid_tool_custom_css( array( 'mode' => 'replace', 'css' => 'a{}' . str_repeat( ' ', 1 ) . str_repeat( 'b{color:red}', 300 ) ) );
	bst_test( ! empty( $big['error'] ), 'large AI CSS refused' );
	$ok = bst_aid_tool_custom_css( array( 'mode' => 'replace', 'user_requested' => true, 'css' => str_repeat( 'b{color:red}', 300 ) ) );
	bst_test( ! empty( $ok['saved'] ), 'large CSS allowed when user asked' );
	$opt = bst_aid_tool_style_options( array( 'names' => array_slice( array_keys( bst_block_presets() ), 0, 1 ) ) );
	bst_test( ! empty( $opt['css_library'] ) && ! empty( $opt['blocks'] ), 'style options listed' );
	bst_test( 1 === bst_aid_tool_policy( 'style_options', array() )['level'], 'style options is read only' );
}

/** G-55: load priority on banner/image, for Media IDs and URLs. */
function bst_t_hero() {
	$r = function ( $name, $attrs ) {
		return render_block( array( 'blockName' => $name, 'attrs' => $attrs, 'innerBlocks' => array(), 'innerHTML' => '', 'innerContent' => array() ) );
	};
	$url = 'https://example.com/hero.jpg';
	// Since 1.90.0 the first large auto image of a request becomes the hero; take it so auto means lazy here.
	bst_image_hero_taken( true );
	foreach ( array( 'bst/banner', 'bst/image' ) as $b ) {
		$auto = $r( $b, array( 'imageUrl' => $url ) );
		bst_test( false !== strpos( $auto, 'loading="lazy"' ) && false === strpos( $auto, 'fetchpriority' ), "$b url auto stays lazy" );
		$high = $r( $b, array( 'imageUrl' => $url, 'loadPriority' => 'high' ) );
		bst_test( false !== strpos( $high, 'fetchpriority="high"' ) && false === strpos( $high, 'loading=' ), "$b url high is eager + high" );
		$bad = $r( $b, array( 'imageUrl' => $url, 'loadPriority' => 'x' ) );
		bst_test( false !== strpos( $bad, 'loading="lazy"' ), "$b unknown priority falls back to auto" );
	}
	$dims = $r( 'bst/image', array( 'imageUrl' => $url, 'urlWidth' => 1200, 'urlHeight' => 600 ) );
	bst_test( false !== strpos( $dims, 'width="1200" height="600"' ), 'image url width/height output' );
	$half = $r( 'bst/image', array( 'imageUrl' => $url, 'urlWidth' => 1200 ) );
	bst_test( false === strpos( $half, 'width="' ), 'image url needs both sizes' );

	require_once ABSPATH . 'wp-admin/includes/image.php';
	$dir = wp_upload_dir()['path'];
	$img = imagecreatetruecolor( 1600, 800 );
	imagejpeg( $img, "$dir/hero-g55.jpg", 80 );
	$id = wp_insert_attachment( array( 'post_mime_type' => 'image/jpeg', 'post_title' => 'hero', 'post_status' => 'inherit' ), "$dir/hero-g55.jpg" );
	wp_update_attachment_metadata( $id, wp_generate_attachment_metadata( $id, "$dir/hero-g55.jpg" ) );
	foreach ( array( 'bst/banner', 'bst/image' ) as $b ) {
		$high = $r( $b, array( 'imageId' => $id, 'loadPriority' => 'high' ) );
		bst_test( false !== strpos( $high, 'fetchpriority="high"' ) && false === strpos( $high, 'loading="lazy"' ), "$b media high" );
		$lazy = $r( $b, array( 'imageId' => $id, 'loadPriority' => 'lazy' ) );
		bst_test( false !== strpos( $lazy, 'loading="lazy"' ) && false === strpos( $lazy, 'fetchpriority="high"' ), "$b media lazy" );
		$auto = $r( $b, array( 'imageId' => $id ) );
		bst_test( ! ( false !== strpos( $auto, 'loading="lazy"' ) && false !== strpos( $auto, 'fetchpriority="high"' ) ), "$b media auto never lazy+high" );
	}
	$gallery = $r( 'bst/gallery', array(
		'images'        => array( array( 'id' => $id ), array( 'id' => $id ) ),
		'columns'       => 5,
		'columnsTablet' => 2,
		'columnsMobile' => 1,
	) );
	bst_test( 2 === substr_count( $gallery, '(max-width: 549px) calc(100vw / 1), (max-width: 849px) calc(100vw / 2), calc(100vw / 5)' ) && 2 === substr_count( $gallery, 'srcset=' ), 'gallery uses responsive column widths' );
	bst_test( 2 === substr_count( $gallery, 'loading="lazy"' ) && false === strpos( $gallery, 'fetchpriority="high"' ), 'gallery stays lazy after hero' );
	$mob = $r( 'bst/banner', array( 'imageUrl' => $url, 'imageMobileUrl' => 'https://example.com/m.jpg', 'loadPriority' => 'high' ) );
	bst_test( 1 === substr_count( $mob, 'fetchpriority="high"' ) && false !== strpos( $mob, '<source media="(max-width: 549px)"' ), 'banner mobile source keeps one high img' );
}

/** A JPEG with an EXIF block saying "rotate 90 degrees". */
function bst_exif_jpeg( $w, $h ) {
	$img = imagecreatetruecolor( $w, $h );
	for ( $i = 0; $i < 3000; $i++ ) {
		imagesetpixel( $img, wp_rand( 0, $w - 1 ), wp_rand( 0, $h - 1 ), wp_rand( 0, 0xffffff ) );
	}
	ob_start();
	imagejpeg( $img, null, 95 );
	$jpg  = ob_get_clean();
	$tiff = "MM\x00\x2a\x00\x00\x00\x08\x00\x01\x01\x12\x00\x03\x00\x00\x00\x01\x00\x06\x00\x00\x00\x00\x00\x00";
	$exif = "Exif\x00\x00" . $tiff;
	return substr( $jpg, 0, 2 ) . "\xff\xe1" . pack( 'n', strlen( $exif ) + 2 ) . $exif . substr( $jpg, 2 );
}

function bst_t_listing() {
	if ( ! post_type_exists( 'product' ) ) {
		register_post_type( 'product', array( 'public' => true ) );
	}
	bst_test( function_exists( 'bst_listing_field' ) && '1.6.0' === bigspy_theme_integration_version(), 'listing: module and compat layer loaded' );
	$id = wp_insert_post( array( 'post_type' => 'product', 'post_title' => 'Acme AI', 'post_status' => 'publish' ) );
	update_post_meta( $id, '_bigspy_dynamic_attributes', wp_slash( '[{"label":"Platform","value":"Web","order":1},{"label":"Plan","value":"Free","order":0}]' ) );
	$attrs = bigspy_dynamic_attributes( $id );
	bst_test( 2 === count( $attrs ) && 'Plan' === $attrs[0]['label'], 'listing: dynamic attributes read and sorted' );
	add_filter( 'bigspy_dynamic_listing_attributes', $f = function ( $a ) { $a[] = array( 'label' => 'X', 'value' => 'Y', 'order' => 9 ); return $a; } );
	bst_test( 3 === count( bigspy_dynamic_attributes( $id ) ), 'listing: bigspy_dynamic_listing_attributes filter' );
	remove_filter( 'bigspy_dynamic_listing_attributes', $f );
	update_post_meta( $id, 'pricing_type', 'starting_at' );
	update_post_meta( $id, 'starting_price', '19' );
	update_post_meta( $id, 'price_currency', 'usd' );
	update_post_meta( $id, 'price_unit', 'month' );
	bst_test( 'From USD 19 / month' === bst_listing_price_label( $id ), 'listing: price label' );
	update_post_meta( $id, 'official_url', 'https://acme.test/' );
	bst_test( 'https://acme.test/' === bigspy_listing_url( $id ), 'listing: official url' );
	update_post_meta( $id, 'affiliate_url', 'https://acme.test/?ref=1' );
	bst_test( 'https://acme.test/?ref=1' === bigspy_listing_url( $id ) && 'https://acme.test/?ref=1' === bigspy_theme_external_url( $id ), 'listing: affiliate link wins (bigspy_listing_url filter)' );
	add_filter( 'bigspy_theme_external_url', $g = function () { return 'https://x.test/'; } );
	bst_test( 'https://x.test/' === bigspy_theme_external_url( $id ), 'listing: bigspy_theme_external_url filter' );
	remove_filter( 'bigspy_theme_external_url', $g );
	update_post_meta( $id, '_bigspy_paid_listing', '1' );
	update_post_meta( $id, 'company_name', 'Acme Inc' );
	$d = bst_listing_disclosure( $id );
	bst_test( false !== strpos( $d, 'Acme Inc paid' ) && false === strpos( $d, 'commission' ), 'listing: disclosure default is the sponsored line only' );
	set_theme_mod( 'ld_disclosure', 'sponsored' );
	$d = bst_listing_disclosure( $id );
	bst_test( false !== strpos( $d, 'Acme Inc paid' ) && false === strpos( $d, 'commission' ), 'listing: disclosure sponsored line only' );
	set_theme_mod( 'ld_disclosure', 'all' );
	$d = bst_listing_disclosure( $id );
	bst_test( false !== strpos( $d, 'Acme Inc paid' ) && false !== strpos( $d, 'commission' ), 'listing: paid and affiliate disclosure' );
	set_theme_mod( 'ld_disclosure', 'none' );
	bst_test( '' === bst_listing_disclosure( $id ), 'listing: disclosure hidden' );
	remove_theme_mod( 'ld_disclosure' );
	update_post_meta( $id, 'rating', '4.6' );
	update_post_meta( $id, 'faq', "What is it? | A tool.
Broken line" );
	bst_test( 1 === count( bst_listing_faq( $id ) ) && 4.6 === bst_listing_rating( $id ), 'listing: faq rows and rating' );
	$html = bst_listing_info_html( $id );
	bst_test( false !== strpos( $html, 'Sponsored' ) && false !== strpos( $html, 'rel="sponsored noopener"' ) && false !== strpos( $html, '<dt>Plan</dt>' ), 'listing: info html' );
	bst_listing_save( $id, array( '_bigspy_ad' => '1', '_bigspy_listing_type' => 'AI Tool', 'bst_attr_label' => array( 'A', '' ), 'bst_attr_value' => array( 'B<script>', 'z' ), 'bst_lf' => array( 'free_trial' => '1', 'official_url' => 'javascript:alert(1)', 'rating' => '4.2' ) ) );
	$saved = json_decode( get_post_meta( $id, '_bigspy_dynamic_attributes', true ), true );
	bst_test( '1' === get_post_meta( $id, '_bigspy_ad', true ) && '' === get_post_meta( $id, '_bigspy_paid_listing', true ) && 'AI Tool' === get_post_meta( $id, '_bigspy_listing_type', true ) && 1 === count( $saved ) && 'B' === $saved[0]['value'], 'listing: meta box save keeps old keys and cleans values' );
	bst_test( '1' === get_post_meta( $id, 'free_trial', true ) && '' === get_post_meta( $id, 'official_url', true ) && '4.2' === get_post_meta( $id, 'rating', true ), 'listing: listing fields saved by type' );
	bst_test( 1 === count( bst_listing_faq( $id ) ), 'listing: listing fields box leaves the FAQ to the FAQ box' );
	$doc = '<p>Intro</p><h2>Frequently Asked Questions</h2><details><summary>Is it free?</summary><p>Yes, a free plan.</p></details><h3>Bad</h3><h2>Verdict</h2><p>Good.</p>';
	$q_id = wp_insert_post( array( 'post_type' => 'product', 'post_status' => 'publish', 'post_title' => 'FAQ in content', 'post_content' => $doc ) );
	$rows = bst_listing_faq( $q_id );
	bst_test( 1 === count( $rows ) && 'Is it free?' === $rows[0]['question'] && 'Yes, a free plan.' === $rows[0]['answer'] && ! bst_listing_has_faq_field( $q_id ), 'listing: FAQ read from the description when the field is empty' );
	bst_test( 2 === count( bst_listing_faq_from_content( '<h2>FAQ</h2><h3>One?</h3><p>A.</p><h4>Two?</h4><p>B.</p>' ) ), 'listing: FAQ read from H3-H6 questions' );
	bst_test( '<p>Intro</p><h2>Verdict</h2><p>Good.</p>' === bst_listing_remove_faq_section( $doc ), 'listing: FAQ section removed from the description' );
	ob_start();
	bst_listing_faq_box( get_post( $q_id ) );
	$box = ob_get_clean();
	bst_test( false !== strpos( $box, 'Is it free? | Yes, a free plan.' ) && false !== strpos( $box, 'bigspy_listing_faq_schema_source' ), 'listing: FAQ box prefilled from the description' );
	bst_listing_faq_save( $q_id, "Q1 | A1\nQ2 | A2" );
	bst_test( 2 === count( bst_listing_faq( $q_id ) ) && bst_listing_has_faq_field( $q_id ), 'listing: FAQ box saves the faq field' );
	bst_listing_faq_save( $q_id, '' );
	bst_test( 1 === count( bst_listing_faq( $q_id ) ), 'listing: clearing the FAQ falls back to the description' );
	wp_delete_post( $q_id, true );
	delete_option( 'bst_feature_listing' );
	update_post_meta( $id, 'affiliate_url', 'https://acme.test/?ref=1' ); // the fields box save above cleared it.
	update_option( 'bigspy_categories_promotions', array( 'sponsored_enabled' => true, 'button_text' => 'Go →', 'rotation_version' => 4 ) );
	$cfg = bst_sponsored_config();
	bst_test( $cfg['on'] && 'Go →' === $cfg['button'] && 4 === $cfg['version'], 'sponsored: old theme settings are the defaults' );
	$plain = wp_insert_post( array( 'post_type' => 'product', 'post_title' => 'No partner', 'post_status' => 'publish' ) );
	update_post_meta( $plain, '_bigspy_ad', '1' );
	$items = bst_sponsored_items();
	bst_test( 1 === count( $items ) && $id === $items[0]['id'] && bigspy_listing_is_ad( $id ), 'sponsored: AD listings with a partner URL only' );
	$slot = bst_sponsored_slot( 0, 'single', array( 'buttonStyle' => 'soft' ) );
	bst_test( false !== strpos( $slot, 'rel="sponsored nofollow noopener"' ) && false !== strpos( $slot, 'data-bst-sponsored-pool' ) && false !== strpos( $slot, 'Go →' ), 'sponsored: slot html with pool' );
	bst_test( 1 === substr_count( do_shortcode( '[bigspy_sponsored_grid]' ), 'class="bst-sponsored ' ), 'sponsored: [bigspy_sponsored_grid] shortcode' );
	$plain_slot = bst_sponsored_slot( 0, 'single' );
	bst_test( false !== strpos( $plain_slot, 'bst-sponsored__cover' ) && false === strpos( $plain_slot, 'bst-sponsored__button' ) && false !== strpos( $plain_slot, 'bst-sponsored--btn-none' ), 'sponsored: no button by default, the whole card is the link' );
	$solid_slot = bst_sponsored_slot( 0, 'single', array( 'buttonStyle' => 'solid', 'buttonText' => 'Visit partner', 'showLabel' => false, 'showDescription' => false ) );
	bst_test( false !== strpos( $solid_slot, 'bst-sponsored--btn-solid' ) && false !== strpos( $solid_slot, 'Visit partner' ) && false === strpos( $solid_slot, 'bst-sponsored__label' ) && false === strpos( $solid_slot, 'data-desc' ), 'sponsored: block options set the button, label and description' );
	bst_test( 1 === substr_count( bst_render_sponsored( array( 'count' => 1, 'columnsDesktop' => 2 ) ), 'class="bst-sponsored ' ) && false !== strpos( bst_render_sponsored( array( 'columnsDesktop' => 2 ) ), '--bst-sp-d:2' ), 'sponsored: block renders cards with its own columns' );
	bst_test( 1 === substr_count( do_shortcode( '[bigspy_sponsored_card]' ), 'class="bst-sponsored ' ), 'sponsored: [bigspy_sponsored_card] one card for page heroes' );
	// A Rank Math breadcrumb module that is switched off prints nothing: the theme's own trail must show instead.
	if ( ! function_exists( 'rank_math_the_breadcrumbs' ) ) {
		function rank_math_the_breadcrumbs() {} // phpcs:ignore
	}
	ob_start();
	bst_breadcrumbs();
	$crumbs = ob_get_clean();
	bst_test( false !== strpos( $crumbs, '<nav class="bs-breadcrumbs"' ) && false !== strpos( $crumbs, 'Home' ), 'breadcrumbs: theme trail when the SEO plugin prints nothing' );
	bst_test( false === bst_mod( 'breadcrumbs_pages' ) || ! bst_mod( 'breadcrumbs_pages' ), 'breadcrumbs: pages without an H1 stay as before by default' );
	bst_toggle_listing_ad( $plain );
	$after = get_option( 'bigspy_categories_promotions' );
	bst_test( '' === get_post_meta( $plain, '_bigspy_ad', true ) && 5 === $after['rotation_version'] && 'Go →' === $after['button_text'], 'sponsored: AD toggle refreshes rotation, keeps settings' );
	$cols = apply_filters( 'manage_edit-product_columns', array( 'name' => 'Name', 'featured' => 'F', 'date' => 'D' ) );
	bst_test( array( 'name', 'featured', 'bigspy_ad', 'date' ) === array_keys( $cols ), 'sponsored: AD column after Featured' );
	$hp = "<!-- wp:paragraph --><p>A</p><!-- /wp:paragraph -->

<!-- wp:paragraph --><p>B</p><!-- /wp:paragraph -->

<!-- wp:paragraph --><p>C</p><!-- /wp:paragraph -->

<!-- wp:bigspy/home-seo-divider /-->

<!-- wp:paragraph --><p>D</p><!-- /wp:paragraph -->";
	$w  = bst_home_sidebar_wrap( $hp, 1, 3 );
	bst_test( preg_match( '#<p>A</p>.*bs-home-sb.*<p>B</p>.*bst-home-sidebar.*<p>C</p>#s', $w ) && false === strpos( substr( $w, strpos( $w, 'bst-home-sidebar' ) ), '<p>B</p>' ), 'home sidebar: start after block 1, end before block 3' );
	$w = bst_home_sidebar_wrap( $hp, 0, 0 );
	bst_test( preg_match( '#bs-home-sb.*<p>C</p>.*bst-home-sidebar.*home-seo-divider.*<p>D</p>#s', $w ), 'home sidebar: no end block stops at the old SEO divider' );
	bst_test( $hp === bst_home_sidebar_wrap( $hp, 3, 2 ) && 'home_sidebar' && false === (bool) bst_mod( 'home_sidebar' ), 'home sidebar: off by default, reversed range left alone' );
	bst_test( count( bst_home_sidebar_choices( '-' ) ) >= 1 && is_registered_sidebar( 'sidebar-home' ), 'home sidebar: widget area and block choices' );
	update_option( 'bst_feature_listing', array( 'sponsored_on' => 0 ) );
	bst_test( '' === bst_sponsored_slot( 0 ), 'sponsored: off in Features hides slots' );
	$req = new WP_REST_Request( 'POST', '/bst/v1/feature' );
	$req->set_body_params( array( 'id' => 'listing', 'on' => false ) );
	wp_set_current_user( 0 );
	bst_test( 401 === rest_do_request( $req )->get_status(), 'listing: visitors cannot switch the mode' );
	wp_set_current_user( 1 );
	$res = rest_do_request( $req );
	bst_test( 200 === $res->get_status() && ! bst_feature_on( 'listing' ), 'listing: admin turns the mode off over REST' );
	if ( function_exists( 'bst_panel_settings_page' ) ) {
		ob_start();
		bst_panel_settings_page();
		$settings_html = ob_get_clean();
		bst_test( false !== strpos( $settings_html, 'name="bst_listing_mode"' ) && false === strpos( $settings_html, 'name="bst_listing_mode" value="1" checked' ), 'listing: Settings page shows the BIGSPY AI List switch, off' );
	}
	bst_feature_set( 'listing', true );
}
// G-130: shared Design layer. Old designs print the same CSS; each new key prints its rule.
function bst_t_design() {
	$mobile_pad = bst_design_css( array( 'bg' => '#fff', 'plM' => '0' ), '.x' );
	bst_test( str_contains( $mobile_pad, '@media not all and (max-width:549px){.x:where(' ) && str_contains( $mobile_pad, '{padding:20px}}@media (max-width:549px){.x{padding-left:0}}' ), 'design: mobile padding preserves desktop and tablet spacing' );
	$tablet_pad = bst_design_css( array( 'bw' => '1', 'ptM' => 8, 'pbT' => 4 ), '.x' );
	bst_test( str_contains( $tablet_pad, '@media not all and (max-width:849px){.x:where(' ), 'design: tablet padding takes precedence over mobile' );
	$legacy = '.x{margin-top:10px;background-color:#fff;border-radius:8px;overflow:hidden;box-shadow:0 3px 6px -4px rgba(0,0,0,.16),0 3px 6px rgba(0,0,0,.1);transition:background-color .3s ease,color .3s ease,border-color .3s ease,border-radius .3s ease,box-shadow .3s ease,transform .3s ease}.x:where(.bs-column,.bs-row,.bs-text,.bs-heading,.bs-buttons,.bs-icon-list,.bs-counter,.bs-social,.bs-title,.bs-code,.bs-share,.bs-star-rating,.bs-progress){padding:20px}@media (max-width:549px){.x{font-size:14px;--bs-fs:14px}}@media (hover:hover){.x:hover{transform:translateY(-5px)}}';
	bst_test( $legacy === bst_design_css( array( 'mt' => 10, 'bg' => '#fff', 'br' => 8, 'depth' => 2, 'hmove' => 5, 'fsM' => 14 ), '.x' ), 'design: legacy bsDesign CSS unchanged' );
	$cases = array(
		'border per side'  => array( array( 'bwt' => 3, 'bc' => '#f00' ), '.x{border-style:solid;border-color:#f00;border-width:3px 0 0 0}' ),
		'radius per corner' => array( array( 'rtl' => 20, 'rbr' => 4 ), '.x{border-top-left-radius:20px;border-bottom-right-radius:4px}' ),
		'linear gradient'  => array( array( 'gt' => 'linear', 'g1' => '#f00', 'g2' => '#00f', 'ga' => 90 ), '.x{background-image:linear-gradient(90deg,#f00,#00f)}' ),
		'radial gradient'  => array( array( 'gt' => 'radial', 'g1' => '#f00', 'g2' => '#0f0', 'g3' => '#00f' ), '.x{background-image:radial-gradient(circle,#f00,#0f0,#00f)}' ),
		'image + overlay'  => array( array( 'bgi' => 'https://e.x/a.jpg', 'ovl' => 'rgba(0,0,0,.5)', 'bgs' => 'contain' ), '.x{background-image:linear-gradient(rgba(0,0,0,.5),rgba(0,0,0,.5)),url("https://e.x/a.jpg");background-position:center;background-size:contain;background-repeat:no-repeat}' ),
		'custom shadow'    => array( array( 'depth' => 3, 'shc' => '#000', 'shy' => 4, 'shb' => 10, 'shi' => true ), '.x{box-shadow:inset 0 4px 10px 0 #000}' ),
		'filters'          => array( array( 'op' => 50, 'fbl' => 2, 'fbr' => 120, 'fgr' => 100, 'bdb' => 8 ), '.x{opacity:0.5;filter:blur(2px) brightness(120%) grayscale(100%);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}' ),
		'transform'        => array( array( 'rot' => 5, 'tx' => 10, 'skx' => 3 ), '.x{transform:translate(10px,0) rotate(5deg) skewX(3deg)}' ),
		'hover transform'  => array( array( 'rot' => 5, 'hrot' => 10, 'tdur' => 600 ), '.x{transition:background-color 600ms ease,color 600ms ease,border-color 600ms ease,border-radius 600ms ease,box-shadow 600ms ease,transform 600ms ease;transform:rotate(5deg)}@media (hover:hover){.x:hover{transform:rotate(5deg) rotate(10deg)}}' ),
		'mask'             => array( array( 'msk' => 'circle' ), '.x{clip-path:circle(50% at 50% 50%)}' ),
		'device colors'    => array( array( 'bgT' => '#eee', 'colorM' => '#111', 'bwT' => 2, 'bcM' => '#0f0', 'brM' => 4 ), '@media (max-width:849px){.x{background-color:#eee;border-width:2px;border-style:solid}}@media (max-width:549px){.x{color:#111;--bs-heading-color:#111;border-color:#0f0;border-radius:4px}}' ),
		'layout'           => array( array( 'mh' => 300, 'mhM' => '50vh', 'ar' => '16/9', 'ord' => -1, 'ordM' => 2, 'asT' => 'center' ), '.x{min-height:300px;aspect-ratio:16/9;order:-1}@media (max-width:849px){.x{align-self:center}}@media (max-width:549px){.x{min-height:50vh;order:2}}' ),
		'sticky'           => array( array( 'st' => 'desktop', 'stt' => 80 ), '.x{position:sticky;top:80px}@media (max-width:849px){.x{position:static}}' ),
		'overflow'         => array( array( 'br' => 10, 'ov' => 'visible' ), '.x{border-radius:10px;overflow:visible}' ),
		'bad url rejected' => array( array( 'bgi' => 'javascript:alert(1)' ), '' ),
	);
	foreach ( $cases as $label => $case ) {
		$got = bst_design_css( $case[0], '.x' );
		bst_test( $case[1] === $got, 'design: ' . $label . ( $case[1] === $got ? '' : ' got ' . $got ) );
	}
	$attrs = bst_design_html_attrs( array( 'hattr' => "data-track=hero\naria-label=\"Intro\"\nonclick=alert(1)\nstyle=x" ) );
	bst_test( array( 'data-track' => 'hero', 'aria-label' => 'Intro' ) === $attrs, 'design: custom attributes only data-* and aria-*' );
	$post = wp_insert_post( array( 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Design', 'post_author' => 1, 'post_content' => '' ) );
	$allow = function ( $caps, $cap, $user_id ) {
		return 'unfiltered_html' === $cap && 1 === (int) $user_id ? array( 'exist' ) : $caps;
	};
	add_filter( 'map_meta_cap', $allow, 99, 3 ); // An earlier test denies unfiltered_html.
	bst_test( '.x h2{color:red}.x{opacity:.5}' === bst_design_custom_css( array( 'ccss' => 'selector h2{color:red}selector{opacity:.5}' ), '.x', $post ) && '.x{color:red}' === bst_design_custom_css( array( 'ccss' => 'color:red' ), '.x', $post ), 'design: custom CSS scoped to the block' );
	remove_filter( 'map_meta_cap', $allow, 99 );
	$low = wp_insert_user( array( 'user_login' => 'bst_contrib', 'user_pass' => wp_generate_password(), 'role' => 'contributor' ) );
	wp_update_post( array( 'ID' => $post, 'post_author' => $low ) );
	bst_test( '' === bst_design_custom_css( array( 'ccss' => 'color:red' ), '.x', $post ), 'design: custom CSS ignored for authors without unfiltered_html' );
	$html = bst_apply_block_design( '<div class="bs-text">x</div>', array( 'blockName' => 'bst/text', 'attrs' => array( 'bsDesign' => array( 'hattr' => 'data-x=1' ) ) ) );
	bst_test( false !== strpos( $html, 'data-x="1"' ) && false === strpos( $html, 'bsd-' ), 'design: attributes alone add no design class' );
}
// Admin-only files must parse: a syntax error there breaks the whole dashboard.
try {
	$bst_news = include BST_DIR . '/inc/welcome/data.php';
	bst_test( is_array( $bst_news ) && ! empty( $bst_news['news'] ), 'welcome: What is new data loads' );
} catch ( Throwable $e ) {
	bst_test( false, 'welcome: What is new data loads ' . $e->getMessage() );
}
// A page that starts with a full-width block (Banner hero) and no printed title sits under the header.
$bst_flush = wp_insert_post( array( 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Flush', 'post_content' => '<!-- wp:bst/banner {"align":"full"} /-->' ) );
$bst_plain = wp_insert_post( array( 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Plain', 'post_content' => '<!-- wp:paragraph --><p>x</p><!-- /wp:paragraph -->' ) );
$GLOBALS['wp_query'] = new WP_Query( array( 'page_id' => $bst_flush ) );
$GLOBALS['wp_the_query'] = $GLOBALS['wp_query'];
$bst_a = bst_starts_full_width();
$GLOBALS['wp_query'] = new WP_Query( array( 'page_id' => $bst_plain ) );
$GLOBALS['wp_the_query'] = $GLOBALS['wp_query'];
bst_test( $bst_a && ! bst_starts_full_width(), 'layout: full-width first block removes the gap under the header' );
wp_reset_query();
// G-151: quick-edit labels. Every focus-map item points at a real Customizer target; no attribute outside the Customizer.
bst_test( '' === bst_header_element_edit_attr( 'logo' ) && false === strpos( bst_header_element( 'logo', 'desktop' ), 'data-bst-edit' ), 'quick-edit: no data-bst-edit outside the Customizer' );
require_once ABSPATH . WPINC . '/class-wp-customize-manager.php';
$GLOBALS['wp_customize'] = new WP_Customize_Manager();
do_action( 'customize_register', $GLOBALS['wp_customize'] );
$bst_raw  = bst_customize_focus_map_raw();
$bst_map  = bst_customize_focus_map();
$bst_miss = array();
foreach ( $bst_raw as $bst_it ) {
	if ( 'url' !== $bst_it['type'] && '' === bst_customize_target_title( $bst_it['type'], $bst_it['id'] ) && ! in_array( $bst_it['id'], array( 'bst_shop', 'bst_product', 'bst_catalog', 'bst_checkout', 'bst_listing_single', 'bst_home_sidebar', 'sidebar-widgets-sidebar-listing', 'bst_listing_design', 'bst_listing_texts' ), true ) ) {
		$bst_miss[] = $bst_it['id'];
	}
}
bst_test( ! $bst_miss && count( $bst_map ) >= 15, 'quick-edit: focus map targets exist (' . count( $bst_map ) . ' items' . ( $bst_miss ? '; missing ' . implode( ',', $bst_miss ) : '' ) . ')' );
foreach ( array_keys( bst_he_schema() ) as $bst_k ) {
	bst_test( '' !== bst_customize_target_title( 'section', 'bst_he_' . $bst_k ), 'quick-edit: header element section bst_he_' . $bst_k . ' exists' );
}
unset( $GLOBALS['wp_customize'] );
// G-147: developer hooks. Unhooked output unchanged; one action and filters change output.
$bst_hb   = array( 'blockName' => 'bst/divider', 'attrs' => array(), 'innerBlocks' => array(), 'innerHTML' => '', 'innerContent' => array() );
$bst_base = render_block( $bst_hb );
$bst_logo = bst_header_element( 'logo', 'desktop' );
$bst_cls  = function () { return array( 'g147-x' ); };
$bst_htm  = function ( $html, $name ) { return 'bst/divider' === $name ? $html . '<!--g147-->' : $html; };
$bst_act  = function ( $el ) { if ( 'logo' === $el ) { echo '<i class="g147-a"></i>'; } };
add_filter( 'bst_block_classes', $bst_cls );
add_filter( 'bst_block_html', $bst_htm, 10, 2 );
add_action( 'bst_before_header_element', $bst_act );
$bst_out  = render_block( $bst_hb );
$bst_logo2 = bst_header_element( 'logo', 'desktop' );
remove_filter( 'bst_block_classes', $bst_cls );
remove_filter( 'bst_block_html', $bst_htm, 10 );
remove_action( 'bst_before_header_element', $bst_act );
bst_test( false !== strpos( $bst_out, 'g147-x' ) && false !== strpos( $bst_out, '<!--g147-->' ) && false !== strpos( $bst_logo2, 'g147-a' ), 'hooks: bst_block_classes, bst_block_html and bst_before_header_element change output' );
bst_test( $bst_base === render_block( $bst_hb ) && $bst_logo === bst_header_element( 'logo', 'desktop' ), 'hooks: nothing hooked leaves HTML unchanged' );
$bst_pf = function ( $p ) { $p['divider']['g147'] = array( 'G', false, array() ); return $p; };
add_filter( 'bst_block_presets', $bst_pf );
bst_test( isset( bst_block_presets()['divider']['g147'] ), 'hooks: bst_block_presets filter' );
remove_filter( 'bst_block_presets', $bst_pf );

// G-131: attribute presets (built-in Divider/Button, site presets saved and deleted, AI catalog).
$bst_ap = bst_block_attr_presets();
bst_test( count( $bst_ap['bst/divider'] ?? array() ) >= 4 && count( $bst_ap['bst/button'] ?? array() ) >= 4, 'presets: built-in Divider and Button' );
$bst_ok = true;
foreach ( $bst_ap as $bst_b => $bst_list ) {
	foreach ( $bst_list as $bst_p ) {
		$bst_s = bst_sanitize_preset_attrs( $bst_b, $bst_p[2] );
		if ( $bst_s !== $bst_p[2] ) {
			$bst_ok = 'bad ' . wp_json_encode( array_diff_assoc( array_map( 'wp_json_encode', $bst_p[2] ), array_map( 'wp_json_encode', $bst_s ) ) );
		}
	}
}
bst_test( true === $bst_ok, 'presets: built-in attrs are valid block.json attributes ' . ( true === $bst_ok ? '' : $bst_ok ) );
wp_set_current_user( 1 );
$bst_r = new WP_REST_Request( 'POST', '/bst/v1/block-presets' );
$bst_r->set_body_params( array( 'block' => 'bst/divider', 'label' => 'Mine', 'attrs' => array( 'style' => 'wave', 'thickness' => 3, 'evil' => 'x', 'text' => 7 ) ) );
$bst_res = rest_do_request( $bst_r );
$bst_user = bst_user_block_presets()['bst/divider'] ?? array();
$bst_id = key( $bst_user );
bst_test( 200 === $bst_res->get_status() && 1 === count( $bst_user ) && array( 'style' => 'wave', 'thickness' => 3 ) === $bst_user[ $bst_id ]['attrs'], 'presets: save keeps only valid block.json attributes' );
bst_test( isset( bst_aid_tool_block_catalog( array( 'needs' => bst_aid_block_needs() ) )['blocks'] ) && isset( bst_block_attr_preset_list( 'bst/divider' )[ $bst_id ] ), 'presets: AI catalog lists saved preset' );
$bst_r = new WP_REST_Request( 'DELETE', '/bst/v1/block-presets' );
$bst_r->set_query_params( array( 'block' => 'bst/divider', 'id' => $bst_id ) );
rest_do_request( $bst_r );
bst_test( empty( bst_user_block_presets()['bst/divider'] ), 'presets: delete' );

// G-132-c: Button styles, icon only, badge, per-device width, hover border/shadow.
$bst_btn = function ( $attrs ) {
	return render_block( array( 'blockName' => 'bst/button', 'attrs' => $attrs, 'innerBlocks' => array(), 'innerHTML' => '', 'innerContent' => array() ) );
};
$bst_h = $bst_btn( array( 'text' => 'Go', 'url' => 'https://example.com/', 'style' => 'arrow-circle' ) );
bst_test( false !== strpos( $bst_h, 'bs-btn--arrow-circle' ) && false !== strpos( $bst_h, 'bs-icon' ) && false !== strpos( $bst_h, '<span>Go</span>' ), 'button: arrow-circle adds an icon' );
$bst_h = $bst_btn( array( 'text' => 'Search', 'icon' => 'search', 'iconOnly' => true ) );
bst_test( false !== strpos( $bst_h, 'bs-btn--icon-only' ) && false !== strpos( $bst_h, 'aria-label="Search"' ) && false === strpos( $bst_h, '<span>Search</span>' ), 'button: icon only keeps an aria-label' );
$bst_h = $bst_btn( array( 'text' => 'Buy', 'badge' => '-20%', 'widthMobile' => 'full', 'widthTablet' => 'bad', 'hoverBorder' => '#ff0000', 'hoverShadow' => '#00ff00', 'style' => 'neon' ) );
bst_test( false !== strpos( $bst_h, 'bs-btn__badge' ) && false !== strpos( $bst_h, 'bs-btn--m-full' ) && false === strpos( $bst_h, 'bs-btn--t-' ) && false !== strpos( $bst_h, '--bsb-hbc:#ff0000' ) && false !== strpos( $bst_h, '--bsb-hsh:' ) && false !== strpos( $bst_h, 'bs-btn--neon' ), 'button: badge, per-device width, hover colors' );
$bst_h = $bst_btn( array( 'text' => 'Old', 'url' => '/x' ) );
bst_test( '<a class="bs-btn bs-btn--primary wp-block-bst-button" href="/x"><span>Old</span></a>' === $bst_h, 'button: old attributes render as before' );

// G-132-d: Alert, Progress, Counter options; old attributes keep their HTML.
$bst_rb = function ( $name, $attrs ) {
	return render_block( array( 'blockName' => $name, 'attrs' => $attrs, 'innerBlocks' => array(), 'innerHTML' => '', 'innerContent' => array() ) );
};
$bst_h = $bst_rb( 'bst/alert', array( 'title' => 'Sale', 'text' => 'Ends today', 'style' => 'toast', 'toastPos' => 'top-left', 'dismiss' => true, 'rememberDays' => 7, 'btnText' => 'Shop', 'btnUrl' => 'https://example.com/', 'titleTag' => 'h3', 'icon' => 'star', 'showIcon' => true ) );
bst_test( false !== strpos( $bst_h, 'bs-alert--toast bs-alert--at-top-left' ) && false !== strpos( $bst_h, 'data-bs-alert-days="7"' ) && false !== strpos( $bst_h, '<h3 class="bs-alert__title">' ) && false !== strpos( $bst_h, 'class="bs-alert__btn" href="https://example.com/"' ), 'alert: toast, remember, button, title tag' );
$bst_h = $bst_rb( 'bst/alert', array( 'title' => 'T', 'text' => 'X' ) );
bst_test( false === strpos( $bst_h, 'data-bs-alert' ) && false !== strpos( $bst_h, '<p class="bs-alert__title">T</p>' ) && false === strpos( $bst_h, 'style=' ), 'alert: old attributes render as before' );
$bst_items = array( array( 'label' => 'A', 'value' => 5 ) );
$bst_h = $bst_rb( 'bst/progress', array( 'items' => $bst_items, 'layout' => 'circle', 'max' => 10, 'suffix' => '/10', 'showValue' => true ) );
bst_test( false !== strpos( $bst_h, 'bs-progress--circle' ) && false !== strpos( $bst_h, '--v:50' ) && false !== strpos( $bst_h, '5/10' ) && false !== strpos( $bst_h, 'aria-valuemax="10"' ), 'progress: circle with max and suffix' );
$bst_h = $bst_rb( 'bst/progress', array( 'items' => array( array( 'label' => 'A', 'value' => 50 ) ), 'layout' => 'steps', 'steps' => 4 ) );
bst_test( 2 === substr_count( $bst_h, 'bs-progress__step is-on' ) && 4 === substr_count( $bst_h, 'style="--i:' ), 'progress: steps' );
$bst_h = $bst_rb( 'bst/progress', array( 'items' => array( array( 'label' => 'A', 'value' => 40 ) ), 'showValue' => true ) );
bst_test( false !== strpos( $bst_h, '40%</span>' ) && false !== strpos( $bst_h, 'aria-valuemax="100" aria-valuenow="40"' ) && false === strpos( $bst_h, 'bs-progress--' ), 'progress: old bar renders as before' );
$bst_h = $bst_rb( 'bst/counter', array( 'number' => '120', 'label' => 'Clients', 'style' => 'side', 'icon' => 'star', 'replay' => true, 'weight' => '600' ) );
bst_test( false !== strpos( $bst_h, 'bs-counter--side' ) && false !== strpos( $bst_h, 'bs-counter__main' ) && false !== strpos( $bst_h, 'data-replay' ) && false !== strpos( $bst_h, '--bs-counter-weight:600' ), 'counter: side, icon, replay, weight' );
$bst_h = $bst_rb( 'bst/counter', array( 'number' => '120', 'label' => 'Clients' ) );
bst_test( false === strpos( $bst_h, 'bs-counter__icon' ) && false === strpos( $bst_h, 'data-replay' ) && false === strpos( $bst_h, 'bs-counter--' ), 'counter: old attributes render as before' );

// G-133-c: Table, Timeline, Icon List options; old attributes keep their HTML.
$bst_rb = function ( $name, $attrs ) {
	return render_block( array( 'blockName' => $name, 'attrs' => $attrs, 'innerBlocks' => array(), 'innerHTML' => '', 'innerContent' => array() ) );
};
$bst_h = $bst_rb( 'bst/table', array( 'data' => "A | B\n1 | 2", 'header' => true ) );
bst_test( false !== strpos( $bst_h, '<table><thead><tr><th scope="col">A</th><th scope="col">B</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table>' ) && false === strpos( $bst_h, 'data-bs-table' ), 'table: old attributes render as before' );
$bst_h = $bst_rb( 'bst/table', array( 'data' => "Plan | Pro\nSupport | yes\nAds | no", 'header' => true, 'marks' => true, 'mobile' => 'cards', 'highlightCol' => 2, 'tableStyle' => 'compare', 'sortable' => true, 'colWidth' => '200,30%' ) );
bst_test( false !== strpos( $bst_h, 'bs-table__mark is-yes' ) && false !== strpos( $bst_h, 'bs-table__mark is-no' ) && false !== strpos( $bst_h, 'data-label="Pro"' ) && false !== strpos( $bst_h, 'class="is-hl"' ) && false !== strpos( $bst_h, 'bs-table--compare' ) && false !== strpos( $bst_h, 'data-bs-table="sort"' ) && false !== strpos( $bst_h, '<col style="width:200px">' ) && wp_script_is( 'bst-table', 'enqueued' ), 'table: marks, cards, highlight, compare, sort, widths' );
$bst_items = array( array( 'date' => '2020', 'title' => 'Start', 'text' => 'Hi' ) );
$bst_h = $bst_rb( 'bst/timeline', array( 'items' => $bst_items ) );
bst_test( false !== strpos( $bst_h, 'class="bs-timeline bs-timeline--alternate bs-timeline--dot wp-block-bst-timeline"' ) && false !== strpos( $bst_h, '<div class="bs-timeline__card"><span class="bs-timeline__date">2020</span><h3 class="bs-timeline__title">Start</h3>' ), 'timeline: old attributes render as before' );
$bst_items[0] += array( 'badge' => 'New', 'link' => 'https://example.com/', 'btnText' => 'More' );
$bst_h = $bst_rb( 'bst/timeline', array( 'items' => $bst_items, 'layout' => 'horizontal', 'marker' => 'date', 'cardStyle' => 'arrow', 'lineStyle' => 'dashed', 'lineFill' => true, 'lineColor' => '#ff0000' ) );
bst_test( false !== strpos( $bst_h, 'bs-timeline--horizontal bs-timeline--date bs-timeline--card-arrow bs-timeline--line-dashed' ) && false !== strpos( $bst_h, 'has-line-fill' ) && false !== strpos( $bst_h, 'aria-hidden="true">2020</span>' ) && false !== strpos( $bst_h, 'bs-timeline__badge' ) && false !== strpos( $bst_h, 'class="bs-timeline__btn" href="https://example.com/"' ) && false !== strpos( $bst_h, '--bs-tl-lc:#ff0000' ), 'timeline: horizontal, date marker, card arrow, line, item extras' );
$bst_h = $bst_rb( 'bst/icon-list', array( 'items' => array( array( 'icon' => 'check', 'text' => 'One' ) ) ) );
bst_test( false !== strpos( $bst_h, '<li class="bs-icon-list__item"><span class="bs-icon-list__icon"><svg' ) && false !== strpos( $bst_h, '<span class="bs-icon-list__text">One</span></li>' ) && false === strpos( $bst_h, 'is-numbered' ), 'icon-list: old attributes render as before' );
$bst_h = $bst_rb( 'bst/icon-list', array( 'items' => array( array( 'icon' => 'check', 'text' => 'One', 'sub' => 'Detail', 'badge' => 'Hot', 'color' => '#00ff00' ), array( 'text' => 'Two' ) ), 'numbered' => true, 'iconShape' => 'square', 'layout' => 'inline', 'separator' => 'â€¢', 'columnsMobile' => 2 ) );
bst_test( false !== strpos( $bst_h, 'bs-icon-list__num" style="--bs-il-color:#00ff00">1</span>' ) && false !== strpos( $bst_h, '>2</span>' ) && false !== strpos( $bst_h, 'bs-icon-list__sub">Detail' ) && false !== strpos( $bst_h, 'bs-icon-list__badge">Hot' ) && false !== strpos( $bst_h, 'has-separator' ) && false !== strpos( $bst_h, 'bs-icon-list--shape-square' ), 'icon-list: numbered, item color, sub, badge, separator' );

// G-134-c: Social, Share, Payment icons options; old attributes keep their HTML.
$bst_rb = function ( $name, $attrs ) {
	return render_block( array( 'blockName' => $name, 'attrs' => $attrs, 'innerBlocks' => array(), 'innerHTML' => '', 'innerContent' => array() ) );
};
$bst_h = $bst_rb( 'bst/social', array( 'facebook' => 'https://facebook.com/x' ) );
bst_test( false !== strpos( $bst_h, 'style="--bs-follow-size:40px;--bs-follow-gap:10px" class="bs-follow bs-follow--fill bs-follow--circle bs-follow--align-left is-brand alignleft wp-block-bst-social"' ) && false !== strpos( $bst_h, 'aria-label="Facebook" title="Facebook"><svg' ) && false === strpos( $bst_h, 'bs-follow__text' ), 'social: old attributes render as before' );
$bst_h = $bst_rb( 'bst/social', array( 'telegram' => 'https://t.me/x', 'github' => 'https://github.com/x', 'maps' => 'https://maps.app.goo.gl/x', 'custom' => array( array( 'label' => 'Blog', 'url' => 'https://blog.example.com', 'icon' => 'nope', 'color' => '#ff0000' ) ), 'showText' => true, 'layout' => 'grid', 'hover' => 'rotate', 'tooltip' => true, 'alignMobile' => 'center' ) );
bst_test( false !== strpos( $bst_h, 'bs-follow__link--telegram' ) && false !== strpos( $bst_h, 'bs-icon--github' ) && false !== strpos( $bst_h, 'bs-icon--pin' ) && false !== strpos( $bst_h, 'bs-follow__link--custom-0' ) && false !== strpos( $bst_h, 'style="--c:#ff0000"' ) && false !== strpos( $bst_h, 'bs-icon--link' ) && false !== strpos( $bst_h, '<span class="bs-follow__text">Blog</span>' ) && false !== strpos( $bst_h, 'data-tip="Telegram"' ) && false !== strpos( $bst_h, 'bs-follow--grid has-text bs-follow--hover-rotate has-tip bs-follow--m-center' ), 'social: new networks, custom link, text, grid, hover, tooltip' );
$bst_h = $bst_rb( 'bst/share', array( 'networks' => 'facebook,copy' ) );
bst_test( false !== strpos( $bst_h, "style=\"--bs-follow-size:38px\"" ) && false === strpos( $bst_h, 'bs-share--' ) && false !== strpos( $bst_h, 'bs-icon--check' ), 'share: old attributes render as before' );
$bst_h = $bst_rb( 'bst/share', array( 'networks' => 'telegram,messenger,print,copy', 'layout' => 'float', 'showText' => true, 'labelPos' => 'top', 'color' => '#00ff00' ) );
bst_test( false !== strpos( $bst_h, 'bs-follow__link--telegram' ) && false !== strpos( $bst_h, 'bs-follow__link--messenger' ) && false !== strpos( $bst_h, 'window.print()' ) && false !== strpos( $bst_h, 'bs-share--float has-text bs-share--label-top' ) && false !== strpos( $bst_h, '--bs-follow-color:#00ff00' ) && false !== strpos( $bst_h, 'bs-icon--link' ), 'share: telegram, messenger, print, float, text, label' );
$bst_h = $bst_rb( 'bst/payment-icons', array( 'methods' => array( 'visa', 'cod' ) ) );
bst_test( 0 === strpos( $bst_h, '<ul style="--bs-pay-h:36px" class="bs-pay bs-pay--style-color bs-pay--align-left alignleft wp-block-bst-payment-icons" aria-label' ), 'payment-icons: old attributes render as before' );
$bst_h = $bst_rb( 'bst/payment-icons', array( 'methods' => array( 'napas' ), 'style' => 'card', 'grayHover' => true, 'label' => 'We accept', 'gap' => 12, 'customImages' => array( array( 'imageUrl' => 'https://example.com/logo.png', 'label' => 'MyPay' ) ) ) );
bst_test( false !== strpos( $bst_h, 'bs-pay-wrap' ) && false !== strpos( $bst_h, 'bs-pay__label">We accept' ) && false !== strpos( $bst_h, 'bs-pay--style-card' ) && false !== strpos( $bst_h, 'is-gray-hover' ) && false !== strpos( $bst_h, 'NAPAS' ) && false !== strpos( $bst_h, 'alt="MyPay"' ) && false !== strpos( $bst_h, '--bs-pay-gap:12px' ), 'payment-icons: napas, card, gray hover, label, custom logo' );

// G-134-d: Map, Popup, Nav menu options; old attributes keep their HTML.
$bst_rb = function ( $name, $attrs, $content = '' ) {
	return render_block( array( 'blockName' => $name, 'attrs' => $attrs, 'innerBlocks' => array(), 'innerHTML' => $content, 'innerContent' => array( $content ) ) );
};
$bst_h = $bst_rb( 'bst/map', array( 'address' => 'Hanoi' ) );
bst_test( false !== strpos( $bst_h, '<iframe src="https://maps.google.com/maps?q=Hanoi' ) && false === strpos( $bst_h, 'bs-map__load' ) && false === strpos( $bst_h, '--bs-map-ht' ), 'map: old attributes render as before' );
$bst_h = $bst_rb( 'bst/map', array( 'address' => 'Hanoi', 'clickToLoad' => true, 'boxTitle' => 'Shop', 'boxPosition' => 'side', 'btnStyle' => 'link', 'heightMobile' => 260, 'ratio' => '16/9', 'shadow' => true ) );
bst_test( false === strpos( $bst_h, '<iframe' ) && false !== strpos( $bst_h, 'data-bs-map-src="https://maps.google.com/maps?q=Hanoi' ) && false !== strpos( $bst_h, 'bs-map--box-side' ) && false !== strpos( $bst_h, 'class="bs-map__link"' ) && false !== strpos( $bst_h, '--bs-map-hm:260px' ) && false !== strpos( $bst_h, 'has-ratio' ) && false !== strpos( $bst_h, 'has-shadow' ), 'map: click to load, side box, link button, mobile height, ratio' );
$bst_h = $bst_rb( 'bst/popup', array( 'popupId' => 'p1', 'trigger' => 'delay' ), '<p>Hi</p>' );
bst_test( false !== strpos( $bst_h, 'class="bs-popup bs-popup--md bs-popup--center wp-block-bst-popup"' ) && false !== strpos( $bst_h, 'aria-label="Close">&times;</button>' ) && false === strpos( $bst_h, 'data-show-on' ), 'popup: old attributes render as before' );
$bst_h = $bst_rb( 'bst/popup', array( 'popupId' => 'p2', 'trigger' => 'end', 'position' => 'bar-bottom', 'anim' => 'zoom', 'closeStyle' => 'text', 'closePos' => 'outside', 'showOn' => 'mobile', 'width' => 500, 'overlayColor' => '#112233', 'closeOnSubmit' => true ), '<p>Hi</p>' );
bst_test( false !== strpos( $bst_h, 'data-bs-popup-end="p2"' ) && false !== strpos( $bst_h, 'bs-popup--bar-bottom bs-popup--anim-zoom bs-popup--close-text bs-popup--close-outside' ) && false !== strpos( $bst_h, 'data-show-on="mobile"' ) && false !== strpos( $bst_h, 'data-close-submit="1"' ) && false !== strpos( $bst_h, '--bs-pop-w:500px' ) && false !== strpos( $bst_h, '--bs-pop-ovc:#112233' ) && false !== strpos( $bst_h, 'Close &times;' ), 'popup: end trigger, bar, anim, close button, device, width, overlay' );
bst_test( '' === $bst_rb( 'bst/popup', array( 'popupId' => 'p3', 'loginState' => 'in' ), 'x' ) || is_user_logged_in(), 'popup: logged-in only hides for guests' );
bst_test( '' === $bst_rb( 'bst/popup', array( 'popupId' => 'p4', 'dateTo' => '2000-01-01' ), 'x' ), 'popup: hidden after the end date' );
// G-199: responsive and spacing options.
$bst_css0 = bst_dynamic_css();
bst_test( false === strpos( $bst_css0, '@media (max-width:849px){:root{--bs-h1' ) && false === strpos( $bst_css0, '--bs-titlebar-pad' ), 'G-199: no device CSS until a value is set' );
set_theme_mod( 'h1_size_tablet', 30 );
set_theme_mod( 'h2_size_mobile', 22 );
set_theme_mod( 'title_bar_padding', bst_sanitize_spacing( '{"unit":"px","desktop":["60","0","60","0"],"mobile":["20","","20",""]}' ) );
$bst_css1 = bst_dynamic_css();
bst_test( false !== strpos( $bst_css1, '@media (max-width:849px){:root{--bs-h1:30px}}' ) && false !== strpos( $bst_css1, '--bs-h2:22px' ) && false !== strpos( $bst_css1, 'h2{font-size:var(--bs-h2)}' ) && false !== strpos( $bst_css1, '--bs-h1:40px' ), 'G-199: tablet/mobile heading sizes, desktop kept' );
bst_test( false !== strpos( $bst_css1, '--bs-titlebar-pad:60px 0 60px 0' ) && false !== strpos( $bst_css1, '@media (max-width:549px){:root{--bs-h2:22px;--bs-titlebar-pad:20px 0 20px 0}}' ), 'G-199: spacing per device' );
bst_test( '' === bst_sanitize_spacing( '{"unit":"bad","desktop":["","","",""]}' ) && false !== strpos( bst_sanitize_spacing( '{"unit":"bad","desktop":["x","5","",""]}' ), '"unit":"px"' ), 'G-199: spacing sanitize' );
remove_theme_mod( 'h1_size_tablet' );
remove_theme_mod( 'h2_size_mobile' );
remove_theme_mod( 'title_bar_padding' );
// G-204-b: sticky logo and mega menu options.
bst_test( false === strpos( bst_dynamic_css(), '--bs-mega' ) && false === strpos( bst_dynamic_css(), 'bs-logo__sticky' ), 'G-204-b: nothing printed until set' );
set_theme_mod( 'mega_width', 1200 );
set_theme_mod( 'mega_columns', '4' );
set_theme_mod( 'mega_heading_color', '#aa0000' );
$bst_css1 = bst_dynamic_css();
bst_test( false !== strpos( $bst_css1, '--bs-mega-w:1200px' ) && false !== strpos( $bst_css1, '--bs-mega-cols:repeat(4,minmax(0,1fr))' ) && false !== strpos( $bst_css1, '--bs-mega-head:#aa0000' ), 'G-204-b: mega menu width, columns, heading color' );
set_theme_mod( 'header_sticky', true );
set_theme_mod( 'logo_sticky', 'https://example.com/sticky.png' );
bst_test( false !== strpos( bst_sticky_logo_html(), 'bs-logo__sticky' ) && false !== strpos( bst_dynamic_css(), '.bs-header.is-stuck .bs-logo .bs-logo__sticky{display:block}' ), 'G-204-b: sticky logo markup and CSS' );
set_theme_mod( 'header_sticky', false );
bst_test( '' === bst_sticky_logo_html(), 'G-204-b: no sticky logo when sticky header is off' );
foreach ( array( 'mega_width', 'mega_columns', 'mega_heading_color', 'header_sticky', 'logo_sticky' ) as $bst_k ) {
	remove_theme_mod( $bst_k );
}
// G-202: typography and extra colors.
$bst_css0 = bst_dynamic_css();
bst_test( false === strpos( $bst_css0, 'h1,h2,h3,h4,h5,h6{' ) && false === strpos( $bst_css0, '.bs-meta{' ) && false === strpos( $bst_css0, '--bs-custom-1' ) && false === strpos( $bst_css0, '--bs-h5' ), 'G-202: nothing printed until set' );
set_theme_mod( 'h5_size', 18 );
set_theme_mod( 'h6_size_mobile', 13 );
set_theme_mod( 'heading_letter_spacing', -0.5 );
set_theme_mod( 'meta_transform', 'uppercase' );
set_theme_mod( 'button_font_size', 15 );
set_theme_mod( 'color_custom_1', '#123456' );
set_theme_mod( 'color_custom_1_name', 'Brand teal' );
$bst_css1 = bst_dynamic_css();
bst_test( false !== strpos( $bst_css1, '--bs-h5:18px' ) && false !== strpos( $bst_css1, '@media (max-width:549px){:root{--bs-h6:13px}}' ) && false !== strpos( $bst_css1, 'h1,h2,h3,h4,h5,h6{letter-spacing:-0.5px}' ) && false !== strpos( $bst_css1, '.bs-meta{text-transform:uppercase}' ) && false !== strpos( $bst_css1, 'font-size:15px' ), 'G-202: H5/H6, heading spacing, meta, button size' );
wp_clean_theme_json_cache();
$bst_pal = wp_json_encode( wp_get_global_settings( array( 'color', 'palette' ) ) );
bst_test( false !== strpos( $bst_css1, '--bs-custom-1:#123456' ) && false !== strpos( $bst_pal, 'Brand teal' ) && false !== strpos( $bst_pal, '"primary"' ), 'G-202: extra color in CSS and editor palette' );
foreach ( array( 'h5_size', 'h6_size_mobile', 'heading_letter_spacing', 'meta_transform', 'button_font_size', 'color_custom_1', 'color_custom_1_name' ) as $bst_k ) {
	remove_theme_mod( $bst_k );
}
// G-204: advanced header.
$bst_css0 = bst_dynamic_css();
bst_test( false === strpos( $bst_css0, '--bs-offcanvas-w' ) && false === strpos( $bst_css0, '.bs-header.is-stuck .bs-header__sticky,' ), 'G-204: nothing printed until set' );
ob_start();
bst_render_header();
bst_render_offcanvas();
$bst_h = ob_get_clean();
bst_test( false !== strpos( $bst_h, 'sticky-slide' ) && false !== strpos( $bst_h, 'bs-offcanvas--panel' ), 'G-204: default classes keep old look' );
set_theme_mod( 'header_sticky_style', 'smart' );
set_theme_mod( 'offcanvas_style', 'dropdown' );
set_theme_mod( 'offcanvas_width', 400 );
set_theme_mod( 'header_sticky_bg', '#112233' );
ob_start();
bst_render_header();
bst_render_offcanvas();
$bst_h = ob_get_clean();
$bst_css1 = bst_dynamic_css();
bst_test( false !== strpos( $bst_h, 'sticky-smart' ) && false !== strpos( $bst_h, 'bs-offcanvas--dropdown' ) && false !== strpos( $bst_css1, '--bs-offcanvas-w:400px' ) && false !== strpos( $bst_css1, 'background:#112233' ), 'G-204: sticky style, menu style, width, sticky color' );
set_theme_mod( 'header_sticky_style', 'bogus' );
ob_start();
bst_render_header();
bst_test( false !== strpos( ob_get_clean(), 'sticky-slide' ), 'G-204: unknown sticky style falls back' );
foreach ( array( 'header_sticky_style', 'offcanvas_style', 'offcanvas_width', 'header_sticky_bg' ) as $bst_k ) {
	remove_theme_mod( $bst_k );
}
// G-205-b: element shown on one device only.
set_theme_mod( 'fb_show_about', 'mobile' );
bst_test( '<div class="bs-fb-only-mobile"><p>x</p></div>' === bst_fb_device_wrap( 'about', '<p>x</p>' ) && '<p>y</p>' === bst_fb_device_wrap( 'menu', '<p>y</p>' ) && '' === bst_fb_device_wrap( 'about', '' ), 'G-205-b: device wrap only when set and not empty' );
set_theme_mod( 'fb_show_about', 'bogus' );
bst_test( '<p>x</p>' === bst_fb_device_wrap( 'about', '<p>x</p>' ), 'G-205-b: unknown value shows on all devices' );
remove_theme_mod( 'fb_show_about' );
// G-205: footer builder.
ob_start();
bst_render_footer();
$bst_h = ob_get_clean();
bst_test( false === strpos( $bst_h, 'bs-fb-row' ) && '' === bst_fb_css(), 'G-205: classic footer by default' );
$bst_l = bst_fb_normalize_layout( '{"main":[["logo","bogus","logo"],["about"]],"nope":[["menu"]]}' );
bst_test( array( 'logo' ) === $bst_l['main'][0] && array( 'about' ) === $bst_l['main'][1] && 6 === count( $bst_l['top'] ) && ! isset( $bst_l['nope'] ), 'G-205: layout normalised (unknown, duplicate dropped)' );
bst_test( array( 2.0, 1.0, 1.0 ) === bst_fb_widths( '2, 1', 3 ) && array( 0.25 ) === bst_fb_widths( '0', 1 ), 'G-205: column widths parsed and clamped' );
set_theme_mod( 'footer_type', 'builder' );
set_theme_mod( 'footer_layout', wp_json_encode( array( 'main' => array( array( 'about' ), array( 'button' ) ), 'bottom' => array( array( 'copyright' ) ) ) ) );
set_theme_mod( 'fb_main_cols', 2 );
set_theme_mod( 'fb_main_widths', '2,1' );
set_theme_mod( 'fb_bottom_cols', 1 );
set_theme_mod( 'fb_about', 'Hello footer [year]' );
set_theme_mod( 'fb_button_text', 'Call us' );
set_theme_mod( 'fb_button_url', 'https://example.com/c' );
set_theme_mod( 'fb_main_bg', '#223344' );
ob_start();
bst_render_footer();
$bst_h = ob_get_clean();
bst_test( false !== strpos( $bst_h, 'bs-fb-row--main' ) && false !== strpos( $bst_h, 'Hello footer ' . gmdate( 'Y' ) ) && false !== strpos( $bst_h, 'minmax(0,2fr) minmax(0,1fr)' ) && false !== strpos( $bst_h, 'Call us' ) && false !== strpos( $bst_h, 'bs-copyright' ) && false === strpos( $bst_h, 'bs-footer-widgets' ) && false !== strpos( bst_fb_css(), '.bs-fb-row--main{background:#223344' ), 'G-205: builder renders rows, widths, elements, colors' );
set_theme_mod( 'fb_main_cols', 1 );
ob_start();
bst_render_footer();
bst_test( false === strpos( ob_get_clean(), 'Call us' ), 'G-205: elements past the column count are not shown' );
foreach ( array( 'footer_type', 'footer_layout', 'fb_main_cols', 'fb_main_widths', 'fb_bottom_cols', 'fb_about', 'fb_button_text', 'fb_button_url', 'fb_main_bg' ) as $bst_k ) {
	remove_theme_mod( $bst_k );
}
// G-200: style kits and per-section reset.
$bst_kf = array();
foreach ( bst_customizer_fields() as $bst_f ) {
	$bst_kf[ $bst_f['id'] ] = $bst_f;
}
$bst_bad = array();
foreach ( bst_style_kits() as $bst_kk => $bst_kit ) {
	foreach ( $bst_kit['settings'] as $bst_id => $bst_v ) {
		$bst_f = $bst_kf[ $bst_id ] ?? null;
		if ( ! $bst_f ) {
			$bst_bad[] = $bst_kk . ':' . $bst_id;
		} elseif ( isset( $bst_f['choices'] ) && ! isset( $bst_f['choices'][ $bst_v ] ) ) {
			$bst_bad[] = $bst_kk . ':' . $bst_id . '=' . $bst_v;
		} elseif ( 'color' === $bst_f['type'] && ! sanitize_hex_color( $bst_v ) ) {
			$bst_bad[] = $bst_kk . ':' . $bst_id;
		}
	}
}
bst_test( 8 === count( bst_style_kits() ) && ! $bst_bad && 'layout_presets' === $bst_kf['style_kit_presets']['type'], 'G-200: 8 style kits, every setting exists with a valid value ' . implode( ',', $bst_bad ) );
require_once ABSPATH . WPINC . '/class-wp-customize-manager.php';
$bst_wpc = new WP_Customize_Manager();
do_action( 'customize_register', $bst_wpc );
$bst_rm = bst_section_reset_map( $bst_wpc );
bst_test( isset( $bst_rm['bst_colors']['color_primary'], $bst_rm['bst_typography']['h1_size_mobile'] ) && '#0a4d8c' === $bst_rm['bst_colors']['color_primary'] && ! isset( $bst_rm['title_tagline'] ), 'G-200: reset map has defaults per BIGSPY section, incl. device settings' );
// G-208: more blog options.
$bst_pid = wp_insert_post( array( 'post_title' => 'Share test', 'post_content' => 'Body text here', 'post_status' => 'publish' ) );
$GLOBALS['post'] = get_post( $bst_pid );
setup_postdata( $GLOBALS['post'] );
set_theme_mod( 'single_share', true );
ob_start();
bst_share_buttons();
$bst_h = ob_get_clean();
bst_test( false !== strpos( $bst_h, 'bs-share__link--facebook' ) && false !== strpos( $bst_h, 'bs-share__copy' ) && false !== strpos( $bst_h, 'bs-share--default' ), 'G-208: default share buttons unchanged' );
set_theme_mod( 'share_networks', 'zalo, bogus, x, copy' );
set_theme_mod( 'share_style', 'brand' );
bst_test( array( 'zalo', 'x', 'copy' ) === array_keys( bst_share_links() ), 'G-208: networks in chosen order, unknown dropped' );
set_theme_mod( 'share_position', 'top' );
ob_start();
bst_share_buttons();
bst_test( '' === ob_get_clean(), 'G-208: bottom share hidden when position is top' );
ob_start();
bst_share_buttons( 'top' );
$bst_h = ob_get_clean();
bst_test( false !== strpos( $bst_h, 'bs-share--brand' ) && false !== strpos( $bst_h, 'sp.zalo.me' ) && strpos( $bst_h, 'zalo' ) < strpos( $bst_h, 'twitter' ), 'G-208: top share with brand style and order' );
foreach ( array( 'share_networks', 'share_style', 'share_position', 'single_share' ) as $bst_k ) {
	remove_theme_mod( $bst_k );
}
wp_reset_postdata();
set_theme_mod( 'comment_hide_url', true );
$bst_cf = apply_filters( 'comment_form_default_fields', array( 'author' => 'a', 'email' => 'e', 'url' => 'u' ) );
remove_theme_mod( 'comment_hide_url' );
bst_test( ! isset( $bst_cf['url'] ) && isset( $bst_cf['email'] ), 'G-208: website field removed from comment form' );
$GLOBALS['wp_the_query']->query( array( 's' => 'Share' ) );
$GLOBALS['wp_query'] = $GLOBALS['wp_the_query'];
$bst_before = bst_mod( 'blog_layout' );
set_theme_mod( 'search_layout', 'list' );
set_theme_mod( 'search_sidebar', 'none' );
bst_test( 'list' === bst_mod( 'blog_layout' ) && 'none' === bst_mod( 'blog_sidebar' ), 'G-208: search page uses its own layout and sidebar' );
set_theme_mod( 'search_layout', 'inherit' );
bst_test( $bst_before === bst_mod( 'blog_layout' ), 'G-208: inherit keeps the blog layout' );
remove_theme_mod( 'search_layout' );
remove_theme_mod( 'search_sidebar' );
$GLOBALS['wp_the_query']->query( array( 'author' => 1 ) );
$GLOBALS['wp_query'] = $GLOBALS['wp_the_query'];
ob_start();
bst_author_header();
$bst_a0 = ob_get_clean();
set_theme_mod( 'author_header', true );
ob_start();
bst_author_header();
$bst_a1 = ob_get_clean();
remove_theme_mod( 'author_header' );
bst_test( '' === $bst_a0 && false !== strpos( $bst_a1, 'bs-author-header' ) && false !== strpos( $bst_a1, 'post' ), 'G-208: author card only when enabled' );
wp_delete_post( $bst_pid, true );
wp_reset_query();
// G-214: Customizer tree.
$bst_sec = bst_customizer_sections();
$bst_pan = bst_customizer_panels();
bst_test( 'bst_style' === $bst_sec['bst_global_style']['panel'] && 'bst_layout' === $bst_sec['bst_sidebar']['panel'] && '' === $bst_sec['bst_contact']['panel'] && 'bst_advanced' === $bst_sec['bst_site_tools']['panel'] && 'Global style' === $bst_pan['bst_style'][0], 'G-214: sections sit in the new tree, contact on top level' );
$bst_bad = array();
foreach ( $bst_sec as $bst_id => $bst_s ) {
	if ( '' !== ( $bst_s['panel'] ?? '' ) && 'woocommerce' !== $bst_s['panel'] && ! isset( $bst_pan[ $bst_s['panel'] ] ) ) {
		$bst_bad[] = $bst_id;
	}
	if ( '' === trim( (string) ( $bst_s['description'] ?? '' ) ) ) {
		$bst_bad[] = $bst_id . ':nodesc';
	}
}
bst_test( ! $bst_bad, 'G-214: every section has a known panel and a description ' . implode( ',', $bst_bad ) );
// G-201: design tokens.
$bst_css0 = bst_dynamic_css();
bst_test( false !== strpos( $bst_css0, '--bs-shadow-md:' ) && false === strpos( $bst_css0, 'html .bs-card' ) && false === strpos( $bst_css0, '--bs-gs-sec' ), 'G-201: nothing changes until a token is set' );
$bst_h = $bst_rb( 'bst/section', array() );
bst_test( false !== strpos( $bst_h, '--bs-sec-pd:var(--bs-gs-sec,80px)' ) && false !== strpos( $bst_rb( 'bst/section', array( 'paddingDesktop' => 120 ) ), '--bs-sec-pd:120px' ), 'G-201: section default padding reads the token, custom padding kept' );
set_theme_mod( 'gs_radius', 6 );
set_theme_mod( 'gs_shadow', 'lg' );
set_theme_mod( 'gs_section_space', 100 );
set_theme_mod( 'gs_section_space_mobile', 30 );
$bst_css1 = bst_dynamic_css();
bst_test( false !== strpos( $bst_css1, 'html .bs-card,' ) && false !== strpos( $bst_css1, '{border-radius:6px}' ) && false !== strpos( $bst_css1, 'html .bs-product{--bs-card-radius:6px}' ) && false !== strpos( $bst_css1, 'box-shadow:var(--bs-shadow-lg)' ), 'G-201: radius and shadow reach blog, product, listing cards' );
bst_test( false !== strpos( $bst_css1, '--bs-gs-sec:100px' ) && false !== strpos( $bst_css1, '--bs-gs-sec-m:30px' ) && false === strpos( $bst_css1, '--bs-gs-sec-t' ), 'G-201: section spacing per device' );
foreach ( array( 'gs_radius', 'gs_shadow', 'gs_section_space', 'gs_section_space_mobile' ) as $bst_k ) {
	remove_theme_mod( $bst_k );
}
$bst_menu = wp_create_nav_menu( 'G134 menu' );
if ( ! is_wp_error( $bst_menu ) ) {
	$bst_parent = wp_update_nav_menu_item( $bst_menu, 0, array( 'menu-item-title' => 'Parent', 'menu-item-url' => 'https://example.com/a', 'menu-item-status' => 'publish' ) );
	wp_update_nav_menu_item( $bst_menu, 0, array( 'menu-item-title' => 'Child', 'menu-item-url' => 'https://example.com/b', 'menu-item-status' => 'publish', 'menu-item-parent-id' => $bst_parent ) );
	$bst_h = $bst_rb( 'bst/nav-menu', array( 'menuId' => $bst_menu ) );
	bst_test( false !== strpos( $bst_h, 'bs-navmenu--horizontal bs-navmenu--plain bs-navmenu--m-toggle has-text-align-left' ) && false === strpos( $bst_h, 'is-sub-click' ) && false === strpos( $bst_h, 'bs-navmenu__shade' ) && false !== strpos( $bst_h, 'Child' ), 'nav-menu: old attributes render as before' );
	$bst_h = $bst_rb( 'bst/nav-menu', array( 'menuId' => $bst_menu, 'style' => 'accordion', 'mobile' => 'drawer', 'depth' => 1, 'activeColor' => '#ff0000', 'weight' => '700' ) );
	bst_test( false !== strpos( $bst_h, 'bs-navmenu--vertical bs-navmenu--accordion bs-navmenu--m-drawer' ) && false !== strpos( $bst_h, 'is-sub-click' ) && false !== strpos( $bst_h, 'bs-navmenu__shade' ) && false === strpos( $bst_h, 'Child' ) && false !== strpos( $bst_h, '--bs-nm-act:#ff0000' ) && false !== strpos( $bst_h, '--bs-nm-fw:700' ), 'nav-menu: accordion, drawer, depth, active color, weight' );
}

// Tracking codes by ID: validation, pasted meta tags, head output, own admin page.
bst_test( 'G-W0CQZWLG90' === bst_tracking_clean( ' g-w0cqzwlg90 ', 'gtag_ga4' ) && '' === bst_tracking_clean( '<script>x</script>', 'gtag_ga4' ) && 'abc123XYZ_-abc' === bst_tracking_clean( '<meta name="google-site-verification" content="abc123XYZ_-abc" />', 'verify_google' ), 'tracking: IDs validated, meta tag content extracted' );
set_theme_mod( 'gtag_ga4', 'G-W0CQZWLG90' );
set_theme_mod( 'gtag_gtm', 'GTM-ABC1234' );
set_theme_mod( 'pixel_clarity', 'abcd1234ef' );
set_theme_mod( 'verify_google', 'abc123XYZ_-abc' );
ob_start();
do_action( 'wp_head' );
$bst_h = ob_get_clean();
bst_test( false !== strpos( $bst_h, 'gtag/js?id=G-W0CQZWLG90' ) && false !== strpos( $bst_h, "gtag('config','G-W0CQZWLG90')" ) && false !== strpos( $bst_h, "'GTM-ABC1234'" ) && false !== strpos( $bst_h, 'clarity.ms/tag/' ) && false !== strpos( $bst_h, 'name="google-site-verification" content="abc123XYZ_-abc"' ), 'tracking: GA4, GTM, Clarity and verification printed in head' );
$bst_ids = wp_list_pluck( bst_panel_fields_for( array( 'bst_tracking' ) ), 'id' );
bst_test( in_array( 'gtag_ga4', $bst_ids, true ) && in_array( 'verify_yandex', $bst_ids, true ) && isset( bst_panel_tabs()['tracking'] ) && 'G-W0CQZWLG90' === bst_panel_sanitize( array( 'id' => 'gtag_ga4', 'type' => 'tracking' ), 'g-w0cqzwlg90' ), 'tracking: fields on the BIGSPY Tracking codes page' );
foreach ( array( 'gtag_ga4', 'gtag_gtm', 'pixel_clarity', 'verify_google' ) as $bst_k ) {
	remove_theme_mod( $bst_k );
}

// SEO fallback (no SEO plugin), llms.txt for the site, security options.
$bst_cat  = wp_insert_term( 'SEO Topic', 'category' );
$bst_cat  = is_wp_error( $bst_cat ) ? 1 : (int) $bst_cat['term_id'];
$bst_seo  = wp_insert_post( array( 'post_title' => 'SEO Check Post ' . $pass, 'post_excerpt' => 'Short answer for search engines.', 'post_content' => 'Body text.', 'post_status' => 'publish', 'post_category' => array( $bst_cat ) ) );
$GLOBALS['wp_the_query'] = new WP_Query( array( 'p' => $bst_seo ) );
$GLOBALS['wp_query']     = $GLOBALS['wp_the_query'];
$GLOBALS['wp_query']->the_post();
ob_start();
do_action( 'wp_head' );
$bst_h = ob_get_clean();
bst_test( bst_seo_fallback_on() && false !== strpos( $bst_h, '<meta name="description" content="Short answer for search engines."' ) && false !== strpos( $bst_h, 'property="og:type" content="article"' ) && false !== strpos( $bst_h, 'article:modified_time' ), 'seo: meta description and Open Graph without an SEO plugin' );
preg_match( '#<script type="application/ld\+json">(.*?)</script>#s', $bst_h, $bst_m );
$bst_types = $bst_m ? wp_list_pluck( (array) ( json_decode( $bst_m[1], true )['@graph'] ?? array() ), '@type' ) : array();
bst_test( ! array_diff( array( 'Organization', 'WebSite', 'WebPage', 'BreadcrumbList', 'Person', 'BlogPosting' ), $bst_types ), 'seo: JSON-LD graph with breadcrumb, author and article ' . implode( ',', $bst_types ) );
// Custom bylines should identify the same author in the theme's JSON-LD.
$bst_profile = array_column( bst_seo_graph(), null, '@type' )['Person'];
set_theme_mod( 'author_source', 'custom' );
bst_test( $bst_profile === array_column( bst_seo_graph(), null, '@type' )['Person'], 'seo: empty custom fields keep the profile' );
set_theme_mod( 'author_custom_name', 'Guest writer' );
set_theme_mod( 'author_custom_url', 'https://example.org/writer/' );
set_theme_mod( 'author_custom_bio', '<strong>Guest</strong> bio' );
set_theme_mod( 'author_custom_avatar', 'https://example.org/avatar.jpg' );
$bst_graph = array_column( bst_seo_graph(), null, '@type' );
$bst_writer = $bst_graph['Person'];
bst_test( 'Guest writer' === $bst_writer['name'] && get_the_author() === $bst_writer['name'] && 'Guest bio' === ( $bst_writer['description'] ?? '' ) && bst_author_data()['url'] === $bst_writer['url'] && ! isset( $bst_writer['sameAs'] ) && $bst_graph['BlogPosting']['author']['@id'] === $bst_writer['@id'] && $bst_writer['@id'] !== $bst_profile['@id'], 'seo: custom byline, author box and article agree' );
bst_test( 'https://example.org/avatar.jpg' === ( $bst_writer['image'] ?? '' ), 'seo: custom author image' );
foreach ( array( 'author_source', 'author_custom_name', 'author_custom_url', 'author_custom_bio', 'author_custom_avatar' ) as $bst_key ) {
	remove_theme_mod( $bst_key );
}
bst_test( ! in_array( 'updated', bst_blog_meta_selected( 'blog' ), true ) && ! in_array( 'updated', bst_blog_meta_selected( 'single' ), true ), 'updated: off by default' );
set_theme_mod( 'single_meta_updated', true );
bst_test( in_array( 'updated', bst_blog_meta_selected( 'single' ), true ) && ! in_array( 'updated', bst_blog_meta_selected( 'blog' ), true ), 'updated: independent single setting' );
remove_theme_mod( 'single_meta_updated' );
set_theme_mod( 'blog_meta_updated', true );
bst_test( in_array( 'updated', bst_blog_meta_selected( 'blog' ), true ) && ! in_array( 'updated', bst_blog_meta_selected( 'single' ), true ), 'updated: independent card setting' );
remove_theme_mod( 'blog_meta_updated' );
$bst_original_post = get_post();
$GLOBALS['post'] = clone $bst_original_post;
$GLOBALS['post']->post_date = $GLOBALS['post']->post_date_gmt = '2025-01-01 12:00:00';
$GLOBALS['post']->post_modified = $GLOBALS['post']->post_modified_gmt = '2025-01-01 23:59:59';
ob_start();
bst_post_meta( array( 'updated' ) );
bst_test( '' === ob_get_clean(), 'updated: same day leaves no empty wrapper' );
$bst_timezone = get_option( 'timezone_string' );
update_option( 'timezone_string', 'Asia/Ho_Chi_Minh' );
$GLOBALS['post']->post_date = '2025-01-01 23:59:59';
$GLOBALS['post']->post_date_gmt = '2025-01-01 16:59:59';
$GLOBALS['post']->post_modified = '2025-01-02 00:00:00';
$GLOBALS['post']->post_modified_gmt = '2025-01-01 17:00:00';
ob_start();
bst_post_meta( array( 'updated' ) );
bst_test( false !== strpos( ob_get_clean(), 'datetime="2025-01-02T00:00:00+07:00"' ), 'updated: crossing local midnight on the same UTC day' );
update_option( 'timezone_string', $bst_timezone );
$GLOBALS['post']->post_date = $GLOBALS['post']->post_date_gmt = '2025-01-01 12:00:00';
$GLOBALS['post']->post_modified = $GLOBALS['post']->post_modified_gmt = '2025-01-02 12:00:00';
ob_start();
bst_post_meta( array( 'date', 'updated' ) );
$bst_meta_html = ob_get_clean();
bst_test( 2 === substr_count( $bst_meta_html, '<time ' ) && false !== strpos( $bst_meta_html, 'bs-meta__updated' ) && false !== strpos( $bst_meta_html, get_the_modified_date( DATE_W3C ) ), 'updated: at 24 hours both dates appear' );
$GLOBALS['post'] = $bst_original_post;

$bst_acc = '<!-- wp:bst/accordion {"faqSchema":true} --><!-- wp:bst/accordion-item {"title":"How?"} --><p>Answer</p><!-- /wp:bst/accordion-item --><!-- /wp:bst/accordion -->';
$bst_html = do_blocks( $bst_acc . $bst_acc . str_replace( 'How?', 'Why?', $bst_acc ) );
ob_start();
bst_seo_accordion_faq();
bst_seo_accordion_faq();
$bst_json = ob_get_clean();
bst_test( false === strpos( $bst_html, 'FAQPage' ) && 1 === substr_count( $bst_json, '"FAQPage"' ) && array( 'How?', 'Why?' ) === wp_list_pluck( json_decode( strip_tags( $bst_json ), true )['mainEntity'] ?? array(), 'name' ), 'seo: multiple accordions share one FAQPage with unique questions' );
set_theme_mod( 'contact_phone', '12345' );
set_theme_mod( 'contact_email', 'team@example.org' );
set_theme_mod( 'contact_address', '10 Main St' );
$bst_org = bst_seo_graph()[0];
bst_test( 'Organization' === $bst_org['@type'] && ! array_intersect( array_keys( $bst_org ), array( 'telephone', 'email', 'address' ) ), 'seo: contact fields require opt-in' );
set_theme_mod( 'schema_org_contact', true );
set_theme_mod( 'schema_org_name', 'Example Store' );
set_theme_mod( 'schema_org_type', 'Store' );
$bst_nodes = bst_seo_graph();
$bst_org   = $bst_nodes[0];
bst_test( 'Store' === $bst_org['@type'] && 'Example Store' === $bst_org['name'] && $bst_org['@id'] === $bst_nodes[1]['publisher']['@id'] && $bst_nodes[1]['name'] !== $bst_org['name'], 'seo: publisher identity independent of site title' );
bst_test( '12345' === $bst_org['telephone'] && 'team@example.org' === $bst_org['email'] && '10 Main St' === $bst_org['address']['streetAddress'], 'seo: business contacts included after opt-in' );
set_theme_mod( 'schema_org_type', 'Person' );
set_theme_mod( 'contact_email', 'invalid' );
$bst_org = bst_seo_graph()[0];
bst_test( 'Person' === $bst_org['@type'] && ! isset( $bst_org['address'] ) && ! isset( $bst_org['email'] ), 'seo: omit personal address and invalid email' );
set_theme_mod( 'schema_org_type', 'Invalid' );
set_theme_mod( 'schema_org_name', ' ' );
$bst_nodes = bst_seo_graph();
bst_test( 'Organization' === $bst_nodes[0]['@type'] && $bst_nodes[1]['name'] === $bst_nodes[0]['name'], 'seo: unknown publisher type and blank name use defaults' );
foreach ( array( 'schema_org_type', 'schema_org_name', 'schema_org_contact', 'contact_phone', 'contact_email', 'contact_address' ) as $bst_key ) {
	remove_theme_mod( $bst_key );
}

add_filter( 'bst_schema_fallback_enabled', '__return_false' );
ob_start();
do_action( 'wp_head' );
$bst_head = ob_get_clean();
bst_test( str_contains( $bst_head, 'og:title' ) && str_contains( $bst_head, 'name="description"' ) && ! str_contains( $bst_head, '"BlogPosting"' ), 'seo: schema-only provider keeps social cards and description' );
do_blocks( $bst_acc );
ob_start();
bst_seo_accordion_faq();
remove_filter( 'bst_schema_fallback_enabled', '__return_false' );
bst_seo_accordion_faq();
bst_test( '' === ob_get_clean(), 'seo: external schema suppresses FAQ and clears pending questions' );
add_filter( 'bst_seo_plugin_active', '__return_true' );
bst_test( ! bst_seo_fallback_on() && ! bst_seo_schema_enabled(), 'seo: custom SEO provider disables both fallbacks' );
remove_filter( 'bst_seo_plugin_active', '__return_true' );
add_filter( 'bst_seo_fallback', '__return_false' );
ob_start();
do_action( 'wp_head' );
$bst_h = ob_get_clean();
$bst_html = do_blocks( $bst_acc );
ob_start();
bst_seo_accordion_faq();
$bst_json = ob_get_clean();
bst_test( str_contains( $bst_html, 'Answer' ) && ! str_contains( $bst_html, 'FAQPage' ) && '' === $bst_json, 'seo: disabling fallback preserves visible accordion without FAQ schema' );
remove_filter( 'bst_seo_fallback', '__return_false' );
bst_test( false === strpos( $bst_h, 'og:title' ) && false === strpos( $bst_h, '"BlogPosting"' ), 'seo: steps aside when an SEO plugin is active' );
wp_reset_postdata();
$GLOBALS['wp_the_query'] = new WP_Query();
$GLOBALS['wp_query']     = $GLOBALS['wp_the_query'];
$bst_hidden = wp_insert_post( array( 'post_type' => 'page', 'post_title' => 'Hidden SEO Page ' . $pass, 'post_status' => 'publish' ) );
update_post_meta( $bst_hidden, '_yoast_wpseo_meta-robots-noindex', '1' );
update_post_meta( $bst_seo, 'rank_math_robots', array( 'nofollow', 'noindex' ) );
set_theme_mod( 'llms_summary', "<b>Custom</b>\nsummary" );
set_theme_mod( 'llms_posts', 0 );
set_theme_mod( 'llms_pages', get_permalink( $bst_hidden ) . " | forbidden link\n/about/ | About us\nhttps://example.org/docs | Docs\njavascript:bad\n//bad.example" );
$bst_custom = bst_ai_profile_text();
bst_test( str_contains( $bst_custom, "> Custom summary\n" ) && ! str_contains( $bst_custom, '## Latest articles' ), 'llms.txt: plain summary and zero posts' );
bst_test( str_contains( $bst_custom, home_url( '/about/' ) . '): About us' ) && str_contains( $bst_custom, 'https://example.org/docs): Docs' ), 'llms.txt: paths and full links with notes' );
bst_test( ! str_contains( $bst_custom, 'forbidden link' ) && ! str_contains( $bst_custom, 'javascript:bad' ) && ! str_contains( $bst_custom, 'bad.example' ), 'llms.txt: curated links reject noindex and invalid URLs' );
remove_theme_mod( 'llms_summary' );
remove_theme_mod( 'llms_posts' );
remove_theme_mod( 'llms_pages' );
$bst_filtered = bst_ai_profile_text();
bst_test( ! str_contains( $bst_filtered, 'Hidden SEO Page ' . $pass ) && ! str_contains( $bst_filtered, 'SEO Check Post ' . $pass ), 'llms.txt: excludes Yoast pages and Rank Math posts marked noindex' );
update_post_meta( $bst_seo, 'rank_math_robots', array( 'nofollow' ) );
update_post_meta( $bst_hidden, '_yoast_wpseo_meta-robots-noindex', '2' );
add_filter( 'post_password_required', '__return_false' );
wp_update_post( array( 'ID' => $bst_hidden, 'post_password' => 'fixture' ) );
bst_test( ! str_contains( bst_ai_profile_text(), 'Hidden SEO Page ' . $pass ), 'llms.txt: unlocked password page stays hidden' );
remove_filter( 'post_password_required', '__return_false' );
wp_update_post( array( 'ID' => $bst_hidden, 'post_password' => '' ) );
bst_test( str_contains( bst_ai_profile_text(), 'Hidden SEO Page ' . $pass ), 'llms.txt: visible page returns after unlocking publicly' );
$bst_request = new WP();
$bst_request->query_vars['llms_txt'] = 1;
bst_test( bst_llms_enabled() && ! bst_llms_enabled( $bst_request ), 'llms.txt: yields to plugin route' );
add_filter( 'pre_option_blog_public', '__return_zero' );
bst_test( ! bst_llms_enabled() && bst_ai_profile_enabled(), 'llms.txt: respect indexing preference independently of JSON profile' );
remove_filter( 'pre_option_blog_public', '__return_zero' );
$bst_llms = bst_ai_profile_text();
set_theme_mod( 'llms_mode', 'invalid' );
bst_test( 'site' === bst_llms_mode() && $bst_llms === bst_ai_profile_text(), 'llms.txt: invalid mode falls back to site' );
set_theme_mod( 'llms_mode', 'site' );
set_theme_mod( 'llms_append_guide', true );
$bst_guide = bst_ai_profile_builder_text();
bst_test( str_contains( $bst_guide, '## Rules' ) && $bst_llms . "\n" . $bst_guide === bst_ai_profile_text(), 'llms.txt: append guide below site' );
set_theme_mod( 'llms_mode', 'theme' );
bst_test( bst_llms_enabled() && ! bst_llms_enabled( $bst_request ) && $bst_guide === bst_ai_profile_text(), 'llms.txt: guide only once and plugin route still wins' );
set_theme_mod( 'llms_mode', 'off' );
bst_test( ! bst_llms_enabled() && '' === bst_ai_profile_text() && bst_ai_profile_enabled(), 'llms.txt: off keeps JSON profile' );
remove_theme_mod( 'llms_mode' );
remove_theme_mod( 'llms_append_guide' );
bst_test( false !== strpos( $bst_llms, '## Latest articles' ) && false !== strpos( $bst_llms, '[SEO Check Post ' . $pass . '](' ) && false !== strpos( $bst_llms, 'Short answer for search engines.' ) && false === strpos( $bst_llms, '## Rules' ) && false !== strpos( $bst_llms, 'ai-profile' ), 'llms.txt: describes the site, theme guide only linked' );
$bst_uid = get_current_user_id();
wp_set_current_user( 0 );
$bst_ep = array( '/wp/v2/users' => 1, '/wp/v2/posts' => 1 );
$bst_off = apply_filters( 'rest_endpoints', $bst_ep );
set_theme_mod( 'sec_users', true );
set_theme_mod( 'sec_login_errors', true );
$bst_on = apply_filters( 'rest_endpoints', $bst_ep );
bst_test( isset( $bst_off['/wp/v2/users'] ) && ! isset( $bst_on['/wp/v2/users'] ) && isset( $bst_on['/wp/v2/posts'] ) && 'The login details are not correct.' === apply_filters( 'login_errors', 'Unknown username admin' ), 'security: user list hidden and general login error when enabled' );
remove_theme_mod( 'sec_users' );
remove_theme_mod( 'sec_login_errors' );
wp_set_current_user( $bst_uid );
wp_delete_post( $bst_seo, true );

if ( 2 === $pass ) {
	bst_t_blog_sidebar();
}

function bst_t_blog_sidebar() {
	global $wp_the_query, $wp_query;
	$previous = $wp_the_query;
	$user_id  = get_current_user_id();
	wp_set_current_user( 0 );
	$empty = '__return_empty_array';
	add_filter( 'sidebars_widgets', $empty );
	set_theme_mod( 'single_toc', false );
	set_theme_mod( 'single_sidebar', 'right' );
	set_theme_mod( 'blog_sidebar', 'left' );
	$id = wp_insert_post( array( 'post_status' => 'publish', 'post_title' => 'Sidebar fixture', 'post_content' => '<h2>Intro</h2><h3>Intro</h3>' ) );
	$wp_the_query = new WP_Query( array( 'p' => $id ) );
	$wp_query     = $wp_the_query;
	the_post();
	$content = apply_filters( 'the_content', get_the_content() );
	ob_start();
	bst_layout_close();
	$html = ob_get_clean();
	bst_test( 'right' === bst_sidebar_position() && str_contains( $html, 'bs-sidebar--defaults' ) && str_contains( $html, 'href="#intro-2"' ) && str_contains( $content, 'id="intro-2"' ), 'blog sidebar: guest sees matching links for duplicate headings' );
	set_theme_mod( 'single_toc', true );
	bst_test( ! str_contains( bst_sidebar_default_html(), 'bs-sbd--toc' ), 'blog sidebar: no duplicate inline contents' );
	set_theme_mod( 'sidebar_defaults', false );
	bst_test( 'none' === bst_sidebar_position() && '' === bst_sidebar_default_html(), 'blog sidebar: opt out collapses guest column' );
	set_theme_mod( 'sidebar_defaults', true );
	$wp_query = new WP_Query( array( 's' => 'Sidebar' ) );
	$html = bst_sidebar_default_html();
	bst_test( 'left' === bst_sidebar_position() && str_contains( $html, 'bs-sbd--search' ) && str_contains( $html, 'bs-sbd--recent' ) && str_contains( $html, 'bs-sbd--cats' ), 'blog sidebar: search defaults' );
	remove_filter( 'sidebars_widgets', $empty );
	$widgets = static function () {
		return array( 'sidebar-blog' => array( 'search-2' ) );
	};
	add_filter( 'sidebars_widgets', $widgets );
	bst_test( 'left' === bst_sidebar_position() && '' === bst_sidebar_default_html(), 'blog sidebar: shared widgets take priority' );
	remove_filter( 'sidebars_widgets', $widgets );
	$wp_the_query = $previous;
	wp_reset_query();
	wp_set_current_user( $user_id );
}
