import sys
import unittest
import tempfile
import json
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import talk11_ai_engine


class TranscriptionTests(unittest.TestCase):
    def test_explicit_vietnamese_uses_phowhisper_model(self):
        whisper_segment = SimpleNamespace(
            text="  Bạn  ",
            start=1.0,
            end=1.5,
            words=[
                SimpleNamespace(word=" Bạn", start=1.0, end=1.5, probability=0.72),
            ],
        )
        whisper_info = SimpleNamespace(language="vi", language_probability=0.99)
        model = SimpleNamespace(
            transcribe=unittest.mock.Mock(return_value=([whisper_segment], whisper_info)),
        )

        with patch("faster_whisper.WhisperModel", return_value=model) as model_factory, patch.object(
            talk11_ai_engine, "load_wav_pcm16_mono", return_value=np.zeros(16000)
        ):
            segments, info = talk11_ai_engine.transcribe_audio(
                "audio.wav",
                model_size="small",
                language="vi",
            )

        model_factory.assert_called_once_with(
            "mad1999/pho-whisper-small-ct2",
            device="cpu",
            compute_type="int8",
        )
        self.assertEqual(segments[0]["confidence"], 0.72)
        self.assertEqual(segments[0]["words"][0]["probability"], 0.72)
        self.assertEqual(info.asr_engine, "PhoWhisper")

    def test_clean_audio_strong_creates_enhanced_sample(self):
        fixture = Path(__file__).resolve().parent / "fixtures" / "audio" / "jfk.wav"
        if not fixture.is_file():
            self.skipTest("Không có file âm thanh mẫu jfk.wav")
        with tempfile.TemporaryDirectory() as temp_dir:
            output = Path(temp_dir) / "jfk_strong_clean.wav"
            result = talk11_ai_engine.clean_audio_wav(str(fixture), str(output), "strong")
            self.assertTrue(result["success"], result.get("error"))
            self.assertIn("dialoguenhance", result["filter"])
            self.assertGreater(output.stat().st_size, 1024)

    def test_clean_audio_light_creates_normalized_sample(self):
        fixture = Path(__file__).resolve().parent / "fixtures" / "audio" / "jfk.wav"
        if not fixture.is_file():
            self.skipTest("Không có file âm thanh mẫu jfk.wav")
        with tempfile.TemporaryDirectory() as temp_dir:
            output = Path(temp_dir) / "jfk_clean.wav"
            result = talk11_ai_engine.clean_audio_wav(str(fixture), str(output), "light")
            self.assertTrue(result["success"], result.get("error"))
            self.assertGreater(output.stat().st_size, 1024)

    def test_clean_audio_off_preserves_sample_copy(self):
        fixture = Path(__file__).resolve().parent / "fixtures" / "audio" / "jfk.wav"
        if not fixture.is_file():
            self.skipTest("Không có file âm thanh mẫu jfk.wav")
        with tempfile.TemporaryDirectory() as temp_dir:
            output = Path(temp_dir) / "jfk_copy.wav"
            result = talk11_ai_engine.clean_audio_wav(str(fixture), str(output), "off")
            self.assertTrue(result["success"])
            self.assertEqual(output.read_bytes(), fixture.read_bytes())

    def test_vietnamese_polisher_preserves_unknown_and_valid_words(self):
        self.assertEqual(
            talk11_ai_engine.clean_transcript_text("  xin   chào  "),
            "Xin chào",
        )
        self.assertEqual(
            talk11_ai_engine.clean_transcript_text("Tên riêng XYZ không được suy đoán"),
            "Tên riêng XYZ không được suy đoán",
        )

    def test_english_us_accent_sets_language_and_initial_prompt(self):
        whisper_segment = SimpleNamespace(
            text="  Color  ",
            start=0.1,
            end=0.5,
            words=[],
        )
        whisper_info = SimpleNamespace(language="en", language_probability=0.99)
        model = SimpleNamespace(transcribe=unittest.mock.Mock(return_value=([whisper_segment], whisper_info)))

        with patch("faster_whisper.WhisperModel", return_value=model), patch.object(
            talk11_ai_engine, "load_wav_pcm16_mono", return_value=np.zeros(16000)
        ):
            segments, info = talk11_ai_engine.transcribe_audio(
                "audio.wav",
                language="en",
                accent="en-US",
            )

        self.assertEqual(info.language, "en")
        self.assertEqual(segments[0]["text"], "Color")
        self.assertEqual(
            model.transcribe.call_args.kwargs["initial_prompt"],
            "English speech in an American accent",
        )

    def test_auto_language_transcription_cleans_text_and_keeps_word_times(self):
        whisper_segment = SimpleNamespace(
            text="  xin   chào , các bạn ! ",
            start=1.234,
            end=2.876,
            words=[
                SimpleNamespace(word=" xin", start=1.23, end=1.55, probability=0.98),
                SimpleNamespace(word=" chào,", start=1.56, end=2.1, probability=0.95),
            ],
        )
        whisper_info = SimpleNamespace(language="vi", language_probability=0.97)
        model = SimpleNamespace(transcribe=unittest.mock.Mock(return_value=([whisper_segment], whisper_info)))

        with patch("faster_whisper.WhisperModel", return_value=model), patch.object(
            talk11_ai_engine, "load_wav_pcm16_mono", return_value=np.zeros(16000)
        ):
            segments, info = talk11_ai_engine.transcribe_audio("audio.wav", language="auto")

        self.assertEqual(info.language, "vi")
        self.assertEqual(segments[0]["text"], "Xin chào, các bạn!")
        self.assertEqual(segments[0]["original_text"], "Xin chào, các bạn!")
        self.assertEqual(segments[0]["start"], 1.23)
        self.assertEqual(segments[0]["words"][0]["start"], 1.23)
        self.assertEqual(segments[0]["words"][0]["original_word"], "xin")
        self.assertFalse(segments[0]["words"][0]["was_corrected"])
        first_call = model.transcribe.call_args_list[0]
        self.assertNotIn("language", first_call.kwargs)

    def test_context_correction_only_reviews_low_confidence_and_preserves_times(self):
        segment = {
            "text": "Colour sits teh.",
            "original_text": "Color sits teh.",
            "words": [
                {"word": "Color", "original_word": "Color", "corrected_word": "Color", "surface": " Color", "start": 0.1, "end": 0.3, "probability": 0.99, "was_corrected": False},
                {"word": "sits", "original_word": "sits", "corrected_word": "sits", "surface": " sits", "start": 0.31, "end": 0.5, "probability": 0.93, "was_corrected": False},
                {"word": "teh.", "original_word": "teh.", "corrected_word": "teh.", "surface": " teh.", "start": 0.51, "end": 0.8, "probability": 0.2, "was_corrected": False},
            ],
        }

        with patch.object(
            talk11_ai_engine,
            "_request_ollama_corrections",
            return_value=[{"index": 2, "replacement": "the"}],
        ) as request_model, patch.object(
            talk11_ai_engine, "_dictionary_contains_word", return_value=True
        ):
            result = talk11_ai_engine.correct_low_confidence_words(
                [segment],
                language="en",
                topic="Animals",
                threshold=0.65,
                enabled=True,
            )

        self.assertEqual(result["corrected_words"], 1)
        self.assertEqual(segment["text"], "Colour sits the.")
        self.assertEqual(segment["words"][2]["original_word"], "teh.")
        self.assertEqual(segment["words"][2]["corrected_word"], "the.")
        self.assertTrue(segment["words"][2]["was_corrected"])
        self.assertEqual(segment["words"][2]["start"], 0.51)
        self.assertEqual(segment["words"][2]["end"], 0.8)
        reviewed = request_model.call_args.args[1]
        self.assertEqual([word["index"] for word in reviewed], [2])
        self.assertEqual(request_model.call_args.args[0]["original_text"], "Color sits teh.")
        self.assertEqual(request_model.call_args.args[3], "Animals")

    def test_context_correction_rejects_candidate_outside_dictionary(self):
        segment = {
            "text": "The frox runs.",
            "original_text": "The frox runs.",
            "words": [
                {"word": "frox", "original_word": "frox", "surface": " frox", "start": 1.0, "end": 1.4, "probability": 0.2},
            ],
        }
        with patch.object(
            talk11_ai_engine,
            "_request_ollama_corrections",
            return_value=[{"index": 0, "replacement": "fox"}],
        ), patch.object(talk11_ai_engine, "_dictionary_contains_word", return_value=False):
            result = talk11_ai_engine.correct_low_confidence_words(
                [segment], language="en", threshold=0.65, enabled=True
            )

        self.assertEqual(result["corrected_words"], 0)
        self.assertEqual(result["rejected_candidates"], 1)
        self.assertEqual(segment["text"], "The frox runs.")
        self.assertEqual(segment["words"][0]["word"], "frox")

    def test_context_correction_is_opt_in(self):
        segment = {"text": "Maybe.", "words": [{"word": "Maybe", "probability": 0.1}]}
        with patch.object(talk11_ai_engine, "_request_ollama_corrections") as request_model:
            result = talk11_ai_engine.correct_low_confidence_words(
                [segment], language="en", threshold=0.65, enabled=False
            )

        self.assertEqual(result["status"], "disabled")
        request_model.assert_not_called()

    def test_context_correction_requires_local_model_when_reviewing_words(self):
        segment = {
            "text": "A teh test.",
            "words": [{"word": "teh", "original_word": "teh", "probability": 0.1}],
        }
        with patch.dict("os.environ", {"TALK11_OLLAMA_MODEL": ""}):
            with self.assertRaisesRegex(
                talk11_ai_engine.ContextCorrectionError,
                "TALK11_OLLAMA_MODEL",
            ):
                talk11_ai_engine.correct_low_confidence_words(
                    [segment], language="en", threshold=0.65, enabled=True
                )

    def test_failed_context_correction_keeps_transcript(self):
        segments = [{"text": "A teh test.", "words": [{"word": "teh", "original_word": "teh", "probability": 0.1}]}]
        with patch.dict("os.environ", {"TALK11_OLLAMA_MODEL": ""}):
            result = talk11_ai_engine.correct_or_keep_transcript(segments, "en", "", 0.65, True)

        self.assertEqual(result["status"], "failed")
        self.assertIn("TALK11_OLLAMA_MODEL", result["warning"])
        self.assertEqual(result["corrected_words"], 0)
        self.assertEqual(segments[0]["text"], "A teh test.")

    def test_english_polisher_never_replaces_valid_words(self):
        text = "Their teacher will write their names here every week."
        for accent in ("auto", "en-US", "en-GB"):
            self.assertEqual(talk11_ai_engine.polish_english_transcript(text, accent), text)
        self.assertEqual(talk11_ai_engine.polish_english_transcript("Color", "en-GB"), "Colour")

    def test_spoken_terms_are_fixed_only_in_safe_context(self):
        fix = talk11_ai_engine.fix_spoken_terms_text
        self.assertEqual(fix("Luyện thi ai eo, nhưng vẫn"), "Luyện thi IELTS, nhưng vẫn")
        self.assertEqual(fix("Ưu đãi hai trăm ép đê khi đăng ký"), "Ưu đãi hai trăm USD khi đăng ký")
        for text in ("Nước ép đê vỡ", "Hỏi ai, eo thon", "Ai ở đây"):
            self.assertEqual(fix(text), text)

    def test_spoken_term_words_are_merged_with_original_times(self):
        def word(text, start, end, probability):
            return {"word": text, "original_word": text, "corrected_word": text, "was_corrected": False,
                    "surface": f" {text}", "start": start, "end": end, "probability": probability}

        words = talk11_ai_engine.fix_spoken_terms_words(
            [word("thi", 0, 0.2, 0.9), word("ai", 0.2, 0.4, 0.8), word("eo.", 0.4, 0.7, 0.5)]
        )
        self.assertEqual(len(words), 2)
        self.assertEqual((words[1]["word"], words[1]["original_word"]), ("IELTS.", "ai eo."))
        self.assertEqual((words[1]["start"], words[1]["end"], words[1]["probability"]), (0.2, 0.7, 0.5))
        self.assertTrue(words[1]["was_corrected"])

    def test_auto_detected_english_skips_vietnamese_polisher(self):
        segment = SimpleNamespace(text=" Good week.", start=0, end=1, words=[])
        model = SimpleNamespace(transcribe=unittest.mock.Mock(
            return_value=([segment], SimpleNamespace(language="en", language_probability=0.9))))
        with patch("faster_whisper.WhisperModel", return_value=model), patch.object(
            talk11_ai_engine, "load_wav_pcm16_mono", return_value=[0.0] * 16000
        ), patch.object(talk11_ai_engine, "polish_vietnamese_transcript") as vietnamese:
            result, _ = talk11_ai_engine.transcribe_audio("a.wav", language="auto")
        vietnamese.assert_not_called()
        self.assertEqual(result[0]["text"], "Good week.")

    def test_ollama_request_contains_only_topic_and_transcript_context(self):
        response_body = json.dumps({
            "message": {
                "content": json.dumps({"corrections": []}),
            },
        }).encode("utf-8")

        class FakeResponse:
            def __enter__(self):
                return self

            def __exit__(self, exc_type, exc, traceback):
                return False

            def read(self, size):
                return response_body

        segment = {"original_text": "The student spoke.", "text": "The student spoke."}
        low_words = [{"index": 1, "word": "student", "probability": 0.2}]
        with patch.dict(
            "os.environ",
            {
                "TALK11_OLLAMA_MODEL": "local-test-model",
                "TALK11_OLLAMA_URL": "http://127.0.0.1:11434",
            },
        ), patch("talk11_ai_engine.urllib.request.urlopen", return_value=FakeResponse()) as urlopen:
            self.assertEqual(
                talk11_ai_engine._request_ollama_corrections(
                    segment, low_words, "en", "School"
                ),
                [],
            )

        request = urlopen.call_args.args[0]
        payload = json.loads(request.data.decode("utf-8"))
        prompt = json.loads(payload["messages"][1]["content"])
        self.assertEqual(request.full_url, "http://127.0.0.1:11434/api/chat")
        self.assertEqual(payload["model"], "local-test-model")
        self.assertEqual(prompt["video_topic"], "School")
        self.assertEqual(prompt["recognized_sentence"], "The student spoke.")
        self.assertEqual(prompt["low_confidence_words"], low_words)
        self.assertNotIn("audio", prompt)

    def test_ollama_request_rejects_non_local_endpoint(self):
        with patch.dict(
            "os.environ",
            {
                "TALK11_OLLAMA_MODEL": "local-test-model",
                "TALK11_OLLAMA_URL": "https://example.com",
            },
        ):
            with self.assertRaisesRegex(
                talk11_ai_engine.ContextCorrectionError,
                "HTTP loopback",
            ):
                talk11_ai_engine._request_ollama_corrections(
                    {"text": "Hi."}, [], "en", ""
                )

    def test_english_transcription_preserves_translation_pipeline_shape(self):
        with patch.object(
            talk11_ai_engine,
            "transcribe_audio",
            return_value=([{"text": "Good morning", "words": []}], SimpleNamespace(language="en")),
        ):
            segments = talk11_ai_engine.transcribe_english("audio.wav")

        self.assertEqual(segments, [{"text_en": "Good morning", "words": []}])

    def test_translate_subtitle_list_preserves_timestamps_and_source_text(self):
        fake_response_bytes = b'[[["Xin chao cac ban","Hello everyone",null,null,1]]]'

        class FakeUrlResponse:
            def __enter__(self):
                return self

            def __exit__(self, exc_type, exc, tb):
                return False

            def read(self):
                return fake_response_bytes

        with patch("urllib.request.urlopen", return_value=FakeUrlResponse()):
            result = talk11_ai_engine.translate_subtitle_list(
                [{"id": 1, "startSec": 0.5, "endSec": 2.5, "text": "Hello everyone"}],
                source_lang="en",
                target_lang="vi",
            )

        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]["id"], 1)
        self.assertEqual(result[0]["startSec"], 0.5)
        self.assertEqual(result[0]["endSec"], 2.5)
        self.assertEqual(result[0]["source_text"], "Hello everyone")
        self.assertEqual(result[0]["text"], "Xin chao cac ban")


if __name__ == "__main__":
    unittest.main()
