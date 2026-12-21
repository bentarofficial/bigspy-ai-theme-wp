<?php
/**
 * Summarize only the testimonials displayed in this group.
 *
 * @package BigspyTheme
 */

defined( 'ABSPATH' ) || exit;

$count = count( $block->inner_blocks );
if ( ! $count ) {
	return;
}

$counts = array_fill( 0, 6, 0 );
$total  = 0;
foreach ( $block->inner_blocks as $card ) {
	$a      = $card->attributes;
	$rating = $a['rating'] ?? 5;
	if ( 'bst/testimonial' !== $card->name || ! bst_valid_review_source( trim( $a['reviewUrl'] ?? '' ) )
		|| ! is_numeric( $rating ) || (float) $rating !== (float) (int) $rating || $rating < 1 || $rating > 5 ) {
		return;
	}
	++$counts[ (int) $rating ];
	$total += $rating;
}

if ( $count > 1 && ! empty( $attributes['slider'] ) ) {
	$content = bst_slider_markup( $content, array( 'arrows' => false ) );
}
?>
<div <?php echo get_block_wrapper_attributes( array( 'class' => 'bs-review-group' ) ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>>
	<details>
		<summary>
			<?php echo esc_html( number_format( $total / $count, 1 ) ); ?> / 5 ·
			<?php echo esc_html( sprintf( /* translators: %d: review count */ _n( '%d review', '%d reviews', $count, 'bigspy-ai-theme-wp' ), $count ) ); ?>
		</summary>
		<?php for ( $n = 5; $n >= 1; --$n ) : ?>
			<div><?php echo (int) $n; ?> ★ <meter max="<?php echo (int) $count; ?>" value="<?php echo (int) $counts[ $n ]; ?>"></meter> <?php echo (int) $counts[ $n ]; ?></div>
		<?php endfor; ?>
	</details>
	<?php echo $content; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Rendered inner blocks. ?>
</div>
