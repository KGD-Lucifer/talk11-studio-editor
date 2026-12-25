import http.client
import json
import tempfile
import threading
import unittest
from pathlib import Path
from urllib.parse import urlsplit

from analysis import feedback, review, subtitles
from analysis.contract import ContractError

SAMPLE = Path(__file__).resolve().parents[2] / "docs/contract.sample.json"


def sample():
    return json.loads(SAMPLE.read_text(encoding="utf-8"))


def document(*items, duration=60.0):
    """items: (chữ, bắt đầu, kết thúc[, confidence[, chữ nghe được]])"""
    words = []
    for index, (text, start, end, *rest) in enumerate(items, 1):
        words.append({
            "id": f"w{index}", "heard_text": rest[1] if len(rest) > 1 else text or "ờ", "intended_text": text,
            "candidates": [], "confidence": rest[0] if rest else 0.95, "start": start, "end": end,
            "speaker": None, "needs_review": False,
        })
    return {"schema_version": "1.0", "source": {"file": "a.mp4", "duration": duration},
            "words": words, "edit_suggestions": []}


class SubtitleTests(unittest.TestCase):
    def test_sample_becomes_sentences_without_filler(self):
        cues = subtitles.build_cues(sample())
        self.assertEqual([cue["text"] for cue in cues],
                         ["Xin chào các bạn.", "Vì sao bầu trời màu xanh?", "Mình biết!"])

    def test_srt_format(self):
        text = subtitles.to_srt(document(("Chào.", 3661.5, 3662.75), duration=4000))
        self.assertEqual(text, "1\n01:01:01,500 --> 01:01:02,750\nChào.\n")

    def test_breaks_and_never_overlaps(self):
        many = [(f"từ{i}", round(i * 0.3, 3), round(i * 0.3 + 0.3, 3)) for i in range(60)]
        collapsed = [("a.", 20.0, 20.01), ("b.", 20.0, 20.01), ("c.", 20.0, 20.01), ("d", 20.02, 20.2)]
        cues = subtitles.build_cues(document(*many, *collapsed))
        for cue in cues:
            self.assertGreater(cue["end"], cue["start"])
            self.assertLessEqual(len(cue["text"]), subtitles.MAX_CHARS)
        for before, after in zip(cues, cues[1:]):
            self.assertLessEqual(before["end"], after["start"])
        self.assertEqual(" ".join(cue["text"] for cue in cues).split(), [w[0] for w in many + collapsed])

    def test_cli_blocks_unreviewed_words(self):
        with tempfile.TemporaryDirectory() as folder:
            output = Path(folder, "a.srt")
            self.assertEqual(subtitles.main([str(SAMPLE), "-o", str(output)]), 1)
            self.assertFalse(output.exists())
            self.assertEqual(subtitles.main([str(SAMPLE), "-o", str(output), "--allow-unreviewed"]), 0)
            self.assertIn("bầu trời", output.read_text(encoding="utf-8"))


class FeedbackTests(unittest.TestCase):
    def test_clear_and_fluent(self):
        result = feedback.build_feedback(document(*[(f"từ{i}", i, i + 0.9) for i in range(10)]))
        self.assertEqual((result["clarity"]["stars"], result["fluency"]["stars"]), (3, 3))
        self.assertEqual(result["practice_words"], [])
        self.assertNotIn("Từ luyện thêm", feedback.to_text(result))

    def test_hesitation_lowers_only_fluency(self):
        words = [(f"từ{i}", i * 3, i * 3 + 0.9) for i in range(6)] + [("", 18, 18.5)]
        result = feedback.build_feedback(document(*words))
        self.assertEqual((result["clarity"]["stars"], result["fluency"]["stars"]), (3, 1))

    def test_pause_between_sentences_is_normal(self):
        result = feedback.build_feedback(document(*[(f"từ{i}.", i * 3, i * 3 + 0.9) for i in range(6)]))
        self.assertEqual(result["fluency"]["stars"], 3)

    def test_at_most_two_practice_words_from_intended_text(self):
        words = [(f"từ{i}", i, i + 0.9) for i in range(5)]
        words += [("Trời,", 5, 5.9, 0.4, "chời"), ("trời", 6, 6.9, 0.45), ("nghiêng", 7, 7.9, 0.5), ("xanh", 8, 8.9, 0.6)]
        self.assertEqual(feedback.build_feedback(document(*words))["practice_words"], ["Trời", "nghiêng"])

    def test_acronym_is_not_a_practice_word(self):
        words = [(f"từ{i}", i, i + 0.9) for i in range(5)] + [("IELTS", 5, 5.9, 0.4, "ai eo")]
        self.assertEqual(feedback.build_feedback(document(*words))["practice_words"], [])

    def test_hidden_and_invented_words_do_not_count(self):
        words = [(f"từ{i}", i, i + 0.9) for i in range(6)]
        words += [("", 6, 6.5, 0.1, "bịa"), ("bịa", 7, 7.01, 0.1)]
        result = feedback.build_feedback(document(*words))
        self.assertEqual((result["clarity"]["stars"], result["fluency"]["stars"], result["practice_words"]), (3, 3, []))

    def test_needs_review_or_too_short_gives_nothing(self):
        self.assertIsNone(feedback.build_feedback(sample()))
        self.assertIsNone(feedback.build_feedback(document(("chào", 0, 1))))


class ReviewServerTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)
        self.source = self.folder / "bai.json"
        self.source.write_bytes(SAMPLE.read_bytes())
        self.video = self.folder / "bai.mp4"
        self.video.write_bytes(bytes(range(100)))
        self.server, url = review.make_server(self.source, self.video)
        self.query = "?" + urlsplit(url).query
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)

    def request(self, method, path, body=None, headers=None):
        connection = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=10)
        try:
            connection.request(method, path, body, headers or {})
            response = connection.getresponse()
            return response.status, response.read(), response
        finally:
            connection.close()

    def decisions(self, **changes):
        return [
            {"id": w["id"], "intended_text": w["intended_text"], "needs_review": False} | changes.get(w["id"], {})
            for w in sample()["words"]
        ]

    def save(self, decisions):
        status, body, _ = self.request("POST", "/save" + self.query, json.dumps(decisions))
        return status, json.loads(body)

    def test_full_review_writes_all_files_and_keeps_original(self):
        status, result = self.save(self.decisions(w0009={"intended_text": " giời "}))
        self.assertEqual((status, result["pending"]), (200, 0))
        self.assertEqual(result["files"], ["bai.reviewed.json", "bai.reviewed.srt", "bai.nhan_xet.txt"])
        self.assertIn("bầu giời", (self.folder / "bai.reviewed.srt").read_text(encoding="utf-8"))
        self.assertEqual(self.source.read_bytes(), SAMPLE.read_bytes())
        reviewed = review.load(self.folder / "bai.reviewed.json")
        self.assertEqual(reviewed["words"][8]["heard_text"], "chời")

    def test_partial_review_is_kept_but_not_exported(self):
        status, result = self.save(self.decisions(w0009={"needs_review": True}))
        self.assertEqual((status, result["pending"], result["files"]), (200, 1, ["bai.reviewed.json"]))
        current = json.loads(self.request("GET", "/data" + self.query)[1])["current"]
        self.assertEqual([w["id"] for w in current["words"] if w["needs_review"]], ["w0009"])

    def test_bad_decisions_change_nothing(self):
        for bad in ([], {}, self.decisions()[::-1], self.decisions(w0001={"needs_review": "no"}),
                    self.decisions(w0001={"intended_text": None})):
            self.assertEqual(self.save(bad)[0], 400)
        self.assertEqual(len(list(self.folder.iterdir())), 2)

    def test_other_pages_are_refused(self):
        self.assertEqual(self.request("GET", "/data")[0], 403)
        self.assertEqual(self.request("GET", "/data?token=sai")[0], 403)
        self.assertEqual(self.request("GET", "/data" + self.query, headers={"Host": "evil.example"})[0], 403)

    def test_video_ranges(self):
        status, body, response = self.request("GET", "/video" + self.query, headers={"Range": "bytes=10-19"})
        self.assertEqual((status, body), (206, bytes(range(10, 20))))
        self.assertEqual(response.getheader("Content-Range"), "bytes 10-19/100")
        self.assertEqual(self.request("GET", "/video" + self.query)[1], bytes(range(100)))
        self.assertEqual(self.request("GET", "/video" + self.query, headers={"Range": "bytes=200-"})[0], 416)

    def test_progress_from_another_analysis_is_refused(self):
        other = sample()
        other["words"][0]["heard_text"] = "Khác"
        path = review.reviewed_path(self.source)
        path.write_text(json.dumps(other), encoding="utf-8")
        with self.assertRaises(ValueError):
            review.load_progress(sample(), path)

    def test_changing_text_requires_known_words(self):
        with self.assertRaises(ContractError):
            review.apply_decisions(sample(), [{"id": "x"}] * len(sample()["words"]))


if __name__ == "__main__":
    unittest.main()
