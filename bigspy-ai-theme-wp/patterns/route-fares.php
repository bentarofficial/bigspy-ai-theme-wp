<?php
/**
 * Title: Bảng giá xe theo tuyến và yêu cầu báo giá
 * Slug: bigspy-ai-theme-wp/route-fares
 * Categories: bigspy-sections
 * Keywords: tuyến xe, bảng giá, route, fare, booking
 * Description: Giá mẫu một chiều và khứ hồi theo loại xe, kèm biểu mẫu hỏi giá.
 *
 * @package BigspyTheme
 */

defined( 'ABSPATH' ) || exit;
?>
<!-- wp:bst/section {"paddingDesktop":60} -->
<!-- wp:bst/title {"text":"Bảng giá xe theo tuyến","subtitle":"Giá tham khảo","align":"left"} /-->

<!-- wp:bst/table {"header":true,"firstColumn":true,"mobile":"cards","farePicker":true,"search":true,"caption":"Giá mẫu (đồng/xe), chưa gồm phí cầu đường. Phụ thu sau 22 giờ là 100.000 đồng/lượt.","data":"Tuyến | Hành trình | 4 chỗ | 7 chỗ | 16 chỗ\nHà Nội – Nội Bài | Một chiều | 250.000 | 300.000 | 500.000\nHà Nội – Nội Bài | Khứ hồi | 450.000 | 550.000 | 900.000\nHà Nội – Hạ Long | Một chiều | 1.500.000 | 1.800.000 | 2.400.000\nHà Nội – Hạ Long | Khứ hồi | 2.600.000 | 3.100.000 | Liên hệ"} /-->

<!-- wp:bst/title {"text":"Nhận báo giá cho chuyến đi","align":"left"} /-->

<!-- wp:bst/form {"provider":"bigspy","formKey":"<?php echo esc_attr( wp_generate_uuid4() ); ?>","boxStyle":"card","buttonAlign":"full","submitText":"Yêu cầu báo giá","fields":[{"id":"f_route","type":"select","name":"route","label":"Tuyến xe","options":"Hà Nội – Nội Bài\nHà Nội – Hạ Long\nTuyến khác","required":true,"width":"half"},{"id":"f_trip","type":"select","name":"trip","label":"Hành trình","options":"Một chiều\nKhứ hồi","required":true,"width":"half"},{"id":"f_car","type":"select","name":"car","label":"Loại xe","options":"4 chỗ\n7 chỗ\n16 chỗ","required":true,"width":"half"},{"id":"f_phone","type":"tel","name":"phone","label":"Số điện thoại","required":true,"width":"half"},{"id":"f_fee","type":"select","name":"fare_surcharge","label":"Phụ thu một chiều sau 22 giờ (đồng)","options":"Không phụ thu\n100.000","width":"full","show":{"logic":"all","rules":[{"field":"f_trip","op":"is_not","value":"Khứ hồi"}]}},{"id":"f_fee_return","type":"select","name":"fare_surcharge_return","label":"Phụ thu khứ hồi sau 22 giờ (đồng, 100.000 mỗi lượt)","options":"Không phụ thu\n100.000\n200.000","width":"full","show":{"logic":"all","rules":[{"field":"f_trip","op":"is","value":"Khứ hồi"}]}},{"id":"f_note","type":"textarea","name":"message","label":"Điểm đón, điểm trả và giờ khởi hành","width":"full"}]} /-->
<!-- /wp:bst/section -->
