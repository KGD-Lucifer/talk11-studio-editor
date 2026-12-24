# TALK11 COMMUNITY ANTIGRAVITY — HIẾN CHƯƠNG DỰ ÁN TỐI THƯỢNG
*(SPEC-KIT CONSTITUTION & 9-PILLAR ARCHITECTURAL SPECIFICATION — V3.1 EXTENDED)*

> **Hiến chương này là văn kiện pháp lý kỹ thuật tối cao (Inviolable Supreme Law) của toàn bộ dự án TALK11 Community Antigravity.**
> Áp dụng bắt buộc cho toàn bộ chương trình, tất cả các module mã nguồn (Frontend Canvas, NLE Timeline, UI, Audio, Video, Python Engine, CapCut Exporter, Server API) và **toàn bộ mọi phiên phát triển, nâng cấp, vá lỗi từ nay về sau**.
> Bất kỳ mã nguồn nào vi phạm 9 trụ cột dưới đây đều bị coi là lỗi nghiêm trọng (blocking regression) và phải được sửa chữa ngay lập tức.

---

## I. 9 TRỤ CỘT ĐỊNH HƯỚNG KIẾN TRÚC & TIÊU CHÍ NGHIỆM THU (THE 9 SPEC-KIT PILLARS)

### Trụ cột 1: Tầm Nhìn 3 Bước Thay Thế CapCut & Studio Chuyên Sâu Tự Chủ
- **Mục tiêu tối thượng:** Giúp BTV nhí và phụ huynh tạo video bản tin thời sự chất lượng cao chỉ qua 3 bước đơn giản:
  $$\text{Tải video lên} \longrightarrow \text{Chọn background} \longrightarrow \text{Tinh chỉnh nhẹ & Xuất bản tải về}$$
- **Tầm nhìn vượt trội CapCut, Adobe & DaVinci:** Toàn bộ chu trình từ 3 bước nhanh cho phụ huynh đến **Chỉnh sửa chuyên sâu (Pro NLE Multi-track Editor)** đều nằm trọn gói 100% bên trong TALK11 Studio, không cần di chuyển project đi đâu nữa cả.
- **Chuỗi tự động hóa ngầm:**
  1. **Tách nền AI chuyên sâu:** Ôm sát người nhưng bảo vệ 100% ruột nhân vật, màu áo và da mặt, không cắt lẹm hay đục thủng chủ thể.
  2. **Tự động làm trắng & làm nét 4K:** Nhận diện và nâng cấp nếu video bị mờ, thiếu sáng hoặc vỡ ảnh (Xingtu Filter + Unsharp/Curves).
  3. **Auto trang điểm nhẹ:** Nâng tone da tự nhiên, tươi tắn chuẩn BTV truyền hình.
  4. **Tự động cắt khoảng lặng & Khóa trục đồng bộ (Master Timeline Ripple Lock):** Cắt sạch tiếng thở, ngắc ngứ, im lặng; đồng thời **tự động co dồn mốc thời gian của Phụ đề, Slide TV và Nhạc nền** khớp 100% với video đã nén, không bao giờ bị lệch pha.
  5. **Auto lọc tạp âm & khử ồn:** Lọc sạch tiếng quạt, ồn phòng, cách ly giọng nói trong trẻo (HaizFlow Audio Engine).
  6. **Auto Subtitles & Chuốt câu chữ:** Nhận diện giọng nói, sinh phụ đề khớp từng mili-giây, chuốt lại từ vựng chuẩn ngữ nghĩa, gãy gọn nếu bé nói chưa tròn câu.
  7. **Tự động sinh Slide TV nối tiếp không ngắt quãng (Seamless Slide Chaining):** AI đọc nội dung bài nói để gợi ý ảnh TV. Ảnh trước tự động kéo dài liên tục đến khi ảnh tiếp theo xuất hiện (`slide[i].endTime = slide[i+1].startTime`), **tuyệt đối không để khoảng trống TV bị đen xì lúc bé đang nói**. Nếu chưa có ảnh, kích hoạt Visual Fallback (Logo Talk11 3D / Vòng lặp tin tức).
  8. **Phân nhánh linh hoạt:** Xuất bản ngay 1-click hoặc mở chế độ NLE Timeline chuyên sâu ngay trong tool.

### Trụ cột 2: Chế Độ Tĩnh 2D Tuyệt Đối (Absolute 2D Static Mode)
- **Quy tắc:** Khi gạt công tắc Tắt 3D (`chkEnable3DMotion` / `chkWizEnable3DMotion` = false) hoặc chọn góc quay "Tĩnh 100%":
  - Cả Background và TV lập tức đứng yên tĩnh hoàn toàn 100% (Static 2D) tại vị trí chính diện mặc định.
  - Triệt tiêu hoàn toàn mọi chuyển động trôi dạt (camDrift), phóng to thu nhỏ (camZoom), rung lắc theo chuột hay góc nhìn camera 3D.
  - Màn hình TV khóa cứng `scale = 1.0; offsetX = 0; offsetY = 0;`.

### Trụ cột 3: Đồng Bộ Thời Gian Thực Tức Thì (<16ms Reactivity)
- **Quy tắc:** Mọi thay đổi dữ liệu từ thanh công cụ (Tên BTV nhí, Chức danh, Chủ đề bản tin, Tiêu đề video ở chân TV, Đồng hồ VTV):
  - Đồng bộ 2 chiều tức thì trên toàn bộ các bảng: Quick Wizard, Sidebar Công cụ và Inspector Thuộc tính.
  - Phản hồi lên màn hình Preview Canvas theo thời gian thực với độ trễ $< 16\text{ms}$ (chuẩn 60FPS) ngay trên từng phím gõ, không cần bấm Enter hay click ra ngoài.
  - Hỗ trợ hoàn hảo 100% bộ gõ tiếng Việt có dấu (Unicode dựng sẵn, Telex, VNI), không lỗi font chữ hiển thị.

### Trụ cột 4: Giao Diện Tinh Gọn Tuyệt Đối Chuẩn Pro (Zero Clutter UI)
- **Quy tắc:** Xóa bỏ 100% tất cả các dòng chữ chú ý, mẹo `💡`, giới thiệu dài dòng, tooltip rườm rà ở mọi bảng giao diện (Sidebar, Quick Wizard, Inspector, Bảng cọ vẽ, Bảng timeline).
- **Cấu trúc giữ lại:** Chỉ giữ lại duy nhất 4 thành phần thiết yếu chuẩn CapCut PC / Adobe Premiere:
  1. Nhãn trường ngắn gọn (Clean Labels).
  2. Ô nhập liệu (Inputs / Textareas / Selects).
  3. Thanh trượt điều chỉnh (Range Sliders).
  4. Nút bấm chức năng (Action Buttons).

### Trụ cột 5: Kiến Trúc Tách Nền 2 Tầng Linh Hoạt (Dual-Tier Matting Architecture)
- **Tầng 1 (Thời gian thực trên Web - 60FPS):** Xử lý nhanh trên Canvas bằng thuật toán YUV Despill và Erosion ôm sát da để người dùng kéo thả, xem trước, cắt ghép mượt mà không khựng trễ.
- **Tầng 2 (Xuất sản phẩm đỉnh cao - Python Engine):** Bấm nút tách nền toàn bộ video để kích hoạt backend Python kết hợp **BiRefNet Portrait + Gamma 1.4 + YUV Despill** nguyên bản của CapCut; bóc tách sắc nét từng sợi tóc tơ vi mô, xuất video WebM Alpha trong suốt hoặc MP4 Chroma chuẩn xác.
- **Hợp nhất sức mạnh:** Tích hợp trọn vẹn cả 3 công nghệ: **HMautocapcut** (Draft CapCut), **Haizflow** (Audio Ducking & Vocal Isolator), **Concat** (Đa rãnh NLE).

### Trụ cột 6: Phân Luồng Xuất Bản 2 Nhánh & Tính Hợp Pháp Tương Thích CapCut PC
- **Nhánh 1 (Mặc định cho Phụ huynh):** `⚡ Xuất Video MP4 (Tải về máy ngay)` — 1-click có ngay video Full HD/4K để nộp bài hoặc đăng mạng xã hội.
- **Nhánh 2 (Tùy chọn mở rộng cho Editor):** `🎬 Mở Trong CapCut PC (5 Rãnh)` — Tự động tạo draft 5 rãnh độc lập (Rãnh 1: Nền 3D, Rãnh 2: TV Media/Slide, Rãnh 3: Video BTV tách nền, Rãnh 4: Banner chân TV/Tiêu đề, Rãnh 5: Phụ đề SRT + BGM Auto-Ducking).
- **Tính hợp pháp & Bản quyền CapCut:**
  - **Không vi phạm bản quyền và không cần xin phép API:** Việc tạo tệp `draft_content.json` trong thư mục máy cục bộ của người dùng là cơ chế tương thích định dạng tệp (Interoperability) hoàn toàn hợp pháp theo luật bản quyền quốc tế (tương tự như xuất file `.psd` của Photoshop hay `.xml` của Premiere).
  - **Không bắt buộc phiên bản 9.5.0:** Tương thích với mọi phiên bản CapCut PC phổ biến trên máy tính người dùng.

### Trụ cột 7: Bố Cục Thông Minh 16:9 & 9:16 Dọc Theo Tệp Thiết Kế Người Dùng
- **Video dọc (9:16 - TikTok / Reels / Shorts):** Chuẩn bị tiếp nhận bộ tệp background dọc (gồm các layer thành phần và background hoàn thiện từ người dùng), tinh chỉnh tối ưu hiển thị:
  - Khung TV Slide ảnh minh họa ở trên.
  - Khung hình học viên dẫn bản tin ở dưới, mang phong cách trường quay chuyên nghiệp (không vi phạm bản quyền đài truyền hình).
  - Banner tiêu đề, Logo Talk11 và Tên cuộc thi nổi bật ở giữa.
  - Phụ đề chữ to rõ nét chuẩn mobile ở đáy màn hình.
- **Video ngang (16:9 - YouTube / Truyền hình):** Tự động cắt cúp thông minh vào chủ thể nửa người trên (Upper Torso Focus) hoặc giữ nguyên tỷ lệ và cho phép tự do kéo thả, định vị trên sân khấu.

### Trụ cột 8: Tối Ưu Hiệu Năng, Chống Đơ Lag & Khôi Phục Sự Cố (Auto-Save & Recovery)
- **Debounce 150ms & Dynamic Canvas:** Debounce thao tác chuột/phím tắt, tối ưu độ phân giải Canvas khi xử lý video dung lượng cao, không để trình duyệt bị đơ lag.
- **Tự động lưu & Khôi phục sự cố (Crash Recovery):** Tự động lưu trạng thái bài làm (Tên bé, chức danh, tiêu đề, chủ đề, ảnh TV đã nạp, tọa độ nhân vật) vào `localStorage`. Khi phụ huynh lỡ tay F5 hoặc tắt tab, có thể khôi phục lại 100% chỉ với 1 click.

### Trụ cột 9: Tiêu Chuẩn Nghiệm Thu Không Lỗi Chéo (Zero-Regression Acceptance Protocol)
- Mọi bản cập nhật, sửa lỗi hay tính năng mới **BẮT BUỘC** phải vượt qua bộ kiểm thử tự động (CDP / Unit / E2E) trước khi bàn giao:
  1. **Hiệu ứng 3D:** Gạt công tắc Tắt 3D $\rightarrow$ Cả Background và TV đứng yên tuyệt đối 100%, không rung giật.
  2. **Giao diện:** Toàn bộ chữ `💡`, chú ý, hướng dẫn thừa biến mất 100%.
  3. **Đồng bộ Tiêu đề & BTV:** Gõ chữ trên ô thanh công cụ $\rightarrow$ Text trên chân TV và bảng tên BTV đổi ngay tức thì, chuẩn font tiếng Việt.
  4. **Không phát sinh lỗi chéo:** Tính năng phát video, chỉnh âm thanh, tách nền và xuất file phải hoạt động trơn tru 100%, console errors = 0.

---

## II. QUY TRÌNH THỰC THI BẮT BUỘC (DEVELOPMENT WORKFLOW)

1. **Đặc tả trước khi viết mã (Spec First):** Mọi tính năng mới đều phải được ánh xạ vào 1 trong 9 trụ cột của Hiến chương.
2. **Đồng bộ mã nguồn 8 tệp HTML (`sync_all_htmls.js`):** File gốc `Tao_Khung_Thoi_Su_Talk11.html` là nguồn chuẩn duy nhất. Sau mỗi lần sửa đổi, bắt buộc chạy `node sync_all_htmls.js` để cập nhật đồng nhất 8 tệp HTML và tài nguyên CSS/JS.
3. **Bộ nhớ liên tục (`CONVERSATION_BRAIN.md`):** Ghi lại toàn bộ nhật ký phiên làm việc chi tiết vào [CONVERSATION_BRAIN.md](file:///c:/Users/Admin/Downloads/TALK11_Community_Antigravity/CONVERSATION_BRAIN.md).
4. **Kiểm thử tự động thực tế (Zero-Mock Verification):** Chạy kiểm thử tự động (như `verify_acceptance_criteria.mjs`) bằng Edge/Chrome thật, không báo cáo đạt nếu chưa có kết quả kiểm chứng.

---

**Phiên bản Hiến chương:** 3.1.0-SpecKit Extended  
**Ngày ban hành:** 04/11/2026  
**Cơ quan giám sát:** Antigravity Dual-AI Engineering Architecture
