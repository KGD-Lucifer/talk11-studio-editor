# TALK11 Studio: phân chia phần phân tích và phần dựng

Nội dung `CLAUDE.md` và `AGENTS.md` phải giống nhau. Sửa file này thì sửa cả file kia.

Dự án có hai phần, trao đổi qua định dạng JSON trong `docs/CONTRACT.md`.

- **Phân tích**: nghe video gốc, nhận diện và sửa lời nói, đề xuất cắt/giữ/nhấn mạnh.
- **Dựng**: giao diện, timeline, phụ đề, tách nền, ghép và xuất video.

## Quy tắc

1. Xác định nhiệm vụ thuộc phần nào trước khi sửa. Nếu không rõ, hỏi người dùng.
2. Chỉ sửa thư mục và file của phần mình. Được đọc phần bên kia, **không được sửa, xóa, đổi tên hay định dạng lại**.
3. Cần bên kia thay đổi thì mô tả yêu cầu cho người dùng, không tự sửa.
4. File dùng chung chỉ sửa khi người dùng đồng ý cho lần sửa đó.
5. File chưa có trong bảng: hỏi người dùng trước khi sửa.

## Phần phân tích

| Đường dẫn | Nội dung |
| --- | --- |
| `analysis/` | Nơi đặt mã phân tích mới |
| `talk11_ai_engine.py` | Nhận diện, sửa lời nói |
| `requirements_ai.txt` | Thư viện Python cho phân tích |
| `03_ASSETS/Vietnamese_Language_Data/` | Từ điển tiếng Việt |
| `tools/maintenance/build_vietnamese_lexicon.py` | Tạo từ điển |
| `tests/test_talk11_ai_engine.py`, `tests/fixtures/audio/` | Kiểm thử và âm thanh mẫu |

`talk11_ai_engine.py` còn chứa lồng tiếng, trộn nhạc và đổi khung 9:16, vốn là việc dựng. Trước khi được tách ra, cả file thuộc phần phân tích.

## Phần dựng

| Đường dẫn | Nội dung |
| --- | --- |
| `js/`, `css/` | Toàn bộ giao diện, timeline, canvas |
| `Tao_Khung_Thoi_Su_Talk11.html` và hai trang HTML chuyển hướng ở gốc | Trang Studio |
| `talk11_capcut_engine.py` | Xuất CapCut, render FFmpeg |
| `tach_nen_chatgpt_ai.py`, `tach_nen_rvm_capcut.py` | Tách nền |
| `03_ASSETS/`, trừ `Vietnamese_Language_Data/` | Hình, nhạc, mô hình tách nền |
| `02_OUTPUT_VIDEO/`, `06_EXPORT_FINAL/` | Video đầu ra |
| `remotion-prompt-to-video/`, `VIDEO_KHUNG_THOI_SU_CAPCUT/`, `TALK11_Student_News_16x9_CapCut_PNG/` | Khung và tài nguyên dựng |
| `tools/maintenance/` và `tests/`, trừ các mục của phần phân tích | Công cụ và kiểm thử |

`js/audio.js` còn tự tìm khoảng lặng trong trình duyệt, vốn là việc phân tích. Trước khi được tách ra, cả file thuộc phần dựng.

## Dùng chung

- `docs/`, `CLAUDE.md`, `AGENTS.md`
- `server.js`: chứa API của cả hai phần
- `package.json`, `package-lock.json`, `.gitignore`, `Chay_Studio_Thoi_Su.bat`
- `CONSTITUTION.md`, `CONVERSATION_BRAIN.md`, `README.txt`, các file `HUONG_DAN_*.md`, `.agents/`
- `04_SCRIPT/`, `05_PROMPTS/`

## Không bên nào sửa

- `01_INPUT_VIDEO/`: video gốc, chỉ đọc
- `github_repositories/`, `TALK11-External-Tools/`, `tools/HMcapcutauto/`, `node_modules/`: mã bên ngoài
