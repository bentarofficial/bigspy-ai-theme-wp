<?php
// Run in Playground with the working theme active.
require_once '/wordpress/wp-load.php';

$body = '<h2>One</h2><h3 ID = one>Two</h3><h2 id="one">Three</h2><div id="one-2"></div><h2 id="">One</h2>';
$html = bst_toc_apply( $body, 3, $items );
if ( array( 'one-3', 'one', 'one-4', 'one-5' ) !== array_column( $items, 1 ) ) {
	throw new RuntimeException( 'Heading anchors collided' );
}
foreach ( $items as $item ) {
	if ( 1 !== substr_count( $html, 'href="#' . $item[1] . '"' ) ) {
		throw new RuntimeException( 'Missing or duplicate link' );
	}
}
if ( $html !== bst_toc_apply( $html, 3, $again ) || $items !== $again ) {
	throw new RuntimeException( 'Second pass changed links or inserted another list' );
}
$sidebar = bst_toc_apply( $body, PHP_INT_MAX, $side_items );
if ( $items !== $side_items || false !== strpos( $sidebar, '<details' ) || false === strpos( $sidebar, 'ID = one' ) ) {
	throw new RuntimeException( 'Sidebar anchors or authored markup changed' );
}
if ( '<h2 id="test">Test</h2><h3></h3>' !== bst_toc_apply( '<h2>Test</h2><h3></h3>' ) ) {
	throw new RuntimeException( 'Minimum count or empty heading regression' );
}
