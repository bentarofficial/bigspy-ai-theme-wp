# Thay đổi chờ phát hành

Theo quy tắc trong [DEV-RULES.md](DEV-RULES.md), đây là ghi chú nội bộ ngắn cho các thay đổi đã triển khai. Nội dung này chưa phải changelog hoặc thông báo tính năng đã phát hành.

Chỉ khi owner đồng ý đóng gói và phát hành mới tổng hợp các mục bên dưới vào Giới thiệu, Có gì mới, README Updates/changelog, kiến thức AI và ghi chú Release cần thiết.

## Các thay đổi sản phẩm đang chờ

Đã phát hành ở 1.100.0: khối Form sắp xếp lại Cài đặt/Giao diện, menu thêm trường, trường Giờ và Ngày + giờ, chọn/tạo trang cảm ơn, bo góc chung ô nhập; nút liên hệ logo chuẩn, icon hotline, mẫu B. Đã phát hành ở 1.99.1: sửa tràn khung editor Mobile/Tablet, thanh kéo cột ở mép, con trỏ bàn tay. Đã phát hành ở 1.99.0: marquee chạy khi giảm chuyển động, Stacking Cards Lưới gọn, sửa khoảng trống khối Custom HTML đầu trang, hồ sơ AI công khai. Đã phát hành ở 1.98.0: mã tracking đầu <head>, G-197, G-199, G-200, G-201, G-202, G-204, G-204-b, G-205, G-205-b, G-206, G-209, G-214, export/import theme options. Đã phát hành ở 1.97.0: G-184 nhãn chỉnh nhanh trang listing, G-185 nguồn Popular cho cả site. Đã phát hành ở 1.96.1: giao diện mềm cho Floating contact. Đã phát hành ở 1.96.0: marquee nâng cấp, Floating contact, độ rộng sidebar theo trang, nút Add to trong List View. Đã phát hành ở 1.95.0: S-13-a, dòng hoa hồng affiliate mặc định tắt, G-167 Listing texts, sửa ô tìm Customizer. Đã phát hành ở 1.94.0: G-134-d, khoảng cách khối, banner điện thoại. Đã phát hành ở 1.93.0: Bento/Stacking Cards options, Footer scroll effect. Đã phát hành ở 1.92.0: G-163, G-164, G-134-c. Đã phát hành ở 1.91.0: G-162, G-134-a, G-133-a/b/c, G-132-a/b/c/d, G-129, G-130, G-131, G-141, G-147, G-151, G-94, G-100, G-103, G-113, G-117, G-118, G-119, G-120, G-123. Đang chờ:

- **SEO, AEO, GEO chung cho mọi site:** Customizer → Nâng cao → SEO & AI. `/llms.txt` mặc định mô tả chính website (tóm tắt, trang chính từ ô nhập hoặc Menu chính, bài mới, liên hệ) và vẫn liên kết hướng dẫn dựng trang JSON (tuỳ chọn chèn cả hướng dẫn bên dưới); chọn được chế độ cũ hoặc tắt; nhường cho module llms.txt của Rank Math. Schema dự phòng Organization/LocalBusiness, WebSite, BlogPosting chỉ in khi không có plugin SEO. Tuỳ chọn H1 dự phòng (ẩn/hiện, mặc định tắt) cho trang và bài chưa có H1. Mục meta "Ngày cập nhật gần nhất" (mặc định tắt, chỉ hiện khi sửa sau hơn 1 ngày). Kiểm thử: lint, Playground WP 6.5 (llms.txt 3 chế độ, schema trang chủ và bài viết, H1 ẩn/hiện/tắt, không thêm khi đã có H1). Khi phát hành: Có gì mới, kiến thức AI nếu cần.

- **Khối Posts có phân trang:** thuộc tính `paginate` (mặc định tắt): bật thì khối Posts (lưới/danh sách) hiện số trang và đọc trang hiện tại từ truy vấn, dùng cho trang Blog có hơn số bài mỗi trang. Chưa có nút bật trong bảng chỉnh khối (đặt qua markup `{"paginate":true}`). Kiểm thử: JSON hợp lệ, đọc lại diff; chưa chạy được PHP lint/Playground trên máy này. Khi phát hành: Có gì mới nếu cần.
- **Logo thẻ listing có alt:** logo công cụ ở thẻ listing (trang chủ, danh mục, khối công cụ liên quan) in alt "<tên công cụ> logo" thay vì alt rỗng; hình watermark vẫn là trang trí. Kiểm thử: đọc lại diff; chưa chạy được PHP lint trên máy này. Khi phát hành: Có gì mới nếu cần.

## Mẫu ghi chú cho mỗi đợt cập nhật

- **Yêu cầu/tính năng:** mô tả ngắn.
- **Đã thay đổi:** các phần chức năng liên quan.
- **Kiểm thử:** kết quả và giới hạn cần biết.
- **Khi phát hành cần bổ sung:** mục Giới thiệu/Có gì mới/tài liệu/kiến thức AI liên quan, hoặc “không cần”.
- **Git:** nhánh và commit/link đã xác minh trên remote; ghi rõ trở ngại nếu chưa push được.
- **Trạng thái:** đã triển khai, kiểm thử, commit và push; chờ owner yêu cầu phát hành.
