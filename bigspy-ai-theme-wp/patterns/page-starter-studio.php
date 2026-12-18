<?php
/**
 * Title: Homepage – Web design studio
 * Slug: bigspy-ai-theme-wp/page-starter-studio
 * Categories: bigspy-pages
 * Keywords: studio, web, agency, portfolio
 * Block Types: core/post-content
 * Post Types: page
 * Viewport Width: 1280
 * Description: A responsive studio homepage with an editable project enquiry form.
 *
 * @package BigspyTheme
 */

defined( 'ABSPATH' ) || exit;

$bst_t = static function ( $text ) {
	$value = __( $text, 'bigspy-ai-theme-wp' ); // phpcs:ignore WordPress.WP.I18n.NonSingularStringLiteralText
	return substr( serialize_block_attributes( $value ), 1, -1 );
};
?>
<!-- wp:bst/section {"bgPreset":"dark","textScheme":"light","paddingDesktop":112,"paddingTablet":80,"paddingMobile":56} -->
<!-- wp:bst/row {"gap":"large","verticalAlign":"center"} -->
<!-- wp:bst/column {"spanDesktop":6,"spanTablet":12,"spanMobile":12} -->
<!-- wp:bst/text {"html":"<?php echo $bst_t( 'Design studio  /  WordPress' ); ?>","color":"#b5f6cb","size":15,"weight":"700"} /-->
<!-- wp:bst/heading {"text":"<?php echo $bst_t( 'A website your team can run.' ); ?>","tag":"h1","size":58,"sizeTablet":44,"sizeMobile":35,"balance":true} /-->
<!-- wp:bst/text {"html":"\u003cp\u003e<?php echo $bst_t( 'We build WordPress sites for small businesses. Update a service, publish a story or launch a product without waiting for a developer.' ); ?>\u003c/p\u003e","size":18} /-->
<!-- wp:bst/buttons {"stackMobile":true} -->
<!-- wp:bst/button {"text":"<?php echo $bst_t( 'Discuss a project' ); ?>","url":"#contact","radius":12,"bgColor":"#b5f6cb","textColor":"#102835"} /-->
<!-- wp:bst/button {"text":"<?php echo $bst_t( 'Explore our services' ); ?>","url":"#services","style":"white","radius":12} /-->
<!-- /wp:bst/buttons -->
<!-- /wp:bst/column -->
<!-- wp:bst/column {"spanDesktop":6,"spanTablet":12,"spanMobile":12} -->
<!-- wp:bst/image {"imageUrl":"<?php echo bst_pattern_image( 'starter/studio.svg' ); ?>","alt":"<?php echo $bst_t( 'A travel website on desktop and mobile' ); ?>","ratio":"4-3","radius":22} /-->
<!-- /wp:bst/column -->
<!-- /wp:bst/row -->
<!-- /wp:bst/section -->
<!-- wp:bst/section {"anchor":"services"} -->
<!-- wp:bst/heading {"text":"<?php echo $bst_t( 'What are you building?' ); ?>","tag":"h2","size":40,"sizeTablet":34,"sizeMobile":28,"balance":true} /-->
<!-- wp:bst/row -->
<!-- wp:bst/column {"spanDesktop":4,"spanTablet":12,"spanMobile":12} -->
<!-- wp:bst/icon-box {"icon":"rocket","boxStyle":"card","title":"<?php echo $bst_t( 'Service website' ); ?>","text":"<?php echo $bst_t( 'Give each service its own page with examples, pricing and a clear path to request a quote.' ); ?>"} /-->
<!-- /wp:bst/column -->
<!-- wp:bst/column {"spanDesktop":4,"spanTablet":12,"spanMobile":12} -->
<!-- wp:bst/icon-box {"icon":"cart","boxStyle":"card","title":"<?php echo $bst_t( 'Online store' ); ?>","text":"<?php echo $bst_t( 'Help customers compare options, choose a variant and check out on their phones.' ); ?>"} /-->
<!-- /wp:bst/column -->
<!-- wp:bst/column {"spanDesktop":4,"spanTablet":12,"spanMobile":12} -->
<!-- wp:bst/icon-box {"icon":"support","boxStyle":"card","title":"<?php echo $bst_t( 'Site redesign' ); ?>","text":"<?php echo $bst_t( 'Keep valuable articles and existing URLs while simplifying navigation and page layouts.' ); ?>"} /-->
<!-- /wp:bst/column -->
<!-- /wp:bst/row -->
<!-- /wp:bst/section -->
<!-- wp:bst/section {"bgPreset":"gradient-soft","anchor":"process"} -->
<!-- wp:bst/row {"gap":"large","verticalAlign":"center"} -->
<!-- wp:bst/column {"spanDesktop":5,"spanTablet":12,"spanMobile":12} -->
<!-- wp:bst/heading {"text":"<?php echo $bst_t( 'From a sketch to a live site' ); ?>","tag":"h2","size":40,"sizeTablet":34,"sizeMobile":28,"balance":true} /-->
<!-- wp:bst/text {"html":"\u003cp\u003e<?php echo $bst_t( 'Take a travel site as an example. A visitor wants to find a route, check dates and ask about a trip. We build around those three tasks.' ); ?>\u003c/p\u003e","size":18} /-->
<!-- /wp:bst/column -->
<!-- wp:bst/column {"spanDesktop":7,"spanTablet":12,"spanMobile":12} -->
<!-- wp:bst/heading {"tag":"h3","size":23,"text":"01  /  <?php echo $bst_t( 'Map the journey' ); ?>"} /-->
<!-- wp:bst/text {"html":"\u003cp\u003e<?php echo $bst_t( 'We group trips by destination and put dates, prices and availability together.' ); ?>\u003c/p\u003e","size":18} /-->
<!-- wp:bst/heading {"tag":"h3","size":23,"text":"02  /  <?php echo $bst_t( 'Test the prototype' ); ?>"} /-->
<!-- wp:bst/text {"html":"\u003cp\u003e<?php echo $bst_t( 'You try the trip finder and enquiry form on your phone before we build the remaining pages.' ); ?>\u003c/p\u003e","size":18} /-->
<!-- wp:bst/heading {"tag":"h3","size":23,"text":"03  /  <?php echo $bst_t( 'Hand over the controls' ); ?>"} /-->
<!-- wp:bst/text {"html":"\u003cp\u003e<?php echo $bst_t( 'Together we publish a new itinerary, change a departure date and check where enquiries arrive.' ); ?>\u003c/p\u003e","size":18} /-->
<!-- /wp:bst/column -->
<!-- /wp:bst/row -->
<!-- /wp:bst/section -->
<!-- wp:bst/section {"anchor":"faq"} -->
<!-- wp:bst/row {"gap":"large","verticalAlign":"center"} -->
<!-- wp:bst/column {"spanDesktop":5,"spanTablet":12,"spanMobile":12} -->
<!-- wp:bst/heading {"text":"<?php echo $bst_t( 'Before we start' ); ?>","tag":"h2","size":40,"sizeTablet":34,"sizeMobile":28,"balance":true} /-->
<!-- /wp:bst/column -->
<!-- wp:bst/column {"spanDesktop":7,"spanTablet":12,"spanMobile":12} -->
<!-- wp:bst/accordion {"titleTag":"h3","bsPresets":"acc-cards acc-abg"} -->
<!-- wp:bst/accordion-item {"title":"<?php echo $bst_t( 'What should I prepare?' ); ?>","open":true} -->
<!-- wp:bst/text {"html":"\u003cp\u003e<?php echo $bst_t( 'Send your logo, a list of services and one example of a site you like. We can plan missing content together.' ); ?>\u003c/p\u003e","size":18} /-->
<!-- /wp:bst/accordion-item -->
<!-- wp:bst/accordion-item {"title":"<?php echo $bst_t( 'Can I keep my domain?' ); ?>","open":false} -->
<!-- wp:bst/text {"html":"\u003cp\u003e<?php echo $bst_t( 'Yes. We prepare the new site separately and switch the domain after you approve the preview.' ); ?>\u003c/p\u003e","size":18} /-->
<!-- /wp:bst/accordion-item -->
<!-- wp:bst/accordion-item {"title":"<?php echo $bst_t( 'How is the quote calculated?' ); ?>","open":false} -->
<!-- wp:bst/text {"html":"\u003cp\u003e<?php echo $bst_t( 'We list the page templates, integrations and content migration work separately so you can decide what to launch first.' ); ?>\u003c/p\u003e","size":18} /-->
<!-- /wp:bst/accordion-item -->
<!-- /wp:bst/accordion -->
<!-- /wp:bst/column -->
<!-- /wp:bst/row -->
<!-- /wp:bst/section -->
<!-- wp:bst/section {"bgPreset":"soft-primary","anchor":"contact"} -->
<!-- wp:bst/row {"gap":"large","verticalAlign":"center"} -->
<!-- wp:bst/column {"spanDesktop":5,"spanTablet":12,"spanMobile":12} -->
<!-- wp:bst/heading {"text":"<?php echo $bst_t( 'Tell us about your project' ); ?>","tag":"h2","size":40,"sizeTablet":34,"sizeMobile":28,"balance":true} /-->
<!-- wp:bst/text {"html":"\u003cp\u003e<?php echo $bst_t( 'What should visitors be able to do on your site? Include a link to your current website if you have one.' ); ?>\u003c/p\u003e","size":18} /-->
<!-- /wp:bst/column -->
<!-- wp:bst/column {"spanDesktop":7,"spanTablet":12,"spanMobile":12} -->
<!-- wp:bst/form {"provider":"bigspy","formKey":"<?php echo esc_attr( wp_generate_uuid4() ); ?>","boxStyle":"card","buttonAlign":"full","submitText":"<?php echo $bst_t( 'Send project details' ); ?>","fields":[{"type":"text","name":"your-name","label":"<?php echo $bst_t( 'Your name' ); ?>","required":true,"width":"full"},{"type":"email","name":"your-email","label":"<?php echo $bst_t( 'Email' ); ?>","required":true,"width":"full"},{"type":"textarea","name":"your-message","label":"<?php echo $bst_t( 'Project details' ); ?>","required":true,"width":"full"}]} /-->
<!-- /wp:bst/column -->
<!-- /wp:bst/row -->
<!-- /wp:bst/section -->
