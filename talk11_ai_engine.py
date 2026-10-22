# -*- coding: utf-8 -*-
"""
=============================================================================
TALK11 AI ENGINE — CHUYÊN DỊCH TIẾNG ANH & LỒNG TIẾNG THỜI SỰ FACEBOOK
Tích hợp tinh hoa từ HaizFlow: Faster-Whisper ASR + Google/Gemini Translator + Edge-TTS
Tối ưu hóa đặc biệt cho Facebook Reels (9:16) và Facebook Video (16:9 / 1:1)
=============================================================================
"""

import os
import sys
import json
import time
import asyncio
import argparse
import subprocess
import urllib.request
import urllib.parse
from pathlib import Path

# Đảm bảo UTF-8 trên Windows
if sys.platform == 'win32':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
        sys.stderr.reconfigure(encoding='utf-8')
    except Exception:
        pass

ROOT_DIR = Path(__file__).resolve().parent

# Tìm đường dẫn FFmpeg nội bộ của dự án
FFMPEG_CANDIDATES = [
    ROOT_DIR / "remotion-prompt-to-video" / "node_modules" / "@remotion" / "compositor-win32-x64-msvc" / "ffmpeg.exe",
    Path(r"C:\Users\Admin\Downloads\first-website\talk11-brand-video\node_modules\@remotion\compositor-win32-x64-msvc\ffmpeg.exe"),
    Path(r"C:\Users\Admin\Downloads\first-website\remotion\packages\compositor-win32-x64-msvc\ffmpeg.exe")
]
FFMPEG_BIN = None
for candidate in FFMPEG_CANDIDATES:
    if candidate.is_file():
        FFMPEG_BIN = str(candidate)
        break

# Các giọng đọc AI tiếng Việt chuẩn nhất
VOICES = {
    "nam_minh": {
        "id": "vi-VN-NamMinhNeural",
        "name": "BTV Nam Minh (Thời Sự Nam - Trầm Ấm)",
        "gender": "male",
        "style": "Tin tức thời sự trang trọng"
    },
    "hoai_my": {
        "id": "vi-VN-HoaiMyNeural",
        "name": "BTV Hoài My (Thời Sự Nữ - Dịu Dàng Cuốn Hút)",
        "gender": "female",
        "style": "Thuyết minh phóng sự hấp dẫn"
    }
}


def extract_audio_wav(video_path: str, output_wav: str) -> bool:
    """Trích xuất âm thanh WAV 16kHz mono từ video bằng FFmpeg"""
    if not FFMPEG_BIN or not os.path.exists(FFMPEG_BIN):
        print(f"[WARN] Không tìm thấy FFmpeg binary, dùng đường dẫn mặc định ffmpeg", file=sys.stderr)
        cmd_bin = "ffmpeg"
    else:
        cmd_bin = FFMPEG_BIN

    cmd = [
        cmd_bin, "-y", "-v", "error",
        "-i", str(video_path),
        "-vn", "-acodec", "pcm_s16le",
        "-ar", "16000", "-ac", "1",
        str(output_wav)
    ]
    try:
        subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        return os.path.exists(output_wav) and os.path.getsize(output_wav) > 1024
    except Exception as e:
        print(f"[ERROR] Trích xuất âm thanh thất bại: {e}", file=sys.stderr)
        return False


def load_wav_pcm16_mono(wav_path: str):
    """Đọc file WAV 16kHz mono sang numpy float32 [-1.0 .. 1.0] chuẩn Whisper"""
    import wave
    import numpy as np
    with wave.open(wav_path, "rb") as wf:
        n_channels = wf.getnchannels()
        sampwidth = wf.getsampwidth()
        framerate = wf.getframerate()
        n_frames = wf.getnframes()
        data = wf.readframes(n_frames)
        
        # Chuyển về float32
        if sampwidth == 2:
            audio = np.frombuffer(data, dtype=np.int16).astype(np.float32) / 32768.0
        elif sampwidth == 4:
            audio = np.frombuffer(data, dtype=np.int32).astype(np.float32) / 2147483648.0
        else:
            audio = np.frombuffer(data, dtype=np.uint8).astype(np.float32) / 128.0 - 1.0
            
        # Nếu stereo thì convert sang mono
        if n_channels > 1:
            audio = audio.reshape(-1, n_channels).mean(axis=1)
            
        return audio


def transcribe_english(audio_path: str, model_size: str = "base") -> list:
    """
    Nhận diện lời nói tiếng Anh từ file âm thanh bằng faster-whisper.
    Trả về danh sách câu có mốc thời gian start, end chuẩn xác.
    """
    from faster_whisper import WhisperModel
    
    print(f"[AI] Đang nạp mô hình Faster-Whisper ({model_size}) cho Tiếng Anh...", file=sys.stderr)
    model = WhisperModel(model_size, device="cpu", compute_type="int8")
    
    # Load audio sang numpy array chuẩn 16kHz mono để tránh lỗi phiên bản PyAV
    audio_data = load_wav_pcm16_mono(audio_path)
    
    print(f"[AI] Đang nhận diện lời nói tiếng Anh (độ dài: {len(audio_data)/16000:.1f}s)...", file=sys.stderr)
    segments, info = model.transcribe(
        audio_data,
        language="en",
        beam_size=5,
        word_timestamps=True,
        vad_filter=True,
        vad_parameters=dict(min_silence_duration_ms=500)
    )
    
    result = []
    for seg in segments:
        text = seg.text.strip()
        if not text:
            continue
        
        words_data = []
        if seg.words:
            for w in seg.words:
                words_data.append({
                    "word": w.word.strip(),
                    "start": round(w.start, 2),
                    "end": round(w.end, 2),
                    "probability": round(w.probability, 2)
                })
        
        result.append({
            "id": len(result) + 1,
            "start": round(seg.start, 2),
            "end": round(seg.end, 2),
            "duration": round(seg.end - seg.start, 2),
            "text_en": text,
            "words": words_data
        })
    
    print(f"[AI] Đã nhận diện thành công {len(result)} đoạn thoại tiếng Anh!", file=sys.stderr)
    return result


def translate_en_to_vi_text(text: str) -> str:
    """Dịch câu tiếng Anh sang tiếng Việt mượt mà qua Google Translate API"""
    if not text or not text.strip():
        return ""
    try:
        url = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=vi&dt=t&q=" + urllib.parse.quote(text.strip())
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"})
        with urllib.request.urlopen(req, timeout=10) as res:
            data = json.loads(res.read().decode("utf-8"))
            translated = "".join([item[0] for item in data[0] if item and item[0]])
            return translated.strip()
    except Exception as e:
        print(f"[WARN] Dịch câu '{text}' thất bại: {e}", file=sys.stderr)
        return text  # Giữ nguyên nếu dịch lỗi


def translate_segments(segments: list) -> list:
    """Dịch toàn bộ danh sách phân đoạn phụ đề tiếng Anh sang tiếng Việt"""
    print(f"[AI] Đang dịch {len(segments)} câu tiếng Anh sang Tiếng Việt chuẩn phong cách tin tức...", file=sys.stderr)
    for seg in segments:
        text_en = seg.get("text_en", "")
        text_vi = translate_en_to_vi_text(text_en)
        seg["text_vi"] = text_vi
    return segments


async def _generate_voice_async(text: str, voice_id: str, output_path: str, rate: str = "+0%"):
    import edge_tts
    communicate = edge_tts.Communicate(text, voice_id, rate=rate)
    await communicate.save(output_path)


def generate_vietnamese_voice(text: str, voice_key: str = "nam_minh", output_path: str = "talk11_voice.mp3", rate: str = "+0%") -> bool:
    """
    Tạo file âm thanh lồng tiếng AI tiếng Việt bằng Edge-TTS.
    Giọng BTV Nam Minh hoặc Hoài My chuẩn phát thanh viên.
    """
    voice_info = VOICES.get(voice_key, VOICES["nam_minh"])
    voice_id = voice_info["id"]
    print(f"[AI] Đang tạo giọng lồng tiếng ({voice_info['name']}) cho văn bản...", file=sys.stderr)
    
    try:
        asyncio.run(_generate_voice_async(text, voice_id, output_path, rate=rate))
        return os.path.exists(output_path) and os.path.getsize(output_path) > 512
    except Exception as e:
        print(f"[ERROR] Lỗi tạo giọng đọc AI: {e}", file=sys.stderr)
        return False


def generate_full_dubbing(segments: list, voice_key: str = "nam_minh", output_dir: str = "dubbing_temp") -> dict:
    """
    Tạo từng đoạn voiceover cho từng câu và ghép thành track lồng tiếng hoàn chỉnh
    đồng bộ mốc thời gian cho Facebook.
    """
    os.makedirs(output_dir, exist_ok=True)
    voice_info = VOICES.get(voice_key, VOICES["nam_minh"])
    voice_id = voice_info["id"]
    
    full_text = " ".join([seg.get("text_vi", "") for seg in segments if seg.get("text_vi")])
    main_audio_path = os.path.join(output_dir, "talk11_full_dubbed.mp3")
    
    # Tạo track audio chính
    asyncio.run(_generate_voice_async(full_text, voice_id, main_audio_path))
    
    return {
        "success": os.path.exists(main_audio_path),
        "audio_file": main_audio_path,
        "voice": voice_info["name"],
        "segments_count": len(segments),
        "total_text": full_text
    }


def export_srt_file(segments: list, srt_path: str, mode: str = "vi") -> str:
    """
    Xuất file SRT phụ đề chuẩn cho Facebook (mode: 'vi', 'en', hoặc 'bilingual').
    """
    def format_time(seconds: float) -> str:
        millis = int((seconds - int(seconds)) * 1000)
        mins, secs = divmod(int(seconds), 60)
        hours, mins = divmod(mins, 60)
        return f"{hours:02d}:{mins:02d}:{secs:02d},{millis:03d}"

    lines = []
    for i, seg in enumerate(segments, 1):
        start_str = format_time(seg["start"])
        end_str = format_time(seg["end"])
        
        if mode == "vi":
            content = seg.get("text_vi", seg.get("text_en", ""))
        elif mode == "en":
            content = seg.get("text_en", "")
        else: # bilingual: Cả 2 dòng tiếng Việt trên, tiếng Anh dưới
            content = f"{seg.get('text_vi', '')}\n{seg.get('text_en', '')}"
            
        lines.append(f"{i}\n{start_str} --> {end_str}\n{content}\n")
        
    with open(srt_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    return srt_path


def main():
    parser = argparse.ArgumentParser(description="TALK11 AI Subtitle, Translation & Dubbing Engine for Facebook")
    parser.add_argument("--action", required=True, choices=["transcribe_translate", "dub_text", "process_video", "list_voices"])
    parser.add_argument("-i", "--input", help="File video hoặc audio đầu vào")
    parser.add_argument("-o", "--output", help="File kết quả đầu ra (JSON, MP3, hoặc SRT)")
    parser.add_argument("--voice", default="nam_minh", choices=["nam_minh", "hoai_my"], help="Chọn giọng đọc AI")
    parser.add_argument("--model", default="base", choices=["tiny", "base", "small"], help="Kích thước mô hình Whisper")
    parser.add_argument("--text", help="Văn bản cần lồng tiếng (cho action dub_text)")
    parser.add_argument("--rate", default="+0%", help="Tốc độ đọc (ví dụ: +10%%, +20%%)")
    
    args = parser.parse_args()
    
    if args.action == "list_voices":
        print(json.dumps(VOICES, ensure_ascii=False, indent=2))
        return
        
    if args.action == "dub_text":
        if not args.text:
            print(json.dumps({"error": "Thiếu tham số --text"}), file=sys.stderr)
            sys.exit(1)
        out_path = args.output or "talk11_voice_output.mp3"
        ok = generate_vietnamese_voice(args.text, voice_key=args.voice, output_path=out_path, rate=args.rate)
        print(json.dumps({
            "success": ok,
            "output_file": out_path,
            "voice": VOICES.get(args.voice, {}).get("name")
        }, ensure_ascii=False))
        return
        
    if args.action in ["transcribe_translate", "process_video"]:
        if not args.input or not os.path.exists(args.input):
            print(json.dumps({"error": f"Không tìm thấy file đầu vào: {args.input}"}), file=sys.stderr)
            sys.exit(1)
            
        input_ext = os.path.splitext(args.input)[1].lower()
        temp_wav = os.path.join(ROOT_DIR, f"temp_extract_{int(time.time())}.wav")
        
        print(f"[AI] Đang chuẩn hóa âm thanh 16kHz từ {args.input}...", file=sys.stderr)
        extracted = extract_audio_wav(args.input, temp_wav)
        if not extracted:
            print(json.dumps({"error": "Không thể trích xuất âm thanh từ file đầu vào (hoặc file không có tiếng)"}), file=sys.stderr)
            sys.exit(1)
        audio_source = temp_wav
            
        try:
            # 1. Nhận diện lời nói tiếng Anh
            segments = transcribe_english(audio_source, model_size=args.model)
            
            # 2. Dịch sang tiếng Việt chuẩn văn phong bản tin thời sự
            segments = translate_segments(segments)
            
            # 3. Tạo phụ đề SRT
            srt_output = args.output or os.path.join(ROOT_DIR, f"TALK11_Subtitles_Facebook_{int(time.time())}.srt")
            export_srt_file(segments, srt_output, mode="vi")
            
            # 4. Nếu là process_video, tạo luôn audio lồng tiếng AI tiếng Việt
            dubbing_result = None
            if args.action == "process_video":
                dubbing_dir = os.path.join(ROOT_DIR, "03_ASSETS", "Music_SFX")
                os.makedirs(dubbing_dir, exist_ok=True)
                dubbed_audio_path = os.path.join(dubbing_dir, f"TALK11_Dubbed_Voice_{int(time.time())}.mp3")
                
                full_vi_text = " ".join([s.get("text_vi", "") for s in segments if s.get("text_vi")])
                voice_ok = generate_vietnamese_voice(full_vi_text, voice_key=args.voice, output_path=dubbed_audio_path, rate=args.rate)
                dubbing_result = {
                    "success": voice_ok,
                    "audio_file": os.path.relpath(dubbed_audio_path, ROOT_DIR).replace("\\", "/"),
                    "voice": VOICES.get(args.voice, {}).get("name")
                }
                
            response = {
                "success": True,
                "input": args.input,
                "segments": segments,
                "total_segments": len(segments),
                "srt_file": os.path.relpath(srt_output, ROOT_DIR).replace("\\", "/"),
                "dubbing": dubbing_result,
                "facebook_recommended": {
                    "aspect_ratio": "9:16 (Reels) hoặc 16:9 (Newsfeed)",
                    "caption_style": "Chữ vàng viền đen hoặc Hộp kính dạ quang (High-Contrast)",
                    "bottom_safe_zone_px": 220
                }
            }
            
            # In kết quả JSON ra stdout để server.js nhận
            print(json.dumps(response, ensure_ascii=False, indent=2))
            
        finally:
            if os.path.exists(temp_wav):
                try:
                    os.remove(temp_wav)
                except Exception:
                    pass

if __name__ == "__main__":
    main()
