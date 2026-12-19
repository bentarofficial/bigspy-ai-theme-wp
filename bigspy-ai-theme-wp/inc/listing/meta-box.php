<?php
/**
 * "BIGSPY Listing Information" box on the product edit screen, with the same meta keys
 * as the old theme. The 21 listing fields get their own box when ACF is not active.
 *
 * @package BigspyTheme
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'add_meta_boxes_product',
	function () {
		add_meta_box( 'bigspy_dynamic_listing_information', __( 'BIGSPY Listing Information', 'bigspy-ai-theme-wp' ), 'bst_listing_meta_box', 'product', 'normal', 'high' );
		if ( ! function_exists( 'acf_get_field_group' ) || ! acf_get_field_group( 'group_bigspy_listing' ) ) {
			add_meta_box( 'bst_listing_fields', __( 'Listing fields', 'bigspy-ai-theme-wp' ), 'bst_listing_fields_box', 'product', 'normal', 'default' );
		}
		add_meta_box( 'bigspy-listing-faq-schema', __( 'BIGSPY FAQ & FAQ Schema', 'bigspy-ai-theme-wp' ), 'bst_listing_faq_box', 'product', 'normal', 'low' );
	}
);

function bst_listing_meta_box( $post ) {
	wp_nonce_field( 'bst_listing_save', 'bst_listing_nonce' );
	$row = function ( $label = '', $value = '' ) {
		return '<div class="bst-lrow"><input type="text" class="widefat" name="bst_attr_label[]" value="' . esc_attr( $label ) . '" placeholder="' . esc_attr__( 'Label', 'bigspy-ai-theme-wp' ) . '"><input type="text" class="widefat" name="bst_attr_value[]" value="' . esc_attr( $value ) . '" placeholder="' . esc_attr__( 'Value', 'bigspy-ai-theme-wp' ) . '"><button type="button" class="button-link-delete" data-bst-del aria-label="' . esc_attr__( 'Remove', 'bigspy-ai-theme-wp' ) . '">×</button></div>';
	};
	$attrs = bst_listing_attributes( $post->ID );
	echo '<p><label><input type="checkbox" name="_bigspy_ad" value="1"' . checked( get_post_meta( $post->ID, '_bigspy_ad', true ), '1', false ) . '> <strong>' . esc_html__( 'AD: show in Sponsored slots', 'bigspy-ai-theme-wp' ) . '</strong></label></p>';
	echo '<p><label><input type="checkbox" name="_bigspy_paid_listing" value="1"' . checked( bst_listing_is_paid( $post->ID ), true, false ) . '> <strong>' . esc_html__( 'Paid listing', 'bigspy-ai-theme-wp' ) . '</strong></label></p>';
	echo '<p class="description">' . esc_html__( 'Tick when the company paid for this listing or placement. The listing then shows a "Sponsored" label and a disclosure line.', 'bigspy-ai-theme-wp' ) . '</p>';
	echo '<p><input type="text" class="widefat" name="_bigspy_sponsor_name" value="' . esc_attr( get_post_meta( $post->ID, '_bigspy_sponsor_name', true ) ) . '" placeholder="' . esc_attr__( 'Sponsor name (optional, defaults to the company name)', 'bigspy-ai-theme-wp' ) . '"></p>';
	echo '<p><strong>' . esc_html__( 'Listing type', 'bigspy-ai-theme-wp' ) . '</strong><input type="text" class="widefat" name="_bigspy_listing_type" value="' . esc_attr( get_post_meta( $post->ID, '_bigspy_listing_type', true ) ) . '" placeholder="' . esc_attr__( 'AI Tool, Travel, Product, Service…', 'bigspy-ai-theme-wp' ) . '"></p>';
	bst_listing_entity_fields_html( $post );
	echo '<p><strong>' . esc_html__( 'Listing information', 'bigspy-ai-theme-wp' ) . '</strong> <span class="description">' . esc_html__( 'Any label and value. Empty rows are ignored.', 'bigspy-ai-theme-wp' ) . '</span></p>';
	echo '<div data-bst-rows>';
	foreach ( $attrs ? $attrs : array( array( 'label' => '', 'value' => '' ) ) as $attr ) {
		echo $row( $attr['label'], $attr['value'] ); // phpcs:ignore WordPress.Security.EscapeOutput -- escaped in $row.
	}
	echo '</div><template data-bst-tpl>' . $row() . '</template>'; // phpcs:ignore WordPress.Security.EscapeOutput -- escaped in $row.
	echo '<p><button type="button" class="button" data-bst-add>+ ' . esc_html__( 'Add information', 'bigspy-ai-theme-wp' ) . '</button></p>';
	echo '<style>.bst-lrow{display:grid;grid-template-columns:1fr 1fr 28px;gap:6px;margin:0 0 6px;align-items:center}.bst-lrow .button-link-delete{font-size:20px;text-decoration:none}</style>';
	echo "<script>(function(){var r=document.querySelector('[data-bst-rows]'),t=document.querySelector('[data-bst-tpl]');document.querySelector('[data-bst-add]').onclick=function(){r.appendChild(t.content.cloneNode(true))};r.onclick=function(e){var b=e.target.closest('[data-bst-del]');if(b){b.parentNode.remove()}}})();</script>";
}

/** The entity facts answer engines quote, edited here whether or not ACF holds the older fields. */
function bst_listing_entity_fields() {
	return array(
		'headquarters'  => array( __( 'Headquarters', 'bigspy-ai-theme-wp' ), __( 'City, country', 'bigspy-ai-theme-wp' ) ),
		'platforms'     => array( __( 'Platforms', 'bigspy-ai-theme-wp' ), __( 'Web, iOS, Android, Windows, macOS…', 'bigspy-ai-theme-wp' ) ),
		'price_checked' => array( __( 'Price checked on', 'bigspy-ai-theme-wp' ), 'YYYY-MM' ),
		'free_plan'     => array( __( 'Has a free plan', 'bigspy-ai-theme-wp' ), '' ),
	);
}

function bst_listing_entity_fields_html( $post ) {
	echo '<p><strong>' . esc_html__( 'Quick facts', 'bigspy-ai-theme-wp' ) . '</strong> <span class="description">' . esc_html__( 'Shown in the facts table and the schema, so search and AI answers can quote them. Pricing shows "as of" the month you checked it.', 'bigspy-ai-theme-wp' ) . '</span></p><div class="bst-lfacts">';
	foreach ( bst_listing_entity_fields() as $key => $field ) {
		$value = (string) get_post_meta( $post->ID, $key, true );
		if ( 'free_plan' === $key ) {
			echo '<label><input type="hidden" name="bst_ef[free_plan]" value=""><input type="checkbox" name="bst_ef[free_plan]" value="1"' . checked( $value, '1', false ) . '> ' . esc_html( $field[0] ) . '</label>';
		} else {
			echo '<label>' . esc_html( $field[0] ) . '<input type="text" class="widefat" name="bst_ef[' . esc_attr( $key ) . ']" value="' . esc_attr( $value ) . '" placeholder="' . esc_attr( $field[1] ) . '"></label>';
		}
	}
	echo '</div><style>.bst-lfacts{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px 12px;align-items:end;margin:0 0 12px}</style>';
}

function bst_listing_fields_box( $post ) {
	echo '<table class="form-table" role="presentation">';
	foreach ( bst_listing_fields() as $key => $type ) {
		if ( 'faq' === $key || isset( bst_listing_entity_fields()[ $key ] ) ) {
			continue; // Edited in the FAQ box or with the quick facts.
		}
		$value = get_post_meta( $post->ID, $key, true );
		$name  = 'bst_lf[' . $key . ']';
		$label = ucfirst( str_replace( '_', ' ', $key ) );
		if ( 'bool' === $type ) {
			$input = '<input type="checkbox" name="' . esc_attr( $name ) . '" value="1"' . checked( (bool) $value, true, false ) . '>';
		} elseif ( 'textarea' === $type ) {
			$input = '<textarea class="large-text" rows="3" name="' . esc_attr( $name ) . '">' . esc_textarea( is_array( $value ) ? '' : (string) $value ) . '</textarea>';
		} else {
			$input = '<input type="' . ( 'url' === $type ? 'url' : 'text' ) . '" class="regular-text" name="' . esc_attr( $name ) . '" value="' . esc_attr( is_array( $value ) ? '' : (string) $value ) . '">';
		}
		echo '<tr><th scope="row">' . esc_html( $label ) . '</th><td>' . $input . '</td></tr>'; // phpcs:ignore WordPress.Security.EscapeOutput -- escaped while building.
	}
	echo '</table>';
}

/** Save both boxes. Values are stored under the old keys, so ACF and the plugins read them too. */
function bst_listing_save( $post_id, $post_data ) {
	$flag = function ( $key ) use ( $post_id, $post_data ) {
		if ( empty( $post_data[ $key ] ) ) {
			delete_post_meta( $post_id, $key );
		} else {
			update_post_meta( $post_id, $key, '1' );
		}
	};
	$was_ad = '1' === (string) get_post_meta( $post_id, '_bigspy_ad', true );
	$flag( '_bigspy_ad' );
	$flag( '_bigspy_paid_listing' );
	if ( $was_ad !== ! empty( $post_data['_bigspy_ad'] ) ) {
		do_action( 'bst_listing_ad_changed', $post_id );
	}
	foreach ( array( '_bigspy_sponsor_name', '_bigspy_listing_type' ) as $key ) {
		$text = sanitize_text_field( wp_unslash( $post_data[ $key ] ?? '' ) );
		if ( '' === $text ) {
			delete_post_meta( $post_id, $key );
		} else {
			update_post_meta( $post_id, $key, $text );
		}
	}
	$labels = array_values( (array) wp_unslash( $post_data['bst_attr_label'] ?? array() ) );
	$values = array_values( (array) wp_unslash( $post_data['bst_attr_value'] ?? array() ) );
	$attrs  = array();
	foreach ( $labels as $i => $label ) {
		$label = sanitize_text_field( (string) $label );
		$value = sanitize_text_field( (string) ( $values[ $i ] ?? '' ) );
		if ( '' !== $label && '' !== $value ) {
			$attrs[] = array( 'label' => $label, 'value' => $value, 'type' => 'text', 'order' => count( $attrs ) );
		}
	}
	if ( $attrs ) {
		update_post_meta( $post_id, '_bigspy_dynamic_attributes', wp_slash( wp_json_encode( $attrs, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES ) ) );
	} else {
		delete_post_meta( $post_id, '_bigspy_dynamic_attributes' );
	}
	$facts = (array) wp_unslash( $post_data['bst_ef'] ?? array() );
	foreach ( array_keys( bst_listing_entity_fields() ) as $key ) {
		if ( ! isset( $facts[ $key ] ) || ! is_string( $facts[ $key ] ) ) {
			continue;
		}
		$clean = bst_listing_clean_fact( $facts[ $key ], $key );
		if ( '' === $clean ) {
			delete_post_meta( $post_id, $key );
		} else {
			update_post_meta( $post_id, $key, $clean );
		}
	}
	if ( isset( $post_data['bst_lf'] ) && is_array( $post_data['bst_lf'] ) ) {
		$fields = wp_unslash( $post_data['bst_lf'] );
		foreach ( bst_listing_fields() as $key => $type ) {
			if ( 'faq' === $key || isset( bst_listing_entity_fields()[ $key ] ) ) {
				continue; // Saved by the FAQ box or with the quick facts.
			}
			$raw = $fields[ $key ] ?? '';
			if ( 'bool' === $type ) {
				$clean = empty( $raw ) ? '' : '1';
			} elseif ( 'url' === $type ) {
				$clean = esc_url_raw( (string) $raw );
			} elseif ( 'textarea' === $type ) {
				$clean = sanitize_textarea_field( (string) $raw );
			} elseif ( 'number' === $type ) {
				$clean = is_numeric( $raw ) ? (string) ( 0 + $raw ) : '';
			} else {
				$clean = sanitize_text_field( (string) $raw );
			}
			if ( '' === $clean ) {
				delete_post_meta( $post_id, $key );
			} else {
				update_post_meta( $post_id, $key, $clean );
			}
		}
	}
}

add_action(
	'save_post_product',
	function ( $post_id ) {
		if ( ! isset( $_POST['bst_listing_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['bst_listing_nonce'] ) ), 'bst_listing_save' ) ) {
			return;
		}
		if ( ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) || wp_is_post_revision( $post_id ) || ! current_user_can( 'edit_post', $post_id ) ) {
			return;
		}
		bst_listing_save( $post_id, $_POST ); // phpcs:ignore WordPress.Security.NonceVerification -- checked above; values are cleaned per field.
	},
	20
);

/** "BIGSPY FAQ & FAQ Schema" box: one editable FAQ that feeds the visible FAQ and its FAQPage schema. */
function bst_listing_faq_box( $post ) {
	$items    = bst_listing_faq( $post->ID );
	$detected = ! bst_listing_has_faq_field( $post->ID ) && $items;
	$lines    = array();
	foreach ( $items as $item ) {
		$lines[] = $item['question'] . ' | ' . preg_replace( '/\s+/', ' ', $item['answer'] );
	}
	wp_nonce_field( 'bst_listing_faq_save', 'bst_listing_faq_nonce' );
	echo '<p class="description">' . esc_html__( 'One item per line: Question | Answer. Saving the listing updates the FAQ on the page and its FAQPage schema.', 'bigspy-ai-theme-wp' ) . '</p>';
	echo '<textarea name="bigspy_listing_faq_schema_source" class="widefat" rows="10" placeholder="' . esc_attr__( 'What is this listing? | Add the answer here.', 'bigspy-ai-theme-wp' ) . '">' . esc_textarea( implode( "\n", $lines ) ) . '</textarea>';
	if ( $detected ) {
		echo '<p style="color:#2271b1"><strong>' . esc_html__( 'Found in the listing description.', 'bigspy-ai-theme-wp' ) . '</strong> ' . esc_html__( 'Update the listing once to save these rows as its FAQ; the FAQ section is then shown from this box instead of the description.', 'bigspy-ai-theme-wp' ) . '</p>';
	}
	echo '<p><strong>' . esc_html__( 'Schema status:', 'bigspy-ai-theme-wp' ) . '</strong> ';
	if ( $items ) {
		/* translators: %d: number of FAQ items. */
		echo '<span style="color:#067647">' . esc_html( sprintf( _n( 'Active: %d FAQ item', 'Active: %d FAQ items', count( $items ), 'bigspy-ai-theme-wp' ), count( $items ) ) ) . '</span>';
	} else {
		echo '<span style="color:#64748b">' . esc_html__( 'No valid FAQ rows. Add both a question and an answer.', 'bigspy-ai-theme-wp' ) . '</span>';
	}
	echo '</p>';
	$schema = function_exists( 'bst_listing_faq_schema' ) ? bst_listing_faq_schema( $post->ID ) : array();
	if ( $schema ) {
		echo '<details><summary style="cursor:pointer;font-weight:600">' . esc_html__( 'View FAQPage JSON-LD', 'bigspy-ai-theme-wp' ) . '</summary><pre style="max-height:320px;overflow:auto;padding:12px;background:#f6f7f7;white-space:pre-wrap">' . esc_html( wp_json_encode( array_merge( array( '@context' => 'https://schema.org' ), $schema ), JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ) ) . '</pre></details>';
	}
}

/** Save the FAQ under the old "faq" field (ACF when its group exists, plain meta otherwise). */
function bst_listing_faq_save( $post_id, $raw ) {
	$faq = sanitize_textarea_field( (string) $raw );
	if ( function_exists( 'update_field' ) && function_exists( 'acf_get_field_group' ) && acf_get_field_group( 'group_bigspy_listing' ) ) {
		update_field( 'faq', $faq, $post_id );
	} elseif ( '' !== $faq ) {
		update_post_meta( $post_id, 'faq', $faq );
	} else {
		delete_post_meta( $post_id, 'faq' );
	}
}

add_action(
	'save_post_product',
	function ( $post_id ) {
		if ( ! isset( $_POST['bst_listing_faq_nonce'], $_POST['bigspy_listing_faq_schema_source'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['bst_listing_faq_nonce'] ) ), 'bst_listing_faq_save' ) ) {
			return;
		}
		if ( ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) || wp_is_post_revision( $post_id ) || ! current_user_can( 'edit_post', $post_id ) ) {
			return;
		}
		bst_listing_faq_save( $post_id, wp_unslash( $_POST['bigspy_listing_faq_schema_source'] ) ); // phpcs:ignore WordPress.Security.ValidationSanitization -- sanitized in bst_listing_faq_save().
	},
	30
);

function bst_listing_clean_fact( $value, $key ) {
	if ( 'free_plan' === $key ) {
		return in_array( (string) $value, array( '0', '1' ), true ) ? (string) $value : '';
	}
	return sanitize_text_field( $value );
}

// Quick facts are writable over the REST API, so content tools can fill them with the listing.
add_action(
	'init',
	function () {
		foreach ( array_keys( bst_listing_entity_fields() ) as $key ) {
			register_post_meta(
				'product',
				$key,
				array(
					'type'              => 'string',
					'single'            => true,
					'show_in_rest'      => true,
					'sanitize_callback' => 'bst_listing_clean_fact',
					'auth_callback'     => function ( $allowed, $key, $post_id, $user_id ) {
						return user_can( $user_id, 'edit_post', $post_id );
					},
				)
			);
		}
	}
);
