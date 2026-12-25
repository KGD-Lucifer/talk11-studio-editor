# Giai đoạn 3 - Hiệu chỉnh theo ngữ cảnh

## Cách hoạt động

- Tắt mặc định để không làm thay đổi luồng nhận diện Giai đoạn 2.
- Khi bật **Sửa từ confidence thấp bằng Ollama**, chỉ các từ dưới ngưỡng đã chọn mới được gửi cùng câu nhận diện và chủ đề video đến Ollama local.
- LLM chỉ được đề xuất thay một từ; ứng dụng chỉ chấp nhận từ có trong từ điển hiện có. Từ gốc, từ sau hiệu chỉnh, confidence và timestamp đều được giữ lại.
- Âm thanh không được gửi cho Ollama. Chỉ văn bản nhận diện và chủ đề video được gửi đến dịch vụ local.

## Chuẩn bị Ollama

1. Cài/chạy Ollama riêng và tải model phù hợp trên máy.
2. Chạy `ollama list` để lấy đúng tên model đã cài.
3. Đặt biến môi trường `TALK11_OLLAMA_MODEL` bằng tên đó trong terminal dùng để khởi động TALK11. Có thể đặt `TALK11_OLLAMA_URL` nếu Ollama local chạy ở địa chỉ khác; mặc định là `http://127.0.0.1:11434`.
4. Khởi động lại TALK11, bật tùy chọn hiệu chỉnh theo ngữ cảnh và chọn ngưỡng confidence. Nếu Ollama chưa chạy hoặc model chưa được cấu hình, giao diện sẽ báo lỗi rõ ràng.

Không cần API key và không gửi transcript ra dịch vụ cloud. Không cấu hình địa chỉ Ollama từ xa.

## Chạy kiểm thử

```powershell
python -m unittest tests.test_talk11_ai_engine
node --check server.js
```

Các unit test giả lập phản hồi Ollama để kiểm tra validation, từ confidence cao, từ ngoài từ điển và bảo toàn timestamp. Kiểm thử LLM thật cần Ollama cùng model local đang chạy.
