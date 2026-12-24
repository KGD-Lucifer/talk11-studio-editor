import argparse
import json
import shutil
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageOps

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import tach_nen_chatgpt_ai as engine
from rembg import remove


CASE_IDS = (
    "long_hair",
    "curly_or_messy_hair",
    "hair_similar_background",
    "white_clothes_light_background",
    "dark_clothes_dark_background",
    "glasses",
    "object_with_holes",
    "thin_objects",
    "multiple_people",
    "small_subject",
    "busy_background",
    "subject_similar_background",
    "high_resolution",
    "low_resolution",
    "compressed_jpeg",
    "preexisting_alpha_png",
    "logo_or_graphic",
    "soft_edges",
    "fur_or_fine_hair",
    "community_real_world_failure",
)

IMAGE_SUFFIXES = {".png", ".jpg", ".jpeg", ".webp", ".bmp"}


def _save_checkerboard_composite(cutout, destination):
    rgba = cutout.convert("RGBA")
    width, height = rgba.size
    yy, xx = np.indices((height, width))
    shade = np.where(((xx // 16 + yy // 16) & 1) == 0, 238, 180).astype(np.uint8)
    background = Image.fromarray(np.repeat(shade[:, :, None], 3, axis=2), "RGB").convert("RGBA")
    Image.alpha_composite(background, rgba).save(destination)


def _save_solid_composite(cutout, color, destination):
    rgba = cutout.convert("RGBA")
    background = Image.new("RGBA", rgba.size, color + (255,))
    Image.alpha_composite(background, rgba).convert("RGB").save(destination, quality=92)


def _legacy_cutout(input_path, session, model_type):
    with Image.open(input_path) as raw_img:
        image = ImageOps.exif_transpose(raw_img) or raw_img

        original_alpha = None
        if image.mode == "RGBA":
            original_alpha = np.asarray(image.getchannel("A"), dtype=np.uint8).copy()
        elif image.mode in ("CMYK", "P", "L", "LA"):
            image = image.convert("RGB")

    alpha_matting = model_type == "fast"
    cutout = remove(
        image,
        session=session,
        alpha_matting=alpha_matting,
        alpha_matting_foreground_threshold=240,
        alpha_matting_background_threshold=10,
        alpha_matting_erode_size=10,
    )
    cutout_array = np.array(cutout, dtype=np.uint8, copy=True)
    if original_alpha is not None and original_alpha.shape == cutout_array.shape[:2]:
        cutout_array[:, :, 3] = np.minimum(cutout_array[:, :, 3], original_alpha)
    cutout_array = engine.capcut_postprocess_frame(
        cutout_array,
        radius=4,
        gamma=1.4,
        spill_strength=0.7,
    )
    return Image.fromarray(cutout_array, "RGBA")


def _local_cases(fixture_dir):
    cases = {}
    fixture_dir.mkdir(parents=True, exist_ok=True)
    for case_id in CASE_IDS:
        paths = sorted(
            path for path in fixture_dir.glob(f"{case_id}.*")
            if path.is_file() and path.suffix.lower() in IMAGE_SUFFIXES
        )
        if paths:
            cases[case_id] = (paths[0], "fixture")

    sample_path = ROOT / "scratch" / "frame_goc_1029_200.jpg"
    if sample_path.is_file():
        cases.setdefault("busy_background", (sample_path, "repository sample"))
        cases.setdefault("community_real_world_failure", (sample_path, "repository sample"))
        with Image.open(sample_path) as opened:
            sample = ImageOps.exif_transpose(opened).convert("RGB")

        generated = {
            "high_resolution": (
                sample.resize((2160, 3816), Image.Resampling.LANCZOS),
                ".png",
                "upscaled local sample; resolution regression only",
            ),
            "low_resolution": (
                sample.resize((270, 477), Image.Resampling.LANCZOS),
                ".png",
                "downscaled local sample",
            ),
            "compressed_jpeg": (sample, ".jpg", "local sample encoded at JPEG quality 24"),
        }
        for case_id, (image, suffix, source) in generated.items():
            if case_id not in cases:
                path = fixture_dir / f"_generated_{case_id}{suffix}"
                if suffix == ".jpg":
                    image.save(path, quality=24, optimize=True)
                else:
                    image.save(path)
                cases[case_id] = (path, source)

        if "preexisting_alpha_png" not in cases:
            image = sample.resize((640, 1130), Image.Resampling.LANCZOS).convert("RGBA")
            alpha = np.asarray(image.getchannel("A")).copy()
            alpha[:30, :30] = 0
            image.putalpha(Image.fromarray(alpha, "L"))
            path = fixture_dir / "_generated_preexisting_alpha_png.png"
            image.save(path)
            cases["preexisting_alpha_png"] = (path, "local sample with transparent corners")

    return cases


def _write_case(case_id, input_path, source, output_root, phase, session, model_type):
    current_dir = output_root / "current"
    improved_dir = output_root / "improved"
    masks_dir = output_root / "masks"
    comparisons_dir = output_root / "comparisons"
    input_copy = current_dir / f"{case_id}_input{input_path.suffix.lower()}"
    if input_path.resolve() != input_copy.resolve():
        shutil.copyfile(input_path, input_copy)

    metrics = {
        "case": case_id,
        "fixture_source": source,
        "input": str(input_copy.relative_to(output_root)),
    }

    current_path = current_dir / f"{case_id}_current.png"
    if phase in ("both", "current"):
        started = time.perf_counter()
        current_cutout = _legacy_cutout(input_path, session, model_type)
        metrics["current_ms"] = round((time.perf_counter() - started) * 1000, 2)
        current_cutout.save(current_path, format="PNG")

    improved_path = improved_dir / f"{case_id}_improved.png"
    if phase in ("both", "improved"):
        started = time.perf_counter()
        if not engine.remove_background_image(
            str(input_path),
            str(improved_path),
            model_type=model_type,
        ):
            raise RuntimeError(f"Improved pipeline failed for case '{case_id}'")
        metrics["improved_ms"] = round((time.perf_counter() - started) * 1000, 2)

    if current_path.exists() and improved_path.exists():
        with Image.open(current_path) as image:
            current_cutout = image.convert("RGBA")
        with Image.open(improved_path) as image:
            improved_cutout = image.convert("RGBA")
        if current_cutout.size != improved_cutout.size:
            raise RuntimeError(f"Output size mismatch for case '{case_id}'")

        current_alpha = np.asarray(current_cutout.getchannel("A"), dtype=np.uint8)
        improved_alpha = np.asarray(improved_cutout.getchannel("A"), dtype=np.uint8)
        Image.fromarray(current_alpha, "L").save(masks_dir / f"{case_id}_current.png")
        Image.fromarray(improved_alpha, "L").save(masks_dir / f"{case_id}_improved.png")
        _save_checkerboard_composite(
            current_cutout,
            comparisons_dir / f"{case_id}_current_checkerboard.png",
        )
        _save_checkerboard_composite(
            improved_cutout,
            comparisons_dir / f"{case_id}_improved_checkerboard.png",
        )
        for background_name, color in (
            ("white", (255, 255, 255)),
            ("black", (0, 0, 0)),
            ("gray", (128, 128, 128)),
            ("blue", (64, 128, 220)),
        ):
            _save_solid_composite(
                current_cutout,
                color,
                comparisons_dir / f"{case_id}_current_{background_name}.jpg",
            )
            _save_solid_composite(
                improved_cutout,
                color,
                comparisons_dir / f"{case_id}_improved_{background_name}.jpg",
            )
        metrics.update({
            "size": list(improved_cutout.size),
            "mode": improved_cutout.mode,
            "current_fractional_alpha_pixels": int(
                np.count_nonzero((current_alpha > 0) & (current_alpha < 255))
            ),
            "improved_fractional_alpha_pixels": int(
                np.count_nonzero((improved_alpha > 0) & (improved_alpha < 255))
            ),
            "alpha_mae_current_vs_improved": round(
                float(np.abs(current_alpha.astype(np.float32) - improved_alpha).mean()), 4
            ),
        })

        thumb_size = (480, 720)
        before = current_cutout.copy()
        after = improved_cutout.copy()
        before.thumbnail(thumb_size, Image.Resampling.LANCZOS)
        after.thumbnail(thumb_size, Image.Resampling.LANCZOS)
        sheet = Image.new("RGBA", (before.width + after.width, max(before.height, after.height) + 32), "white")
        draw = ImageDraw.Draw(sheet)
        draw.text((8, 8), "CURRENT", fill="black")
        draw.text((before.width + 8, 8), "IMPROVED", fill="black")
        background = Image.new("RGBA", before.size, (205, 205, 205, 255))
        sheet.alpha_composite(Image.alpha_composite(background, before), (0, 32))
        background = Image.new("RGBA", after.size, (205, 205, 205, 255))
        sheet.alpha_composite(Image.alpha_composite(background, after), (before.width, 32))
        sheet.convert("RGB").save(comparisons_dir / f"{case_id}_before_after.png")

    return metrics


def main():
    parser = argparse.ArgumentParser(description="Run local current-vs-improved background-removal cases.")
    parser.add_argument("--model", choices=("fast", "general", "ultra", "dis"), default="fast")
    parser.add_argument("--phase", choices=("both", "current", "improved"), default="both")
    parser.add_argument(
        "--fixture-dir",
        type=Path,
        default=ROOT / "tests" / "fixtures" / "background-removal",
        help="Add <case_id>.<image extension> fixtures here; no images are downloaded.",
    )
    args = parser.parse_args()

    output_root = ROOT / "test-results" / "background-removal"
    for folder in ("current", "improved", "masks", "comparisons"):
        (output_root / folder).mkdir(parents=True, exist_ok=True)

    cases = _local_cases(args.fixture_dir)
    if not cases:
        raise SystemExit(
            f"No local fixtures found. Add images named with a CASE_ID under: {args.fixture_dir}"
        )

    started = time.perf_counter()
    session = engine.get_matting_session(args.model)
    session_init_ms = round((time.perf_counter() - started) * 1000, 2)
    results = [
        _write_case(case_id, path, source, output_root, args.phase, session, args.model)
        for case_id, (path, source) in sorted(cases.items())
    ]
    missing = sorted(set(CASE_IDS) - set(cases))
    report = {
        "model": engine.MODELS.get(args.model, args.model),
        "providers": session.inner_session.get_providers(),
        "phase": args.phase,
        "session_init_ms": session_init_ms,
        "cases": results,
        "missing_fixtures": missing,
        "fixtures_directory": str(args.fixture_dir),
    }
    report_path = output_root / "comparisons" / "run_metrics.json"
    report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"Processed {len(results)} local cases with {report['model']}.")
    print(f"Missing fixture categories: {len(missing)} (listed in {report_path})")
    print(f"Results: {output_root}")


if __name__ == "__main__":
    main()
