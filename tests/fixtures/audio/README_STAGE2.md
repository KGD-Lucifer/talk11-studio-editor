# Giai đoạn 2 - Nhận giọng nói

## Mẫu

- `jfk.wav`: tiếng Anh Mỹ; có thể dùng để kiểm timestamp từng từ.
- `CantinaBand60.wav`: âm nhạc; dùng để kiểm tiếng không có lời không crash.
- `IELTS...mp4`, `Giao bài & Deadline.mp4`, `VD QC Final 3.mp4`: video Việt thật trong thư mục `google_drive_real_videos`.

## Chạy test

```powershell
python -m unittest tests.test_talk11_ai_engine
```

## Chạy nhận diện trực tiếp

```powershell
python talk11_ai_engine.py --action transcribe -i tests\fixtures\audio\jfk.wav --model tiny --language en --accent en-US --audio-cleaning light

python talk11_ai_engine.py --action transcribe -i tests\fixtures\google_drive_real_videos\IELTS_Luyện_Thi_Nỗi_Lo_Lắng.mp4 --model base --language vi --accent auto --audio-cleaning light
```

## Dữ liệu đầu ra

Mỗi segment có:

- `start`, `end`, `duration`, `text`, `confidence`
- danh sách `words`, mỗi từ có `word`, `start`, `end`, `probability`
- `detected_language`
- `asr_engine`: `Whisper` hoặc `PhoWhisper`

Tự động nhận diện: `language=auto`. Nếu phát hiện tiếng Việt, engine chuyển sang PhoWhisper CT2.
