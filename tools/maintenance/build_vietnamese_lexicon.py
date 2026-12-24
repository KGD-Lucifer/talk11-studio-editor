# -*- coding: utf-8 -*-
"""Build a compact Vietnamese lexicon from Kaikki/Wiktionary JSONL."""

import json
import unicodedata
from collections import defaultdict
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "03_ASSETS" / "Vietnamese_Language_Data" / "kaikki_vietnamese.jsonl"
OUTPUT = ROOT / "03_ASSETS" / "Vietnamese_Language_Data"


def normalize(text):
    if not isinstance(text, str):
        return ""
    return unicodedata.normalize("NFC", " ".join(text.strip().split()))


def main():
    by_word = defaultdict(lambda: {"pos": set(), "glosses": set(), "forms": set()})
    line_count = 0
    entry_count = 0

    with SOURCE.open("r", encoding="utf-8") as source:
        for line in source:
            line_count += 1
            try:
                entry = json.loads(line)
            except json.JSONDecodeError:
                continue
            if entry.get("lang_code") != "vi":
                continue

            entry_count += 1
            word = normalize(entry.get("word", ""))
            if not word:
                continue
            record = by_word[word]
            if entry.get("pos"):
                record["pos"].add(entry["pos"])

            for form in entry.get("forms", []) or []:
                form_text = normalize(form.get("form", "") if isinstance(form, dict) else "")
                if form_text:
                    record["forms"].add(form_text)

            for sense in entry.get("senses", []) or []:
                for gloss in sense.get("glosses", []) or []:
                    gloss = normalize(gloss)
                    if gloss:
                        record["glosses"].add(gloss)

    lexicon = []
    for word in sorted(by_word, key=lambda item: (item.count(" "), item.lower(), item)):
        record = by_word[word]
        lexicon.append({
            "word": word,
            "pos": sorted(record["pos"]),
            "forms": sorted(record["forms"]),
            "glosses": sorted(record["glosses"]),
        })

    lexicon_path = OUTPUT / "vietnamese_lexicon.json"
    compact_words_path = OUTPUT / "vietnamese_words.txt"
    phrase_path = OUTPUT / "vietnamese_phrases.txt"

    lexicon_path.write_text(
        json.dumps({
            "language": "vi",
            "source": "Kaikki.org Vietnamese Wiktionary extraction",
            "source_url": "https://kaikki.org/dictionary/Vietnamese/",
            "license": "Content under Wiktionary licenses; verify at https://creativecommons.org/licenses/by-sa/4.0/",
            "entry_count": len(lexicon),
            "entries": lexicon,
        }, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    words = sorted({normalize(item["word"]) for item in lexicon if " " not in normalize(item["word"])})
    phrases = sorted({normalize(item["word"]) for item in lexicon if " " in normalize(item["word"])})
    compact_words_path.write_text("\n".join(words) + "\n", encoding="utf-8")
    phrase_path.write_text("\n".join(phrases) + "\n", encoding="utf-8")

    print(json.dumps({
        "source_lines": line_count,
        "vi_entries": entry_count,
        "unique_words_and_phrases": len(lexicon),
        "single_words": len(words),
        "phrases": len(phrases),
        "lexicon": str(lexicon_path),
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
