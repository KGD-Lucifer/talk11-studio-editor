"""Phân tích video gốc và xuất JSON theo docs/CONTRACT.md.

Chạy từ thư mục gốc dự án:
    python -m analysis.export_contract -i VIDEO -o KET_QUA.json --language vi
"""

import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
import unicodedata
from pathlib import Path

import numpy as np

import talk11_ai_engine as engine
from analysis.contract import REVIEW_THRESHOLD, SCHEMA_VERSION, validate

SAMPLE_RATE = 16000
MIN_WORD_SEC = 0.01
# Từ ngắn hơn mức này thường do mô hình bịa ra, dù confidence cao.
SUSPICIOUS_WORD_SEC = 0.02
FILLERS = {
    "vi": {"ờ", "ờm", "ừm", "ưm"},
    "en": {"uh", "um", "uhm", "erm"},
}

# Cùng mức "standard" với phần tìm khoảng lặng của Studio.
WINDOW_SEC = 0.03
MIN_SILENCE_SEC = 0.75
PAD_AFTER_SPEECH = 0.25
PAD_BEFORE_SPEECH = 0.22
MIN_CUT_SEC = 0.25


def _run_ffmpeg(arguments):
    return subprocess.run(
        [engine.get_ffmpeg_bin(), "-nostdin", "-hide_banner", *arguments],
        capture_output=True, text=True, encoding="utf-8", errors="replace",
    )


def probe_duration(source):
    # Không có file đầu ra nên FFmpeg luôn trả mã lỗi; chỉ cần phần thông tin.
    match = re.search(r"Duration: (\d+):(\d+):(\d+(?:\.\d+)?)", _run_ffmpeg(["-i", str(source)]).stderr)
    if not match:
        raise RuntimeError(f"Không đọc được độ dài của {source}")
    hours, minutes, seconds = match.groups()
    return round(int(hours) * 3600 + int(minutes) * 60 + float(seconds), 3)


def extract_audio(source, output):
    """Trích WAV và chèn im lặng nếu âm thanh bắt đầu muộn hơn video."""
    result = _run_ffmpeg([
        "-v", "error", "-y", "-i", str(source), "-map", "0:a:0",
        "-af", "aresample=async=1:first_pts=0",
        "-ar", str(SAMPLE_RATE), "-ac", "1", "-c:a", "pcm_s16le", str(output),
    ])
    if result.returncode:
        raise RuntimeError(f"Không trích được âm thanh: {result.stderr.strip()}")


def measure_delay(raw, cleaned, max_delay=1.0):
    """Số giây mà bộ lọc ồn làm âm thanh trễ so với bản gốc."""
    size = min(len(raw), len(cleaned), 120 * SAMPLE_RATE)
    if not size:
        return 0.0
    fft_size = 2 ** (2 * size - 1).bit_length()
    correlation = np.abs(np.fft.irfft(
        np.fft.rfft(cleaned[:size], fft_size) * np.conj(np.fft.rfft(raw[:size], fft_size)), fft_size,
    ))
    limit = min(int(max_delay * SAMPLE_RATE), size - 1)
    lags = np.arange(-limit, limit + 1)
    scores = correlation[lags]
    return float(lags[np.argmax(scores)] / SAMPLE_RATE) if scores.max() > 1e-6 else 0.0


def _intended_text(word, heard, language, cache):
    core = re.sub(r"[^\w]", "", heard).casefold()
    if core in FILLERS.get(language, ()):
        return ""
    if word.get("was_corrected"):
        return unicodedata.normalize("NFC", word["corrected_word"].strip())
    if heard not in cache:
        polish = {
            "vi": engine.polish_vietnamese_transcript,
            "en": engine.polish_english_transcript,
        }.get(language)
        cache[heard] = unicodedata.normalize("NFC", polish(heard)) if polish else heard
    return cache[heard]


def build_words(segments, language, duration, delay=0.0):
    words, cache = [], {}
    for segment in segments:
        for word in segment.get("words") or []:
            heard = unicodedata.normalize("NFC", word["original_word"].strip())
            if not heard:
                continue
            # Engine trả số kiểu numpy, JSON cần số thường.
            heard_start, heard_end = float(word["start"]), float(word["end"])
            start = round(min(max(heard_start - delay, 0), duration - MIN_WORD_SEC), 3)
            end = round(min(max(heard_end - delay, start + MIN_WORD_SEC), duration), 3)
            intended = _intended_text(word, heard, language, cache)
            confidence = min(max(float(word["probability"]), 0.0), 1.0)
            changed = intended != heard
            suspicious = heard_end - heard_start < SUSPICIOUS_WORD_SEC
            words.append({
                "id": "",
                "heard_text": heard,
                "intended_text": intended,
                "candidates": [{"text": intended, "confidence": None}] if changed and intended else [],
                "confidence": confidence,
                "start": start,
                "end": end,
                "speaker": None,
                "needs_review": changed or suspicious or confidence < REVIEW_THRESHOLD,
            })
    words.sort(key=lambda item: item["start"])
    for index, word in enumerate(words, 1):
        word["id"] = f"w{index:04d}"
    return words


def _outside_words(start, end, words):
    """Các phần của khoảng [start, end] không chạm vào từ nào."""
    for word in words:
        if word["end"] <= start or word["start"] >= end:
            continue
        if word["start"] > start:
            yield start, word["start"]
        start = max(start, word["end"])
    if start < end:
        yield start, end


def suggest_cuts(audio, words, duration):
    """Đề xuất cắt khoảng lặng dài. Không có lời thì không đề xuất."""
    size = int(WINDOW_SEC * SAMPLE_RATE)
    count = len(audio) // size
    if not words or not count:
        return []
    levels = np.sqrt(np.mean(np.square(audio[: count * size].reshape(count, size)), axis=1))
    threshold = max(max(0.003, float(np.quantile(levels, 0.15))) * 1.5, 0.012)
    edges = np.flatnonzero(np.diff(np.concatenate(([0], levels < threshold, [0]))))

    cuts = []
    for first, last in edges.reshape(-1, 2):
        if (last - first) * WINDOW_SEC < MIN_SILENCE_SEC:
            continue
        start = 0.0 if first == 0 else first * WINDOW_SEC + PAD_AFTER_SPEECH
        end = duration if last == count else last * WINDOW_SEC - PAD_BEFORE_SPEECH
        # Tín hiệu càng thấp hơn ngưỡng thì càng chắc là khoảng lặng.
        confidence = round(1 - float(levels[first:last].mean()) / threshold, 2)
        for cut_start, cut_end in _outside_words(start, min(end, duration), words):
            cut_start, cut_end = round(cut_start, 3), round(cut_end, 3)
            if cut_end - cut_start < MIN_CUT_SEC:
                continue
            seconds = f"{cut_end - cut_start:.1f}".replace(".", ",")
            cuts.append({
                "id": f"e{len(cuts) + 1:04d}",
                "type": "cut",
                "start": cut_start,
                "end": cut_end,
                "reason": f"Khoảng lặng {seconds} giây",
                "confidence": confidence,
            })
    return cuts


def build_document(filename, duration, words, suggestions):
    return {
        "schema_version": SCHEMA_VERSION,
        "source": {"file": unicodedata.normalize("NFC", filename), "duration": duration},
        "words": words,
        "edit_suggestions": suggestions,
    }


def analyze(source, model="base", language="auto", cleaning="light", correct=False, topic=""):
    source = Path(source)
    accent = language if language in ("en-US", "en-GB") else "auto"
    duration = probe_duration(source)
    with tempfile.TemporaryDirectory(prefix="talk11_analysis_") as folder:
        raw_wav, clean_wav = str(Path(folder, "raw.wav")), str(Path(folder, "clean.wav"))
        extract_audio(source, raw_wav)
        raw = engine.load_wav_pcm16_mono(raw_wav)
        speech_wav, delay = raw_wav, 0.0
        if cleaning != "off":
            result = engine.clean_audio_wav(raw_wav, clean_wav, cleaning)
            if result["success"]:
                speech_wav = clean_wav
                delay = measure_delay(raw, engine.load_wav_pcm16_mono(clean_wav))
            else:
                print(f"[WARN] Không lọc được ồn, dùng âm thanh gốc: {result.get('error')}", file=sys.stderr)
        segments, info = engine.transcribe_audio(
            speech_wav, model_size=model, language=language.split("-")[0], accent=accent,
        )
    detected = info.language
    if correct:
        # Ollama lỗi thì engine cảnh báo và giữ nguyên lời đã nhận diện.
        engine.correct_or_keep_transcript(
            segments, detected, topic=topic, threshold=REVIEW_THRESHOLD, enabled=True,
        )
    words = build_words(segments, detected, duration, delay)
    document = build_document(source.name, duration, words, suggest_cuts(raw, words, duration))
    validate(document)
    return document


def write_json(document, output):
    """Ghi qua file tạm để không bao giờ để lại file dở dang."""
    handle, temporary = tempfile.mkstemp(dir=output.parent, suffix=".tmp")
    try:
        with os.fdopen(handle, "w", encoding="utf-8", newline="\n") as file:
            json.dump(document, file, ensure_ascii=False, indent=2, allow_nan=False)
            file.write("\n")
        os.replace(temporary, output)
    except BaseException:
        os.unlink(temporary)
        raise


def main(argv=None):
    parser = argparse.ArgumentParser(description="Xuất kết quả phân tích theo docs/CONTRACT.md")
    parser.add_argument("-i", "--input", required=True, type=Path, help="Video hoặc âm thanh gốc")
    parser.add_argument("-o", "--output", required=True, type=Path, help="File JSON kết quả")
    parser.add_argument("--model", default="base", choices=["tiny", "base", "small"])
    parser.add_argument("--language", default="auto", choices=["auto", "vi", "en", "en-US", "en-GB"])
    parser.add_argument("--audio-cleaning", default="light", choices=["off", "light", "strong"])
    parser.add_argument("--context-correction", action="store_true", help="Sửa từ kém tin cậy bằng Ollama trên máy")
    parser.add_argument("--topic", default="", help="Chủ đề video, dùng khi sửa bằng Ollama")
    args = parser.parse_args(argv)
    try:
        if not args.input.is_file():
            raise FileNotFoundError(f"Không tìm thấy file: {args.input}")
        if args.output.suffix.lower() != ".json" or args.output.resolve() == args.input.resolve():
            raise ValueError("File kết quả phải có đuôi .json và khác file đầu vào")
        document = analyze(
            args.input, args.model, args.language, args.audio_cleaning, args.context_correction, args.topic,
        )
        write_json(document, args.output)
    except Exception as error:
        print(f"[ERROR] {error}", file=sys.stderr)
        return 1
    print(f"Đã ghi {args.output}: {len(document['words'])} từ, {len(document['edit_suggestions'])} đề xuất")
    return 0


if __name__ == "__main__":
    sys.exit(main())
