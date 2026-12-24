"""
TALK11 BROADCAST STUDIO - COMPREHENSIVE BACKGROUND REMOVAL TEST SUITE
Evaluates background removal accuracy, alpha integrity, and edge characteristics
across all 8 required test categories.
"""
import os
import sys
import unittest
import numpy as np
import cv2
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

import tach_nen_rvm_capcut as rvm
import tach_nen_chatgpt_ai as chatgpt_ai

# Video mau 'tach nen capcut' (7,4 GB) da duoc chuyen ra ../_LUU_TRU
CAPCUT_SAMPLES = os.path.join(ROOT, 'tách nền capcut')
if not os.path.isdir(CAPCUT_SAMPLES):
    CAPCUT_SAMPLES = os.path.join(os.path.dirname(ROOT), '_LUU_TRU', 'tách nền capcut')

class TestBackgroundRemovalComprehensive(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.test_dir = os.path.join(ROOT, 'scratch', 'test_eval_artifacts')
        os.makedirs(cls.test_dir, exist_ok=True)
        # Load sample human frame for realistic testing
        goc_path = os.path.join(CAPCUT_SAMPLES, 'gốc', '1029(1).mp4')
        if os.path.exists(goc_path):
            cap = cv2.VideoCapture(goc_path)
            cap.set(cv2.CAP_PROP_POS_FRAMES, 200)
            ret, cls.sample_person = cap.read()
            cap.release()
        else:
            cls.sample_person = cv2.imread(os.path.join(ROOT, 'scratch', 'student_frame0.jpg'))

    def test_01_person_complex_hair_capcut_ground_truth(self):
        """Nhóm 1: Người có tóc và chi tiết phức tạp (Ground Truth CapCut)."""
        goc_path = os.path.join(CAPCUT_SAMPLES, 'gốc', '1029(1).mp4')
        mask_path = os.path.join(CAPCUT_SAMPLES, 'đã tách nền capcut', '1029 2.mp4')
        self.assertTrue(os.path.exists(goc_path), "Missing gốc 1029(1).mp4")
        self.assertTrue(os.path.exists(mask_path), "Missing mask 1029 2.mp4")

        cap_goc = cv2.VideoCapture(goc_path)
        cap_mask = cv2.VideoCapture(mask_path)
        cap_goc.set(cv2.CAP_PROP_POS_FRAMES, 200)
        cap_mask.set(cv2.CAP_PROP_POS_FRAMES, 200)
        ret_g, goc = cap_goc.read()
        ret_m, mask_gt = cap_mask.read()
        cap_goc.release()
        cap_mask.release()
        self.assertTrue(ret_g and ret_m, "Cannot read frame 200 from CapCut videos")

        h, w = goc.shape[:2]
        test_in = os.path.join(self.test_dir, 'group1_person_hair_in.png')
        test_out = os.path.join(self.test_dir, 'group1_person_hair_out.png')
        cv2.imwrite(test_in, goc)

        ok = rvm.process_image_or_video(test_in, test_out, output_format='image_bgra')
        self.assertTrue(ok, "RVM failed on Group 1")
        self.assertTrue(os.path.exists(test_out), "Output PNG not generated")

        out_img = cv2.imread(test_out, cv2.IMREAD_UNCHANGED)
        self.assertEqual(out_img.shape, (h, w, 4), "Output dimensions or channels mismatch")
        alpha = out_img[:, :, 3]

        # Quantitative CapCut comparison
        mask_gt_resized = cv2.resize(mask_gt[:, :, 0], (w, h))
        mae = np.mean(np.abs(alpha.astype(float) - mask_gt_resized.astype(float)))
        iou = np.sum((alpha >= 128) & (mask_gt_resized >= 128)) / max(1, np.sum((alpha >= 128) | (mask_gt_resized >= 128)))
        
        print(f"\n[Group 1 - Person Hair] MAE with CapCut: {mae:.2f}/255, IoU: {iou*100:.2f}%")
        self.assertLess(mae, 5.0, "MAE with CapCut ground truth must be < 5/255")
        self.assertGreater(iou, 0.95, "IoU with CapCut ground truth must be > 95%")
        self.assertEqual(np.max(alpha[:50, :50]), 0, "Top-left corner must be 100% transparent (A=0)")
        self.assertEqual(np.max(alpha[:50, -50:]), 0, "Top-right corner must be 100% transparent (A=0)")
        
        unique_levels = len(np.unique(alpha))
        self.assertGreater(unique_levels, 200, "Alpha channel must contain continuous gradient (>200 levels)")

    def test_02_sharp_edged_product(self):
        """Nhóm 2: Sản phẩm có viền sắc nét (Product box / phone)."""
        h, w = 600, 800
        img = np.full((h, w, 3), (220, 220, 225), dtype=np.uint8)
        cv2.rectangle(img, (200, 100), (600, 500), (140, 60, 20), -1)
        cv2.rectangle(img, (198, 98), (602, 502), (240, 240, 240), 2)

        test_in = os.path.join(self.test_dir, 'group2_product_in.png')
        test_out = os.path.join(self.test_dir, 'group2_product_out.png')
        cv2.imwrite(test_in, img)

        ok = chatgpt_ai.remove_background_image(
            test_in, test_out,
            model_type='general',
            sharp_edge=True
        )
        self.assertTrue(ok, "Product cutout failed")
        out_img = cv2.imread(test_out, cv2.IMREAD_UNCHANGED)
        self.assertEqual(out_img.shape, (h, w, 4))
        alpha = out_img[:, :, 3]

        self.assertEqual(alpha[20, 20], 0, "Background corner must be A=0")
        self.assertEqual(alpha[300, 400], 255, "Product core must be A=255")
        print(f"\n[Group 2 - Sharp Product] Edge preserved, Core A={alpha[300, 400]}, BG A={alpha[20, 20]}")

    def test_03_logo_and_vector_graphics(self):
        """Nhóm 3: Logo và hình đồ họa (Vector typography & circular badge)."""
        h, w = 512, 512
        img = np.full((h, w, 3), (240, 245, 248), dtype=np.uint8)
        cv2.circle(img, (256, 256), 160, (30, 40, 220), -1)
        cv2.circle(img, (256, 256), 130, (40, 180, 250), -1)
        pts = np.array([[256, 170], [276, 225], [335, 225], [288, 260],
                        [306, 318], [256, 282], [206, 318], [224, 260],
                        [177, 225], [236, 225]], np.int32)
        cv2.fillPoly(img, [pts], (255, 255, 255))

        test_in = os.path.join(self.test_dir, 'group3_logo_in.png')
        test_out = os.path.join(self.test_dir, 'group3_logo_out.png')
        cv2.imwrite(test_in, img)

        ok = chatgpt_ai.remove_background_image(
            test_in, test_out,
            model_type='general',
            sharp_edge=True
        )
        self.assertTrue(ok, "Logo cutout failed")
        out_img = cv2.imread(test_out, cv2.IMREAD_UNCHANGED)
        self.assertEqual(out_img.shape, (h, w, 4))
        alpha = out_img[:, :, 3]

        self.assertEqual(alpha[10, 10], 0, "Outer background must be 100% transparent")
        self.assertGreaterEqual(alpha[256, 256], 250, "Logo star core must be solidly opaque (>= 250)")
        print(f"\n[Group 3 - Logo Graphics] Logo isolated cleanly (Core A={alpha[256, 256]}), Background transparent")

    def test_04_same_color_subject_and_background(self):
        """Nhóm 4: Chủ thể có màu gần giống nền (Học sinh áo vàng/kem trước tường kem)."""
        test_in = os.path.join(self.test_dir, 'group4_same_color_in.png')
        test_out = os.path.join(self.test_dir, 'group4_same_color_out.png')
        cv2.imwrite(test_in, self.sample_person)

        ok = rvm.process_image_or_video(test_in, test_out, output_format='image_bgra')
        self.assertTrue(ok, "Cutout failed on Group 4")
        out_img = cv2.imread(test_out, cv2.IMREAD_UNCHANGED)
        alpha = out_img[:, :, 3]

        h, w = alpha.shape
        ys, xs = np.where(alpha > 128)
        yc, xc = int(np.mean(ys)), int(np.mean(xs))
        shirt_alpha = alpha[yc, xc]
        self.assertGreaterEqual(shirt_alpha, 250, "Subject core must remain solidly opaque (Core Matte Protection)")
        self.assertEqual(alpha[20, 20], 0, "Background must be removed even if same hue")
        print(f"\n[Group 4 - Same Color] Core A={shirt_alpha}, BG A={alpha[20, 20]}")

    def test_05_complex_busy_background(self):
        """Nhóm 5: Nền phức tạp (Nhiều họa tiết, hoa văn góc tường)."""
        h, w = self.sample_person.shape[:2]
        np.random.seed(42)
        complex_bg = self.sample_person.copy()
        for i in range(0, 200, 30):
            cv2.line(complex_bg, (i, 0), (i, 200), (0, 0, 255), 3)
            cv2.line(complex_bg, (w - 200 + i, 0), (w - 200 + i, 200), (0, 255, 0), 3)

        test_in = os.path.join(self.test_dir, 'group5_complex_bg_in.png')
        test_out = os.path.join(self.test_dir, 'group5_complex_bg_out.png')
        cv2.imwrite(test_in, complex_bg)

        ok = rvm.process_image_or_video(test_in, test_out, output_format='image_bgra')
        self.assertTrue(ok, "Cutout failed on Group 5")
        out_img = cv2.imread(test_out, cv2.IMREAD_UNCHANGED)
        alpha = out_img[:, :, 3]

        self.assertEqual(alpha[15, 15], 0, "Top-left noise background must be 0")
        self.assertEqual(alpha[15, -15], 0, "Top-right noise background must be 0")
        print(f"\n[Group 5 - Complex BG] Clutter eradicated at corners (A=0)")

    def test_06_semi_transparent_object(self):
        """Nhóm 6: Vùng bán trong suốt (Tóc tơ viền mờ, chuyển tiếp quang học)."""
        test_in = os.path.join(self.test_dir, 'group6_semi_trans_in.png')
        test_out = os.path.join(self.test_dir, 'group6_semi_trans_out.png')
        cv2.imwrite(test_in, self.sample_person)

        ok = rvm.process_image_or_video(test_in, test_out, output_format='image_bgra')
        self.assertTrue(ok, "Cutout failed on Group 6")
        out_img = cv2.imread(test_out, cv2.IMREAD_UNCHANGED)
        alpha = out_img[:, :, 3]

        fringe_count = np.sum((alpha > 0) & (alpha < 255))
        self.assertGreater(fringe_count, 10000, "Hair fringe must have continuous fractional alpha values")
        unique_vals = len(np.unique(alpha))
        self.assertGreater(unique_vals, 200, "Alpha levels must span > 200 unique continuous shades")
        print(f"\n[Group 6 - Semi-Transparent] {fringe_count} continuous transition pixels, {unique_vals} alpha levels")

    def test_07_large_resolution_4k(self):
        """Nhóm 7: Ảnh độ phân giải lớn 4K (3840 x 2160)."""
        goc_4k = cv2.resize(self.sample_person, (3840, 2160), interpolation=cv2.INTER_LANCZOS4)
        test_in = os.path.join(self.test_dir, 'group7_4k_in.png')
        test_out = os.path.join(self.test_dir, 'group7_4k_out.png')
        cv2.imwrite(test_in, goc_4k)

        effective_ds = rvm.get_auto_downsample_ratio(2160, 3840)
        self.assertLessEqual(effective_ds, 0.20, "4K downsample ratio must scale down correctly")

        ok = rvm.process_image_or_video(test_in, test_out, output_format='image_bgra')
        self.assertTrue(ok, "4K matting failed")
        self.assertTrue(os.path.exists(test_out), "4K output file does not exist")

        out_img = cv2.imread(test_out, cv2.IMREAD_UNCHANGED)
        self.assertEqual(out_img.shape, (2160, 3840, 4), "4K resolution must be strictly preserved at 3840x2160")
        alpha = out_img[:, :, 3]
        self.assertEqual(alpha[50, 50], 0, "4K background corner must be 100% transparent")
        
        ys, xs = np.where(alpha > 128)
        yc, xc = int(np.mean(ys)), int(np.mean(xs))
        self.assertEqual(alpha[yc, xc], 255, "4K subject core must be 100% opaque")
        print(f"\n[Group 7 - 4K UHD] 3840x2160 processed cleanly, auto_ds={effective_ds:.3f}")

    def test_08_pre_existing_alpha_image(self):
        """Nhóm 8: Ảnh đã chứa sẵn alpha channel (PNG có vùng trong suốt từ trước)."""
        h, w = 500, 500
        rgba = np.zeros((h, w, 4), dtype=np.uint8)
        cv2.circle(rgba, (250, 250), 120, (50, 140, 230, 255), -1)
        cv2.circle(rgba, (250, 250), 30, (0, 0, 0, 0), -1)

        test_in = os.path.join(self.test_dir, 'group8_pre_existing_alpha_in.png')
        test_out = os.path.join(self.test_dir, 'group8_pre_existing_alpha_out.png')
        cv2.imwrite(test_in, rgba)

        ok = rvm.process_image_or_video(test_in, test_out, output_format='image_bgra')
        self.assertTrue(ok, "Group 8 processing failed")
        out_img = cv2.imread(test_out, cv2.IMREAD_UNCHANGED)
        alpha = out_img[:, :, 3]

        self.assertEqual(alpha[250, 250], 0, "Pre-existing transparent hole must be preserved (A=0)")
        self.assertEqual(alpha[10, 10], 0, "Pre-existing background must remain A=0")
        print(f"\n[Group 8 - Pre-existing Alpha] Pre-existing holes & transparency preserved perfectly")

if __name__ == '__main__':
    unittest.main()
