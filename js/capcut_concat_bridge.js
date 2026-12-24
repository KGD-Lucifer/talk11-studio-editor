/**
 * TALK11 UNIFIED CAPCUT & CONCAT BRIDGE (js/capcut_concat_bridge.js)
 * -----------------------------------------------------------------
 * Hợp nhất toàn diện:
 * 1. HMcapcutauto: Xuất dự án CapCut PC 1-Click (draft_content.json / draft_meta_info.json)
 *    kèm hạt phim điện ảnh ProRes 4444 Alpha & Ken Burns Zoom.
 * 2. Concat: Chuẩn trao đổi Concat Project JSON v2, Headless FFmpeg Render, 
 *    nối video đa clip kèm chuyển cảnh (xfade) và nhập dự án (Ingest).
 * 3. Talk11 Community Antigravity: Điều khiển trực tiếp từ giao diện Studio NLE!
 */

(function() {
  'use strict';

  window.Talk11CapcutBridge = {
    capcutInstalled: false,
    draftRoot: '',
    ffmpegPresent: false,
    lastExportedDraft: null,
    lastRenderedVideo: null,

    init() {
      this.checkStatus();
      this.bindEvents();
      console.log('[Talk11CapcutBridge] Da khoi tao cau noi CapCut PC & Concat Engine V2.5 Unified.');
    },

    async checkStatus() {
      try {
        const res = await fetch('/api/capcut/status');
        if (res.ok) {
          const data = await res.json();
          this.capcutInstalled = data.capcutInstalled;
          this.draftRoot = data.capcutDraftRoot;
          this.ffmpegPresent = data.ffmpegPresent;
          console.log('[Talk11CapcutBridge] Engine Status:', data);
        }
      } catch (err) {
        console.warn('[Talk11CapcutBridge] Khong the ket noi API status:', err);
      }
    },

    bindEvents() {
      // 1. Nút Xuất CapCut trên Header
      const btnHeader = document.getElementById('btnExportCapcutDraft');
      if (btnHeader) {
        btnHeader.addEventListener('click', () => this.openExportModal());
      }

      // 2. Nút Xuất CapCut trong Menu CapCut Pro
      const menuItem = document.getElementById('menuItemExportCapcutDraft');
      if (menuItem) {
        menuItem.addEventListener('click', (e) => {
          e.preventDefault();
          const dropdown = document.getElementById('capcutBrandMenuDropdown');
          if (dropdown) dropdown.style.display = 'none';
          this.openExportModal();
        });
      }

      // 3. Nút đóng modal
      const btnClose = document.getElementById('btnCloseCapcutModal');
      if (btnClose) {
        btnClose.addEventListener('click', () => this.closeExportModal());
      }

      // 4. Nút bấm xuất CapCut Draft 1-Click
      const btnSubmit = document.getElementById('btnSubmitCapcutExport');
      if (btnSubmit) {
        btnSubmit.addEventListener('click', () => this.executeExport());
      }

        // 5. Nút bấm Render Video Trực Tiếp bằng FFmpeg (Concat Engine)
      const btnRenderDirect = document.getElementById('btnSubmitDirectRender');
      if (btnRenderDirect) {
        btnRenderDirect.addEventListener('click', () => this.executeDirectRender());
      }

      // 5B. Nút bấm Xuất 9:16 Nền Mờ Reels / TikTok (HaizFlow Engine)
      const btnHaizflowReframe = document.getElementById('btnSubmitHaizflowReframe');
      if (btnHaizflowReframe) {
        btnHaizflowReframe.addEventListener('click', () => this.executeHaizflowReframe());
      }

      // 5C. Nút bấm Xuất Nhanh Trình Duyệt (WebM / Canvas Record)
      const btnBrowserExport = document.getElementById('btnSubmitBrowserExport');
      if (btnBrowserExport) {
        btnBrowserExport.addEventListener('click', () => {
          this.closeExportModal();
          if (typeof startExport === 'function') {
            const dur = typeof getFinalExportDuration === 'function' ? getFinalExportDuration() : (typeof totalDurationSec !== 'undefined' ? totalDurationSec : 60);
            startExport(dur);
          }
        });
      }

      // 5D. Các nút thao tác nhanh từ bảng Dự án (Inspector Project View)
      document.getElementById('btnInspQuickCapcutDraft')?.addEventListener('click', () => {
        this.openExportModal();
        this.executeExport();
      });
      document.getElementById('btnInspQuickDirectRender')?.addEventListener('click', () => {
        this.openExportModal();
        this.executeDirectRender();
      });
      document.getElementById('btnInspQuickDownloadConcat')?.addEventListener('click', () => {
        this.downloadConcatProject();
      });

      // 6. Nút mở thư mục
      const btnOpenDir = document.getElementById('btnOpenDraftFolder');
      if (btnOpenDir) {
        btnOpenDir.addEventListener('click', () => {
          if (this.lastExportedDraft && this.lastExportedDraft.project_path) {
            this.openFolder(this.lastExportedDraft.project_path);
          }
        });
      }

      // 7. Nút tải file Concat Project JSON
      const btnDownloadConcat = document.getElementById('btnDownloadConcatProject');
      if (btnDownloadConcat) {
        btnDownloadConcat.addEventListener('click', () => this.downloadConcatProject());
      }

      // 8. Nút chọn file Ingest Concat JSON
      const inputIngest = document.getElementById('inputIngestConcatJSON');
      if (inputIngest) {
        inputIngest.addEventListener('change', (e) => {
          if (e.target.files && e.target.files[0]) {
            this.ingestConcatFile(e.target.files[0]);
          }
        });
      }
    },

    openExportModal() {
      const modal = document.getElementById('modalCapcutExport');
      if (!modal) return;

      const mainTitle = document.getElementById('inputCapcutProjectName');
      const inputModalName = document.getElementById('inputCapcutDraftName');
      if (inputModalName && mainTitle) {
        inputModalName.value = mainTitle.value || 'TALK11_CapCut_Project';
      }

      const resultBox = document.getElementById('capcutExportResultBox');
      if (resultBox) resultBox.style.display = 'none';
      const renderResultBox = document.getElementById('directRenderResultBox');
      if (renderResultBox) renderResultBox.style.display = 'none';
      const haizflowBox = document.getElementById('haizflowReframeResultBox');
      if (haizflowBox) haizflowBox.style.display = 'none';

      const btnSubmit = document.getElementById('btnSubmitCapcutExport');
      if (btnSubmit) {
        btnSubmit.disabled = false;
        btnSubmit.innerHTML = '🚀 Xuất Dự Án Sang CapCut PC Ngay (1-Click)';
      }
      const btnRenderDirect = document.getElementById('btnSubmitDirectRender');
      if (btnRenderDirect) {
        btnRenderDirect.disabled = false;
        btnRenderDirect.innerHTML = '⚡ Render Video MP4 Trực Tiếp (FFmpeg / Concat Engine)';
      }
      const btnHaizflow = document.getElementById('btnSubmitHaizflowReframe');
      if (btnHaizflow) {
        btnHaizflow.disabled = false;
        btnHaizflow.innerHTML = '📱 Xuất 9:16 Nền Mờ Reels / TikTok (HaizFlow Engine)';
      }

      modal.classList.add('show');
    },

    closeExportModal() {
      const modal = document.getElementById('modalCapcutExport');
      if (modal) modal.classList.remove('show');
    },

    getExportPayload() {
      const inputName = document.getElementById('inputCapcutDraftName');
      const chkGrain = document.getElementById('chkCapcutFilmGrain');
      const chkZoom = document.getElementById('chkCapcutKenBurns');

      const projName = (inputName ? inputName.value : '').trim() || 'TALK11_CapCut_Project';
      const ratio = typeof selectedAspectRatio !== 'undefined' ? selectedAspectRatio : '16:9';
      const enableGrain = chkGrain ? chkGrain.checked : true;
      const enableZoom = chkZoom ? chkZoom.checked : true;

      let bgPath = (ratio === '9:16') ? 'TALK11_Student_News_16x9_CapCut_PNG/00_Khung_hoan_chinh_9x16.png' : '01_TALK11_Broadcast_16x9_Full.png';
      let studentPath = 'student_input_sample.mp4';
      if (typeof rvmMatteOutputRel !== 'undefined' && rvmMatteOutputRel) {
        studentPath = rvmMatteOutputRel;
      }

      const studentPos = {
        x: typeof studentOffsetX !== 'undefined' ? (studentOffsetX / 960.0) : 0.0,
        y: typeof studentOffsetY !== 'undefined' ? (-studentOffsetY / 540.0) : 0.0,
        scale: typeof studentScale !== 'undefined' ? studentScale : 1.0
      };

      let audioPath = '';
      if (typeof currentDubAudioFile !== 'undefined' && currentDubAudioFile) {
        audioPath = '03_ASSETS/Music_SFX/' + currentDubAudioFile;
      }

      let srtPath = '';
      if (typeof currentSrtFilePath !== 'undefined' && currentSrtFilePath) {
        srtPath = currentSrtFilePath;
      }

      return {
        name: projName,
        ratio: ratio,
        bg: bgPath,
        student: studentPath,
        studentPos: studentPos,
        audio: audioPath,
        srt: srtPath,
        grain: enableGrain,
        zoom: enableZoom
      };
    },

    // 1. Xuất dự án CapCut PC (HMCapCutAuto Engine)
    async executeExport() {
      const btnSubmit = document.getElementById('btnSubmitCapcutExport');
      const resultBox = document.getElementById('capcutExportResultBox');
      const payload = this.getExportPayload();

      if (btnSubmit) {
        btnSubmit.disabled = true;
        btnSubmit.innerHTML = '<span class="loading-spinner" style="display:inline-block; width:12px; height:12px; border:2px solid #FFF; border-top-color:transparent; border-radius:50%; animation:spin 0.8s linear infinite; margin-right:5px;"></span> Đang tạo dự án CapCut PC...';
      }

      try {
        const res = await fetch('/api/capcut/export', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        const data = await res.json();
        if (data.success) {
          this.lastExportedDraft = data;

          if (resultBox) {
            resultBox.style.display = 'block';
            const pathLabel = document.getElementById('capcutDraftPathText');
            if (pathLabel) pathLabel.textContent = data.project_path;
            const durLabel = document.getElementById('capcutDraftDurText');
            if (durLabel) durLabel.textContent = `${data.total_duration_sec}s (${data.tracks_count} tracks)`;
          }

          if (typeof showToast === 'function') {
            showToast(`✓ Đã tạo thành công dự án CapCut PC: ${data.folder_name}!`);
          }

          if (btnSubmit) {
            btnSubmit.innerHTML = '✓ Đã Xuất Thành Công!';
          }
        } else {
          alert('Lỗi tạo dự án CapCut: ' + (data.error || 'Không xác định'));
          if (btnSubmit) {
            btnSubmit.disabled = false;
            btnSubmit.innerHTML = '🚀 Thử Lại';
          }
        }
      } catch (err) {
        console.error('Export CapCut error:', err);
        alert('Lỗi kết nối khi xuất CapCut: ' + err.message);
        if (btnSubmit) {
          btnSubmit.disabled = false;
          btnSubmit.innerHTML = '🚀 Thử Lại';
        }
      }
    },

    // 2. Render Video Trực Tiếp bằng FFmpeg (Concat Headless Engine)
    async executeDirectRender() {
      const btnRender = document.getElementById('btnSubmitDirectRender');
      const renderResultBox = document.getElementById('directRenderResultBox');
      const payload = this.getExportPayload();

      if (btnRender) {
        btnRender.disabled = true;
        btnRender.innerHTML = '<span class="loading-spinner" style="display:inline-block; width:12px; height:12px; border:2px solid #FFF; border-top-color:transparent; border-radius:50%; animation:spin 0.8s linear infinite; margin-right:5px;"></span> Đang render MP4 qua FFmpeg...';
      }

      try {
        const res = await fetch('/api/concat/render', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            outName: payload.name + '_Rendered',
            bg: payload.bg,
            student: payload.student,
            audio: payload.audio,
            srt: payload.srt,
            grain: payload.grain
          })
        });

        const data = await res.json();
        if (data.success) {
          this.lastRenderedVideo = data;
          if (renderResultBox) {
            renderResultBox.style.display = 'block';
            const vPath = document.getElementById('directRenderPathText');
            if (vPath) vPath.textContent = data.output_path;
            const vDur = document.getElementById('directRenderDurText');
            if (vDur) vDur.textContent = `${data.duration_sec}s (${Math.round(data.file_size / 1024)} KB)`;
          }

          if (typeof showToast === 'function') {
            showToast(`✓ Đã render xong video MP4 chất lượng cao!`);
          }

          if (btnRender) {
            btnRender.disabled = false;
            btnRender.innerHTML = '✓ Render Hoàn Tất!';
          }
        } else {
          alert('Lỗi render video: ' + (data.error || 'Không xác định'));
          if (btnRender) {
            btnRender.disabled = false;
            btnRender.innerHTML = '⚡ Thử Lại Render';
          }
        }
      } catch (err) {
        console.error('Direct render error:', err);
        alert('Lỗi kết nối khi render: ' + err.message);
        if (btnRender) {
          btnRender.disabled = false;
          btnRender.innerHTML = '⚡ Thử Lại Render';
        }
      }
    },

    // 2B. Xuất 9:16 Video Dọc Nền Mờ Reels / TikTok (HaizFlow Engine)
    async executeHaizflowReframe() {
      const btnHaiz = document.getElementById('btnSubmitHaizflowReframe');
      const box = document.getElementById('haizflowReframeResultBox');
      const payload = this.getExportPayload();

      // Xác định nguồn video đầu vào (từ render trước đó hoặc video học viên)
      let inputVideo = 'student_input_sample.mp4';
      if (this.lastRenderedVideo && this.lastRenderedVideo.output_path) {
        inputVideo = this.lastRenderedVideo.output_path;
      } else if (typeof rvmMatteOutputRel !== 'undefined' && rvmMatteOutputRel) {
        inputVideo = rvmMatteOutputRel;
      }

      const outName = `${payload.name}_916_reels.mp4`;

      if (btnHaiz) {
        btnHaiz.disabled = true;
        btnHaiz.innerHTML = '<span class="loading-spinner" style="display:inline-block; width:12px; height:12px; border:2px solid #FFF; border-top-color:transparent; border-radius:50%; animation:spin 0.8s linear infinite; margin-right:5px;"></span> Đang xử lý 9:16 Nền Mờ qua HaizFlow...';
      }

      try {
        const res = await fetch('/api/haizflow/reframe-916', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            input_path: inputVideo,
            output_path: outName,
            mode: 'blur'
          })
        });

        const data = await res.json();
        if (data.success) {
          if (box) {
            box.style.display = 'block';
            const fText = document.getElementById('haizflowReframePathText');
            if (fText) fText.textContent = data.output_path;
          }
          if (typeof showToast === 'function') {
            showToast('✓ Đã xuất video 9:16 Reels/TikTok nền mờ thành công!');
          }
          if (btnHaiz) {
            btnHaiz.disabled = false;
            btnHaiz.innerHTML = '✓ Xuất 9:16 Thành Công!';
          }
        } else {
          alert('Lỗi xuất 9:16 HaizFlow: ' + (data.error || 'Không xác định'));
          if (btnHaiz) {
            btnHaiz.disabled = false;
            btnHaiz.innerHTML = '📱 Thử Lại 9:16';
          }
        }
      } catch (err) {
        console.error('Haizflow reframe error:', err);
        alert('Lỗi kết nối HaizFlow: ' + err.message);
        if (btnHaiz) {
          btnHaiz.disabled = false;
          btnHaiz.innerHTML = '📱 Thử Lại 9:16';
        }
      }
    },

    // 3. Mở thư mục dự án
    async openFolder(folderPath) {
      try {
        await fetch('/api/capcut/open-folder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: folderPath })
        });
        if (typeof showToast === 'function') {
          showToast('📂 Đã mở thư mục dự án trong Windows Explorer!');
        }
      } catch (err) {
        console.error('Open folder error:', err);
      }
    },

    // 4. Tải file Concat Project JSON v2
    downloadConcatProject() {
      const payload = this.getExportPayload();
      const concatV2 = {
        version: 2,
        appName: "TALK11 Unified Studio (Concat & CapCut NLE)",
        name: payload.name,
        metadata: {
          width: (payload.ratio === '9:16') ? 1080 : 1920,
          height: (payload.ratio === '9:16') ? 1920 : 1080,
          fps: 30.0,
          durationSec: typeof totalDurationSec !== 'undefined' ? totalDurationSec : 10.0,
          audioSampleRate: 48000
        },
        tracks: [
          {
            id: "track_main_bg",
            type: "video",
            clips: [
              {
                id: "clip_bg_0",
                material_id: "mat_bg_0",
                start_sec: 0.0,
                duration_sec: typeof totalDurationSec !== 'undefined' ? totalDurationSec : 10.0,
                speed: 1.0,
                volume: 1.0
              }
            ]
          },
          {
            id: "track_student_overlay",
            type: "video",
            clips: [
              {
                id: "clip_student_0",
                material_id: "mat_student_0",
                start_sec: typeof studentTimeOffset !== 'undefined' ? studentTimeOffset : 0.0,
                duration_sec: typeof studentVideoDuration !== 'undefined' ? studentVideoDuration : 10.0,
                clip: {
                  scale: payload.studentPos.scale,
                  transform: { x: payload.studentPos.x, y: payload.studentPos.y }
                }
              }
            ]
          }
        ],
        created_at: new Date().toISOString()
      };

      const blob = new Blob([JSON.stringify(concatV2, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${payload.name}_concat_v2.json`;
      a.click();
      URL.revokeObjectURL(url);
      if (typeof showToast === 'function') {
        showToast('✓ Đã tải file Concat Project JSON v2 thành công!');
      }
    },

    // 5. Ingest Concat JSON file vào TALK11 Studio
    ingestConcatFile(file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = JSON.parse(e.target.result);
          if (data.name) {
            const inputName = document.getElementById('inputCapcutDraftName');
            if (inputName) inputName.value = data.name;
          }
          if (data.metadata && data.metadata.durationSec && typeof totalDurationSec !== 'undefined') {
            totalDurationSec = Math.round(data.metadata.durationSec);
            if (typeof syncDurationUI === 'function') syncDurationUI();
          }
          if (data.tracks && Array.isArray(data.tracks)) {
            // Cập nhật mediaSlots nếu có clips
            const vTrack = data.tracks.find(t => t.type === 'video');
            if (vTrack && vTrack.clips && typeof mediaSlots !== 'undefined') {
              console.log('[Concat Ingest] Loaded clips:', vTrack.clips);
            }
          }
          if (typeof showToast === 'function') {
            showToast(`✓ Đã nạp thành công dự án Concat: ${data.name || file.name}!`);
          }
        } catch (err) {
          alert('Lỗi đọc file Concat JSON: ' + err.message);
        }
      };
      reader.readAsText(file);
    }
  };

  window.openUnifiedExportModal = function() {
    if (window.Talk11CapcutBridge && typeof window.Talk11CapcutBridge.openExportModal === 'function') {
      window.Talk11CapcutBridge.openExportModal();
    } else {
      const modal = document.getElementById('modalCapcutExport');
      if (modal) modal.classList.add('show');
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => window.Talk11CapcutBridge.init());
  } else {
    window.Talk11CapcutBridge.init();
  }
})();

