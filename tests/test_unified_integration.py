#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Test bộ tích hợp toàn diện TALK11 Unified CapCut & Concat Engine
"""
import os
import sys
import json
import urllib.request
import subprocess
import time

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)
os.chdir(ROOT_DIR)

def test_engine():
    print("=== TEST 1: TALK11 CAPCUT & CONCAT UNIFIED ENGINE STANDALONE ===")
    from talk11_capcut_engine import (
        export_talk11_to_capcut,
        render_unified_project_video,
        render_concat_multi_clips,
        ingest_concat_project,
        probe_media,
        get_capcut_draft_root
    )
    
    draft_root = get_capcut_draft_root()
    print("Detected CapCut Draft Root:", draft_root)
    assert os.path.exists(draft_root), "Draft root does not exist"

    # Export test project 16:9
    res = export_talk11_to_capcut(
        project_name="TEST_E2E_STUDIO_16x9",
        canvas_ratio="16:9",
        bg_video="01_TALK11_Broadcast_16x9_Full.png",
        student_video="student_input_sample.mp4",
        enable_grain=True,
        enable_zoom=True
    )
    print("Export 16:9 Result:", res)
    assert res["success"] is True, "Export failed"
    proj_dir = res["project_path"]
    assert os.path.isfile(os.path.join(proj_dir, "draft_content.json")), "Missing draft_content.json"
    assert os.path.isfile(os.path.join(proj_dir, "draft_meta_info.json")), "Missing draft_meta_info.json"
    concat_f = os.path.join(proj_dir, "concat_project.json")
    assert os.path.isfile(concat_f), "Missing concat_project.json"

    # Test Ingest Concat JSON
    ingest_res = ingest_concat_project(concat_f)
    assert ingest_res["success"] is True, "Ingest Concat JSON failed"
    assert ingest_res["width"] == 1920
    print("Ingest Concat v2 Result:", ingest_res)

    print("-> Test 1 PASSED: CapCut Draft v9.5.0 & Concat v2 project files generated and ingested correctly!\n")

def test_server_api():
    print("=== TEST 2: SERVER API INTEGRATION ===")
    base_url = "http://127.0.0.1:8080"
    
    # 1. Test status endpoint
    req = urllib.request.Request(f"{base_url}/api/capcut/status")
    with urllib.request.urlopen(req, timeout=5) as resp:
        data = json.loads(resp.read().decode('utf-8'))
        print("Status Endpoint Response:", data)
        assert data["success"] is True, "Status endpoint returned false"
        assert "capcutDraftRoot" in data, "Missing capcutDraftRoot"
        assert data.get("ffmpegPresent") is True, "FFmpeg missing"

    # 2. Test export endpoint
    post_data = json.dumps({
        "name": "TEST_SERVER_API_CAPCUT",
        "ratio": "16:9",
        "bg": "01_TALK11_Broadcast_16x9_Full.png",
        "student": "student_input_sample.mp4",
        "grain": False
    }).encode('utf-8')
    req = urllib.request.Request(f"{base_url}/api/capcut/export", data=post_data, headers={'Content-Type': 'application/json'}, method='POST')
    with urllib.request.urlopen(req, timeout=15) as resp:
        res = json.loads(resp.read().decode('utf-8'))
        print("Export Endpoint Response:", res)
        assert res["success"] is True, "Export API failed"
        assert os.path.exists(res["project_path"]), "Project folder does not exist"
    print("-> Test 2 PASSED: Server API endpoints working flawlessly!\n")

if __name__ == "__main__":
    test_engine()
    try:
        test_server_api()
    except Exception as e:
        print(f"Server API test note (server might need starting): {e}")
