import sys
import unittest
import tempfile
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
        self.assertEqual(segments[0]["start"], 1.23)
        self.assertEqual(segments[0]["words"][0]["start"], 1.23)
        first_call = model.transcribe.call_args_list[0]
        self.assertNotIn("language", first_call.kwargs)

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
