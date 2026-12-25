# Hợp đồng dữ liệu: phân tích → dựng video

Phiên bản `1.0` (đã duyệt 2026-12-25). File mẫu: [contract.sample.json](contract.sample.json).

Phần phân tích nghe video gốc và ghi ra một file JSON. Phần dựng đọc file đó để làm phụ đề và cắt ghép. Hai phần chỉ trao đổi qua định dạng này.

## Quy ước chung

- File là JSON, mã hóa UTF-8, chữ tiếng Việt ở dạng Unicode NFC.
- Mọi trường trong tài liệu này đều bắt buộc có mặt. Trường không có giá trị thì ghi `null` hoặc `[]` theo đúng bảng, không bỏ trường.
- **Thời gian** là số giây (số thực, tối đa 3 chữ số thập phân), tính từ `0` ở đầu **video gốc**, trước mọi thao tác cắt, dời hay đổi tốc độ.
- Với mọi khoảng thời gian: `0 <= start < end <= source.duration`. Khoảng gồm `start`, không gồm `end`.
- `confidence` là số từ `0` đến `1`.
- `id` là chuỗi, không trùng trong cùng một file. Không suy ra thứ tự hay thời gian từ `id`.

## Cấu trúc gốc

| Trường | Kiểu | Ý nghĩa |
| --- | --- | --- |
| `schema_version` | chuỗi | `"1.0"` |
| `source` | object | Video gốc đã được phân tích |
| `source.file` | chuỗi | Tên file, không kèm đường dẫn |
| `source.duration` | số | Độ dài video gốc, tính bằng giây |
| `words` | mảng | Các từ nghe được, sắp theo `start` tăng dần; `[]` nếu không có lời |
| `edit_suggestions` | mảng | Các đề xuất dựng, sắp theo `start` tăng dần; `[]` nếu không có |

`schema_version` và `source` được thêm ngoài các trường yêu cầu ban đầu, để phần dựng nhận ra file sai phiên bản hoặc của video khác.

## `words`

| Trường | Kiểu | Ý nghĩa |
| --- | --- | --- |
| `id` | chuỗi | Ví dụ `"w0001"` |
| `heard_text` | chuỗi, không rỗng | Đúng từ máy nghe được, chưa sửa |
| `intended_text` | chuỗi | Từ người nói định nói, dùng cho phụ đề. Bằng `heard_text` nếu không cần sửa. Chuỗi rỗng `""` nghĩa là không hiện từ này (ví dụ "ờ") |
| `candidates` | mảng | Các phương án khác `heard_text`, tốt nhất đứng trước; `[]` nếu không có |
| `candidates[].text` | chuỗi | Phương án thay thế |
| `candidates[].confidence` | số hoặc `null` | Độ tin cậy của phương án; `null` nếu công cụ không cho điểm |
| `confidence` | số | Độ tin cậy của `heard_text`, không phải của `intended_text` |
| `start`, `end` | số | Thời điểm bắt đầu và kết thúc của từ |
| `speaker` | chuỗi hoặc `null` | Nhãn người nói, ví dụ `"S1"`; `null` nếu chưa xác định |
| `needs_review` | boolean | `true` nếu cần người kiểm tra trước khi xuất bản |

Phần phân tích đặt `needs_review: true` khi `confidence` dưới `0.65` (ngưỡng mặc định hiện có trong `talk11_ai_engine.py`), hoặc khi máy tự đổi `intended_text` khác `heard_text`. Phần dựng dùng nguyên cờ này, không tự tính lại.

## `edit_suggestions`

| Trường | Kiểu | Ý nghĩa |
| --- | --- | --- |
| `id` | chuỗi | Ví dụ `"e0001"` |
| `type` | chuỗi | `"cut"`, `"keep"` hoặc `"highlight"` |
| `start`, `end` | số | Khoảng thời gian áp dụng |
| `reason` | chuỗi, không rỗng | Lý do bằng tiếng Việt cho người đọc; phần dựng không phân tích chuỗi này |
| `confidence` | số | Độ tin cậy của đề xuất |

- `cut`: nên bỏ đoạn này.
- `keep`: phải giữ đoạn này, kể cả khi trông như khoảng lặng.
- `highlight`: giữ và nên làm nổi bật.
- Đoạn không có đề xuất nào thì được giữ bình thường.
- Nếu `cut` chồng lên `keep` hoặc `highlight`, phần chồng được giữ lại.
- `cut` không được cắt ngang một từ: mỗi từ nằm trọn trong hoặc trọn ngoài đoạn cắt.

Đây là đề xuất, không phải lệnh. Phần dựng quyết định áp dụng tự động hay hỏi người dùng.

## Trách nhiệm mỗi bên

**Phần phân tích**

- Ghi thời gian theo video gốc, kể cả khi đã lọc ồn hoặc tách âm thanh ra file riêng. Nếu luồng âm thanh bắt đầu lệch so với video thì phải bù phần lệch.
- Kiểm tra file hợp lệ trước khi giao. Khi lỗi thì báo lỗi, không ghi file thiếu dữ liệu.

**Phần dựng**

- Coi file là chỉ đọc. Chỉnh sửa của người dùng lưu trong dự án dựng.
- Tự đổi thời gian gốc sang thời gian timeline sau khi cắt, và sang micro giây cho CapCut.
- Từ chối file có `schema_version` khác số chính (`1.x`) hoặc sai định dạng. Bỏ qua trường lạ.

## Thay đổi hợp đồng

Cả hai bên phải đồng ý trước. Thêm trường: tăng số phụ (`1.1`). Đổi tên, xóa trường hoặc đổi ý nghĩa: tăng số chính (`2.0`). Cập nhật file mẫu cùng lúc.

## Đối chiếu với mã hiện tại

Chưa có mã nào đọc hoặc ghi định dạng này.

| Hợp đồng | Hiện có |
| --- | --- |
| `heard_text` | `segments[].words[].original_word` trong `talk11_ai_engine.py` |
| `intended_text` | `segments[].words[].corrected_word` |
| `words[].confidence` | `segments[].words[].probability` |
| `words[].start`, `end` | `segments[].words[].start`, `end` |
| `candidates`, `speaker`, `needs_review` | Chưa có |
| `edit_suggestions` loại `cut` | Khoảng lặng `{start, end, dur}` do `js/audio.js` tìm trong trình duyệt; chưa có `reason`, `confidence` |
| `edit_suggestions` loại `keep`, `highlight` | Chưa có |

Khi nối hai phần cần lưu ý:

- API hiện trả về theo câu (`segments`), còn hợp đồng chỉ có từng từ. Phần dựng phải tự gom từ thành câu phụ đề.
- `segments[].text` hiện có thể đã được sửa chính tả bằng từ điển mà `words` không ghi lại thay đổi đó. Phần phân tích phải đưa mọi thay đổi vào `intended_text`.
