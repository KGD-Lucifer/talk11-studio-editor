# QUY TẮC DUY TRÌ BỘ NÃO CUỘC TRÒ CHUYỆN (CONVERSATION BRAIN PROTOCOL)

> **Mục tiêu:** Đảm bảo không bao giờ bị mất bối cảnh (context loss) giữa các phiên làm việc và duy trì lịch sử chỉnh sửa chi tiết, minh bạch cho dự án Talk11 Community Antigravity.

---

## 1. NGUYÊN TẮC BẮT BUỘC

1. **Bộ nhớ nguồn chân lý (Single Source of Truth):**
   - Tệp [CONVERSATION_BRAIN.md](file:///c:/Users/Admin/Downloads/TALK11_Community_Antigravity/CONVERSATION_BRAIN.md) tại thư mục gốc là nơi lưu giữ toàn bộ:
     - Bối cảnh dự án, kiến trúc hệ thống hiện tại.
     - Nhật ký các phiên sửa đổi (Session Changelog).
     - Các quyết định kỹ thuật và trạng thái bàn giao.

2. **Cập nhật sau mỗi phiên sửa đổi:**
   - Mỗi khi Antigravity hoàn thành một phiên sửa đổi (thêm tính năng mới, tái cấu trúc mã nguồn, fix bug, hoặc thay đổi giao diện), **PHẢI** tự động mở và thêm một mục mới vào **Mục IV (NHẬT KÝ CÁC PHIÊN SỬA ĐỔI)** trong tệp [CONVERSATION_BRAIN.md](file:///c:/Users/Admin/Downloads/TALK11_Community_Antigravity/CONVERSATION_BRAIN.md).

3. **Cấu trúc mục ghi nhận một phiên sửa đổi mới:**
   ```markdown
   ### 📌 Phiên XX: [Tên ngắn gọn của phiên sửa đổi]
   - **Thời gian:** [Ngày / Giờ thực hiện]
   - **Yêu cầu người dùng:** [Tóm tắt yêu cầu cốt lõi của người dùng]
   - **Nội dung đã sửa đổi:**
     - Chi tiết các file đã sửa/tạo mới và chức năng cụ thể.
   - **Kết quả kiểm thử:** [Đã test gì, kết quả ra sao]
   - **Trạng thái:** [Đã nghiệm thu / Đang chạy / Cần lưu ý gì]
   ```

4. **Đồng hành cùng Git Commit:**
   - Khi commit mã nguồn vào Git, tệp [CONVERSATION_BRAIN.md](file:///c:/Users/Admin/Downloads/TALK11_Community_Antigravity/CONVERSATION_BRAIN.md) phải luôn được commit cùng để đồng bộ lên GitHub, giúp cả Người dùng và các AI khác (như ChatGPT) luôn đọc được tiến trình mới nhất.
