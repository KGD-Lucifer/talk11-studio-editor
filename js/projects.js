/**
 * TALK11 STUDIO 3D - PROJECTS & HOME SCREEN MANAGER (CAPCUT NLE EDITION)
 * Quản lý phiên làm việc, Trang chủ (Home Screen), Tự động lưu (Auto-save)
 * và Điều chỉnh kích thước các bảng công cụ (Resizable Panels like Adobe & CapCut)
 */

(function(window, document) {
  'use strict';

  const STORAGE_KEY_PROJECTS = 'talk11_saved_projects_v2';
  const STORAGE_KEY_ACTIVE = 'talk11_active_project_id';
  const STORAGE_KEY_LAYOUT = 'talk11_panel_layout_v2';

  // State
  let currentActiveProjectId = null;
  let autoSaveTimeout = null;

  // Default Sample Project
  const DEFAULT_SAMPLE_PROJECT = {
    id: 'proj_sample_talk11_news',
    name: 'Bản tin BTV nhí Minh Thành — TALK11 News',
    updatedAt: Date.now() - 60000,
    createdAt: Date.now() - 86400000,
    theme: 'studio_cyber_neon',
    aspectRatio: '16:9',
    exportResolution: '1080p',
    exportMode: 'full',
    studentPosX: 960,
    studentPosY: 720,
    studentScale: 1.0,
    tvCustomOffsetX: 0,
    tvCustomOffsetY: 0,
    tvCustomScale: 1.0,
    subPosX: 0,
    subPosY: 940,
    topic: 'TIÊU ĐIỂM',
    title: 'HÀNH TRÌNH VỀ QUÁ KHỨ – DI SẢN CHO TƯƠNG LAI',
    anchorName: 'MINH THÀNH',
    anchorTitle: 'BIÊN TẬP VIÊN NHÍ TALK11',
    tickerText: 'CHÀO MỪNG CÁC BẠN ĐẾN VỚI BẢN TIN ĐẶC BIỆT CỦA TALK11 STUDENT NEWS. CHÚC CÁC EM CÓ MỘT BUỔI PHÁT SÓNG THỜI SỰ THẬT TỰ TIN VÀ TỎA SÁNG!',
    tickerBadgeText: '● TALK11 NEWS',
    showAnchorCard: true,
    showBroadcastClock: true,
    bgmVolume: 40,
    enableSoundFX: true
  };

  /**
   * Lấy danh sách dự án từ localStorage
   */
  function getProjectsList() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_PROJECTS);
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list) && list.length > 0) {
          return list;
        }
      }
    } catch (e) {
      console.warn('Lỗi đọc danh sách dự án:', e);
    }
    // Nếu chưa có dự án nào, nạp dự án mẫu mặc định
    const initialList = [JSON.parse(JSON.stringify(DEFAULT_SAMPLE_PROJECT))];
    saveProjectsList(initialList);
    return initialList;
  }

  /**
   * Lưu danh sách dự án vào localStorage
   */
  function saveProjectsList(list) {
    try {
      localStorage.setItem(STORAGE_KEY_PROJECTS, JSON.stringify(list));
    } catch (e) {
      console.error('Lỗi lưu danh sách dự án:', e);
    }
  }

  /**
   * Lấy dự án theo ID
   */
  function getProjectById(id) {
    const list = getProjectsList();
    return list.find(p => p.id === id) || null;
  }

  /**
   * Thu thập toàn bộ trạng thái hiện tại của Studio thành một snapshot
   */
  function captureCurrentStudioSnapshot() {
    const projNameInput = document.getElementById('inputCapcutProjectName');
    const inputTopic = document.getElementById('inputVideoTopic');
    const inputTitle = document.getElementById('inputVideoTitle');
    const inputAnchor = document.getElementById('inputAnchorName');
    const inputAnchorRole = document.getElementById('inputAnchorTitle');
    const inputTicker = document.getElementById('inputTickerText');
    const chkAnchor = document.getElementById('chkShowAnchorCard');
    const chkClock = document.getElementById('chkShowBroadcastClock');

    return {
      id: currentActiveProjectId || `proj_${Date.now()}`,
      name: (projNameInput && projNameInput.value.trim()) ? projNameInput.value.trim() : 'Dự án thời sự mới',
      updatedAt: Date.now(),
      theme: (typeof selectedStudioTheme !== 'undefined') ? selectedStudioTheme : 'studio_cyber_neon',
      aspectRatio: (typeof selectedAspectRatio !== 'undefined') ? selectedAspectRatio : '16:9',
      exportResolution: (typeof selectedExportResolution !== 'undefined') ? selectedExportResolution : '1080p',
      exportMode: (typeof selectedExportMode !== 'undefined') ? selectedExportMode : 'full',
      studentPosX: (typeof studentPosX === 'number') ? studentPosX : 960,
      studentPosY: (typeof studentPosY === 'number') ? studentPosY : 720,
      studentScale: (typeof studentScale === 'number') ? studentScale : 1.0,
      tvCustomOffsetX: (typeof tvCustomOffsetX === 'number') ? tvCustomOffsetX : 0,
      tvCustomOffsetY: (typeof tvCustomOffsetY === 'number') ? tvCustomOffsetY : 0,
      tvCustomScale: (typeof tvCustomScale === 'number') ? tvCustomScale : 1.0,
      subPosX: (typeof subPosX === 'number') ? subPosX : 0,
      subPosY: (typeof subPosY === 'number') ? subPosY : 940,
      topic: inputTopic ? inputTopic.value : 'TIÊU ĐIỂM',
      title: inputTitle ? inputTitle.value : 'HÀNH TRÌNH VỀ QUÁ KHỨ – DI SẢN CHO TƯƠNG LAI',
      anchorName: inputAnchor ? inputAnchor.value : 'MINH THÀNH',
      anchorTitle: inputAnchorRole ? inputAnchorRole.value : 'BIÊN TẬP VIÊN NHÍ TALK11',
      tickerText: inputTicker ? inputTicker.value : '',
      tickerBadgeText: (typeof tickerBadgeText !== 'undefined') ? tickerBadgeText : '● TALK11 NEWS',
      showAnchorCard: chkAnchor ? chkAnchor.checked : true,
      showBroadcastClock: chkClock ? chkClock.checked : true,
      bgmVolume: (typeof bgmVolume === 'number') ? Math.round(bgmVolume * 100) : 40,
      enableSoundFX: (typeof enableSoundFX !== 'undefined') ? enableSoundFX : true,
      subtitlesList: (typeof subtitlesList !== 'undefined' && Array.isArray(subtitlesList)) ? subtitlesList : []
    };
  }

  /**
   * Lưu dự án hiện tại vào phiên chỉnh sửa cuối cùng
   */
  function saveCurrentProjectSession(silent = false) {
    if (!currentActiveProjectId) {
      currentActiveProjectId = `proj_${Date.now()}`;
      try { localStorage.setItem(STORAGE_KEY_ACTIVE, currentActiveProjectId); } catch(e) {}
    }

    const snapshot = captureCurrentStudioSnapshot();
    snapshot.id = currentActiveProjectId;

    const list = getProjectsList();
    const idx = list.findIndex(p => p.id === currentActiveProjectId);

    if (idx >= 0) {
      snapshot.createdAt = list[idx].createdAt || Date.now();
      list[idx] = snapshot;
    } else {
      snapshot.createdAt = Date.now();
      list.unshift(snapshot);
    }

    saveProjectsList(list);

    if (!silent && typeof showToast === 'function') {
      showToast(`💾 Đã lưu phiên làm việc: "${snapshot.name}"!`);
    }
  }

  /**
   * Tự động lưu dự án sau khi người dùng dừng thao tác 1 giây (Debounce)
   */
  function debounceAutoSaveProject() {
    if (autoSaveTimeout) {
      clearTimeout(autoSaveTimeout);
    }
    autoSaveTimeout = setTimeout(() => {
      saveCurrentProjectSession(true);
    }, 1000);
  }

  /**
   * Tải và khôi phục một dự án vào Studio
   */
  function loadProjectSession(projectId) {
    const proj = getProjectById(projectId);
    if (!proj) {
      console.warn('Không tìm thấy dự án ID:', projectId);
      return false;
    }

    currentActiveProjectId = proj.id;
    try { localStorage.setItem(STORAGE_KEY_ACTIVE, proj.id); } catch(e) {}

    // 1. Tên dự án
    const projNameInput = document.getElementById('inputCapcutProjectName');
    if (projNameInput) {
      projNameInput.value = proj.name || 'Dự án thời sự TALK11';
    }

    // 2. Trường quay Theme
    if (proj.theme && typeof selectedStudioTheme !== 'undefined') {
      selectedStudioTheme = proj.theme;
      const selectTheme = document.getElementById('selectStudioTheme');
      if (selectTheme) selectTheme.value = proj.theme;
      document.querySelectorAll('.studio-theme-card').forEach(card => {
        card.classList.toggle('active', card.getAttribute('data-theme') === proj.theme);
      });
    }

    // 3. Tỷ lệ khung hình (16:9 hoặc 9:16)
    if (proj.aspectRatio && typeof setAspectRatio === 'function') {
      setAspectRatio(proj.aspectRatio);
    }

    // 4. Vị trí & Tỷ lệ Học viên
    if (typeof proj.studentPosX === 'number') studentPosX = proj.studentPosX;
    if (typeof proj.studentPosY === 'number') studentPosY = proj.studentPosY;
    if (typeof proj.studentScale === 'number') studentScale = proj.studentScale;

    // Cập nhật thanh trượt học viên
    const slPosX = document.getElementById('sliderStudentPosX');
    const valPosX = document.getElementById('valStudentPosX');
    if (slPosX) slPosX.value = studentPosX;
    if (valPosX) valPosX.textContent = `${studentPosX}px`;

    const slPosY = document.getElementById('sliderStudentPosY');
    const valPosY = document.getElementById('valStudentPosY');
    if (slPosY) slPosY.value = studentPosY;
    if (valPosY) valPosY.textContent = `${studentPosY}px`;

    const slScale = document.getElementById('sliderStudentScale');
    const valScale = document.getElementById('valStudentScale');
    if (slScale) slScale.value = Math.round(studentScale * 100);
    if (valScale) valScale.textContent = `${Math.round(studentScale * 100)}%`;

    // Cập nhật thanh trượt trong Bước 2
    const slWizX = document.getElementById('sliderWizStudentPosX');
    const valWizX = document.getElementById('valWizStudentPosX');
    if (slWizX) slWizX.value = studentPosX;
    if (valWizX) valWizX.textContent = `${studentPosX}px`;

    const slWizY = document.getElementById('sliderWizStudentPosY');
    const valWizY = document.getElementById('valWizStudentPosY');
    if (slWizY) slWizY.value = studentPosY;
    if (valWizY) valWizY.textContent = `${studentPosY}px`;

    const slWizScale = document.getElementById('sliderWizStudentScale');
    const valWizScale = document.getElementById('valWizStudentScale');
    if (slWizScale) slWizScale.value = Math.round(studentScale * 100);
    if (valWizScale) valWizScale.textContent = `${Math.round(studentScale * 100)}%`;

    // 5. TV offsets
    if (typeof proj.tvCustomOffsetX === 'number') tvCustomOffsetX = proj.tvCustomOffsetX;
    if (typeof proj.tvCustomOffsetY === 'number') tvCustomOffsetY = proj.tvCustomOffsetY;
    if (typeof proj.tvCustomScale === 'number') tvCustomScale = proj.tvCustomScale;

    // 6. Subtitles
    if (typeof proj.subPosX === 'number') subPosX = proj.subPosX;
    if (typeof proj.subPosY === 'number') subPosY = proj.subPosY;
    if (Array.isArray(proj.subtitlesList) && typeof subtitlesList !== 'undefined') {
      subtitlesList = proj.subtitlesList;
      if (typeof renderSubtitlesUI === 'function') renderSubtitlesUI();
    }

    // 7. Text & Thẻ tên BTV
    const inputTopic = document.getElementById('inputVideoTopic');
    if (inputTopic && proj.topic) inputTopic.value = proj.topic;

    const inputTitle = document.getElementById('inputVideoTitle');
    if (inputTitle && proj.title) inputTitle.value = proj.title;

    const inputAnchor = document.getElementById('inputAnchorName');
    if (inputAnchor && proj.anchorName) inputAnchor.value = proj.anchorName;

    const inputAnchorRole = document.getElementById('inputAnchorTitle');
    if (inputAnchorRole && proj.anchorTitle) inputAnchorRole.value = proj.anchorTitle;

    const inputTicker = document.getElementById('inputTickerText');
    if (inputTicker && proj.tickerText) inputTicker.value = proj.tickerText;

    const chkAnchor = document.getElementById('chkShowAnchorCard');
    if (chkAnchor && typeof proj.showAnchorCard === 'boolean') chkAnchor.checked = proj.showAnchorCard;

    const chkClock = document.getElementById('chkShowBroadcastClock');
    if (chkClock && typeof proj.showBroadcastClock === 'boolean') chkClock.checked = proj.showBroadcastClock;

    if (typeof syncHeadlineText === 'function') syncHeadlineText();
    if (typeof renderTimelineTrackBlocks === 'function') renderTimelineTrackBlocks();

    // Re-render canvas
    if (typeof render === 'function') {
      try { render(previewCurrentSec || 0); } catch(e) {}
    }

    fitCanvasToPlayerBody();
    return true;
  }

  /**
   * Tạo một dự án mới hoàn toàn
   */
  function createNewProject(customName = null) {
    const newId = `proj_${Date.now()}`;
    const name = customName || `Dự Án Mới (${new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })})`;

    const newProject = {
      ...DEFAULT_SAMPLE_PROJECT,
      id: newId,
      name: name,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    const list = getProjectsList();
    list.unshift(newProject);
    saveProjectsList(list);

    currentActiveProjectId = newId;
    loadProjectSession(newId);
    enterEditorView();

    if (typeof showToast === 'function') {
      showToast(`✨ Đã tạo dự án mới: "${name}"!`);
    }
  }

  /**
   * Nhân bản dự án
   */
  function duplicateProject(projectId) {
    const orig = getProjectById(projectId);
    if (!orig) return;

    const copy = JSON.parse(JSON.stringify(orig));
    copy.id = `proj_${Date.now()}`;
    copy.name = `${orig.name} (Bản sao)`;
    copy.createdAt = Date.now();
    copy.updatedAt = Date.now();

    const list = getProjectsList();
    list.unshift(copy);
    saveProjectsList(list);

    renderHomeScreenProjects();
    if (typeof showToast === 'function') {
      showToast(`📋 Đã nhân bản dự án: "${copy.name}"!`);
    }
  }

  /**
   * Xóa một dự án
   */
  function deleteProject(projectId) {
    const orig = getProjectById(projectId);
    if (!orig) return;

    if (!confirm(`Bạn có chắc chắn muốn xóa dự án "${orig.name}" không?`)) {
      return;
    }

    let list = getProjectsList();
    list = list.filter(p => p.id !== projectId);
    saveProjectsList(list);

    if (currentActiveProjectId === projectId) {
      currentActiveProjectId = list.length > 0 ? list[0].id : null;
    }

    renderHomeScreenProjects();
    if (typeof showToast === 'function') {
      showToast(`🗑️ Đã xóa dự án thành công!`);
    }
  }

  /**
   * Định dạng thời gian tương đối ("Vừa xong", "10 phút trước", "Hôm nay...")
   */
  function formatRelativeTime(timestamp) {
    if (!timestamp) return 'Gần đây';
    const diffMs = Date.now() - timestamp;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);

    if (diffSec < 60) return 'Vừa xong';
    if (diffMin < 60) return `${diffMin} phút trước`;
    if (diffHour < 24) return `${diffHour} giờ trước`;
    if (diffDay === 1) return 'Hôm qua';
    if (diffDay < 7) return `${diffDay} ngày trước`;

    const d = new Date(timestamp);
    return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
  }

  /**
   * Render danh sách dự án gần đây trên Trang Chủ
   */
  function renderHomeScreenProjects(filterQuery = '') {
    const grid = document.getElementById('homeProjectsGrid');
    const countBadge = document.getElementById('homeProjectCount');
    if (!grid) return;

    let list = getProjectsList();
    if (filterQuery && filterQuery.trim()) {
      const q = filterQuery.toLowerCase().trim();
      list = list.filter(p => (p.name && p.name.toLowerCase().includes(q)) || (p.title && p.title.toLowerCase().includes(q)));
    }

    if (countBadge) {
      countBadge.textContent = `${list.length} dự án`;
    }

    if (list.length === 0) {
      grid.innerHTML = `
        <div class="home-empty-state">
          <span style="font-size: 32px;">📁</span>
          <div style="font-weight: 700; color: #E2E8F0;">Chưa có dự án nào trong danh sách</div>
          <div style="font-size: 11px;">Bấm nút <strong>"➕ Dự Án Mới"</strong> phía trên để bắt đầu ngay!</div>
        </div>
      `;
      return;
    }

    // Theme thumbnail mapping
    const themeThumbMap = {
      studio_cyber_neon: '03_ASSETS/Studio_Backgrounds/studio_cyber_neon.jpg',
      studio_talk11_talkshow_solo: '03_ASSETS/Studio_Backgrounds/studio_talk11_talkshow_solo.jpg',
      studio_talk11_google_meet: '03_ASSETS/Studio_Backgrounds/studio_talk11_google_meet.jpg',
      studio_talk11_livestream_overlay: '03_ASSETS/Studio_Backgrounds/studio_talk11_livestream_overlay.jpg',
      studio_news_anchor_white_orange: '03_ASSETS/Studio_Backgrounds/studio_news_anchor_white_orange.jpg'
    };

    grid.innerHTML = list.map(p => {
      const thumb = themeThumbMap[p.theme] || '03_ASSETS/Studio_Backgrounds/studio_cyber_neon.jpg';
      const timeStr = formatRelativeTime(p.updatedAt);
      const ratioStr = p.aspectRatio || '16:9';

      return `
        <div class="home-project-card" data-proj-id="${p.id}" title="Bấm để mở dự án">
          <div class="home-project-thumb">
            <img src="${thumb}" alt="${p.name}" onerror="this.src='03_ASSETS/Studio_Backgrounds/studio_cyber_neon.jpg'">
            <span class="home-project-thumb-badge">3D Studio</span>
            <span class="home-project-ratio-badge">${ratioStr}</span>
          </div>
          <div class="home-project-info">
            <div class="home-project-name" title="${p.name}">${p.name}</div>
            <div class="home-project-time">
              <span>🕒 ${timeStr}</span>
              <div class="home-project-actions" onclick="event.stopPropagation()">
                <button type="button" class="home-project-action-btn btn-open" title="Mở dự án" data-action="open" data-id="${p.id}">▶ Mở</button>
                <button type="button" class="home-project-action-btn btn-dup" title="Nhân bản" data-action="duplicate" data-id="${p.id}">📋</button>
                <button type="button" class="home-project-action-btn btn-delete" title="Xóa dự án" data-action="delete" data-id="${p.id}">🗑️</button>
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('');

    // Attach listeners
    grid.querySelectorAll('.home-project-card').forEach(card => {
      card.addEventListener('click', () => {
        const id = card.getAttribute('data-proj-id');
        loadProjectSession(id);
        enterEditorView();
      });
    });

    grid.querySelectorAll('[data-action="open"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-id');
        loadProjectSession(id);
        enterEditorView();
      });
    });

    grid.querySelectorAll('[data-action="duplicate"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-id');
        duplicateProject(id);
      });
    });

    grid.querySelectorAll('[data-action="delete"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-id');
        deleteProject(id);
      });
    });
  }

  /**
   * Chuyển sang màn hình Editor (Biên tập)
   */
  function enterEditorView() {
    const homeScreen = document.getElementById('talk11HomeScreen');
    const editorScreen = document.getElementById('talk11EditorScreen');

    if (homeScreen) homeScreen.style.display = 'none';
    if (editorScreen) editorScreen.style.display = 'flex';

    setTimeout(() => {
      fitCanvasToPlayerBody();
      if (typeof render === 'function') {
        try { render(previewCurrentSec || 0); } catch(e) {}
      }
      if (typeof window.initializeTalk11EditorAssets === 'function') {
        window.initializeTalk11EditorAssets().catch((error) => {
          console.error('Không thể khởi tạo dữ liệu media của Studio:', error);
          if (typeof showToast === 'function') {
            showToast('⚠️ Không thể tải một số dữ liệu media đã lưu.');
          }
        });
      }
    }, 50);
  }

  /**
   * Chuyển về Trang Chủ (Lưu lại phiên làm việc hiện tại)
   */
  function enterHomeView() {
    saveCurrentProjectSession(true);

    const homeScreen = document.getElementById('talk11HomeScreen');
    const editorScreen = document.getElementById('talk11EditorScreen');

    if (editorScreen) editorScreen.style.display = 'none';
    if (homeScreen) homeScreen.style.display = 'flex';

    renderHomeScreenProjects();
  }

  /**
   * ==============================================================
   * PREVIEW CANVAS AUTO-FIT ENGINE (KHÔNG BAO GIỜ BỊ LẸM HÌNH)
   * HỖ TRỢ CO GIÃN TỰ ĐỘNG & CHẾ ĐỘ THU PHÓNG TÙY CHỌN
   * ==============================================================
   */
  window.currentPreviewScaleMode = window.currentPreviewScaleMode || 'fit';
  window.currentPreviewCustomFactor = window.currentPreviewCustomFactor || 1.0;

  function fitCanvasToPlayerBody() {
    const playerBody = document.querySelector('.capcut-player-body');
    const wrapper = document.getElementById('canvasWrapper');
    const canvas = document.getElementById('mainCanvas');
    if (!playerBody || !wrapper || !canvas) return;

    const pad = 12; // 6px padding on each side for maximized preview
    const availW = Math.max(60, playerBody.clientWidth - pad);
    const availH = Math.max(60, playerBody.clientHeight - pad);

    const is9x16 = (typeof selectedAspectRatio !== 'undefined' && selectedAspectRatio === '9:16');
    const targetAspect = is9x16 ? (9 / 16) : (16 / 9);

    const mode = window.currentPreviewScaleMode || 'fit';
    let w, h;

    if (mode === 'fill') {
      // Mở rộng toàn bộ khung chứa
      w = availW;
      h = availH;
    } else if (mode === '100') {
      // 100% kích thước pixel gốc
      w = is9x16 ? 1080 : 1920;
      h = is9x16 ? 1920 : 1080;
    } else if (mode === '75') {
      const baseH = (availW / availH > targetAspect) ? availH : (availW / targetAspect);
      h = baseH * 0.75;
      w = h * targetAspect;
    } else if (mode === '50') {
      const baseH = (availW / availH > targetAspect) ? availH : (availW / targetAspect);
      h = baseH * 0.50;
      w = h * targetAspect;
    } else if (mode === 'custom') {
      const factor = window.currentPreviewCustomFactor || 1.0;
      const baseH = (availW / availH > targetAspect) ? availH : (availW / targetAspect);
      h = baseH * factor;
      w = h * targetAspect;
    } else {
      // 'fit' - Tự động co giãn tối đa trong khoảng trống khả dụng
      if (availW / availH > targetAspect) {
        // Chiều cao giới hạn
        h = availH;
        w = h * targetAspect;
      } else {
        // Chiều rộng giới hạn
        w = availW;
        h = w / targetAspect;
      }
    }

    const finalW = Math.floor(w);
    const finalH = Math.floor(h);

    wrapper.style.width = `${finalW}px`;
    wrapper.style.height = `${finalH}px`;
    wrapper.style.aspectRatio = (mode === 'fill') ? 'auto' : (is9x16 ? '9 / 16' : '16 / 9');

    // Cập nhật nhãn nút badge chất lượng / thu phóng preview
    const qualityBadge = document.getElementById('playerQualityBadge');
    if (qualityBadge) {
      if (mode === 'fit') qualityBadge.textContent = 'Đầy đủ';
      else if (mode === 'fill') qualityBadge.textContent = 'Mở rộng';
      else if (mode === '100') qualityBadge.textContent = '100%';
      else if (mode === '75') qualityBadge.textContent = '75%';
      else if (mode === '50') qualityBadge.textContent = '50%';
      else if (mode === 'custom') qualityBadge.textContent = `${Math.round(window.currentPreviewCustomFactor * 100)}%`;
    }
  }

  /**
   * ==============================================================
   * RESIZABLE PANELS CONTROLLER (ADOBE PREMIERE & CAPCUT STYLE)
   * ==============================================================
   */
  function initPanelResizers() {
    const resizerLeft = document.getElementById('resizerMediaCenter');
    const resizerRight = document.getElementById('resizerCenterInspector');
    const resizerBottom = document.getElementById('resizerTopBottom');

    const panelMedia = document.getElementById('capcutPanelMedia');
    const panelInspector = document.getElementById('capcutPanelInspector');
    const bottomTimeline = document.getElementById('capcutBottomTimeline');
    const playerBody = document.querySelector('.capcut-player-body');

    // Khôi phục layout đã lưu
    try {
      const savedLayout = localStorage.getItem(STORAGE_KEY_LAYOUT);
      if (savedLayout) {
        const layout = JSON.parse(savedLayout);
        if (layout.mediaW && panelMedia) {
          const w = Math.max(200, Math.min(750, layout.mediaW));
          panelMedia.style.setProperty('flex', `0 0 ${w}px`, 'important');
          panelMedia.style.setProperty('width', `${w}px`, 'important');
          document.documentElement.style.setProperty('--panel-media-width', `${w}px`);
        }
        if (layout.inspectorW && panelInspector) {
          const w = Math.max(200, Math.min(750, layout.inspectorW));
          panelInspector.style.setProperty('flex', `0 0 ${w}px`, 'important');
          panelInspector.style.setProperty('width', `${w}px`, 'important');
          document.documentElement.style.setProperty('--panel-inspector-width', `${w}px`);
        }
        if (layout.timelineH && bottomTimeline) {
          const h = Math.max(120, Math.min(window.innerHeight * 0.75, layout.timelineH));
          bottomTimeline.style.setProperty('flex', `0 0 ${h}px`, 'important');
          bottomTimeline.style.setProperty('height', `${h}px`, 'important');
          document.documentElement.style.setProperty('--panel-timeline-height', `${h}px`);
        }
        if (layout.previewMode) {
          window.currentPreviewScaleMode = layout.previewMode;
        }
        if (layout.previewFactor) {
          window.currentPreviewCustomFactor = layout.previewFactor;
        }
      }
    } catch(e) {}

    function saveCurrentLayout() {
      try {
        const layout = {
          mediaW: panelMedia ? panelMedia.offsetWidth : 350,
          inspectorW: panelInspector ? panelInspector.offsetWidth : 350,
          timelineH: bottomTimeline ? bottomTimeline.offsetHeight : 270,
          previewMode: window.currentPreviewScaleMode || 'fit',
          previewFactor: window.currentPreviewCustomFactor || 1.0
        };
        localStorage.setItem(STORAGE_KEY_LAYOUT, JSON.stringify(layout));
      } catch(e) {}
    }

    // 1. Resizer Left (Media vs Center Player)
    if (resizerLeft && panelMedia) {
      let isDragging = false;
      let startX = 0;
      let startW = 0;

      const updateLeft = (clientX) => {
        const deltaX = clientX - startX;
        const newW = Math.max(200, Math.min(750, startW + deltaX));
        panelMedia.style.setProperty('flex', `0 0 ${newW}px`, 'important');
        panelMedia.style.setProperty('width', `${newW}px`, 'important');
        document.documentElement.style.setProperty('--panel-media-width', `${newW}px`);
        fitCanvasToPlayerBody();
      };

      const onMouseDown = (e) => {
        isDragging = true;
        startX = (e.touches && e.touches[0]) ? e.touches[0].clientX : e.clientX;
        startW = panelMedia.offsetWidth;
        resizerLeft.classList.add('resizing');
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
        document.body.classList.add('is-resizing-panels');
        if (e.cancelable) e.preventDefault();
      };

      resizerLeft.addEventListener('mousedown', onMouseDown);
      resizerLeft.addEventListener('touchstart', onMouseDown, { passive: false });

      // Double-click to reset
      resizerLeft.addEventListener('dblclick', () => {
        panelMedia.style.setProperty('flex', '0 0 350px', 'important');
        panelMedia.style.setProperty('width', '350px', 'important');
        document.documentElement.style.setProperty('--panel-media-width', '350px');
        saveCurrentLayout();
        fitCanvasToPlayerBody();
      });

      const onMouseMove = (e) => {
        if (!isDragging) return;
        const curX = (e.touches && e.touches[0]) ? e.touches[0].clientX : e.clientX;
        updateLeft(curX);
      };

      const onMouseUp = () => {
        if (isDragging) {
          isDragging = false;
          resizerLeft.classList.remove('resizing');
          document.body.style.cursor = '';
          document.body.style.userSelect = '';
          document.body.classList.remove('is-resizing-panels');
          saveCurrentLayout();
          fitCanvasToPlayerBody();
        }
      };

      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('touchmove', onMouseMove, { passive: false });
      window.addEventListener('mouseup', onMouseUp);
      window.addEventListener('touchend', onMouseUp);
    }

    // 2. Resizer Right (Center Player vs Inspector)
    if (resizerRight && panelInspector) {
      let isDragging = false;
      let startX = 0;
      let startW = 0;

      const updateRight = (clientX) => {
        const deltaX = startX - clientX;
        const newW = Math.max(200, Math.min(750, startW + deltaX));
        panelInspector.style.setProperty('flex', `0 0 ${newW}px`, 'important');
        panelInspector.style.setProperty('width', `${newW}px`, 'important');
        document.documentElement.style.setProperty('--panel-inspector-width', `${newW}px`);
        fitCanvasToPlayerBody();
      };

      const onMouseDown = (e) => {
        isDragging = true;
        startX = (e.touches && e.touches[0]) ? e.touches[0].clientX : e.clientX;
        startW = panelInspector.offsetWidth;
        resizerRight.classList.add('resizing');
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
        document.body.classList.add('is-resizing-panels');
        if (e.cancelable) e.preventDefault();
      };

      resizerRight.addEventListener('mousedown', onMouseDown);
      resizerRight.addEventListener('touchstart', onMouseDown, { passive: false });

      // Double-click to reset
      resizerRight.addEventListener('dblclick', () => {
        panelInspector.style.setProperty('flex', '0 0 350px', 'important');
        panelInspector.style.setProperty('width', '350px', 'important');
        document.documentElement.style.setProperty('--panel-inspector-width', '350px');
        saveCurrentLayout();
        fitCanvasToPlayerBody();
      });

      const onMouseMove = (e) => {
        if (!isDragging) return;
        const curX = (e.touches && e.touches[0]) ? e.touches[0].clientX : e.clientX;
        updateRight(curX);
      };

      const onMouseUp = () => {
        if (isDragging) {
          isDragging = false;
          resizerRight.classList.remove('resizing');
          document.body.style.cursor = '';
          document.body.style.userSelect = '';
          document.body.classList.remove('is-resizing-panels');
          saveCurrentLayout();
          fitCanvasToPlayerBody();
        }
      };

      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('touchmove', onMouseMove, { passive: false });
      window.addEventListener('mouseup', onMouseUp);
      window.addEventListener('touchend', onMouseUp);
    }

    // 3. Resizer Horizontal (Top Row vs Bottom Timeline)
    if (resizerBottom && bottomTimeline) {
      let isDragging = false;
      let startY = 0;
      let startH = 0;

      const updateBottom = (clientY) => {
        const deltaY = startY - clientY;
        const maxH = Math.floor(window.innerHeight * 0.75);
        const newH = Math.max(120, Math.min(maxH, startH + deltaY));
        bottomTimeline.style.setProperty('flex', `0 0 ${newH}px`, 'important');
        bottomTimeline.style.setProperty('height', `${newH}px`, 'important');
        document.documentElement.style.setProperty('--panel-timeline-height', `${newH}px`);
        fitCanvasToPlayerBody();
      };

      const onMouseDown = (e) => {
        isDragging = true;
        startY = (e.touches && e.touches[0]) ? e.touches[0].clientY : e.clientY;
        startH = bottomTimeline.offsetHeight;
        resizerBottom.classList.add('resizing');
        document.body.style.cursor = 'row-resize';
        document.body.style.userSelect = 'none';
        document.body.classList.add('is-resizing-panels');
        if (e.cancelable) e.preventDefault();
      };

      resizerBottom.addEventListener('mousedown', onMouseDown);
      resizerBottom.addEventListener('touchstart', onMouseDown, { passive: false });

      // Double-click to reset
      resizerBottom.addEventListener('dblclick', () => {
        bottomTimeline.style.setProperty('flex', '0 0 270px', 'important');
        bottomTimeline.style.setProperty('height', '270px', 'important');
        document.documentElement.style.setProperty('--panel-timeline-height', '270px');
        saveCurrentLayout();
        fitCanvasToPlayerBody();
      });

      const onMouseMove = (e) => {
        if (!isDragging) return;
        const curY = (e.touches && e.touches[0]) ? e.touches[0].clientY : e.clientY;
        updateBottom(curY);
      };

      const onMouseUp = () => {
        if (isDragging) {
          isDragging = false;
          resizerBottom.classList.remove('resizing');
          document.body.style.cursor = '';
          document.body.style.userSelect = '';
          document.body.classList.remove('is-resizing-panels');
          saveCurrentLayout();
          fitCanvasToPlayerBody();
        }
      };

      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('touchmove', onMouseMove, { passive: false });
      window.addEventListener('mouseup', onMouseUp);
      window.addEventListener('touchend', onMouseUp);
    }

    // 4. Click Badge Chất Lượng / Thu Phóng Preview để chuyển chế độ
    const qualityBadge = document.getElementById('playerQualityBadge');
    if (qualityBadge) {
      qualityBadge.style.cursor = 'pointer';
      qualityBadge.title = 'Nhấp để chuyển kích thước Preview: Đầy đủ (Fit) / Mở rộng (Fill) / 100% Gốc / 75% / 50%';
      qualityBadge.addEventListener('click', () => {
        const modes = ['fit', 'fill', '100', '75', '50'];
        const curIdx = modes.indexOf(window.currentPreviewScaleMode || 'fit');
        const nextIdx = (curIdx + 1) % modes.length;
        window.currentPreviewScaleMode = modes[nextIdx];
        window.currentPreviewCustomFactor = 1.0;
        saveCurrentLayout();
        fitCanvasToPlayerBody();
      });
    }

    // 5. Thu phóng tự do bằng con lăn chuột (Ctrl + Wheel) trong ô Preview
    if (playerBody) {
      playerBody.addEventListener('wheel', (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) {
          e.preventDefault();
          const delta = e.deltaY < 0 ? 0.08 : -0.08;
          let factor = (window.currentPreviewScaleMode === 'custom' ? window.currentPreviewCustomFactor : 1.0) + delta;
          factor = Math.max(0.35, Math.min(3.5, factor));
          window.currentPreviewScaleMode = 'custom';
          window.currentPreviewCustomFactor = factor;
          saveCurrentLayout();
          fitCanvasToPlayerBody();
        }
      }, { passive: false });

      // Nhấp đúp vào nền đen preview để khôi phục về chế độ 'fit'
      playerBody.addEventListener('dblclick', (e) => {
        if (e.target === playerBody) {
          window.currentPreviewScaleMode = 'fit';
          window.currentPreviewCustomFactor = 1.0;
          saveCurrentLayout();
          fitCanvasToPlayerBody();
        }
      });
    }
  }

  /**
   * Khởi tạo toàn bộ sự kiện khi tài liệu sẵn sàng
   */
  function initProjectSystem() {
    // 1. Render danh sách dự án trên Trang Chủ
    renderHomeScreenProjects();

    // 2. Tìm kiếm dự án
    const inputSearch = document.getElementById('inputSearchProjects');
    if (inputSearch) {
      inputSearch.addEventListener('input', (e) => {
        renderHomeScreenProjects(e.target.value);
      });
    }

    // 3. Nút Dự Án Mới trên Home Screen
    const btnNew = document.getElementById('btnHomeNewProject');
    if (btnNew) {
      btnNew.addEventListener('click', () => {
        createNewProject();
      });
    }

    // Nút MenuItem New Project trong Editor
    const menuItemNew = document.getElementById('menuItemNewProject');
    if (menuItemNew) {
      menuItemNew.addEventListener('click', () => {
        if (confirm('Lưu dự án hiện tại và tạo một dự án mới?')) {
          saveCurrentProjectSession(true);
          createNewProject();
        }
      });
    }

    // 4. Nút Dự Án Mẫu trên Home Screen
    const btnSample = document.getElementById('btnHomeSampleProject');
    if (btnSample) {
      btnSample.addEventListener('click', () => {
        loadProjectSession('proj_sample_talk11_news');
        enterEditorView();
      });
    }

    // 5. Nút Quay Về Trang Chủ từ Editor Header
    const btnBackHome = document.getElementById('btnBackToHome');
    if (btnBackHome) {
      btnBackHome.addEventListener('click', () => {
        enterHomeView();
      });
    }

    const menuItemHome = document.getElementById('menuItemBackToHome');
    if (menuItemHome) {
      menuItemHome.addEventListener('click', () => {
        enterHomeView();
      });
    }

    // 6. Nút Xóa tất cả lịch sử dự án
    const btnClearAll = document.getElementById('btnClearAllProjects');
    if (btnClearAll) {
      btnClearAll.addEventListener('click', () => {
        if (confirm('Xóa toàn bộ lịch sử dự án đã lưu trong máy? (Không thể hoàn tác)')) {
          localStorage.removeItem(STORAGE_KEY_PROJECTS);
          localStorage.removeItem(STORAGE_KEY_ACTIVE);
          currentActiveProjectId = null;
          renderHomeScreenProjects();
          if (typeof showToast === 'function') {
            showToast('✓ Đã làm sạch toàn bộ lịch sử dự án!');
          }
        }
      });
    }

    // 7. Đổi tên dự án từ ô input trên Header Editor
    const inputName = document.getElementById('inputCapcutProjectName');
    if (inputName) {
      inputName.addEventListener('input', () => {
        debounceAutoSaveProject();
      });
    }

    // 8. Auto-save khi thay đổi các thông tin chính trong Editor
    ['inputVideoTopic', 'inputVideoTitle', 'inputAnchorName', 'inputAnchorTitle', 'inputTickerText'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', () => debounceAutoSaveProject());
      }
    });

    ['chkShowAnchorCard', 'chkShowBroadcastClock'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('change', () => debounceAutoSaveProject());
      }
    });

    // 9. Khởi tạo thanh co giãn Resizers
    initPanelResizers();

    // 10. Quan sát kích thước của Player Body để tự động căn chỉnh Preview
    const playerBody = document.querySelector('.capcut-player-body');
    if (playerBody && window.ResizeObserver) {
      const ro = new ResizeObserver(() => {
        fitCanvasToPlayerBody();
      });
      ro.observe(playerBody);
    }
    window.addEventListener('resize', fitCanvasToPlayerBody);

    // Initial fit
    fitCanvasToPlayerBody();

    // Phím tắt bàn phím mở Shortcuts Modal từ Home Screen
    const btnHomeShortcuts = document.getElementById('btnHomeShortcuts');
    if (btnHomeShortcuts) {
      btnHomeShortcuts.addEventListener('click', () => {
        const m = document.getElementById('shortcutsModal');
        if (m) m.classList.add('show');
      });
    }
  }

  // Export to global scope
  window.saveCurrentProjectSession = saveCurrentProjectSession;
  window.debounceAutoSaveProject = debounceAutoSaveProject;
  window.loadProjectSession = loadProjectSession;
  window.createNewProject = createNewProject;
  window.enterEditorView = enterEditorView;
  window.enterHomeView = enterHomeView;
  window.fitCanvasToPlayerBody = fitCanvasToPlayerBody;

  // Auto initialize on DOMContentLoaded
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initProjectSystem);
  } else {
    initProjectSystem();
  }

})(window, document);
