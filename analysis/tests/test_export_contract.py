import copy
import json
import os
import subprocess
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import numpy as np

import talk11_ai_engine as engine
from analysis import export_contract as ec
from analysis.contract import ContractError, validate

ROOT = Path(__file__).resolve().parents[2]
RATE = ec.SAMPLE_RATE


def engine_word(text, start, end, probability=0.9, corrected=None):
    return {
        "word": corrected or text,
        "original_word": text,
        "corrected_word": corrected or text,
        "was_corrected": corrected is not None,
        "start": start,
        "end": end,
        "probability": probability,
    }


def build(words, language="und", duration=10.0, delay=0.0):
    return ec.build_words([{"words": words}], language, duration, delay)


class ValidateTests(unittest.TestCase):
    def setUp(self):
        self.sample = json.loads((ROOT / "docs/contract.sample.json").read_text(encoding="utf-8"))

    def test_sample_is_valid(self):
        validate(self.sample)

    def test_invalid_documents_are_rejected(self):
        def change(path, value):
            document = copy.deepcopy(self.sample)
            target = document
            for key in path[:-1]:
                target = target[key]
            target[path[-1]] = value
            return document

        cases = {
            "version": change(["schema_version"], "2.0"),
            "path in file": change(["source", "file"], "a/b.mp4"),
            "past the end": change(["words", 12, "end"], 99),
            "empty span": change(["words", 0, "end"], 0.62),
            "unsorted": change(["words", 0, "start"], 0.83) | {"words": self.sample["words"][::-1]},
            "duplicate id": change(["words", 1, "id"], "w0001"),
            "confidence": change(["words", 0, "confidence"], 1.2),
            "nan": change(["words", 0, "confidence"], float("nan")),
            "review flag": change(["words", 8, "needs_review"], False),
            "type": change(["edit_suggestions", 0, "type"], "trim"),
            "cut through word": change(["edit_suggestions", 0, "start"], 1.5),
        }
        missing = copy.deepcopy(self.sample)
        del missing["words"][0]["speaker"]
        cases["missing field"] = missing
        for name, document in cases.items():
            with self.subTest(name), self.assertRaises(ContractError):
                validate(document)


class WordTests(unittest.TestCase):
    def test_unchanged_word(self):
        self.assertEqual(build([engine_word("chào", 1.0, 1.5)])[0], {
            "id": "w0001", "heard_text": "chào", "intended_text": "chào", "candidates": [],
            "confidence": 0.9, "start": 1.0, "end": 1.5, "speaker": None, "needs_review": False,
        })

    def test_correction_keeps_heard_text_and_needs_review(self):
        word = build([engine_word("chời", 1, 2, 0.8, corrected="trời")])[0]
        self.assertEqual((word["heard_text"], word["intended_text"]), ("chời", "trời"))
        self.assertEqual(word["candidates"], [{"text": "trời", "confidence": None}])
        self.assertTrue(word["needs_review"])

    def test_dictionary_correction_reaches_intended_text(self):
        with patch.object(engine, "polish_vietnamese_transcript", return_value="nghiêng"):
            word = build([engine_word("nghiênq", 1, 2)], language="vi")[0]
        self.assertEqual(word["intended_text"], "nghiêng")
        self.assertTrue(word["needs_review"])

    def test_low_confidence_needs_review(self):
        self.assertTrue(build([engine_word("a", 1, 2, 0.64)])[0]["needs_review"])
        self.assertFalse(build([engine_word("a", 1, 2, 0.65)])[0]["needs_review"])

    def test_word_without_real_duration_needs_review(self):
        self.assertTrue(build([engine_word("thống", 7.6, 7.6, 0.89)])[0]["needs_review"])

    def test_numpy_numbers_from_engine_are_accepted(self):
        word = engine_word("a", np.float64(1), np.float64(1), np.float64(0.9))
        document = ec.build_document("a.mp4", 10.0, build([word], delay=0.1), [])
        validate(document)
        json.dumps(document)

    def test_filler_is_hidden_only_in_its_language(self):
        self.assertEqual(build([engine_word("ờ,", 1, 2)], language="vi")[0]["intended_text"], "")
        self.assertEqual(build([engine_word("um", 1, 2)], language="en")[0]["intended_text"], "")
        self.assertEqual(build([engine_word("um", 1, 2)], language="vi")[0]["intended_text"], "um")

    def test_times_are_compensated_sorted_and_inside_video(self):
        words = build([
            engine_word("c", 9.9, 10.4), engine_word("a", 0.05, 0.1), engine_word("b", 5, 5),
            engine_word("d", 11, 12),
        ], delay=0.12)
        self.assertEqual([w["heard_text"] for w in words], ["a", "b", "c", "d"])
        self.assertEqual([w["id"] for w in words], ["w0001", "w0002", "w0003", "w0004"])
        self.assertEqual(words[2]["start"], 9.78)
        validate(ec.build_document("a.mp4", 10.0, words, []))


class CutTests(unittest.TestCase):
    def setUp(self):
        time = np.arange(6 * RATE) / RATE
        self.audio = np.where((time < 2) | (time >= 4), 0.3 * np.sin(2 * np.pi * 220 * time), 0).astype(np.float32)
        self.words = build([engine_word("a", 0.5, 1.9), engine_word("b", 4.1, 5.5)], duration=6)

    def test_silence_becomes_cut(self):
        cuts = ec.suggest_cuts(self.audio, self.words, 6.0)
        self.assertEqual(len(cuts), 1)
        self.assertAlmostEqual(cuts[0]["start"], 2.25, delta=0.05)
        self.assertAlmostEqual(cuts[0]["end"], 3.78, delta=0.05)
        validate(ec.build_document("a.mp4", 6.0, self.words, cuts))

    def test_quiet_word_is_never_cut(self):
        words = build([engine_word("a", 0.5, 1.9), engine_word("nhỏ", 2.9, 3.1)], duration=6)
        cuts = ec.suggest_cuts(self.audio, words, 6.0)
        self.assertTrue(cuts)
        for cut in cuts:
            self.assertTrue(cut["end"] <= 2.9 or cut["start"] >= 3.1)

    def test_no_speech_means_no_cuts(self):
        self.assertEqual(ec.suggest_cuts(self.audio, [], 6.0), [])


class AudioTimingTests(unittest.TestCase):
    def test_delay_measurement(self):
        raw = np.random.default_rng(1).normal(0, 0.1, RATE * 5).astype(np.float32)
        delayed = np.concatenate([np.zeros(1936, np.float32), raw])[: len(raw)]
        self.assertAlmostEqual(ec.measure_delay(raw, delayed), 0.121, places=3)
        self.assertEqual(ec.measure_delay(raw, raw), 0)
        self.assertEqual(ec.measure_delay(np.zeros(RATE), np.zeros(RATE)), 0)

    def test_late_audio_stream_keeps_video_time(self):
        with tempfile.TemporaryDirectory() as folder:
            video, wav = Path(folder, "late.mkv"), Path(folder, "out.wav")
            subprocess.run([
                engine.get_ffmpeg_bin(), "-v", "error", "-f", "lavfi", "-i", "color=s=64x64:d=4:r=25",
                "-itsoffset", "1.5", "-f", "lavfi", "-i", "sine=d=2", "-c:v", "libx264", "-c:a", "aac", str(video),
            ], check=True)
            ec.extract_audio(video, wav)
            audio = engine.load_wav_pcm16_mono(str(wav))
            self.assertAlmostEqual(int(np.argmax(np.abs(audio) > 0.02)) / RATE, 1.5, delta=0.05)
            self.assertAlmostEqual(ec.probe_duration(video), 4.0, delta=0.05)


class OllamaTests(unittest.TestCase):
    """Chạy qua HTTP thật với một Ollama giả lập, không cần cài model."""

    def analyze(self, status, reply):
        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *_):
                pass

            def do_POST(self):
                self.rfile.read(int(self.headers["Content-Length"]))
                body = json.dumps({"message": {"content": json.dumps(reply)}}).encode()
                self.send_response(status)
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

        server = HTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        words = [engine_word("bầu", 1, 1.4), engine_word("chời", 1.4, 1.8, 0.4)]
        for word in words:
            word["surface"] = " " + word["word"]
        segments = [{"text": "Bầu chời", "original_text": "Bầu chời", "words": words}]
        environment = {
            "TALK11_OLLAMA_MODEL": "gia-lap",
            "TALK11_OLLAMA_URL": f"http://127.0.0.1:{server.server_port}",
        }
        try:
            with patch.dict(os.environ, environment), patch.object(
                engine, "transcribe_audio", return_value=(segments, SimpleNamespace(language="vi"))
            ):
                return ec.analyze(ROOT / "tests/fixtures/audio/jfk.wav", cleaning="off", correct=True)["words"]
        finally:
            server.shutdown()
            server.server_close()

    def test_correction_is_exported(self):
        word = self.analyze(200, {"corrections": [{"index": 1, "replacement": "trời"}]})[1]
        self.assertEqual((word["heard_text"], word["intended_text"]), ("chời", "trời"))
        self.assertTrue(word["needs_review"])

    def test_failure_keeps_transcript(self):
        words = self.analyze(500, {})
        self.assertEqual([word["heard_text"] for word in words], ["bầu", "chời"])
        self.assertTrue(words[1]["needs_review"])


class CliTests(unittest.TestCase):
    def test_failure_leaves_existing_output_untouched(self):
        with tempfile.TemporaryDirectory() as folder:
            output = Path(folder, "out.json")
            output.write_text("cũ", encoding="utf-8")
            with patch.object(engine, "transcribe_audio", side_effect=RuntimeError("hỏng")):
                code = ec.main(["-i", str(ROOT / "tests/fixtures/audio/jfk.wav"), "-o", str(output)])
            self.assertEqual(code, 1)
            self.assertEqual(output.read_text(encoding="utf-8"), "cũ")
            self.assertEqual(len(list(Path(folder).iterdir())), 1)

    def test_success_writes_valid_file(self):
        segments = [{"words": [engine_word("country", 1.0, 1.5)]}]
        info = SimpleNamespace(language="en")
        with tempfile.TemporaryDirectory() as folder:
            output = Path(folder, "out.json")
            with patch.object(engine, "transcribe_audio", return_value=(segments, info)):
                code = ec.main(["-i", str(ROOT / "tests/fixtures/audio/jfk.wav"), "-o", str(output),
                                "--audio-cleaning", "off"])
            self.assertEqual(code, 0)
            document = json.loads(output.read_text(encoding="utf-8"))
            validate(document)
            self.assertEqual(document["source"], {"file": "jfk.wav", "duration": 11.0})

    def test_refuses_to_overwrite_source(self):
        source = str(ROOT / "tests/fixtures/audio/jfk.wav")
        self.assertEqual(ec.main(["-i", source, "-o", source]), 1)


if __name__ == "__main__":
    unittest.main()
