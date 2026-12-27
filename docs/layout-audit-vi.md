# DA-17 · Rà soát khoảng trắng và căn chỉnh

[Roadmap](roadmap-vi.md) · [Audit toàn theme](design-audit-vi.md) · [Sổ block](design-blocks-vi.md)

Đầu vào bàn giao là nhánh `feature/g-197-blog-customizer`, mốc sản phẩm v2.1.1. Phân tích ban đầu dựa trên ảnh owner gửi, HTML Blog và các điểm dùng chung trong mã. Các nhóm chưa đo thực tế giữ trạng thái chờ.

## Kết quả ngày 27/12/2026

- DA-17.1 · Chrome cục bộ với HTML mô phỏng, CSS và JS của theme. Menu trái, phải, toàn màn hình và thả xuống ở 640 × 240 px với danh sách dài. Khi cuộn 0, 20, 80 px dưới thanh quản trị cao 46 px, mép trên panel lần lượt là 46, 26, 0 px. Cả 12 ca có khoảng cách 16 px sau nav, đáy panel trong màn hình, focus vào nút đóng và trở về nút mở khi nhấn Escape. Quy tắc chỉ áp dụng khi nhóm social có mặt ngay sau menu hoặc widget. Nhóm liên hệ giữ lề riêng.
- DA-17.2 · [Blog chính](https://bigspyai.com/blog/) trả HTML có bs-posts--left, không còn alignleft trên khối. Sau khi tải trang trong Chrome, .bs-posts-block và .bs-posts--grid đều có lề trái/phải 15/15 px tại 320, 375, 390, 430, 768, 1024 và 1440 px. Không xóa cache.
- Tiếp theo trong DA-17.3 kiểm tra các biến thể chưa đo bên dưới, gồm RTL, widget, menu nhiều cấp, social tắt, các kiểu Posts ngoài Grid và ba block dùng align. Kiểm tra menu trên site sau triển khai.

## DA-17.1 Menu mobile

- [header-builder.php](../bigspy-ai-theme-wp/inc/header-builder.php) xuất nhóm mạng xã hội trực tiếp sau menu, hoặc sau widget nếu được bật. [main.css](../bigspy-ai-theme-wp/assets/css/main.css) có khoảng cách riêng cho widget và menu phụ. Quy tắc social bên trong panel chỉ đặt nền cho icon. Ảnh owner cho thấy các icon nằm sát đường phân cách cuối mục Blog. Tạo khoảng giữa hai nhóm khi cả hai hiện diện, dùng 12–16 px làm mốc thử. Khi tắt social hoặc không cấu hình liên kết, kiểm tra không còn khoảng trống dư. Giữ khoảng cách ngang giữa icon độc lập với khoảng cách giữa nhóm.
- Panel bắt đầu ở mép trên viewport, trong khi CSS bù thanh quản trị hiện nằm ở header sticky. Ảnh trước khi sửa cho thấy đầu panel bị che. Đo vùng thanh quản trị thực sự đang chiếm khi đăng nhập, đầu trang và sau khi cuộn. Tận dụng quy tắc hoặc biến hiện có nếu đúng ở cả hai trạng thái. Chừa chỗ cho logo và nút đóng, giới hạn vùng cuộn trong panel, kiểm tra backdrop và focus.
- Thử panel trái/phải, fullscreen, dropdown, search bật/tắt, menu chính/phụ, widget, social bật/tắt, menu nhiều cấp, mục tiếng Việt dài, RTL, xoay ngang và màn hình thấp. Khi mở, nút đóng phải nhìn thấy, chạm được và dùng được bằng bàn phím. Khi đóng, focus về nút mở.

## DA-17.2 Blog và CSS căn chỉnh dùng chung

- Trước v2.1.1, Blog ở 390 px đo được lề 15/39 px do class `alignleft` khiến cả khối chịu float và margin. Bản sửa tách căn chữ khỏi chiều rộng block. HTML test qua URL có tham số trên BIGSPYAI.COM trả class mới, trong khi URL chính lúc kiểm tra còn cache HTML cũ.
- Kiểm lại URL chính sau khi làm mới cache của trang và CSS tối ưu. Đo cạnh lưới và container ở 320, 375, 390, 430, 768, 1024 và 1440 px. Với lưới cân giữa, sai số hai lề tối đa 1 px so với trục mong muốn. Xác minh Grid/List/Slider/Magazine, trái/giữa/phải, wide/full, bài đã lưu trước cập nhật, và ảnh trong bài vẫn float khi được chọn.
- Kiểm tra Nav Menu, Social và Payment Icons theo DA-00 vì cũng kết hợp thuộc tính `align` với wide/full. Chỉ sửa trường hợp tái hiện được. CSS global như `.alignleft` còn phục vụ ảnh và nội dung đã lưu.

## DA-17.3–4 Rà toàn theme và tiêu chí thiết kế

Kiểm kê từng bề mặt theo DA-00. Mỗi mục ghi selector hoặc điều khiển, ảnh trước/sau, kích thước viewport, khoảng đo được, tác động tới cấu hình cũ và kết quả kiểm tra. Phân biệt lỗi đã tái hiện, trường hợp đạt và trường hợp chưa thử.

| Bề mặt | Kiểm tra |
|---|---|
| Header, thanh công cụ, mega menu, footer và sidebar | Trục logo/menu/nút, chiều cao vùng bấm, khoảng giữa nhóm, nội dung dài, widget rỗng, sticky, mép màn hình và vùng an toàn. |
| Blog, listing, shop, sản phẩm, tìm kiếm, 404 và archive | Lề container, gap cột, thẻ hàng cuối, crop ảnh, khoảng từ ảnh đến nội dung, badge, bộ lọc, phân trang, trạng thái trống, sidebar bật/tắt. |
| Cart, checkout, tài khoản, form và popup | Khoảng giữa label/trường/lỗi, nhóm hành động, nút và điều hướng bàn phím; thử khi bàn phím ảo mở, nội dung dài và khi không còn đủ chiều cao. |
| Gutenberg, template và pattern | Đi từng mục trong sổ block. So editor với frontend; kiểm tra section/row/column, block lồng, gap trong nhóm, khoảng giữa section, full bleed và ngoại lệ có chủ đích. |
| Typography, nút, icon, divider và trạng thái tương tác | Nhịp dòng và đoạn, canh icon/chữ, chiều cao dòng, khoảng trước/sau dấu phân cách; hover, focus, lỗi, tải và mở rộng nội dung. |

- Tách lề ngoài, padding trong, gap giữa phần tử và khoảng giữa nhóm. Tránh cộng gap với margin khi hai lớp cùng quản lý một khoảng. Giữ nhóm liên quan gần nhau. Căn padding của nhóm theo trục nội dung dự kiến.
- Dùng lại các điểm điều khiển có sẵn trong [CSS chính](../bigspy-ai-theme-wp/assets/css/main.css), [design tokens](../bigspy-ai-theme-wp/inc/customizer/design-tokens.php), [responsive](../bigspy-ai-theme-wp/inc/customizer/responsive.php) và [thiết kế block](../bigspy-ai-theme-wp/inc/block-design.php). Đối chiếu lề boxed/fluid và wide/full trước khi thêm biến. Kiểm tra gap khi nhóm ẩn và giá trị 0 do người dùng đặt.
- Chỉ đưa preset Gọn, Tiêu chuẩn, Thoáng vào nơi chúng tạo khác biệt hữu ích. Giữ thứ bậc khoảng cách trong cả ba mật độ, hỗ trợ kế thừa và ghi đè khi phù hợp. Giữ cấu hình đã lưu và cho phép ngoại lệ có chủ ý như layout bất đối xứng.
- Kiểm thử các breakpoint ngay trước và sau ngưỡng, 200% zoom, chuột/chạm/bàn phím, LTR/RTL, tiếng Việt và nội dung dài, ảnh thiếu và không có mục con. So editor/preview/frontend sau lưu lại. Chênh lệch lề chỉ đánh giá với bố cục có chủ đích đối xứng.

## Bàn giao triển khai

Khi owner giao việc, bắt đầu DA-17.1 và DA-17.2. Lưu ca tái hiện, sửa đúng bề mặt, kiểm thử hồi quy rồi tích từng mục trong roadmap kèm commit hoặc bằng chứng. Tiếp tục kiểm kê DA-17.3 trước khi chọn phần nào cần chuẩn hóa ở DA-17.4. Đối chiếu DA-01, DA-02, DA-03 và DA-06 để tránh đầu việc trùng. Xác nhận riêng trên site thật sau khi có bản được triển khai.
