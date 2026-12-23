# Rà soát khả năng tùy biến BIGSPY trên toàn theme

[Roadmap chính](roadmap-vi.md) · [Sổ 86 block](design-blocks-vi.md) · [Đặc tả G-129–139](BLOCK-OPTIONS-SPEC.md) · [Bản đồ mã](CODEMAP.md) · [Quy tắc kiểm thử](DEV-RULES.md)

**23/12/2026 · Mốc e8c9192 · Chờ owner giao việc.** Đã đối chiếu tĩnh danh mục và đọc các đường xử lý trọng tâm. Chưa xác nhận toàn bộ UI, tốc độ, khả năng truy cập hay điểm số. Đây là kế hoạch cho cả chức năng cũ và mới. Không tự triển khai, đóng gói hay phát hành từ tài liệu này. Mã DA dùng riêng trong roadmap, đối chiếu sổ nhận việc trước khi cấp mã G.

## Mục tiêu sản phẩm

Cùng nội dung và cùng theme, người dùng tạo được nhiều website có bố cục, thứ bậc thông tin và phản hồi tương tác khác nhau bằng trình sửa trực quan. Giữ website cũ nguyên trạng khi nâng cấp. Mỗi thay đổi thẩm mỹ, kể cả một đường kẻ, cần xét lựa chọn sẵn có, khả năng dùng lại, cách tắt, kế thừa và xem trước. Chức năng có một cách dùng hợp lý được giữ nếu có giải thích. Không nhân bản block chỉ để đổi màu.

Tách bố cục, kiểu bề mặt, nội dung, hành vi, chuyển động và thiết bị. Phân biệt biến thể cấu trúc cần mẫu block lồng nhau với kiểu CSS, preset thuộc tính và điều khiển liên tục. Người mới chọn mẫu, người nâng cao mở thông số, có xem trước, hoàn tác và đặt lại. Phương án đóng góp vào quy tắc lâu dài sau khi owner duyệt sẽ đặt trong DEV-RULES, không tạo quy định riêng từng agent.

## Những phát hiện làm thay đổi kế hoạch

Đường dẫn mã tính từ bigspy-ai-theme-wp. Kiểm tra lại theo commit khi bắt đầu.

| Bằng chứng tĩnh | Hệ quả cho agent |
|---|---|
| Đặc tả cũ khảo sát 81 schema. Hiện 86 tên thư mục khớp registry trong [inc/blocks.php](../bigspy-ai-theme-wp/inc/blocks.php). Shop vẫn đăng ký khi Woo tắt. | Đối chiếu inserter theo ngữ cảnh, parent, quyền và plugin. Đếm riêng mẫu, block con và điều khiển dùng chung. |
| bst_block_hover_effects có lift, zoom, glow, grayscale, tilt, shine, border-glow, bounce, rotate, shrink. editor-helpers.js dùng bsHoverEffect. [main.js](../bigspy-ai-theme-wp/assets/js/main.js) đã tính tilt khoảng ±5°, nâng 4px rồi xóa transform khi rời chuột. | Thử xung đột với scale, scroll và entrance. So sánh viền sáng cố định CSS với viền bám chuột trước khi đề xuất thêm. |
| [motion-fx.js](../bigspy-ai-theme-wp/assets/js/motion-fx.js) có Bento glow, ảnh theo hàng, magnetic và stagger. motion-site.js có magnetic toàn site và cursor. main.js có stagger mặc định 120ms. | Kiểm tra listener trùng, ưu tiên cục bộ, phần tử thêm động và ngắt chuyển động. Không thay mặc định cũ bằng nhịp mới. |
| [Posts render](../bigspy-ai-theme-wp/blocks/posts/render.php) nhận grid/list/slider/magazine và shadow/bordered/plain/overlay/minimal/soft/gradient. [blog-options.php](../bigspy-ai-theme-wp/inc/blog-options.php) có zoom/lift/grayscale/none cho archive. | Thử 28 cặp, ghi cặp bị bỏ qua, khác nhau thực tế và fallback. Không suy từ archive sang block. Đối chiếu mô tả inserter với magazine. |
| [header-design.php](../bigspy-ai-theme-wp/inc/header-design.php) cho phép trang thay header mặc định, sticky/transparent mặc định không áp dụng. toggleSearch trong main.js dùng hidden, aria-expanded và focus. | Kiểm tra riêng hai nhánh header. Khi thu tìm kiếm, trả focus và đồng bộ trạng thái ngay cả lúc bấm liên tục. |
| inc/block-presets.php, block-attr-presets.php, customizer/style-kits.php và customizer/responsive.php đã tách lớp kiểu, thuộc tính, bộ phong cách và thiết bị. [motion-blocks.php](../bigspy-ai-theme-wp/inc/motion-blocks.php) giới hạn preview REST ở ticker. | Đọc cách lưu, lọc và reset trước khi thêm trường. Không dùng endpoint ticker như preview chung. |
| [Bàn giao](../HANDOFF.md) nêu 7f36fde và b10d8dc trên fix/posts-block-pagination. | Tách quyết định phân trang Posts và alt logo listing. So diff trước khi đề xuất, tránh ghi đè thay đổi mới hoặc tự nhập cả nhánh. |

## DA-00 · P0 · Lập bằng chứng trước khi thay đổi

1. Ghi HEAD, môi trường WP/PHP/Woo, plugin đang bật, locale, thiết bị và trạng thái reduced motion. Dùng một site cài mới và một bản sao thử với thiết lập cũ. Lưu ảnh chuẩn, nội dung lưu và giá trị Customizer trước khi thử.
2. Đi qua từng dòng sổ block và từng nhóm ngoài block bên dưới. Theo chuỗi schema → đăng ký → panel → lọc dữ liệu → lưu/mở lại → render PHP → CSS/JS → frontend. Đối chiếu với G-129–151, G-197, G-200 và việc đang mở. Tách lỗi hiển thị, thiếu đường truy cập, trùng lựa chọn, thiếu biến thể và chưa đủ bằng chứng.
3. Mỗi dòng ghi mã, đường dẫn UI, hàm/khóa, mặc định, lựa chọn hữu dụng, nguồn kế thừa, phụ thuộc, tổ hợp lỗi, bước tái hiện, ảnh trước/sau, kết quả bàn phím/chạm, điểm, chi phí S/M/L và đề xuất giữ/sửa/mở rộng/hợp nhất. Ghi lý do cho N/A. Chưa thử giữ trạng thái chờ. Đầu ra là bảng bằng chứng và danh sách ưu tiên có liên kết hai chiều.
4. Chấm từng tiêu chí 0 (thiếu), 1 (có nhưng hạn chế), 2 (đạt ca thử). Trọng số bố cục 15, phong cách 15, tùy chỉnh 15, kế thừa 10, responsive 10, tương tác 10, preset/preview 5, AI 5, hiệu năng 10, truy cập 5. Điểm = 100 × tổng (trọng số × mức/2) / tổng trọng số áp dụng. Không công bố điểm khi thiếu bằng chứng. 90–100 duy trì, 75–<90 mở rộng, 60–<75 bổ sung, 40–<60 thiết kế lại phần yếu, dưới 40 xét lại cấu trúc. Lỗi mất dữ liệu, chặn thao tác hoặc thanh toán luôn P0.
5. Ví dụ phiếu DA-02/Posts: đặt hai Posts cùng trang, một grid và một slider, thay hover archive, ghi lớp CSS từng khối, lưu rồi tải lại, đổi riêng grid sang None. Nếu chưa có điều khiển, đánh dấu thiếu sau khi kiểm tra cả panel dùng chung. Kỳ vọng slider không đổi, archive giữ cấu hình riêng.

## Danh mục công việc theo nhóm

P1 có ảnh hưởng rộng, P2 theo nhu cầu, P3 thử nghiệm. Các lựa chọn dưới đây là ứng viên cần đối chiếu, không mặc định là tính năng thiếu. Mỗi dòng chỉ hoàn tất sau khi có bằng chứng DA-00, kết luận khoảng trống và ca thử tương ứng.

| Mã | Điểm vào | Phạm vi lựa chọn và ca thử phân biệt |
|---|---|---|
| DA-01 P1 | inc/customizer, inc/dynamic-css.php, inc/block-design.php, assets/js/block-design.js | Palette, tương phản, sáng/tối, font và fallback tiếng Việt, kích cỡ linh hoạt, khoảng cách, radius, shadow, nền màu/ảnh/gradient/video/pattern. Đổi kit rồi reset một section, kiểm tra màu tùy chỉnh và giá trị 0. |
| DA-02 P1 | blocks/posts, inc/blog-layouts.php, blog-options.php, blog-extras.php, author-options.php, index.php, single.php | Thư viện Blog gồm grid, list, magazine, carousel, masonry, hero, bento, timeline và truy vấn lọc. Đánh giá pattern trước khi thêm block. Ảnh thiếu, tỷ lệ, badge, meta, ngày sửa, thời gian đọc, tác giả, excerpt, CTA, TOC, liên quan, bình luận. Thử archive/category/tag/author, sticky, trang 2, URL quay lại và truy vấn rỗng. |
| DA-03 P1 | inc/header-builder.php, header-elements.php, header-design.php, mega-menu.php, search-block.php, blocks/nav-menu | Header hàng/cột và tự do, logo dài, sticky/transparent, menu nhiều cấp, dropdown, mega menu, hamburger, tìm kiếm inline/mở rộng/overlay/live. Thử tràn ở 320px, submenu mép phải, RTL, Escape và focus khi đóng. |
| DA-04 P1 | inc/blocks.php, assets/js/editor-helpers.js, motion-fx.js, motion-site.js, main.js | Thư viện bên dưới. Thử button trong card trong section, hai block cạnh nhau, con trỏ rời cửa sổ và nội dung tải thêm. |
| DA-05 P1 | inc/shop-options.php, shop-archive.php, product-options.php, product-design.php, quick-view.php, variation-swatches.php, checkout-extras.php | Shop, category, lưới/list, sale badge, đổi ảnh, lọc, quick view, gallery, biến thể, hết hàng, cart, checkout, account. Thử giá dài, lỗi nhập, AJAX cập nhật, Woo tắt, không mất giỏ hoặc trùng nút mua. |
| DA-06 P1 | inc/block-manager.php, block-attr-presets.php, pattern-studio.php, patterns.php, theme-builder.php | Inserter, section/row/column, banner/grid, widget, shortcode, code, template, pattern. Thử sao chép thiết kế, preset do người dùng lưu, override, reset và mở lại không đổi nội dung lồng nhau. |
| DA-07 P2 | inc/footer-builder.php, footer-design.php, sidebar-options.php, sidebar-defaults.php | Footer cột/thanh tối giản/tự do, copyright, payment, social. Sidebar trái/phải/ẩn/nổi/thu gọn, độ rộng riêng theo view. Thử widget rỗng, nội dung dài và chuyển breakpoint. |
| DA-08 P2 | inc/forms.php, form-schema.php, form-native.php, form-quote.php, popups.php, [roadmap form](FORMS-BOOKING-ROADMAP.md) | Input viền/điền nền/gạch chân, label cố định/nổi, báo lỗi, gửi chờ/thành công, popup giữa/drawer. Thử autofill, trường bắt buộc, lỗi máy chủ, giữ dữ liệu và trả focus. |
| DA-09 P2 | blocks/image, gallery, video, audio, map, lottie, before-after, hotspot, logos | Crop/contain, mask, filter, caption, lightbox, poster, điều khiển media. Thử ảnh dọc/ngang, không tải được media, thao tác kéo bằng bàn phím và chạm, dừng autoplay. |
| DA-10 P2 | blocks/heading, text, title, icon-list, divider, spacer, table, alert, toc | Phân cấp chữ, marker, divider nét/icon/gradient, khoảng cách thiết bị, bảng cuộn, alert, mục lục. Thử tiêu đề dài, anchor dưới header cố định và zoom 200%. |
| DA-11 P2 | blocks/button, buttons, icon-box, image-box, team-member, testimonial, review-group, price-table, pricing-toggle | Button, thẻ người, review, rating, giá và bảng so sánh. Thử icon hai phía, trạng thái disabled, đơn vị tiền dài, chuyển kỳ giá, liên kết lồng và thẻ chiều cao lệch. |
| DA-12 P2 | blocks/tabs, accordion, slider, ticker, marquee, counter, progress, timeline, scroll-story, stack-cards, horizontal-scroll | Fade/slide, mở đơn/đa, chỉ số, điều hướng, pause, thứ tự xuất hiện. Thử Tab, phím mũi tên, nội dung ẩn vẫn nhận focus, cuộn dọc trên mobile và khi tắt JS. |
| DA-13 P2 | inc/listing/blocks.php, inc/portfolio.php, blocks/listing-grid, listing-search, category-grid, sponsored | Danh bạ, portfolio, lọc, nhãn tài trợ, logo, đánh giá. Thử logo cùng link tên, thiếu logo, kết quả trống, reset bộ lọc và trở về bằng lịch sử. |
| DA-14 P2 | 404.php, index.php, comments.php, inc/site-extras.php, floating-contact.php, announcement.php, template-tags.php | 404, tìm kiếm rỗng, breadcrumbs, separator, phân trang số/tải thêm/vô hạn, loading, mạng xã hội, liên hệ nổi, về đầu trang, tiến trình đọc, scrollbar. Thử thông báo chồng thanh admin/cookie và đường thoát khi lỗi. |
| DA-15 P1 | inc/ai-profile.php, inc/pattern-studio.php, [tài liệu AI](AI-DESIGNER.md) | Xác định repo và phiên bản AI Designer thực dùng. Lập bảng block, khóa hợp lệ, điều kiện, giá trị mặc định và fallback. Thử đọc lại, sửa từng block bằng UI, từ chối giá trị sai và giữ nguyên ràng buộc editable trong AGENTS.md. |

## Thiết kế tùy chọn cho DA-01–04

- Với trường có hỗ trợ từng cấp, đề xuất thứ tự block → section gần nhất → trang → toàn site → mặc định theme. Inherit đi lên một cấp, Custom lấy giá trị trực tiếp, None tắt rõ ràng. Không biến giá trị trống cũ thành None, không làm mất số 0. Định nghĩa riêng fallback theo thiết bị và thử trường hợp mobile kế thừa desktop có override. Ghi trước bảng kết quả cho cả trang mẫu và archive không có trang cha.
- Preset gồm Minimal, Smooth, Premium, Spring, Playful, Cinematic và Off. Mỗi mẫu mô tả nhịp, biên độ và ngữ cảnh. Cho phép đổi một trường mà giữ các phần còn lại. Tách reset về preset và reset về kế thừa. Tránh mở hàng loạt control không áp dụng. Xem trước bằng bàn phím, chạm hoặc nút phát lại.
- Mốc tham khảo để tìm khoảng trống: chi tiết nhỏ 3–5 hướng, control 5–10, block nội dung 5–15, header/blog/shop 8–15, thư viện chuyển động 10–20. Không đặt chỉ tiêu bắt buộc. Nếu hai mẫu cho cùng kết quả trên dữ liệu thật, gộp hoặc giải thích khác biệt.

### Tham chiếu chuyển động và phạm vi thử

Nguồn ý tưởng [CodeXr UI](https://codexrui.com/) và ba clip owner cung cấp. Mốc gần đúng từ khung hình, không phải số đo hiệu năng. Tự thiết kế bằng công cụ hiện có, không phụ thuộc mã trả phí hoặc đưa video riêng lên repo.

| Mẫu | Quan sát | Phương án so sánh |
|---|---|---|
| Glassy Navbar, 0–2,5s và 3,4–4,5s | Vạch dưới mục trỏ, tìm kiếm mở rộng | Menu classic, kính, nổi, pill, chia đôi, dọc, compact. Chỉ báo gạch từ tâm, trượt, nền pill, chấm, lamp, off. Thử active → hover → rời, focus, đổi font, resize và tìm kiếm khi thiếu chỗ. |
| Dashboard V15, 0–1,5s và 2,5–5,5s | Thẻ xuất hiện theo nhịp và thay nội dung | So sánh hiện ngay, fade, stagger, slide ngắn. Khi lọc nhanh chỉ hiển thị dữ liệu mới nhất, không chạy lại cả trang. |
| Glass Sidebar, 0–4s, 4–8s, 9–12,6s | Tooltip, bung thanh, đổi panel, menu con và chế độ tối | Sidebar cố định, rail icon, drawer. Tooltip khi focus, nhãn luôn đọc được, nút quay lại giữ vị trí, Escape đóng đúng lớp, chạm một lần truy cập được. |
| Website, Glassy Navigation Tabs và Apple Style Navbar | Mô tả tab đàn hồi, Dock, ánh sáng theo viền và thu header khi cuộn | P3 thử riêng trên trang mẫu, so với chỉ báo tĩnh, không làm mục bên cạnh dịch khỏi con trỏ. |

### Thư viện tương tác đề xuất

| Lớp | Lựa chọn hoặc thông số cần so sánh | Tình huống loại trừ |
|---|---|---|
| Button | Solid, outline, ghost, soft, glass, gradient, 3D. Hover lift, magnetic, shine, đổi chữ/icon, fill theo hướng. Click press, ripple, pulse, off. | Tránh hai hiệu ứng cùng ghi transform. Click không trì hoãn điều hướng hoặc gửi form hai lần. |
| Card và ảnh | Spotlight, viền bám chuột, tilt, zoom, grayscale, reveal. Chỉnh bán kính, màu, độ sáng, góc, độ nâng. | Không bắt pointer trên lớp phủ, không che CTA. Thử cả viền bo góc và overflow. |
| Chữ, cursor, nền | Underline, roll, reveal, con trỏ mặc định/chấm/vòng, gradient, parallax nhẹ. Trail, scramble, liquid và chuyển trang để P3. | Giữ văn bản có thể chọn và tên truy cập duy nhất. Không ẩn cursor hệ thống khi hiệu ứng lỗi. |
| Timing | Thử chữ 150–200ms, nút 200–280ms, card 280–400ms, indicator 250–350ms, tooltip 180–250ms, dropdown 250–350ms, sidebar 400–550ms, tab 300–450ms, entrance 500–750ms, stagger 50–90ms. | Đây là dải thử. Giới hạn tổng nhịp danh sách dài, không chặn thao tác trong lúc chuyển. |

## Trình tự bàn giao và nghiệm thu

1. **Đợt A, chỉ audit khi được giao.** Hoàn tất DA-00, đối chiếu toàn bộ 86 dòng và 15 nhóm, xếp hạng theo lỗi, độ phủ, giá trị và chi phí. Mỗi đề xuất phải dẫn về ca tái hiện hoặc nhu cầu thiết kế. Tách việc chưa quyết định. Chưa sửa sản phẩm.
2. **Đợt B, sau yêu cầu triển khai.** DA-01 và DA-06 trước, dùng Posts, Button và Divider làm mẫu cho ba mức phức tạp. DA-15 kiểm tra khả năng chỉnh sửa ngay từ mẫu đầu. Xác minh preset, kế thừa, reset và tương thích cũ trước khi mở rộng.
3. **Đợt C.** DA-02 và DA-04, sau đó DA-03 và DA-05. Mỗi lần chỉ nhận một nhóm thay đổi có thể kiểm thử và hoàn tác độc lập. Xử lý lỗi P0 trước hiệu ứng. Đợt D xử lý DA-07–14 theo bằng chứng, cuối cùng mới thử P3.
4. **Kiểm tra từng đợt.** Theo DEV-RULES, đối chiếu editor, preview và frontend sau lưu/mở lại, desktop/tablet/mobile, LTR/RTL, sáng/tối, chuột/bàn phím/chạm, reduced motion bật và tắt. Máy thử có thể ép giảm chuyển động, ghi trạng thái thực và để chờ nếu thiếu thiết bị. Khi giảm chuyển động giữ trạng thái cuối, focus rõ và nội dung đọc được.
5. **Hiệu năng và hồi quy.** So cùng trang trước/sau với 1 và 30 thẻ, trang không bật, bật một hiệu ứng và bật kết hợp. Ghi byte CSS/JS, request, số listener, trace khung hình, dịch bố cục và độ trễ nhập qua ba lần cùng điều kiện. Không thêm tài nguyên riêng khi tắt, không nhân listener sau AJAX. Ưu tiên CSS, gom cập nhật theo khung hình, hủy khi rời hoặc tháo node. Nếu giảm hiệu năng, ghi chênh lệch và phương án giảm tải trước khi mở rộng.
6. **Thử sự đa dạng.** Dùng cùng bộ dữ liệu tạo tám mẫu không CSS/JS viết tay: tập đoàn Nhật, thời trang Pháp, công nghệ Mỹ, mỹ phẩm Hàn, bất động sản Dubai, nhà hàng Việt, tin tức Anh, dịch vụ Đức. Ghi preset, cây block và ảnh ở ba cỡ. So cấu trúc header, nhịp nội dung, phân cấp chữ, card và thao tác. Nếu chỉ khác màu hoặc ảnh, ghi điểm nghẽn và quay lại nhóm liên quan.
7. **Bàn giao.** Ghi phạm vi, trường hợp chưa thử, bằng chứng, số liệu, commit và hướng khôi phục về cấu hình trước. Chỉ đánh dấu hoàn tất khi có kết quả tái lập. Tách công việc cần môi trường plugin ngoài repo. Không coi tài liệu này là lệnh phát hành.
