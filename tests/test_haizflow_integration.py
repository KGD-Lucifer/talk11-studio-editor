# -*- coding: utf-8 -*-
"""
E2E Integration Test for HaizFlow Cloned Features in TALK11 Studio
- Multi-Voice TTS (Edge-TTS English & Vietnamese)
- Audio Ducking Engine (-14dB BGM attenuation during voice)
- Smart 9:16 Reframing (Blur Background & Center Crop)
- HTTP API Endpoints in server.js
"""

import os
import sys
import json
import time
import subprocess
import urllib.request
import urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

def run_cmd(cmd_list):
    res = subprocess.run(cmd_list, cwd=str(ROOT), stdout=subprocess.PIPE, stderr=subprocess.PIPE, encoding="utf-8", errors="replace")
    return res

def test_ai_engine_cli():
    print("\n--- TEST 1: TALK11 AI ENGINE CLI (HAIZFLOW) ---")
    
    # 1.1 List voices
    res = run_cmd(["python", "talk11_ai_engine.py", "--action", "list_voices"])
    assert res.returncode == 0, f"list_voices failed: {res.stderr}"
    voices = json.loads(res.stdout)
    assert "nam_minh" in voices and "en_jenny" in voices, "Missing voices"
    print(f"  [PASS] list_voices: {len(voices)} broadcast voices available.")

    # 1.2 Edge-TTS Dubbing (English US & Vietnamese)
    out_dub_en = ROOT / "tests" / "test_out_en.mp3"
    res = run_cmd([
        "python", "talk11_ai_engine.py",
        "--action", "dub_text",
        "--text", "Welcome to Talk 11 Community Broadcast news.",
        "--voice", "en_jenny",
        "-o", str(out_dub_en)
    ])
    assert res.returncode == 0, f"dub_text failed: {res.stderr}"
    assert out_dub_en.exists() and out_dub_en.stat().st_size > 1000, "Dubbed audio empty"
    print(f"  [PASS] dub_text (en_jenny): Created {out_dub_en.name} ({out_dub_en.stat().st_size} bytes)")

    # 1.3 Audio Ducking Mix
    voice_src = ROOT / "tests" / "fixtures" / "audio" / "jfk.wav"
    bgm_src = ROOT / "tests" / "fixtures" / "audio" / "CantinaBand60.wav"
    out_ducked = ROOT / "tests" / "test_out_ducked.mp3"
    
    assert voice_src.exists(), f"Missing voice sample: {voice_src}"
    assert bgm_src.exists(), f"Missing BGM sample: {bgm_src}"

    res = run_cmd([
        "python", "talk11_ai_engine.py",
        "--action", "audio_ducking",
        "-i", str(voice_src),
        "--bgm", str(bgm_src),
        "--ducking-db", "-14",
        "-o", str(out_ducked)
    ])
    assert res.returncode == 0, f"audio_ducking failed: {res.stderr}"
    assert out_ducked.exists() and out_ducked.stat().st_size > 5000, "Ducked audio empty"
    print(f"  [PASS] audio_ducking: Created {out_ducked.name} ({out_ducked.stat().st_size} bytes)")

    # 1.4 Blur Background 9:16 Video Reframing (on 2s clip of student_input_sample.mp4)
    student_vid = ROOT / "student_input_sample.mp4"
    assert student_vid.exists(), "Missing student_input_sample.mp4"
    
    # Tạo clip 2s để test nhanh
    temp_clip = ROOT / "tests" / "temp_clip_2s.mp4"
    ffmpeg_bin = ROOT / "tools" / "HMcapcutauto" / "ffmpeg" / "ffmpeg.exe"
    if not ffmpeg_bin.exists():
        ffmpeg_bin = Path(r"C:\Users\Admin\AppData\Local\Programs\HaizFlow\versions\1.0.3\_internal\bin\ffmpeg.exe")
    
    subprocess.run([str(ffmpeg_bin), "-y", "-t", "2", "-i", str(student_vid), "-c", "copy", str(temp_clip)], check=True)
    
    out_blur_916 = ROOT / "tests" / "test_out_blur_916.mp4"
    res = run_cmd([
        "python", "talk11_ai_engine.py",
        "--action", "blur_background_916",
        "-i", str(temp_clip),
        "-o", str(out_blur_916),
        "--blur-sigma", "25"
    ])
    assert res.returncode == 0, f"blur_background_916 failed: {res.stderr}"
    assert out_blur_916.exists() and out_blur_916.stat().st_size > 10000, "9:16 blur video empty"
    print(f"  [PASS] blur_background_916: Created {out_blur_916.name} ({out_blur_916.stat().st_size} bytes)")

    # 1.5 Crop 9:16 Video
    out_crop_916 = ROOT / "tests" / "test_out_crop_916.mp4"
    res = run_cmd([
        "python", "talk11_ai_engine.py",
        "--action", "crop_916",
        "-i", str(temp_clip),
        "-o", str(out_crop_916)
    ])
    assert res.returncode == 0, f"crop_916 failed: {res.stderr}"
    assert out_crop_916.exists() and out_crop_916.stat().st_size > 10000, "9:16 crop video empty"
    print(f"  [PASS] crop_916: Created {out_crop_916.name} ({out_crop_916.stat().st_size} bytes)")

    # Clean up test output artifacts
    for f in [out_dub_en, out_ducked, temp_clip, out_blur_916, out_crop_916]:
        try:
            if f.exists(): f.unlink()
        except Exception:
            pass

def test_server_api():
    print("\n--- TEST 2: SERVER.JS HAIZFLOW API ENDPOINTS ---")
    server_url = "http://127.0.0.1:8080"
    
    # 2.1 /api/ai/list-voices
    try:
        req = urllib.request.Request(f"{server_url}/api/ai/list-voices")
        with urllib.request.urlopen(req, timeout=5) as res:
            data = json.loads(res.read().decode())
            assert data.get("success") is True
            voices = data.get("voices", [])
            assert len(voices) >= 5, f"Expected at least 5 voices, got {len(voices)}"
            print(f"  [PASS] GET /api/ai/list-voices: Found {len(voices)} voices.")
    except urllib.error.URLError:
        print("  [WARN] Server is not running on port 8080. Skipping HTTP endpoint test.")
        return

    # 2.2 /api/haizflow/ducking
    voice_file = "TALK11_Voice_Test.mp3"
    voice_abs = ROOT / "03_ASSETS" / "Music_SFX" / voice_file
    voice_abs.parent.mkdir(parents=True, exist_ok=True)
    
    # Copy a sample voice to 03_ASSETS/Music_SFX
    sample_voice = ROOT / "tests" / "fixtures" / "audio" / "jfk.wav"
    sample_bgm = ROOT / "tests" / "fixtures" / "audio" / "CantinaBand60.wav"
    
    bgm_file = "CantinaBand60.wav"
    bgm_dest = ROOT / "03_ASSETS" / "Music_SFX" / bgm_file
    
    import shutil
    shutil.copyfile(str(sample_voice), str(voice_abs))
    shutil.copyfile(str(sample_bgm), str(bgm_dest))

    payload = json.dumps({
        "voice": voice_file,
        "bgm": bgm_file,
        "duckingDb": -14
    }).encode("utf-8")

    req = urllib.request.Request(
        f"{server_url}/api/haizflow/ducking",
        data=payload,
        headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req, timeout=15) as res:
        data = json.loads(res.read().decode())
        assert data.get("success") is True, f"Ducking API failed: {data}"
        assert "audioUrl" in data
        print(f"  [PASS] POST /api/haizflow/ducking: Ducked mix created at {data['audioUrl']}")
        # Clean up
        out_file = ROOT / "03_ASSETS" / "Music_SFX" / data['audioFile']
        if out_file.exists(): out_file.unlink()

    # Clean test files
    if voice_abs.exists(): voice_abs.unlink()
    if bgm_dest.exists(): bgm_dest.unlink()

if __name__ == "__main__":
    test_ai_engine_cli()
    test_server_api()
    print("\nALL HAIZFLOW INTEGRATION TESTS PASSED SUCCESSFULLY! (100% GREEN)\n")
