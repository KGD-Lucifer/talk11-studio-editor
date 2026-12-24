/**
 * TALK11 BROADCAST STUDIO - GLOBAL APPLICATION STATE & CONFIGURATION
 * Canvas dimensions, student host parameters, asset loaders, 12 wall screen presets, and media slots.
 */

    // ----------------------------------------------------
    // APP STATE
    // ----------------------------------------------------
    let selectedTvTransitionFx = 'combo_zoom_flash';
    let selectedAspectRatio = '16:9'; // '16:9' | '9:16'
    let selectedExportResolution = '1080p'; // '1080p' | '720p' | '4k'
    let selectedExportMode = 'full'; // 'full' | 'greenscreen'
    let tvFitMode = 'cover'; // 'cover' | 'contain'
    let tvBorderColor = '#FF6B00';
    let tvBorderRadius = 14;
    let tvBorderWidth = 4; // 0 = Tắt hoàn toàn, 2 = Mảnh, 4 = Rõ nét (Chuẩn), 6 = Sáng rực rỡ, 8+ = Siêu Neon
    let showTvScreen = true; // Bật / Tắt hiển thị màn hình TV
    let showAnchorCard = true;
    let anchorName = 'MINH THÀNH';
    let anchorTitle = 'BIÊN TẬP VIÊN NHÍ TALK11';
    let showBroadcastClock = true;
    let tickerSpeedMultiplier = 1.0;
    let tickerBadgeText = '● TALK11 NEWS';
    let subtitleStyle = 'glass'; // 'glass' | 'tiktok' | 'breaking' | 'karaoke'
    let bgmAudio = null;
    var aiDubAudio = null;
    window.aiDubAudio = null;
    let bgmVolume = 0.4;
    let sfxMasterVolume = 1.0;
    let wallGlowIntensity = 100;
    let wallDynamicFx = 'static'; // 'scanline' | 'equalizer' | 'static'
    let cameraAnglePreset = 'static'; // 'drift' | 'wide' | 'tv_focus' | 'dutch_tilt' | 'static'
    let is3DMotionEnabled = false;
    window.is3DMotionEnabled = false;
    try {
      Object.defineProperty(window, 'is3DMotionEnabled', {
        get() { return is3DMotionEnabled; },
        set(v) { is3DMotionEnabled = v; },
        configurable: true
      });
    } catch(e) {}
    let studioColorGrade = 'talk11_orange'; // 'talk11_orange' | 'vtv_blue' | 'breaking_red' | 'gold_cinema' | 'clean'
    let studioBrightness = 100;
    let studioBlur = 0;
    let showSafeArea = false;
    let isLoopPlayback = true;
    let isTimelineSnapping = true;
    try {
      Object.defineProperty(window, 'isTimelineSnapping', {
        get() { return isTimelineSnapping; },
        set(v) { isTimelineSnapping = v; },
        configurable: true
      });
    } catch(e) {}
    let customStudioBgImg = null;
    // ----------------------------------------------------
    // STUDENT VIDEO HOST STATE (TÁCH NỀN & LÀM ĐẸP NHÂN VẬT)
    // ----------------------------------------------------
    let enableStudentVideo = true;
    let studentVideoElem = null;
    let studentVideoUrl = '';
    let studentVideoFileName = '';
    let studentVideoIsPreMatted = false;
    let rvmMatteOutputRel = '';
    let studentVideoDuration = 0;
    let studentChromaEnabled = true;
    let studentChromaMode = 'ai_auto'; // 'ai_auto' | 'green' | 'blue' | 'custom' | 'room' // 'green' | 'blue' | 'custom'
    let studentCustomKeyColor = '#00FF00';
    let studentChromaTolerance = 0.94; // 0.30 to 0.99 (mặc định 94% cắt sạch nền phòng, ôm sát viền da & tóc)
    let studentChromaFeather = 2; // 1 to 8 (mặc định 2px mịn viền tự nhiên)
    let studentChromaDespill = 0.5; // 0.0 to 1.0
    let studentCropLeft = 0;
    let studentCropRight = 0;
    let studentCropBottom = 0;
    let enableBeauty = true;
    let beautyPreset = 'fair'; // Nâng tone da trắng hồng chuẩn Studio VTV / CapCut
    let beautySmoothness = 0.25; // 0.0 to 1.0: Mịn da tự nhiên, giữ trọn chi tiết khuôn mặt
    let beautyBrightness = 1.05; // 105% giữ sáng chuẩn mộc, không cháy sáng da & áo trắng
    let beautyWarmth = -1.5; // -1.5°: Khử vàng xỉn sang trắng hồng thanh khiết
    let beautyContrast = 1.01; // 1.01: Tương phản dịu dàng, không làm tối hốc má/cổ
    let beautySaturation = 0.98; // 0.98: Màu sắc tươi tắn thanh tú, khử sắc cam cháy
    let studentAiErodeRadius = 4; // Mặc định 4px: Gọt mép viền, khử sạch quầng sáng tường phòng
    let studentSkinTighten = 70; // Mặc định 70%: Kéo ôm sát da, khử triệt để quầng viền lem (0-100%)
    window.studentSkinTighten = studentSkinTighten;
    let studentMatteCoreProtect = 85; // Khóa lõi áo trắng học sinh & mặt, không khóa mép viền ngoài
    let studentMatteHairDetail = 85; // 0..100% Khôi phục chi tiết tóc tơ DaVinci Magic Mask
    let studentMattePreset = 'ultra'; // Unified All-In-One Ultra Studio Matting
    window.studentMatteCoreProtect = studentMatteCoreProtect;
    window.studentMatteHairDetail = studentMatteHairDetail;
    window.studentMattePreset = studentMattePreset;
    let enablePlantRemoval = true; // Tự động loại bỏ cây cảnh xanh phía sau lưng bé
    let studentPosX = 960;
    let studentPosY = 640;
    let studentScale = 1.0;
    let studentFlipH = false;
    let studentMicVolume = 1.0;
    var currentStudentVideoBlob = null;
    let rawStudentVideoDuration = 60;
    let studentSilenceSegments = [];
    let enableAutoLighting = true; // Auto-exposure luma lift
    let enableAudioLeveler = true; // Điều chỉnh âm lượng đồng đều chuẩn TV (Compressor / Normalizer)
    let enableVoiceIsolate = true; // Làm cho giọng nói nghe rõ hơn (Formant boost & noise cut)
    window.enableBeauty = enableBeauty;
    window.enableAutoLighting = enableAutoLighting;
    window.enableAudioLeveler = enableAudioLeveler;
    window.enableVoiceIsolate = enableVoiceIsolate;
    let beautySharpness = 30; // 0 to 100% Nét chi tiết tự nhiên, không làm gắt da hay tăng bóng dầu
    let studentDenoiseIntensity = 75; // 0 to 100% Noise gate & filter intensity
    let studentTimeOffset = 0; // Timeline start offset in seconds
    let isDraggingStudent = false;
    let isResizingStudent = false;
    let studentHovered = false;
    let studentDragStartX = 0;
    let studentDragStartY = 0;
    let studentDragOffsetX = 0;
    let studentDragOffsetY = 0;
    let studentResizeCorner = null;
    let studentInitialScale = 1.0;
    let studentInitialDist = 0;

    // ----------------------------------------------------
    // TV & OBJECT INTERACTIVE TRANSFORM STATE (CANVA / CAPCUT MAGIC MOVE)
    // ----------------------------------------------------
    let tvCustomOffsetX = 0;
    let tvCustomOffsetY = 0;
    let tvCustomScale = 1.0;
    let isDraggingTv = false;
    let isResizingTv = false;
    let tvResizeCorner = null;
    let tvHovered = false;
    let tvDragStartX = 0;
    let tvDragStartY = 0;
    let tvInitialScale = 1.0;
    let tvInitialDist = 0;
    let selectedCanvasObject = null; // 'student' | 'tv' | 'subtitle' | null

    // ----------------------------------------------------
    // LAYER SANDWICH: DESK FOREGROUND OFFSET & CUSTOM DESK
    // ----------------------------------------------------
    let deskOffsetY = 0; // -150 to +150 px: tinh chỉnh nâng hạ bàn khớp tay bé
    let customDeskOverlayImg = null;

    // ----------------------------------------------------
    // XINGTU / WINK PORTRAIT BEAUTY ENGINE
    // ----------------------------------------------------
    let beautyWhitening = 0.52; // 0..1.0: Nâng tone da trắng sứ tự nhiên, cân bằng hoàn hảo
    let beautyFaceBrighten = 0.28; // 0..1.0: Tăng sáng khuôn mặt BTV nhí chuẩn studio

    // Robust Video Matting (RVM - CapCut Pro Core Neural Network) State
    let rvmModel = null;
    let rvmModelReady = false;
    let rvmLoadAttempted = false;
    let isRvmInferencing = false;
    let lastRvmInferTime = 0;
    let rvmRecurrentStates = null;
    let rvmDownsampleRatio = null;
    let rvmOutputCanvas = document.createElement('canvas');
    let rvmOutputCtx = rvmOutputCanvas.getContext('2d');
    let rvmPreviewInputCanvas = document.createElement('canvas');
    let rvmPreviewInputCtx = rvmPreviewInputCanvas.getContext('2d');
    let hasValidRvmMatte = false;

    // Google MediaPipe AI Person Segmentation State
    let selfieSegmentation = null;
    let selfieSegmentationReady = false;
    let latestSegmentMask = null;
    let isSegmentingFrame = false;
    let lastSegmentTime = 0;
    let enableAiAntiFlicker = true; // Chống nhấp nháy AI 60FPS
    let enableDeskForegroundOverlay = true; // Tách layout bàn tiền cảnh & ghế hậu cảnh
    let aiTemporalAlphaBuffer = null;
    let aiPrevRgbBuffer = null; // Buffer theo dõi chuyển động pixel để bám sát cử chỉ & di chuyển nhân vật 0-Lag
    let aiTemporalBufferWidth = 0;
    let aiTemporalBufferHeight = 0;
    let aiSubjectMaskBuffer = null;
    let aiDilateTempHoriz = null;
    let aiDilatedBarrier = null;
    let aiProcessedAlpha = null;
    let aiErodeBufferA = null;
    let aiErodeBufferB = null;
    let aiEdgeDecontamMask = null;
    let aiHermiteLUT = new Uint8Array(256);
    let enableAutoDucking = true;
    let currentDuckingFactor = 1.0;
    let studentAudioPeaks = null;
    let studentSpeechIntervals = [];
    let exportBgmGain = null;
    let smoothedAutoLumaFactor = 1.0;
    let aiMaskCanvas = document.createElement('canvas');
    let aiMaskCtx = aiMaskCanvas.getContext('2d', { willReadFrequently: true });
    let hasValidAiMask = false;
    let aiInterpolateCanvas = document.createElement('canvas');
    let aiInterpolateCtx = aiInterpolateCanvas.getContext('2d', { willReadFrequently: true });
    let aiRefinedMatteCanvas = document.createElement('canvas');
    let aiRefinedMatteCtx = aiRefinedMatteCanvas.getContext('2d', { willReadFrequently: true });
    let hasRefinedMatte = false;
    let lastRefinedParamsKey = '';
    let offscreenBeautyCanvas = document.createElement('canvas');
    let offscreenBeautyCtx = offscreenBeautyCanvas.getContext('2d');
    let aiMediaPipeInputCanvas = document.createElement('canvas');
    let aiMediaPipeInputCtx = aiMediaPipeInputCanvas.getContext('2d');
    let lastValidStudentCopiedTime = -999;
    let newAiMaskAvailable = false;

    // Interactive Matte Toolkit & Preview Mode State (SAM / Magic Mask / Roto Brush workflow)
    let aiMattingTool = 'auto'; // 'auto' | 'select' | 'brush_keep' | 'brush_remove'
    let aiMattingBrushSize = 24;
    let aiMattingPromptPoints = []; // [{ xNorm, yNorm, isPositive: true }]
    let aiMattingPreviewMode = 'studio'; // 'studio' | 'checkerboard' | 'alpha_matte' | 'greenscreen' | 'mask_green'
    let showSubjectMask = false; // Phủ xanh chủ thể người được chọn (như CapCut / Runway / Concat)
    window.aiMattingTool = aiMattingTool;
    window.aiMattingPreviewMode = aiMattingPreviewMode;
    window.showSubjectMask = showSubjectMask;
    let subjectMaskCanvas = document.createElement('canvas');
    let subjectMaskCtx = subjectMaskCanvas.getContext('2d');
    window.subjectMaskCanvas = subjectMaskCanvas;
    let userMatteCorrectionCanvas = document.createElement('canvas');
    userMatteCorrectionCanvas.width = 640;
    userMatteCorrectionCanvas.height = 360;
    let userMatteCorrectionCtx = userMatteCorrectionCanvas.getContext('2d', { willReadFrequently: true });
    let hasUserMatteCorrections = false;
    let isPaintingMatteBrush = false;
    let lastBrushNormX = 0, lastBrushNormY = 0;
    let canvasHoverScreenX = -1, canvasHoverScreenY = -1;
    let isPickingKeyColor = false;

    // Undo / Redo History State Manager
    const undoStack = [];
    const redoStack = [];
    const MAX_UNDO_STACK = 50;
    let studentStitchedClips = [];
    let isSilenceCutEnabled = true;
    let silenceSensitivity = 'standard'; // 'tight' | 'standard' | 'relaxed'
    let currentVocalFilterMode = 'vocal_isolate'; // 'vocal_isolate' | 'standard' | 'ai_boost' | 'none'
    let studentAudioChain = null;

    // Offscreen Canvas for Real-time Chroma Key & Beauty Processing
    let offscreenKeyCanvas = document.createElement('canvas');
    let offscreenKeyCtx = offscreenKeyCanvas.getContext('2d', { willReadFrequently: true });
    let hasChromaCachedFrame = false;
    let forceChromaReprocess = true;
    let lastChromaProcessedVideoTime = -999;
    let lastChromaParamsKey = '';
    let hasValidBeautyCanvas = false;
    let lastBeautyFrameKey = '';

    let selectedTvLayoutMode = 'left_wall';
    let selectedBannerStyle = 'docked_inside'; // 'docked_inside' | 'clean_below' | 'hide_banner'
    let selectedBannerScale = 1.35; // Tỷ lệ phóng to thanh tiêu đề bản tin (1.0 = Vừa, 1.35 = Lớn rõ nét, 1.6 = Cực đại)
    let showEqualizer = false; // Mặc định tắt để loại bỏ lớp sóng âm gây rối mắt xếp lớp
    let showTvBorder = true; // Bật / Tắt viền nét LED sáng quanh TV
    let selectedTvScale = 1.0;
    let isTimelinePlaying = true;
    let lastKnownPlaybackClipIdx = -1;
    let lastKnownExportClipIdx = -1;
    let previewCurrentSec = 0;
    let totalDurationSec = 60; // 60 seconds loop
    let timelineZoomPxPerSec = 22; // Pixels per second
    let isRecording = false;
    let animFrame = 0;
    let lastAnimTimestamp = 0;
    let showSubtitles = true;
    let subPosY = 960; // Default: above ticker (1080 - 120 = 960)
    let subPosX = 0;   // Centered
    let subFontSize = 24; // 24px
    let subScale = 1.0;
    let isDraggingSubtitle = false;
    let isHoveringSubtitle = false;
    let subDragStartX = 0;
    let subDragStartY = 0;
    let currentSubBox = null; // { x, y, w, h, subId }

    let enableSoundFX = true;
    let lastPlayedSfxTimeSec = -1;

    // Hiệu ứng Hạt Sương Nhỏ Bay Lên & Đèn LED Di Chuyển / Nháy
    let showDewParticles = false;
    let showDynamicLeds = false;
    let ledGlowIntensity = 100; // 0% - 150%

    const canvas = document.getElementById('mainCanvas');
    const ctx = canvas.getContext('2d');

    // UI Elements
    const inputVideoTopic = document.getElementById('inputVideoTopic');
    const inputVideoTitle = document.getElementById('inputVideoTitle');
    const selectQuickTopic = document.getElementById('selectQuickTopic');
    const inputHeadline = document.getElementById('inputHeadline');
    const inputTickerText = document.getElementById('inputTickerText');

    function syncHeadlineText() {
      const topic = inputVideoTopic ? inputVideoTopic.value.trim() : '';
      const title = inputVideoTitle ? inputVideoTitle.value.trim() : '';
      if (inputHeadline) {
        if (topic && title) inputHeadline.value = `${topic}: ${title}`;
        else inputHeadline.value = topic || title || '';
      }
    }

    if (inputVideoTopic) {
      inputVideoTopic.addEventListener('input', () => {
        syncHeadlineText();
        try { render(previewCurrentSec); } catch(err) {}
      });
    }

    if (inputVideoTitle) {
      inputVideoTitle.addEventListener('input', () => {
        syncHeadlineText();
        try { render(previewCurrentSec); } catch(err) {}
      });
    }

    if (selectQuickTopic) {
      selectQuickTopic.addEventListener('change', (e) => {
        if (e.target.value && inputVideoTopic) {
          inputVideoTopic.value = e.target.value;
          syncHeadlineText();
          try { render(previewCurrentSec); } catch(err) {}
          showToast(`✓ Đã chọn chủ đề: ${e.target.value}`);
        }
      });
    }

    if (inputTickerText) {
      inputTickerText.addEventListener('input', () => {
        try { render(previewCurrentSec); } catch(err) {}
      });
    }
    const sliderCamDrift = document.getElementById('sliderCamDrift');
    const sliderTvMotion = document.getElementById('sliderTvMotion');
    const valCamDrift = document.getElementById('valCamDrift');
    const valTvMotion = document.getElementById('valTvMotion');
    const chkDewParticles = document.getElementById('chkDewParticles');
    const chkDynamicLeds = document.getElementById('chkDynamicLeds');
    const sliderLedGlow = document.getElementById('sliderLedGlow');
    const valLedGlow = document.getElementById('valLedGlow');

    if (chkDewParticles) {
      chkDewParticles.addEventListener('change', (e) => {
        showDewParticles = e.target.checked;
        try { render(previewCurrentSec); } catch(err) {}
      });
    }

    if (chkDynamicLeds) {
      chkDynamicLeds.addEventListener('change', (e) => {
        showDynamicLeds = e.target.checked;
        try { render(previewCurrentSec); } catch(err) {}
      });
    }

    if (sliderLedGlow) {
      sliderLedGlow.addEventListener('input', (e) => {
        ledGlowIntensity = parseInt(e.target.value) || 100;
        if (valLedGlow) valLedGlow.textContent = `${ledGlowIntensity}%`;
        try { render(previewCurrentSec); } catch(err) {}
      });
    }
    const chkShowSubtitles = document.getElementById('chkShowSubtitles');
    const sliderSubPosY = document.getElementById('sliderSubPosY');
    const sliderSubPosX = document.getElementById('sliderSubPosX');
    const sliderSubFontSize = document.getElementById('sliderSubFontSize');
    const valSubPosY = document.getElementById('valSubPosY');
    const valSubPosX = document.getElementById('valSubPosX');
    const valSubFontSize = document.getElementById('valSubFontSize');
    const subVisibilityStatus = document.getElementById('subVisibilityStatus');
    const btnToggleSubTrack = document.getElementById('btnToggleSubTrack');

    const chkEnableSoundFX = document.getElementById('chkEnableSoundFX');
    const sfxStatusBadge = document.getElementById('sfxStatusBadge');
    const btnClearAllSFX = document.getElementById('btnClearAllSFX');
    const btnToggleSfxTrack = document.getElementById('btnToggleSfxTrack');
    const sfxTimelineListContainer = document.getElementById('sfxTimelineListContainer');
    const sfxCountBadge = document.getElementById('sfxCountBadge');
    const trackSubRow = document.getElementById('trackSubRow');
    const trackSfxRow = document.getElementById('trackSfxRow');

    const btnTimelinePlayPause = document.getElementById('btnTimelinePlayPause');
    const playPauseIcon = document.getElementById('playPauseIcon');
    const playPauseText = document.getElementById('playPauseText');
    const btnTimelineRestart = document.getElementById('btnTimelineRestart');
    const playbackTimeDisplay = document.getElementById('playbackTimeDisplay');

    const timelineScrollArea = document.getElementById('timelineScrollArea');
    const timelineTracksContainer = document.getElementById('timelineTracksContainer');
    const timelineRuler = document.getElementById('timelineRuler');
    const timelinePlayhead = document.getElementById('timelinePlayhead');
    const trackMediaContent = document.getElementById('trackMediaContent');
    const trackSubContent = document.getElementById('trackSubContent');
    const trackSfxContent = document.getElementById('trackSfxContent');

    const mediaSlotsList = document.getElementById('mediaSlotsList');
    const subtitlesListContainer = document.getElementById('subtitlesListContainer');
    const sfxGrid = document.getElementById('sfxGrid');
    const wallScreensGrid = document.getElementById('wallScreensGrid');
    const inputBatchWallFiles = document.getElementById('inputBatchWallFiles');
    const mainMediaDropzone = document.getElementById('mainMediaDropzone');
    const inputDropzoneFile = document.getElementById('inputDropzoneFile');
    const btnAddMediaSlot = document.getElementById('btnAddMediaSlot');
    const btnAutoDistributeSubs = document.getElementById('btnAutoDistributeSubs');
    const selectTvTransitionFx = document.getElementById('selectTvTransitionFx');
    const wizSelectTvTransition = document.getElementById('wizSelectTvTransition');

    function syncTvTransitionSelection(fx) {
      if (!fx) return;
      selectedTvTransitionFx = fx;
      if (selectTvTransitionFx && selectTvTransitionFx.value !== fx) selectTvTransitionFx.value = fx;
      if (wizSelectTvTransition && wizSelectTvTransition.value !== fx) wizSelectTvTransition.value = fx;
      if (Array.isArray(mediaSlots)) {
        mediaSlots.forEach(s => { s.effect = selectedTvTransitionFx; });
      }
      try { render(previewCurrentSec); } catch(err) {}
    }

    if (selectTvTransitionFx) {
      selectTvTransitionFx.addEventListener('change', (e) => {
        syncTvTransitionSelection(e.target.value);
        showToast('✨ Đã áp dụng hiệu ứng chuyển cảnh: ' + selectTvTransitionFx.options[selectTvTransitionFx.selectedIndex].text);
      });
    }

    if (wizSelectTvTransition) {
      wizSelectTvTransition.addEventListener('change', (e) => {
        syncTvTransitionSelection(e.target.value);
        showToast('✨ Đã chọn hiệu ứng chuyển tiếp: ' + wizSelectTvTransition.options[wizSelectTvTransition.selectedIndex].text);
      });
    }

    const selectTvLayoutMode = document.getElementById('selectTvLayoutMode');
    if (selectTvLayoutMode) {
      selectTvLayoutMode.addEventListener('change', (e) => {
        selectedTvLayoutMode = e.target.value;
        render(previewCurrentSec);
      });
    }

    const inputTvScale = document.getElementById('inputTvScale');
    const labelTvScaleVal = document.getElementById('labelTvScaleVal');
    if (inputTvScale) {
      inputTvScale.addEventListener('input', (e) => {
        selectedTvScale = parseFloat(e.target.value) / 100;
        if (labelTvScaleVal) labelTvScaleVal.textContent = `${e.target.value}%`;
        render(previewCurrentSec);
      });
    }

    // 100% Client-Side Pure HTML - Chạy trực tiếp không cần máy chủ

    // Toast
    const toastMsg = document.getElementById('toastMsg');
    const toastText = document.getElementById('toastText');
    function showToast(msg) {
      toastText.textContent = msg;
      toastMsg.classList.add('show');
      setTimeout(() => toastMsg.classList.remove('show'), 3500);
    }

    function formatTime(sec) {
      const sVal = Math.max(0, Number(sec) || 0);
      const m = Math.floor(sVal / 60);
      const s = Math.floor(sVal % 60);
      return `${m < 10 ? '0' + m : m}:${s < 10 ? '0' + s : s}`;
    }

    function formatTimePrecise(sec) {
      const sVal = Math.max(0, Number(sec) || 0);
      const m = Math.floor(sVal / 60);
      const s = Math.floor(sVal % 60);
      const ms = Math.floor((sVal % 1) * 10);
      return `${m < 10 ? '0' + m : m}:${s < 10 ? '0' + s : s}.${ms}`;
    }

    // 0. AUTO-CONNECT DESKTOP SERVER IF OPENED VIA file:///
    if (window.location.protocol === 'file:') {
      fetch('http://127.0.0.1:8080/health', { method: 'GET', mode: 'cors' })
        .then(res => res.json())
        .then(data => {
          if (data && (data.status === 'ok' || data.success)) {
            console.log('🔄 Đang chuyển tự động sang server Desktop http://127.0.0.1:8080/Tao_Khung_Thoi_Su_Talk11.html để kích hoạt kết xuất 60/120FPS...');
            window.location.replace('http://127.0.0.1:8080/Tao_Khung_Thoi_Su_Talk11.html');
          }
        })
        .catch(() => {});
    }

    // ----------------------------------------------------
    // ASSETS LOADERS (WITH TALK11 ORANGE NEON TINT)
    // ----------------------------------------------------
    function createImageLoader(...candidatePaths) {
      const img = new Image();
      if (window.location.protocol !== 'file:') {
        img.crossOrigin = 'anonymous';
      }
      let pathIdx = 0;
      
      function tryLoad() {
        if (pathIdx < candidatePaths.length) {
          img.src = candidatePaths[pathIdx++];
        } else {
          img._failed = true;
        }
      }

      img.onload = () => {
        img._loaded = true;
        if (typeof render === 'function') {
          try { render(previewCurrentSec); } catch(e) {}
        }
      };

      img.onerror = () => {
        tryLoad();
      };

      tryLoad();
      if (img.complete && img.naturalWidth > 0) {
        img._loaded = true;
      }
      return img;
    }

    const imgStudioCyber = createImageLoader(
      '03_ASSETS/Studio_Backgrounds/studio_cyber_neon.jpg',
      '../03_ASSETS/Studio_Backgrounds/studio_cyber_neon.jpg',
      '../../03_ASSETS/Studio_Backgrounds/studio_cyber_neon.jpg',
      '../Studio_Backgrounds/studio_cyber_neon.jpg'
    );
    const imgDeskOverlay = createImageLoader(
      '03_ASSETS/Studio_Backgrounds/studio_talk11_talkshow_solo_desk_foreground.png',
      '../03_ASSETS/Studio_Backgrounds/studio_talk11_talkshow_solo_desk_foreground.png',
      '../../03_ASSETS/Studio_Backgrounds/studio_talk11_talkshow_solo_desk_foreground.png',
      '../Studio_Backgrounds/studio_talk11_talkshow_solo_desk_foreground.png'
    );
    const imgStudioTalkshow = createImageLoader(
      '03_ASSETS/Studio_Backgrounds/studio_talk11_talkshow_solo.jpg',
      '../03_ASSETS/Studio_Backgrounds/studio_talk11_talkshow_solo.jpg',
      '../../03_ASSETS/Studio_Backgrounds/studio_talk11_talkshow_solo.jpg',
      '../Studio_Backgrounds/studio_talk11_talkshow_solo.jpg'
    );
    const imgStudioClassroom = createImageLoader(
      '03_ASSETS/Studio_Backgrounds/studio_talk11_google_meet.jpg',
      '../03_ASSETS/Studio_Backgrounds/studio_talk11_google_meet.jpg',
      '../../03_ASSETS/Studio_Backgrounds/studio_talk11_google_meet.jpg',
      '../Studio_Backgrounds/studio_talk11_google_meet.jpg'
    );
    const imgStudioLivestream = createImageLoader(
      '03_ASSETS/Studio_Backgrounds/studio_talk11_livestream_overlay.jpg',
      '../03_ASSETS/Studio_Backgrounds/studio_talk11_livestream_overlay.jpg',
      '../../03_ASSETS/Studio_Backgrounds/studio_talk11_livestream_overlay.jpg',
      '../Studio_Backgrounds/studio_talk11_livestream_overlay.jpg'
    );
    const imgStudioAnchor = createImageLoader(
      '03_ASSETS/Studio_Backgrounds/studio_news_anchor_white_orange.jpg',
      '../03_ASSETS/Studio_Backgrounds/studio_news_anchor_white_orange.jpg',
      '../../03_ASSETS/Studio_Backgrounds/studio_news_anchor_white_orange.jpg',
      '../Studio_Backgrounds/studio_news_anchor_white_orange.jpg'
    );
    const imgTopicHistory = createImageLoader(
      '03_ASSETS/Studio_Backgrounds/topic_vietnam_history.jpg',
      '../03_ASSETS/Studio_Backgrounds/topic_vietnam_history.jpg',
      '../../03_ASSETS/Studio_Backgrounds/topic_vietnam_history.jpg',
      '../Studio_Backgrounds/topic_vietnam_history.jpg'
    );
    const imgTopicScience = createImageLoader(
      '03_ASSETS/Studio_Backgrounds/topic_science_space.jpg',
      '../03_ASSETS/Studio_Backgrounds/topic_science_space.jpg',
      '../../03_ASSETS/Studio_Backgrounds/topic_science_space.jpg',
      '../Studio_Backgrounds/topic_science_space.jpg'
    );
    const imgTopicBreaking = createImageLoader(
      '03_ASSETS/Studio_Backgrounds/intro_breaking_news.jpg',
      '../03_ASSETS/Studio_Backgrounds/intro_breaking_news.jpg',
      '../../03_ASSETS/Studio_Backgrounds/intro_breaking_news.jpg',
      '../Studio_Backgrounds/intro_breaking_news.jpg'
    );
    const imgTopicRobotics = createImageLoader(
      '03_ASSETS/Studio_Backgrounds/topic_robotic_ai.jpg',
      '03_ASSETS/Studio_Backgrounds/topic_science_space.jpg',
      '../03_ASSETS/Studio_Backgrounds/topic_science_space.jpg'
    );
    const imgTopicEnglish = createImageLoader(
      '03_ASSETS/Studio_Backgrounds/topic_english_speaking.jpg',
      '03_ASSETS/Studio_Backgrounds/intro_breaking_news.jpg',
      '../03_ASSETS/Studio_Backgrounds/intro_breaking_news.jpg'
    );
    const imgTopicCelebration = createImageLoader(
      '03_ASSETS/Studio_Backgrounds/topic_talk11_celebration.jpg',
      '03_ASSETS/Studio_Backgrounds/topic_vietnam_history.jpg',
      '../03_ASSETS/Studio_Backgrounds/topic_vietnam_history.jpg'
    );
    const imgHistoryGold = createImageLoader(
      '03_ASSETS/Studio_Backgrounds/studio_history_gold.jpg',
      '../03_ASSETS/Studio_Backgrounds/studio_history_gold.jpg',
      '../../03_ASSETS/Studio_Backgrounds/studio_history_gold.jpg',
      '../Studio_Backgrounds/studio_history_gold.jpg'
    );
    const imgHistoryBlue = createImageLoader(
      '03_ASSETS/Studio_Backgrounds/studio_history_blue.jpg',
      '../03_ASSETS/Studio_Backgrounds/studio_history_blue.jpg',
      '../../03_ASSETS/Studio_Backgrounds/studio_history_blue.jpg',
      '../Studio_Backgrounds/studio_history_blue.jpg'
    );
    const imgDocReport = createImageLoader(
      '03_ASSETS/Studio_Backgrounds/studio_documentary_report.jpg',
      '../03_ASSETS/Studio_Backgrounds/studio_documentary_report.jpg',
      '../../03_ASSETS/Studio_Backgrounds/studio_documentary_report.jpg',
      '../Studio_Backgrounds/studio_documentary_report.jpg'
    );
    const imgTalk11Full = createImageLoader(
      '01_TALK11_Broadcast_16x9_Full.png',
      '../01_TALK11_Broadcast_16x9_Full.png',
      '../../01_TALK11_Broadcast_16x9_Full.png'
    );
    const imgVerticalFrame9x16 = createImageLoader(
      'TALK11_Student_News_16x9_CapCut_PNG/00_Khung_hoan_chinh_9x16.png',
      '03_ASSETS/Studio_Backgrounds/TALK11_Student_News_16x9_CapCut_PNG/00_Khung_hoan_chinh_9x16.png',
      '../TALK11_Student_News_16x9_CapCut_PNG/00_Khung_hoan_chinh_9x16.png'
    );
    window.imgVerticalFrame9x16 = imgVerticalFrame9x16;

        // ----------------------------------------------------
    // 12 GALLERY SCREENS — KHỚP CHUẨN 100% VỊ TRÍ ẢNH CÓ SẴN TRÊN 2 BÊN TƯỜNG
    // studio_cyber_neon.jpg có sẵn các khung ảnh quân đội/lịch sử ở cả 2 bên tường.
    // 12 wallScreens này overlay chuẩn xác từng pixel theo đúng góc nghiêng 3D phối cảnh.
    // BTV có thể thay ảnh/video mới vào bất kỳ khung nào qua sidebar bên trái.
    // Canvas: 1920 × 1080px
    // ----------------------------------------------------
    let wallScreens = [
      // ============================================================
      // TƯỜNG TRÁI — 6 KHUNG (Khớp chuẩn 100% vòm tường và hành lang trái)
      // ============================================================
      {
        id: 'wall_1',
        name: '#1 Trái-Trên-Vòm (TALK11 NEWS)',
        label: 'TALK11 NEWS',
        mediaType: 'image',
        mediaElement: null,
        thumbUrl: '',
        p0: { x: 95, y: 120 },
        p1: { x: 395, y: 220 },
        p2: { x: 355, y: 345 },
        p3: { x: 80, y: 260 }
      },
      {
        id: 'wall_2',
        name: '#2 Trái-Giữa-Ngoài (BẢN TIN THỜI SỰ)',
        label: 'BẢN TIN THỜI SỰ',
        mediaType: 'image',
        mediaElement: null,
        thumbUrl: '',
        p0: { x: 135, y: 358 },
        p1: { x: 525, y: 425 },
        p2: { x: 518, y: 575 },
        p3: { x: 135, y: 575 }
      },
      {
        id: 'wall_3',
        name: '#3 Trái-Dưới-Ngoài (TALK11 BROADCAST)',
        label: 'TALK11 BROADCAST',
        mediaType: 'image',
        mediaElement: null,
        thumbUrl: '',
        p0: { x: 170, y: 590 },
        p1: { x: 505, y: 595 },
        p2: { x: 495, y: 752 },
        p3: { x: 170, y: 752 }
      },
      {
        id: 'wall_4',
        name: '#4 Trái-Trên-Trong (THỜI SỰ TALK11)',
        label: 'THỜI SỰ TALK11',
        mediaType: 'image',
        mediaElement: null,
        thumbUrl: '',
        p0: { x: 450, y: 265 },
        p1: { x: 625, y: 335 },
        p2: { x: 595, y: 418 },
        p3: { x: 440, y: 365 }
      },
      {
        id: 'wall_5',
        name: '#5 Trái-Giữa-Trong (STUDIO 11)',
        label: 'STUDIO 11',
        mediaType: 'image',
        mediaElement: null,
        thumbUrl: '',
        p0: { x: 535, y: 422 },
        p1: { x: 700, y: 442 },
        p2: { x: 692, y: 545 },
        p3: { x: 535, y: 540 }
      },
      {
        id: 'wall_6',
        name: '#6 Trái-Dưới-Trong (TALK11 HD)',
        label: 'TALK11 HD',
        mediaType: 'image',
        mediaElement: null,
        thumbUrl: '',
        p0: { x: 515, y: 572 },
        p1: { x: 630, y: 572 },
        p2: { x: 625, y: 676 },
        p3: { x: 515, y: 670 }
      },

      // ============================================================
      // TƯỜNG PHẢI — 6 KHUNG (Khớp chuẩn 100% vòm tường và hành lang phải)
      // ============================================================
      {
        id: 'wall_7',
        name: '#7 Phải-Trên-Ngoài (TALK11 NEWS)',
        label: 'TALK11 NEWS',
        mediaType: 'image',
        mediaElement: null,
        thumbUrl: '',
        p0: { x: 1545, y: 115 },
        p1: { x: 1730, y: 38 },
        p2: { x: 1812, y: 212 },
        p3: { x: 1626, y: 288 }
      },
      {
        id: 'wall_8',
        name: '#8 Phải-Giữa-Ngoài (BẢN TIN THỜI SỰ)',
        label: 'BẢN TIN THỜI SỰ',
        mediaType: 'image',
        mediaElement: null,
        thumbUrl: '',
        p0: { x: 1532, y: 342 },
        p1: { x: 1796, y: 280 },
        p2: { x: 1804, y: 565 },
        p3: { x: 1538, y: 610 }
      },
      {
        id: 'wall_9',
        name: '#9 Phải-Dưới-Ngoài (TALK11 BROADCAST)',
        label: 'TALK11 BROADCAST',
        mediaType: 'image',
        mediaElement: null,
        thumbUrl: '',
        p0: { x: 1512, y: 612 },
        p1: { x: 1708, y: 604 },
        p2: { x: 1705, y: 826 },
        p3: { x: 1510, y: 836 }
      },
      {
        id: 'wall_10',
        name: '#10 Phải-Trên-Trong (THỜI SỰ TALK11)',
        label: 'THỜI SỰ TALK11',
        mediaType: 'image',
        mediaElement: null,
        thumbUrl: '',
        p0: { x: 1410, y: 190 },
        p1: { x: 1562, y: 126 },
        p2: { x: 1625, y: 318 },
        p3: { x: 1468, y: 378 }
      },
      {
        id: 'wall_11',
        name: '#11 Phải-Giữa-Trong (STUDIO 11)',
        label: 'STUDIO 11',
        mediaType: 'image',
        mediaElement: null,
        thumbUrl: '',
        p0: { x: 1392, y: 390 },
        p1: { x: 1518, y: 365 },
        p2: { x: 1524, y: 556 },
        p3: { x: 1394, y: 582 }
      },
      {
        id: 'wall_12',
        name: '#12 Phải-Dưới-Trong (TALK11 HD)',
        label: 'TALK11 HD',
        mediaType: 'image',
        mediaElement: null,
        thumbUrl: '',
        p0: { x: 1390, y: 572 },
        p1: { x: 1495, y: 552 },
        p2: { x: 1494, y: 720 },
        p3: { x: 1390, y: 742 }
      }
    ];

    // ----------------------------------------------------
    // DATA STRUCTURES
    // ----------------------------------------------------
    // 1. Media Items on TV
    let mediaSlots = [
      {
        id: 'slot_1',
        title: '🎬 Phóng Sự: Chân Dung Nhân Vật Lịch Sử',
        mediaType: 'image',
        fileName: 'topic_vietnam_history.jpg',
        mediaElement: imgTopicHistory,
        startSec: 0,
        endSec: 18,
        effect: 'combo_zoom_flash'
      },
      {
        id: 'slot_2',
        title: '🚀 Sự Kiện: Khoa Học & Không Gian',
        mediaType: 'image',
        fileName: 'topic_science_space.jpg',
        mediaElement: imgTopicScience,
        startSec: 18,
        endSec: 38,
        effect: 'combo_zoom_flash'
      },
      {
        id: 'slot_3',
        title: '🔥 Tin Nóng: Hoạt Động Talk11 Community',
        mediaType: 'image',
        fileName: 'intro_breaking_news.jpg',
        mediaElement: imgTopicBreaking,
        startSec: 38,
        endSec: 60,
        effect: 'combo_zoom_flash'
      }
    ];

    // 2. 11 Subtitles
    let subtitlesList = [
      { id: 1, text: 'Chào mừng các bạn đến với bản tin đặc biệt của Talk11 Student News.', startSec: 0, endSec: 5 },
      { id: 2, text: 'Hôm nay chúng ta cùng khám phá hành trình lịch sử hào hùng của dân tộc.', startSec: 5, endSec: 10 },
      { id: 3, text: 'Những dấu mốc quan trọng đã khẳng định bản lĩnh và tinh thần bất khuất.', startSec: 10, endSec: 15 },
      { id: 4, text: 'Tiếp theo là phần phóng sự nhân vật tiêu biểu có nhiều đóng góp xuất sắc.', startSec: 15, endSec: 21 },
      { id: 5, text: 'Các bạn học viên Talk11 đã có những trải nghiệm thực tế đầy ý nghĩa.', startSec: 21, endSec: 27 },
      { id: 6, text: 'Những câu chuyện truyền cảm hứng được chia sẻ chân thực từ trường quay.', startSec: 27, endSec: 33 },
      { id: 7, text: 'Khoa học công nghệ và đổi mới sáng tạo cũng là điểm nhấn nổi bật hôm nay.', startSec: 33, endSec: 39 },
      { id: 8, text: 'Chúng ta cùng điểm qua các hoạt động sôi nổi của cộng đồng học viên.', startSec: 39, endSec: 45 },
      { id: 9, text: 'Rất nhiều dự án sáng tạo và hữu ích đã được hoàn thành xuất sắc.', startSec: 45, endSec: 50 },
      { id: 10, text: 'Cảm ơn quý khán giả và các bạn học viên đã luôn đồng hành cùng Talk11.', startSec: 50, endSec: 55 },
      { id: 11, text: 'Hẹn gặp lại các bạn trong những bản tin thời sự Talk11 tiếp theo!', startSec: 55, endSec: 60 }
    ];

    // 3. 10 Sound Effects List Chuẩn Vlog & Phóng Sự Truyền Hình
    const soundLibrary = [
      { id: 'sfx_camera', name: '📸 Shutter Flash', desc: 'Chụp ảnh tư liệu / hiện trường phóng sự' },
      { id: 'sfx_whoosh', name: '💨 Smooth Whoosh', desc: 'Vút gió chuyển cảnh phóng sự & vlog' },
      { id: 'sfx_pop', name: '💬 Bubble Pop', desc: 'Hiện sticker, icon & tiêu đề vlog' },
      { id: 'sfx_ding', name: '🔔 Idea Ding', desc: 'Ting điểm nhấn, từ vựng, ý tưởng hay' },
      { id: 'sfx_breaking', name: '🔔 News Flash', desc: 'Nhạc hiệu cắt tin nóng thời sự' },
      { id: 'sfx_paper', name: '📰 Paper Flip', desc: 'Lật trang tài liệu kịch bản / hồ sơ' },
      { id: 'sfx_beep', name: '📻 Countdown Beep', desc: 'Đếm ngược giờ phát sóng truyền hình' },
      { id: 'sfx_click', name: '🖱️ Mouse Click', desc: 'Thao tác máy tính, chọn slide bài giảng' },
      { id: 'sfx_scratch', name: '💿 Vinyl Scratch', desc: 'Đĩa xước hài hước, chuyển ý bất ngờ' },
      { id: 'sfx_mic', name: '🎙️ Mic Tap', desc: 'Gõ nhẹ micro thử giọng lên sóng' }
    ];

    let soundFxTimeline = [
      { id: 'sfx_instance_1', sfxId: 'sfx_breaking', timeSec: 0 },
      { id: 'sfx_instance_2', sfxId: 'sfx_pop', timeSec: 18 },
      { id: 'sfx_instance_3', sfxId: 'sfx_whoosh', timeSec: 38 }
    ];


