import unittest

import numpy as np

import tach_nen_rvm_capcut as rvm


class TestRvmMatteRefinement(unittest.TestCase):
    def test_execution_provider_prefers_gpu_and_keeps_cpu_fallback(self):
        self.assertEqual(
            rvm.get_onnx_execution_providers([
                'CPUExecutionProvider',
                'DmlExecutionProvider',
                'CUDAExecutionProvider'
            ]),
            ['CUDAExecutionProvider', 'DmlExecutionProvider', 'CPUExecutionProvider']
        )
        self.assertEqual(
            rvm.get_onnx_execution_providers(['CPUExecutionProvider']),
            ['CPUExecutionProvider']
        )

    def test_execution_provider_reports_unsupported_runtime(self):
        with self.assertRaises(RuntimeError):
            rvm.get_onnx_execution_providers(['AzureExecutionProvider'])

    def test_preserves_continuous_alpha_at_subject_edges(self):
        height, width = 32, 32
        foreground = np.zeros((height, width, 3), dtype=np.float32)
        alpha = np.zeros((height, width), dtype=np.float32)
        alpha[8:24, 8:24] = 0.98
        alpha[7, 12] = 0.72
        alpha[6, 12] = 0.21
        alpha[5, 12] = 0.01

        _, refined = rvm.refine_matte_world_class(
            foreground, alpha, height, width, hair_detail=0.75,
            despill=0, prune_clutter=False
        )

        self.assertAlmostEqual(float(refined[7, 12]), 0.72, places=6)
        self.assertAlmostEqual(float(refined[6, 12]), 0.21, places=6)
        self.assertAlmostEqual(float(refined[5, 12]), 0.01, places=6)
        self.assertTrue(np.all(refined[10:22, 10:22] == 1.0))

    def test_hair_detail_controls_only_the_weak_alpha_cutoff(self):
        height, width = 24, 24
        foreground = np.zeros((height, width, 3), dtype=np.float32)
        alpha = np.zeros((height, width), dtype=np.float32)
        alpha[4, 4] = 0.01

        _, low_detail = rvm.refine_matte_world_class(
            foreground, alpha, height, width, hair_detail=0,
            despill=0, prune_clutter=False
        )
        _, high_detail = rvm.refine_matte_world_class(
            foreground, alpha, height, width, hair_detail=1,
            despill=0, choke_px=4, prune_clutter=False
        )

        self.assertEqual(float(low_detail[4, 4]), 0.0)
        self.assertAlmostEqual(float(high_detail[4, 4]), 0.01, places=6)

    def test_despill_preserves_opaque_subject_color_and_refines_edges(self):
        foreground = np.array([[[0.1, 1.0, 0.1], [0.1, 1.0, 0.1]]], dtype=np.float32)
        alpha = np.array([[1.0, 0.5]], dtype=np.float32)

        refined, _ = rvm.refine_matte_world_class(
            foreground, alpha, 1, 2, hair_detail=1,
            despill=0.5, prune_clutter=False
        )

        np.testing.assert_array_equal(refined[0, 0], foreground[0, 0])
        self.assertLess(float(refined[0, 1, 1]), float(foreground[0, 1, 1]))
        self.assertGreater(float(refined[0, 1, 1]), 0.1)

    def test_pruning_keeps_detached_white_hair_and_removes_tiny_remote_noise(self):
        height, width = 100, 100
        foreground = np.zeros((height, width, 3), dtype=np.float32)
        foreground[:, :, :] = 1.0
        alpha = np.zeros((height, width), dtype=np.float32)
        alpha[60:90, 40:60] = 1.0
        alpha[20:34, 50] = 0.3
        alpha[0, 0] = 0.2

        refined = rvm.prune_peripheral_clutter_and_islands(
            alpha, foreground, height, width
        )

        self.assertGreater(float(refined[20:34, 50].sum()), 0.0)
        self.assertEqual(float(refined[0, 0]), 0.0)


if __name__ == '__main__':
    unittest.main()
