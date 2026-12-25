"""Nhận xét khích lệ cho bé, tính từ file phân tích đã duyệt.

Độ rõ dựa trên mức máy nghe chắc từng từ, nên còn phụ thuộc micro và tiếng ồn.
Đây là gợi ý luyện tập, không phải bài chấm phát âm.
"""

import re
import statistics

MIN_WORDS = 5
LONG_PAUSE_SEC = 1.0
PRACTICE_BELOW = 0.8
MIN_REAL_WORD_SEC = 0.02
FILLERS = {"ờ", "ờm", "ừm", "ưm", "uh", "um", "uhm", "erm"}

CLARITY = {
    3: ("Rất rõ", "Bé nói rất rõ, nghe được từng từ!"),
    2: ("Khá rõ", "Bé nói khá rõ, phần lớn các từ đều dễ nghe."),
    1: ("Đang tiến bộ", "Bé đã mạnh dạn nói trước ống kính. Lần tới bé mở miệng to hơn một chút nhé."),
}
FLUENCY = {
    3: ("Rất trôi chảy", "Bé nói liền mạch như một BTV thực thụ."),
    2: ("Khá trôi chảy", "Bé giữ nhịp tốt, chỉ ngập ngừng đôi chỗ."),
    1: ("Đang tiến bộ", "Bé tập đọc thuộc từng câu ngắn, nhịp nói sẽ mượt hơn nữa."),
}


def _core(text):
    return re.sub(r"[^\w\s'’-]", "", text).strip()


def _rating(stars, table):
    label, comment = table[stars]
    return {"stars": stars, "label": label, "comment": comment}


def build_feedback(document):
    """Trả None nếu còn từ chưa duyệt hoặc quá ít lời để nhận xét."""
    words = document["words"]
    if any(word["needs_review"] for word in words):
        return None
    fillers = [w for w in words if not w["intended_text"] and _core(w["heard_text"]).casefold() in FILLERS]
    spoken = [
        w for w in words
        if _core(w["intended_text"]) and w["end"] - w["start"] >= MIN_REAL_WORD_SEC
    ]
    if len(spoken) < MIN_WORDS:
        return None

    heard = statistics.fmean(word["confidence"] for word in spoken)
    clarity = 3 if heard >= 0.88 else 2 if heard >= 0.7 else 1

    pauses = sum(
        after["start"] - before["end"] > LONG_PAUSE_SEC
        # Nghỉ sau khi hết câu là nhịp nói bình thường.
        and not before["intended_text"].endswith((".", "!", "?", "…"))
        for before, after in zip(spoken, spoken[1:])
    )
    stumbles = (len(fillers) + pauses) / len(spoken)
    fluency = 3 if stumbles <= 0.05 else 2 if stumbles <= 0.15 else 1

    practice = []
    for word in sorted(spoken, key=lambda item: item["confidence"]):
        text = _core(word["intended_text"])
        if word["confidence"] >= PRACTICE_BELOW or len(practice) == 2:
            break
        # Mô hình tiếng Việt luôn nghe từ viết tắt kém chắc, không phải do bé đọc sai.
        if len(text) > 1 and not text.isupper() and text.casefold() not in {item.casefold() for item in practice}:
            practice.append(text)
    return {
        "clarity": _rating(clarity, CLARITY),
        "fluency": _rating(fluency, FLUENCY),
        "practice_words": practice,
    }


def to_text(feedback):
    lines = [
        f"{title}: {'★' * item['stars']}{'☆' * (3 - item['stars'])} {item['label']}\n{item['comment']}"
        for title, item in (("Độ rõ", feedback["clarity"]), ("Độ trôi chảy", feedback["fluency"]))
    ]
    if feedback["practice_words"]:
        words = " và ".join(f"“{word}”" for word in feedback["practice_words"])
        lines.append(f"Từ luyện thêm: {words}. Bé đọc chậm 3 lần, rồi đọc lại cả câu nhé!")
    return "\n\n".join(lines) + "\n"
