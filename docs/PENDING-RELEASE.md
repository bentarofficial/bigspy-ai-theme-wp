# Thay đổi chờ phát hành

Theo quy tắc trong [DEV-RULES.md](DEV-RULES.md), đây là ghi chú nội bộ ngắn cho các thay đổi đã triển khai. Nội dung này chưa phải changelog hoặc thông báo tính năng đã phát hành.

Chỉ khi owner đồng ý đóng gói và phát hành mới tổng hợp các mục bên dưới vào Giới thiệu, Có gì mới, README Updates/changelog, kiến thức AI và ghi chú Release cần thiết.

## Các thay đổi sản phẩm đang chờ

- DA-17.1 · Menu mobile chừa chỗ theo phần thanh quản trị còn nhìn thấy và cách nhóm mạng xã hội 16 px sau menu hoặc widget. [Kết quả kiểm thử](layout-audit-vi.md).

## Lịch sử phát hành

### [2.1.1](https://github.com/bentarofficial/bigspy-ai-theme-wp/releases/tag/v2.1.1)

Unused Media có hai lối mở thư viện, thống kê và hướng dẫn đọc kết quả quét. Bộ thử Auto detect đạt. Blog Posts sửa lệch lề, Playground 24/24.

### [2.1.0](https://github.com/bentarofficial/bigspy-ai-theme-wp/releases/tag/v2.1.0)

Thẻ blog mặc định giữ trọn ảnh, hỗ trợ vị trí, tỷ lệ, kiểu cắt cũ và tùy chỉnh theo thiết bị trong Customizer và Posts. WordPress Playground 20/20, Chrome kiểm tra CSS ở 1440, 900 và 390 px. Chưa triển khai trên site thật.

### [2.0.0](https://github.com/bentarofficial/bigspy-ai-theme-wp/releases/tag/v2.0.0)

Đã phát hành từ commit c83513f. GitHub Latest, ZIP và SHA-256 đã được xác minh. WordPress Playground đạt 25 kiểm tra tích hợp với WooCommerce và List Suite, cùng 17 kiểm tra updater theme với gói thử cục bộ.

- Gỡ AI Designer, Media ATND và cầu nối MCP phụ thuộc, giữ trình sửa block và đọc dữ liệu Site Insights trực tiếp trong quản trị listing. Ẩn danh sách, tab và liên kết tự động Popular/Featured khi trống, giữ các trang có nội dung riêng.

- Bài viết tránh chèn thêm mục lục khi đã có Easy TOC hoặc khối Rank Math, giữ một danh sách liên quan khi lọc lại và cảnh báo khi Inline Related Posts cùng tham gia.

- JSON-LD bài viết của theme dùng tên, liên kết, tiểu sử và ảnh tác giả tùy chỉnh giống khung tác giả. Khi các trường đều trống, theme giữ dữ liệu hồ sơ WordPress.

- Khi bật ngày cập nhật trên thẻ bài hoặc bài viết, theme hiện ngày sửa nếu đã sang ngày mới theo múi giờ WordPress, kể cả khi chưa đủ 24 giờ.

- Mục lục trong trình soạn thảo nhận cả khối Heading của BIGSPY và hiển thị số thứ tự, nhãn phụ cách tiêu đề như ngoài trang.

- Khối Mục lục cho phép chọn vị trí trong bài viết hoặc trang, tự lấy H2/H3 và thay thế mục lục tự động.

- Mục lục trong bài và ở thanh bên đánh dấu phần đang đọc khi cuộn hoặc nhảy giữa các tiêu đề. Liên kết dài tự xuống dòng.

- Mục lục dài ở cột phụ tự cuộn để hiện liên kết của phần đang đọc.

- Bài viết có thể đặt mục lục sau đoạn văn mở đầu trong Customizer. Mặc định vẫn đặt ở đầu bài.

- Mục lục tránh tạo ID trùng với neo có sẵn phía sau, phân biệt các tiêu đề trùng ID và không tự chèn lần hai.

- Review Group có tùy chọn Slider khi có ít nhất hai đánh giá. Người đọc tự chuyển thẻ và có thể tắt hiệu ứng trượt bằng cài đặt giảm chuyển động của thiết bị.

- Form nhận diện SMTP tích hợp, mở đúng cài đặt và cảnh báo khi WP Mail SMTP cũng bật. Nút gửi thử yêu cầu lưu máy chủ SMTP trước.

- Review Group có nút thêm trực tiếp Testimonial trong trình sửa, tính điểm trung bình và phân bố sao từ các Testimonial có nguồn HTTPS. Nhóm chỉ hiển thị khi mọi thẻ có nguồn và điểm từ 1 đến 5.

- Testimonial cho phép dẫn đến đánh giá gốc qua HTTPS và hiển thị ngày đánh giá khi có nguồn.

- Bản xem trước Testimonial ẩn liên kết có tên miền sai định dạng như trang công khai.

- Thanh mua hàng di động đưa người mua đến thuộc tính còn thiếu và chờ WooCommerce cho phép thêm biến thể vào giỏ.

- Thanh mua hàng WooCommerce trên di động chừa chỗ cho chân trang và không che nút liên hệ.

- Thanh liên hệ dưới màn hình tạm ẩn khi nhập liệu trên điện thoại và hiện lại khi rời ô nhập.

- Tabs → Mobile cho phép chỉnh độ bo góc và khoảng cách giữa các nút accordion trên điện thoại.

- Countdown thêm kiểu ô số và thanh ngang, giữ kiểu chữ mặc định. Kiểu ô số giữ chỗ trước khi JavaScript chạy. Có thể tự ẩn cả khối khi hết hạn. Mặc định hiện thông báo kể cả khi tải trang sau hạn và tắt JavaScript.

- Form nhiều bước giữ nguyên bước hiện tại khi nhấn Enter để chọn kết quả trong danh sách tìm kiếm.

- Form nhiều bước có tùy chọn nhớ lựa chọn trong cùng tab khi tải lại trang, tự xóa khi gửi thành công. Mặc định tắt và không lưu nội dung tự nhập.

- Form nhiều bước trở về bước đầu sau khi gửi thành công và vẫn hiển thị thông báo xác nhận.

- Form tích hợp yêu cầu chọn ít nhất một ô trong nhóm bắt buộc trước khi chuyển bước hoặc gửi, kể cả khi yêu cầu phụ thuộc câu trả lời trước.

- Form tích hợp kiểm tra số điện thoại trước khi chuyển bước và khi gửi, bỏ qua email bị vô hiệu hóa và mở lại bước có lỗi máy chủ.

- Mẫu bảng giá tuyến xe mới chỉ cho chọn phụ thu hai lượt khi đi khứ hồi.

- Mẫu bảng giá tuyến cho phép chọn tổng phụ thu sau 22 giờ và xem phép cộng trong Form, giữ nguyên giá “Liên hệ”.

- Table có nút bổ sung tuyến, hành trình và loại xe còn thiếu vào Form cùng Section, giữ nguyên lựa chọn đã nhập.

- Banner đầu trang tải trước đúng ảnh theo màn hình. Hiệu ứng cuộn gom các lần đo bố cục theo khung hình và không ghi đè hàm cập nhật header khi đổi kích thước.

- Form đặt xe hiển thị giá từ bảng theo tuyến, hành trình và loại xe đang chọn, tự ẩn khi không có giá tương ứng.

- CSS do theme tạo được ghi nhận khi dùng và dọn tối đa 25 tệp/ngày sau 30 ngày theo dõi, kể cả thư mục dưới 300 tệp.

- Tracking codes kiểm tra HTML công khai, cảnh báo trùng hoặc khác biệt cache, giữ ID cũ nếu nhập sai. Yêu cầu xóa cache qua Hostinger Tools khi có API và đủ quyền. Tối ưu chọn CSS theo lớp block, đối chiếu trên năm trang.

- Mẫu Bảng giá xe theo tuyến hiển thị giá một chiều, khứ hồi và ô Liên hệ ngay cả khi tắt JavaScript, kèm Form yêu cầu báo giá. Khi bật JavaScript, chọn giá hoặc Liên hệ để điền tuyến, hành trình và loại xe vào Form.

- Đồng hồ đếm ngược giữ giây cuối đến đúng hạn, kể cả khi trang tải giữa giây.

- Form giao hàng xóa báo giá cũ khi đặt lại biểu mẫu sau khi đo quãng đường.

- Khi thay đổi Tracking codes hoặc Scripts & code, theme yêu cầu LiteSpeed làm mới cache một lần mỗi lượt lưu. CDN riêng có thể cần xóa cache tại nhà cung cấp.

Đã phát hành [1.117.0](https://github.com/bentarofficial/bigspy-ai-theme-wp/releases/tag/v1.117.0) ngày 20/12/2026 từ commit 388c048 trên nhánh feature/g-197-blog-customizer. Chi tiết xem README-UPDATES.md. Bao gồm sửa ánh xạ Marquee item về Marquee trong AI Designer và cập nhật kiểm tra cho Horizontal Scroll đã ngừng đề xuất. Kiểm tra: cú pháp PHP/JS/JSON đạt; AI Designer 212/212; nâng cấp ZIP thực từ 1.116.0 lên 1.117.0 đạt 17/17; luồng quãng đường và fixture kiểm tra tùy chọn khối đạt. Đã xác minh GitHub Latest, ZIP công khai và SHA-256 f44964b37a8274034199997496aae42b2d2d0c4b7b02189bab06ad4c750ce36e.

Đã phát hành ở 1.115.0: độ rộng Column theo thiết bị (nút Desktop/Tablet/Mobile, tablet tự co), tùy chọn bảo mật, SEO/AEO dự phòng và llms.txt của site, G-216, G-217. Đã phát hành ở 1.114.3: popup dài cuộn bên trong giữ nút X, Trở lại khi đang mở popup hiện popup rời trang. Đã phát hành ở 1.114.2: popup rời trang khi bấm Trở lại / vuốt cạnh, đóng là rời trang. Đã phát hành ở 1.114.1: nhóm Design đổi tên Theme Options. Đã phát hành ở 1.114.0: menu theme gom 6 nhóm có tab. Đã phát hành ở 1.113.4: bỏ tên timeline, ô tick popup khi rời trang (1 mỗi timeline). Đã phát hành ở 1.113.3: popup hiện mỗi lần truy cập, menu "Show on" chọn trang cho timeline, tab About gọn. Đã phát hành ở 1.113.2: AI Designer menu riêng có tab, giao diện admin bo tròn (tab/nút viên thuốc). Đã phát hành ở 1.113.1: mọi menu của theme (Popups, Popup timelines, Form entries, AI Designer) nằm trong menu BIGSPY AI Theme, bỏ UX Blocks trùng. Đã phát hành ở 1.113.0: menu Popups + Timelines (popup nối tiếp theo giây), sửa Row căn giữa/phải. Đã phát hành ở 1.112.0: shortcode cho form của theme và nút Import form (chép thành form riêng). Đã phát hành ở 1.111.1: chỉ còn một dấu + (ẩn + vuông), + cố định ở cạnh cột và giữa cạnh nút. Đã phát hành ở 1.111.0: dấu + ở cạnh gần chuột của mọi khối, mọi nút + mở hộp thư viện giữa màn hình. Đã phát hành ở 1.110.1: hộp thư viện khối rộng hơn, xem trước và mô tả ở nửa phải. Đã phát hành ở 1.110.0: form nhiều bước, nút + giữa các section, hộp thư viện khối lớn giữa màn hình. Đã phát hành ở 1.109.1: nút + trong bảng Cấu trúc nội dung chạy trên WordPress 6.6+. Đã phát hành ở 1.109.0: nút + trong bảng Cấu trúc nội dung (sau mỗi section và cuối mọi khối chứa). Đã phát hành ở 1.108.0: G-219 giá bậc thang và mẫu tuyến/khu vực, G-219-b Dropdown tìm kiếm, G-219-c trường Quãng đường (km), G-220 form CF7 gọn, sửa gõ tiếng Việt (Unikey/EVKey) và Hoàn tác trong khối Text. Đã phát hành ở 1.107.0: 9 nền động mới cho Section/Banner (tuyết, bụi, gió, đom đóm, bong bóng, mưa, cánh hoa, pháo giấy, sao băng). Đã phát hành ở 1.106.0: nút header nhiều tùy chọn, bỏ mục Logo trong Customizer. Đã phát hành ở 1.105.0: một khung cho mọi menu thả xuống. Đã phát hành ở 1.104.0: menu thả xuống nhiều tùy chọn (hình dạng, hiệu ứng, ký hiệu, màu). Đã phát hành ở 1.103.0: kiểu mega menu, khung giới thiệu, mô tả mục. Đã phát hành ở 1.102.0: menu thả xuống chia nhiều cột, trang Tracking codes riêng. Đã phát hành ở 1.101.0: mã tracking và xác minh theo ID. Đã phát hành ở 1.100.0: khối Form sắp xếp lại Cài đặt/Giao diện, menu thêm trường, trường Giờ và Ngày + giờ, chọn/tạo trang cảm ơn, bo góc chung ô nhập; nút liên hệ logo chuẩn, icon hotline, mẫu B. Đã phát hành ở 1.99.1: sửa tràn khung editor Mobile/Tablet, thanh kéo cột ở mép, con trỏ bàn tay. Đã phát hành ở 1.99.0: marquee chạy khi giảm chuyển động, Stacking Cards Lưới gọn, sửa khoảng trống khối Custom HTML đầu trang, hồ sơ AI công khai. Đã phát hành ở 1.98.0: mã tracking đầu <head>, G-197, G-199, G-200, G-201, G-202, G-204, G-204-b, G-205, G-205-b, G-206, G-209, G-214, export/import theme options. Đã phát hành ở 1.97.0: G-184 nhãn chỉnh nhanh trang listing, G-185 nguồn Popular cho cả site. Đã phát hành ở 1.96.1: giao diện mềm cho Floating contact. Đã phát hành ở 1.96.0: marquee nâng cấp, Floating contact, độ rộng sidebar theo trang, nút Add to trong List View. Đã phát hành ở 1.95.0: S-13-a, dòng hoa hồng affiliate mặc định tắt, G-167 Listing texts, sửa ô tìm Customizer. Đã phát hành ở 1.94.0: G-134-d, khoảng cách khối, banner điện thoại. Đã phát hành ở 1.93.0: Bento/Stacking Cards options, Footer scroll effect. Đã phát hành ở 1.92.0: G-163, G-164, G-134-c. Đã phát hành ở 1.91.0: G-162, G-134-a, G-133-a/b/c, G-132-a/b/c/d, G-129, G-130, G-131, G-141, G-147, G-151, G-94, G-100, G-103, G-113, G-117, G-118, G-119, G-120, G-123. Đã phát hành [1.116.0](https://github.com/bentarofficial/bigspy-ai-theme-wp/releases/tag/v1.116.0) ngày 18/12/2026 từ a073605. Đạt 17/17 kiểm tra nâng cấp từ 1.115.0, xác minh Latest và SHA-256 công khai. Hướng dẫn dựng trang đầu tiên và giới hạn hoàn tác AI. Menu theo phần trên máy tính và điện thoại. Thêm mẫu Studio thiết kế web song ngữ có biểu mẫu liên hệ, giữ dữ liệu block khi tạo bản nháp, tinh chỉnh menu, chân trang, trang 404, tìm kiếm trống và thẻ sản phẩm trên thiết bị cảm ứng. Lưới blog kiểu Shadow có điểm nhấn cho bài thiếu ảnh, tiêu đề tự xuống dòng và vùng bấm đọc tiếp lớn hơn.

Đã phát hành ở 1.117.0: Sidebar blog mặc định khi chưa có widget; widget người dùng luôn được ưu tiên.

## Mẫu ghi chú cho mỗi đợt cập nhật

- **Yêu cầu/tính năng:** mô tả ngắn.
- **Đã thay đổi:** các phần chức năng liên quan.
- **Kiểm thử:** kết quả và giới hạn cần biết.
- **Khi phát hành cần bổ sung:** mục Giới thiệu/Có gì mới/tài liệu/kiến thức AI liên quan, hoặc “không cần”.
- **Git:** nhánh và commit/link đã xác minh trên remote; ghi rõ trở ngại nếu chưa push được.
- **Trạng thái:** đã triển khai, kiểm thử, commit và push; chờ owner yêu cầu phát hành.
