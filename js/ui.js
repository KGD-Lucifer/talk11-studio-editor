/**
 * TALK11 BROADCAST STUDIO - UI CONTROLLERS, 3-STEP WIZARD & APP LIFECYCLE
 * Aspect ratio toggle, student video persistent storage, 3-step navigation, modals, and DOMContentLoaded initialization.
 */

    // ========================================================
    // ENHANCED CONTROLLER LOGIC 2026 FOR ALL TOOL SECTIONS
    // ========================================================

    // 1. TỶ LỆ KHUNG HÌNH (16:9 NGANG ⇋ 9:16 DỌC SHORTS/TIKTOK)
    function setAspectRatio(ratio) {
      selectedAspectRatio = ratio;
      const canvasWrapper = document.getElementById('canvasWrapper');
      const labelAspect = document.getElementById('labelAspectDisplay');

      if (ratio === '9:16') {
        canvas.width = 1080;
        canvas.height = 1920;
        if (canvasWrapper) canvasWrapper.style.aspectRatio = '9 / 16';
        if (labelAspect) labelAspect.textContent = '1080 × 1920 (9:16 Dọc)';
        document.getElementById('btnRatio16x9')?.classList.remove('active');
        document.getElementById('btnRatio9x16')?.classList.add('active');
      } else {
        canvas.width = 1920;
        canvas.height = 1080;
        if (canvasWrapper) canvasWrapper.style.aspectRatio = '16 / 9';
        if (labelAspect) labelAspect.textContent = '1920 × 1080 (16:9 Ngang)';
        document.getElementById('btnRatio16x9')?.classList.add('active');
        document.getElementById('btnRatio9x16')?.classList.remove('active');
      }
      try { render(previewCurrentSec); } catch(e) {}
      showToast(`✓ Đã chuyển tỷ lệ sang ${ratio === '9:16' ? '9:16 Dọc (TikTok/Reels/Shorts)' : '16:9 Ngang (TV & YouTube)'}!`);
    }

    document.getElementById('btnRatio16x9')?.addEventListener('click', () => setAspectRatio('16:9'));
    document.getElementById('btnRatio9x16')?.addEventListener('click', () => setAspectRatio('9:16'));

    // 2. CHỤP ẢNH PNG TỨC THÌ (SNAPSHOT FRAME)
    function takeSnapshotPNG() {
      const link = document.createElement('a');
      const nowSec = Math.floor(previewCurrentSec);
      const rawTitle = (inputVideoTitle ? inputVideoTitle.value : '').trim() || 'Frame';
      const cleanTitle = rawTitle.replace(/[^a-zA-Z0-9]/g, '_').substring(0, 20);
      link.download = `TALK11_${cleanTitle}_${nowSec}s_${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      showToast(`📸 Đã chụp ảnh PNG chất lượng cao tại ${formatTimePrecise(previewCurrentSec)}!`);
    }
    document.getElementById('btnHeaderSnapshot')?.addEventListener('click', takeSnapshotPNG);

    // 3. TOÀN MÀN HÌNH PREVIEW & SAFE AREA GUIDELINES
    document.getElementById('btnToggleSafeArea')?.addEventListener('click', () => {
      showSafeArea = !showSafeArea;
      const overlay = document.getElementById('safeAreaOverlay');
      if (overlay) overlay.style.display = showSafeArea ? 'block' : 'none';
      document.getElementById('btnToggleSafeArea')?.classList.toggle('btn-timeline-active', showSafeArea);
      showToast(showSafeArea ? '📺 Đã bật lưới khung an toàn phát sóng (Safe Area)' : '📺 Đã tắt lưới khung an toàn');
    });

    document.getElementById('btnFullscreenPreview')?.addEventListener('click', () => {
      const canvasWrapper = document.getElementById('canvasWrapper');
      if (!canvasWrapper) return;
      if (!document.fullscreenElement) {
        canvasWrapper.requestFullscreen().catch(() => {});
      } else {
        document.exitFullscreen().catch(() => {});
      }
    });

    // 4. LƯU & MỞ DỰ ÁN JSON (SAVE/IMPORT PROJECT)
    document.getElementById('btnSaveProjectJSON')?.addEventListener('click', () => {
      const project = {
        version: '2026.1',
        selectedStudioTheme,
        selectedAspectRatio,
        selectedExportResolution,
        selectedExportMode,
        selectedBannerStyle,
        tvFitMode,
        tvBorderColor,
        tvBorderRadius,
        showAnchorCard,
        anchorName: document.getElementById('inputAnchorName')?.value || anchorName,
        anchorTitle: document.getElementById('inputAnchorTitle')?.value || anchorTitle,
        showBroadcastClock,
        topic: inputVideoTopic?.value,
        title: inputVideoTitle?.value,
        tickerText: inputTickerText?.value,
        tickerSpeedMultiplier,
        tickerBadgeText,
        subtitleStyle,
        subPosY,
        subPosX,
        subFontSize,
        mediaSlots: mediaSlots.map(s => ({
          id: s.id,
          title: s.title,
          mediaType: s.mediaType,
          fileName: s.fileName,
          startSec: s.startSec,
          endSec: s.endSec,
          effect: s.effect
        })),
        subtitlesList
      };
      const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `TALK11_Project_${Date.now()}.json`;
      a.click();
      showToast('💾 Đã lưu dự án TALK11 thành file .JSON!');
    });

    document.getElementById('inputOpenProjectJSON')?.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const p = JSON.parse(ev.target.result);
          if (p.selectedStudioTheme) {
            selectedStudioTheme = p.selectedStudioTheme;
            if (selectStudioTheme) selectStudioTheme.value = p.selectedStudioTheme;
            document.querySelectorAll('.studio-theme-card').forEach(c => {
              c.classList.toggle('active', c.getAttribute('data-theme') === selectedStudioTheme);
            });
          }
          if (p.topic && inputVideoTopic) inputVideoTopic.value = p.topic;
          if (p.title && inputVideoTitle) inputVideoTitle.value = p.title;
          if (p.tickerText && inputTickerText) inputTickerText.value = p.tickerText;
          if (p.anchorName && document.getElementById('inputAnchorName')) document.getElementById('inputAnchorName').value = p.anchorName;
          if (p.subtitlesList) subtitlesList = p.subtitlesList;
          if (p.selectedAspectRatio) setAspectRatio(p.selectedAspectRatio);
          syncHeadlineText();
          renderMediaSlotsUI();
          renderSubtitlesUI();
          renderTimelineTrackBlocks();
          try { render(previewCurrentSec); } catch(err) {}
          showToast('✓ Đã tải dự án TALK11 thành công!');
        } catch(err) {
          showToast('⚠️ Lỗi đọc file dự án JSON!');
        }
      };
      reader.readAsText(file);
    });

    // 5. NẠP 6 MEDIA MẪU VÀO KHO LƯU TRỮ (SAMPLE PACK)
    document.getElementById('btnLoadSampleMediaPack')?.addEventListener('click', () => {
      const samples = [
        { name: 'topic_vietnam_history.jpg', img: imgTopicHistory },
        { name: 'topic_science_space.jpg', img: imgTopicScience },
        { name: 'intro_breaking_news.jpg', img: imgTopicBreaking },
        { name: 'studio_history_gold.jpg', img: imgHistoryGold },
        { name: 'studio_history_blue.jpg', img: imgHistoryBlue },
        { name: 'studio_documentary_report.jpg', img: imgDocReport }
      ];

      samples.forEach(s => {
        if (s.img && s.img.complete && s.img.naturalWidth > 0) {
          const c = document.createElement('canvas');
          c.width = 640; c.height = 360;
          const cx = c.getContext('2d');
          cx.drawImage(s.img, 0, 0, 640, 360);
          c.toBlob(blob => {
            if (blob) {
              const file = new File([blob], s.name, { type: 'image/jpeg' });
              saveMediaToVault(file, 'sample_pack');
            }
          }, 'image/jpeg', 0.85);
        }
      });
      showToast('⚡ Đang nạp bộ ảnh mẫu TALK11 vào kho lưu trữ...');
    });

    // Filter pills & view mode toggle for vault
    document.querySelectorAll('.vault-filter-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.vault-filter-pill').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        vaultFilterType = btn.getAttribute('data-vault-filter') || 'all';
        renderVaultUI();
      });
    });

    document.querySelectorAll('.vault-view-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.vault-view-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        vaultViewMode = btn.getAttribute('data-view') || 'list';
        renderVaultUI();
      });
    });

    // 6. VISUAL STUDIO THEME SELECTOR & TINT & CUSTOM BG
    document.querySelectorAll('.studio-theme-card').forEach(card => {
      card.addEventListener('click', () => {
        const t = card.getAttribute('data-theme');
        if (!t) return;
        if (selectStudioTheme) {
          selectStudioTheme.value = t;
          selectStudioTheme.dispatchEvent(new Event('change'));
        }
        document.querySelectorAll('.studio-theme-card').forEach(c => c.classList.remove('active'));
        card.classList.add('active');
        try { render(previewCurrentSec); } catch(e) {}
        showToast(`🏛️ Đã chọn trường quay: ${card.querySelector('.studio-theme-title')?.textContent?.trim() || t}`);
      });
    });

    document.getElementById('inputCustomStudioBg')?.addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          customStudioBgImg = img;
          try { render(previewCurrentSec); } catch(err) {}
          showToast(`🖼️ Đã nạp nền trường quay riêng: ${f.name}`);
        };
        img.src = ev.target.result;
      };
      r.readAsDataURL(f);
    });

    document.querySelectorAll('.btn-tint-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.btn-tint-pill').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        studioColorGrade = btn.getAttribute('data-tint') || 'talk11_orange';
        try { render(previewCurrentSec); } catch(e) {}
      });
    });

    document.getElementById('sliderStudioBrightness')?.addEventListener('input', (e) => {
      studioBrightness = parseInt(e.target.value) || 100;
      const lbl = document.getElementById('valStudioBrightness');
      if (lbl) lbl.textContent = `${studioBrightness}%`;
      try { render(previewCurrentSec); } catch(e) {}
    });

    document.getElementById('sliderStudioBlur')?.addEventListener('input', (e) => {
      studioBlur = parseInt(e.target.value) || 0;
      const lbl = document.getElementById('valStudioBlur');
      if (lbl) lbl.textContent = `${studioBlur}px`;
      try { render(previewCurrentSec); } catch(e) {}
    });

    // 7. TV FIT MODE, BORDER COLOR & RADIUS
    document.getElementById('selectTvFitMode')?.addEventListener('change', (e) => {
      tvFitMode = e.target.value || 'cover';
      try { render(previewCurrentSec); } catch(err) {}
      showToast(`✓ Chế độ ảnh TV: ${tvFitMode === 'contain' ? 'Contain (Vừa vặn không cắt)' : 'Cover (Phủ kín)'}`);
    });

    document.querySelectorAll('.tv-color-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        document.querySelectorAll('.tv-color-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        const color = pill.getAttribute('data-color') || '#FF6B00';
        if (color === 'none') {
          showTvBorder = false;
          tvBorderColor = 'none';
          const sliderW = document.getElementById('inputTvBorderWidth');
          const lblW = document.getElementById('labelTvWidthVal');
          if (sliderW) sliderW.value = 0;
          if (lblW) lblW.textContent = '0px (Tắt)';
          showToast('🚫 Đã tắt viền LED TV (Màn hình không viền)');
        } else {
          showTvBorder = true;
          tvBorderColor = color;
          if (tvBorderWidth === 0) {
            tvBorderWidth = 4;
            const sliderW = document.getElementById('inputTvBorderWidth');
            const lblW = document.getElementById('labelTvWidthVal');
            if (sliderW) sliderW.value = 4;
            if (lblW) lblW.textContent = '4px (Rõ)';
          }
          showToast(`✓ Đã đổi màu viền LED TV: ${pill.getAttribute('title') || color}`);
        }
        try { render(previewCurrentSec); } catch(e) {}
      });
    });

    document.getElementById('inputTvBorderWidth')?.addEventListener('input', (e) => {
      tvBorderWidth = parseInt(e.target.value) || 0;
      const lbl = document.getElementById('labelTvWidthVal');
      if (tvBorderWidth === 0) {
        showTvBorder = false;
        if (lbl) lbl.textContent = '0px (Tắt)';
        document.querySelectorAll('.tv-color-pill').forEach(p => {
          p.classList.toggle('active', p.getAttribute('data-color') === 'none');
        });
        showToast('🚫 Đã tắt viền LED TV (Không viền)');
      } else {
        showTvBorder = true;
        if (tvBorderColor === 'none') {
          tvBorderColor = '#FF6B00';
          document.querySelectorAll('.tv-color-pill').forEach(p => {
            p.classList.toggle('active', p.getAttribute('data-color') === '#FF6B00');
          });
        }
        let txt = `${tvBorderWidth}px`;
        if (tvBorderWidth <= 2) txt += ' (Mảnh)';
        else if (tvBorderWidth <= 4) txt += ' (Rõ)';
        else if (tvBorderWidth <= 7) txt += ' (Sáng)';
        else txt += ' (Siêu Neon)';
        if (lbl) lbl.textContent = txt;
      }
      try { render(previewCurrentSec); } catch(e) {}
    });

    document.getElementById('inputTvBorderRadius')?.addEventListener('input', (e) => {
      tvBorderRadius = parseInt(e.target.value) || 14;
      const lbl = document.getElementById('labelTvRadiusVal');
      if (lbl) lbl.textContent = `${tvBorderRadius}px`;
      try { render(previewCurrentSec); } catch(e) {}
    });

    // 8. LOWER-THIRD ANCHOR CARD & TICKER
    const chkShowAnchorCard = document.getElementById('chkShowAnchorCard');
    if (chkShowAnchorCard) {
      chkShowAnchorCard.addEventListener('change', (e) => {
        showAnchorCard = e.target.checked;
        try { render(previewCurrentSec); } catch(err) {}
      });
    }

    const chkShowBroadcastClock = document.getElementById('chkShowBroadcastClock');
    if (chkShowBroadcastClock) {
      chkShowBroadcastClock.addEventListener('change', (e) => {
        showBroadcastClock = e.target.checked;
        try { render(previewCurrentSec); } catch(err) {}
      });
    }

    document.getElementById('inputAnchorName')?.addEventListener('input', (e) => {
      anchorName = e.target.value;
      try { render(previewCurrentSec); } catch(err) {}
    });

    document.getElementById('inputAnchorTitle')?.addEventListener('input', (e) => {
      anchorTitle = e.target.value;
      try { render(previewCurrentSec); } catch(err) {}
    });

    document.getElementById('sliderTickerSpeed')?.addEventListener('input', (e) => {
      const val = parseInt(e.target.value) || 32;
      tickerSpeedMultiplier = val / 32;
      const lbl = document.getElementById('valTickerSpeed');
      if (lbl) lbl.textContent = `${tickerSpeedMultiplier.toFixed(1)}x`;
    });

    document.getElementById('selectTickerBadge')?.addEventListener('change', (e) => {
      tickerBadgeText = e.target.value || '● TALK11 NEWS';
      try { render(previewCurrentSec); } catch(err) {}
    });

    // 9. SUBTITLE STYLE PILLS & BULK TIME SHIFT
    document.querySelectorAll('.btn-sub-style-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.btn-sub-style-pill').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        subtitleStyle = btn.getAttribute('data-sub-style') || 'glass';
        try { render(previewCurrentSec); } catch(e) {}
      });
    });

    function shiftAllSubtitles(deltaSec) {
      subtitlesList.forEach(s => {
        s.startSec = Math.max(0, Math.round((s.startSec + deltaSec) * 10) / 10);
        s.endSec = Math.max(s.startSec + 1, Math.round((s.endSec + deltaSec) * 10) / 10);
      });
      renderSubtitlesUI();
      try { render(previewCurrentSec); } catch(e) {}
      showToast(`⏱️ Đã dịch chuyển phụ đề ${deltaSec > 0 ? '+' : ''}${deltaSec}s!`);
    }

    document.getElementById('btnShiftSubMinus1s')?.addEventListener('click', () => shiftAllSubtitles(-1.0));
    document.getElementById('btnShiftSubMinusHalf')?.addEventListener('click', () => shiftAllSubtitles(-0.5));
    document.getElementById('btnShiftSubPlusHalf')?.addEventListener('click', () => shiftAllSubtitles(0.5));
    document.getElementById('btnShiftSubPlus1s')?.addEventListener('click', () => shiftAllSubtitles(1.0));


  // ========================================================
    // STUDENT VIDEO UI CONTROLLERS & PERSISTENT STORAGE
    // ========================================================
    async function saveStudentVideoToStorage(file) {
      if (!file) return;
      try {
        const db = await getVaultDB();
        const tx = db.transaction(VAULT_STORE, 'readwrite');
        tx.objectStore(VAULT_STORE).put({
          id: 'current_student_video',
          name: file.name,
          type: 'student_host_video',
          mimeType: file.type,
          size: file.size,
          blob: file,
          savedAt: Date.now()
        });
      } catch(e) {
        console.warn('Lỗi lưu student video vào storage:', e);
      }
    }

    async function restoreStudentVideoFromStorage() {
      try {
        const db = await getVaultDB();
        const tx = db.transaction(VAULT_STORE, 'readonly');
        const req = tx.objectStore(VAULT_STORE).get('current_student_video');
        req.onsuccess = () => {
          const item = req.result;
          if (item && item.blob) {
            setupStudentVideoFromBlob(item.blob, item.name);
          }
        };
      } catch(e) {}
    }

// (Unified detectStudentVideoSilence consolidated above)

    function setupStudentVideoFromBlob(blob, fileName) {
      if (studentVideoElem) {
        studentVideoElem.pause();
        studentVideoElem.src = '';
        studentVideoElem = null;
      }

      studentVideoFileName = fileName || 'student.mp4';
      studentVideoUrl = URL.createObjectURL(blob);

      const vid = document.createElement('video');
      vid.src = studentVideoUrl;
      vid.loop = true;
      vid.playsInline = true;
      // Chỉ áp dụng crossOrigin cho URL HTTP/HTTPS từ xa, KHÔNG áp dụng cho blob: URL để tránh lỗi CORS Chromium
      if (typeof studentVideoUrl === 'string' && (studentVideoUrl.startsWith('http://') || studentVideoUrl.startsWith('https://'))) {
        vid.crossOrigin = 'anonymous';
      }
      vid.volume = studentMicVolume;
      vid.muted = (studentMicVolume === 0);

      vid.onerror = (e) => {
        console.warn('Video load error:', e);
        showToast('⚠️ Không thể phát định dạng video này! Hãy thử chuyển đổi sang file MP4 chuẩn H.264.');
        if (studentVideoElem === vid) studentVideoElem = null;
      };

      vid.onloadedmetadata = () => {
        studentVideoDuration = vid.duration || 60;
        enableStudentVideo = true;
        try {
          vid.currentTime = Math.min(0.2, (vid.duration || 1) * 0.05);
        } catch(e) {}
        const chkEnable = document.getElementById('chkEnableStudentVideo');
        if (chkEnable) chkEnable.checked = true;

        if (typeof applyStudentVideoDuration === 'function') {
          applyStudentVideoDuration(studentVideoDuration);
        }

        const durBadge = document.getElementById('lblStudentVideoDur');
        if (durBadge) durBadge.textContent = formatTime(studentVideoDuration);
        const nameBadge = document.getElementById('lblStudentVideoName');
        if (nameBadge) nameBadge.textContent = studentVideoFileName;
        const statusBadge = document.getElementById('badgeStudentVideoStatus');
        if (statusBadge) {
          statusBadge.textContent = `✓ ${studentVideoFileName.substring(0, 18)}`;
          statusBadge.style.color = '#34D399';
        }
        const previewBox = document.getElementById('studentVideoPreviewBox');
        if (previewBox) previewBox.style.display = 'flex';
        try { render(previewCurrentSec); } catch(e) {}

        if (studentChromaMode === 'ai_auto') {
          initMediaPipeSelfie();
          const triggerInitialAiSegment = () => {
            if (selfieSegmentation && selfieSegmentationReady && !isSegmentingFrame && vid.readyState >= 2) {
              isSegmentingFrame = true;
              selfieSegmentation.send({ image: vid }).catch(() => { isSegmentingFrame = false; });
            }
          };
          if (selfieSegmentationReady && vid.readyState >= 2) {
            triggerInitialAiSegment();
          } else {
            vid.addEventListener('loadeddata', triggerInitialAiSegment, { once: true });
          }
        }

        // Khởi tạo audio chain & tự động quét khoảng lặng
        studentAudioChain = null;
        try {
          setupStudentAudioChain(getAudioCtx());
        } catch(eA) {}
        detectStudentVideoSilence(blob);
      };

      vid.play().catch(() => {});
      studentVideoElem = vid;

      // Cập nhật thẻ tên học viên nếu còn để mặc định
      const inpName = document.getElementById('inputAnchorName');
      if (inpName && (!inpName.value || inpName.value === 'MINH THÀNH')) {
        const rawName = studentVideoFileName.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_\-\s]/g, '').trim();
        if (rawName.length > 2 && rawName.length < 24) {
          inpName.value = rawName.toUpperCase();
          anchorName = inpName.value;
          const wizName = document.getElementById('wizStudentName');
          if (wizName) wizName.value = anchorName;
        }
      }

      showToast(`✓ Đã nạp Video Học Viên: ${studentVideoFileName}`);
    }

    // Nạp file từ máy tính
    document.getElementById('inputStudentVideoFile')?.addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (!f) return;
      if (f.size > 1024 * 1024 * 1024) {
        showToast('⚠️ Tệp video vượt quá 1GB! Vui lòng chọn tệp nhỏ hơn để bảo đảm hiệu năng.');
        return;
      }
      if (f.type && !f.type.startsWith('video/') && !(/\.(mp4|mov|webm|mkv|avi|m4v)$/i.test(f.name))) {
        showToast('⚠️ Tệp đã chọn không phải video hợp lệ (.mp4, .mov, .webm, .mkv)!');
        return;
      }
      saveStudentVideoToStorage(f);
      saveMediaToVault(f, 'student_upload');
      setupStudentVideoFromBlob(f, f.name);
    });

    // Chọn từ kho media đã lưu
    document.getElementById('btnSelectStudentFromVault')?.addEventListener('click', async () => {
      const items = await getAllVaultItems();
      const videos = items.filter(it => it.type === 'video' || it.type === 'student_host_video');
      if (videos.length === 0) {
        showToast('⚠️ Chưa có video nào trong kho. Hãy bấm "Tải Vào Kho" trước!');
        return;
      }
      const vid = videos[0];
      setupStudentVideoFromBlob(vid.blob, vid.name);
      saveStudentVideoToStorage(vid.blob);
      showToast(`✓ Đã nạp video từ kho: ${vid.name}`);
    });

    // Nạp video mẫu
    document.getElementById('btnLoadSampleStudentVideo')?.addEventListener('click', () => {
      // Dùng template green screen có sẵn làm mẫu
      const samplePaths = [
        'TALK11_Broadcast_16x9_60s_GreenScreen.mp4',
        'TALK11_VTV_Template_16x9_60s_GreenScreen.mp4',
        'TALK11_BanTin_HocVien_AutoComposed.mp4'
      ];
      fetch(samplePaths[0])
        .then(res => res.blob())
        .then(blob => {
          setupStudentVideoFromBlob(blob, samplePaths[0]);
          saveStudentVideoToStorage(new File([blob], samplePaths[0], { type: 'video/mp4' }));
          if (typeof setStudentBgMode === 'function') setStudentBgMode('green');
        })
        .catch(() => {
          // Trình duyệt mở file:/// protocol chặn fetch(), gán trực tiếp video src để phát mượt mà
          const vid = document.createElement('video');
          vid.src = samplePaths[0];
          vid.loop = true;
          vid.playsInline = true;
          vid.volume = studentMicVolume;
          vid.muted = (studentMicVolume === 0);
          vid.onloadedmetadata = () => {
            studentVideoDuration = vid.duration || 60;
            enableStudentVideo = true;
            try { vid.currentTime = 0.2; } catch(e) {}
            if (typeof setStudentBgMode === 'function') setStudentBgMode('green');
            try { render(previewCurrentSec); } catch(e) {}
          };
          vid.play().catch(() => {});
          studentVideoElem = vid;
          studentVideoFileName = samplePaths[0];
          showToast(`✓ Đã nạp Video Mẫu Phông Xanh: ${samplePaths[0]}`);
        });
    });

    // Xóa video học viên
    document.getElementById('btnClearStudentVideo')?.addEventListener('click', () => {
      if (studentVideoElem) {
        studentVideoElem.pause();
        studentVideoElem = null;
      }
      studentVideoFileName = '';
      studentAudioChain = null;
      studentSilenceSegments = [];
      currentStudentVideoBlob = null;

      const reportBox = document.getElementById('silenceCutReportBox');
      if (reportBox) {
        reportBox.textContent = '⚡ Đang sẵn sàng tối ưu bài nói của bé...';
        reportBox.style.color = '#34D399';
        reportBox.style.background = 'rgba(16,185,129,0.1)';
      }
      const badgeWiz = document.getElementById('badgeWizSilenceStats');
      if (badgeWiz) badgeWiz.textContent = 'Tự động tối ưu';

      const previewBox = document.getElementById('studentVideoPreviewBox');
      if (previewBox) previewBox.style.display = 'none';
      const statusBadge = document.getElementById('badgeStudentVideoStatus');
      if (statusBadge) {
        statusBadge.textContent = 'Chưa chọn video';
        statusBadge.style.color = '#94A3B8';
      }
      try { render(previewCurrentSec); } catch(e) {}
      showToast('🗑️ Đã gỡ video học viên khỏi trường quay.');
    });

    // Play/Pause nút mini preview
    document.getElementById('btnPlayPauseStudentVid')?.addEventListener('click', () => {
      if (!studentVideoElem) return;
      if (studentVideoElem.paused) {
        studentVideoElem.play().catch(() => {});
        document.getElementById('btnPlayPauseStudentVid').textContent = '⏸';
      } else {
        studentVideoElem.pause();
        document.getElementById('btnPlayPauseStudentVid').textContent = '▶';
      }
    });

    // Bật / Tắt Host
    document.getElementById('chkEnableStudentVideo')?.addEventListener('change', (e) => {
      enableStudentVideo = e.target.checked;
      try { render(previewCurrentSec); } catch(err) {}
      showToast(enableStudentVideo ? '✓ Đã bật hiển thị Host học viên' : '✓ Đã ẩn Host học viên');
    });

    // Chroma key controls
    document.getElementById('chkChromaKeyEnable')?.addEventListener('change', (e) => {
      studentChromaEnabled = e.target.checked;
      try { render(previewCurrentSec); } catch(err) {}
    });

    document.getElementById('btnKeyGreen')?.addEventListener('click', () => {
      setStudentBgMode('green');
    });

    document.getElementById('btnKeyBlue')?.addEventListener('click', () => {
      setStudentBgMode('blue');
    });

    // Custom Chroma Key Color Sync & Eyedropper Activator
    function syncCustomKeyColor(hex) {
      if (!hex) return;
      const lowerHex = hex.toLowerCase();
      const upperHex = hex.toUpperCase();
      studentCustomKeyColor = lowerHex;
      const inCustomPro = document.getElementById('inputCustomKeyColor');
      if (inCustomPro && inCustomPro.value.toLowerCase() !== lowerHex) inCustomPro.value = lowerHex;
      const inCustomWiz = document.getElementById('inputWizCustomColor');
      if (inCustomWiz && inCustomWiz.value.toLowerCase() !== lowerHex) inCustomWiz.value = lowerHex;
      const valWizHex = document.getElementById('valWizCustomColorHex');
      if (valWizHex) valWizHex.textContent = upperHex;
      const valProHex = document.getElementById('valProCustomColorHex');
      if (valProHex) valProHex.textContent = upperHex;
      forceChromaReprocess = true;
      try { render(previewCurrentSec); } catch(err) {}
    }

    function activateEyedropper() {
      isPickingKeyColor = true;
      canvas.style.cursor = 'crosshair';
      setStudentBgMode('custom');
      showToast('🎯 Hãy click chuột lên mảng màu nền trên video để tự động tách màu!');
    }

    document.getElementById('btnWizPickColor')?.addEventListener('click', activateEyedropper);
    document.getElementById('btnProPickColor')?.addEventListener('click', activateEyedropper);

    document.getElementById('inputCustomKeyColor')?.addEventListener('input', (e) => {
      syncCustomKeyColor(e.target.value);
      setStudentBgMode('custom');
    });
    document.getElementById('inputWizCustomColor')?.addEventListener('input', (e) => {
      syncCustomKeyColor(e.target.value);
      setStudentBgMode('custom');
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isPickingKeyColor) {
        isPickingKeyColor = false;
        canvas.style.cursor = 'default';
        showToast('Đã hủy hút màu nền');
      }
    });

    // 1-Click RVM 4K Backend Matting
    async function triggerRvm4kBackendMatting() {
      if (!studentVideoUrl && !currentStudentVideoBlob) {
        showToast('⚠️ Vui lòng tải video học viên lên trước khi chạy tách nền 4K!');
        return;
      }
      const btns = [
        document.getElementById('btnRunRvm4kBackend'),
        document.getElementById('btnWizRunRvm4k')
      ].filter(Boolean);

      btns.forEach(b => {
        b.disabled = true;
        b.innerHTML = '<span>⏳ Đang chạy AI RVM 4K... Vui lòng đợi</span>';
      });
      showToast('🚀 Đang gửi video đến máy chủ AI RVM (Robust Video Matting ONNX)...');

      try {
        let res;
        const hairDetailParam = (typeof studentMatteHairDetail === 'number' ? studentMatteHairDetail / 100 : 0.75);
        const coreProtectParam = (typeof studentMatteCoreProtect === 'number' ? studentMatteCoreProtect / 100 : 0.85);
        const despillParam = (typeof studentChromaDespill === 'number' ? studentChromaDespill : 0.5);
        const chokeParam = (typeof studentAiErodeRadius === 'number' ? studentAiErodeRadius : 2);

        if (currentStudentVideoBlob) {
          res = await fetch(`/api/upload-and-rvm-matte?hairDetail=${hairDetailParam}&coreProtect=${coreProtectParam}&despill=${despillParam}&choke=${chokeParam}`, {
            method: 'POST',
            body: currentStudentVideoBlob
          });
        } else {
          res = await fetch('/api/rvm-matte', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              input: studentVideoFileName || 'student_input_sample.mp4',
              hairDetail: hairDetailParam,
              coreProtect: coreProtectParam,
              despill: despillParam,
              choke: chokeParam
            })
          });
        }
        const data = await res.json();
        if (data.success && data.outputUrl) {
          showToast('🎉 Tách nền AI RVM 4K hoàn tất! Đang nạp video vào timeline...');
          studentVideoUrl = data.outputUrl;
          studentChromaMode = 'green';
          const selChroma = document.getElementById('selStudentChromaMode');
          if (selChroma) selChroma.value = 'green';
          const btnWizGreen = document.getElementById('btnWizBgGreen');
          if (btnWizGreen) {
            document.querySelectorAll('#wizBgModePills .btn-wiz-bg-mode').forEach(b => b.classList.remove('active'));
            btnWizGreen.classList.add('active');
          }
          if (studentVideoElem) {
            studentVideoElem.src = data.outputUrl;
            studentVideoElem.load();
          }
          try { render(previewCurrentSec); } catch(err) {}
        } else {
          showToast('⚠️ Lỗi xử lý backend: ' + (data.error || 'Thử lại'));
        }
      } catch (err) {
        console.error('RVM backend request failed:', err);
        showToast('⚠️ Lỗi kết nối backend AI: ' + err.message);
      } finally {
        btns.forEach(b => {
          b.disabled = false;
          if (b.id === 'btnWizRunRvm4k') {
            b.innerHTML = '<span>👑 Tách Nền RVM 4K Chuẩn CapCut (Khử Sạch Viền Trắng)</span>';
          } else {
            b.innerHTML = '<span>👑 Xuất Video Tách Nền RVM 4K Siêu Nét (AI Backend ONNX)</span>';
          }
        });
      }
    }

    document.getElementById('btnRunRvm4kBackend')?.addEventListener('click', triggerRvm4kBackendMatting);
    document.getElementById('btnWizRunRvm4k')?.addEventListener('click', triggerRvm4kBackendMatting);

    // Unified Matte Tool Switcher (Syncs Pro Mode & Wizard Mode)
    function setMatteTool(tool) {
      aiMattingTool = tool;
      window.aiMattingTool = tool;
      // Sync Pro Mode buttons
      document.querySelectorAll('#matteToolPills button').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-mtool') === tool);
      });
      // Sync Wizard Mode buttons
      document.querySelectorAll('#wizMatteToolPills button').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-mtool') === tool);
      });
      if (tool === 'select') {
        showToast('🎯 Chế độ Chọn Người: Click chuột lên người để ghim giữ chủ thể (Shift+Click để loại trừ)');
      } else if (tool === 'brush_keep') {
        showToast('🖌️ Cọ Khôi Phục: Quét chuột lên vùng tóc hoặc áo bị cắt lẹm để lấy lại');
      } else if (tool === 'brush_remove') {
        showToast('🧹 Cọ Tô Xóa: Quét chuột lên vùng tường thừa hoặc viền lem để xóa sạch');
      } else {
        showToast('🤖 Chế độ Di Chuyển: Kéo thả và phóng to/thu nhỏ khung nhân vật bình thường');
      }
      try { render(previewCurrentSec); } catch(err) {}
    }

    // Pro Mode brush buttons
    document.getElementById('btnMatteToolAuto')?.addEventListener('click', () => setMatteTool('auto'));
    document.getElementById('btnMatteToolSelect')?.addEventListener('click', () => setMatteTool('select'));
    document.getElementById('btnMatteToolBrushKeep')?.addEventListener('click', () => setMatteTool('brush_keep'));
    document.getElementById('btnMatteToolBrushRemove')?.addEventListener('click', () => setMatteTool('brush_remove'));

    // Wizard Mode brush buttons
    document.getElementById('btnWizBrushAuto')?.addEventListener('click', () => setMatteTool('auto'));
    document.getElementById('btnWizBrushRemove')?.addEventListener('click', () => setMatteTool('brush_remove'));
    document.getElementById('btnWizBrushKeep')?.addEventListener('click', () => setMatteTool('brush_keep'));

    // Sync Brush Size Sliders
    function syncBrushSize(sz) {
      aiMattingBrushSize = parseInt(sz) || 24;
      const sPro = document.getElementById('sliderMatteBrushSize');
      const lPro = document.getElementById('valMatteBrushSize');
      const sWiz = document.getElementById('sliderWizBrushSize');
      const lWiz = document.getElementById('valWizBrushSize');
      if (sPro && parseInt(sPro.value) !== aiMattingBrushSize) sPro.value = aiMattingBrushSize;
      if (lPro) lPro.textContent = `${aiMattingBrushSize}px`;
      if (sWiz && parseInt(sWiz.value) !== aiMattingBrushSize) sWiz.value = aiMattingBrushSize;
      if (lWiz) lWiz.textContent = `${aiMattingBrushSize}px`;
      try { render(previewCurrentSec); } catch(err) {}
    }

    document.getElementById('sliderMatteBrushSize')?.addEventListener('input', (e) => syncBrushSize(e.target.value));
    document.getElementById('sliderWizBrushSize')?.addEventListener('input', (e) => syncBrushSize(e.target.value));

    // Clear User Matte Strokes
    function clearUserMatteStrokes() {
      aiMattingPromptPoints = [];
      hasUserMatteCorrections = false;
      if (userMatteCorrectionCanvas.width > 0 && userMatteCorrectionCanvas.height > 0) {
        userMatteCorrectionCtx.clearRect(0, 0, userMatteCorrectionCanvas.width, userMatteCorrectionCanvas.height);
      }
      forceChromaReprocess = true;
      pushUndoState('Đặt lại cọ vẽ thủ công');
      showToast('↺ Đã đặt lại toàn bộ nét cọ và điểm chọn thủ công');
      try { render(previewCurrentSec); } catch(err) {}
    }

    document.getElementById('btnClearMatteStrokes')?.addEventListener('click', clearUserMatteStrokes);
    document.getElementById('btnWizClearBrush')?.addEventListener('click', clearUserMatteStrokes);

    // Preview Mode Pills (Studio / Checkerboard / Alpha Matte / Green Screen)
    const prevModeBtns = [
      { id: 'btnPrevModeStudio', mode: 'studio' },
      { id: 'btnPrevModeCheckerboard', mode: 'checkerboard' },
      { id: 'btnPrevModeAlpha', mode: 'alpha_matte' },
      { id: 'btnPrevModeGreen', mode: 'greenscreen' }
    ];

    prevModeBtns.forEach(({ id, mode }) => {
      const btn = document.getElementById(id);
      if (btn) {
        btn.addEventListener('click', () => {
          aiMattingPreviewMode = mode;
          window.aiMattingPreviewMode = mode;
          document.querySelectorAll('#aiMattingPreviewPills button').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          try { render(previewCurrentSec); } catch(err) {}
        });
      }
    });

    const btnQualityFast = document.getElementById('btnQualityFast');
    if (btnQualityFast) {
      btnQualityFast.addEventListener('click', () => {
        studentChromaMode = 'ai_auto';
        showToast('⚡ Đã chuyển sang chế độ Tách Nền Realtime 60FPS (Client AI)');
        try { render(previewCurrentSec); } catch(err) {}
      });
    }

    function syncCutoutTolerance(val) {
      studentChromaTolerance = val / 100;
      const sPro = document.getElementById('sliderChromaTolerance');
      const lPro = document.getElementById('valChromaTolerance');
      const sWiz = document.getElementById('sliderWizCutoutTightness');
      const lWiz = document.getElementById('valWizCutoutTightness');
      if (sPro && parseInt(sPro.value) !== val) sPro.value = val;
      if (lPro) lPro.textContent = `${val}%`;
      if (sWiz && parseInt(sWiz.value) !== val) sWiz.value = val;
      if (lWiz) lWiz.textContent = `${val}%`;
      const sCustom = document.getElementById('sliderWizCustomTol');
      const lCustom = document.getElementById('valWizCustomTol');
      if (sCustom && parseInt(sCustom.value) !== val) sCustom.value = val;
      if (lCustom) lCustom.textContent = `${val}%`;
      forceChromaReprocess = true;
      try { render(previewCurrentSec); } catch(err) {}
    }

    function syncCutoutAiErode(val) {
      studentAiErodeRadius = parseInt(val) || 0;
      const sPro = document.getElementById('sliderAiErode');
      const lPro = document.getElementById('valAiErode');
      const sWiz = document.getElementById('sliderWizAiErode');
      const lWiz = document.getElementById('valWizAiErode');
      if (sPro && parseInt(sPro.value) !== studentAiErodeRadius) sPro.value = studentAiErodeRadius;
      if (lPro) lPro.textContent = `${studentAiErodeRadius}px`;
      if (sWiz && parseInt(sWiz.value) !== studentAiErodeRadius) sWiz.value = studentAiErodeRadius;
      if (lWiz) lWiz.textContent = `${studentAiErodeRadius}px`;
      forceChromaReprocess = true;
      try { render(previewCurrentSec); } catch(err) {}
    }

    function syncCoreProtect(val) {
      studentMatteCoreProtect = parseInt(val) || 95;
      window.studentMatteCoreProtect = studentMatteCoreProtect;
      const sPro = document.getElementById('sliderMatteCoreProtect');
      const lPro = document.getElementById('valMatteCoreProtect');
      const sWiz = document.getElementById('sliderWizCoreProtect');
      const lWiz = document.getElementById('valWizCoreProtect');
      if (sPro && parseInt(sPro.value) !== studentMatteCoreProtect) sPro.value = studentMatteCoreProtect;
      if (lPro) lPro.textContent = `${studentMatteCoreProtect}%`;
      if (sWiz && parseInt(sWiz.value) !== studentMatteCoreProtect) sWiz.value = studentMatteCoreProtect;
      if (lWiz) lWiz.textContent = `${studentMatteCoreProtect}%`;
      forceChromaReprocess = true;
      try { render(previewCurrentSec); } catch(err) {}
    }

    function syncHairDetail(val) {
      studentMatteHairDetail = parseInt(val) || 85;
      window.studentMatteHairDetail = studentMatteHairDetail;
      const sPro = document.getElementById('sliderMatteHairDetail');
      const lPro = document.getElementById('valMatteHairDetail');
      const sWiz = document.getElementById('sliderWizHairDetail');
      const lWiz = document.getElementById('valWizHairDetail');
      if (sPro && parseInt(sPro.value) !== studentMatteHairDetail) sPro.value = studentMatteHairDetail;
      if (lPro) lPro.textContent = `${studentMatteHairDetail}%`;
      if (sWiz && parseInt(sWiz.value) !== studentMatteHairDetail) sWiz.value = studentMatteHairDetail;
      if (lWiz) lWiz.textContent = `${studentMatteHairDetail}%`;
      forceChromaReprocess = true;
      try { render(previewCurrentSec); } catch(err) {}
    }

    function syncPlantRemoval(checked) {
      enablePlantRemoval = !!checked;
      const chkPro = document.getElementById('chkStripPlants');
      const chkWiz = document.getElementById('chkWizStripPlants');
      if (chkPro && chkPro.checked !== enablePlantRemoval) chkPro.checked = enablePlantRemoval;
      if (chkWiz && chkWiz.checked !== enablePlantRemoval) chkWiz.checked = enablePlantRemoval;
      forceChromaReprocess = true;
      try { render(previewCurrentSec); } catch(err) {}
    }

    document.getElementById('sliderChromaTolerance')?.addEventListener('input', (e) => {
      syncCutoutTolerance(parseInt(e.target.value) || 92);
    });
    document.getElementById('sliderWizCutoutTightness')?.addEventListener('input', (e) => {
      syncCutoutTolerance(parseInt(e.target.value) || 92);
    });
    document.getElementById('sliderWizCustomTol')?.addEventListener('input', (e) => {
      syncCutoutTolerance(parseInt(e.target.value) || 45);
    });

    document.getElementById('sliderAiErode')?.addEventListener('input', (e) => {
      syncCutoutAiErode(parseInt(e.target.value) || 0);
    });
    document.getElementById('sliderWizAiErode')?.addEventListener('input', (e) => {
      syncCutoutAiErode(parseInt(e.target.value) || 0);
    });

    document.getElementById('sliderMatteCoreProtect')?.addEventListener('input', (e) => {
      syncCoreProtect(parseInt(e.target.value) || 95);
    });
    document.getElementById('sliderWizCoreProtect')?.addEventListener('input', (e) => {
      syncCoreProtect(parseInt(e.target.value) || 95);
    });

    document.getElementById('sliderMatteHairDetail')?.addEventListener('input', (e) => {
      syncHairDetail(parseInt(e.target.value) || 85);
    });
    document.getElementById('sliderWizHairDetail')?.addEventListener('input', (e) => {
      syncHairDetail(parseInt(e.target.value) || 85);
    });

    document.getElementById('chkStripPlants')?.addEventListener('change', (e) => {
      syncPlantRemoval(e.target.checked);
    });
    document.getElementById('chkWizStripPlants')?.addEventListener('change', (e) => {
      syncPlantRemoval(e.target.checked);
    });

    // 1-Click Pro Matting Presets (Backed by unified engine)
    function applyMattePreset(presetName) {
      studentMattePreset = presetName;
      window.studentMattePreset = presetName;
      const pBtns = {
        ultra: document.getElementById('btnPresetMatteUltra'),
        davinci: document.getElementById('btnPresetMatteDaVinci'),
        photoshop: document.getElementById('btnPresetMattePhotoshop'),
        capcut: document.getElementById('btnPresetMatteCapCut')
      };
      const wizPBtns = {
        ultra: document.getElementById('btnWizPresetUltra'),
        davinci: document.getElementById('btnWizPresetDaVinci'),
        photoshop: document.getElementById('btnWizPresetPhotoshop')
      };
      Object.values(pBtns).forEach(b => b?.classList.remove('active'));
      Object.values(wizPBtns).forEach(b => b?.classList.remove('active'));
      if (pBtns[presetName]) pBtns[presetName].classList.add('active');
      if (wizPBtns[presetName]) wizPBtns[presetName].classList.add('active');

      if (presetName === 'ultra') {
        syncHairDetail(85);
        syncCoreProtect(95);
        syncCutoutAiErode(2);
        syncCutoutTolerance(92);
        studentChromaFeather = 2;
        syncPlantRemoval(true);
        const sFeather = document.getElementById('sliderChromaFeather');
        if (sFeather) sFeather.value = 2;
        const lFeather = document.getElementById('valChromaFeather');
        if (lFeather) lFeather.textContent = '2px';
        showToast('🔥 Đã kích hoạt Tách Cực Mạnh: Bám sát viền da & tóc, quét sạch toàn bộ nền phòng!');
      } else if (presetName === 'davinci') {
        syncHairDetail(95);
        syncCoreProtect(85);
        syncCutoutAiErode(1);
        syncCutoutTolerance(80);
        studentChromaFeather = 3;
        const sFeather = document.getElementById('sliderChromaFeather');
        if (sFeather) sFeather.value = 3;
        const lFeather = document.getElementById('valChromaFeather');
        if (lFeather) lFeather.textContent = '3px';
        showToast('👑 Đã kích hoạt Preset DaVinci Magic Hair: Tối ưu chi tiết tóc tơ tột đỉnh!');
      } else if (presetName === 'photoshop') {
        syncCoreProtect(100);
        syncHairDetail(70);
        syncCutoutAiErode(2);
        syncCutoutTolerance(86);
        studentChromaFeather = 2;
        const sFeather = document.getElementById('sliderChromaFeather');
        if (sFeather) sFeather.value = 2;
        const lFeather = document.getElementById('valChromaFeather');
        if (lFeather) lFeather.textContent = '2px';
        showToast('🛡️ Đã kích hoạt Preset Photoshop Core Shield: Khóa 100% áo trắng đồng phục học sinh!');
      } else if (presetName === 'capcut') {
        syncCoreProtect(80);
        syncHairDetail(60);
        syncCutoutAiErode(2);
        syncCutoutTolerance(82);
        studentChromaFeather = 2;
        const sFeather = document.getElementById('sliderChromaFeather');
        if (sFeather) sFeather.value = 2;
        const lFeather = document.getElementById('valChromaFeather');
        if (lFeather) lFeather.textContent = '2px';
        showToast('⚡ Đã kích hoạt Preset CapCut Pro Fast Clean: Gọt mép 2px, siêu mượt 120FPS!');
      }

      try { render(previewCurrentSec); } catch(err) {}
    }

    document.getElementById('btnPresetMatteUltra')?.addEventListener('click', () => applyMattePreset('ultra'));
    document.getElementById('btnPresetMatteDaVinci')?.addEventListener('click', () => applyMattePreset('davinci'));
    document.getElementById('btnPresetMattePhotoshop')?.addEventListener('click', () => applyMattePreset('photoshop'));
    document.getElementById('btnPresetMatteCapCut')?.addEventListener('click', () => applyMattePreset('capcut'));

    document.getElementById('btnWizPresetUltra')?.addEventListener('click', () => applyMattePreset('ultra'));
    document.getElementById('btnWizPresetDaVinci')?.addEventListener('click', () => applyMattePreset('davinci'));
    document.getElementById('btnWizPresetPhotoshop')?.addEventListener('click', () => applyMattePreset('photoshop'));

    // ⚡ 1-Click Auto-Calibrate AI Matting Engine
    function autoCalibrateMattingParameters() {
      if (!studentVideoElem || studentVideoElem.readyState < 2) {
        showToast('⚠️ Vui lòng nạp hoặc chọn video học viên trước khi tự cân chỉnh AI!');
        return;
      }
      try {
        const calCanvas = document.createElement('canvas');
        calCanvas.width = 160;
        calCanvas.height = 90;
        const calCtx = calCanvas.getContext('2d');
        calCtx.drawImage(studentVideoElem, 0, 0, 160, 90);
        const img = calCtx.getImageData(0, 0, 160, 90);
        const d = img.data;

        // Sample background corners (top-left & top-right)
        let bgR = 0, bgG = 0, bgB = 0, bgCount = 0;
        for (let y = 0; y < 15; y++) {
          for (let x = 0; x < 25; x++) {
            const idx = (y * 160 + x) * 4;
            bgR += d[idx]; bgG += d[idx + 1]; bgB += d[idx + 2]; bgCount++;
          }
          for (let x = 135; x < 160; x++) {
            const idx = (y * 160 + x) * 4;
            bgR += d[idx]; bgG += d[idx + 1]; bgB += d[idx + 2]; bgCount++;
          }
        }
        const avgBgR = bgCount > 0 ? bgR / bgCount : 220;
        const avgBgG = bgCount > 0 ? bgG / bgCount : 220;
        const avgBgB = bgCount > 0 ? bgB / bgCount : 220;
        const bgLuma = 0.299 * avgBgR + 0.587 * avgBgG + 0.114 * avgBgB;
        const isGreenScreen = (avgBgG > avgBgR + 20 && avgBgG > avgBgB + 20);

        if (isGreenScreen) {
          applyMattePreset('ultra');
          syncCutoutTolerance(86);
          syncCutoutAiErode(1);
          syncPlantRemoval(true);
          showToast('⚡ Cân chỉnh AI: Phát hiện phông xanh, đã kích hoạt bộ lọc Green Screen tối ưu!');
        } else if (bgLuma > 185) {
          // Bright/White Room Wall: Need tight tolerance & 2px inward choke to eliminate white wall halo, while core protect=95 protects shirts
          applyMattePreset('ultra');
          syncCutoutTolerance(92);
          syncCutoutAiErode(2);
          syncCoreProtect(95);
          syncHairDetail(85);
          syncPlantRemoval(true);
          showToast('⚡ Cân chỉnh AI: Phòng tường sáng, đã bật gọt viền triệt tiêu quầng lem & bảo vệ bàn tay!');
        } else if (bgLuma < 80) {
          // Dark room / low contrast
          applyMattePreset('davinci');
          syncCutoutTolerance(78);
          syncCutoutAiErode(1);
          syncCoreProtect(90);
          syncHairDetail(90);
          showToast('⚡ Cân chỉnh AI: Phòng tối, đã nâng độ nhạy viền và khóa tóc tơ!');
        } else {
          // Normal room
          applyMattePreset('ultra');
          syncCutoutTolerance(90);
          syncCutoutAiErode(2);
          syncCoreProtect(95);
          syncHairDetail(85);
          showToast('⚡ Cân chỉnh AI: Đã phân tích phòng và thiết lập thông số tách người tối ưu!');
        }
        forceChromaReprocess = true;
        try { render(previewCurrentSec); } catch(e) {}
      } catch (err) {
        console.warn('Auto-calibrate error:', err);
        applyMattePreset('ultra');
        showToast('⚡ Đã kích hoạt chế độ Tách Nền Cực Mạnh tối ưu!');
      }
    }

    document.getElementById('btnWizAutoCalibrate')?.addEventListener('click', autoCalibrateMattingParameters);
    document.getElementById('btnProAutoCalibrate')?.addEventListener('click', autoCalibrateMattingParameters);

    document.getElementById('chkAiAntiFlicker')?.addEventListener('change', (e) => {
      enableAiAntiFlicker = e.target.checked;
      try { render(previewCurrentSec); } catch(err) {}
    });

    document.getElementById('chkEnableDeskOverlay')?.addEventListener('change', (e) => {
      enableDeskForegroundOverlay = e.target.checked;
      try { render(previewCurrentSec); } catch(err) {}
    });

    document.getElementById('sliderChromaFeather')?.addEventListener('input', (e) => {
      studentChromaFeather = parseInt(e.target.value) || 3;
      const lbl = document.getElementById('valChromaFeather');
      if (lbl) lbl.textContent = `${studentChromaFeather}px`;
      try { render(previewCurrentSec); } catch(err) {}
    });

    document.getElementById('sliderChromaDespill')?.addEventListener('input', (e) => {
      const val = parseInt(e.target.value) || 50;
      studentChromaDespill = val / 100;
      const lbl = document.getElementById('valChromaDespill');
      if (lbl) lbl.textContent = `${val}%`;
      try { render(previewCurrentSec); } catch(err) {}
    });

    document.getElementById('inputCropLeft')?.addEventListener('input', (e) => {
      studentCropLeft = Math.max(0, Math.min(40, parseInt(e.target.value) || 0));
      try { render(previewCurrentSec); } catch(err) {}
    });
    document.getElementById('inputCropRight')?.addEventListener('input', (e) => {
      studentCropRight = Math.max(0, Math.min(40, parseInt(e.target.value) || 0));
      try { render(previewCurrentSec); } catch(err) {}
    });
    document.getElementById('inputCropBottom')?.addEventListener('input', (e) => {
      studentCropBottom = Math.max(0, Math.min(40, parseInt(e.target.value) || 0));
      try { render(previewCurrentSec); } catch(err) {}
    });

    // Beauty adjustments controls (Xingtu, Wink, Hypic, Epic)
    document.getElementById('chkBeautyEnable')?.addEventListener('change', (e) => {
      enableBeauty = e.target.checked;
      try { render(previewCurrentSec); } catch(err) {}
    });

    document.getElementById('btnAutoBeautyEnhance')?.addEventListener('click', () => {
      enableBeauty = true;
      const chk = document.getElementById('chkBeautyEnable');
      if (chk) chk.checked = true;
      beautySmoothness = 0.35;
      beautyWhitening = 0.45;
      beautyFaceBrighten = 0.25;
      beautyBrightness = 1.05;
      beautyWarmth = -1;
      beautyContrast = 1.04;
      beautySaturation = 1.03;
      beautySharpness = 30;

      // Sync all slider UI
      const sWhite = document.getElementById('sliderBeautyWhitening'); if (sWhite) sWhite.value = 45;
      const lWhite = document.getElementById('valBeautyWhitening'); if (lWhite) lWhite.textContent = '45%';
      const sFace = document.getElementById('sliderBeautyFaceBrighten'); if (sFace) sFace.value = 25;
      const lFace = document.getElementById('valBeautyFaceBrighten'); if (lFace) lFace.textContent = '25%';
      const sSmooth = document.getElementById('sliderBeautySmooth'); if (sSmooth) sSmooth.value = 35;
      const lSmooth = document.getElementById('valBeautySmooth'); if (lSmooth) lSmooth.textContent = '35%';
      const sBright = document.getElementById('sliderBeautyBright'); if (sBright) sBright.value = 105;
      const lBright = document.getElementById('valBeautyBright'); if (lBright) lBright.textContent = '105%';
      const sWarmth = document.getElementById('sliderBeautyWarmth'); if (sWarmth) sWarmth.value = -1;
      const lWarmth = document.getElementById('valBeautyWarmth'); if (lWarmth) lWarmth.textContent = '-1° (Trắng Sáng)';
      const sCont = document.getElementById('sliderBeautyContrast'); if (sCont) sCont.value = 104;
      const lCont = document.getElementById('valBeautyContrast'); if (lCont) lCont.textContent = '104%';
      const sSat = document.getElementById('sliderBeautySat'); if (sSat) sSat.value = 103;
      const lSat = document.getElementById('valBeautySat'); if (lSat) lSat.textContent = '103%';
      const sSharp = document.getElementById('sliderBeautySharpness'); if (sSharp) sSharp.value = 30;
      const lSharp = document.getElementById('valBeautySharpness'); if (lSharp) lSharp.textContent = '30%';

      try { render(previewCurrentSec); } catch(err) {}
      showToast('⚡ Đã tự động tối ưu làm đẹp: Trắng da hồng hào & Tăng sáng chuẩn Xingtu/Wink!');
    });

    document.querySelectorAll('#beautyPresetPills .btn-tint-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#beautyPresetPills .btn-tint-pill').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const p = btn.getAttribute('data-beauty');
        beautyPreset = p;

        if (p === 'warm') {
          // Tự Nhiên CapCut: Màu da mộc chuẩn, hồng hào, sắc nét tự nhiên
          beautySmoothness = 0.25; beautyBrightness = 1.02; beautyWarmth = 0; beautyContrast = 1.04; beautySaturation = 1.03; beautySharpness = 30;
          beautyWhitening = 0.25; beautyFaceBrighten = 0.15;
        } else if (p === 'rosy') {
          // Trắng Sáng BTV: Da sáng mịn trong trẻo, không cháy sáng da & áo
          beautySmoothness = 0.35; beautyBrightness = 1.04; beautyWarmth = -1; beautyContrast = 1.02; beautySaturation = 1.02; beautySharpness = 30;
          beautyWhitening = 0.50; beautyFaceBrighten = 0.25;
        } else if (p === 'smooth') {
          // Trắng Mịn Hàn Quốc: Da sứ mịn màng
          beautySmoothness = 0.45; beautyBrightness = 1.04; beautyWarmth = -1.5; beautyContrast = 1.00; beautySaturation = 1.00; beautySharpness = 25;
          beautyWhitening = 0.60; beautyFaceBrighten = 0.30;
        } else if (p === 'bright') {
          // Studio Sáng: Rực rỡ nhưng giữ trọn chi tiết vải
          beautySmoothness = 0.25; beautyBrightness = 1.08; beautyWarmth = 0; beautyContrast = 1.04; beautySaturation = 1.04; beautySharpness = 35;
          beautyWhitening = 0.40; beautyFaceBrighten = 0.35;
        } else if (p === 'none') {
          beautySmoothness = 0.0; beautyBrightness = 1.0; beautyWarmth = 0; beautyContrast = 1.0; beautySaturation = 1.0; beautySharpness = 0;
          beautyWhitening = 0.0; beautyFaceBrighten = 0.0;
        }

        // Sync slider UI
        const sWhite = document.getElementById('sliderBeautyWhitening'); if (sWhite) sWhite.value = Math.round(beautyWhitening * 100);
        const lWhite = document.getElementById('valBeautyWhitening'); if (lWhite) lWhite.textContent = `${Math.round(beautyWhitening * 100)}%`;
        const sFace = document.getElementById('sliderBeautyFaceBrighten'); if (sFace) sFace.value = Math.round(beautyFaceBrighten * 100);
        const lFace = document.getElementById('valBeautyFaceBrighten'); if (lFace) lFace.textContent = `${Math.round(beautyFaceBrighten * 100)}%`;
        const sSmooth = document.getElementById('sliderBeautySmooth'); if (sSmooth) sSmooth.value = Math.round(beautySmoothness * 100);
        const lSmooth = document.getElementById('valBeautySmooth'); if (lSmooth) lSmooth.textContent = `${Math.round(beautySmoothness * 100)}%`;
        const sBright = document.getElementById('sliderBeautyBright'); if (sBright) sBright.value = Math.round(beautyBrightness * 100);
        const lBright = document.getElementById('valBeautyBright'); if (lBright) lBright.textContent = `${Math.round(beautyBrightness * 100)}%`;
        const sWarmth = document.getElementById('sliderBeautyWarmth'); if (sWarmth) sWarmth.value = beautyWarmth;
        const lWarmth = document.getElementById('valBeautyWarmth'); if (lWarmth) {
          if (beautyWarmth < 0) lWarmth.textContent = `${beautyWarmth}° (Trắng Sáng)`;
          else if (beautyWarmth === 0) lWarmth.textContent = `0° (Chuẩn)`;
          else lWarmth.textContent = `+${beautyWarmth}° (Ấm)`;
        }
        const sCont = document.getElementById('sliderBeautyContrast'); if (sCont) sCont.value = Math.round(beautyContrast * 100);
        const lCont = document.getElementById('valBeautyContrast'); if (lCont) lCont.textContent = `${Math.round(beautyContrast * 100)}%`;
        const sSat = document.getElementById('sliderBeautySat'); if (sSat) sSat.value = Math.round(beautySaturation * 100);
        const lSat = document.getElementById('valBeautySat'); if (lSat) lSat.textContent = `${Math.round(beautySaturation * 100)}%`;

        try { render(previewCurrentSec); } catch(err) {}
        showToast(`✨ Đã áp dụng preset làm đẹp: ${btn.textContent}`);
      });
    });

    document.getElementById('sliderBeautyWhitening')?.addEventListener('input', (e) => {
      const val = parseInt(e.target.value) || 0;
      beautyWhitening = val / 100;
      const lbl = document.getElementById('valBeautyWhitening');
      if (lbl) lbl.textContent = `${val}%`;
      try { render(previewCurrentSec); } catch(err) {}
    });

    document.getElementById('sliderBeautyFaceBrighten')?.addEventListener('input', (e) => {
      const val = parseInt(e.target.value) || 0;
      beautyFaceBrighten = val / 100;
      const lbl = document.getElementById('valBeautyFaceBrighten');
      if (lbl) lbl.textContent = `${val}%`;
      try { render(previewCurrentSec); } catch(err) {}
    });

    document.getElementById('sliderBeautySmooth')?.addEventListener('input', (e) => {
      const val = parseInt(e.target.value) || 0;
      beautySmoothness = val / 100;
      const lbl = document.getElementById('valBeautySmooth');
      if (lbl) lbl.textContent = `${val}%`;
      try { render(previewCurrentSec); } catch(err) {}
    });

    document.getElementById('sliderBeautyBright')?.addEventListener('input', (e) => {
      const val = parseInt(e.target.value) || 100;
      beautyBrightness = val / 100;
      const lbl = document.getElementById('valBeautyBright');
      if (lbl) lbl.textContent = `${val}%`;
      try { render(previewCurrentSec); } catch(err) {}
    });

    document.getElementById('sliderBeautyWarmth')?.addEventListener('input', (e) => {
      beautyWarmth = parseInt(e.target.value) || 0;
      const lbl = document.getElementById('valBeautyWarmth');
      if (lbl) {
        if (beautyWarmth < 0) {
          lbl.textContent = `${beautyWarmth}° (Trắng Sáng)`;
        } else if (beautyWarmth === 0) {
          lbl.textContent = `0° (Chuẩn)`;
        } else {
          lbl.textContent = `+${beautyWarmth}° (Ấm)`;
        }
      }
      try { render(previewCurrentSec); } catch(err) {}
    });

    document.getElementById('sliderBeautyContrast')?.addEventListener('input', (e) => {
      const val = parseInt(e.target.value) || 100;
      beautyContrast = val / 100;
      const lbl = document.getElementById('valBeautyContrast');
      if (lbl) lbl.textContent = `${val}%`;
      try { render(previewCurrentSec); } catch(err) {}
    });

    document.getElementById('sliderBeautySat')?.addEventListener('input', (e) => {
      const val = parseInt(e.target.value) || 100;
      beautySaturation = val / 100;
      const lbl = document.getElementById('valBeautySat');
      if (lbl) lbl.textContent = `${val}%`;
      try { render(previewCurrentSec); } catch(err) {}
    });

    // ----------------------------------------------------
    // LAYER SANDWICH: BÀN TIỀN CẢNH (DESK FOREGROUND OVERLAY)
    // ----------------------------------------------------
    document.getElementById('chkEnableDeskOverlay')?.addEventListener('change', (e) => {
      enableDeskForegroundOverlay = e.target.checked;
      try { render(previewCurrentSec); } catch(err) {}
      showToast(enableDeskForegroundOverlay ? '🎙️ Đã bật Bàn Tiền Cảnh (Layer Sandwich 3D)' : '🎙️ Đã tắt Bàn Tiền Cảnh');
    });

    document.getElementById('sliderDeskOffsetY')?.addEventListener('input', (e) => {
      deskOffsetY = parseInt(e.target.value) || 0;
      const lbl = document.getElementById('valDeskOffsetY');
      if (lbl) lbl.textContent = `${deskOffsetY > 0 ? '+' : ''}${deskOffsetY}px`;
      try { render(previewCurrentSec); } catch(err) {}
    });

    document.getElementById('btnResetDeskOverlay')?.addEventListener('click', () => {
      deskOffsetY = 0;
      customDeskOverlayImg = null;
      const sY = document.getElementById('sliderDeskOffsetY'); if (sY) sY.value = 0;
      const lY = document.getElementById('valDeskOffsetY'); if (lY) lY.textContent = '0px';
      try { render(previewCurrentSec); } catch(err) {}
      showToast('🔄 Đã đặt lại độ cao bàn tiền cảnh về chuẩn!');
    });

    document.getElementById('inputCustomDeskOverlay')?.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          img._loaded = true;
          customDeskOverlayImg = img;
          enableDeskForegroundOverlay = true;
          const chk = document.getElementById('chkEnableDeskOverlay');
          if (chk) chk.checked = true;
          try { render(previewCurrentSec); } catch(err) {}
          showToast('✓ Đã tải ảnh bàn tiền cảnh riêng thành công!');
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });

    // ----------------------------------------------------
    // CANVA / CAPCUT MAGIC TRANSFORM: RESET VỊ TRÍ TV & GOOGLE MEET
    // ----------------------------------------------------
    document.getElementById('btnResetTvPosition')?.addEventListener('click', () => {
      tvCustomOffsetX = 0;
      tvCustomOffsetY = 0;
      tvCustomScale = 1.0;
      selectedTvScale = 1.0;
      const sScale = document.getElementById('inputTvScale'); if (sScale) sScale.value = 100;
      const lScale = document.getElementById('labelTvScaleVal'); if (lScale) lScale.textContent = '100%';
      try { render(previewCurrentSec); } catch(err) {}
      showToast('🔄 Đã đặt lại vị trí & kích thước màn hình TV / Google Meet về mặc định!');
    });

    // Placement & Sizing controls
    document.getElementById('chkStudentFlipH')?.addEventListener('change', (e) => {
      studentFlipH = e.target.checked;
      try { render(previewCurrentSec); } catch(err) {}
    });

    document.getElementById('sliderStudentPosX')?.addEventListener('input', (e) => {
      studentPosX = parseInt(e.target.value) || 960;
      const lbl = document.getElementById('valStudentPosX');
      if (lbl) lbl.textContent = `${studentPosX}px`;
      try { render(previewCurrentSec); } catch(err) {}
    });

    document.getElementById('sliderStudentPosY')?.addEventListener('input', (e) => {
      studentPosY = parseInt(e.target.value) || 640;
      const lbl = document.getElementById('valStudentPosY');
      if (lbl) lbl.textContent = `${studentPosY}px`;
      try { render(previewCurrentSec); } catch(err) {}
    });

    document.getElementById('sliderStudentScale')?.addEventListener('input', (e) => {
      const val = parseInt(e.target.value) || 100;
      studentScale = val / 100;
      const lbl = document.getElementById('valStudentScale');
      if (lbl) lbl.textContent = `${val}%`;
      try { render(previewCurrentSec); } catch(err) {}
    });

    document.getElementById('btnResetStudentPos')?.addEventListener('click', () => {
      studentPosX = 960;
      studentPosY = 640;
      studentScale = 1.0;
      studentFlipH = false;
      const sX = document.getElementById('sliderStudentPosX'); if (sX) sX.value = 960;
      const lX = document.getElementById('valStudentPosX'); if (lX) lX.textContent = '960px';
      const sY = document.getElementById('sliderStudentPosY'); if (sY) sY.value = 640;
      const lY = document.getElementById('valStudentPosY'); if (lY) lY.textContent = '640px';
      const sS = document.getElementById('sliderStudentScale'); if (sS) sS.value = 100;
      const lS = document.getElementById('valStudentScale'); if (lS) lS.textContent = '100%';
      const fH = document.getElementById('chkStudentFlipH'); if (fH) fH.checked = false;
      try { render(previewCurrentSec); } catch(err) {}
      showToast('🔄 Đã đặt lại vị trí nhân vật BTV nhí về chuẩn!');
    });

    // Volume Controls (2-Way Sync between Quick Wizard & Studio Pro)
    document.getElementById('sliderStudentVolume')?.addEventListener('input', (e) => {
      setStudentVolume(parseInt(e.target.value) || 100);
    });

    document.getElementById('sliderWizStudentVolume')?.addEventListener('input', (e) => {
      setStudentVolume(parseInt(e.target.value) || 100);
    });

    // Volume Quick Presets
    document.querySelectorAll('.btn-vol-preset').forEach(btn => {
      btn.addEventListener('click', () => {
        const v = parseInt(btn.getAttribute('data-vol')) || 0;
        setStudentVolume(v);
        showToast(`🔊 Đã chỉnh âm lượng video: ${v}%`);
      });
    });

    // Quick Wizard Mute Toggle
    document.getElementById('btnWizMuteToggle')?.addEventListener('click', () => {
      if (studentMicVolume > 0) {
        setStudentVolume(0);
        showToast('🔇 Đã tắt tiếng video');
      } else {
        setStudentVolume(100);
        showToast('🔊 Đã bật âm lượng video: 100%');
      }
    });

    // Vocal Filter & Noise Reduction Presets
    document.querySelectorAll('#vocalFilterPills .btn-tint-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        applyVocalFilterMode(btn.getAttribute('data-vocal'));
        showToast(`🎙️ Chế độ lọc giọng: ${btn.textContent.trim()}`);
      });
    });

    document.getElementById('selectWizVocalClean')?.addEventListener('change', (e) => {
      applyVocalFilterMode(e.target.value);
      showToast('🎙️ Đã cập nhật chế độ khử ồn & tách lời!');
    });

    // Silence Cut Toggles (2-Way Sync)
    function syncSilenceCutToggle(enabled) {
      isSilenceCutEnabled = enabled;
      const c1 = document.getElementById('chkSilenceCutEnable');
      const c2 = document.getElementById('chkWizSilenceCut');
      if (c1 && c1.checked !== isSilenceCutEnabled) c1.checked = isSilenceCutEnabled;
      if (c2 && c2.checked !== isSilenceCutEnabled) c2.checked = isSilenceCutEnabled;
      if (typeof applyRippleStitchSilences === 'function') {
        applyRippleStitchSilences(isSilenceCutEnabled ? studentSilenceSegments : []);
      }
      try { render(previewCurrentSec); } catch(e) {}
      showToast(isSilenceCutEnabled ? '✂️ Đã BẬT tự động cắt và dồn nối khít không để hở!' : '⏸️ Đã TẮT cắt khoảng lặng (giữ nguyên độ dài gốc)');
    }

    document.getElementById('chkSilenceCutEnable')?.addEventListener('change', (e) => {
      syncSilenceCutToggle(e.target.checked);
    });

    document.getElementById('chkWizSilenceCut')?.addEventListener('change', (e) => {
      syncSilenceCutToggle(e.target.checked);
    });

    document.getElementById('selectSilenceSensitivity')?.addEventListener('change', (e) => {
      silenceSensitivity = e.target.value;
      if (currentStudentVideoBlob) {
        detectStudentVideoSilence(currentStudentVideoBlob);
      }
    });

    document.getElementById('btnRescanSilence')?.addEventListener('click', () => {
      if (currentStudentVideoBlob) {
        detectStudentVideoSilence(currentStudentVideoBlob);
      } else {
        showToast('⚠️ Vui lòng nạp video học viên trước khi quét khoảng lặng!');
      }
    });

    // Placement quick presets
    document.getElementById('btnPosDeskCenter')?.addEventListener('click', () => {
      studentPosX = 960; studentPosY = 640; studentScale = 1.05; studentFlipH = false;
      syncStudentPositionSliders();
      try { render(previewCurrentSec); } catch(err) {}
      showToast('🎙️ Đã đặt nhân vật vào giữa bàn BTV trường quay!');
    });

    document.getElementById('btnPosTvSide')?.addEventListener('click', () => {
      studentPosX = 1450; studentPosY = 650; studentScale = 0.95; studentFlipH = false;
      syncStudentPositionSliders();
      try { render(previewCurrentSec); } catch(err) {}
      showToast('📺 Đã đặt nhân vật đứng cạnh màn hình TV!');
    });

    document.getElementById('btnPosPipMini')?.addEventListener('click', () => {
      studentPosX = 1620; studentPosY = 340; studentScale = 0.55; studentFlipH = false;
      syncStudentPositionSliders();
      try { render(previewCurrentSec); } catch(err) {}
      showToast('🌟 Đã đặt nhân vật vào góc nhỏ PIP!');
    });

    document.getElementById('btnPosReset')?.addEventListener('click', () => {
      studentPosX = 960; studentPosY = 640; studentScale = 1.0; studentFlipH = false;
      syncStudentPositionSliders();
      try { render(previewCurrentSec); } catch(err) {}
    });

    function syncStudentPositionSliders() {
      const sX = document.getElementById('sliderStudentPosX'); if (sX) sX.value = studentPosX;
      const lX = document.getElementById('valStudentPosX'); if (lX) lX.textContent = `${studentPosX}px`;
      const sY = document.getElementById('sliderStudentPosY'); if (sY) sY.value = studentPosY;
      const lY = document.getElementById('valStudentPosY'); if (lY) lY.textContent = `${studentPosY}px`;
      const sSc = document.getElementById('sliderStudentScale'); if (sSc) sSc.value = Math.round(studentScale * 100);
      const lSc = document.getElementById('valStudentScale'); if (lSc) lSc.textContent = `${Math.round(studentScale * 100)}%`;
      const chkF = document.getElementById('chkStudentFlipH'); if (chkF) chkF.checked = studentFlipH;
    }

    // Wizard Positioning Listeners
    document.getElementById('btnWizPosDesk')?.addEventListener('click', () => {
      studentPosX = 960; studentPosY = 640; studentScale = 1.05; studentFlipH = false;
      syncStudentPositionSliders();
      try { render(previewCurrentSec); } catch(err) {}
      showToast('🎙️ Đã đặt bé ngồi chuẩn giữa bàn BTV thời sự!');
    });
    document.getElementById('btnWizPosTv')?.addEventListener('click', () => {
      studentPosX = 1450; studentPosY = 650; studentScale = 0.95; studentFlipH = false;
      syncStudentPositionSliders();
      try { render(previewCurrentSec); } catch(err) {}
      showToast('📺 Đã đặt bé đứng cạnh màn hình TV!');
    });
    document.getElementById('btnWizPosReset')?.addEventListener('click', () => {
      studentPosX = 960; studentPosY = 640; studentScale = 1.0; studentFlipH = false;
      syncStudentPositionSliders();
      try { render(previewCurrentSec); } catch(err) {}
      showToast('🔄 Đã căn giữa nhân vật BTV!');
    });

    // Synchronize crop inputs between Wizard and Pro tabs
    function syncCropInputs(source, val) {
      val = Math.max(0, Math.min(40, parseInt(val) || 0));
      if (source === 'left') {
        studentCropLeft = val;
        const i1 = document.getElementById('inputCropLeft'); if (i1) i1.value = val;
        const i2 = document.getElementById('inputWizCropLeft'); if (i2) i2.value = val;
      } else if (source === 'right') {
        studentCropRight = val;
        const i1 = document.getElementById('inputCropRight'); if (i1) i1.value = val;
        const i2 = document.getElementById('inputWizCropRight'); if (i2) i2.value = val;
      } else if (source === 'bottom') {
        studentCropBottom = val;
        const i1 = document.getElementById('inputCropBottom'); if (i1) i1.value = val;
        const i2 = document.getElementById('inputWizCropBottom'); if (i2) i2.value = val;
      }
      try { render(previewCurrentSec); } catch(err) {}
    }
    document.getElementById('inputWizCropLeft')?.addEventListener('input', (e) => syncCropInputs('left', e.target.value));
    document.getElementById('inputWizCropRight')?.addEventListener('input', (e) => syncCropInputs('right', e.target.value));
    document.getElementById('inputWizCropBottom')?.addEventListener('input', (e) => syncCropInputs('bottom', e.target.value));
    document.getElementById('inputCropLeft')?.addEventListener('input', (e) => syncCropInputs('left', e.target.value));
    document.getElementById('inputCropRight')?.addEventListener('input', (e) => syncCropInputs('right', e.target.value));
    document.getElementById('inputCropBottom')?.addEventListener('input', (e) => syncCropInputs('bottom', e.target.value));

    // ========================================================
    // BỘ ĐIỀU HƯỚNG 3 BƯỚC CHO PHỤ HUYNH & BTV NHÍ (THAY THẾ CAPCUT)
    // ========================================================
    let lastExportedBlob = null;
    let lastExportedFileName = 'TALK11_BanTin.mp4';

    // 1. Tự động đồng bộ thời lượng video bài nói của bé vào trường quay & timeline
    function applyStudentVideoDuration(dur) {
      if (!dur || isNaN(dur) || dur < 3) return;
      dur = Math.max(5, Math.round(dur));
      rawStudentVideoDuration = dur;
      totalDurationSec = dur;

      if (isSilenceCutEnabled && studentSilenceSegments && studentSilenceSegments.length > 0) {
        applyRippleStitchSilences(studentSilenceSegments);
        return;
      }

      const durBadge = document.getElementById('wizVideoDurationBadge');
      if (durBadge) {
        durBadge.textContent = `⏱️ ${dur}s • Khớp tự động`;
        durBadge.style.color = '#34D399';
      }

      // Tự động phân bổ lại các màn hình TV phóng sự sao cho phủ trọn bài nói của bé
      if (Array.isArray(mediaSlots) && mediaSlots.length > 0) {
        const slotCount = mediaSlots.length;
        const segmentDur = Math.max(3, Math.floor(dur / slotCount));
        let curStart = 0;
        mediaSlots.forEach((slot, idx) => {
          slot.startSec = curStart;
          slot.endSec = (idx === slotCount - 1) ? dur : (curStart + segmentDur);
          curStart = slot.endSec;
        });
      }

      // Giới hạn phụ đề không vượt quá bài nói
      if (Array.isArray(subtitlesList) && subtitlesList.length > 0) {
        subtitlesList.forEach(sub => {
          if (sub.endSec > dur) {
            sub.endSec = dur;
            if (sub.startSec >= dur) sub.startSec = Math.max(0, dur - 3);
          }
        });
      }

      if (typeof syncDurationUI === 'function') {
        syncDurationUI();
      }
      if (typeof updateExportButtonText === 'function') {
        updateExportButtonText();
      }
      try { render(previewCurrentSec); } catch(e) {}
    }

    // 2. Chuyển đổi giữa Chế độ 3 Bước Nhanh (Phụ Huynh) vs Chuyên Sâu Pro Studio
    function setAppUIMode(mode) {
      const btnSimple = document.getElementById('btnModeSimpleWizard');
      const btnPro = document.getElementById('btnModeProStudio');

      if (mode === 'pro') {
        document.body.classList.remove('app-mode-simple');
        document.body.classList.add('app-mode-pro');
        if (btnPro) {
          btnPro.classList.add('active');
          btnPro.style.background = 'linear-gradient(135deg, #FF6B00 0%, #FF8C00 100%)';
          btnPro.style.color = '#FFFFFF';
          btnPro.style.boxShadow = '0 2px 8px rgba(255,107,0,0.4)';
        }
        if (btnSimple) {
          btnSimple.classList.remove('active');
          btnSimple.style.background = 'transparent';
          btnSimple.style.color = '#94A3B8';
          btnSimple.style.boxShadow = 'none';
        }
        showToast('⚙️ Đã mở Chế Độ Chuyên Sâu Pro (Timeline, Kho Media, NLE)');
      } else {
        document.body.classList.remove('app-mode-pro');
        document.body.classList.add('app-mode-simple');
        if (btnSimple) {
          btnSimple.classList.add('active');
          btnSimple.style.background = 'linear-gradient(135deg, #FF6B00 0%, #FF8C00 100%)';
          btnSimple.style.color = '#FFFFFF';
          btnSimple.style.boxShadow = '0 2px 8px rgba(255,107,0,0.4)';
        }
        if (btnPro) {
          btnPro.classList.remove('active');
          btnPro.style.background = 'transparent';
          btnPro.style.color = '#94A3B8';
          btnPro.style.boxShadow = 'none';
        }
        showToast('🌟 Đã chuyển sang: 3 Bước Tự Động Cho Phụ Huynh & Bé');
      }
    }

    document.getElementById('btnModeSimpleWizard')?.addEventListener('click', () => setAppUIMode('simple'));
    document.getElementById('btnModeProStudio')?.addEventListener('click', () => setAppUIMode('pro'));
    document.getElementById('btnWizSwitchToPro')?.addEventListener('click', () => setAppUIMode('pro'));

    // 3. Đồng bộ thông tin Bước 1: Tên bé, Chức danh, Chủ đề
    const wizStudentName = document.getElementById('wizStudentName');
    if (wizStudentName) {
      wizStudentName.addEventListener('input', (e) => {
        anchorName = (e.target.value || '').trim().toUpperCase();
        const inp = document.getElementById('inputAnchorName');
        if (inp) inp.value = anchorName;
        try { render(previewCurrentSec); } catch(err) {}
      });
    }

    const wizStudentTitle = document.getElementById('wizStudentTitle');
    if (wizStudentTitle) {
      wizStudentTitle.addEventListener('change', (e) => {
        anchorTitle = e.target.value;
        const inp = document.getElementById('inputAnchorTitle');
        if (inp) inp.value = anchorTitle;
        try { render(previewCurrentSec); } catch(err) {}
      });
    }

    const wizVideoTopic = document.getElementById('wizVideoTopic');
    if (wizVideoTopic) {
      wizVideoTopic.addEventListener('input', (e) => {
        const val = (e.target.value || '').trim();
        const inpTopic = document.getElementById('inputVideoTopic');
        if (inpTopic) inpTopic.value = val;
        const inpHl = document.getElementById('inputHeadline');
        if (inpHl) inpHl.value = val;
        try { render(previewCurrentSec); } catch(err) {}
      });
    }

    // 4. Đồng bộ Bước 2: Tải video bé & Chọn kiểu bối cảnh quay ở nhà
    document.getElementById('inputWizStudentVideo')?.addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (!f) return;
      if (f.size > 1024 * 1024 * 1024) {
        showToast('⚠️ Tệp video vượt quá 1GB! Vui lòng chọn tệp nhỏ hơn để bảo đảm hiệu năng.');
        return;
      }
      if (f.type && !f.type.startsWith('video/') && !(/\.(mp4|mov|webm|mkv|avi|m4v)$/i.test(f.name))) {
        showToast('⚠️ Tệp đã chọn không phải video hợp lệ (.mp4, .mov, .webm, .mkv)!');
        return;
      }
      saveStudentVideoToStorage(f);
      saveMediaToVault(f, 'student_upload');
      setupStudentVideoFromBlob(f, f.name);
    });

    const btnWizBgRoom = document.getElementById('btnWizBgRoom');
    const btnWizBgGreen = document.getElementById('btnWizBgGreen');
    const btnWizBgCustom = document.getElementById('btnWizBgCustom');
    const wizBgModeHint = document.getElementById('wizBgModeHint');

    const btnWizBgAi = document.getElementById('btnWizBgAi');

    function setStudentBgMode(mode) {
      studentChromaMode = mode || 'ai_auto';
      const chk = document.getElementById('chkChromaKeyEnable');

      const allWizBtns = [btnWizBgAi, btnWizBgGreen, btnWizBgCustom, btnWizBgRoom];
      allWizBtns.forEach(b => {
        if (b) {
          b.classList.remove('active');
          b.style.border = '1px solid rgba(255,255,255,0.15)';
          b.style.background = 'rgba(15,23,42,0.8)';
          b.style.color = '#94A3B8';
        }
      });

      // Sync Section 1 Sidebar Pills
      document.querySelectorAll('#bgSegmentPills .btn-tint-pill').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-keymode') === studentChromaMode);
      });

      const wizCutBox = document.getElementById('wizCutoutStrengthBox');
      if (wizCutBox) {
        wizCutBox.style.display = (mode === 'room') ? 'none' : 'flex';
      }

      const wizCustomBox = document.getElementById('wizCustomColorBox');
      if (wizCustomBox) {
        wizCustomBox.style.display = (mode === 'custom') ? 'flex' : 'none';
      }

      const proCustomBar = document.getElementById('proCustomColorBar');
      if (proCustomBar) {
        proCustomBar.style.display = (mode === 'custom') ? 'flex' : 'none';
      }

      const badge = document.getElementById('badgeAiSegmentStatus');
      const hint = document.getElementById('hintAiSegmentation');
      const lblTol = document.getElementById('lblChromaTolerance');
      const lblWizBgModeTitle = document.getElementById('lblWizBgModeTitle');
      const lblProChromaTitle = document.getElementById('lblProChromaTitle');

      if (mode === 'ai_auto') {
        studentChromaEnabled = true;
        if (chk) chk.checked = true;
        if (btnWizBgAi) {
          btnWizBgAi.classList.add('active');
          btnWizBgAi.style.border = '1.5px solid #10B981';
          btnWizBgAi.style.background = 'rgba(16,185,129,0.25)';
          btnWizBgAi.style.color = '#34D399';
        }
        if (lblWizBgModeTitle) {
          lblWizBgModeTitle.setAttribute('data-tooltip', '🤖 <b>AI Tách Người:</b> Tự động nhận diện & giữ trọn cơ thể bé, xóa sạch 100% nền phòng đằng sau!');
        }
        if (lblProChromaTitle) {
          lblProChromaTitle.setAttribute('data-tooltip', '🤖 <b>AI Tách Người:</b> Tự động nhận diện & giữ trọn cơ thể, khuôn mặt bé; xóa sạch 100% nền phòng đằng sau không cần phông xanh!');
        }
        if (wizBgModeHint) {
          wizBgModeHint.innerHTML = '🤖 <b>AI Tách Người:</b> Tự động nhận diện & giữ trọn cơ thể bé, xóa sạch 100% nền phòng đằng sau!';
        }
        if (badge) {
          badge.textContent = '🤖 AI Tự Động';
          badge.style.color = '#34D399';
        }
        if (hint) {
          hint.innerHTML = '🤖 <b>AI Tách Người:</b> Tự động nhận diện & giữ trọn cơ thể, khuôn mặt bé; xóa sạch 100% nền phòng đằng sau không cần phông xanh!';
        }
        if (lblTol) lblTol.textContent = '🎯 Ngưỡng nhạy AI:';
        showToast('🤖 Đã chọn: AI Tự Động Tách Người (Mọi Phòng)');
      } else if (mode === 'green' || mode === 'blue') {
        studentChromaEnabled = true;
        if (chk) chk.checked = true;
        if (btnWizBgGreen) {
          btnWizBgGreen.classList.add('active');
          btnWizBgGreen.style.border = '1.5px solid #10B981';
          btnWizBgGreen.style.background = 'rgba(16,185,129,0.25)';
          btnWizBgGreen.style.color = '#34D399';
        }
        if (lblWizBgModeTitle) {
          lblWizBgModeTitle.setAttribute('data-tooltip', '🟢 <b>Phông Xanh:</b> Tách nền xanh chuẩn xác, lồng ghép vào trường quay 3D!');
        }
        if (lblProChromaTitle) {
          lblProChromaTitle.setAttribute('data-tooltip', '🟢 <b>Phông Xanh:</b> Tách nền xanh chuẩn xác, lồng ghép vào trường quay 3D!');
        }
        if (wizBgModeHint) {
          wizBgModeHint.innerHTML = '🟢 <b>Phông Xanh:</b> Tách nền xanh chuẩn xác, lồng ghép vào trường quay 3D!';
        }
        if (badge) {
          badge.textContent = (mode === 'green') ? '🟢 Xanh Lá' : '🔵 Xanh Biển';
          badge.style.color = '#38BDF8';
        }
        if (hint) {
          hint.innerHTML = '🟢 <b>Phông Xanh:</b> Tách nền xanh chuẩn xác, lồng ghép vào trường quay 3D!';
        }
        if (lblTol) lblTol.textContent = '🎯 Độ nhạy màu xanh:';
        showToast(`🟢 Đã chọn chế độ: Phông Xanh (${mode === 'green' ? 'Xanh Lá' : 'Xanh Biển'})`);
      } else if (mode === 'custom') {
        studentChromaEnabled = true;
        studentChromaMode = 'custom';
        if (chk) chk.checked = true;
        if (btnWizBgCustom) {
          btnWizBgCustom.classList.add('active');
          btnWizBgCustom.style.border = '1.5px solid #38BDF8';
          btnWizBgCustom.style.background = 'rgba(56,189,248,0.25)';
          btnWizBgCustom.style.color = '#38BDF8';
        }
        const btnKeyCustom = document.getElementById('btnKeyCustom');
        if (btnKeyCustom) {
          btnKeyCustom.classList.add('active');
          btnKeyCustom.style.borderColor = '#38BDF8';
          btnKeyCustom.style.color = '#38BDF8';
        }
        if (lblWizBgModeTitle) {
          lblWizBgModeTitle.setAttribute('data-tooltip', '🎯 <b>Tách Nền Tự Chọn:</b> Tách màu nền tùy chọn bất kỳ (tường, rèm, phông) bằng công cụ hút màu thông minh!');
        }
        if (lblProChromaTitle) {
          lblProChromaTitle.setAttribute('data-tooltip', '🎯 <b>Tách Nền Tự Chọn:</b> Tách màu nền tùy chọn bất kỳ (tường, rèm, phông) bằng công cụ hút màu thông minh!');
        }
        if (wizBgModeHint) {
          wizBgModeHint.innerHTML = '🎯 <b>Tách Nền Tự Chọn:</b> Bấm "Hút Màu Nền" rồi click lên video để tách màu phòng bất kỳ!';
        }
        if (badge) {
          badge.textContent = '🎯 Nền Tự Chọn';
          badge.style.color = '#38BDF8';
        }
        if (hint) {
          hint.innerHTML = '🎯 <b>Tách Nền Tự Chọn:</b> Hút màu nền bất kỳ để tách sạch nền phòng!';
        }
        if (lblTol) lblTol.textContent = '🎯 Độ nhạy hút màu:';
        showToast('🎯 Đã chọn: Tách Nền Thủ Công Tự Chọn (Hút Màu Nền)');
      } else {
        studentChromaEnabled = false;
        studentChromaMode = 'room';
        if (chk) chk.checked = false;
        if (btnWizBgRoom) {
          btnWizBgRoom.classList.add('active');
          btnWizBgRoom.style.border = '1.5px solid #38BDF8';
          btnWizBgRoom.style.background = 'rgba(56,189,248,0.2)';
          btnWizBgRoom.style.color = '#38BDF8';
        }
        if (lblWizBgModeTitle) {
          lblWizBgModeTitle.setAttribute('data-tooltip', '💡 <b>Giữ Khung Phòng:</b> Giữ trọn video gốc của bé trong khung viền LED phát sóng sang trọng!');
        }
        if (lblProChromaTitle) {
          lblProChromaTitle.setAttribute('data-tooltip', '💡 <b>Giữ Khung Phòng:</b> Giữ trọn video gốc của bé trong khung viền LED phát sóng sang trọng!');
        }
        if (wizBgModeHint) {
          wizBgModeHint.innerHTML = '💡 <b>Giữ Khung Phòng:</b> Giữ trọn video gốc của bé trong khung viền LED phát sóng sang trọng!';
        }
        if (badge) {
          badge.textContent = '🏠 Giữ Khung Phòng';
          badge.style.color = '#94A3B8';
        }
        if (hint) {
          hint.innerHTML = '💡 <b>Giữ Khung Phòng:</b> Giữ trọn video gốc của bé trong khung viền LED phát sóng sang trọng!';
        }
        showToast('🏠 Đã chọn chế độ: Giữ Khung Phòng');
      }

      // Sync Timeline 1-Click Auto Cutout Buttons
      const btnTimelineCut = document.getElementById('btnTimelineAutoCutout');
      if (btnTimelineCut) {
        if (studentChromaMode === 'ai_auto') {
          btnTimelineCut.textContent = '✨ Tự Động Tách Nền (BẬT)';
          btnTimelineCut.style.background = 'rgba(16, 185, 129, 0.25)';
          btnTimelineCut.style.borderColor = '#10B981';
          btnTimelineCut.style.color = '#34D399';
        } else {
          btnTimelineCut.textContent = '✨ Tự Động Tách Nền (TẮT)';
          btnTimelineCut.style.background = 'rgba(15, 23, 42, 0.8)';
          btnTimelineCut.style.borderColor = 'rgba(255, 255, 255, 0.15)';
          btnTimelineCut.style.color = '#94A3B8';
        }
      }

      const btnTrackCut = document.getElementById('btnTrackAutoCutout');
      if (btnTrackCut) {
        if (studentChromaMode === 'ai_auto') {
          btnTrackCut.style.background = 'rgba(16, 185, 129, 0.3)';
          btnTrackCut.style.borderColor = '#10B981';
          btnTrackCut.style.color = '#34D399';
        } else {
          btnTrackCut.style.background = 'rgba(15, 23, 42, 0.8)';
          btnTrackCut.style.borderColor = 'rgba(255, 255, 255, 0.15)';
          btnTrackCut.style.color = '#94A3B8';
        }
      }

      if (typeof renderStudentVideoTrackUI === 'function') {
        renderStudentVideoTrackUI();
      }
      try { render(previewCurrentSec); } catch(e) {}
    }

    function toggleTimelineAutoCutout() {
      if (studentChromaMode === 'ai_auto') {
        setStudentBgMode('room');
      } else {
        setStudentBgMode('ai_auto');
      }
      if (typeof pushUndoState === 'function') pushUndoState('Bật/Tắt tự động tách nền AI');
    }

    document.getElementById('btnTimelineAutoCutout')?.addEventListener('click', toggleTimelineAutoCutout);
    document.getElementById('btnTrackAutoCutout')?.addEventListener('click', toggleTimelineAutoCutout);

    btnWizBgAi?.addEventListener('click', () => setStudentBgMode('ai_auto'));
    btnWizBgGreen?.addEventListener('click', () => setStudentBgMode('green'));
    btnWizBgCustom?.addEventListener('click', () => setStudentBgMode('custom'));
    btnWizBgRoom?.addEventListener('click', () => setStudentBgMode('room'));

    // Sidebar Section 1 Key Mode Buttons
    document.getElementById('btnKeyAi')?.addEventListener('click', () => setStudentBgMode('ai_auto'));
    document.getElementById('btnKeyGreen')?.addEventListener('click', () => setStudentBgMode('green'));
    document.getElementById('btnKeyBlue')?.addEventListener('click', () => setStudentBgMode('blue'));
    document.getElementById('btnKeyCustom')?.addEventListener('click', () => setStudentBgMode('custom'));
    document.getElementById('btnKeyRoom')?.addEventListener('click', () => setStudentBgMode('room'));

    // Beauty 4K & Auto Lighting Event Listeners
    document.getElementById('sliderBeautySharpness')?.addEventListener('input', (e) => {
      beautySharpness = parseInt(e.target.value) || 0;
      const lbl = document.getElementById('valBeautySharpness');
      if (lbl) lbl.textContent = `${beautySharpness}%`;
      try { render(previewCurrentSec); } catch(err) {}
    });

    const chkBrtAuto = document.getElementById('chkBrtAutoLighting');
    const chkWizBrtAuto = document.getElementById('chkWizAutoLighting');
    function syncAutoLighting(val) {
      enableAutoLighting = val;
      if (chkBrtAuto && chkBrtAuto.checked !== enableAutoLighting) chkBrtAuto.checked = enableAutoLighting;
      if (chkWizBrtAuto && chkWizBrtAuto.checked !== enableAutoLighting) chkWizBrtAuto.checked = enableAutoLighting;
      try { render(previewCurrentSec); } catch(err) {}
      showToast(enableAutoLighting ? '💡 Đã BẬT tự động kéo sáng khuôn mặt (Auto-Exposure Lift)' : '💡 Đã TẮT tự động kéo sáng');
    }
    chkBrtAuto?.addEventListener('change', (e) => syncAutoLighting(e.target.checked));
    chkWizBrtAuto?.addEventListener('change', (e) => syncAutoLighting(e.target.checked));

    // 1-Chạm Tối Ưu Làm Đẹp & Tăng Nét 4K
    document.getElementById('btnAutoBeautyEnhance')?.addEventListener('click', () => {
      enableBeauty = true;
      enableAutoLighting = true;
      beautySharpness = 30;
      beautySmoothness = 0.45;
      beautyBrightness = 1.14;
      beautyWarmth = -2;
      beautyContrast = 1.00;
      beautySaturation = 0.98;

      const chk = document.getElementById('chkBeautyEnable'); if (chk) chk.checked = true;
      syncAutoLighting(true);

      const sSharp = document.getElementById('sliderBeautySharpness'); if (sSharp) sSharp.value = 30;
      const lSharp = document.getElementById('valBeautySharpness'); if (lSharp) lSharp.textContent = '30%';
      const sSmooth = document.getElementById('sliderBeautySmooth'); if (sSmooth) sSmooth.value = 45;
      const lSmooth = document.getElementById('valBeautySmooth'); if (lSmooth) lSmooth.textContent = '45%';
      const sBright = document.getElementById('sliderBeautyBright'); if (sBright) sBright.value = 114;
      const lBright = document.getElementById('valBeautyBright'); if (lBright) lBright.textContent = '114%';
      const sWarmth = document.getElementById('sliderBeautyWarmth'); if (sWarmth) sWarmth.value = -2;
      const lWarmth = document.getElementById('valBeautyWarmth'); if (lWarmth) lWarmth.textContent = '-2° (Trắng Sáng)';
      const sCont = document.getElementById('sliderBeautyContrast'); if (sCont) sCont.value = 100;
      const lCont = document.getElementById('valBeautyContrast'); if (lCont) lCont.textContent = '100%';
      const sSat = document.getElementById('sliderBeautySat'); if (sSat) sSat.value = 98;
      const lSat = document.getElementById('valBeautySat'); if (lSat) lSat.textContent = '98%';

      try { render(previewCurrentSec); } catch(err) {}
      pushUndoState('Tự động tối ưu làm đẹp & nét 4K');
      showToast('✨ Đã tự động kéo sáng, mịn da, tăng nét 4K & màu sắc chuẩn studio!');
    });

    // Movable Position Presets
    document.getElementById('btnPosDeskCenter')?.addEventListener('click', () => {
      studentPosX = 960; studentPosY = 640; studentScale = 1.0;
      syncPositionSliders();
      pushUndoState('Đặt vị trí: Bàn BTV');
      showToast('📍 Vị trí: Bàn BTV Trung Tâm');
    });

    document.getElementById('btnPosTvSide')?.addEventListener('click', () => {
      studentPosX = 1380; studentPosY = 640; studentScale = 0.95;
      syncPositionSliders();
      pushUndoState('Đặt vị trí: Đứng Cạnh TV');
      showToast('📍 Vị trí: Đứng Cạnh TV');
    });

    document.getElementById('btnPosPipMini')?.addEventListener('click', () => {
      studentPosX = 1580; studentPosY = 820; studentScale = 0.65;
      syncPositionSliders();
      pushUndoState('Đặt vị trí: Góc Phải PIP');
      showToast('📍 Vị trí: Góc Phải PIP');
    });

    document.getElementById('btnPosLeft')?.addEventListener('click', () => {
      studentPosX = 520; studentPosY = 640; studentScale = 0.95;
      syncPositionSliders();
      pushUndoState('Đặt vị trí: Góc Trái');
      showToast('📍 Vị trí: Góc Trái');
    });

    document.getElementById('btnPosReset')?.addEventListener('click', () => {
      studentPosX = 960; studentPosY = 640; studentScale = 1.0; studentFlipH = false;
      const chkFlip = document.getElementById('chkStudentFlipH'); if (chkFlip) chkFlip.checked = false;
      syncPositionSliders();
      pushUndoState('Đặt lại vị trí nhân vật');
      showToast('🔄 Đã đặt lại vị trí ban đầu');
    });

    function syncPositionSliders() {
      const sX = document.getElementById('sliderStudentPosX'); if (sX) sX.value = studentPosX;
      const lX = document.getElementById('valStudentPosX'); if (lX) lX.textContent = `${studentPosX}px`;
      const sY = document.getElementById('sliderStudentPosY'); if (sY) sY.value = studentPosY;
      const lY = document.getElementById('valStudentPosY'); if (lY) lY.textContent = `${studentPosY}px`;
      const sSc = document.getElementById('sliderStudentScale'); if (sSc) sSc.value = Math.round(studentScale * 100);
      const lSc = document.getElementById('valStudentScale'); if (lSc) lSc.textContent = `${Math.round(studentScale * 100)}%`;
      try { render(previewCurrentSec); } catch(err) {}
    }

    // Audio Denoise Intensity Slider
    document.getElementById('sliderStudentDenoise')?.addEventListener('input', (e) => {
      studentDenoiseIntensity = parseInt(e.target.value) || 75;
      const lbl = document.getElementById('valStudentDenoise');
      if (lbl) lbl.textContent = `${studentDenoiseIntensity}%`;
      applyVocalFilterMode(currentVocalFilterMode);
    });

    // Auto Generate Subtitles Buttons
    document.getElementById('btnAutoGenerateSubsFromVideo')?.addEventListener('click', () => {
      autoGenerateSubtitlesFromVideo();
    });
    document.getElementById('btnWizAutoGenerateSubs')?.addEventListener('click', () => {
      autoGenerateSubtitlesFromVideo();
    });

    // Nạp trực tiếp file phụ đề .SRT / .VTT
    document.getElementById('inputDirectSrtVtt')?.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = parseSrtOrVtt(text);
        if (parsed.length > 0) {
          subtitlesList = [];
          for (let i = 0; i < 11; i++) {
            if (i < parsed.length) {
              subtitlesList.push({
                id: i + 1,
                startSec: parsed[i].startSec,
                endSec: parsed[i].endSec,
                text: parsed[i].text,
                hidden: false
              });
            } else {
              subtitlesList.push({
                id: i + 1,
                startSec: 0,
                endSec: 5,
                text: '',
                hidden: true
              });
            }
          }
          showSubtitles = true;
          if (chkShowSubtitles) chkShowSubtitles.checked = true;
          renderSubtitlesUI();
          renderTimelineTrackBlocks();
          syncDurationUI();
          try { render(previewCurrentSec); } catch(err) {}
          pushUndoState('Nạp file phụ đề SRT/VTT');
          showToast(`✓ Đã nạp thành công ${parsed.length} câu phụ đề từ file ${file.name}!`);
        } else {
          showToast('⚠️ Không tìm thấy mốc phụ đề SRT/VTT hợp lệ trong file!');
        }
      } catch(errF) {
        showToast('⚠️ Lỗi đọc file phụ đề: ' + errF.message);
      }
      e.target.value = '';
    });

    // Toggle Student Video Track button
    document.getElementById('btnToggleStudentVideoTrack')?.addEventListener('click', (e) => {
      e.stopPropagation();
      enableStudentVideo = !enableStudentVideo;
      const btn = document.getElementById('btnToggleStudentVideoTrack');
      if (btn) btn.textContent = enableStudentVideo ? '👁️' : '🚫';
      const trk = document.getElementById('trackStudentVideoRow');
      if (trk) trk.classList.toggle('track-muted', !enableStudentVideo);
      try { render(previewCurrentSec); } catch(err) {}
      showToast(enableStudentVideo ? '✓ Đã hiện video BTV nhí' : '✓ Đã ẩn video BTV nhí');
    });

    // 5. Đồng bộ Bước 3: Chọn bối cảnh trường quay & Nút xuất video
    document.querySelectorAll('#wizThemePills .btn-wiz-theme').forEach(btn => {
      btn.addEventListener('click', () => {
        const th = btn.getAttribute('data-theme');
        if (!th) return;
        document.querySelectorAll('#wizThemePills .btn-wiz-theme').forEach(b => {
          b.classList.remove('active');
          b.style.borderColor = 'rgba(255,255,255,0.15)';
          b.style.background = 'rgba(15,23,42,0.8)';
          b.style.color = '#CBD5E1';
        });
        btn.classList.add('active');
        btn.style.borderColor = '#FF6B00';
        btn.style.background = 'rgba(255,107,0,0.25)';
        btn.style.color = '#FFB703';

        if (selectStudioTheme) {
          selectStudioTheme.value = th;
          selectStudioTheme.dispatchEvent(new Event('change'));
        }
        document.querySelectorAll('.studio-theme-card').forEach(c => {
          if (c.getAttribute('data-theme') === th) c.classList.add('active');
          else c.classList.remove('active');
        });
        try { render(previewCurrentSec); } catch(e) {}
        showToast(`🏛️ Đã chọn trường quay: ${btn.textContent.trim()}`);
      });
    });

    document.getElementById('btnWizExportVideo')?.addEventListener('click', () => {
      const exportDur = getFinalExportDuration();
      startExport(exportDur);
    });

    // 6. Celebration Modal (Bảng Chúc Mừng & Tải Lại / Gửi Zalo Cho Phụ Huynh)
    function showCelebrationModal(info) {
      const modal = document.getElementById('celebrationModal');
      if (!modal) return;
      const nameEl = document.getElementById('celebStudentName');
      if (nameEl) nameEl.textContent = info.studentName || anchorName || 'MINH THÀNH';
      const fileEl = document.getElementById('celebFileName');
      if (fileEl) fileEl.textContent = info.fileName || lastExportedFileName;
      const durEl = document.getElementById('celebDuration');
      if (durEl) durEl.textContent = `${info.durationSec || totalDurationSec}s • ${info.fps || 60} FPS`;
      const sizeEl = document.getElementById('celebFileSize');
      if (sizeEl) sizeEl.textContent = `${info.sizeMb || '--'} MB`;

      modal.classList.add('show');
    }

    document.getElementById('btnCelebRedownload')?.addEventListener('click', () => {
      if (!lastExportedBlob) {
        showToast('⚠️ Không tìm thấy file video vừa xuất để tải lại!');
        return;
      }
      const url = URL.createObjectURL(lastExportedBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = lastExportedFileName || `TALK11_BanTin_${Date.now()}.mp4`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      showToast('📥 Đang tải lại video...');
    });

    document.getElementById('btnCelebZaloGuide')?.addEventListener('click', () => {
      alert(
        '📱 HƯỚNG DẪN GỬI VIDEO CHO THẦY CÔ QUA ZALO:\n\n' +
        '1. Mở ứng dụng Zalo trên máy tính hoặc điện thoại.\n' +
        '2. Vào nhóm lớp hoặc khung chat với thầy cô Talk11.\n' +
        '3. Bấm vào biểu tượng Đính Kèm File (📎) hoặc biểu tượng Gửi Video.\n' +
        '4. Chọn file video vừa tải về trong thư mục Downloads.\n' +
        '5. TÍCH CHỌN "GỬI HD" (hoặc Gửi dạng File) để Zalo giữ nguyên độ nét 1080p!\n' +
        '6. Bấm Gửi để hoàn tất bài nộp. Thầy cô Talk11 sẽ chấm điểm và phản hồi sớm nhất!'
      );
    });

    document.getElementById('btnCelebClose')?.addEventListener('click', () => {
      document.getElementById('celebrationModal')?.classList.remove('show');
    });

    // ========================================================
    // SOCIAL MEDIA FONTS & CUSTOM SOUND FX EVENT LISTENERS
    // ========================================================
    const selectAppFontElem = document.getElementById('selectAppFont');
    const wizSelectFontElem = document.getElementById('wizSelectFont');

    function syncFontSelection(fontVal) {
      currentSelectedFont = fontVal || 'Be Vietnam Pro';
      if (selectAppFontElem && selectAppFontElem.value !== currentSelectedFont) {
        selectAppFontElem.value = currentSelectedFont;
      }
      if (wizSelectFontElem && wizSelectFontElem.value !== currentSelectedFont) {
        wizSelectFontElem.value = currentSelectedFont;
      }
      try { render(previewCurrentSec); } catch (e) {}
    }

    selectAppFontElem?.addEventListener('change', (e) => {
      syncFontSelection(e.target.value);
    });

    wizSelectFontElem?.addEventListener('change', (e) => {
      syncFontSelection(e.target.value);
    });

    // Custom Font File Upload button
    document.getElementById('inputCustomFontFile')?.addEventListener('change', (e) => {
      handleCustomFontFileUpload(e.target.files);
      e.target.value = '';
    });

    // Custom Sound FX File Upload button
    document.getElementById('inputCustomSfxFile')?.addEventListener('change', (e) => {
      handleCustomSfxUpload(e.target.files);
      e.target.value = '';
    });

    // Import SFX From Direct Web/Social URL
    document.getElementById('btnImportSfxFromUrl')?.addEventListener('click', async () => {
      const url = prompt('🌐 Dán đường link trực tiếp file âm thanh (.mp3, .wav) từ mạng xã hội/web:');
      if (!url || !url.trim()) return;
      try {
        showToast('⏳ Đang tải file âm thanh từ link...');
        const resp = await fetch(url.trim());
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        const blob = await resp.blob();
        const fileName = url.split('/').pop().split('?')[0] || 'Web_Audio.mp3';
        const fakeFile = new File([blob], fileName, { type: blob.type || 'audio/mpeg' });
        await handleCustomSfxUpload([fakeFile]);
      } catch (err) {
        console.error('Fetch SFX URL error:', err);
        alert('⚠️ Không thể tải trực tiếp file từ link do chính sách bảo mật (CORS) của trang web đó!\n\n💡 MẸO ĐƠN GIẢN:\n1. Tải file âm thanh về máy tính từ TikTok/CapCut/YouTube.\n2. Bấm nút "📁 Tải File SFX (.mp3, .wav)" hoặc Kéo thả file thẳng vào cửa sổ trang này là được ngay!');
      }
    });

    // Font Social Guide button
    document.getElementById('btnFontSocialGuide')?.addEventListener('click', () => {
      alert(
        '🔤 HƯỚNG DẪN TẢI & NẠP FONT TỪ CANVA, CAPCUT, TIKTOK, DAFONT:\n\n' +
        '1. TẢI FONT:\n' +
        '   - Vào DaFont.com, Google Fonts, hoặc xuất bộ font yêu thích từ CapCut/Canva.\n' +
        '   - Chọn định dạng file font: .ttf, .otf, hoặc .woff, .woff2.\n\n' +
        '2. NẠP VÀO TOOL:\n' +
        '   - Bấm nút "📁 Nạp Thêm Font Mới" hoặc KÉO THẢ file font thẳng vào trang web.\n' +
        '   - Hệ thống sẽ tự động lưu font vào bộ nhớ máy bạn (không mất khi F5 tải lại trang).\n\n' +
        '3. ÁP DỤNG:\n' +
        '   - Chọn font vừa nạp trong ô "Phông chữ", toàn bộ tiêu đề, phụ đề, tên bé sẽ đổi phông ngay lập tức!'
      );
    });

    // SFX Social Guide button
    document.getElementById('btnSfxSocialGuide')?.addEventListener('click', () => {
      alert(
        '🎵 HƯỚNG DẪN TẢI SOUND EFFECT TỪ TIKTOK, YOUTUBE, CAPCUT:\n\n' +
        '1. TẢI ÂM THANH:\n' +
        '   - Tìm các hiệu ứng âm thanh hot trên TikTok/YouTube Shorts (vd: sound meme vui nhộn, ting ting, vút gió,...).\n' +
        '   - Tải về máy dạng file .mp3 hoặc .wav (hoặc dùng các trang web chuyển đổi video thành mp3).\n\n' +
        '2. NẠP VÀO TOOL:\n' +
        '   - Bấm nút "📁 Tải File SFX (.mp3, .wav)" hoặc KÉO THẢ file âm thanh thẳng vào cửa sổ trang.\n' +
        '   - Tool tự động lưu vào Kho Âm Thanh Mạng Xã Hội vĩnh viễn trên máy tính của bạn.\n\n' +
        '3. SỬ DỤNG:\n' +
        '   - Bấm nút [▶️] để nghe thử.\n' +
        '   - Bấm [+] để chèn vào thanh tiến trình Timeline ngay tại giây hiện tại của video!'
      );
    });

    // Drag and Drop files onto window
    window.addEventListener('dragover', (e) => {
      e.preventDefault();
    });
    window.addEventListener('drop', (e) => {
      const dt = e.dataTransfer;
      if (!dt || !dt.files || dt.files.length === 0) return;
      const files = Array.from(dt.files);
      const fontFiles = files.filter(f => /\.(ttf|otf|woff|woff2)$/i.test(f.name));
      const audioFiles = files.filter(f => f.type.startsWith('audio/') || /\.(mp3|wav|m4a|aac|ogg|weba|flac)$/i.test(f.name));

      if (fontFiles.length > 0) {
        e.preventDefault();
        handleCustomFontFileUpload(fontFiles);
      }
      if (audioFiles.length > 0) {
        e.preventDefault();
        handleCustomSfxUpload(audioFiles);
      }
    });

    // ----------------------------------------------------
    // CHILD PRIVACY, PARENTAL CONSENT & DATA PURGE API
    // ----------------------------------------------------
    const modalChildPrivacy = document.getElementById('modalChildPrivacy');
    document.getElementById('btnChildPrivacy')?.addEventListener('click', () => {
      if (modalChildPrivacy) modalChildPrivacy.classList.add('show');
    });
    document.getElementById('btnCloseChildPrivacyModal')?.addEventListener('click', () => {
      if (modalChildPrivacy) modalChildPrivacy.classList.remove('show');
    });
    document.getElementById('btnConfirmChildPrivacy')?.addEventListener('click', () => {
      if (modalChildPrivacy) modalChildPrivacy.classList.remove('show');
    });

    async function purgeAllStudentData() {
      if (!confirm('Bạn có chắc chắn muốn xóa vĩnh viễn toàn bộ video học viên, kho media và bộ nhớ tạm trên thiết bị này không? Hành động này không thể hoàn tác.')) return;
      try {
        const db = await getVaultDB();
        const tx = db.transaction(VAULT_STORE, 'readwrite');
        tx.objectStore(VAULT_STORE).clear();
        
        if (studentVideoElem) {
          studentVideoElem.pause();
          studentVideoElem.src = '';
          studentVideoElem = null;
        }
        enableStudentVideo = false;
        const chkEnable = document.getElementById('chkEnableStudentVideo');
        if (chkEnable) chkEnable.checked = false;
        
        const statusBadge = document.getElementById('badgeStudentVideoStatus');
        if (statusBadge) {
          statusBadge.textContent = 'Chưa tải video';
          statusBadge.style.color = '#94A3B8';
        }
        const durBadge = document.getElementById('lblStudentVideoDur');
        if (durBadge) durBadge.textContent = '00:00';
        const nameBadge = document.getElementById('lblStudentVideoName');
        if (nameBadge) nameBadge.textContent = 'Chưa chọn';
        const previewBox = document.getElementById('studentVideoPreviewBox');
        if (previewBox) previewBox.style.display = 'none';

        try { localStorage.clear(); } catch(eL) {}
        
        renderVaultUI();
        render(previewCurrentSec);
        if (modalChildPrivacy) modalChildPrivacy.classList.remove('show');
        showToast('✓ Đã xóa vĩnh viễn toàn bộ dữ liệu học viên trên thiết bị này!');
      } catch (err) {
        console.error('Purge error:', err);
        showToast('⚠️ Lỗi khi xóa dữ liệu: ' + err.message);
      }
    }

    document.getElementById('btnPurgeAllUserData')?.addEventListener('click', purgeAllStudentData);
    window.purgeAllStudentData = purgeAllStudentData;

    // ----------------------------------------------------
    // MOBILE VIEW SWITCHER (ANDROID & IOS SUPPORT)
    // ----------------------------------------------------
    function initMobileViewSwitcher() {
      const mobileNavBar = document.getElementById('mobileNavBar');
      const mobileTabs = document.querySelectorAll('.btn-mobile-tab');
      const btnExportText = document.getElementById('btnExportText');

      function setMobileView(viewMode) {
        document.body.setAttribute('data-mobile-view', viewMode);
        mobileTabs.forEach(tab => {
          if (tab.getAttribute('data-view') === viewMode) {
            tab.classList.add('active');
          } else {
            tab.classList.remove('active');
          }
        });
        try {
          if (typeof render === 'function') render(previewCurrentSec);
        } catch(e) {}
      }

      mobileTabs.forEach(tab => {
        tab.addEventListener('click', () => {
          const view = tab.getAttribute('data-view');
          setMobileView(view);
        });
      });

      function handleResponsiveView() {
        if (window.innerWidth <= 768) {
          if (!document.body.hasAttribute('data-mobile-view')) {
            document.body.setAttribute('data-mobile-view', 'all');
          }
          if (btnExportText) btnExportText.textContent = '⚡ Xuất Video (60s)';
        } else {
          document.body.removeAttribute('data-mobile-view');
          updateExportButtonText();
        }
      }

      window.addEventListener('resize', handleResponsiveView);
      window.addEventListener('orientationchange', () => {
        setTimeout(handleResponsiveView, 200);
      });
      handleResponsiveView();
    }

    // GLOBAL SLEEK TOOLTIP ENGINE (TU DONG HIEN KHI RE CHUOT, AN KHI ROI DI)
    function initStudioTooltips() {
      let tooltipEl = document.getElementById('globalStudioTooltip');
      if (!tooltipEl) {
        tooltipEl = document.createElement('div');
        tooltipEl.id = 'globalStudioTooltip';
        tooltipEl.setAttribute('role', 'tooltip');
        document.body.appendChild(tooltipEl);
      }

      document.addEventListener('mouseover', (e) => {
        const target = e.target.closest('[data-tooltip], .talk11-help-title');
        if (!target) return;
        const text = target.getAttribute('data-tooltip') || target.getAttribute('title');
        if (!text) return;

        if (target.hasAttribute('title') && !target.hasAttribute('data-tooltip')) {
          target.setAttribute('data-tooltip', text);
          target.removeAttribute('title');
        }

        tooltipEl.innerHTML = text;
        tooltipEl.classList.add('visible');

        const rect = target.getBoundingClientRect();
        const tooltipRect = tooltipEl.getBoundingClientRect();

        let left = rect.left + (rect.width / 2) - (tooltipRect.width / 2);
        let top = rect.bottom + 8;

        if (left < 10) left = 10;
        if (left + tooltipRect.width > window.innerWidth - 10) {
          left = window.innerWidth - tooltipRect.width - 10;
        }
        if (top + tooltipRect.height > window.innerHeight - 10) {
          top = rect.top - tooltipRect.height - 8;
        }

        tooltipEl.style.left = Math.round(left) + 'px';
        tooltipEl.style.top = Math.round(top) + 'px';
      });

      document.addEventListener('mouseout', (e) => {
        const target = e.target.closest('[data-tooltip], .talk11-help-title');
        if (target) {
          tooltipEl.classList.remove('visible');
        }
      });
    }

    // ============================================================
    // CAPCUT PRO WORKSPACE TABS & PLAYER BAR CONTROLLERS
    // ============================================================
    function initCapCutProLayout() {
      // 1. CapCut Media Library Top Tabs Switcher
      const mediaTabs = document.querySelectorAll('.capcut-media-tab');
      const mediaViews = document.querySelectorAll('.capcut-media-view');
      mediaTabs.forEach(tab => {
        tab.addEventListener('click', () => {
          mediaTabs.forEach(t => t.classList.remove('active'));
          tab.classList.add('active');
          const tabKey = tab.getAttribute('data-mediatab') || 'media';
          const targetViewId = 'viewCapcut' + tabKey.charAt(0).toUpperCase() + tabKey.slice(1);
          mediaViews.forEach(v => {
            v.style.display = (v.id === targetViewId) ? 'block' : 'none';
          });
        });
      });

      // 2. CapCut Player Transport Bar Controls
      const btnPlayerPlay = document.getElementById('btnPlayerPlayPause');
      if (btnPlayerPlay) {
        btnPlayerPlay.addEventListener('click', () => {
          document.getElementById('btnTimelinePlayPause')?.click();
        });
      }

      const btnPlayerStepBack = document.getElementById('btnPlayerStepBack');
      if (btnPlayerStepBack) {
        btnPlayerStepBack.addEventListener('click', () => {
          if (typeof seekTimeline === 'function') {
            seekTimeline(Math.max(0, (typeof previewCurrentSec === 'number' ? previewCurrentSec : 0) - 1.0));
          }
        });
      }

      const btnPlayerStepFwd = document.getElementById('btnPlayerStepForward');
      if (btnPlayerStepFwd) {
        btnPlayerStepFwd.addEventListener('click', () => {
          if (typeof seekTimeline === 'function') {
            const tot = (typeof timelineTotalDuration === 'number') ? timelineTotalDuration : 60;
            seekTimeline(Math.min(tot, (typeof previewCurrentSec === 'number' ? previewCurrentSec : 0) + 1.0));
          }
        });
      }

      const btnPlayerRatio = document.getElementById('btnPlayerRatioToggle');
      if (btnPlayerRatio) {
        btnPlayerRatio.addEventListener('click', () => {
          const nextRatio = (selectedAspectRatio === '16:9') ? '9:16' : '16:9';
          setAspectRatio(nextRatio);
          const lbl = document.getElementById('labelPlayerRatio');
          if (lbl) lbl.textContent = nextRatio;
        });
      }

      // 3. Timecode & Play/Pause Mutation Observer Sync
      const pbTimeDisplay = document.getElementById('playbackTimeDisplay');
      if (pbTimeDisplay) {
        const syncTimecodes = () => {
          const text = pbTimeDisplay.textContent || '';
          const parts = text.split('/');
          if (parts.length === 2) {
            const curEl = document.getElementById('playerCurrentTimeDisplay');
            const totEl = document.getElementById('playerTotalTimeDisplay');
            if (curEl) curEl.textContent = parts[0].trim();
            if (totEl) totEl.textContent = parts[1].trim();
          }
        };
        syncTimecodes();
        const timeObserver = new MutationObserver(syncTimecodes);
        timeObserver.observe(pbTimeDisplay, { childList: true, characterData: true, subtree: true });
      }

      const pbIcon = document.getElementById('playPauseIcon');
      if (pbIcon) {
        const syncPlayIcon = () => {
          const playerIcon = document.getElementById('playerPlayPauseIcon');
          if (playerIcon) {
            playerIcon.textContent = pbIcon.textContent.includes('▶') ? '▶' : '⏸';
          }
        };
        syncPlayIcon();
        const iconObserver = new MutationObserver(syncPlayIcon);
        iconObserver.observe(pbIcon, { childList: true, characterData: true, subtree: true });
      }

      // 4. CapCut Inspector Tabs (Dự án vs Chi tiết)
      const tabInspProject = document.getElementById('tabInspectorProject');
      const tabInspDetails = document.getElementById('tabInspectorDetails');
      const projView = document.getElementById('inspectorProjectView');

      tabInspProject?.addEventListener('click', () => {
        tabInspProject.classList.add('active');
        tabInspDetails?.classList.remove('active');
        if (projView) projView.style.display = 'block';
      });

      tabInspDetails?.addEventListener('click', () => {
        tabInspDetails.classList.add('active');
        tabInspProject?.classList.remove('active');
        if (projView) projView.style.display = 'none';
      });

      // 5. CapCut Asset Grid Quick Focus (Clicking asset card focuses corresponding Pillar)
      document.getElementById('assetCardStudentVideo')?.addEventListener('click', () => {
        document.querySelectorAll('.capcut-asset-card').forEach(c => c.classList.remove('active'));
        document.getElementById('assetCardStudentVideo')?.classList.add('active');
        tabInspDetails?.click();
        document.querySelector('.sidebar-tab-pill[data-tab="pillar2"]')?.click();
      });

      document.getElementById('assetCardTvMedia')?.addEventListener('click', () => {
        document.querySelectorAll('.capcut-asset-card').forEach(c => c.classList.remove('active'));
        document.getElementById('assetCardTvMedia')?.classList.add('active');
        tabInspDetails?.click();
        document.querySelector('.sidebar-tab-pill[data-tab="pillar5"]')?.click();
      });

      document.getElementById('assetCardStudioTheme')?.addEventListener('click', () => {
        document.querySelectorAll('.capcut-asset-card').forEach(c => c.classList.remove('active'));
        document.getElementById('assetCardStudioTheme')?.classList.add('active');
        tabInspDetails?.click();
        document.querySelector('.sidebar-tab-pill[data-tab="pillar1"]')?.click();
      });

      document.getElementById('assetCardSfxPack')?.addEventListener('click', () => {
        document.querySelector('.capcut-media-tab[data-mediatab="audio"]')?.click();
      });

      // 6. CapCut Smart Suggestions Analyzer
      document.getElementById('btnCapcutAnalyze')?.addEventListener('click', () => {
        document.getElementById('btnAutoBeautyEnhance')?.click();
        showToast('✦ AI CapCut đã tối ưu màu sắc & âm thanh đạt chuẩn phát sóng TV!');
      });
    }

    window.addEventListener('DOMContentLoaded', async () => {
      initStudioTooltips();
      initMobileViewSwitcher();
      initCapCutProLayout();
      setAppUIMode('simple');
      setStudentBgMode('ai_auto');
      initMediaPipeSelfie();
      setTimeout(restoreStudentVideoFromStorage, 600);
      try {
        await loadAllCustomFontsFromDB();
        updateFontSelectorsUI();
      } catch (eF) {
        console.warn('Init fonts error:', eF);
      }
      try {
        await loadAllCustomSfxFromDB();
      } catch (eS) {
        console.warn('Init sfx error:', eS);
      }
    });


