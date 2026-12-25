"""Kiểm tra dữ liệu theo docs/CONTRACT.md, phiên bản 1.0."""

import math
import unicodedata

SCHEMA_VERSION = "1.0"
REVIEW_THRESHOLD = 0.65


class ContractError(ValueError):
    pass


def _check(condition, message):
    if not condition:
        raise ContractError(message)


def _fields(item, names, where):
    _check(isinstance(item, dict), f"{where}: phải là object")
    missing = [name for name in names if name not in item]
    _check(not missing, f"{where}: thiếu trường {', '.join(missing)}")


def _text(value, where, allow_empty=False):
    _check(isinstance(value, str) and (allow_empty or value), f"{where}: phải là chuỗi hợp lệ")
    _check(unicodedata.is_normalized("NFC", value), f"{where}: phải ở dạng Unicode NFC")


def _number(value, where):
    _check(
        isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value),
        f"{where}: phải là số",
    )


def _confidence(value, where):
    _number(value, where)
    _check(0 <= value <= 1, f"{where}: phải từ 0 đến 1")


def _timed_items(items, names, duration, where):
    _check(isinstance(items, list), f"{where}: phải là mảng")
    previous = 0
    for index, item in enumerate(items):
        label = f"{where}[{index}]"
        _fields(item, names, label)
        _text(item["id"], f"{label}.id")
        _confidence(item["confidence"], f"{label}.confidence")
        for name in ("start", "end"):
            _number(item[name], f"{label}.{name}")
            _check(round(item[name], 3) == item[name], f"{label}.{name}: quá 3 chữ số thập phân")
        _check(0 <= item["start"] < item["end"] <= duration, f"{label}: khoảng thời gian không hợp lệ")
        _check(item["start"] >= previous, f"{label}: chưa sắp theo start")
        previous = item["start"]


def validate(document, reviewed=False):
    """Báo ContractError nếu document sai hợp đồng.

    reviewed=True: file đã có người duyệt, nên từ khó hoặc từ đã sửa được phép tắt needs_review.
    """
    _fields(document, ("schema_version", "source", "words", "edit_suggestions"), "gốc")
    _check(document["schema_version"] == SCHEMA_VERSION, "schema_version không được hỗ trợ")
    source = document["source"]
    _fields(source, ("file", "duration"), "source")
    _text(source["file"], "source.file")
    _check(not set("/\\") & set(source["file"]), "source.file: không được kèm đường dẫn")
    _number(source["duration"], "source.duration")
    _check(source["duration"] > 0, "source.duration: phải lớn hơn 0")

    words, suggestions = document["words"], document["edit_suggestions"]
    _timed_items(words, (
        "id", "heard_text", "intended_text", "candidates", "confidence",
        "start", "end", "speaker", "needs_review",
    ), source["duration"], "words")
    _timed_items(
        suggestions, ("id", "type", "start", "end", "reason", "confidence"),
        source["duration"], "edit_suggestions",
    )
    ids = [item["id"] for item in words + suggestions]
    _check(len(ids) == len(set(ids)), "id bị trùng")

    for word in words:
        where = word["id"]
        _text(word["heard_text"], f"{where}.heard_text")
        _text(word["intended_text"], f"{where}.intended_text", allow_empty=True)
        if word["speaker"] is not None:
            _text(word["speaker"], f"{where}.speaker")
        _check(isinstance(word["needs_review"], bool), f"{where}.needs_review: phải là boolean")
        must_review = word["confidence"] < REVIEW_THRESHOLD or word["intended_text"] != word["heard_text"]
        _check(reviewed or word["needs_review"] or not must_review, f"{where}: phải bật needs_review")
        _check(isinstance(word["candidates"], list), f"{where}.candidates: phải là mảng")
        for candidate in word["candidates"]:
            _fields(candidate, ("text", "confidence"), f"{where}.candidates")
            _text(candidate["text"], f"{where}.candidates.text")
            _check(candidate["text"] != word["heard_text"], f"{where}: candidate trùng heard_text")
            if candidate["confidence"] is not None:
                _confidence(candidate["confidence"], f"{where}.candidates.confidence")

    for item in suggestions:
        where = item["id"]
        _check(item["type"] in ("cut", "keep", "highlight"), f"{where}.type: không hợp lệ")
        _text(item["reason"], f"{where}.reason")
        if item["type"] == "cut":
            for word in words:
                outside = word["end"] <= item["start"] or word["start"] >= item["end"]
                inside = item["start"] <= word["start"] and word["end"] <= item["end"]
                _check(outside or inside, f"{where}: cắt ngang từ {word['id']}")
