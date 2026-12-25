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
import re
import tempfile
import urllib.request
import urllib.parse
import urllib.error
import unicodedata
from pathlib import Path

# Đảm bảo UTF-8 trên Windows
if sys.platform == 'win32':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
        sys.stderr.reconfigure(encoding='utf-8')
    except Exception:
        pass

ROOT_DIR = Path(__file__).resolve().parent

# Tìm đường dẫn FFmpeg đầy đủ tính năng (ưu tiên HaizFlow 8.1.2 hoặc HMcapcutauto 8.1.1 có libass, boxblur, sidechaincompress)
FFMPEG_CANDIDATES = [
    Path(r"C:\Users\Admin\AppData\Local\Programs\HaizFlow\versions\1.0.3\_internal\bin\ffmpeg.exe"),
    ROOT_DIR / "tools" / "HMcapcutauto" / "ffmpeg" / "ffmpeg.exe",
    ROOT_DIR / "tools" / "HMcapcutauto" / "ffmpeg.exe",
    ROOT_DIR / "remotion-prompt-to-video" / "node_modules" / "@remotion" / "compositor-win32-x64-msvc" / "ffmpeg.exe",
    Path(r"C:\Users\Admin\Downloads\first-website\talk11-brand-video\node_modules\@remotion\compositor-win32-x64-msvc\ffmpeg.exe")
]
FFMPEG_BIN = None
for candidate in FFMPEG_CANDIDATES:
    if candidate.is_file():
        FFMPEG_BIN = str(candidate)
        break

def get_ffmpeg_bin():
    return FFMPEG_BIN if (FFMPEG_BIN and os.path.exists(FFMPEG_BIN)) else "ffmpeg"

# Các giọng đọc AI chuẩn phát thanh viên (Tiếng Việt & Tiếng Anh chuẩn Quốc Tế)
VOICES = {
    "nam_minh": {
        "id": "vi-VN-NamMinhNeural",
        "name": "BTV Nam Minh (Thời Sự VTV - Trầm Ấm)",
        "gender": "male",
        "style": "Tin tức thời sự trang trọng",
        "lang": "vi"
    },
    "hoai_my": {
        "id": "vi-VN-HoaiMyNeural",
        "name": "BTV Hoài My (Thời Sự Nữ - Dịu Dàng Cuốn Hút)",
        "gender": "female",
        "style": "Thuyết minh phóng sự hấp dẫn",
        "lang": "vi"
    },
    "en_jenny": {
        "id": "en-US-JennyNeural",
        "name": "BTV Jenny (English US - Phát thanh viên chuẩn Mỹ)",
        "gender": "female",
        "style": "Bản tin truyền hình Mỹ phát âm chuẩn",
        "lang": "en"
    },
    "en_guy": {
        "id": "en-US-GuyNeural",
        "name": "BTV Guy (English US - Nam Thời Sự Chuyên Nghiệp)",
        "gender": "male",
        "style": "Bản tin thời sự Mỹ trang trọng",
        "lang": "en"
    },
    "en_sonia": {
        "id": "en-GB-SoniaNeural",
        "name": "BTV Sonia (English UK - Giọng Hoàng Gia BBC)",
        "gender": "female",
        "style": "Bản tin quốc tế BBC News chuẩn Anh - Anh",
        "lang": "en"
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
    except subprocess.CalledProcessError as e:
        detail = e.stderr.decode("utf-8", errors="replace").strip() if e.stderr else str(e)
        print(f"[ERROR] Trích xuất âm thanh thất bại: {detail}", file=sys.stderr)
        return False
    except OSError as e:
        print(f"[ERROR] Không chạy được FFmpeg để trích xuất âm thanh: {e}", file=sys.stderr)
        return False


def clean_audio_wav(input_wav: str, output_wav: str, preset: str = "light") -> dict:
    """Clean speech audio without modifying the original video."""
    preset_filters = {
        "off": "",
        "light": (
            "highpass=f=70,lowpass=f=11000,"
            "afftdn=nf=-22,"
            "adeclick=t=1.5,"
            "dialoguenhance=original=0.55:enhance=1.25:voice=8,"
            "speechnorm=peak=0.95:expansion=2:compression=2,"
            "loudnorm=I=-16:TP=-1.5:LRA=9"
        ),
        "strong": (
            "highpass=f=80,lowpass=f=10000,"
            "afftdn=nf=-20,"
            "anlmdn=s=4:p=0.002:r=0.002,"
            "adeclick=t=1.2,"
            "adeclip,"
            "dialoguenhance=original=0.35:enhance=1.8:voice=12,"
            "speechnorm=peak=0.94:expansion=3:compression=3,"
            "alimiter=limit=0.92,"
            "loudnorm=I=-16:TP=-1.5:LRA=7"
        ),
    }
    if preset not in preset_filters:
        raise ValueError("Preset làm sạch âm thanh không hợp lệ")

    if preset == "off":
        if os.path.abspath(input_wav) != os.path.abspath(output_wav):
            import shutil
            shutil.copy2(input_wav, output_wav)
        return {
            "preset": preset,
            "success": True,
            "input_wav": input_wav,
            "output_wav": output_wav,
        }

    if preset == "strong":
        with tempfile.TemporaryDirectory(prefix="talk11_demucs_") as separation_dir:
            demucs_cmd = [
                sys.executable, "-m", "demucs.separate",
                "-n", "htdemucs",
                "--two-stems", "vocals",
                "-o", separation_dir,
                str(input_wav),
            ]
            try:
                subprocess.run(
                    demucs_cmd,
                    check=True,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                )
                stem_candidates = list(Path(separation_dir).glob("**/vocals.wav"))
                if stem_candidates:
                    vocals_wav = stem_candidates[0]
                    polish_cmd = [
                        get_ffmpeg_bin(), "-y", "-v", "error",
                        "-i", str(vocals_wav),
                        "-af",
                        (
                            "highpass=f=80,lowpass=f=10000,"
                            "afftdn=nf=-20,"
                            "dialoguenhance=original=0.35:enhance=1.8:voice=12,"
                            "speechnorm=peak=0.94:expansion=2:compression=2,"
                            "loudnorm=I=-16:TP=-1.5:LRA=7"
                        ),
                        "-ar", "16000", "-ac", "1",
                        "-c:a", "pcm_s16le",
                        str(output_wav),
                    ]
                    subprocess.run(polish_cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
                    success = os.path.isfile(output_wav) and os.path.getsize(output_wav) > 1024
                    if success:
                        return {
                            "preset": preset,
                            "success": True,
                            "method": "demucs-htdemucs+ffmpeg",
                            "input_wav": input_wav,
                            "output_wav": output_wav,
                            "filter": preset_filters[preset],
                        }
            except (subprocess.CalledProcessError, OSError) as e:
                detail = getattr(e, "stderr", b"")
                if isinstance(detail, bytes):
                    detail = detail.decode("utf-8", errors="replace").strip()
                print(
                    f"[WARN] Không tách giọng bằng Demucs: {detail or str(e)}",
                    file=sys.stderr,
                )

    cmd = [
        get_ffmpeg_bin(), "-y", "-v", "error",
        "-i", str(input_wav),
        "-af", preset_filters[preset],
        "-ar", "16000", "-ac", "1",
        "-c:a", "pcm_s16le",
        str(output_wav),
    ]
    try:
        subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        success = os.path.isfile(output_wav) and os.path.getsize(output_wav) > 1024
        return {
            "preset": preset,
            "success": success,
            "input_wav": input_wav,
            "output_wav": output_wav,
            "filter": preset_filters[preset],
        }
    except subprocess.CalledProcessError as e:
        detail = e.stderr.decode("utf-8", errors="replace").strip() if e.stderr else str(e)
        return {
            "preset": preset,
            "success": False,
            "input_wav": input_wav,
            "output_wav": output_wav,
            "error": detail,
        }
    except OSError as e:
        return {
            "preset": preset,
            "success": False,
            "input_wav": input_wav,
            "output_wav": output_wav,
            "error": str(e),
        }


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


_VIETNAMESE_WORDS = None


def get_vietnamese_words():
    global _VIETNAMESE_WORDS
    if _VIETNAMESE_WORDS is None:
        word_path = ROOT_DIR / "03_ASSETS" / "Vietnamese_Language_Data" / "vietnamese_words.txt"
        if word_path.is_file():
            _VIETNAMESE_WORDS = {
                unicodedata.normalize("NFC", line.strip())
                for line in word_path.read_text(encoding="utf-8").splitlines()
                if line.strip()
            }
        else:
            _VIETNAMESE_WORDS = set()
    return _VIETNAMESE_WORDS


def vietnamese_edit_distance(left: str, right: str) -> int:
    if abs(len(left) - len(right)) > 1:
        return 2
    previous = list(range(len(right) + 1))
    for i, left_char in enumerate(left, 1):
        current = [i]
        for j, right_char in enumerate(right, 1):
            current.append(min(
                current[-1] + 1,
                previous[j] + 1,
                previous[j - 1] + (left_char != right_char),
            ))
        previous = current
    return previous[-1]


def polish_vietnamese_transcript(text: str) -> str:
    """Conservatively correct only high-confidence Vietnamese typo candidates."""
    words = get_vietnamese_words()
    if not words:
        return text

    try:
        from wordfreq import zipf_frequency
    except ImportError:
        return text

    def replace_token(match):
        token = match.group(0)
        normalized = unicodedata.normalize("NFC", token)
        if len(normalized) < 4 or normalized.isupper():
            return token
        lower = normalized.lower()
        if lower in words:
            return token

        candidates = []
        for candidate in words:
            if abs(len(candidate) - len(lower)) > 1:
                continue
            if vietnamese_edit_distance(lower, candidate) == 1:
                score = zipf_frequency(candidate, "vi")
                candidates.append((score, candidate))
        if not candidates:
            return token

        candidates.sort(reverse=True)
        candidate_score, candidate = candidates[0]
        original_score = zipf_frequency(lower, "vi")
        if candidate_score < max(original_score + 0.8, 3.0):
            return token
        if normalized[:1].isupper():
            return candidate[:1].upper() + candidate[1:]
        return candidate

    return re.sub(r"[A-Za-zÀ-ỹ]+", replace_token, text)


_ENGLISH_US_TO_UK = {
    "color": "colour",
    "center": "centre",
    "behavior": "behaviour",
    "catalog": "catalogue",
    "dialog": "dialogue",
    "favorite": "favourite",
    "flavor": "flavour",
    "labor": "labour",
    "meter": "metre",
    "neighbor": "neighbour",
    "practice": "practise",
    "license": "licence",
    "program": "programme",
    "honor": "honour",
    "organize": "organise",
    "theater": "theatre",
    "traveling": "travelling",
    "canceling": "cancelling",
}
_ENGLISH_UK_TO_US = {value: key for key, value in _ENGLISH_US_TO_UK.items()}


def polish_english_transcript(text: str, accent: str = "auto") -> str:
    """Chỉ đổi chính tả Anh/Mỹ. Không thay từ gần âm vì sẽ làm hỏng từ đúng (write -> right)."""
    spelling_map = _ENGLISH_US_TO_UK if accent == "en-GB" else (
        _ENGLISH_UK_TO_US if accent == "en-US" else {}
    )

    def replace_token(match):
        token = match.group(0)
        replacement = spelling_map.get(token.lower(), token)
        if replacement != token and token[:1].isupper():
            replacement = replacement[:1].upper() + replacement[1:]
        return replacement

    return re.sub(r"[A-Za-z]+(?:'[A-Za-z]+)?", replace_token, text)


# PhoWhisper viết từ viết tắt tiếng Anh theo âm Việt. Chỉ thêm cụm không có nghĩa trong tiếng Việt.
_SPOKEN_TERMS = [
    (("ai", "eo", "ti", "ét"), "IELTS"),
    (("ai", "eo", "tê", "ét"), "IELTS"),
    (("ai", "eo"), "IELTS"),
    (("u", "ét", "đê"), "USD"),
    (("ét", "đê"), "USD"),
    (("ép", "đê"), "USD"),
]
_NUMBER_WORDS = {
    "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín", "mười", "mươi",
    "trăm", "nghìn", "ngàn", "triệu", "tỷ",
}
_EDGE_PUNCTUATION = ".,;:!?\"'()“”…"


def _find_spoken_terms(tokens: list) -> list:
    """Trả về (đầu, cuối, từ thay) cho các cụm phiên âm trong danh sách từ."""
    cores = [unicodedata.normalize("NFC", token).strip().strip(_EDGE_PUNCTUATION).lower() for token in tokens]
    spans, index = [], 0
    while index < len(cores):
        for phrase, term in _SPOKEN_TERMS:
            end = index + len(phrase)
            if tuple(cores[index:end]) != phrase:
                continue
            # Có dấu câu ở giữa thì không phải một cụm.
            if any(token.strip()[-1] in _EDGE_PUNCTUATION for token in tokens[index:end - 1]):
                continue
            # Tiền tệ chỉ hợp lệ ngay sau một con số.
            if term == "USD" and not (index and (cores[index - 1] in _NUMBER_WORDS or cores[index - 1].isdigit())):
                continue
            spans.append((index, end, term))
            index = end
            break
        else:
            index += 1
    return spans


def _replace_spoken_term(tokens: list, term: str) -> str:
    first, last = tokens[0], tokens[-1]
    leading = first[:len(first) - len(first.lstrip(_EDGE_PUNCTUATION + " "))]
    trailing = last[len(last.rstrip(_EDGE_PUNCTUATION + " ")):]
    return f"{leading}{term}{trailing}"


def fix_spoken_terms_text(text: str) -> str:
    tokens = text.split()
    for start, end, term in reversed(_find_spoken_terms(tokens)):
        tokens[start:end] = [_replace_spoken_term(tokens[start:end], term)]
    return " ".join(tokens)


def fix_spoken_terms_words(words: list) -> list:
    """Gộp các từ của một cụm phiên âm thành một từ, giữ nguyên lời máy nghe và mốc thời gian."""
    words = list(words)
    for start, end, term in reversed(_find_spoken_terms([word["word"] for word in words])):
        group = words[start:end]
        surface = _replace_spoken_term([word["surface"] for word in group], term)
        words[start:end] = [{
            **group[0],
            "word": surface.strip(),
            "original_word": " ".join(word["original_word"] for word in group),
            "corrected_word": surface.strip(),
            "was_corrected": True,
            "surface": surface,
            "end": group[-1]["end"],
            "probability": min(word["probability"] for word in group),
        }]
    return words


def clean_transcript_text(text: str, language: str = "auto", accent: str = "auto") -> str:
    """Normalize transcript spacing and preserve recognized Vietnamese wording."""
    text = re.sub(r"\s+", " ", (text or "")).strip()
    text = re.sub(r"\s+([,.;:!?])", r"\1", text)
    if text and text[0].isalpha():
        text = text[0].upper() + text[1:]
    text = unicodedata.normalize("NFC", text)
    if language in ("vi", "auto") and not accent.startswith("en"):
        text = polish_vietnamese_transcript(text)
    if language == "en" or accent in ("en-US", "en-GB"):
        text = polish_english_transcript(text, accent)
    return text


class ContextCorrectionError(RuntimeError):
    pass


def _dictionary_contains_word(word: str, language: str) -> bool:
    normalized = unicodedata.normalize("NFC", word).casefold()
    if language == "vi":
        return normalized in get_vietnamese_words()
    if language == "en":
        try:
            import cmudict
        except ImportError as error:
            raise ContextCorrectionError("Thiếu từ điển CMU cho kiểm tra từ tiếng Anh") from error
        return normalized in cmudict.words()
    return False


def _word_core_and_affixes(surface: str):
    leading_length = len(surface) - len(surface.lstrip())
    trailing_length = len(surface) - len(surface.rstrip())
    leading = surface[:leading_length]
    trailing = surface[len(surface) - trailing_length:] if trailing_length else ""
    token = surface[leading_length:len(surface) - trailing_length if trailing_length else None]
    match = re.fullmatch(r"([^\wÀ-ỹ]*)([\wÀ-ỹ]+(?:['’-][\wÀ-ỹ]+)*)([^\wÀ-ỹ]*)", token, re.UNICODE)
    if not match:
        return leading, "", "", trailing
    return leading + match.group(1), match.group(2), match.group(3), trailing


def _apply_word_surface(surface: str, replacement: str) -> str:
    leading, original, trailing_punctuation, trailing_space = _word_core_and_affixes(surface)
    if not original:
        raise ContextCorrectionError("Không thể ghép từ đã sửa vào văn bản nhận diện")
    if original.isupper():
        replacement = replacement.upper()
    elif original[:1].isupper():
        replacement = replacement[:1].upper() + replacement[1:]
    return f"{leading}{replacement}{trailing_punctuation}{trailing_space}"


def _request_ollama_corrections(segment: dict, low_confidence_words: list, language: str, topic: str) -> list:
    model = os.environ.get("TALK11_OLLAMA_MODEL", "").strip()
    if not model:
        raise ContextCorrectionError(
            "Chưa cấu hình model Ollama. Hãy đặt biến môi trường TALK11_OLLAMA_MODEL bằng tên model có trong `ollama list`."
        )

    base_url = os.environ.get("TALK11_OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/")
    parsed_url = urllib.parse.urlsplit(base_url)
    if (
        parsed_url.scheme != "http"
        or parsed_url.hostname not in {"127.0.0.1", "localhost", "::1"}
        or parsed_url.username
        or parsed_url.password
        or parsed_url.path not in {"", "/"}
        or parsed_url.query
        or parsed_url.fragment
    ):
        raise ContextCorrectionError("Ollama phải chạy trên máy này qua HTTP loopback để giữ dữ liệu âm thanh/văn bản ở local")

    schema = {
        "type": "object",
        "properties": {
            "corrections": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "index": {"type": "integer"},
                        "replacement": {"type": "string"},
                    },
                    "required": ["index", "replacement"],
                    "additionalProperties": False,
                },
            },
        },
        "required": ["corrections"],
        "additionalProperties": False,
    }
    request_data = {
        "model": model,
        "stream": False,
        "format": schema,
        "options": {"temperature": 0},
        "messages": [
            {
                "role": "system",
                "content": (
                    "Bạn chỉ được đề xuất thay thế một từ có độ tin cậy thấp bằng đúng một từ. "
                    "Dựa vào câu và chủ đề để chọn từ hợp nghĩa, nhưng không được thêm, xóa hoặc diễn đạt lại nội dung. "
                    "Nếu không chắc, trả về corrections rỗng. Chỉ trả JSON theo schema."
                ),
            },
            {
                "role": "user",
                "content": json.dumps({
                    "language": language,
                    "video_topic": topic[:500],
                    "recognized_sentence": segment.get("original_text") or segment.get("text", ""),
                    "low_confidence_words": low_confidence_words,
                }, ensure_ascii=False),
            },
        ],
    }
    request = urllib.request.Request(
        f"{base_url}/api/chat",
        data=json.dumps(request_data, ensure_ascii=False).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=120) as response:
            response_body = response.read(64 * 1024 + 1)
    except urllib.error.HTTPError as error:
        detail = error.read(2048).decode("utf-8", errors="replace").strip()
        raise ContextCorrectionError(f"Ollama trả HTTP {error.code}: {detail or error.reason}") from error
    except (urllib.error.URLError, TimeoutError, OSError) as error:
        raise ContextCorrectionError(f"Không kết nối được Ollama tại {base_url}: {error}") from error
    if len(response_body) > 64 * 1024:
        raise ContextCorrectionError("Phản hồi Ollama vượt quá giới hạn 64 KB")
    try:
        response_data = json.loads(response_body.decode("utf-8"))
        message_content = response_data["message"]["content"]
        result = json.loads(message_content)
    except (UnicodeDecodeError, json.JSONDecodeError, KeyError, TypeError) as error:
        raise ContextCorrectionError("Ollama trả về JSON không đúng định dạng hiệu chỉnh") from error
    corrections = result.get("corrections") if isinstance(result, dict) else None
    if not isinstance(corrections, list):
        raise ContextCorrectionError("Phản hồi Ollama thiếu danh sách corrections")
    return corrections


def correct_low_confidence_words(
    segments: list,
    language: str,
    topic: str = "",
    threshold: float = 0.65,
    enabled: bool = False,
) -> dict:
    if not 0 <= threshold <= 1:
        raise ValueError("Ngưỡng confidence phải nằm trong khoảng 0 đến 1")
    result = {
        "enabled": bool(enabled),
        "threshold": threshold,
        "status": "disabled" if not enabled else "no_low_confidence_words",
        "reviewed_segments": 0,
        "corrected_words": 0,
        "rejected_candidates": 0,
    }
    if not enabled:
        return result

    detected_language = (language or "").split("-")[0].lower()
    if detected_language not in {"vi", "en"}:
        raise ContextCorrectionError(f"Không hỗ trợ hiệu chỉnh từ cho ngôn ngữ: {language or 'không xác định'}")

    for segment in segments:
        words = segment.get("words") or []
        low_confidence_words = [
            {"index": index, "word": word.get("original_word", word.get("word", "")), "probability": word.get("probability", 0)}
            for index, word in enumerate(words)
            if isinstance(word.get("probability"), (int, float))
            and word["probability"] < threshold
        ]
        if not low_confidence_words:
            continue

        result["status"] = "completed"
        result["reviewed_segments"] += 1
        corrections = _request_ollama_corrections(segment, low_confidence_words, detected_language, topic)
        seen_indices = set()
        applied_indices = set()
        for correction in corrections:
            if not isinstance(correction, dict):
                result["rejected_candidates"] += 1
                continue
            index = correction.get("index")
            replacement = correction.get("replacement")
            if (
                isinstance(index, bool)
                or not isinstance(index, int)
                or index < 0
                or index >= len(words)
                or index in seen_indices
                or not isinstance(replacement, str)
            ):
                result["rejected_candidates"] += 1
                continue
            seen_indices.add(index)
            word = words[index]
            original = word.get("original_word", word.get("word", ""))
            leading, original_core, trailing_punctuation, trailing_space = _word_core_and_affixes(
                word.get("surface", original)
            )
            candidate = unicodedata.normalize("NFC", replacement.strip())
            if (
                not original_core
                or not re.fullmatch(r"[\wÀ-ỹ]+(?:['’-][\wÀ-ỹ]+)*", candidate, re.UNICODE)
                or word.get("probability", 1) >= threshold
                or candidate.casefold() == original_core.casefold()
                or not _dictionary_contains_word(candidate, detected_language)
            ):
                result["rejected_candidates"] += 1
                continue
            candidate_surface = f"{leading}{candidate}{trailing_punctuation}{trailing_space}"
            word["word"] = _apply_word_surface(word.get("surface", original), candidate).strip()
            word["corrected_word"] = word["word"]
            word["was_corrected"] = True
            word["surface"] = candidate_surface
            applied_indices.add(index)
            result["corrected_words"] += 1

        if applied_indices:
            text = segment.get("text", "")
            text_tokens = list(re.finditer(r"\S+", text))
            if len(text_tokens) == len(words):
                pieces = []
                cursor = 0
                for index, match in enumerate(text_tokens):
                    pieces.append(text[cursor:match.start()])
                    if index in applied_indices:
                        corrected_core = _word_core_and_affixes(words[index]["word"])[1]
                        pieces.append(_apply_word_surface(match.group(), corrected_core))
                    else:
                        pieces.append(match.group())
                    cursor = match.end()
                pieces.append(text[cursor:])
                segment["text"] = clean_transcript_text("".join(pieces), language="und", accent="auto")
            else:
                surfaces = [word.get("surface", word.get("word", "")) for word in words]
                segment["text"] = clean_transcript_text("".join(surfaces), language="und", accent="auto")

    return result


def correct_or_keep_transcript(segments: list, language: str, topic: str, threshold: float, enabled: bool) -> dict:
    """Hiệu chỉnh nếu được; khi lỗi thì giữ phụ đề đã nhận diện và trả về cảnh báo."""
    try:
        return correct_low_confidence_words(
            segments, language, topic=topic, threshold=threshold, enabled=enabled,
        )
    except (ContextCorrectionError, ValueError) as error:
        print(f"[WARN] Không hiệu chỉnh được theo ngữ cảnh, giữ phụ đề gốc: {error}", file=sys.stderr)
        return {
            "enabled": True,
            "threshold": threshold,
            "status": "failed",
            "warning": str(error),
            "reviewed_segments": 0,
            "corrected_words": sum(
                bool(word.get("was_corrected")) for segment in segments for word in segment.get("words") or []
            ),
            "rejected_candidates": 0,
        }


def transcribe_audio(audio_path: str, model_size: str = "base", language: str = "auto", accent: str = "auto") -> tuple:
    """
    Nhận diện lời nói bằng faster-whisper, tự phát hiện ngôn ngữ nếu chọn auto.
    Trả về danh sách câu có mốc thời gian và timestamp từng từ.
    """
    from faster_whisper import WhisperModel
    
    dialect_label = {
        "auto": "tự động",
        "en-US": "Anh-Mỹ",
        "en-GB": "Anh-Anh",
        "vi": "tiếng Việt",
    }.get(accent, accent)
    language_label = "tự động" if language == "auto" else language
    print(f"[AI] Đang nạp mô hình nhận diện ({model_size}), ngôn ngữ {language_label}, giọng {dialect_label}...", file=sys.stderr)
    model_name = model_size
    if language == "vi":
        pho_sizes = {
            "tiny": "tiny",
            "base": "small",
            "small": "small",
        }
        model_name = f"mad1999/pho-whisper-{pho_sizes.get(model_size, 'small')}-ct2"
        print(f"[AI] Sử dụng PhoWhisper cho tiếng Việt: {model_name}", file=sys.stderr)
    model = WhisperModel(model_name, device="cpu", compute_type="int8")
    
    # Load audio sang numpy array chuẩn 16kHz mono để tránh lỗi phiên bản PyAV
    audio_data = load_wav_pcm16_mono(audio_path)
    
    print(f"[AI] Đang nhận diện lời nói (độ dài: {len(audio_data)/16000:.1f}s)...", file=sys.stderr)
    transcribe_options = {
        "beam_size": 5,
        "best_of": 5,
        "word_timestamps": True,
        "vad_filter": True,
        "vad_parameters": dict(min_silence_duration_ms=500)
    }
    if language != "auto":
        transcribe_options["language"] = language
    if language == "en" or accent in ("en-US", "en-GB"):
        transcribe_options["initial_prompt"] = (
            "English speech in an American accent" if accent == "en-US"
            else "English speech in a British accent" if accent == "en-GB"
            else "English speech with possible child pronunciation, American or British accent"
        )
    segments, info = model.transcribe(audio_data, **transcribe_options)

    if language == "auto" and getattr(info, "language", None) == "vi":
        pho_size = {"tiny": "tiny", "base": "small", "small": "small"}.get(model_size, "small")
        pho_model_name = f"mad1999/pho-whisper-{pho_size}-ct2"
        print(f"[AI] Đã phát hiện tiếng Việt, chuyển sang PhoWhisper: {pho_model_name}", file=sys.stderr)
        model = WhisperModel(pho_model_name, device="cpu", compute_type="int8")
        pho_options = dict(transcribe_options)
        pho_options["language"] = "vi"
        segments, pho_info = model.transcribe(audio_data, **pho_options)
        info = pho_info
    
    # Dùng ngôn ngữ đã phát hiện để không sửa tiếng Anh bằng từ điển tiếng Việt.
    spoken_language = "en" if accent in ("en-US", "en-GB") else (
        language if language != "auto" else getattr(info, "language", None) or "auto"
    )
    result = []
    for seg in segments:
        text = clean_transcript_text(seg.text, language=spoken_language, accent=accent)
        if spoken_language == "vi":
            text = fix_spoken_terms_text(text)
        if not text:
            continue
        
        words_data = []
        if seg.words:
            for w in seg.words:
                word_surface = w.word
                word_text = word_surface.strip()
                words_data.append({
                    "word": word_text,
                    "original_word": word_text,
                    "corrected_word": word_text,
                    "was_corrected": False,
                    "surface": word_surface,
                    "start": round(w.start, 2),
                    "end": round(w.end, 2),
                    "probability": round(w.probability, 2)
                })
        
        if spoken_language == "vi":
            words_data = fix_spoken_terms_words(words_data)

        confidence_values = [word["probability"] for word in words_data]
        confidence = (
            round(sum(confidence_values) / len(confidence_values), 3)
            if confidence_values else 0.0
        )
        result.append({
            "id": len(result) + 1,
            "start": round(seg.start, 2),
            "end": round(seg.end, 2),
            "duration": round(seg.end - seg.start, 2),
            "confidence": confidence,
            "original_text": clean_transcript_text(seg.text, language="und", accent="auto"),
            "text": text,
            "words": words_data
        })
    
    try:
        setattr(info, "asr_engine", "PhoWhisper" if getattr(info, "language", None) == "vi" else "Whisper")
    except Exception:
        pass
    print(f"[AI] Đã nhận diện thành công {len(result)} đoạn thoại!", file=sys.stderr)
    return result, info


def transcribe_english(audio_path: str, model_size: str = "base") -> list:
    """Nhận diện tiếng Anh, giữ định dạng cũ cho luồng dịch/lồng tiếng."""
    result, _ = transcribe_audio(audio_path, model_size=model_size, language="en")
    for segment in result:
        segment["text_en"] = segment.pop("text")
    return result


def translate_text(text: str, source_lang: str = "en", target_lang: str = "vi") -> str:
    """Dịch văn bản giữa các ngôn ngữ qua Google Translate API."""
    if not text or not text.strip():
        return ""
    sl = (source_lang or "auto").strip()
    tl = (target_lang or "vi").strip()
    try:
        url = (
            "https://translate.googleapis.com/translate_a/single"
            f"?client=gtx&sl={urllib.parse.quote(sl)}&tl={urllib.parse.quote(tl)}&dt=t&q="
            + urllib.parse.quote(text.strip())
        )
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"})
        with urllib.request.urlopen(req, timeout=10) as res:
            data = json.loads(res.read().decode("utf-8"))
            translated = "".join([item[0] for item in data[0] if item and item[0]])
            return clean_transcript_text(translated)
    except Exception as e:
        print(f"[WARN] Dịch câu '{text}' thất bại: {e}", file=sys.stderr)
        return text  # Giữ nguyên nếu dịch lỗi


def translate_en_to_vi_text(text: str) -> str:
    """Dịch câu tiếng Anh sang tiếng Việt mượt mà qua Google Translate API"""
    return translate_text(text, source_lang="en", target_lang="vi")


def translate_subtitle_list(segments: list, source_lang: str = "auto", target_lang: str = "vi") -> list:
    """Dịch danh sách phụ đề hiện có sang ngôn ngữ đích, giữ nguyên mốc thời gian."""
    translated_segments = []
    for seg in segments or []:
        text = (seg.get("text") or seg.get("text_en") or "").strip()
        translated = translate_text(text, source_lang=source_lang, target_lang=target_lang) if text else ""
        translated_segments.append({
            **seg,
            "source_text": text,
            "text": translated or text
        })
    return translated_segments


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


def apply_audio_ducking(voice_path: str, bgm_path: str, output_path: str, ducking_db: float = -14.0, loop_bgm: bool = True) -> bool:
    """
    Công nghệ Audio Ducking từ HaizFlow:
    Tự động giảm âm lượng nhạc nền khi có tiếng nói / giọng đọc lồng tiếng,
    và khôi phục âm lượng mượt mà khi người nói dừng (sidechain compression).
    """
    cmd_bin = get_ffmpeg_bin()
    reduction = abs(ducking_db)
    ratio = max(2.0, min(12.0, reduction / 2.5))
    threshold = max(0.01, min(0.2, 1.0 / (reduction * 0.8)))
    
    filter_complex = (
        f"[1:a][0:a]sidechaincompress=threshold={threshold:.3f}:ratio={ratio:.1f}:attack=120:release=750:makeup=1[ducked_bgm];"
        f"[0:a][ducked_bgm]amix=inputs=2:duration=first:dropout_transition=2[aout]"
    )
    
    cmd = [cmd_bin, "-y"]
    cmd.extend(["-i", str(voice_path)])
    if loop_bgm:
        cmd.extend(["-stream_loop", "-1"])
    cmd.extend(["-i", str(bgm_path)])
    cmd.extend([
        "-filter_complex", filter_complex,
        "-map", "[aout]",
        "-c:a", "libmp3lame", "-b:a", "192k",
        str(output_path)
    ])
    try:
        subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        return os.path.exists(output_path) and os.path.getsize(output_path) > 1024
    except Exception as e:
        print(f"[ERROR] Audio ducking thất bại: {e}", file=sys.stderr)
        return False


def apply_blur_background_9_16(input_video: str, output_video: str, blur_sigma: int = 25, target_width: int = 1080, target_height: int = 1920) -> bool:
    """
    Công nghệ OutputFrameSettings blur_background_9_16 từ HaizFlow:
    Giữ trọn video gốc (16:9 hoặc tỷ lệ bất kỳ) ở giữa khung 1080x1920,
    lấp khoảng trống trên/dưới bằng nền video phóng to được làm mờ (boxblur).
    """
    cmd_bin = get_ffmpeg_bin()
    filter_complex = (
        f"[0:v]scale={target_width}:{target_height}:force_original_aspect_ratio=increase,"
        f"crop={target_width}:{target_height},boxblur={blur_sigma}:5[bg];"
        f"[0:v]scale={target_width}:-2[fg];"
        f"[bg][fg]overlay=(W-w)/2:(H-h)/2[vout]"
    )
    cmd = [
        cmd_bin, "-y",
        "-i", str(input_video),
        "-filter_complex", filter_complex,
        "-map", "[vout]", "-map", "0:a?",
        "-c:v", "libx264", "-preset", "fast", "-crf", "22",
        "-c:a", "aac", "-b:a", "192k",
        str(output_video)
    ]
    try:
        subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        return os.path.exists(output_video) and os.path.getsize(output_video) > 1024
    except Exception as e:
        print(f"[ERROR] Tạo nền mờ 9:16 thất bại: {e}", file=sys.stderr)
        return False


def apply_tiktok_9_16_crop(input_video: str, output_video: str, target_width: int = 1080, target_height: int = 1920) -> bool:
    """
    Công nghệ OutputFrameSettings tiktok_9_16_crop từ HaizFlow:
    Phóng to video gốc phủ kín khung 1080x1920 và crop phần thừa.
    """
    cmd_bin = get_ffmpeg_bin()
    filter_str = f"scale={target_width}:{target_height}:force_original_aspect_ratio=increase,crop={target_width}:{target_height}"
    cmd = [
        cmd_bin, "-y",
        "-i", str(input_video),
        "-vf", filter_str,
        "-c:v", "libx264", "-preset", "fast", "-crf", "22",
        "-c:a", "aac", "-b:a", "192k",
        str(output_video)
    ]
    try:
        subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        return os.path.exists(output_video) and os.path.getsize(output_video) > 1024
    except Exception as e:
        print(f"[ERROR] Crop 9:16 thất bại: {e}", file=sys.stderr)
        return False


def main():
    parser = argparse.ArgumentParser(description="TALK11 AI Subtitle, Translation & Dubbing Engine for Facebook (HaizFlow Edition)")
    parser.add_argument("--action", required=True, choices=[
        "transcribe", "transcribe_translate", "translate_subtitles", "dub_text", "process_video", "list_voices",
        "audio_ducking", "blur_background_916", "crop_916"
    ])
    parser.add_argument("-i", "--input", help="File video hoặc audio đầu vào")
    parser.add_argument("-o", "--output", help="File kết quả đầu ra (JSON, MP3, MP4 hoặc SRT)")
    parser.add_argument("--voice", default="nam_minh", choices=list(VOICES.keys()), help="Chọn giọng đọc AI")
    parser.add_argument("--model", default="base", choices=["tiny", "base", "small"], help="Kích thước mô hình Whisper")
    parser.add_argument("--language", default="auto", choices=["auto", "vi", "en", "en-US", "en-GB"], help="Ngôn ngữ nhận diện")
    parser.add_argument("--accent", default="auto", choices=["auto", "en-US", "en-GB"], help="Giọng Anh-Mỹ hoặc Anh-Anh")
    parser.add_argument("--audio-cleaning", default="light", choices=["off", "light", "strong"], help="Chế độ làm sạch âm thanh")
    parser.add_argument("--context-correction", action="store_true", help="Hiệu chỉnh từ confidence thấp bằng Ollama local")
    parser.add_argument("--correction-threshold", type=float, default=0.65, help="Ngưỡng confidence để gửi từ cần xét cho LLM (0-1)")
    parser.add_argument("--topic", default="", help="Chủ đề video dùng làm ngữ cảnh hiệu chỉnh")
    parser.add_argument("--text", help="Văn bản cần lồng tiếng (cho action dub_text)")
    parser.add_argument("--rate", default="+0%", help="Tốc độ đọc (ví dụ: +10%%, +20%%)")
    parser.add_argument("--bgm", help="File nhạc nền BGM (cho action audio_ducking)")
    parser.add_argument("--ducking-db", type=float, default=-14.0, help="Mức giảm dB nhạc nền khi có lời nói")
    parser.add_argument("--blur-sigma", type=int, default=25, help="Độ mờ background 9:16")
    
    args = parser.parse_args()
    
    if args.action == "list_voices":
        print(json.dumps(VOICES, ensure_ascii=False, indent=2))
        return

    if args.action == "translate_subtitles":
        if not args.input or not os.path.exists(args.input):
            print(json.dumps({"error": f"Không tìm thấy file phụ đề đầu vào: {args.input}"}), file=sys.stderr)
            sys.exit(1)
        with open(args.input, "r", encoding="utf-8") as f:
            payload = json.load(f)
        raw_segments = payload.get("segments", []) if isinstance(payload, dict) else payload
        source_lang = payload.get("sourceLang", "auto") if isinstance(payload, dict) else args.language
        target_lang = payload.get("targetLang", "vi") if isinstance(payload, dict) else "vi"
        translated = translate_subtitle_list(raw_segments, source_lang=source_lang, target_lang=target_lang)
        print(json.dumps({
            "success": True,
            "source_lang": source_lang,
            "target_lang": target_lang,
            "segments": translated,
            "total_segments": len(translated)
        }, ensure_ascii=False))
        return

    if args.action == "audio_ducking":
        if not args.input or not os.path.exists(args.input):
            print(json.dumps({"error": f"Không tìm thấy file voice: {args.input}"}), file=sys.stderr)
            sys.exit(1)
        if not args.bgm or not os.path.exists(args.bgm):
            print(json.dumps({"error": f"Không tìm thấy file BGM: {args.bgm}"}), file=sys.stderr)
            sys.exit(1)
        out_path = args.output or f"ducked_mix_{int(time.time())}.mp3"
        ok = apply_audio_ducking(args.input, args.bgm, out_path, ducking_db=args.ducking_db)
        print(json.dumps({
            "success": ok,
            "output_file": out_path,
            "ducking_db": args.ducking_db
        }, ensure_ascii=False))
        return

    if args.action == "blur_background_916":
        if not args.input or not os.path.exists(args.input):
            print(json.dumps({"error": f"Không tìm thấy video input: {args.input}"}), file=sys.stderr)
            sys.exit(1)
        out_path = args.output or f"reels_916_{int(time.time())}.mp4"
        ok = apply_blur_background_9_16(args.input, out_path, blur_sigma=args.blur_sigma)
        print(json.dumps({
            "success": ok,
            "output_file": out_path,
            "format": "blur_background_9_16"
        }, ensure_ascii=False))
        return

    if args.action == "crop_916":
        if not args.input or not os.path.exists(args.input):
            print(json.dumps({"error": f"Không tìm thấy video input: {args.input}"}), file=sys.stderr)
            sys.exit(1)
        out_path = args.output or f"crop_916_{int(time.time())}.mp4"
        ok = apply_tiktok_9_16_crop(args.input, out_path)
        print(json.dumps({
            "success": ok,
            "output_file": out_path,
            "format": "tiktok_9_16_crop"
        }, ensure_ascii=False))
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
        
    if args.action in ["transcribe", "transcribe_translate", "process_video"]:
        if not args.input or not os.path.exists(args.input):
            print(json.dumps({"error": f"Không tìm thấy file đầu vào: {args.input}"}), file=sys.stderr)
            sys.exit(1)
            
        with tempfile.NamedTemporaryFile(
            prefix="temp_extract_",
            suffix=".wav",
            dir=ROOT_DIR,
            delete=False
        ) as temp_file:
            temp_wav = temp_file.name
        
        print(f"[AI] Đang chuẩn hóa âm thanh 16kHz từ {args.input}...", file=sys.stderr)
        extracted = extract_audio_wav(args.input, temp_wav)
        if not extracted:
            print(json.dumps({"error": "Không thể trích xuất âm thanh từ file đầu vào (hoặc file không có tiếng)"}), file=sys.stderr)
            try:
                os.remove(temp_wav)
            except OSError:
                pass
            sys.exit(1)
        audio_source = temp_wav
        audio_cleaning = None
        if args.audio_cleaning != "off":
            cleaned = tempfile.NamedTemporaryFile(
                prefix="temp_cleaned_",
                suffix=".wav",
                dir=ROOT_DIR,
                delete=False,
            )
            cleaned_wav = cleaned.name
            cleaned.close()
            audio_cleaning = clean_audio_wav(
                temp_wav,
                cleaned_wav,
                preset=args.audio_cleaning,
            )
            if audio_cleaning["success"]:
                os.replace(cleaned_wav, temp_wav)
                print(
                    f"[AI] Đã làm sạch âm thanh bằng preset {args.audio_cleaning}",
                    file=sys.stderr,
                )
            else:
                print(
                    f"[WARN] Không làm sạch được âm thanh: {audio_cleaning.get('error', 'unknown')}; tiếp tục với WAV gốc",
                    file=sys.stderr,
                )
                try:
                    os.remove(cleaned_wav)
                except OSError:
                    pass
            
        try:
            if args.action == "transcribe":
                requested_language = "en" if args.language in ("en", "en-US", "en-GB") else args.language
                requested_accent = args.accent
                if args.language in ("en-US", "en-GB"):
                    requested_accent = args.language
                segments, info = transcribe_audio(
                    audio_source,
                    model_size=args.model,
                    language=requested_language,
                    accent=requested_accent
                )
                context_correction = correct_or_keep_transcript(
                    segments,
                    language=getattr(info, "language", requested_language),
                    topic=args.topic,
                    threshold=args.correction_threshold,
                    enabled=args.context_correction,
                )
                response = {
                    "success": True,
                    "input": args.input,
                    "detected_language": getattr(info, "language", None),
                    "language_probability": round(getattr(info, "language_probability", 0), 3),
                    "asr_engine": getattr(info, "asr_engine", "Whisper"),
                    "context_correction": context_correction,
                    "segments": segments,
                    "total_segments": len(segments)
                }
                print(json.dumps(response, ensure_ascii=False, indent=2))
                return

            # 1. Nhận diện lời nói tiếng Anh
            segments = transcribe_english(audio_source, model_size=args.model)
            
            # 2. Dịch sang tiếng Việt chuẩn văn phong bản tin thời sự
            segments = translate_segments(segments)
            
            # 3. Tạo phụ đề SRT
            export_dir = os.path.join(ROOT_DIR, "06_EXPORT_FINAL")
            os.makedirs(export_dir, exist_ok=True)
            srt_output = args.output or os.path.join(export_dir, f"TALK11_Subtitles_Facebook_{int(time.time())}.srt")
            export_srt_file(segments, srt_output, mode="vi")
            
            # 4. Nếu là process_video, tạo luôn audio lồng tiếng AI
            dubbing_result = None
            if args.action == "process_video":
                dubbing_dir = os.path.join(ROOT_DIR, "03_ASSETS", "Music_SFX")
                os.makedirs(dubbing_dir, exist_ok=True)
                dubbed_audio_path = os.path.join(dubbing_dir, f"TALK11_Dubbed_Voice_{int(time.time())}.mp3")
                
                # Chọn văn bản theo ngôn ngữ giọng đọc
                voice_lang = VOICES.get(args.voice, {}).get("lang", "vi")
                if voice_lang == "en":
                    full_speech_text = " ".join([s.get("text_en", "") for s in segments if s.get("text_en")])
                else:
                    full_speech_text = " ".join([s.get("text_vi", "") for s in segments if s.get("text_vi")])

                voice_ok = generate_vietnamese_voice(full_speech_text, voice_key=args.voice, output_path=dubbed_audio_path, rate=args.rate)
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
