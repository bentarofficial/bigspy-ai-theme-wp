# Sổ kiểm kê block cho đợt rà soát toàn theme

[Quay lại kế hoạch và tiêu chí nghiệm thu](design-audit-vi.md) · Mốc `e8c9192` · 86/86 thư mục khớp danh sách trong `bst_block_names()`.

Mỗi dòng là một mục cần xác minh. Nhấn tên để mở schema. Cột số đếm khóa trực tiếp trong attributes, kể cả nội dung. Cột gợi ý lọc tên khóa chứa style, variant, layout, hover, effect, animat, preset, skin, motion, mode, shape, direction, align hoặc type, không phân biệt hoa thường. Có 29 dòng không khớp. Dấu — chỉ có nghĩa không khớp bộ lọc. Cần đọc cả renderer, preset, lớp dùng chung và block cha trước khi nhận định thiếu lựa chọn. Cột cha chỉ lấy trường parent.

Khi nhận việc, thêm liên kết bằng chứng vào cột cuối. Kiểm tra lại danh sách nếu HEAD thay đổi, giữ nguyên mốc lịch sử. Đối chiếu cả block bị ẩn, bị tắt và phụ thuộc plugin. Không chấm điểm theo số khóa.

| Block | Khóa | Gợi ý kiểm tra | Cha | Bằng chứng giao diện |
|---|---:|---|---|---|
| [bst/accordion](../bigspy-ai-theme-wp/blocks/accordion/block.json) | 30 | style, iconStyle, openMode, titleHover | — | Chờ thử |
| [bst/accordion-item](../bigspy-ai-theme-wp/blocks/accordion-item/block.json) | 5 | — | bst/accordion | Chờ thử |
| [bst/alert](../bigspy-ai-theme-wp/blocks/alert/block.json) | 18 | type, style | — | Chờ thử |
| [bigspy/animated-text](../bigspy-ai-theme-wp/blocks/animated-text/block.json) | 16 | effect, align | — | Chờ thử |
| [bst/audio](../bigspy-ai-theme-wp/blocks/audio/block.json) | 8 | style | — | Chờ thử |
| [bst/banner](../bigspy-ai-theme-wp/blocks/banner/block.json) | 28 | heightMode, textAlign, hover | — | Chờ thử |
| [bst/banner-grid](../bigspy-ai-theme-wp/blocks/banner-grid/block.json) | 7 | layout, hover | — | Chờ thử |
| [bst/before-after](../bigspy-ai-theme-wp/blocks/before-after/block.json) | 9 | — | — | Chờ thử |
| [bigspy/bento](../bigspy-ai-theme-wp/blocks/bento/block.json) | 9 | contentAlign, hoverLift | — | Chờ thử |
| [bigspy/bento-cell](../bigspy-ai-theme-wp/blocks/bento-cell/block.json) | 5 | — | bigspy/bento | Chờ thử |
| [bst/button](../bigspy-ai-theme-wp/blocks/button/block.json) | 40 | style, hoverBg, hoverText, hoverEffect, stackAlignMobile, hoverBorder, hoverShadow | — | Chờ thử |
| [bst/buttons](../bigspy-ai-theme-wp/blocks/buttons/block.json) | 12 | align, alignTablet, alignMobile, direction, directionTablet, directionMobile | — | Chờ thử |
| [bigspy/category-grid](../bigspy-ai-theme-wp/blocks/category-grid/block.json) | 9 | — | — | Chờ thử |
| [bst/code](../bigspy-ai-theme-wp/blocks/code/block.json) | 8 | mode | — | Chờ thử |
| [bst/column](../bigspy-ai-theme-wp/blocks/column/block.json) | 5 | verticalAlign, textAlign | bst/row | Chờ thử |
| [bst/counter](../bigspy-ai-theme-wp/blocks/counter/block.json) | 22 | align, layout, style | — | Chờ thử |
| [bst/divider](../bigspy-ai-theme-wp/blocks/divider/block.json) | 27 | style, align | — | Chờ thử |
| [bigspy/expand-gallery](../bigspy-ai-theme-wp/blocks/expand-gallery/block.json) | 14 | mobileLayout | — | Chờ thử |
| [bigspy/expand-panel](../bigspy-ai-theme-wp/blocks/expand-panel/block.json) | 5 | — | bigspy/expand-gallery | Chờ thử |
| [bst/flip-box](../bigspy-ai-theme-wp/blocks/flip-box/block.json) | 17 | direction, align | — | Chờ thử |
| [bst/form](../bigspy-ai-theme-wp/blocks/form/block.json) | 79 | formStyle, align, boxStyle, layout, labelStyle, buttonStyle, buttonAlign, buttonHoverBg, buttonHoverText, buttonEffect | — | Chờ thử |
| [bst/gallery](../bigspy-ai-theme-wp/blocks/gallery/block.json) | 15 | layout, hover | — | Chờ thử |
| [bst/heading](../bigspy-ai-theme-wp/blocks/heading/block.json) | 36 | align, textMotion | — | Chờ thử |
| [bigspy/horizontal-scroll](../bigspy-ai-theme-wp/blocks/horizontal-scroll/block.json) | 4 | — | — | Chờ thử |
| [bst/hotspot](../bigspy-ai-theme-wp/blocks/hotspot/block.json) | 9 | — | — | Chờ thử |
| [bigspy/hover-reveal](../bigspy-ai-theme-wp/blocks/hover-reveal/block.json) | 4 | — | — | Chờ thử |
| [bigspy/hover-reveal-item](../bigspy-ai-theme-wp/blocks/hover-reveal-item/block.json) | 5 | — | bigspy/hover-reveal | Chờ thử |
| [bigspy/hscroll-panel](../bigspy-ai-theme-wp/blocks/hscroll-panel/block.json) | 2 | — | bigspy/horizontal-scroll | Chờ thử |
| [bst/icon-box](../bigspy-ai-theme-wp/blocks/icon-box/block.json) | 14 | iconStyle, align, boxStyle | — | Chờ thử |
| [bst/icon-list](../bigspy-ai-theme-wp/blocks/icon-list/block.json) | 21 | layout, iconShape, iconAlign, dividerStyle, linkHover, align | — | Chờ thử |
| [bst/image](../bigspy-ai-theme-wp/blocks/image/block.json) | 24 | align, hover, overlayHover | — | Chờ thử |
| [bst/image-box](../bigspy-ai-theme-wp/blocks/image-box/block.json) | 16 | layout, align, hover | — | Chờ thử |
| [bigspy/line-draw](../bigspy-ai-theme-wp/blocks/line-draw/block.json) | 8 | shape, mode | — | Chờ thử |
| [bigspy/elements](../bigspy-ai-theme-wp/blocks/listing-elements/block.json) | 91 | elementType, layout, displayMode, ctaAlignment, seeMoreAlignment, categoryHoverEnabled, categoryHoverBorderWidth, categoryHoverBorderColor, categoryHoverLift, categoryHoverImageZoom, categoryHoverShadow, categoryHoverTransition, blogLayout, sponsoredButtonStyle, buttonAlign, buttonHoverBg, buttonHoverColor | — | Chờ thử |
| [bigspy/listing-grid](../bigspy-ai-theme-wp/blocks/listing-grid/block.json) | 39 | layout, sponsoredButtonStyle, buttonAlign, buttonHoverBg, buttonHoverColor | — | Chờ thử |
| [bst/listing-info](../bigspy-ai-theme-wp/blocks/listing-info/block.json) | 5 | — | — | Chờ thử |
| [bigspy/search](../bigspy-ai-theme-wp/blocks/listing-search/block.json) | 43 | alignment, style, buttonMode, alignmentMobile, buttonHoverColor, buttonHoverTextColor | — | Chờ thử |
| [bst/listing-sidebar](../bigspy-ai-theme-wp/blocks/listing-sidebar/block.json) | 2 | — | — | Chờ thử |
| [bst/logos](../bigspy-ai-theme-wp/blocks/logos/block.json) | 9 | layout | — | Chờ thử |
| [bst/lottie](../bigspy-ai-theme-wp/blocks/lottie/block.json) | 8 | hover, align | — | Chờ thử |
| [bst/map](../bigspy-ai-theme-wp/blocks/map/block.json) | 25 | directions, btnStyle | — | Chờ thử |
| [bst/marquee](../bigspy-ai-theme-wp/blocks/marquee/block.json) | 41 | direction, pauseHover, itemStyle, rowDirection | — | Chờ thử |
| [bst/marquee-item](../bigspy-ai-theme-wp/blocks/marquee-item/block.json) | 11 | — | bst/marquee | Chờ thử |
| [bst/nav-menu](../bigspy-ai-theme-wp/blocks/nav-menu/block.json) | 17 | layout, align, style, hover | — | Chờ thử |
| [bst/payment-icons](../bigspy-ai-theme-wp/blocks/payment-icons/block.json) | 9 | grayHover, style, align | — | Chờ thử |
| [bst/popup](../bigspy-ai-theme-wp/blocks/popup/block.json) | 29 | closeStyle | — | Chờ thử |
| [bst/posts](../bigspy-ai-theme-wp/blocks/posts/block.json) | 35 | layout, cardStyle, moreStyle, imageHover, align | — | Chờ thử |
| [bst/price-table](../bigspy-ai-theme-wp/blocks/price-table/block.json) | 13 | style, align | — | Chờ thử |
| [bst/pricing-toggle](../bigspy-ai-theme-wp/blocks/pricing-toggle/block.json) | 8 | — | — | Chờ thử |
| [bst/product-categories](../bigspy-ai-theme-wp/blocks/product-categories/block.json) | 16 | style, layout, hover | — | Chờ thử |
| [bst/products](../bigspy-ai-theme-wp/blocks/products/block.json) | 36 | type, layout, cardStyle, align, imageHover, depthHover | — | Chờ thử |
| [bst/products-list](../bigspy-ai-theme-wp/blocks/products-list/block.json) | 5 | type | — | Chờ thử |
| [bst/progress](../bigspy-ai-theme-wp/blocks/progress/block.json) | 17 | animate, layout | — | Chờ thử |
| [bst/review-group](../bigspy-ai-theme-wp/blocks/review-group/block.json) | 1 | — | — | Chờ thử |
| [bst/row](../bigspy-ai-theme-wp/blocks/row/block.json) | 4 | verticalAlign | — | Chờ thử |
| [bigspy/scroll-story](../bigspy-ai-theme-wp/blocks/scroll-story/block.json) | 8 | — | — | Chờ thử |
| [bst/search](../bigspy-ai-theme-wp/blocks/search/block.json) | 44 | alignment, style, buttonMode, alignmentMobile, buttonHoverColor, buttonHoverTextColor, postTypes | — | Chờ thử |
| [bst/section](../bigspy-ai-theme-wp/blocks/section/block.json) | 32 | align, verticalAlign, bgPreset | — | Chờ thử |
| [bst/share](../bigspy-ai-theme-wp/blocks/share/block.json) | 13 | layout, style, shape, align | — | Chờ thử |
| [bst/shortcode](../bigspy-ai-theme-wp/blocks/shortcode/block.json) | 1 | — | — | Chờ thử |
| [bst/slider](../bigspy-ai-theme-wp/blocks/slider/block.json) | 26 | arrowStyle, effect, dotStyle, pauseHover | — | Chờ thử |
| [bst/social](../bigspy-ai-theme-wp/blocks/social/block.json) | 38 | layout, hover, alignMobile, style, shape, align | — | Chờ thử |
| [bst/spacer](../bigspy-ai-theme-wp/blocks/spacer/block.json) | 5 | — | — | Chờ thử |
| [bigspy/sponsored](../bigspy-ai-theme-wp/blocks/sponsored/block.json) | 30 | alignment, buttonStyle, buttonAlign, buttonHoverBg, buttonHoverColor | — | Chờ thử |
| [bigspy/stack-card](../bigspy-ai-theme-wp/blocks/stack-card/block.json) | 2 | — | bigspy/stack-cards | Chờ thử |
| [bigspy/stack-cards](../bigspy-ai-theme-wp/blocks/stack-cards/block.json) | 10 | scaleEffect, mode | — | Chờ thử |
| [bst/star-rating](../bigspy-ai-theme-wp/blocks/star-rating/block.json) | 14 | align, layout | — | Chờ thử |
| [bigspy/story-step](../bigspy-ai-theme-wp/blocks/story-step/block.json) | 3 | — | bigspy/scroll-story | Chờ thử |
| [bst/tab](../bigspy-ai-theme-wp/blocks/tab/block.json) | 11 | — | bst/tabs | Chờ thử |
| [bst/table](../bigspy-ai-theme-wp/blocks/table/block.json) | 25 | align, tableStyle, hoverRow, colAlign | — | Chờ thử |
| [bst/tabs](../bigspy-ai-theme-wp/blocks/tabs/block.json) | 58 | style, align, pauseHover, tabColorHover, tabBgHover | — | Chờ thử |
| [bst/team-member](../bigspy-ai-theme-wp/blocks/team-member/block.json) | 16 | style, align | — | Chờ thử |
| [bst/testimonial](../bigspy-ai-theme-wp/blocks/testimonial/block.json) | 10 | style, align | — | Chờ thử |
| [bst/text](../bigspy-ai-theme-wp/blocks/text/block.json) | 24 | align, listStyle, quoteStyle, linkStyle, linkColorHover | — | Chờ thử |
| [bigspy/theme-showcase](../bigspy-ai-theme-wp/blocks/theme-showcase/block.json) | 7 | — | — | Chờ thử |
| [bigspy/ticker](../bigspy-ai-theme-wp/blocks/ticker/block.json) | 12 | direction, mode, verticalAlign, pauseHover | — | Chờ thử |
| [bigspy/ticker-slide](../bigspy-ai-theme-wp/blocks/ticker-slide/block.json) | 0 | — | bigspy/ticker | Chờ thử |
| [bst/timeline](../bigspy-ai-theme-wp/blocks/timeline/block.json) | 14 | layout, lineStyle, cardStyle | — | Chờ thử |
| [bst/title](../bigspy-ai-theme-wp/blocks/title/block.json) | 21 | style, align | — | Chờ thử |
| [bigspy/toc](../bigspy-ai-theme-wp/blocks/toc/block.json) | 0 | — | — | Chờ thử |
| [bst/video](../bigspy-ai-theme-wp/blocks/video/block.json) | 10 | — | — | Chờ thử |
| [bst/video-button](../bigspy-ai-theme-wp/blocks/video-button/block.json) | 10 | align | — | Chờ thử |
| [bigspy/video-card](../bigspy-ai-theme-wp/blocks/video-card/block.json) | 7 | — | bigspy/video-cards | Chờ thử |
| [bigspy/video-cards](../bigspy-ai-theme-wp/blocks/video-cards/block.json) | 7 | — | — | Chờ thử |
| [bst/widget-area](../bigspy-ai-theme-wp/blocks/widget-area/block.json) | 1 | — | — | Chờ thử |
| [bigspy/zoom-hero](../bigspy-ai-theme-wp/blocks/zoom-hero/block.json) | 7 | — | — | Chờ thử |
