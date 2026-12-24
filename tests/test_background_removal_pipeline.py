import io
import sys
import tempfile
import unittest
from contextlib import redirect_stderr
from pathlib import Path
from unittest import mock

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import tach_nen_chatgpt_ai as engine


class BackgroundRemovalPipelineTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp_dir.cleanup)
        self.root = Path(self.temp_dir.name)

    def _rgba_result(self, image, **kwargs):
        rgb = np.asarray(image.convert("RGB"), dtype=np.uint8)
        alpha = np.tile(np.linspace(0, 255, image.width, dtype=np.uint8), (image.height, 1))
        return Image.fromarray(np.dstack((rgb, alpha)), "RGBA")

    def _run_with_mock_model(self, image_path, output_path, remove_side_effect=None):
        with (
            mock.patch.object(engine, "get_matting_session", return_value=object()),
            mock.patch.object(
                engine,
                "remove",
                side_effect=remove_side_effect or self._rgba_result,
            ) as remove_mock,
        ):
            success = engine.remove_background_image(
                str(image_path),
                str(output_path),
                model_type="fast",
            )
        return success, remove_mock

    def test_fast_mode_keeps_current_matte_erosion_and_soft_alpha_png(self):
        source = self.root / "source.png"
        Image.new("RGB", (32, 24), (90, 120, 180)).save(source)
        output = self.root / "cutout.png"

        success, remove_mock = self._run_with_mock_model(source, output)

        self.assertTrue(success)
        self.assertTrue(remove_mock.call_args.kwargs["alpha_matting"])
        self.assertEqual(remove_mock.call_args.kwargs["alpha_matting_erode_size"], 10)
        with Image.open(output) as cutout:
            self.assertEqual(cutout.mode, "RGBA")
            self.assertEqual(cutout.size, (32, 24))
            alpha = np.asarray(cutout.getchannel("A"))
        self.assertGreater(len(np.unique(alpha)), 16)

    def test_matting_does_not_apply_additional_gray_despill(self):
        source = self.root / "source.png"
        Image.new("RGB", (16, 12), (90, 120, 180)).save(source)

        with (
            mock.patch.object(engine, "get_matting_session", return_value=object()),
            mock.patch.object(engine, "remove", side_effect=self._rgba_result),
            mock.patch.object(
                engine,
                "capcut_postprocess_frame",
                wraps=engine.capcut_postprocess_frame,
            ) as postprocess_mock,
        ):
            self.assertTrue(
                engine.remove_background_image(
                    str(source),
                    str(self.root / "cutout.png"),
                    model_type="fast",
                )
            )

        self.assertEqual(postprocess_mock.call_args.kwargs["radius"], 2)
        self.assertEqual(postprocess_mock.call_args.kwargs["gamma"], 1.0)
        self.assertEqual(postprocess_mock.call_args.kwargs["spill_strength"], 0.0)

    def test_general_mode_keeps_existing_edge_processing(self):
        source = self.root / "source.png"
        Image.new("RGB", (16, 12), (90, 120, 180)).save(source)

        with (
            mock.patch.object(engine, "get_matting_session", return_value=object()),
            mock.patch.object(engine, "remove", side_effect=self._rgba_result),
            mock.patch.object(
                engine,
                "capcut_postprocess_frame",
                wraps=engine.capcut_postprocess_frame,
            ) as postprocess_mock,
        ):
            self.assertTrue(
                engine.remove_background_image(
                    str(source),
                    str(self.root / "cutout.png"),
                    model_type="general",
                )
            )

        self.assertEqual(postprocess_mock.call_args.kwargs["radius"], 4)
        self.assertEqual(postprocess_mock.call_args.kwargs["gamma"], 1.4)
        self.assertEqual(postprocess_mock.call_args.kwargs["spill_strength"], 0.7)

    def test_outline_preserves_subject_and_does_not_outline_interior_holes(self):
        image = np.zeros((15, 15, 4), dtype=np.uint8)
        image[:, :, :3] = (230, 120, 40)
        image[3:12, 3:12, 3] = 255
        image[4:11, 4:11, 3] = 128
        image[6:9, 6:9, 3] = 0
        original = image.copy()

        outlined = engine._add_conservative_subject_outline(image)

        np.testing.assert_array_equal(outlined[original[:, :, 3] > 0, 3], original[original[:, :, 3] > 0, 3])
        np.testing.assert_array_equal(outlined[original[:, :, 3] > 0, :3], original[original[:, :, 3] > 0, :3])
        self.assertGreater(outlined[7, 2, 3], 0)
        self.assertEqual(outlined[7, 1, 3], 0)
        self.assertEqual(outlined[7, 7, 3], 0)
        self.assertTrue(np.all(outlined[7, 2, :3] == (32, 32, 32)))

    def test_outline_respects_transparent_source_pixels(self):
        image = np.zeros((8, 8, 4), dtype=np.uint8)
        image[:, :, :3] = (220, 100, 30)
        image[2:6, 2:6, 3] = 255
        source_alpha = np.full((8, 8), 255, dtype=np.uint8)
        source_alpha[1, 1] = 0

        outlined = engine._add_conservative_subject_outline(image, source_alpha)

        self.assertEqual(outlined[1, 1, 3], 0)

    def test_preserves_transparency_for_rgba_la_and_palette_png(self):
        rgba = np.full((8, 10, 4), (40, 100, 160, 255), dtype=np.uint8)
        rgba[0, 0, 3] = 0
        rgba_path = self.root / "rgba.png"
        Image.fromarray(rgba, "RGBA").save(rgba_path)

        la = np.full((8, 10, 2), (110, 255), dtype=np.uint8)
        la[0, 0, 1] = 0
        la_path = self.root / "la.png"
        Image.fromarray(la, "LA").save(la_path)

        palette = Image.new("P", (10, 8), 1)
        palette.putpalette([0, 0, 0, 80, 120, 160] + [0] * 762)
        palette.info["transparency"] = 0
        palette.putpixel((0, 0), 0)
        palette_path = self.root / "palette.png"
        palette.save(palette_path)

        for source in (rgba_path, la_path, palette_path):
            output = self.root / f"{source.stem}_cutout.png"
            success, _ = self._run_with_mock_model(source, output)
            self.assertTrue(success, source.name)
            with Image.open(source) as original, Image.open(output) as cutout:
                self.assertEqual(cutout.mode, "RGBA")
                self.assertEqual(cutout.size, original.size)
                self.assertEqual(cutout.getchannel("A").getpixel((0, 0)), 0)

    def test_exif_orientation_and_icc_profile_are_preserved(self):
        source = self.root / "oriented.jpg"
        image = Image.new("RGB", (12, 8), (70, 90, 110))
        exif = Image.Exif()
        exif[274] = 6
        profile = b"test-icc-profile"
        image.save(source, exif=exif, icc_profile=profile)
        output = self.root / "oriented_cutout.png"

        success, _ = self._run_with_mock_model(source, output)

        self.assertTrue(success)
        with Image.open(output) as cutout:
            self.assertEqual(cutout.size, (8, 12))
            self.assertEqual(cutout.mode, "RGBA")
            self.assertEqual(cutout.info.get("icc_profile"), profile)

    def test_invalid_input_fails_before_loading_model(self):
        source = self.root / "broken.png"
        source.write_bytes(b"not an image")
        stderr = io.StringIO()

        with mock.patch.object(engine, "get_matting_session") as session_mock, redirect_stderr(stderr):
            self.assertFalse(engine.remove_background_image(str(source), str(self.root / "out.png")))
        session_mock.assert_not_called()
        self.assertIn("[ERROR]", stderr.getvalue())


if __name__ == "__main__":
    unittest.main()
