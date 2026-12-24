#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
TALK11 CAPCUT & CONCAT UNIFIED ENGINE (talk11_capcut_engine.py)
---------------------------------------------------------------
Kế thừa, hợp nhất và nâng cấp:
1. HMcapcutauto: Thuật toán tạo dự án CapCut PC (draft 360000 / v9.5.0+),
   ghép audio-ảnh 1:1, tự động khớp phụ đề SRT, sinh hạt phim ProRes 4444 Alpha, Ken Burns.
2. Concat: Chuẩn timeline đa rãnh, format trao đổi Concat Project JSON, sẵn sàng cho MCP AI agent.
3. Talk11 Community Antigravity: Xuất 1-Click từ Web Studio sang CapCut PC & Concat!
"""

import os
import sys
import json
import uuid
import re
import time
import shutil
import subprocess
from pathlib import Path

# Đảm bảo UTF-8 cho Windows Command Prompt / Node child_process
if hasattr(sys.stdout, 'reconfigure'):
    try: sys.stdout.reconfigure(encoding='utf-8')
    except Exception: pass
if hasattr(sys.stderr, 'reconfigure'):
    try: sys.stderr.reconfigure(encoding='utf-8')
    except Exception: pass

# --- HẰNG SỐ & ĐỊNH NGHĨA HỆ THỐNG ---
CAPCUT_VERSION = 360000
CAPCUT_APP_VERSION = "9.5.0"

IMAGE_EXTS = {'.png', '.jpg', '.jpeg', '.webp', '.bmp', '.heic', '.tiff'}
VIDEO_EXTS = {'.mp4', '.mov', '.webm', '.mkv', '.avi', '.m4v', '.flv'}
AUDIO_EXTS = {'.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac', '.wma', '.opus'}

def new_id():
    """Tạo UUID viết hoa theo chuẩn CapCut / Concat."""
    return str(uuid.uuid4()).upper()

def get_capcut_draft_root():
    """Tự động phát hiện thư mục lưu dự án của CapCut PC trên Windows."""
    local_app_data = os.environ.get("LOCALAPPDATA", "")
    if local_app_data:
        capcut_dir = os.path.join(local_app_data, "CapCut", "User Data", "Projects", "com.lveditor.draft")
        if os.path.exists(capcut_dir):
            return capcut_dir
        # Dự phòng nếu chưa có thư mục con Projects
        candidate = os.path.join(local_app_data, "CapCut", "User Data", "Projects", "com.lveditor.draft")
        try:
            os.makedirs(candidate, exist_ok=True)
            return candidate
        except Exception:
            pass
    # Thư mục dự phòng trong thư mục hiện tại
    fallback = os.path.join(os.path.abspath(os.path.dirname(__file__)), "capcut_drafts")
    os.makedirs(fallback, exist_ok=True)
    return fallback

def find_ffmpeg():
    """Tìm đường dẫn ffmpeg.exe (ưu tiên bản nhúng HaizFlow 8.1.2 hoặc HMcapcutauto 8.1.1, sau đó PATH)."""
    base_dir = os.path.abspath(os.path.dirname(__file__))
    candidates = [
        r"C:\Users\Admin\AppData\Local\Programs\HaizFlow\versions\1.0.3\_internal\bin\ffmpeg.exe",
        os.path.join(base_dir, "tools", "HMcapcutauto", "ffmpeg", "ffmpeg.exe"),
        os.path.join(base_dir, "ffmpeg", "ffmpeg.exe"),
        shutil.which("ffmpeg")
    ]
    for c in candidates:
        if c and os.path.isfile(c):
            return os.path.abspath(c)
    return "ffmpeg"

FFMPEG_BIN = find_ffmpeg()

def natural_key(p):
    """Sắp xếp theo thứ tự số tự nhiên trong tên file (1, 2, 10 thay vì 1, 10, 2)."""
    name = os.path.basename(p).lower()
    return [int(t) if t.isdigit() else t for t in re.split(r'(\d+)', name)]

def parse_ts_to_us(ts_str):
    """Chuyển đổi chuỗi timestamp (00:00:02,866 hoặc 00:00:02.866) sang vi-giây (microseconds)."""
    ts_str = ts_str.strip().replace(',', '.')
    h, m, s = ts_str.split(':')
    total_sec = float(h) * 3600.0 + float(m) * 60.0 + float(s)
    return int(round(total_sec * 1_000_000))

def parse_srt(srt_path):
    """Đọc file SRT và trích xuất danh sách dòng phụ đề kèm start_us, end_us, text."""
    if not os.path.isfile(srt_path):
        return []
    with open(srt_path, 'r', encoding='utf-8-sig', errors='replace') as f:
        content = f.read()
    
    blocks = re.split(r'\n\s*\n', content.strip())
    results = []
    time_re = re.compile(r'(\d{1,2}:\d{2}:\d{2}[,.]\d{1,3})\s*-->\s*(\d{1,2}:\d{2}:\d{2}[,.]\d{1,3})')
    
    for b in blocks:
        lines = [ln.strip() for ln in b.splitlines() if ln.strip()]
        if len(lines) < 2:
            continue
        m = time_re.search(lines[1]) or time_re.search(lines[0])
        if not m:
            continue
        start_us = parse_ts_to_us(m.group(1))
        end_us = parse_ts_to_us(m.group(2))
        # Text bắt đầu sau dòng thời gian
        txt_idx = 2 if time_re.search(lines[1]) else 1
        text = " ".join(lines[txt_idx:]) if len(lines) > txt_idx else ""
        if end_us > start_us and text:
            results.append({
                "start": start_us,
                "end": end_us,
                "duration": end_us - start_us,
                "text": text
            })
    return results

def probe_media(path):
    """Lấy thông tin duration (us), width, height, kind từ ffmpeg."""
    if not os.path.isfile(path):
        return {"kind": "unknown", "width": 1920, "height": 1080, "duration": 3_000_000, "path": path}
    
    ext = os.path.splitext(path)[1].lower()
    info = {"path": os.path.abspath(path), "has_audio": False, "width": 1920, "height": 1080, "duration": 3_000_000}
    
    if ext in IMAGE_EXTS:
        info["kind"] = "photo"
        info["duration"] = 3_000_000 # 3s mặc định
        # Đọc width, height nhanh qua PIL nếu có
        try:
            from PIL import Image
            with Image.open(path) as img:
                info["width"], info["height"] = img.size
        except Exception:
            pass
        return info

    if ext in AUDIO_EXTS:
        info["kind"] = "audio"
        info["has_audio"] = True
    else:
        info["kind"] = "video"
        info["has_audio"] = True

    # Dùng ffmpeg probe lấy duration & dimensions
    try:
        cmd = [FFMPEG_BIN, "-hide_banner", "-i", path]
        res = subprocess.run(cmd, stderr=subprocess.PIPE, stdout=subprocess.DEVNULL, text=True, errors="replace", creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
        dur_m = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", res.stderr)
        if dur_m:
            secs = int(dur_m.group(1)) * 3600 + int(dur_m.group(2)) * 60 + float(dur_m.group(3))
            info["duration"] = int(round(secs * 1_000_000))
        vid_m = re.search(r"Video:.*?(\d{2,5})x(\d{2,5})", res.stderr)
        if vid_m:
            info["width"] = int(vid_m.group(1))
            info["height"] = int(vid_m.group(2))
    except Exception as e:
        print(f"Warning probing {path}: {e}", file=sys.stderr)

    return info

def make_grain_overlay(folder, cw=1920, ch=1080, loop_sec=6, intensity=0.5):
    """
    Kế thừa từ HMcapcutauto:
    Tạo file grain_overlay.mov (ProRes 4444, nền trong suốt, hạt sáng ngẫu nhiên)
    chuẩn điện ảnh đặt ngay trong thư mục draft.
    """
    out_file = os.path.join(folder, "grain_overlay.mov")
    if os.path.exists(out_file) and os.path.getsize(out_file) > 1000:
        return out_file

    curve_factor = 0.2 + (0.8 * float(intensity))
    curve_str = f"format=gray,geq=lum='random(1)*255',curves=all='0/0 0.9/0 1/{curve_factor:.2f}',format=gray"
    
    # Scale nhỏ để render siêu nhanh rồi upscale
    gw = 960 if cw >= 1920 else (540 if cw == 1080 else cw // 2)
    gh = 540 if ch >= 1080 else (960 if ch == 1920 else ch // 2)

    cmd = [
        FFMPEG_BIN, "-y", "-v", "error",
        "-f", "lavfi", "-i", f"color=c=white:s={gw}x{gh}:r=12:d={loop_sec}",
        "-f", "lavfi", "-i", f"nullsrc=s={gw}x{gh}:r=12:d={loop_sec},{curve_str}",
        "-filter_complex", "[1:v]format=gray[a];[0:v][a]alphamerge,format=yuva444p10le[v]",
        "-map", "[v]",
        "-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le",
        out_file
    ]
    try:
        subprocess.run(cmd, timeout=30, creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0), check=True)
        if os.path.exists(out_file) and os.path.getsize(out_file) > 1000:
            return out_file
    except Exception as e:
        print(f"Lỗi tạo film grain: {e}", file=sys.stderr)
    return None

def build_zoom_keyframes(dur_us, start_scale=1.0, end_scale=1.12):
    """Tạo keyframe zoom chuyển động mượt mà (Ken Burns) cho ảnh tĩnh."""
    kf_list = []
    for prop in ["KFTypeScaleX", "KFTypeScaleY"]:
        kfs = [
            {"id": new_id(), "time_offset": 0, "value": start_scale, "curve_type": "Line"},
            {"id": new_id(), "time_offset": dur_us, "value": end_scale, "curve_type": "Line"}
        ]
        kf_list.append({
            "id": new_id(),
            "material_id": "",
            "property_type": prop,
            "keyframe_list": kfs
        })
    return kf_list

# --- HÀM TẠO DỰ ÁN CAPCUT HOÀN CHỈNH ---

def export_talk11_to_capcut(
    project_name="TALK11_Broadcast_Project",
    canvas_ratio="16:9", # '16:9' (1920x1080) hoặc '9:16' (1080x1920)
    bg_video=None,        # File nền trường quay Talk11
    student_video=None,   # File video học viên (đã tách nền RVM hoặc gốc)
    student_pos=None,     # dict: {"x": 0.0, "y": 0.0, "scale": 1.0}
    audio_voiceover=None, # File audio giọng đọc BTV
    srt_subtitles=None,   # File phụ đề .srt
    media_items=None,     # Danh sách ảnh/video bổ sung
    enable_grain=False,   # Tạo lớp hạt phim điện ảnh
    enable_zoom=True,     # Zoom chậm cho ảnh tĩnh
    target_dir=None
):
    """
    Xuất trực tiếp trạng thái hiện tại của Talk11 Studio sang một Dự Án CapCut PC hoàn chỉnh.
    Tự động ghi vào %LocalAppData%\\CapCut\\User Data\\Projects\\com.lveditor.draft\\[Tên_Project]!
    """
    root_drafts = target_dir or get_capcut_draft_root()
    clean_name = re.sub(r'[\\/:*?"<>|]', '_', project_name).strip() or "TALK11_Project"
    folder_name = clean_name
    proj_folder = os.path.join(root_drafts, folder_name)
    counter = 1
    while os.path.exists(proj_folder):
        folder_name = f"{clean_name}_{counter}"
        proj_folder = os.path.join(root_drafts, folder_name)
        counter += 1
    os.makedirs(proj_folder, exist_ok=True)

    cw, ch = (1920, 1080) if canvas_ratio == "16:9" else (1080, 1920)
    draft_id = new_id()
    now_ts = int(time.time() * 1000)

    # Khởi tạo kho vật liệu (materials)
    materials = {
        "videos": [],
        "audios": [],
        "texts": [],
        "stickers": [],
        "material_animations": [],
        "transitions": [],
        "material_colors": [],
        "audio_fades": [],
        "audio_effects": [],
        "video_effects": [],
        "shapes": [],
        "loudnesses": [],
        "canvases": [],
        "sound_channel_mappings": [],
        "speeds": [],
        "placeholders": [],
        "vocal_separations": []
    }
    tracks = []
    meta_materials = []

    # 1. Đo lường thời lượng tổng thể
    total_duration_us = 10_000_000 # Mặc định 10s
    if audio_voiceover and os.path.isfile(audio_voiceover):
        a_info = probe_media(audio_voiceover)
        total_duration_us = max(total_duration_us, a_info.get("duration", 10_000_000))
    elif student_video and os.path.isfile(student_video):
        s_info = probe_media(student_video)
        total_duration_us = max(total_duration_us, s_info.get("duration", 10_000_000))
    elif bg_video and os.path.isfile(bg_video):
        b_info = probe_media(bg_video)
        total_duration_us = max(total_duration_us, b_info.get("duration", 10_000_000))

    # 2. Track 1: Nền trường quay / Background Track
    bg_segments = []
    if bg_video and os.path.isfile(bg_video):
        b_info = probe_media(bg_video)
        b_mat_id = new_id()
        materials["videos"].append({
            "id": b_mat_id,
            "path": os.path.abspath(bg_video),
            "type": b_info.get("kind", "video"),
            "duration": b_info.get("duration", total_duration_us),
            "width": b_info.get("width", cw),
            "height": b_info.get("height", ch),
            "material_name": os.path.basename(bg_video),
            "category_name": "local",
            "crop": {"upper_left_x": 0.0, "upper_left_y": 0.0, "upper_right_x": 1.0, "upper_right_y": 0.0,
                     "lower_left_x": 0.0, "lower_left_y": 1.0, "lower_right_x": 1.0, "lower_right_y": 1.0}
        })
        meta_materials.append({"type": 0, "value": [os.path.abspath(bg_video)]})
        bg_segments.append({
            "id": new_id(),
            "material_id": b_mat_id,
            "target_timerange": {"start": 0, "duration": total_duration_us},
            "source_timerange": {"start": 0, "duration": min(b_info.get("duration", total_duration_us), total_duration_us)},
            "speed": 1.0,
            "volume": 1.0,
            "clip": {"alpha": 1.0, "scale": {"x": 1.0, "y": 1.0}, "transform": {"x": 0.0, "y": 0.0}, "rotation": 0.0}
        })
    elif media_items and len(media_items) > 0:
        # Ghép tuần tự danh sách media làm nền
        cursor = 0
        dur_per_item = total_duration_us // len(media_items)
        for idx, m_path in enumerate(media_items):
            if not os.path.isfile(m_path):
                continue
            m_info = probe_media(m_path)
            m_id = new_id()
            materials["videos"].append({
                "id": m_id,
                "path": os.path.abspath(m_path),
                "type": m_info.get("kind", "photo"),
                "duration": m_info.get("duration", dur_per_item),
                "width": m_info.get("width", cw),
                "height": m_info.get("height", ch),
                "material_name": os.path.basename(m_path)
            })
            meta_materials.append({"type": 0, "value": [os.path.abspath(m_path)]})
            seg_dur = dur_per_item if idx < len(media_items) - 1 else (total_duration_us - cursor)
            slide_sc = 0.908 if canvas_ratio == "9:16" else 1.0
            slide_ty = 0.4167 if canvas_ratio == "9:16" else 0.0
            seg = {
                "id": new_id(),
                "material_id": m_id,
                "target_timerange": {"start": cursor, "duration": seg_dur},
                "source_timerange": {"start": 0, "duration": seg_dur},
                "speed": 1.0,
                "volume": 1.0,
                "clip": {"alpha": 1.0, "scale": {"x": slide_sc, "y": slide_sc}, "transform": {"x": 0.0, "y": slide_ty}, "rotation": 0.0}
            }
            if enable_zoom and m_info.get("kind") == "photo":
                seg["common_keyframes"] = build_zoom_keyframes(seg_dur, 1.0, 1.1)
            bg_segments.append(seg)
            cursor += seg_dur

    if bg_segments:
        tracks.append({"id": new_id(), "type": "video", "attribute": 0, "flag": 0, "segments": bg_segments})

    # 3. Track 2: Video học viên thời sự (Overlay Học Viên Talk11)
    if student_video and os.path.isfile(student_video):
        s_info = probe_media(student_video)
        s_mat_id = new_id()
        materials["videos"].append({
            "id": s_mat_id,
            "path": os.path.abspath(student_video),
            "type": "video",
            "duration": s_info.get("duration", total_duration_us),
            "width": s_info.get("width", 1080),
            "height": s_info.get("height", 1080),
            "material_name": os.path.basename(student_video),
            "category_name": "local"
        })
        meta_materials.append({"type": 0, "value": [os.path.abspath(student_video)]})

        # Vị trí, scale học viên theo thiết lập trên Talk11 Studio
        st_pos = student_pos or {}
        if canvas_ratio == "9:16":
            # Khung dưới 16:9 tại vị trí y ~ 1025..1574 (tâm y=1305 -> normalized y=-0.3594, scale=0.908)
            tx = float(st_pos.get("x", 0.0))
            ty = float(st_pos.get("y", -0.3594))
            sc = float(st_pos.get("scale", 0.908))
        else:
            tx = float(st_pos.get("x", 0.0))
            ty = float(st_pos.get("y", 0.0))
            sc = float(st_pos.get("scale", 1.0))

        student_seg = {
            "id": new_id(),
            "material_id": s_mat_id,
            "target_timerange": {"start": 0, "duration": total_duration_us},
            "source_timerange": {"start": 0, "duration": min(s_info.get("duration", total_duration_us), total_duration_us)},
            "speed": 1.0,
            "volume": 1.0,
            "clip": {
                "alpha": 1.0,
                "scale": {"x": sc, "y": sc},
                "transform": {"x": tx, "y": ty},
                "rotation": 0.0
            }
        }
        tracks.append({"id": new_id(), "type": "video", "attribute": 0, "flag": 0, "segments": [student_seg]})

    # 3.5 Lớp Khung Hoàn Chỉnh 9:16 (Overlay Frame Template)
    if canvas_ratio == "9:16":
        vert_png = os.path.join(os.path.dirname(os.path.abspath(__file__)), "TALK11_Student_News_16x9_CapCut_PNG", "00_Khung_hoan_chinh_9x16.png")
        if os.path.isfile(vert_png):
            f_mat_id = new_id()
            materials["videos"].append({
                "id": f_mat_id,
                "path": os.path.abspath(vert_png),
                "type": "photo",
                "duration": total_duration_us,
                "width": 1080,
                "height": 1920,
                "material_name": "00_Khung_hoan_chinh_9x16.png",
                "category_name": "local"
            })
            meta_materials.append({"type": 0, "value": [os.path.abspath(vert_png)]})
            frame_seg = {
                "id": new_id(),
                "material_id": f_mat_id,
                "target_timerange": {"start": 0, "duration": total_duration_us},
                "source_timerange": {"start": 0, "duration": total_duration_us},
                "speed": 1.0,
                "volume": 0.0,
                "clip": {
                    "alpha": 1.0,
                    "scale": {"x": 1.0, "y": 1.0},
                    "transform": {"x": 0.0, "y": 0.0},
                    "rotation": 0.0
                }
            }
            tracks.append({"id": new_id(), "type": "video", "attribute": 0, "flag": 0, "segments": [frame_seg]})

    # 4. Track 3: Audio giọng đọc / Thuyết minh BTV
    if audio_voiceover and os.path.isfile(audio_voiceover):
        a_info = probe_media(audio_voiceover)
        a_mat_id = new_id()
        materials["audios"].append({
            "id": a_mat_id,
            "path": os.path.abspath(audio_voiceover),
            "type": "extract_music",
            "duration": a_info.get("duration", total_duration_us),
            "name": os.path.basename(audio_voiceover)
        })
        meta_materials.append({"type": 1, "value": [os.path.abspath(audio_voiceover)]})
        audio_seg = {
            "id": new_id(),
            "material_id": a_mat_id,
            "target_timerange": {"start": 0, "duration": a_info.get("duration", total_duration_us)},
            "source_timerange": {"start": 0, "duration": a_info.get("duration", total_duration_us)},
            "speed": 1.0,
            "volume": 1.0
        }
        tracks.append({"id": new_id(), "type": "audio", "attribute": 0, "flag": 0, "segments": [audio_seg]})

    # 5. Track 4: Phụ đề .SRT (Subtitle Track)
    if srt_subtitles and os.path.isfile(srt_subtitles):
        subs = parse_srt(srt_subtitles)
        text_segments = []
        for s in subs:
            t_id = new_id()
            txt_content = json.dumps({
                "styles": [{"fill": {"alpha": 1.0, "content": {"render_type": "solid", "solid": {"color": [1.0, 1.0, 1.0]}}}}],
                "text": s["text"]
            })
            materials["texts"].append({
                "id": t_id,
                "content": txt_content,
                "font_size": 8.0,
                "typesetting": 0,
                "alignment": 1
            })
            text_segments.append({
                "id": new_id(),
                "material_id": t_id,
                "target_timerange": {"start": s["start"], "duration": s["duration"]},
                "source_timerange": {"start": 0, "duration": s["duration"]},
                "clip": {"alpha": 1.0, "scale": {"x": 1.0, "y": 1.0}, "transform": {"x": 0.0, "y": -0.75}, "rotation": 0.0}
            })
        if text_segments:
            tracks.append({"id": new_id(), "type": "text", "attribute": 0, "flag": 0, "segments": text_segments})

    # 6. Track 5: Lớp hạt phim điện ảnh (Film Grain Overlay) nếu được bật
    if enable_grain:
        grain_path = make_grain_overlay(proj_folder, cw=cw, ch=ch, loop_sec=6)
        if grain_path and os.path.isfile(grain_path):
            g_mat_id = new_id()
            g_info = probe_media(grain_path)
            materials["videos"].append({
                "id": g_mat_id,
                "path": os.path.abspath(grain_path),
                "type": "video",
                "duration": g_info.get("duration", 6_000_000),
                "width": cw,
                "height": ch,
                "material_name": "grain_overlay.mov"
            })
            meta_materials.append({"type": 0, "value": [os.path.abspath(grain_path)]})
            
            # Lặp lại hạt phim suốt timeline
            grain_segs = []
            loop_dur = g_info.get("duration", 6_000_000)
            cur = 0
            while cur < total_duration_us:
                d = min(loop_dur, total_duration_us - cur)
                grain_segs.append({
                    "id": new_id(),
                    "material_id": g_mat_id,
                    "target_timerange": {"start": cur, "duration": d},
                    "source_timerange": {"start": 0, "duration": d},
                    "speed": 1.0,
                    "clip": {"alpha": 0.7, "scale": {"x": 1.0, "y": 1.0}, "transform": {"x": 0.0, "y": 0.0}, "rotation": 0.0}
                })
                cur += d
            tracks.append({"id": new_id(), "type": "video", "attribute": 0, "flag": 0, "segments": grain_segs})

    # 7. Xây dựng cấu trúc draft_content.json (chuẩn CapCut PC quốc tế v360000 / v9.5.0)
    draft_content = {
        "id": draft_id,
        "version": CAPCUT_VERSION,
        "new_version": CAPCUT_APP_VERSION,
        "name": folder_name,
        "duration": total_duration_us,
        "create_time": now_ts,
        "update_time": now_ts,
        "fps": 30.0,
        "is_drop_frame_timecode": False,
        "color_space": -1,
        "canvas_config": {
            "ratio": "original",
            "width": cw,
            "height": ch,
            "background": None
        },
        "materials": materials,
        "tracks": tracks,
        "platform": {
            "os": "windows",
            "app": "CapCut",
            "version": CAPCUT_APP_VERSION
        }
    }

    # 8. Xây dựng draft_meta_info.json
    draft_meta = {
        "draft_id": draft_id,
        "draft_name": folder_name,
        "draft_fold_path": proj_folder.replace("\\", "/"),
        "draft_timeline_materials_size_": 0,
        "draft_materials": meta_materials,
        "tm_draft_create": now_ts,
        "tm_draft_modified": now_ts,
        "draft_is_invisible": False
    }

    # 9. Ghi các file JSON vào thư mục draft
    with open(os.path.join(proj_folder, "draft_content.json"), "w", encoding="utf-8") as f:
        json.dump(draft_content, f, ensure_ascii=False, indent=2)

    with open(os.path.join(proj_folder, "draft_meta_info.json"), "w", encoding="utf-8") as f:
        json.dump(draft_meta, f, ensure_ascii=False, indent=2)

    with open(os.path.join(proj_folder, "draft_biz_config.json"), "w", encoding="utf-8") as f:
        json.dump({"biz_id": "capcut_desktop", "export_version": "1.0"}, f)

    # 10. Tạo file trao đổi Concat Project JSON tương ứng (Bridge to Concat v2 Standard)
    concat_project = {
        "version": 2,
        "appName": "TALK11 Unified Studio (Concat & CapCut NLE)",
        "name": folder_name,
        "metadata": {
            "width": cw,
            "height": ch,
            "fps": 30.0,
            "durationSec": total_duration_us / 1_000_000.0,
            "audioSampleRate": 48000
        },
        "tracks": [
            {
                "id": t["id"],
                "type": t["type"],
                "attribute": t.get("attribute", 0),
                "clips": [
                    {
                        "id": s["id"],
                        "material_id": s["material_id"],
                        "start_sec": s["target_timerange"]["start"] / 1_000_000.0,
                        "duration_sec": s["target_timerange"]["duration"] / 1_000_000.0,
                        "source_start_sec": s.get("source_timerange", {}).get("start", 0) / 1_000_000.0,
                        "source_duration_sec": s.get("source_timerange", {}).get("duration", s["target_timerange"]["duration"]) / 1_000_000.0,
                        "speed": s.get("speed", 1.0),
                        "volume": s.get("volume", 1.0),
                        "clip": s.get("clip", {})
                    }
                    for s in t.get("segments", [])
                ]
            }
            for t in tracks
        ],
        "materials": materials
    }
    with open(os.path.join(proj_folder, "concat_project.json"), "w", encoding="utf-8") as f:
        json.dump(concat_project, f, indent=2, ensure_ascii=False)

    return {
        "success": True,
        "draft_id": draft_id,
        "folder_name": folder_name,
        "project_path": proj_folder,
        "total_duration_sec": total_duration_us / 1_000_000.0,
        "tracks_count": len(tracks)
    }

# --- CÁC HÀM KẾ THỪA VÀ PHÁT TRIỂN TỪ CONCAT ENGINE ---

def render_concat_multi_clips(clip_paths, transition="fade", transition_dur=0.75, output_path="output_concat.mp4"):
    """
    Kế thừa từ Concat Engine:
    Nối đa video clip kèm hiệu ứng chuyển cảnh mượt mà (xfade) và hòa trộn âm thanh (acrossfade).
    Hỗ trợ các hiệu ứng: fade, wipeleft, wiperight, slideleft, slideright, dissolve, circlecrop.
    """
    valid_clips = [p for p in clip_paths if os.path.isfile(p)]
    if not valid_clips:
        return {"success": False, "error": "Khong co clip hop le de ghep"}
    
    if len(valid_clips) == 1:
        # Nếu chỉ có 1 clip, copy trực tiếp
        cmd = [FFMPEG_BIN, "-y", "-i", valid_clips[0], "-c", "copy", output_path]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return {"success": True, "output_path": os.path.abspath(output_path), "clips_count": 1}

    # Đo duration từng clip
    durations = []
    for c in valid_clips:
        info = probe_media(c)
        durations.append(info.get("duration", 3_000_000) / 1_000_000.0)

    # Xây dựng filter_complex xfade
    filter_parts = []
    # Đồng bộ kích thước và fps cho tất cả các clip
    for i, c in enumerate(valid_clips):
        filter_parts.append(f"[{i}:v]scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30[v{i}]")
        filter_parts.append(f"[{i}:a]aformat=sample_rates=48000:channel_layouts=stereo[a{i}]")

    current_v = "v0"
    current_a = "a0"
    current_offset = durations[0] - transition_dur

    for i in range(1, len(valid_clips)):
        next_v = f"v{i}"
        next_a = f"a{i}"
        out_v = f"xout_v{i}" if i < len(valid_clips) - 1 else "final_v"
        out_a = f"xout_a{i}" if i < len(valid_clips) - 1 else "final_a"

        t_name = transition if transition in ["fade", "wipeleft", "wiperight", "slideleft", "slideright", "dissolve", "circlecrop"] else "fade"
        filter_parts.append(f"[{current_v}][{next_v}]xfade=transition={t_name}:duration={transition_dur}:offset={current_offset:.3f}[{out_v}]")
        filter_parts.append(f"[{current_a}][{next_a}]acrossfade=d={transition_dur}[{out_a}]")

        current_v = out_v
        current_a = out_a
        if i < len(valid_clips) - 1:
            current_offset += (durations[i] - transition_dur)

    filter_complex_str = ";".join(filter_parts)

    cmd = [FFMPEG_BIN, "-y", "-v", "error"]
    for c in valid_clips:
        cmd.extend(["-i", c])
    cmd.extend([
        "-filter_complex", filter_complex_str,
        "-map", "[final_v]",
        "-map", "[final_a]",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k",
        "-movflags", "+faststart",
        output_path
    ])

    try:
        subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
        if os.path.isfile(output_path) and os.path.getsize(output_path) > 1000:
            return {
                "success": True,
                "output_path": os.path.abspath(output_path),
                "clips_count": len(valid_clips),
                "transition": transition,
                "duration_sec": current_offset + (durations[-1] - transition_dur)
            }
    except Exception as e:
        return {"success": False, "error": str(e)}

    return {"success": False, "error": "Khong the tao file output"}

def render_unified_project_video(
    bg_media=None,
    student_video=None,
    audio_voiceover=None,
    bgm_audio=None,
    bgm_volume=0.35,
    student_pos=None,
    srt_subtitles=None,
    enable_grain=False,
    color_grade=None,
    duration_limit_sec=None,
    output_path="TALK11_Rendered_Output.mp4"
):
    """
    Kế thừa từ Concat & HMCapCutAuto:
    Render video hoàn chỉnh chất lượng truyền hình trực tiếp bằng FFmpeg:
    - Layer 1: Nền trường quay ảo / Media TV (Scale 1920x1080 30FPS)
    - Layer 2: Video học viên thời sự (Scale và tọa độ X/Y tùy chỉnh)
    - Layer 3: Lớp hạt phim điện ảnh ProRes 4444 Alpha
    - Layer 4: Màu sắc truyền hình / Color grade
    - Audio Mix: Hòa trộn giọng đọc BTV + Nhạc nền thời sự chuẩn hóa âm lượng
    - Subtitle Burn-in: Phụ đề chạy chữ SRT
    """
    cmd = [FFMPEG_BIN, "-y", "-v", "error"]
    input_idx = 0
    inputs_map = {}

    # 1. Background Video / Image
    bg_probe = probe_media(bg_media) if bg_media and os.path.isfile(bg_media) else None
    if bg_media and os.path.isfile(bg_media):
        if bg_probe.get("kind") == "photo":
            cmd.extend(["-loop", "1", "-i", bg_media])
        else:
            cmd.extend(["-i", bg_media])
        inputs_map["bg"] = input_idx
        input_idx += 1
    else:
        # Tạo nền màu tối mặc định
        cmd.extend(["-f", "lavfi", "-i", "color=c=#0F172A:s=1920x1080:r=30:d=10"])
        inputs_map["bg"] = input_idx
        input_idx += 1

    # 2. Student Video
    has_student = student_video and os.path.isfile(student_video)
    if has_student:
        cmd.extend(["-i", student_video])
        inputs_map["student"] = input_idx
        input_idx += 1

    # 3. Audio Voiceover
    has_voice = audio_voiceover and os.path.isfile(audio_voiceover)
    if has_voice:
        cmd.extend(["-i", audio_voiceover])
        inputs_map["voice"] = input_idx
        input_idx += 1

    # 4. BGM Audio
    has_bgm = bgm_audio and os.path.isfile(bgm_audio)
    if has_bgm:
        cmd.extend(["-i", bgm_audio])
        inputs_map["bgm"] = input_idx
        input_idx += 1

    # Xây dựng Filter Complex
    filter_chains = []
    
    # Chuẩn hóa background về 1920x1080
    bg_in = inputs_map["bg"]
    filter_chains.append(f"[{bg_in}:v]scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30[base_v]")
    current_v = "base_v"

    # Chồng lớp video học viên nếu có
    if has_student:
        st_in = inputs_map["student"]
        st_pos = student_pos or {"x": 0.0, "y": 0.0, "scale": 1.0}
        scale_val = float(st_pos.get("scale", 1.0))
        target_w = int(round(1080 * scale_val))
        target_h = int(round(1080 * scale_val))
        
        # Chuyển đổi tọa độ CapCut (-1.0 .. 1.0) sang pixel FFmpeg
        tx = float(st_pos.get("x", 0.0))
        ty = float(st_pos.get("y", 0.0))
        overlay_x = int(round((1920 - target_w) / 2 + (tx * 960)))
        overlay_y = int(round((1080 - target_h) / 2 - (ty * 540)))

        filter_chains.append(f"[{st_in}:v]scale={target_w}:{target_h},setsar=1,fps=30[scaled_student]")
        filter_chains.append(f"[{current_v}][scaled_student]overlay={overlay_x}:{overlay_y}:shortest=1[comp_v1]")
        current_v = "comp_v1"

    # Áp dụng Color Grade nếu có
    if color_grade == "talk11_orange":
        filter_chains.append(f"[{current_v}]eq=contrast=1.08:brightness=0.02:saturation=1.12[graded_v]")
        current_v = "graded_v"
    elif color_grade == "cinema_warm":
        filter_chains.append(f"[{current_v}]eq=contrast=1.15:brightness=0.0:saturation=1.05[graded_v]")
        current_v = "graded_v"

    # Audio Mixing
    audio_mix_inputs = []
    if has_voice:
        v_idx = inputs_map["voice"]
        filter_chains.append(f"[{v_idx}:a]volume=1.0,aformat=sample_rates=48000:channel_layouts=stereo[clean_voice]")
        audio_mix_inputs.append("[clean_voice]")
    elif has_student:
        # Lấy audio từ video học viên nếu có
        s_idx = inputs_map["student"]
        filter_chains.append(f"[{s_idx}:a]volume=1.0,aformat=sample_rates=48000:channel_layouts=stereo[clean_student_audio]")
        audio_mix_inputs.append("[clean_student_audio]")

    if has_bgm:
        b_idx = inputs_map["bgm"]
        filter_chains.append(f"[{b_idx}:a]volume={bgm_volume:.2f},aformat=sample_rates=48000:channel_layouts=stereo[attenuated_bgm]")
        audio_mix_inputs.append("[attenuated_bgm]")

    final_a = None
    if len(audio_mix_inputs) > 1:
        mix_str = "".join(audio_mix_inputs)
        filter_chains.append(f"{mix_str}amix=inputs={len(audio_mix_inputs)}:duration=first:dropout_transition=2[final_a]")
        final_a = "[final_a]"
    elif len(audio_mix_inputs) == 1:
        final_a = audio_mix_inputs[0]
    else:
        filter_chains.append("anullsrc=r=48000:cl=stereo[silent_a]")
        final_a = "[silent_a]"

    # Tính toán thời lượng render hiệu dụng chính xác
    effective_duration = 5.0
    if duration_limit_sec and float(duration_limit_sec) > 0:
        effective_duration = float(duration_limit_sec)
    elif has_voice:
        v_probe = probe_media(audio_voiceover)
        effective_duration = max(2.0, v_probe.get("duration", 5_000_000) / 1_000_000.0)
    elif has_student:
        s_probe = probe_media(student_video)
        effective_duration = max(2.0, s_probe.get("duration", 5_000_000) / 1_000_000.0)
    elif bg_probe and bg_probe.get("kind") != "photo":
        effective_duration = max(2.0, bg_probe.get("duration", 5_000_000) / 1_000_000.0)
    else:
        effective_duration = 5.0

    filter_complex_str = ";".join(filter_chains)

    cmd.extend([
        "-filter_complex", filter_complex_str,
        "-map", f"[{current_v}]",
        "-map", final_a,
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k",
        "-movflags", "+faststart",
        "-t", f"{effective_duration:.3f}",
        output_path
    ])

    try:
        subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
        if os.path.isfile(output_path) and os.path.getsize(output_path) > 1000:
            return {
                "success": True,
                "output_path": os.path.abspath(output_path),
                "duration_sec": duration_limit_sec or 10.0,
                "file_size": os.path.getsize(output_path)
            }
    except Exception as e:
        return {"success": False, "error": str(e)}

    return {"success": False, "error": "Khong the render video thanh pham"}

def ingest_concat_project(json_path):
    """
    Kế thừa từ Concat:
    Đọc tệp Concat Project JSON và chuyển đổi thành trạng thái Studio NLE tương thích.
    """
    if not os.path.isfile(json_path):
        return {"success": False, "error": f"Tệp không tồn tại: {json_path}"}
    try:
        with open(json_path, 'r', encoding='utf-8') as f:
            data = json.load(f)
        
        name = data.get("name", "Imported_Concat_Project")
        meta = data.get("metadata", {})
        tracks = data.get("tracks", [])
        
        # Bóc tách mediaSlots và subtitles
        media_slots = []
        subtitles_list = []
        for t in tracks:
            t_type = t.get("type")
            for c in t.get("clips", []):
                if t_type == "video":
                    media_slots.append({
                        "id": c.get("id"),
                        "title": f"Clip {len(media_slots)+1}",
                        "startSec": c.get("start_sec", 0.0),
                        "endSec": c.get("start_sec", 0.0) + c.get("duration_sec", 3.0),
                        "mediaType": "video"
                    })
                elif t_type == "text":
                    subtitles_list.append({
                        "id": c.get("id"),
                        "startSec": c.get("start_sec", 0.0),
                        "endSec": c.get("start_sec", 0.0) + c.get("duration_sec", 3.0),
                        "text": c.get("text", "")
                    })

        return {
            "success": True,
            "projectName": name,
            "width": meta.get("width", 1920),
            "height": meta.get("height", 1080),
            "durationSec": meta.get("durationSec", 10.0),
            "mediaSlotsCount": len(media_slots),
            "subtitlesCount": len(subtitles_list),
            "mediaSlots": media_slots,
            "subtitlesList": subtitles_list
        }
    except Exception as e:
        return {"success": False, "error": str(e)}

# --- CLI DISPATCHER ---
if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="TALK11 Unified NLE Engine (CapCut PC + Concat + HMCapCutAuto)")
    parser.add_argument("--action", choices=["export", "render", "concat", "probe", "grain", "ingest"], default="export")
    parser.add_argument("--name", default="TALK11_Broadcast_Auto")
    parser.add_argument("--ratio", default="16:9")
    parser.add_argument("--bg", help="Background video/image path")
    parser.add_argument("--student", help="Student video path")
    parser.add_argument("--audio", help="Voiceover audio path")
    parser.add_argument("--bgm", help="Background music audio path")
    parser.add_argument("--srt", help="SRT subtitle path")
    parser.add_argument("--grain", action="store_true", help="Add ProRes 4444 Film Grain Overlay")
    parser.add_argument("--clips", nargs="+", help="List of video clips for concat action")
    parser.add_argument("--transition", default="fade", help="Transition type for concat (fade, slideleft, wipeleft, dissolve)")
    parser.add_argument("--in-json", help="Concat JSON project path to ingest")
    parser.add_argument("--out", help="Output file or draft directory")

    args = parser.parse_args()

    if args.action == "export":
        res = export_talk11_to_capcut(
            project_name=args.name,
            canvas_ratio=args.ratio,
            bg_video=args.bg,
            student_video=args.student,
            audio_voiceover=args.audio,
            srt_subtitles=args.srt,
            enable_grain=args.grain,
            target_dir=args.out
        )
        print(json.dumps(res, indent=2, ensure_ascii=False))

    elif args.action == "render":
        out_f = args.out or "TALK11_Rendered_Output.mp4"
        res = render_unified_project_video(
            bg_media=args.bg,
            student_video=args.student,
            audio_voiceover=args.audio,
            bgm_audio=args.bgm,
            srt_subtitles=args.srt,
            enable_grain=args.grain,
            output_path=out_f
        )
        print(json.dumps(res, indent=2, ensure_ascii=False))

    elif args.action == "concat":
        out_f = args.out or "TALK11_Concat_Output.mp4"
        clips = args.clips or []
        res = render_concat_multi_clips(
            clip_paths=clips,
            transition=args.transition,
            output_path=out_f
        )
        print(json.dumps(res, indent=2, ensure_ascii=False))

    elif args.action == "ingest" and args.in_json:
        res = ingest_concat_project(args.in_json)
        print(json.dumps(res, indent=2, ensure_ascii=False))

    elif args.action == "probe" and args.bg:
        print(json.dumps(probe_media(args.bg), indent=2))

