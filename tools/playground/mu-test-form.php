<?php
// Disposable Playground only. Suppress delivery and report saved fare data for this request.
add_filter( 'pre_wp_mail', '__return_true' );
add_action( 'send_headers', function () {
	header( 'X-BST-Test-Mail: disabled' );
} );
add_action( 'added_post_meta', function ( $meta_id, $post_id, $key ) {
	if ( '_bst_values' !== $key || 'bst_form_entry' !== get_post_type( $post_id ) ) {
		return;
	}
	$values = get_post_meta( $post_id, '_bst_values', true );
	foreach ( array( 'fare_surcharge', 'fare_surcharge_return' ) as $field ) {
		if ( isset( $values[ $field ] ) && '' === $values[ $field ] ) {
			header( 'X-BST-Test-Empty: ' . $field );
		} elseif ( isset( $values[ $field ] ) ) {
			header( 'X-BST-Test-Fee: ' . (int) str_replace( '.', '', $values[ $field ] ) );
		}
	}
}, 10, 3 );
