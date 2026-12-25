"""Gom từ trong file phân tích thành câu phụ đề và xuất SRT, thời gian theo video gốc.

    python -m analysis.subtitles KET_QUA.reviewed.json -o PHU_DE.srt
"""

import argparse
import json
import os
import sys
import tempfile
from pathlib import Path

from analysis.contract import validate

MAX_CHARS = 42
MAX_CUE_SEC = 6.0
PAUSE_SEC = 0.6
MIN_CUE_SEC = 0.8
SENTENCE_END = (".", "!", "?", "…")


def build_cues(document):
    """Danh sách {start, end, text}, không chồng nhau, bỏ các từ đã ẩn."""
    cues = []
    for word in document["words"]:
        text = word["intended_text"].strip()
        if not text:
            continue
        cue = cues[-1] if cues else None
        starts_new = cue is None or (
            word["start"] > cue["start"]
            and (
                cue["text"].endswith(SENTENCE_END)
                or word["start"] - cue["end"] > PAUSE_SEC
                or len(cue["text"]) + 1 + len(text) > MAX_CHARS
                or word["end"] - cue["start"] > MAX_CUE_SEC
            )
        )
        if starts_new:
            cues.append({"start": word["start"], "end": word["end"], "text": text})
        else:
            cue["text"] += f" {text}"
            cue["end"] = max(cue["end"], word["end"])
    for index, cue in enumerate(cues):
        limit = cues[index + 1]["start"] if index + 1 < len(cues) else document["source"]["duration"]
        # Câu quá ngắn được giữ lâu hơn cho kịp đọc, nhưng không lấn câu sau.
        cue["end"] = round(min(max(cue["end"], cue["start"] + MIN_CUE_SEC), limit), 3)
    return cues


def _srt_time(seconds):
    total = round(seconds * 1000)
    return f"{total // 3600000:02d}:{total // 60000 % 60:02d}:{total // 1000 % 60:02d},{total % 1000:03d}"


def to_srt(document):
    return "\n".join(
        f"{index}\n{_srt_time(cue['start'])} --> {_srt_time(cue['end'])}\n{cue['text']}\n"
        for index, cue in enumerate(build_cues(document), 1)
    )


def write_text(text, output):
    """Ghi qua file tạm để không bao giờ để lại file dở dang."""
    output = Path(output)
    handle, temporary = tempfile.mkstemp(dir=output.parent, suffix=".tmp")
    try:
        with os.fdopen(handle, "w", encoding="utf-8", newline="\n") as file:
            file.write(text)
        os.replace(temporary, output)
    except BaseException:
        os.unlink(temporary)
        raise


def pending_count(document):
    return sum(word["needs_review"] for word in document["words"])


def main(argv=None):
    parser = argparse.ArgumentParser(description="Xuất SRT từ file phân tích")
    parser.add_argument("input", type=Path, help="File JSON theo docs/CONTRACT.md")
    parser.add_argument("-o", "--output", type=Path, required=True, help="File .srt kết quả")
    parser.add_argument("--allow-unreviewed", action="store_true", help="Xuất dù còn từ chưa duyệt")
    args = parser.parse_args(argv)
    try:
        if args.output.suffix.lower() != ".srt":
            raise ValueError("File kết quả phải có đuôi .srt")
        document = json.loads(args.input.read_text(encoding="utf-8"))
        validate(document, reviewed=True)
        pending = pending_count(document)
        if pending and not args.allow_unreviewed:
            raise ValueError(f"Còn {pending} từ chưa duyệt. Duyệt bằng analysis.review hoặc thêm --allow-unreviewed")
        text = to_srt(document)
        if not text:
            raise ValueError("Không có lời nào để làm phụ đề")
        write_text(text, args.output)
    except (OSError, ValueError) as error:
        print(f"[ERROR] {error}", file=sys.stderr)
        return 1
    print(f"Đã ghi {args.output}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
