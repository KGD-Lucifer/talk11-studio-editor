import os
import sys
import argparse
import subprocess
import cv2
import numpy as np
import onnxruntime as ort

from PIL import Image, ImageOps

def get_auto_downsample_ratio(h, w, user_ratio=None):
    if user_ratio is not None and user_ratio > 0:
        return float(user_ratio)
    max_dim = max(h, w)
    if max_dim <= 512:
        return 1.0
    # Chuẩn kỹ thuật RVM & CapCut: tỷ lệ downsample giữ kích thước đặc trưng mạng nơ-ron ~256-512px
    ratio = 512.0 / max_dim
    return float(np.clip(ratio, 0.15, 0.40))

def apply_davinci_delta_despill(fgr_3d, despill_strength=0.5):
    """
    DaVinci Resolve Delta Keyer Smart Despill Engine:
    Khử sạch triệt để hiện tượng ám màu phông xanh (green spill) và phản quang đèn trường quay
    vào viền tóc và da mà không làm mất màu sắc tự nhiên của chủ thể.
    fgr_3d: np.float32 [0.0 .. 1.0] in RGB
    """
    if despill_strength <= 0:
        return fgr_3d
    
    r = fgr_3d[:, :, 0]
    g = fgr_3d[:, :, 1]
    b = fgr_3d[:, :, 2]

    # DaVinci Delta Keyer standard: clamp excess green
    rb_avg = (r + b) * 0.5
    excess_green = np.maximum(0.0, g - rb_avg)
    g_despilled = g - excess_green * float(despill_strength)

    out = np.stack([r, g_despilled, b], axis=-1)
    return np.clip(out, 0.0, 1.0)

def apply_core_matte_protection(pha_clean, core_protect_level=0.85):
    """
    Photoshop Select & Mask Core Matte Protection:
    Bảo vệ kiên cố 100% ruột thân thể và trang phục, ép alpha đạt tuyệt đối 1.0.
    """
    if core_protect_level <= 0:
        return pha_clean
    core_mask = pha_clean >= max(0.5, 0.85 * core_protect_level)
    pha_protected = pha_clean.copy()
    pha_protected[core_mask] = 1.0
    return pha_protected

def prune_peripheral_clutter_and_islands(pha_clean, fgr_3d, h, w):
    """
    Remove only small, weak matte islands far from the main opaque subject.
    Preserve plausible detached hair wisps and avoid color-based edge deletion.
    """
    if h < 20 or w < 20:
        return pha_clean
    pha_out = pha_clean.copy()

    core_mask = pha_out > 0.65
    fringe_mask = (pha_out > 0.08).astype(np.uint8)
    num_labels, labels, stats, centroids = cv2.connectedComponentsWithStats(
        fringe_mask, connectivity=8
    )
    if num_labels <= 1:
        return pha_out

    center_x = w * 0.5
    core_labels = labels[core_mask]
    core_counts = np.bincount(core_labels, minlength=num_labels)
    label_ids = np.arange(1, num_labels)
    dist_x = np.abs(centroids[1:, 0] - center_x) / max(1.0, center_x)
    scores = core_counts[1:] / (1.0 + dist_x * 0.8)
    if not np.any(scores > 0):
        return pha_out
    best_lbl = int(label_ids[np.argmax(scores)])

    main_core = ((labels == best_lbl) & core_mask).astype(np.uint8)
    env_r = max(15, min(80, int(max(h, w) * 0.04)))
    distance_to_core = cv2.distanceTransform(
        1 - main_core,
        cv2.DIST_L2,
        cv2.DIST_MASK_5
    )
    reach_envelope = distance_to_core <= env_r

    # Keep connected strands that reach the subject envelope. Only remove tiny,
    # low-confidence components well outside it; isolated fine hair can remain.
    min_area = max(12, int(h * w * 0.00002))
    for lbl in range(1, num_labels):
        area = stats[lbl, cv2.CC_STAT_AREA]
        if area > min_area:
            continue
        x = stats[lbl, cv2.CC_STAT_LEFT]
        y = stats[lbl, cv2.CC_STAT_TOP]
        component_w = stats[lbl, cv2.CC_STAT_WIDTH]
        component_h = stats[lbl, cv2.CC_STAT_HEIGHT]
        component_labels = labels[y:y + component_h, x:x + component_w]
        component = component_labels == lbl
        envelope_roi = reach_envelope[y:y + component_h, x:x + component_w]
        if np.any(component & envelope_roi):
            continue

        alpha_roi = pha_out[y:y + component_h, x:x + component_w]
        values = alpha_roi[component]
        if float(values.mean()) < 0.35 and float(values.max()) < 0.65:
            alpha_roi[component] = 0.0

    return pha_out


def get_onnx_execution_providers(available_providers=None):
    """Prefer a locally available GPU provider and retain CPU as the fallback."""
    available = set(
        ort.get_available_providers()
        if available_providers is None
        else available_providers
    )
    preferred = [
        'CUDAExecutionProvider',
        'DmlExecutionProvider',
        'CPUExecutionProvider'
    ]
    providers = [provider for provider in preferred if provider in available]
    if not providers:
        raise RuntimeError(f"No supported ONNX Runtime execution provider is available: {sorted(available)}")
    return providers

def refine_matte_world_class(fgr_3d, pha_raw, h, w, hair_detail=0.75, core_protect=0.85, despill=0.5, choke_px=0, prune_clutter=True):
    """
    Preserve RVM's continuous alpha transitions while allowing weak hair alpha
    to survive the background cutoff.
    """
    hair_detail = float(np.clip(hair_detail, 0.0, 1.0))
    core_protect = float(np.clip(core_protect, 0.0, 1.0))
    edge_cleanup = float(np.clip(choke_px, 0, 4))

    # Hair detail lowers the cleanup floor; edge cleanup only raises it slightly.
    bg_thresh = 0.015 * (1.0 - 0.9 * hair_detail) + 0.001 * edge_cleanup
    core_thresh = max(0.92, 0.985 - (1.0 - core_protect) * 0.05)
    pha_clean = np.where(pha_raw <= bg_thresh, 0.0, pha_raw).astype(np.float32, copy=False)

    # Protect only the stable interior of the subject. Hardening every high-alpha
    # pixel also hardens semi-transparent hair edges.
    core_candidates = (pha_raw >= core_thresh).astype(np.uint8)
    stable_core = cv2.erode(
        core_candidates,
        cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)),
        iterations=1
    )
    if core_protect > 0:
        pha_clean[stable_core > 0] = 1.0

    if prune_clutter:
        pha_clean = prune_peripheral_clutter_and_islands(pha_clean, fgr_3d, h, w)

    fgr_despilled = apply_davinci_delta_despill(fgr_3d, despill_strength=despill)
    edge_weight = 4.0 * pha_clean * (1.0 - pha_clean)
    fgr_clean = fgr_3d + (fgr_despilled - fgr_3d) * edge_weight[..., None]

    return fgr_clean, np.clip(pha_clean, 0.0, 1.0)

def process_image_or_video(input_path, output_path, model_path='03_ASSETS/models/rvm/rvm_mobilenetv3_fp32.onnx',
                           downsample_ratio=None, output_format='auto',
                           hair_detail=0.75, core_protect=0.85, despill=0.5, choke_px=0):
    root_dir = os.path.dirname(os.path.abspath(__file__))
    if not os.path.isabs(model_path):
        model_path = os.path.join(root_dir, model_path)
    print(f"Loading World-Class RVM ONNX Model from: {model_path}...")
    opts = ort.SessionOptions()
    opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
    opts.intra_op_num_threads = min(4, os.cpu_count() or 4)
    opts.inter_op_num_threads = 1
    
    providers = get_onnx_execution_providers()
    sess = ort.InferenceSession(model_path, opts, providers=providers)
    print(f"ONNX Runtime providers: {', '.join(sess.get_providers())}")
    
    ext = os.path.splitext(input_path)[1].lower()
    out_ext = os.path.splitext(output_path)[1].lower()
    is_image = ext in ['.jpg', '.jpeg', '.png', '.webp', '.bmp']
    
    # Auto determine format if not specified
    if output_format == 'auto':
        if is_image:
            output_format = 'image_bgra'
        elif out_ext == '.webm':
            output_format = 'transparent_webm'
        elif 'alpha' in output_path.lower():
            output_format = 'alpha_matte'
        else:
            output_format = 'green_screen'

    print(f"Executing Mode: {output_format} | HairDetail: {hair_detail} | CoreProtect: {core_protect} | Despill: {despill} | EdgeCleanup: {choke_px}")
    ffmpeg_bin = os.path.join(
        root_dir,
        'remotion-prompt-to-video',
        'node_modules',
        '@remotion',
        'compositor-win32-x64-msvc',
        'ffmpeg.exe'
    )

    if is_image:
        # Hỗ trợ đường dẫn Unicode trên Windows và chuẩn hóa EXIF orientation
        try:
            pil_img = Image.open(input_path)
            pil_img = ImageOps.exif_transpose(pil_img)
            orig_alpha = None
            if pil_img.mode in ('RGBA', 'LA') or (pil_img.mode == 'P' and 'transparency' in pil_img.info):
                rgba = pil_img.convert('RGBA')
                orig_alpha = np.array(rgba.split()[-1], dtype=np.float32) / 255.0
                pil_rgb = rgba.convert('RGB')
            else:
                pil_rgb = pil_img.convert('RGB')
            img_rgb = np.array(pil_rgb, dtype=np.float32) / 255.0
        except Exception as e:
            # Fallback numpy/cv2
            with open(input_path, 'rb') as f:
                raw_bytes = np.frombuffer(f.read(), np.uint8)
            img_bgr = cv2.imdecode(raw_bytes, cv2.IMREAD_COLOR)
            if img_bgr is None:
                print(f"Error: Cannot read image {input_path}")
                return False
            img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
            orig_alpha = None
            
        h, w = img_rgb.shape[:2]
        effective_ds = get_auto_downsample_ratio(h, w, downsample_ratio)
        print(f"Processing Image: {w}x{h}, auto downsample_ratio={effective_ds:.3f}")
        
        src = np.transpose(img_rgb, (2, 0, 1))[None, ...]
        
        rec = [np.zeros([1, 1, 1, 1], dtype=np.float32)] * 4
        ds = np.array([effective_ds], dtype=np.float32)
        
        # Warm-up recurrent passes
        for _ in range(4):
            fgr, pha, *rec = sess.run([], {
                'src': src,
                'r1i': rec[0],
                'r2i': rec[1],
                'r3i': rec[2],
                'r4i': rec[3],
                'downsample_ratio': ds
            })
            
        pha_2d = pha[0, 0] # (H, W)
        fgr_3d = np.transpose(fgr[0], (1, 2, 0)) # (H, W, 3) in RGB
        
        # Áp dụng CapCut Pro & DaVinci Continuous Refinement
        fgr_clean, pha_clean = refine_matte_world_class(
            fgr_3d, pha_2d, h, w,
            hair_detail=hair_detail,
            core_protect=core_protect,
            despill=despill,
            choke_px=choke_px
        )

        # Bảo toàn kênh alpha có sẵn từ trước nếu có
        if orig_alpha is not None:
            pha_clean = np.minimum(pha_clean, orig_alpha)

        fgr_bgr = cv2.cvtColor((fgr_clean * 255.0).clip(0, 255).astype(np.uint8), cv2.COLOR_RGB2BGR)
        pha_u8 = (pha_clean * 255.0).clip(0, 255).astype(np.uint8)
        
        os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
        if output_format == 'alpha_matte':
            is_ok, buf = cv2.imencode('.png', pha_u8)
            if is_ok:
                with open(output_path, 'wb') as f:
                    f.write(buf.tobytes())
        elif output_format == 'green_screen':
            green_bg = np.array([0, 255, 0], dtype=np.uint8)
            alpha_f = pha_clean[..., None]
            comp = (fgr_bgr * alpha_f + green_bg * (1.0 - alpha_f)).clip(0, 255).astype(np.uint8)
            is_ok, buf = cv2.imencode('.png', comp)
            if is_ok:
                with open(output_path, 'wb') as f:
                    f.write(buf.tobytes())
        else:
            bgra = cv2.merge([fgr_bgr[:, :, 0], fgr_bgr[:, :, 1], fgr_bgr[:, :, 2], pha_u8])
            is_ok, buf = cv2.imencode('.png', bgra)
            if is_ok:
                with open(output_path, 'wb') as f:
                    f.write(buf.tobytes())

        print(f"Saved world-class cutout image to: {output_path}")
        return True
    else:
        # Video Processing
        cap = cv2.VideoCapture(input_path)
        if not cap.isOpened():
            print(f"Error: Cannot open video {input_path}")
            return False
            
        w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        
        effective_ds = get_auto_downsample_ratio(h, w, downsample_ratio)
        print(f"Processing Video: {w}x{h} @ {fps:.1f} FPS, {total_frames} frames, auto downsample_ratio={effective_ds:.3f}")

        # Setup output pipe / writer
        ffmpeg_proc = None
        writer = None
        temp_raw_out = None

        if output_format == 'transparent_webm' and os.path.exists(ffmpeg_bin):
            cmd = [
                ffmpeg_bin, '-y', '-loglevel', 'error',
                '-f', 'image2pipe',
                '-vcodec', 'png',
                '-r', str(fps),
                '-i', '-',
                '-i', input_path,
                '-map', '0:v:0',
                '-map', '1:a?',
                '-c:v', 'libvpx-vp9',
                '-pix_fmt', 'yuva420p',
                '-auto-alt-ref', '0',
                '-b:v', '8M',
                '-c:a', 'libopus'
            ]
            if total_frames:
                cmd.extend(['-t', str(total_frames / fps)])
            cmd.append(output_path)
            ffmpeg_proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        elif output_format == 'transparent_webm':
            cap.release()
            raise FileNotFoundError(f'FFmpeg encoder not found: {ffmpeg_bin}')
        else:
            temp_raw_out = output_path + '.raw.avi'
            fourcc = cv2.VideoWriter_fourcc(*'MJPG')
            writer = cv2.VideoWriter(temp_raw_out, fourcc, fps, (w, h))

        rec = [np.zeros([1, 1, 1, 1], dtype=np.float32)] * 4
        ds = np.array([effective_ds], dtype=np.float32)
        
        # Temporal Coherence Buffer (Khử nhấp nháy chuyển động kiểu DaVinci / AE Rotobrush)
        prev_pha = None

        frame_idx = 0
        while True:
            ret, frame = cap.read()
            if not ret:
                break
                
            img_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
            src = np.transpose(img_rgb, (2, 0, 1))[None, ...]
            
            fgr, pha, *rec = sess.run([], {
                'src': src,
                'r1i': rec[0],
                'r2i': rec[1],
                'r3i': rec[2],
                'r4i': rec[3],
                'downsample_ratio': ds
            })
            
            pha_2d = pha[0, 0] # (H, W)
            fgr_3d = np.transpose(fgr[0], (1, 2, 0)) # (H, W, 3) in RGB
            
            # Hybrid Refinement Pipeline
            fgr_clean, pha_clean = refine_matte_world_class(
                fgr_3d, pha_2d, h, w,
                hair_detail=hair_detail,
                core_protect=core_protect,
                despill=despill,
                choke_px=choke_px
            )

            # Video Temporal Coherence Filter
            if prev_pha is not None:
                motion_diff = np.abs(pha_clean - prev_pha)
                # Vùng ổn định làm mượt 35%, vùng cử động nhanh giữ nguyên không trễ
                smooth_mask = (motion_diff < 0.18)
                pha_clean = np.where(smooth_mask, prev_pha * 0.35 + pha_clean * 0.65, pha_clean)
            prev_pha = pha_clean.copy()

            fgr_bgr = cv2.cvtColor((fgr_clean * 255.0).clip(0, 255).astype(np.uint8), cv2.COLOR_RGB2BGR)
            pha_u8 = (pha_clean * 255.0).clip(0, 255).astype(np.uint8)

            if output_format == 'transparent_webm' and ffmpeg_proc:
                bgra = cv2.merge([fgr_bgr[:, :, 0], fgr_bgr[:, :, 1], fgr_bgr[:, :, 2], pha_u8])
                _, png_buf = cv2.imencode('.png', bgra)
                ffmpeg_proc.stdin.write(png_buf.tobytes())
            elif output_format == 'alpha_matte':
                matte_bgr = cv2.cvtColor(pha_u8, cv2.COLOR_GRAY2BGR)
                writer.write(matte_bgr)
            else:
                # Composite over green screen (#00FF00) cho studio chroma keying
                green_bg = np.array([0, 255, 0], dtype=np.uint8)
                alpha_f = pha_clean[..., None]
                comp_bgr = (fgr_bgr * alpha_f + green_bg * (1.0 - alpha_f)).clip(0, 255).astype(np.uint8)
                writer.write(comp_bgr)

            frame_idx += 1
            if frame_idx % 30 == 0:
                print(f"  Frame {frame_idx}/{total_frames} ({frame_idx/max(1, total_frames)*100:.1f}%)")
                
        cap.release()
        
        if ffmpeg_proc:
            ffmpeg_proc.stdin.close()
            ffmpeg_return_code = ffmpeg_proc.wait()
            if ffmpeg_return_code != 0 or not os.path.exists(output_path) or os.path.getsize(output_path) == 0:
                print(f"FFmpeg transparent WebM export failed with exit code {ffmpeg_return_code}", file=sys.stderr)
                return False
            print(f"Transparent WebM VP9 Matting saved: {output_path}")
            return True
        else:
            writer.release()
            if os.path.exists(ffmpeg_bin):
                try:
                    subprocess.run(
                        [
                            ffmpeg_bin, '-y', '-i', temp_raw_out,
                            '-c:v', 'libx264', '-pix_fmt', 'yuv420p', output_path
                        ],
                        check=True,
                        stdout=subprocess.DEVNULL,
                        stderr=subprocess.PIPE,
                        text=True
                    )
                except subprocess.CalledProcessError as exc:
                    if os.path.exists(temp_raw_out):
                        os.remove(temp_raw_out)
                    print(f"FFmpeg video export failed: {exc.stderr.strip()}", file=sys.stderr)
                    return False

                if not os.path.exists(output_path) or os.path.getsize(output_path) == 0:
                    if os.path.exists(temp_raw_out):
                        os.remove(temp_raw_out)
                    print("FFmpeg video export produced no output file.", file=sys.stderr)
                    return False
                os.remove(temp_raw_out)
            else:
                if out_ext != '.avi':
                    os.remove(temp_raw_out)
                    print(
                        f"FFmpeg is required to encode {out_ext or 'this output format'}.",
                        file=sys.stderr
                    )
                    return False
                os.replace(temp_raw_out, output_path)
            print(f"Video RVM Matting finished: {output_path}")
            return True

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--input', '-i', required=True, help='Path to input image or video')
    parser.add_argument('--output', '-o', required=True, help='Path to output file')
    parser.add_argument('--model', '-m', default='03_ASSETS/models/rvm/rvm_mobilenetv3_fp32.onnx', help='Path to RVM ONNX model')
    parser.add_argument('--downsample', '-d', type=float, default=None, help='Downsample ratio (None for auto)')
    parser.add_argument('--format', '-f', choices=['auto', 'green_screen', 'transparent_webm', 'alpha_matte', 'image_bgra'], default='auto', help='Output format')
    parser.add_argument('--hair-detail', type=float, default=0.75, help='Hair detail recovery strength (0.0 - 1.0)')
    parser.add_argument('--core-protect', type=float, default=0.85, help='Solid core white shirt protection strength (0.0 - 1.0)')
    parser.add_argument('--despill', type=float, default=0.5, help='DaVinci Delta Keyer despill factor (0.0 - 1.0)')
    parser.add_argument('--choke', type=int, default=0, help='Subtle low-alpha edge cleanup strength (0 - 4)')
    args = parser.parse_args()
    
    succeeded = process_image_or_video(
        input_path=args.input,
        output_path=args.output,
        model_path=args.model,
        downsample_ratio=args.downsample,
        output_format=args.format,
        hair_detail=args.hair_detail,
        core_protect=args.core_protect,
        despill=args.despill,
        choke_px=args.choke
    )
    if not succeeded:
        sys.exit(1)
