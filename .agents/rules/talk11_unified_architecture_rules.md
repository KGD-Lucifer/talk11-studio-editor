# TALK11 UNIFIED BROADCAST STUDIO — QUY CHUẨN KIẾN TRÚC & PHÁT TRIỂN CỐT LÕI
*(Canonical Architecture & Engineering Ruleset — V3.0 Spec-Kit Standard)*

> **ĐỊNH HƯỚNG PHÁT TRIỂN TỐI THƯỢNG:** 
> TALK11 Studio Editor tuân thủ nghiêm ngặt **Hiến chương 9 Trụ Cột Spec-Kit ([CONSTITUTION.md](file:///c:/Users/Admin/Downloads/TALK11_Community_Antigravity/CONSTITUTION.md))**.
> Đây là tiêu chuẩn bắt buộc cho toàn bộ chương trình và tất cả các phiên làm việc từ nay về sau.

---

## I. 9 TRỤ CỘT BẤT BIẾN (SPEC-KIT CONSTITUTION)

1. **Tầm nhìn 3 bước tối thượng thay thế CapCut:**
   - Quy trình: `Tải video lên -> Chọn background -> Tinh chỉnh nhẹ & Xuất bản tải về`.
   - Chuỗi tự động ngầm: Tách nền AI sát người bảo vệ 100% ruột nhân vật; auto làm trắng/nét 4K; auto trang điểm nhẹ; tự động cắt khoảng lặng/ngắc ngứ; auto lọc ồn; tự động tạo sub & chuốt câu từ; AI tự động sinh slide TV nối tiếp không ngắt quãng (tránh TV bị đen tối khi bé đang nói); cho phép xuất ngay hoặc đi đến chỉnh sửa chuyên sâu.

2. **Chế độ Tĩnh 2D Tuyệt Đối (Static 2D Mode):**
   - Khi tắt 3D (`is3DMotionEnabled = false` hoặc góc quay `static`): Cả Background và TV lập tức đứng yên tuyệt đối 100%, không trôi dạt, không rung lắc theo chuột hay camera. Màn hình TV cố định `scale = 1.0; offsetX = 0; offsetY = 0;`.

3. **Phản hồi Thời gian thực Tức thì (<16ms Reactivity):**
   - Mọi ô nhập liệu (Tên BTV, Tiêu đề video ở chân TV, Chủ đề) đồng bộ 2 chiều tức thì trên mọi bảng (Wizard, Sidebar, Inspector).
   - Render lên màn hình Canvas < 16ms trên từng phím gõ, hỗ trợ tiếng Việt đầy đủ có dấu (Unicode/Telex/VNI).

4. **Giao diện Tinh gọn Chuẩn Pro (Zero Clutter UI):**
   - Xóa bỏ 100% chữ chú ý, mẹo `💡`, giới thiệu dài dòng. Chỉ giữ lại Label ngắn gọn, Ô nhập liệu, Thanh trượt và Nút bấm chức năng như CapCut PC / Premiere.

5. **Tách nền AI 2 Tầng Linh hoạt (Dual-Tier Matting Architecture):**
   - Tầng 1: Web 60FPS mượt mà cho preview và biên tập.
   - Tầng 2: Python Engine kết hợp BiRefNet Portrait + Gamma 1.4 + YUV Despill bóc tách từng cọng tóc con khi xuất video đỉnh cao. Kết hợp trọn vẹn: HMautocapcut + Haizflow + Concat.

6. **Project CapCut Desktop Hoàn Chỉnh 5 Rãnh Độc Lập:**
   - Track 1: Nền trường quay thời sự 3D
   - Track 2: TV Screen + Slide minh họa liên tục
   - Track 3: Video học viên tách nền chuẩn CapCut
   - Track 4: Banner chân TV / Tiêu đề / Thẻ tên BTV
   - Track 5: Phụ đề SRT tự động khớp tiếng nói + Nhạc nền (Auto-Ducking -14dB)

7. **Tự động Phát hiện Tỷ lệ & Bố cục Thông minh (9:16 & 16:9):**
   - 9:16: Tự động chọn background dọc (khung video ở dưới, ghép ảnh/slide ở trên, logo Talk11 và tên cuộc thi, chuẩn phong cách truyền hình).
   - 16:9: Cắt cúp thông minh vào nửa người trên hoặc giữ nguyên tỷ lệ cho kéo thả tự do.

8. **Tối ưu Hiệu năng & Chống Treo Trình Duyệt:**
   - Debounce 150ms cho phím tắt/kéo chuột; tự động điều chỉnh độ phân giải Canvas khi xử lý video nặng.

9. **Tiêu chí Nghiệm thu Bất biến Không Lỗi Chéo:**
   - Mọi bản cập nhật bắt buộc chạy kiểm thử tự động xác nhận: Tắt 3D đứng yên 100%; 0 icon `💡` hoặc chữ thừa; đồng bộ text tức thì; console errors = 0; video & audio không lỗi chéo.

---

## II. BỐ CỤC 3-PANE DESKTOP NLE BẮT BUỘC

1. **Khung bên trái (`.capcut-panel-media`):** Điều hướng công cụ (3 Bước Nhanh Wizard, Trường Quay Ảo, Kho Phương Tiện Media, Phụ Đề, Hiệu Ứng, Hạt Phim Điện Ảnh).
2. **Khung ở giữa (`.capcut-panel-player`):** Khung phát video trung tâm 16:9 & 9:16, 60FPS.
3. **Khung bên phải (`.capcut-panel-inspector`):** Bảng thuộc tính chi tiết.
4. **Khung dưới cùng (`.capcut-bottom-row`):** Timeline đa rãnh NLE.

---

## III. NGUYÊN TẮC BẢO TOÀN DỮ LIỆU & ĐỒNG BỘ MÃ NGUỒN

1. **Một file HTML duy nhất:** Chỉ sửa `Tao_Khung_Thoi_Su_Talk11.html`. `Tao_Intro_Va_Studio_Thoi_Su_Talk11.html` và `TALK11_News_Studio_v2.1.0_Enhanced.html` chỉ là trang chuyển hướng; script `sync_all_htmls` đã bị xóa.
2. **Bộ nhớ liên tục:** Ghi nhật ký vào [CONVERSATION_BRAIN.md](file:///c:/Users/Admin/Downloads/TALK11_Community_Antigravity/CONVERSATION_BRAIN.md).
3. **Kiểm thử thực tế (Zero Mock):** Bắt buộc chạy kiểm thử thực tế trên Edge/Chrome headless trước khi báo cáo hoàn thành.
