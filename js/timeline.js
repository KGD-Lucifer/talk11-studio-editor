/**
 * TALK11 BROADCAST STUDIO - NLE TIMELINE CONTROLLER & CAPCUT PC SHORTCUTS
 * Multitrack ruler, scrubber, split/trim/ripple edit, playback speed, and keyboard controls.
 */

    // COLLAPSIBLE ACCORDION & SIDEBAR CATEGORY HANDLERS
    // ----------------------------------------------------
    
    // GLOBAL POINTER HELPERS (TOUCH & MOUSE CLIENT COORDS)
    function getPointerClientX(e) {
      if (!e) return 0;
      if (e.touches && e.touches.length > 0) return e.touches[0].clientX;
      if (e.changedTouches && e.changedTouches.length > 0) return e.changedTouches[0].clientX;
      return e.clientX || 0;
    }
    function getPointerClientY(e) {
      if (!e) return 0;
      if (e.touches && e.touches.length > 0) return e.touches[0].clientY;
      if (e.changedTouches && e.changedTouches.length > 0) return e.changedTouches[0].clientY;
      return e.clientY || 0;
    }
    window.getPointerClientX = getPointerClientX;
    window.getPointerClientY = getPointerClientY;

    function initCollapsibleSections() {
      document.querySelectorAll('.section-header-row').forEach(header => {
        header.addEventListener('click', (e) => {
          if (e.target.tagName === 'INPUT' || e.target.tagName === 'LABEL' || e.target.closest('label') || e.target.closest('.btn-primary') || e.target.closest('.btn-secondary')) return;
          
          const targetId = header.getAttribute('data-target');
          const body = document.getElementById(targetId);
          const icon = header.querySelector('.collapse-icon');
          const toggleBtn = header.querySelector('.btn-toggle-section .toggle-text');
          
          if (!body) return;
          const isCollapsed = body.classList.toggle('collapsed');
          
          if (icon) icon.textContent = isCollapsed ? '▶' : '▼';
          if (toggleBtn) toggleBtn.textContent = isCollapsed ? 'Mở rộng' : 'Thu gọn';
        });
      });

      document.querySelectorAll('.btn-toggle-section').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const targetId = btn.getAttribute('data-target');
          const body = document.getElementById(targetId);
          const header = btn.closest('.section-container')?.querySelector('.section-header-row');
          const icon = header?.querySelector('.collapse-icon');
          const toggleBtn = btn.querySelector('.toggle-text');

          if (!body) return;
          const isCollapsed = body.classList.toggle('collapsed');

          if (icon) icon.textContent = isCollapsed ? '▶' : '▼';
          if (toggleBtn) toggleBtn.textContent = isCollapsed ? 'Mở rộng' : 'Thu gọn';
        });
      });

      // Quick Expand / Collapse All
      const btnExpandAll = document.getElementById('btnExpandAllSidebar');
      if (btnExpandAll) {
        btnExpandAll.addEventListener('click', () => {
          document.querySelectorAll('.sidebar .section-collapsible-body').forEach(body => {
            body.classList.remove('collapsed');
          });
          document.querySelectorAll('.sidebar .collapse-icon').forEach(icon => {
            icon.textContent = '▼';
          });
          document.querySelectorAll('.sidebar .btn-toggle-section .toggle-text').forEach(t => {
            t.textContent = 'Thu gọn';
          });
        });
      }

      const btnCollapseAll = document.getElementById('btnCollapseAllSidebar');
      if (btnCollapseAll) {
        btnCollapseAll.addEventListener('click', () => {
          document.querySelectorAll('.sidebar .section-collapsible-body').forEach(body => {
            body.classList.add('collapsed');
          });
          document.querySelectorAll('.sidebar .collapse-icon').forEach(icon => {
            icon.textContent = '▶';
          });
          document.querySelectorAll('.sidebar .btn-toggle-section .toggle-text').forEach(t => {
            t.textContent = 'Mở rộng';
          });
        });
      }

      // Helper: Thu gọn toàn bộ các mục trong sidebar
      function collapseAllSidebarSections() {
        document.querySelectorAll('.sidebar .section-collapsible-body').forEach(body => {
          body.classList.add('collapsed');
        });
        document.querySelectorAll('.sidebar .collapse-icon').forEach(icon => {
          icon.textContent = '▶';
        });
        document.querySelectorAll('.sidebar .btn-toggle-section .toggle-text').forEach(t => {
          t.textContent = 'Mở rộng';
        });
      }

      // Helper: Tự mở rộng tất cả các section thuộc category được chỉ định
      function expandCategorySections(categoryKey) {
        document.querySelectorAll('.sidebar [data-category]').forEach(sec => {
          const cat = sec.getAttribute('data-category') || '';
          if (cat.split(/\s+/).includes(categoryKey) || cat === categoryKey) {
            const body = sec.querySelector('.section-collapsible-body');
            if (body) body.classList.remove('collapsed');
            const icon = sec.querySelector('.collapse-icon');
            if (icon) icon.textContent = '▼';
            const toggleBtn = sec.querySelector('.btn-toggle-section .toggle-text');
            if (toggleBtn) toggleBtn.textContent = 'Thu gọn';
          }
        });
      }

      // Category Segmented Tabs Filtering (CapCut PC Style)
      const tabs = document.querySelectorAll('.sidebar-tab-pill');
      const categorySections = document.querySelectorAll('.sidebar [data-category]');
      const sidebarContainer = document.querySelector('.sidebar');

      tabs.forEach(tab => {
        tab.addEventListener('click', () => {
          tabs.forEach(t => t.classList.remove('active'));
          tab.classList.add('active');
          const filter = tab.getAttribute('data-tab');

          if (filter === 'all') {
            // Khi ở tab "Tất Cả": Hiển thị tất cả và đều ở trạng thái THU GỌN gọn gàng
            categorySections.forEach(sec => {
              sec.classList.remove('sidebar-hidden-by-tab');
            });
            collapseAllSidebarSections();
            if (sidebarContainer) {
              sidebarContainer.scrollTo({ top: 0, behavior: 'smooth' });
            }
          } else {
            // Khi ấn vào các ô bên cạnh: Lọc hiển thị danh mục đó, TỰ ĐỘNG MỞ RỘNG và NHẢY ĐẾN
            categorySections.forEach(sec => {
              const cat = sec.getAttribute('data-category') || '';
              if (cat.split(/\s+/).includes(filter) || cat === filter) {
                sec.classList.remove('sidebar-hidden-by-tab');
              } else {
                sec.classList.add('sidebar-hidden-by-tab');
              }
            });

            // Tự mở rộng các khối thuộc danh mục đang chọn
            expandCategorySections(filter);

            // Nhảy đến (scroll to) section đầu tiên của danh mục đó
            const targetSec = Array.from(categorySections).find(sec => {
              const cat = sec.getAttribute('data-category') || '';
              return (cat.split(/\s+/).includes(filter) || cat === filter) && !sec.classList.contains('sidebar-hidden-by-tab');
            });
            if (targetSec) {
              setTimeout(() => {
                targetSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, 40);
            }
          }
        });
      });

      // Mặc định ban đầu khi tải ứng dụng (đang ở tab "Tất Cả"): tất cả đều ở trạng thái THU GỌN
      collapseAllSidebarSections();
    }

    // ----------------------------------------------------
    // DYNAMIC DURATION & TIMELINE SYNC FUNCTIONS
    // ----------------------------------------------------
    function getNewSlotDuration() {
      const inp = document.getElementById('inputNewSlotDuration');
      const dur = inp ? parseInt(inp.value, 10) : 15;
      return isNaN(dur) || dur <= 0 ? 15 : dur;
    }

    function getLastMediaEndSec() {
      if (!mediaSlots || mediaSlots.length === 0) return totalDurationSec;
      return Math.max(...mediaSlots.map(s => s.endSec));
    }

    function getFinalExportDuration() {
      const lastMediaEnd = getLastMediaEndSec();
      const timelineDuration = Math.max(totalDurationSec, lastMediaEnd);
      if (isSilenceCutEnabled && studentStitchedClips && studentStitchedClips.length > 0) {
        const stitchedDuration = studentStitchedClips[studentStitchedClips.length - 1].timelineEnd;
        return Math.max(2, Math.round(Math.max(stitchedDuration, timelineDuration)));
      }
      if (enableStudentVideo && studentVideoElem && (studentVideoDuration > 0 || rawStudentVideoDuration > 0)) {
        const videoDuration = rawStudentVideoDuration || studentVideoDuration;
        return Math.max(2, Math.round(Math.max(videoDuration, timelineDuration)));
      }
      // Cho đến ảnh cuối cùng khi xuất mới tính là hết
      return Math.max(2, timelineDuration);
    }

    function updateExportButtonText() {
      const btnExportText = document.getElementById('btnExportText');
      const dur = getFinalExportDuration();
      const selectFpsElem = document.getElementById('selectExportFps');
      const fps = selectFpsElem ? (parseInt(selectFpsElem.value, 10) || 60) : 60;
      if (btnExportText) {
        btnExportText.textContent = `🎬 Xuất Video Full HD (${dur}s • ${fps}FPS)`;
      } else if (btnQuickStudio60s) {
        btnQuickStudio60s.textContent = `🎬 Xuất Video Full HD (${dur}s • ${fps}FPS)`;
      }
      const wizExpBtn = document.getElementById('btnWizExportVideo');
      if (wizExpBtn) {
        wizExpBtn.textContent = `⚡ TẠO & XUẤT BẢN TIN FULL HD (${dur}s • ${fps}FPS)`;
      }
      const badgeLiveFps = document.getElementById('badgeLiveFps');
      if (badgeLiveFps) {
        badgeLiveFps.textContent = `● ${fps}FPS`;
      }
      const statusBadge = document.getElementById('badgeAiSegmentStatus');
      if (statusBadge && typeof selfieSegmentationReady !== 'undefined' && selfieSegmentationReady) {
        statusBadge.textContent = `🤖 AI Tách Người ${fps}FPS`;
      }
    }

    const selectExportFps = document.getElementById('selectExportFps');
    if (selectExportFps) {
      selectExportFps.addEventListener('change', () => {
        updateExportButtonText();
      });
    }

    function syncDurationUI() {
      const lastEnd = getLastMediaEndSec();
      if (lastEnd > totalDurationSec) {
        totalDurationSec = lastEnd;
      }

      const inputCustom = document.getElementById('inputCustomTotalDuration');
      if (inputCustom && parseInt(inputCustom.value, 10) !== totalDurationSec) {
        inputCustom.value = totalDurationSec;
      }

      updateExportButtonText();
      renderRuler();
      renderTimelineTrackBlocks();

      if (playbackTimeDisplay) {
        playbackTimeDisplay.textContent = `${formatTimePrecise(previewCurrentSec)} / ${formatTimePrecise(totalDurationSec)}`;
      }
    }

    // ----------------------------------------------------
    // RENDER SIDEBAR & TIMELINE UI
    // ----------------------------------------------------
    function renderRuler() {
      timelineRuler.innerHTML = '';
      const totalPx = totalDurationSec * timelineZoomPxPerSec;
      timelineTracksContainer.style.width = `${totalPx + 140}px`;

      let stepSec = 5;
      if (totalDurationSec > 300) stepSec = 30;
      else if (totalDurationSec > 120) stepSec = 10;

      for (let sec = 0; sec <= totalDurationSec; sec += stepSec) {
        const mark = document.createElement('div');
        mark.className = 'ruler-mark';
        mark.style.left = `${sec * timelineZoomPxPerSec}px`;
        mark.textContent = `${sec}s`;
        timelineRuler.appendChild(mark);
      }
    }

    
    // ----------------------------------------------------
    // TIMELINE STUDENT VIDEO TRACK UI (DRAGGABLE TIMELINE BLOCK)
    // ----------------------------------------------------
    function renderStudentVideoTrackUI() {
      const trackContent = document.getElementById('trackStudentVideoContent');
      if (!trackContent) return;
      trackContent.innerHTML = '';

      if (!studentVideoElem || (studentVideoDuration <= 0 && rawStudentVideoDuration <= 0)) {
        const placeholder = document.createElement('div');
        placeholder.style.cssText = 'font-size: 9.5px; color: #64748B; padding: 5px 8px; font-style: italic; display: flex; align-items: center; gap: 4px;';
        placeholder.innerHTML = '<span>📹 Chưa tải video BTV nhí (Bấm nút bên trái để tải lên)</span>';
        trackContent.appendChild(placeholder);
        return;
      }

      const dur = (studentVideoDuration > 0) ? studentVideoDuration : (rawStudentVideoDuration || 60);
      const block = document.createElement('div');
      const isSelected = isTimelineItemSelected('student', 'student_video');
      block.className = `timeline-block block-student-video ${isSelected ? 'selected-clip' : ''}`;
      block.id = 'timelineStudentVideoBlock';
      const leftPx = (studentTimeOffset || 0) * timelineZoomPxPerSec;
      const widthPx = Math.max(35, dur * timelineZoomPxPerSec);
      block.style.left = `${leftPx}px`;
      block.style.width = `${widthPx}px`;

      const isAiMatting = (studentChromaMode === 'ai_auto');
      const cutoutBadgeText = isAiMatting ? '✨ AI Đã Tách' : (studentChromaMode === 'room' ? '🏠 Nền Gốc' : '🟢 Phông Xanh');
      const cutoutBadgeColor = isAiMatting ? '#34D399' : '#94A3B8';
      const cutoutBadgeBg = isAiMatting ? 'rgba(16,185,129,0.3)' : 'rgba(0,0,0,0.35)';

      // High-resolution Speech Waveform Track Graphic (CapCut Pro Standard - Real Decoded Audio Peaks)
      let waveSvgBars = '';
      const numBars = Math.max(14, Math.min(160, Math.floor(widthPx / 3.8)));
      if (studentAudioPeaks && studentAudioPeaks.length > 0) {
        for (let bi = 0; bi < numBars; bi++) {
          const pIdx = Math.floor((bi / numBars) * studentAudioPeaks.length);
          const peak = studentAudioPeaks[pIdx] || 0;
          // Silence (< 0.05) is visibly flat at 1.5px; speech bars scale dynamically up to 14px
          const barH = peak < 0.05 ? 1.5 : Math.max(2, Math.min(14, Math.round(1.5 + peak * 12.5)));
          const fillColor = peak < 0.05 ? 'rgba(148, 163, 184, 0.35)' : 'rgba(52, 211, 153, 0.85)';
          waveSvgBars += `<rect x="${bi * 3.8}" y="${15 - barH}" width="2.2" height="${barH}" rx="1" fill="${fillColor}"/>`;
        }
      } else {
        // Subtle baseline flat line when video audio is not yet decoded or silent
        for (let bi = 0; bi < numBars; bi++) {
          waveSvgBars += `<rect x="${bi * 3.8}" y="13.5" width="2.2" height="1.5" rx="1" fill="rgba(148, 163, 184, 0.35)"/>`;
        }
      }

      block.innerHTML = `
        <div style="position: absolute; bottom: 2px; left: 4px; right: 4px; height: 16px; pointer-events: none; overflow: hidden; opacity: 0.85;">
          <svg width="100%" height="16" style="overflow: visible;">${waveSvgBars}</svg>
        </div>
        <div style="position: relative; z-index: 2; display: flex; align-items: center; justify-content: space-between; width: 100%; pointer-events: none; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; padding: 0 4px;">
          <span style="font-weight: 800; font-size: 10.5px; color: #FFFFFF;">🎙️ ${anchorName || 'BTV Nhí'} (${studentTimeOffset}s - ${Math.round(studentTimeOffset + dur)}s)</span>
          <div style="display: flex; gap: 4px; align-items: center;">
            <span style="font-size: 8px; color: ${cutoutBadgeColor}; font-weight: 800; background: ${cutoutBadgeBg}; padding: 1px 4px; border-radius: 3px; border: 1px solid rgba(255,255,255,0.15);">${cutoutBadgeText}</span>
            <span style="font-size: 8px; opacity: 0.85; background: rgba(0,0,0,0.25); padding: 1px 3px; border-radius: 3px;">↔️ Dời</span>
          </div>
        </div>
      `;

      block.addEventListener('click', (e) => {
        selectTimelineItem('student', 'student_video', e.shiftKey);
      });
    // Helper to get touch or mouse client coordinates across mobile & desktop
    function getPointerClientX(e) {
      if (!e) return 0;
      if (e.touches && e.touches.length > 0) return e.touches[0].clientX;
      if (e.changedTouches && e.changedTouches.length > 0) return e.changedTouches[0].clientX;
      return e.clientX || 0;
    }
    function getPointerClientY(e) {
      if (!e) return 0;
      if (e.touches && e.touches.length > 0) return e.touches[0].clientY;
      if (e.changedTouches && e.changedTouches.length > 0) return e.changedTouches[0].clientY;
      return e.clientY || 0;
    }

    block.title = `Video BTV Nhí (${dur.toFixed(1)}s). Bấm giữ kéo sang trái/phải để dời thời gian xuất hiện trên timeline.`;

    // Drag timeline student video block (Mouse & Touch supported)
    const startDragStudentBlock = (ev) => {
      ev.stopPropagation();
      const startX = getPointerClientX(ev);
      if (startX === undefined || isNaN(startX)) return;
      const origOffset = studentTimeOffset || 0;
      let didMove = false;

      const onMouseMove = (moveEv) => {
        const curX = getPointerClientX(moveEv);
        if (curX === undefined || isNaN(curX)) return;
        const diffPx = curX - startX;
        if (Math.abs(diffPx) > 3) didMove = true;
        const diffSec = Math.round(diffPx / timelineZoomPxPerSec);
        let newOffset = Math.max(0, Math.min(totalDurationSec - 3, origOffset + diffSec));

        // HÍT NAM CHÂM (MAGNETIC SNAPPING CHUẨN CAPCUT / NLE)
        if (isTimelineSnapping) {
          const snapTargets = [0, previewCurrentSec];
          mediaSlots.forEach(s => snapTargets.push(s.startSec, s.endSec));
          subtitlesList.forEach(s => { if (!s.hidden) snapTargets.push(s.startSec, s.endSec); });
          for (const target of snapTargets) {
            if (Math.abs(newOffset - target) <= 0.35) {
              newOffset = target;
              break;
            }
          }
        }

        block.style.left = `${newOffset * timelineZoomPxPerSec}px`;
        block.classList.add('is-dragging');
        if (moveEv.cancelable) moveEv.preventDefault();
      };

      const onMouseUp = (upEv) => {
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
        window.removeEventListener('touchmove', onMouseMove);
        window.removeEventListener('touchend', onMouseUp);
        window.removeEventListener('touchcancel', onMouseUp);
        block.classList.remove('is-dragging');
        if (didMove) {
          const endX = getPointerClientX(upEv) || startX;
          const diffPx = endX - startX;
          const diffSec = Math.round(diffPx / timelineZoomPxPerSec);
          let finalOffset = Math.max(0, Math.min(totalDurationSec - 3, origOffset + diffSec));

          if (isTimelineSnapping) {
            const snapTargets = [0, previewCurrentSec];
            mediaSlots.forEach(s => snapTargets.push(s.startSec, s.endSec));
            subtitlesList.forEach(s => { if (!s.hidden) snapTargets.push(s.startSec, s.endSec); });
            for (const target of snapTargets) {
              if (Math.abs(finalOffset - target) <= 0.35) {
                finalOffset = target;
                break;
              }
            }
          }

          studentTimeOffset = finalOffset;
          renderStudentVideoTrackUI();
          try { render(previewCurrentSec); } catch(e) {}
          pushUndoState('Di chuyển thời điểm video BTV');
          showToast(`✓ Đã dời video BTV bắt đầu từ: ${studentTimeOffset}s`);
        }
      };

      window.addEventListener('mousemove', onMouseMove, { passive: false });
      window.addEventListener('mouseup', onMouseUp);
      window.addEventListener('touchmove', onMouseMove, { passive: false });
      window.addEventListener('touchend', onMouseUp);
      window.addEventListener('touchcancel', onMouseUp);
    };

    block.addEventListener('mousedown', startDragStudentBlock);
    block.addEventListener('touchstart', startDragStudentBlock, { passive: false });

    trackContent.appendChild(block);
  }

    function renderMediaSlotsUI() {
      mediaSlotsList.innerHTML = '';
      trackMediaContent.innerHTML = '';

      mediaSlots.forEach((slot, idx) => {
        // 1. Sidebar slot card
        const card = document.createElement('div');
        card.className = 'media-slot-card';
        card.id = `media_card_${slot.id}`;

        card.innerHTML = `
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px;">
            <div style="font-size: 11px; font-weight: 800; color: #FFB703; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
              #${idx + 1} ${slot.title}
            </div>
            <div style="display: flex; align-items: center; gap: 4px;">
              <span style="font-size: 9.5px; background: rgba(255,255,255,0.1); padding: 1px 4px; border-radius: 4px; color: #CBD5E1;">
                ${slot.mediaType === 'video' ? '🎬 Video' : '🖼️ Ảnh'}
              </span>
              <button type="button" class="btn btn-secondary btn-del-media" data-id="${slot.id}" style="padding: 1px 5px; font-size: 10px; color: #F87171;">🗑️</button>
            </div>
          </div>

          <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 10.5px; color: #94A3B8;">
            <div style="display: flex; align-items: center; gap: 4px;">
              <span>Từ:</span>
              <input type="number" class="form-control input-media-start" data-id="${slot.id}" min="0" max="1800" value="${slot.startSec}" style="width: 44px; padding: 2px 4px; text-align: center; color: #FFB703; font-weight: 800; font-size: 10.5px;">
              <span>s ➔ Đến:</span>
              <input type="number" class="form-control input-media-end" data-id="${slot.id}" min="1" max="1800" value="${slot.endSec}" style="width: 44px; padding: 2px 4px; text-align: center; color: #FFB703; font-weight: 800; font-size: 10.5px;">
              <span>s</span>
            </div>
            <label class="btn btn-secondary" style="padding: 2px 6px; font-size: 10px; cursor: pointer; border-color: rgba(255,107,0,0.4); color: #FFB703;">
              📁 File
              <input type="file" class="input-slot-file" data-id="${slot.id}" accept="image/*,video/*" style="display: none;">
            </label>
          </div>
        `;
        mediaSlotsList.appendChild(card);

        // 2. Timeline Track Block
        const block = document.createElement('div');
        const isSelected = isTimelineItemSelected('media', slot.id);
        block.className = `timeline-block block-media ${isSelected ? 'selected-clip' : ''}`;
        block.id = `media_block_${slot.id}`;
        block.style.left = `${slot.startSec * timelineZoomPxPerSec}px`;
        block.style.width = `${Math.max(20, (slot.endSec - slot.startSec) * timelineZoomPxPerSec)}px`;
        block.textContent = `${idx + 1}. ${slot.fileName || slot.title}`;
        block.title = `${slot.title} (${slot.startSec}s - ${slot.endSec}s) [Nhấp để chọn / Phím C để cắt]`;

        block.addEventListener('click', (e) => {
          e.stopPropagation();
          if (activeTimelineTool === 'razor') {
            selectTimelineItem('media', slot.id, e.shiftKey);
            saveTimelineState('Split Clip');
            splitSlotAtPlayhead();
            return;
          }
          if (activeTimelineTool === 'zoom') {
            document.getElementById('btnZoomIn')?.click();
            return;
          }
          if (activeTimelineTool === 'track-select') {
            selectedTimelineItems = [];
            mediaSlots.filter(item => item.startSec >= slot.startSec).forEach(item => {
              selectedTimelineItems.push({ type: 'media', id: item.id });
            });
            selectedTimelineItem = selectedTimelineItems[selectedTimelineItems.length - 1] || null;
            renderTimelineTrackBlocks();
            return;
          }
          if (activeTimelineTool === 'ripple' || activeTimelineTool === 'trim') {
            selectTimelineItem('media', slot.id, e.shiftKey);
            saveTimelineState('Timeline Trim Tool');
            if (activeTimelineTool === 'ripple') rippleTrimLeft();
            else rippleTrimRight();
            return;
          }
          if (activeTimelineTool === 'rate') {
            selectTimelineItem('media', slot.id, e.shiftKey);
            togglePlaybackSpeed();
            return;
          }
          if (activeTimelineTool === 'rolling') {
            selectTimelineItem('media', slot.id, e.shiftKey);
            const at = Math.round(previewCurrentSec * 10) / 10;
            const idx = mediaSlots.findIndex(item => item.id === slot.id);
            if (idx > 0 && Math.abs(at - slot.startSec) <= Math.abs(at - slot.endSec)) {
              const prev = mediaSlots[idx - 1];
              const clamped = Math.max(prev.startSec + 0.2, Math.min(slot.endSec - 0.2, at));
              saveTimelineState('Rolling Edit');
              prev.endSec = clamped;
              slot.startSec = clamped;
              renderTimelineTrackBlocks();
              try { render(previewCurrentSec); } catch(err) {}
              showToast(`↔️ [Rolling] Đã cuộn điểm cắt tới ${clamped}s`);
            } else if (idx >= 0 && idx < mediaSlots.length - 1) {
              const next = mediaSlots[idx + 1];
              const clamped = Math.max(slot.startSec + 0.2, Math.min(next.endSec - 0.2, at));
              saveTimelineState('Rolling Edit');
              slot.endSec = clamped;
              next.startSec = clamped;
              renderTimelineTrackBlocks();
              try { render(previewCurrentSec); } catch(err) {}
              showToast(`↔️ [Rolling] Đã cuộn điểm cắt tới ${clamped}s`);
            } else {
              showToast('⚠️ Cần clip liền kề để thực hiện Rolling Edit.');
            }
            return;
          }
          if (activeTimelineTool === 'slip' || activeTimelineTool === 'slide') {
            selectTimelineItem('media', slot.id, e.shiftKey);
            nudgeSelectedItems(e.shiftKey ? -5 : 5);
            showToast(`🎞️ [${activeTimelineTool.toUpperCase()}] Đã dịch chuyển clip ${slot.title}`);
            return;
          }
          selectTimelineItem('media', slot.id, e.shiftKey);
        });

        block.addEventListener('pointerdown', event => {
          if (!event.altKey || event.button !== 0 || !trackMediaContent) return;
          event.preventDefault();
          event.stopPropagation();
          const timelineScroll = document.getElementById('timelineScrollArea');
          const grabOffset = event.clientX - block.getBoundingClientRect().left;
          const ghost = document.createElement('div');
          ghost.className = `${block.className} is-dragging`;
          ghost.textContent = `${slot.fileName || slot.title} (Bản sao)`;
          ghost.style.cssText = block.style.cssText;
          ghost.style.opacity = '0.72';
          ghost.style.pointerEvents = 'none';
          ghost.style.border = '1px dashed #5EEAD4';
          ghost.style.zIndex = '10';
          trackMediaContent.appendChild(ghost);
          let nextStartSec = slot.startSec;
          let didMove = false;
          const move = moveEvent => {
            const rect = trackMediaContent.getBoundingClientRect();
            const scrollLeft = timelineScroll ? timelineScroll.scrollLeft : 0;
            const leftPx = Math.max(0, moveEvent.clientX - rect.left + scrollLeft - grabOffset);
            nextStartSec = Math.round((leftPx / timelineZoomPxPerSec) * 10) / 10;
            ghost.style.left = `${nextStartSec * timelineZoomPxPerSec}px`;
            if (Math.abs(moveEvent.clientX - event.clientX) > 3) didMove = true;
          };
          const end = endEvent => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', end);
            window.removeEventListener('pointercancel', end);
            ghost.remove();
            if (!didMove || endEvent.type === 'pointercancel') return;
            saveTimelineState('Alt-drag Duplicate Clip');
            const duration = slot.endSec - slot.startSec;
            const copy = {
              ...slot,
              id: `slot_${Date.now()}`,
              title: `${slot.title} (Bản sao)`,
              startSec: nextStartSec,
              endSec: nextStartSec + duration
            };
            mediaSlots.push(copy);
            mediaSlots.sort((a, b) => a.startSec - b.startSec);
            totalDurationSec = Math.max(totalDurationSec, copy.endSec);
            renderTimelineTrackBlocks();
            selectTimelineItem('media', copy.id);
          };
          window.addEventListener('pointermove', move);
          window.addEventListener('pointerup', end, { once: true });
          window.addEventListener('pointercancel', end, { once: true });
        });

        trackMediaContent.appendChild(block);
      });

      // Events for media slots
      mediaSlotsList.querySelectorAll('.input-media-start').forEach(inp => {
        inp.addEventListener('change', (e) => {
          const s = mediaSlots.find(x => x.id === e.target.getAttribute('data-id'));
          if (s) {
            s.startSec = Math.max(0, parseFloat(e.target.value) || 0);
            if (s.startSec >= s.endSec) {
              s.endSec = s.startSec + 5;
            }
            if (s.endSec > totalDurationSec) {
              totalDurationSec = s.endSec;
            }
            syncDurationUI();
          }
        });
      });
      mediaSlotsList.querySelectorAll('.input-media-end').forEach(inp => {
        inp.addEventListener('change', (e) => {
          const s = mediaSlots.find(x => x.id === e.target.getAttribute('data-id'));
          if (s) {
            s.endSec = Math.max(s.startSec + 1, parseFloat(e.target.value) || 1);
            if (s.endSec > totalDurationSec) {
              totalDurationSec = s.endSec;
            }
            syncDurationUI();
          }
        });
      });
      mediaSlotsList.querySelectorAll('.btn-del-media').forEach(btn => {
        btn.addEventListener('click', () => {
          if (mediaSlots.length <= 1) { showToast('⚠️ Cần giữ ít nhất 1 đoạn Media!'); return; }
          mediaSlots = mediaSlots.filter(x => x.id !== btn.getAttribute('data-id'));
          const maxEnd = getLastMediaEndSec();
          if (totalDurationSec > maxEnd) {
            totalDurationSec = Math.max(5, maxEnd);
          }
          syncDurationUI();
          renderMediaSlotsUI();
          showToast(`✓ Đã xóa đoạn Media. Thời lượng cập nhật: ${totalDurationSec}s`);
        });
      });
      mediaSlotsList.querySelectorAll('.input-slot-file').forEach(inp => {
        inp.addEventListener('change', (e) => {
          const s = mediaSlots.find(x => x.id === inp.getAttribute('data-id'));
          if (s && e.target.files[0]) handleFileForSlot(s, e.target.files[0]);
        });
      });
    }

    function handleFileForSlot(slot, file) {
      slot.fileName = file.name;
      try { saveMediaToVault(file, 'tv_slot'); } catch(e) {}
      if (file.type.startsWith('video/')) {
        const vid = document.createElement('video');
        vid.src = URL.createObjectURL(file);
        vid.muted = true;
        vid.playsInline = true;
        vid.loop = true;
        vid.play().catch(() => {});
        slot.mediaType = 'video';
        slot.mediaElement = vid;
        slot.title = `🎬 Video: ${file.name.substring(0, 24)}`;
        showToast(`✓ Đã nạp Video: ${file.name}`);
      } else {
        const reader = new FileReader();
        reader.onload = (ev) => {
          const img = new Image();
          img.onload = () => {
            slot.mediaType = 'image';
            slot.mediaElement = img;
            slot.title = `🖼️ Ảnh: ${file.name.substring(0, 24)}`;
            renderMediaSlotsUI();
            showToast(`✓ Đã nạp Ảnh: ${file.name}`);
          };
          img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
      }
      renderMediaSlotsUI();
    }


    // SOUND EFFECTS UI & TIMELINE (MOVABLE & HIDEABLE)
    // ----------------------------------------------------
    function toggleSfxVisibility(enabled) {
      enableSoundFX = enabled;
      if (chkEnableSoundFX) chkEnableSoundFX.checked = enableSoundFX;
      if (btnToggleSfxTrack) btnToggleSfxTrack.textContent = enableSoundFX ? '🔊' : '🔇';
      if (sfxStatusBadge) {
        sfxStatusBadge.textContent = enableSoundFX ? '🔊 Đang bật' : '🔇 Đã tắt';
        sfxStatusBadge.style.color = enableSoundFX ? '#34D399' : '#EF4444';
      }
      if (trackSfxRow) trackSfxRow.classList.toggle('track-muted', !enableSoundFX);
      renderSoundFXUI();
      showToast(enableSoundFX ? '🔊 Đã bật hiệu ứng âm thanh SFX' : '🔇 Đã tắt toàn bộ hiệu ứng âm thanh SFX');
    }

    if (chkEnableSoundFX) {
      chkEnableSoundFX.addEventListener('change', (e) => {
        toggleSfxVisibility(e.target.checked);
      });
    }

    if (btnToggleSfxTrack) {
      btnToggleSfxTrack.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleSfxVisibility(!enableSoundFX);
      });
    }

    if (btnClearAllSFX) {
      btnClearAllSFX.addEventListener('click', () => {
        if (soundFxTimeline.length === 0) {
          showToast('Timeline chưa có hiệu ứng âm thanh nào!');
          return;
        }
        soundFxTimeline = [];
        renderSoundFXUI();
        showToast('✓ Đã xóa tất cả hiệu ứng âm thanh khỏi Timeline!');
      });
    }

    function renderSoundFXUI() {
      sfxGrid.innerHTML = '';
      trackSfxContent.innerHTML = '';
      if (sfxTimelineListContainer) sfxTimelineListContainer.innerHTML = '';
      if (sfxCountBadge) sfxCountBadge.textContent = `${soundFxTimeline.length} hiệu ứng`;

      // 1. Built-in Sound Library buttons
      soundLibrary.forEach(sfx => {
        const card = document.createElement('div');
        card.className = 'sfx-btn-card';
        card.draggable = true;
        card.setAttribute('data-sfxid', sfx.id);

        card.innerHTML = `
          <div style="font-size: 10px; font-weight: 700; color: #F8FAFC; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${sfx.desc}">
            ${sfx.name}
          </div>
          <div style="display: flex; gap: 3px;">
            <button type="button" class="btn btn-secondary btn-test-sfx" data-sfxid="${sfx.id}" style="padding: 1px 4px; font-size: 9.5px;" title="Nghe thử">▶️</button>
            <button type="button" class="btn btn-primary btn-add-sfx" data-sfxid="${sfx.id}" style="padding: 1px 4px; font-size: 9.5px;" title="Thêm vào thời gian hiện tại">+</button>
          </div>
        `;

        card.addEventListener('dragstart', (e) => {
          e.dataTransfer.setData('text/plain', sfx.id);
        });

        sfxGrid.appendChild(card);
      });

      // 1.5 Custom Sound FX uploaded from Social Media
      if (customSfxList.length > 0) {
        const header = document.createElement('div');
        header.style.gridColumn = '1 / -1';
        header.style.fontSize = '10px';
        header.style.fontWeight = '800';
        header.style.color = '#34D399';
        header.style.margin = '5px 0 2px 0';
        header.style.display = 'flex';
        header.style.alignItems = 'center';
        header.style.justifyContent = 'space-between';
        header.innerHTML = `<span>🎵 ÂM THANH BẠN ĐÃ NẠP TỪ MXH (${customSfxList.length}):</span>`;
        sfxGrid.appendChild(header);

        customSfxList.forEach(sfx => {
          const card = document.createElement('div');
          card.className = 'sfx-btn-card';
          card.style.borderColor = 'rgba(16, 185, 129, 0.4)';
          card.draggable = true;
          card.setAttribute('data-sfxid', sfx.id);

          card.innerHTML = `
            <div style="font-size: 10px; font-weight: 700; color: #A7F3D0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${sfx.name} (${sfx.duration ? sfx.duration.toFixed(1) : ''}s)">
              ${sfx.name} <span style="font-size: 8.5px; opacity: 0.7;">(${sfx.duration ? sfx.duration.toFixed(1) + 's' : ''})</span>
            </div>
            <div style="display: flex; gap: 3px;">
              <button type="button" class="btn btn-secondary btn-test-sfx" data-sfxid="${sfx.id}" style="padding: 1px 4px; font-size: 9.5px;" title="Nghe thử">▶️</button>
              <button type="button" class="btn btn-primary btn-add-sfx" data-sfxid="${sfx.id}" style="padding: 1px 4px; font-size: 9.5px;" title="Thêm vào thời gian hiện tại">+</button>
              <button type="button" class="btn btn-del-custom-sfx" data-sfxid="${sfx.id}" style="padding: 1px 4px; font-size: 9.5px; background: rgba(239,68,68,0.2); border: 1px solid rgba(239,68,68,0.4); color: #FCA5A5; cursor: pointer;" title="Xóa khỏi kho">🗑️</button>
            </div>
          `;

          card.addEventListener('dragstart', (e) => {
            e.dataTransfer.setData('text/plain', sfx.id);
          });

          card.querySelector('.btn-del-custom-sfx')?.addEventListener('click', (e) => {
            e.stopPropagation();
            deleteCustomSfxFromDB(sfx.id);
          });

          sfxGrid.appendChild(card);
        });
      }

      // Events for Library buttons
      sfxGrid.querySelectorAll('.btn-test-sfx').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          playSyntheticSFX(btn.getAttribute('data-sfxid'));
        });
      });

      sfxGrid.querySelectorAll('.btn-add-sfx').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const sfxId = btn.getAttribute('data-sfxid');
          const found = soundLibrary.find(x => x.id === sfxId) || customSfxList.find(x => x.id === sfxId);
          soundFxTimeline.push({
            id: 'sfx_' + Date.now(),
            sfxId: sfxId,
            timeSec: Math.round(previewCurrentSec),
            muted: false
          });
          soundFxTimeline.sort((a, b) => a.timeSec - b.timeSec);
          renderSoundFXUI();
          showToast(`✓ Đã thêm ${found ? found.name : sfxId} vào giây ${Math.round(previewCurrentSec)}s`);
        });
      });

      // 2. Timeline SFX Blocks (Interactive Draggable on Timeline)
      soundFxTimeline.forEach((inst) => {
        const libObj = soundLibrary.find(x => x.id === inst.sfxId) || customSfxList.find(x => x.id === inst.sfxId) || { name: inst.sfxId };
        const block = document.createElement('div');
        const isSelected = isTimelineItemSelected('sfx', inst.id);
        block.className = `timeline-block block-sfx ${inst.muted || !enableSoundFX ? 'block-muted' : ''} ${isSelected ? 'selected-clip' : ''}`;
        block.id = `sfx_inst_${inst.id}`;
        block.style.left = `${inst.timeSec * timelineZoomPxPerSec}px`;

        block.addEventListener('click', (e) => {
          e.stopPropagation();
          selectTimelineItem('sfx', inst.id, e.shiftKey);
        });

        block.innerHTML = `
          <span style="display: flex; align-items: center; gap: 3px;">
            <span>${inst.muted ? '🔇 ' : ''}${libObj.name} (${inst.timeSec}s)</span>
          </span>
          <span style="display: flex; align-items: center; gap: 4px; margin-left: 6px;">
            <span class="btn-sfx-toggle-mute" data-id="${inst.id}" style="cursor: pointer; opacity: 0.9;" title="${inst.muted ? 'Bật âm thanh' : 'Tắt tiếng'}">${inst.muted ? '🔇' : '🔊'}</span>
            <span class="del-sfx-inst" data-id="${inst.id}" style="cursor: pointer; font-size: 13px; font-weight: 800; color: #FCA5A5;" title="Xóa">×</span>
          </span>
        `;

        // Interactive Timeline Dragging for SFX Block (Mouse & Touch supported)
        const startDragSfxBlock = (ev) => {
          ev.stopPropagation();
          const startX = getPointerClientX(ev);
          if (startX === undefined || isNaN(startX)) return;
          const origSec = inst.timeSec;
          let didMove = false;

          const onMouseMove = (moveEv) => {
            const curX = getPointerClientX(moveEv);
            if (curX === undefined || isNaN(curX)) return;
            const diffPx = curX - startX;
            if (Math.abs(diffPx) > 3) didMove = true;
            const diffSec = Math.round(diffPx / timelineZoomPxPerSec);
            const targetSec = Math.max(0, Math.min(totalDurationSec, origSec + diffSec));
            block.style.left = `${targetSec * timelineZoomPxPerSec}px`;
            block.classList.add('is-dragging');
            if (moveEv.cancelable) moveEv.preventDefault();
          };

          const onMouseUp = (upEv) => {
            window.removeEventListener('mousemove', onMouseMove);
            window.removeEventListener('mouseup', onMouseUp);
            window.removeEventListener('touchmove', onMouseMove);
            window.removeEventListener('touchend', onMouseUp);
            window.removeEventListener('touchcancel', onMouseUp);
            block.classList.remove('is-dragging');
            if (didMove) {
              const endX = getPointerClientX(upEv) || startX;
              const diffPx = endX - startX;
              const diffSec = Math.round(diffPx / timelineZoomPxPerSec);
              inst.timeSec = Math.max(0, Math.min(totalDurationSec, origSec + diffSec));
              soundFxTimeline.sort((a, b) => a.timeSec - b.timeSec);
              renderSoundFXUI();
              showToast(`✓ Đã dời hiệu ứng "${libObj.name}" đến giây ${inst.timeSec}s`);
            }
          };

          window.addEventListener('mousemove', onMouseMove, { passive: false });
          window.addEventListener('mouseup', onMouseUp);
          window.addEventListener('touchmove', onMouseMove, { passive: false });
          window.addEventListener('touchend', onMouseUp);
          window.addEventListener('touchcancel', onMouseUp);
        };

        block.addEventListener('mousedown', startDragSfxBlock);
        block.addEventListener('touchstart', startDragSfxBlock, { passive: false });

        // Block Delete & Mute Events
        block.querySelector('.del-sfx-inst').addEventListener('click', (ev) => {
          ev.stopPropagation();
          soundFxTimeline = soundFxTimeline.filter(x => x.id !== inst.id);
          renderSoundFXUI();
          showToast(`✓ Đã xóa ${libObj.name}`);
        });

        block.querySelector('.btn-sfx-toggle-mute').addEventListener('click', (ev) => {
          ev.stopPropagation();
          inst.muted = !inst.muted;
          renderSoundFXUI();
          showToast(inst.muted ? `🔇 Đã tắt tiếng ${libObj.name}` : `🔊 Đã bật tiếng ${libObj.name}`);
        });

        trackSfxContent.appendChild(block);
      });

      // 3. Manager List in Sidebar Section 4 (Chỉnh giây, di chuyển, bật/tắt hoặc xóa)
      if (sfxTimelineListContainer) {
        if (soundFxTimeline.length === 0) {
          sfxTimelineListContainer.innerHTML = '<div style="font-size: 10px; color: #64748B; text-align: center; padding: 6px; background: rgba(0,0,0,0.2); border-radius: 4px;">Chưa có SFX nào trên Timeline (Bấm + ở trên để thêm)</div>';
        } else {
          soundFxTimeline.forEach((inst) => {
            const libObj = soundLibrary.find(x => x.id === inst.sfxId) || { name: inst.sfxId };
            const row = document.createElement('div');
            row.className = `sfx-inst-card ${inst.muted || !enableSoundFX ? 'sfx-muted' : ''}`;
            row.innerHTML = `
              <div style="font-size: 10px; font-weight: 700; color: #F1F5F9; display: flex; align-items: center; gap: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 105px;" title="${libObj.name}">
                <span>${libObj.name}</span>
              </div>
              <div style="display: flex; align-items: center; gap: 2px;">
                <button type="button" class="btn btn-secondary btn-sfx-shift-down" data-id="${inst.id}" style="padding: 1px 3px; font-size: 9px;" title="-1 giây">-1s</button>
                <input type="number" min="0" max="${totalDurationSec}" class="form-control input-sfx-sec" data-id="${inst.id}" value="${inst.timeSec}" style="width: 36px; padding: 1px 2px; text-align: center; font-size: 10px;" title="Giây phát">
                <span style="font-size: 9.5px; color: #94A3B8;">s</span>
                <button type="button" class="btn btn-secondary btn-sfx-shift-up" data-id="${inst.id}" style="padding: 1px 3px; font-size: 9px;" title="+1 giây">+1s</button>
                <button type="button" class="btn btn-secondary btn-test-sfx-row" data-sfxid="${inst.sfxId}" style="padding: 1px 4px; font-size: 9px;" title="Nghe thử">▶️</button>
                <button type="button" class="btn btn-secondary btn-mute-sfx-row" data-id="${inst.id}" style="padding: 1px 4px; font-size: 9px; ${inst.muted ? 'background: rgba(239, 68, 68, 0.2); color: #FCA5A5;' : ''}" title="${inst.muted ? 'Bật tiếng' : 'Tắt tiếng'}">${inst.muted ? '🔇' : '🔊'}</button>
                <button type="button" class="btn btn-secondary btn-del-sfx-row" data-id="${inst.id}" style="padding: 1px 4px; font-size: 9.5px; color: #F87171;" title="Xóa">×</button>
              </div>
            `;

            // Row Event Listeners
            row.querySelector('.btn-sfx-shift-down').addEventListener('click', () => {
              inst.timeSec = Math.max(0, inst.timeSec - 1);
              soundFxTimeline.sort((a, b) => a.timeSec - b.timeSec);
              renderSoundFXUI();
            });

            row.querySelector('.btn-sfx-shift-up').addEventListener('click', () => {
              inst.timeSec = Math.min(totalDurationSec, inst.timeSec + 1);
              soundFxTimeline.sort((a, b) => a.timeSec - b.timeSec);
              renderSoundFXUI();
            });

            row.querySelector('.input-sfx-sec').addEventListener('change', (e) => {
              inst.timeSec = Math.max(0, Math.min(totalDurationSec, parseInt(e.target.value) || 0));
              soundFxTimeline.sort((a, b) => a.timeSec - b.timeSec);
              renderSoundFXUI();
            });

            row.querySelector('.btn-test-sfx-row').addEventListener('click', () => {
              playSyntheticSFX(inst.sfxId);
            });

            row.querySelector('.btn-mute-sfx-row').addEventListener('click', () => {
              inst.muted = !inst.muted;
              renderSoundFXUI();
              showToast(inst.muted ? `🔇 Đã tắt tiếng ${libObj.name}` : `🔊 Đã bật tiếng ${libObj.name}`);
            });

            row.querySelector('.btn-del-sfx-row').addEventListener('click', () => {
              soundFxTimeline = soundFxTimeline.filter(x => x.id !== inst.id);
              renderSoundFXUI();
              showToast(`✓ Đã xóa ${libObj.name}`);
            });

            sfxTimelineListContainer.appendChild(row);
          });
        }
      }
    }

    // Allow dropping SFX onto SFX Track Content
    trackSfxContent.addEventListener('dragover', (e) => { e.preventDefault(); });
    trackSfxContent.addEventListener('drop', (e) => {
      e.preventDefault();
      const sfxId = e.dataTransfer.getData('text/plain');
      if (sfxId) {
        const rect = trackSfxContent.getBoundingClientRect();
        const dropX = e.clientX - rect.left;
        const dropSec = Math.max(0, Math.min(totalDurationSec, Math.round(dropX / timelineZoomPxPerSec)));
        soundFxTimeline.push({
          id: 'sfx_' + Date.now(),
          sfxId: sfxId,
          timeSec: dropSec,
          muted: false
        });
        soundFxTimeline.sort((a, b) => a.timeSec - b.timeSec);
        renderSoundFXUI();
        showToast(`✓ Đã thả SFX vào giây ${dropSec}s`);
      }
    });

    // ----------------------------------------------------
    // DRAG & DROP FOR MEDIA FILES
    // ----------------------------------------------------
    if (mainMediaDropzone) {
      mainMediaDropzone.addEventListener('click', () => inputDropzoneFile.click());
      mainMediaDropzone.addEventListener('dragover', (e) => { e.preventDefault(); mainMediaDropzone.classList.add('dragover'); });
      mainMediaDropzone.addEventListener('dragleave', () => mainMediaDropzone.classList.remove('dragover'));
      mainMediaDropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        mainMediaDropzone.classList.remove('dragover');
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          handleMultipleFilesDrop(e.dataTransfer.files);
        }
      });
    }

    if (inputDropzoneFile) {
      inputDropzoneFile.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length > 0) {
          handleMultipleFilesDrop(e.target.files);
        }
      });
    }

    function handleMultipleFilesDrop(files) {
      const clipDur = getNewSlotDuration();
      let currentEnd = 0;
      if (mediaSlots.length > 0) {
        currentEnd = Math.max(...mediaSlots.map(s => s.endSec));
      }
      let totalAddedSec = 0;
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        try { saveMediaToVault(f, 'tv_slot_batch'); } catch(e) {}
        const newSlot = {
          id: 'slot_' + Date.now() + '_' + i,
          title: f.name,
          mediaType: f.type.startsWith('video/') ? 'video' : 'image',
          fileName: f.name,
          mediaElement: null,
          startSec: currentEnd,
          endSec: currentEnd + clipDur,
          effect: selectedTvTransitionFx || 'tv_pop_bounce'
        };
        currentEnd = newSlot.endSec;
        totalAddedSec += clipDur;
        mediaSlots.push(newSlot);
        handleFileForSlot(newSlot, f);
      }
      // Tự động + thêm tổng số giây vào video trường quay
      totalDurationSec = Math.max(totalDurationSec + totalAddedSec, currentEnd);
      syncDurationUI();
      renderMediaSlotsUI();
      showToast(`✓ Đã thêm ${files.length} file (+${totalAddedSec}s). Tổng trường quay: ${totalDurationSec}s!`);
    }

    if (btnAddMediaSlot) {
      btnAddMediaSlot.addEventListener('click', () => {
        const clipDur = getNewSlotDuration();
        let lastEnd = 0;
        if (mediaSlots.length > 0) {
          lastEnd = Math.max(...mediaSlots.map(s => s.endSec));
        }
        const newSlot = {
          id: 'slot_' + Date.now(),
          title: `Đoạn Media Mới (${lastEnd}s - ${lastEnd + clipDur}s)`,
          mediaType: 'image',
          fileName: 'Chưa có file',
          mediaElement: imgTopicHistory,
          startSec: lastEnd,
          endSec: lastEnd + clipDur,
          effect: selectedTvTransitionFx || 'tv_pop_bounce'
        };
        mediaSlots.push(newSlot);

        // Tự động + thêm số giây đó vào video trường quay
        totalDurationSec = Math.max(totalDurationSec + clipDur, newSlot.endSec);
        syncDurationUI();
        renderMediaSlotsUI();
        showToast(`✓ Đã thêm đoạn TV (+${clipDur}s). Tổng trường quay: ${totalDurationSec}s!`);
      });
    }

    // Lắng nghe thay đổi thủ công trên ô thời lượng tổng
    const inputCustomTotalDuration = document.getElementById('inputCustomTotalDuration');
    if (inputCustomTotalDuration) {
      inputCustomTotalDuration.addEventListener('change', (e) => {
        const val = parseInt(e.target.value, 10);
        const lastEnd = getLastMediaEndSec();
        if (!isNaN(val) && val >= 5) {
          totalDurationSec = val;
          if (totalDurationSec < lastEnd) {
            showToast(`⚠️ Thời lượng ${totalDurationSec}s ngắn hơn đoạn TV cuối (${lastEnd}s)!`);
          } else {
            showToast(`✓ Đã cập nhật thời lượng trường quay: ${totalDurationSec}s`);
          }
        } else {
          e.target.value = totalDurationSec;
        }
        syncDurationUI();
      });
    }

    function renderTimelineTrackBlocks() {
      renderStudentVideoTrackUI();
      renderMediaSlotsUI();
      renderSubtitlesUI();
      renderSoundFXUI();
    }

    // ----------------------------------------------------
    // TIMELINE PLAYHEAD INTERACTION & SCRUBBING
    // ----------------------------------------------------
    function updatePlayheadPosition(sec) {
      const sVal = Math.max(0, Math.min(totalDurationSec, Number(sec) || 0));
      const px = sVal * timelineZoomPxPerSec;
      timelinePlayhead.style.left = `${100 + px}px`;
    }

    let isTimelineScrubbing = false;
    let scrubSeekRafPending = false;

    function handleTimelineScrub(e) {
      const clientX = getPointerClientX(e);
      if (clientX === undefined || isNaN(clientX)) return;
      const rect = timelineRuler.getBoundingClientRect();
      const clickX = Math.max(0, clientX - rect.left);
      const targetSec = Math.max(0, Math.min(totalDurationSec, clickX / timelineZoomPxPerSec));
      previewCurrentSec = targetSec;
      lastKnownPlaybackClipIdx = -1;
      lastAnimTimestamp = performance.now();

      // 1. Cập nhật vị trí playhead ngay lập tức (0ms latency, mượt mà 60/120Hz)
      updatePlayheadPosition(previewCurrentSec);
      if (playbackTimeDisplay) {
        playbackTimeDisplay.textContent = `${formatTimePrecise(previewCurrentSec)} / ${formatTimePrecise(totalDurationSec)}`;
      }

      // 2. Throttled Video Seek qua RAF để chống nghẽn decoder phần cứng
      if (!scrubSeekRafPending) {
        scrubSeekRafPending = true;
        requestAnimationFrame(() => {
          scrubSeekRafPending = false;
          if (studentVideoElem && (studentVideoDuration > 0 || rawStudentVideoDuration > 0)) {
            const vidTarget = getStudentVideoPlaybackTime(previewCurrentSec);
            if (Math.abs(studentVideoElem.currentTime - vidTarget) > 0.04) {
              if (studentVideoElem.fastSeek) {
                try { studentVideoElem.fastSeek(vidTarget); } catch(eFast) { studentVideoElem.currentTime = vidTarget; }
              } else {
                studentVideoElem.currentTime = vidTarget;
              }
            }
          }
          requestPreviewRender(previewCurrentSec);
        });
      }
    }

    timelineTracksContainer.addEventListener('mousedown', (e) => {
      if (e.target.closest('.timeline-block') || e.target.closest('.btn-track-tool') || e.target.closest('button')) {
        return;
      }
      isTimelineScrubbing = true;
      handleTimelineScrub(e);
    });

    timelineTracksContainer.addEventListener('touchstart', (e) => {
      if (e.target.closest('.timeline-block') || e.target.closest('.btn-track-tool') || e.target.closest('button')) {
        return;
      }
      isTimelineScrubbing = true;
      handleTimelineScrub(e);
      if (e.cancelable) e.preventDefault();
    }, { passive: false });

    window.addEventListener('mousemove', (e) => {
      if (isTimelineScrubbing) {
        handleTimelineScrub(e);
      }
    });

    window.addEventListener('touchmove', (e) => {
      if (isTimelineScrubbing) {
        handleTimelineScrub(e);
        if (e.cancelable) e.preventDefault();
      }
    }, { passive: false });

    const endTimelineScrub = () => {
      if (isTimelineScrubbing) {
        isTimelineScrubbing = false;
        scrubSeekRafPending = false;
        // Keyframe-accurate seek khi nhả chuột
        if (studentVideoElem && (studentVideoDuration > 0 || rawStudentVideoDuration > 0)) {
          try {
            studentVideoElem.currentTime = getStudentVideoPlaybackTime(previewCurrentSec);
          } catch(e) {}
        }
        try { render(previewCurrentSec); } catch(err) {}
      }
    };

    window.addEventListener('mouseup', endTimelineScrub);
    window.addEventListener('touchend', endTimelineScrub);
    window.addEventListener('touchcancel', endTimelineScrub);

    if (btnTimelinePlayPause) {
      btnTimelinePlayPause.addEventListener('click', () => {
        try {
          const actx = getAudioCtx();
          if (actx && actx.state === 'suspended') {
            actx.resume().catch(() => {});
          }
        } catch(e) {}

        isTimelinePlaying = !isTimelinePlaying;
        lastKnownPlaybackClipIdx = -1;
        if (isTimelinePlaying) {
          playPauseIcon.textContent = '⏸️';
          playPauseText.textContent = 'Tạm Dừng';
          lastAnimTimestamp = performance.now();
          if (studentVideoElem && (studentVideoDuration > 0 || rawStudentVideoDuration > 0)) {
            try {
              const targetTime = getStudentVideoPlaybackTime(previewCurrentSec);
              if (Math.abs(studentVideoElem.currentTime - targetTime) > 0.08) {
                studentVideoElem.currentTime = targetTime;
              }
              const p = studentVideoElem.play();
              if (p && typeof p.catch === 'function') {
                p.catch(() => {
                  try {
                    studentVideoElem.muted = true;
                    studentVideoElem.play().catch(() => {});
                  } catch(eM) {}
                });
              }
            } catch(ePl) {}
          }
          if (window.aiDubAudio) {
            try {
              window.aiDubAudio.currentTime = previewCurrentSec;
              window.aiDubAudio.play().catch(() => {});
            } catch(eAi) {}
          }
        } else {
          playPauseIcon.textContent = '▶️';
          playPauseText.textContent = 'Phát';
          if (studentVideoElem && !studentVideoElem.paused) {
            studentVideoElem.pause();
          }
          if (window.aiDubAudio && !window.aiDubAudio.paused) {
            try { window.aiDubAudio.pause(); } catch(eAi) {}
          }
        }
      });
    }

    if (btnTimelineRestart) {
      btnTimelineRestart.addEventListener('click', () => {
        previewCurrentSec = 0;
        lastKnownPlaybackClipIdx = -1;
        lastAnimTimestamp = performance.now();
        if (studentVideoElem) {
          try {
            studentVideoElem.currentTime = 0;
            if (!isTimelinePlaying && !studentVideoElem.paused) {
              studentVideoElem.pause();
            }
          } catch(eRs) {}
        }
        if (window.aiDubAudio) {
          try {
            window.aiDubAudio.currentTime = 0;
            if (!isTimelinePlaying) window.aiDubAudio.pause();
          } catch(eAi) {}
        }
        updatePlayheadPosition(0);
        if (playbackTimeDisplay) {
          playbackTimeDisplay.textContent = `${formatTimePrecise(0)} / ${formatTimePrecise(totalDurationSec)}`;
        }
        try { render(0); } catch(err) {}
      });
    }

    // Zoom Buttons
    document.getElementById('btnZoomIn').addEventListener('click', () => {
      timelineZoomPxPerSec = Math.min(60, timelineZoomPxPerSec + 6);
      renderRuler();
      renderTimelineTrackBlocks();
      updatePlayheadPosition(previewCurrentSec);
    });
    document.getElementById('btnZoomOut').addEventListener('click', () => {
      timelineZoomPxPerSec = Math.max(10, timelineZoomPxPerSec - 6);
      renderRuler();
      renderTimelineTrackBlocks();
      updatePlayheadPosition(previewCurrentSec);
    });

    // ----------------------------------------------------
    // CAPCUT PC STYLE NLE TIMELINE TOOLS & SHORTCUTS
    // ----------------------------------------------------
    let selectedTimelineItem = null; // { type: 'student' | 'media' | 'sub' | 'sfx', id: ... }
    let selectedTimelineItems = [];
    let timelineClipboard = [];
    let activeTimelineTool = 'select';
    let reversePlaybackTimer = null;
    let timelineMarkIn = null;
    let timelineMarkOut = null;

    function isTimelineItemSelected(type, id) {
      return selectedTimelineItems.some(item => item.type === type && String(item.id) === String(id));
    }

    function selectTimelineItem(type, id, additive = false) {
      selectedTimelineItem = { type, id };
      if (!additive) selectedTimelineItems = [];
      if (!isTimelineItemSelected(type, id)) selectedTimelineItems.push({ type, id });
      document.querySelectorAll('.timeline-block').forEach(b => b.classList.remove('selected-clip'));
      selectedTimelineItems.forEach(item => {
        let el = null;
        if (item.type === 'student') el = document.getElementById('timelineStudentVideoBlock');
        else if (item.type === 'media') el = document.getElementById(`media_block_${item.id}`);
        else if (item.type === 'sub') el = document.getElementById(`sub_block_${item.id}`);
        else if (item.type === 'sfx') el = document.getElementById(`sfx_inst_${item.id}`);
        if (el) el.classList.add('selected-clip');
      });

      if (type === 'student') {
        const btnCutout = document.getElementById('btnTimelineAutoCutout');
        if (btnCutout) {
          btnCutout.style.transform = 'scale(1.06)';
          btnCutout.style.boxShadow = '0 0 14px rgba(16,185,129,0.6)';
          setTimeout(() => {
            if (btnCutout) {
              btnCutout.style.transform = 'scale(1)';
              btnCutout.style.boxShadow = 'none';
            }
          }, 350);
        }
      }
    }

    function clearTimelineSelection() {
      selectedTimelineItem = null;
      selectedTimelineItems = [];
      document.querySelectorAll('.timeline-block').forEach(b => b.classList.remove('selected-clip'));
    }

    // 1. Cắt clip tại vị trí con trỏ (Phím C hoặc Ctrl+B)
    function splitSlotAtPlayhead() {
      const currentSec = Math.round(previewCurrentSec * 10) / 10;
      
      let targetSlot = null;
      if (selectedTimelineItem && selectedTimelineItem.type === 'media') {
        targetSlot = mediaSlots.find(s => s.id === selectedTimelineItem.id && s.startSec < currentSec && s.endSec > currentSec);
      }
      if (!targetSlot) {
        targetSlot = mediaSlots.find(s => s.startSec < currentSec && s.endSec > currentSec);
      }

      if (!targetSlot) {
        showToast(`⚠️ Đưa con trỏ (playhead) vào giữa một clip media để cắt (Hiện tại: ${currentSec}s)!`);
        return;
      }

      const origEnd = targetSlot.endSec;
      targetSlot.endSec = currentSec;

      const newSlotId = 'slot_' + Date.now();
      const splitSlot = {
        id: newSlotId,
        title: `${targetSlot.title} (Phần 2)`,
        mediaType: targetSlot.mediaType,
        fileName: targetSlot.fileName,
        mediaElement: targetSlot.mediaElement,
        startSec: currentSec,
        endSec: origEnd,
        effect: targetSlot.effect || selectedTvTransitionFx || 'tv_pop_bounce'
      };

      const idx = mediaSlots.findIndex(s => s.id === targetSlot.id);
      mediaSlots.splice(idx + 1, 0, splitSlot);

      renderTimelineTrackBlocks();
      selectTimelineItem('media', newSlotId);
      try { render(previewCurrentSec); } catch(e) {}
      showToast(`✂️ Đã cắt clip tại giây ${currentSec}s (Phím C/Ctrl+B)!`);
    }

    // 2. Xóa một hoặc nhiều clip/phụ đề đang chọn (Phím Delete / Backspace)
    function deleteSelectedTimelineItem(ripple = false) {
      const selected = selectedTimelineItems.length
        ? [...selectedTimelineItems]
        : (selectedTimelineItem ? [selectedTimelineItem] : []);
      if (!selected.length) {
        showToast('⚠️ Hãy nhấp chọn một clip trên timeline trước khi xóa (hoặc dùng phím Del)');
        return;
      }

      const selectedMedia = selected
        .filter(item => item.type === 'media')
        .map(item => mediaSlots.find(slot => slot.id === item.id))
        .filter(Boolean)
        .sort((a, b) => a.startSec - b.startSec);
      const removeMediaIds = new Set(selectedMedia.map(slot => slot.id));
      if (removeMediaIds.size >= mediaSlots.length && mediaSlots.length > 0) {
        removeMediaIds.delete(mediaSlots[mediaSlots.length - 1].id);
        showToast('⚠️ Cần giữ lại ít nhất một clip media.');
      }

      if (ripple && removeMediaIds.size) {
        const removed = selectedMedia.filter(slot => removeMediaIds.has(slot.id));
        const durationBefore = totalDurationSec;
        const removedDuration = removed.reduce((sum, slot) => sum + slot.endSec - slot.startSec, 0);
        const shiftTime = timeSec => removed.reduce((shift, slot) =>
          timeSec >= slot.endSec ? shift + slot.endSec - slot.startSec : shift, 0);
        mediaSlots.forEach(slot => {
          if (!removeMediaIds.has(slot.id)) {
            const shift = shiftTime(slot.startSec);
            slot.startSec = Math.max(0, slot.startSec - shift);
            slot.endSec = Math.max(slot.startSec + 0.1, slot.endSec - shift);
          }
        });
        subtitlesList.forEach(subtitle => {
          if (!subtitle.hidden) {
            const shift = shiftTime(subtitle.startSec);
            subtitle.startSec = Math.max(0, subtitle.startSec - shift);
            subtitle.endSec = Math.max(subtitle.startSec, subtitle.endSec - shift);
          }
        });
        soundFxTimeline.forEach(effect => {
          effect.timeSec = Math.max(0, effect.timeSec - shiftTime(effect.timeSec));
        });
        totalDurationSec = Math.max(0.1, durationBefore - removedDuration);
      }
      mediaSlots = mediaSlots.filter(slot => !removeMediaIds.has(slot.id));

      const subtitleIds = new Set(selected.filter(item => item.type === 'sub').map(item => String(item.id)));
      subtitlesList.forEach(subtitle => {
        if (subtitleIds.has(String(subtitle.id))) {
          subtitle.text = '';
          subtitle.hidden = true;
        }
      });
      const sfxIds = new Set(selected.filter(item => item.type === 'sfx').map(item => String(item.id)));
      soundFxTimeline = soundFxTimeline.filter(effect => !sfxIds.has(String(effect.id)));
      if (selected.some(item => item.type === 'student')) {
        document.getElementById('btnClearStudentVideo')?.click();
      }

      clearTimelineSelection();
      syncDurationUI();
      renderTimelineTrackBlocks();
      renderSubtitlesUI();
      renderSoundFXUI();
      try { render(previewCurrentSec); } catch(e) {}
      showToast(ripple ? '🗑️ Đã ripple-delete các mục đang chọn.' : '🗑️ Đã xóa các mục đang chọn.');
    }

    function selectAllTimelineItems() {
      selectedTimelineItems = [
        ...(studentVideoElem ? [{ type: 'student', id: 'student_video' }] : []),
        ...mediaSlots.map(slot => ({ type: 'media', id: slot.id })),
        ...subtitlesList.filter(subtitle => !subtitle.hidden).map(subtitle => ({ type: 'sub', id: subtitle.id })),
        ...soundFxTimeline.map(effect => ({ type: 'sfx', id: effect.id }))
      ];
      selectedTimelineItem = selectedTimelineItems[selectedTimelineItems.length - 1] || null;
      document.querySelectorAll('.timeline-block').forEach(block => block.classList.add('selected-clip'));
      showToast(`Đã chọn ${selectedTimelineItems.length} mục trên timeline.`);
    }

    function copySelectedTimelineItems() {
      const selected = selectedTimelineItems.length
        ? selectedTimelineItems
        : (selectedTimelineItem ? [selectedTimelineItem] : []);
      timelineClipboard = selected.map(item => {
        if (item.type === 'media') {
          const value = mediaSlots.find(slot => slot.id === item.id);
          return value ? { type: 'media', value: { ...value } } : null;
        }
        if (item.type === 'sub') {
          const value = subtitlesList.find(subtitle => subtitle.id === item.id);
          return value ? { type: 'sub', value: { ...value } } : null;
        }
        if (item.type === 'sfx') {
          const value = soundFxTimeline.find(effect => effect.id === item.id);
          return value ? { type: 'sfx', value: { ...value } } : null;
        }
        return null;
      }).filter(Boolean);
      if (!timelineClipboard.length) showToast('Chọn clip, phụ đề hoặc SFX trước khi copy.');
      else showToast(`Đã copy ${timelineClipboard.length} mục.`);
    }

    function pasteTimelineItems() {
      if (!timelineClipboard.length) {
        showToast('Clipboard timeline đang trống.');
        return;
      }
      saveTimelineState('Paste Timeline Items');
      const offsets = {};
      ['media', 'sub', 'sfx'].forEach(type => {
        const values = timelineClipboard.filter(item => item.type === type).map(item => item.value);
        offsets[type] = values.length
          ? Math.min(...values.map(item => type === 'sfx' ? item.timeSec : item.startSec))
          : 0;
      });
      const pasted = [];
      timelineClipboard.forEach((item, index) => {
        const value = item.value;
        const idSuffix = `${Date.now()}_${index}`;
        if (item.type === 'media') {
          const startSec = previewCurrentSec + value.startSec - offsets.media;
          const duration = value.endSec - value.startSec;
          const copy = {
            ...value,
            id: `slot_${idSuffix}`,
            title: `${value.title} (Bản sao)`,
            startSec,
            endSec: startSec + duration
          };
          mediaSlots.push(copy);
          pasted.push({ type: 'media', id: copy.id });
          totalDurationSec = Math.max(totalDurationSec, copy.endSec);
        } else if (item.type === 'sub') {
          const startSec = previewCurrentSec + value.startSec - offsets.sub;
          const copy = {
            ...value,
            id: Math.max(0, ...subtitlesList.map(subtitle => Number(subtitle.id) || 0)) + 1,
            startSec,
            endSec: startSec + (value.endSec - value.startSec)
          };
          subtitlesList.push(copy);
          pasted.push({ type: 'sub', id: copy.id });
        } else if (item.type === 'sfx') {
          const copy = {
            ...value,
            id: `sfx_${idSuffix}`,
            timeSec: Math.max(0, previewCurrentSec + value.timeSec - offsets.sfx)
          };
          soundFxTimeline.push(copy);
          pasted.push({ type: 'sfx', id: copy.id });
        }
      });
      selectedTimelineItems = pasted;
      selectedTimelineItem = pasted[pasted.length - 1] || null;
      mediaSlots.sort((a, b) => a.startSec - b.startSec);
      soundFxTimeline.sort((a, b) => a.timeSec - b.timeSec);
      syncDurationUI();
      renderTimelineTrackBlocks();
      renderSubtitlesUI();
      renderSoundFXUI();
      showToast(`Đã paste ${pasted.length} mục tại playhead.`);
    }

    function splitAllTracksAtPlayhead() {
      const at = Math.max(0, previewCurrentSec);
      const mediaToSplit = mediaSlots.filter(slot => slot.startSec < at && slot.endSec > at);
      const subtitlesToSplit = subtitlesList.filter(subtitle =>
        !subtitle.hidden && subtitle.startSec < at && subtitle.endSec > at
      );
      if (!mediaToSplit.length && !subtitlesToSplit.length) {
        showToast('Không có clip hoặc phụ đề nào chạy qua playhead để split.');
        return;
      }
      saveTimelineState('Split All Tracks');
      let splitCount = 0;
      for (let index = 0; index < mediaSlots.length; index++) {
        const slot = mediaSlots[index];
        if (slot.startSec < at && slot.endSec > at) {
          const second = {
            ...slot,
            id: `slot_${Date.now()}_${index}`,
            title: `${slot.title} (Phần 2)`,
            startSec: at
          };
          slot.endSec = at;
          mediaSlots.splice(index + 1, 0, second);
          splitCount++;
          index++;
        }
      }
      let nextSubtitleId = Math.max(0, ...subtitlesList.map(subtitle => Number(subtitle.id) || 0)) + 1;
      subtitlesList.forEach(subtitle => {
        if (!subtitle.hidden && subtitle.startSec < at && subtitle.endSec > at) {
          const second = { ...subtitle, id: nextSubtitleId++, startSec: at };
          subtitle.endSec = at;
          subtitlesList.push(second);
          splitCount++;
        }
      });
      renderTimelineTrackBlocks();
      renderSubtitlesUI();
      showToast(`Đã split ${splitCount} mục tại playhead.`);
    }

    function nudgeSelectedItems(frameCount) {
      if (!selectedTimelineItems.length && selectedTimelineItem) {
        selectedTimelineItems = [selectedTimelineItem];
      }
      if (!selectedTimelineItems.length) {
        showToast('Chọn clip trước khi di chuyển.');
        return;
      }
      saveTimelineState('Nudge Timeline Items');
      const delta = frameCount / 30;
      selectedTimelineItems.forEach(item => {
        if (item.type === 'media') {
          const slot = mediaSlots.find(value => value.id === item.id);
          if (slot) {
            const duration = slot.endSec - slot.startSec;
            slot.startSec = Math.max(0, slot.startSec + delta);
            slot.endSec = slot.startSec + duration;
            totalDurationSec = Math.max(totalDurationSec, slot.endSec);
          }
        } else if (item.type === 'sub') {
          const subtitle = subtitlesList.find(value => value.id === item.id);
          if (subtitle) {
            const duration = subtitle.endSec - subtitle.startSec;
            subtitle.startSec = Math.max(0, subtitle.startSec + delta);
            subtitle.endSec = subtitle.startSec + duration;
          }
        } else if (item.type === 'sfx') {
          const effect = soundFxTimeline.find(value => value.id === item.id);
          if (effect) effect.timeSec = Math.max(0, effect.timeSec + delta);
        } else if (item.type === 'student') {
          studentTimeOffset = Math.max(0, studentTimeOffset + delta);
        }
      });
      mediaSlots.sort((a, b) => a.startSec - b.startSec);
      syncDurationUI();
      renderTimelineTrackBlocks();
      renderSubtitlesUI();
      renderSoundFXUI();
    }

    function seekByFrames(frameCount) {
      previewCurrentSec = Math.max(
        0,
        Math.min(totalDurationSec, previewCurrentSec + frameCount / 30)
      );
      updatePlayheadPosition(previewCurrentSec);
      if (playbackTimeDisplay) {
        playbackTimeDisplay.textContent = `${formatTimePrecise(previewCurrentSec)} / ${formatTimePrecise(totalDurationSec)}`;
      }
      if (studentVideoElem && (studentVideoDuration > 0 || rawStudentVideoDuration > 0)) {
        const target = getStudentVideoPlaybackTime(previewCurrentSec);
        try {
          if (studentVideoElem.fastSeek) studentVideoElem.fastSeek(target);
          else studentVideoElem.currentTime = target;
        } catch(error) {
          studentVideoElem.currentTime = target;
        }
      }
      try { render(previewCurrentSec); } catch(error) {}
    }

    // 3. Tự động cân đối thời lượng các clip khớp thời gian tổng
    function autoMatchDurations() {
      if (mediaSlots.length === 0) return;
      const count = mediaSlots.length;
      const durPerSlot = Math.round((totalDurationSec / count) * 10) / 10;
      let curr = 0;
      mediaSlots.forEach((slot, idx) => {
        slot.startSec = curr;
        slot.endSec = (idx === count - 1) ? totalDurationSec : Math.round((curr + durPerSlot) * 10) / 10;
        curr = slot.endSec;
      });
      renderTimelineTrackBlocks();
      try { render(previewCurrentSec); } catch(e) {}
      showToast(`⚡ Đã tự động khớp đều ${count} clip (${durPerSlot}s/clip) theo tổng ${totalDurationSec}s!`);
    }

    // 4. Tự động hóa kịch bản thô sang 11 câu phụ đề (được quản lý tập trung trong Kho defaultTranscriptPresets)

    function autoDistributeScriptToSubs(rawText) {
      if (!rawText || !rawText.trim()) {
        showToast('⚠️ Vui lòng nhập nội dung kịch bản tin tức!');
        return;
      }

      const text = rawText.replace(/\r\n/g, '\n').trim();
      let rawSentences = text
        .split(/(?<=[.!?;\n])\s+/)
        .map(s => s.trim().replace(/^[-•*]\s*/, ''))
        .filter(s => s.length > 2);

      if (rawSentences.length === 0) {
        rawSentences = [text];
      }

      let finalSentences = [];
      if (rawSentences.length <= 11) {
        finalSentences = [...rawSentences];
      } else {
        const chunkSize = Math.ceil(rawSentences.length / 11);
        for (let i = 0; i < rawSentences.length; i += chunkSize) {
          finalSentences.push(rawSentences.slice(i, i + chunkSize).join(' '));
          if (finalSentences.length === 11) {
            if (i + chunkSize < rawSentences.length) {
              finalSentences[10] += ' ' + rawSentences.slice(i + chunkSize).join(' ');
            }
            break;
          }
        }
      }

      const sentenceWordCounts = finalSentences.map(s => {
        const words = s.trim().split(/\s+/).filter(Boolean);
        return Math.max(3, words.length);
      });
      const totalWords = sentenceWordCounts.reduce((a, b) => a + b, 0);

      let currentStart = 0;
      subtitlesList.forEach((sub, idx) => {
        if (idx < finalSentences.length) {
          sub.text = finalSentences[idx];
          sub.hidden = false;
          const fraction = sentenceWordCounts[idx] / totalWords;
          const allocatedDur = Math.max(2.5, Math.round(fraction * totalDurationSec * 10) / 10);
          sub.startSec = Math.round(currentStart * 10) / 10;
          let nextEnd = (idx === finalSentences.length - 1) ? totalDurationSec : Math.round((currentStart + allocatedDur) * 10) / 10;
          if (nextEnd > totalDurationSec) nextEnd = totalDurationSec;
          sub.endSec = nextEnd;
          currentStart = sub.endSec;
        } else {
          sub.text = '';
          sub.hidden = true;
        }
      });

      renderSubtitlesUI();
      try { render(previewCurrentSec); } catch(e) {}
      const autoModal = document.getElementById('autoScriptModal');
      if (autoModal) autoModal.classList.remove('show');
      showToast(`✓ Đã tự động tạo và khớp ${finalSentences.length} phụ đề từ kịch bản (${totalWords} từ)!`);
    }

    // NLE Toolbar Button Events
    const btnTimelineSplit = document.getElementById('btnTimelineSplit');
    if (btnTimelineSplit) btnTimelineSplit.addEventListener('click', () => splitSlotAtPlayhead());

    const btnTimelineDelete = document.getElementById('btnTimelineDelete');
    if (btnTimelineDelete) btnTimelineDelete.addEventListener('click', () => deleteSelectedTimelineItem());

    const btnTimelineAutoMatch = document.getElementById('btnTimelineAutoMatch');
    if (btnTimelineAutoMatch) btnTimelineAutoMatch.addEventListener('click', () => autoMatchDurations());

    const btnTimelineShortcuts = document.getElementById('btnTimelineShortcuts');
    if (btnTimelineShortcuts) {
      btnTimelineShortcuts.addEventListener('click', () => {
        const m = document.getElementById('shortcutsModal');
        if (m) m.classList.add('show');
      });
    }

    // Auto Script Modal Elements & Events
    const btnOpenAutoScriptModal = document.getElementById('btnOpenAutoScriptModal');
    const rawScriptInput = document.getElementById('rawScriptInput');
    const scriptWordCount = document.getElementById('scriptWordCount');
    const scriptSentenceCount = document.getElementById('scriptSentenceCount');
    const btnLoadSampleScript = document.getElementById('btnLoadSampleScript');
    const btnApplyAutoScript = document.getElementById('btnApplyAutoScript');

    if (btnOpenAutoScriptModal) {
      btnOpenAutoScriptModal.addEventListener('click', (e) => {
        e.stopPropagation();
        const m = document.getElementById('autoScriptModal');
        if (m) {
          m.classList.add('show');
          if (rawScriptInput && !rawScriptInput.value.trim()) {
            rawScriptInput.value = sampleNewsScript;
            rawScriptInput.dispatchEvent(new Event('input'));
          }
        }
      });
    }

    if (rawScriptInput) {
      rawScriptInput.addEventListener('input', () => {
        const txt = rawScriptInput.value.trim();
        const words = txt ? txt.split(/\s+/).filter(Boolean).length : 0;
        const sentences = txt ? txt.split(/(?<=[.!?;\n])\s+/).filter(s => s.trim().length > 2).length : 0;
        if (scriptWordCount) scriptWordCount.textContent = `${words} từ`;
        if (scriptSentenceCount) scriptSentenceCount.textContent = `${sentences} câu`;
      });
    }

    if (btnLoadSampleScript && rawScriptInput) {
      btnLoadSampleScript.addEventListener('click', () => {
        rawScriptInput.value = sampleNewsScript;
        rawScriptInput.dispatchEvent(new Event('input'));
        showToast('✓ Đã nạp kịch bản tin tức 11 câu mẫu!');
      });
    }

    if (btnApplyAutoScript && rawScriptInput) {
      btnApplyAutoScript.addEventListener('click', () => {
        autoDistributeScriptToSubs(rawScriptInput.value);
      });
    }

    // ========================================================
    // CAPCUT PC SHORTCUTS ENGINE & EDITING SUITE (2026 EDITION)
    // ========================================================
    let timelineSpeedMultiplier = 1.0;
    const availablePlaybackSpeeds = [1.0, 1.5, 2.0, 0.5];
    let timelineMarkers = []; // Array of second timestamps: [2.5, 14.0, ...]
    
    // Timeline Edit History for Undo (Ctrl+Z) / Redo (Ctrl+Y)
    const timelineHistoryStack = [];
    let timelineHistoryIndex = -1;
    const MAX_TIMELINE_HISTORY = 30;

    function saveTimelineState(actionDesc) {
      if (typeof pushUndoState === 'function') {
        pushUndoState(actionDesc);
        return;
      }
      try {
        const snap = JSON.stringify(mediaSlots.map(s => ({
          id: s.id,
          title: s.title,
          mediaType: s.mediaType,
          fileName: s.fileName,
          startSec: s.startSec,
          endSec: s.endSec,
          effect: s.effect
        })));
        if (timelineHistoryIndex >= 0 && timelineHistoryIndex < timelineHistoryStack.length) {
          if (timelineHistoryStack[timelineHistoryIndex] === snap) return;
        }
        if (timelineHistoryIndex < timelineHistoryStack.length - 1) {
          timelineHistoryStack.splice(timelineHistoryIndex + 1);
        }
        timelineHistoryStack.push(snap);
        if (timelineHistoryStack.length > MAX_TIMELINE_HISTORY) {
          timelineHistoryStack.shift();
        }
        timelineHistoryIndex = timelineHistoryStack.length - 1;
      } catch (err) {}
    }

    function undoTimeline() {
      if (typeof executeUndo === 'function') {
        executeUndo();
        return;
      }
      if (timelineHistoryIndex > 0) {
        timelineHistoryIndex--;
        restoreTimelineState(timelineHistoryStack[timelineHistoryIndex]);
        showToast('↩️ [Ctrl+Z] Đã hoàn tác thao tác!');
      } else {
        showToast('ℹ️ Đã ở trạng thái ban đầu, không còn thao tác để hoàn tác');
      }
    }

    function redoTimeline() {
      if (typeof executeRedo === 'function') {
        executeRedo();
        return;
      }
      if (timelineHistoryIndex < timelineHistoryStack.length - 1) {
        timelineHistoryIndex++;
        restoreTimelineState(timelineHistoryStack[timelineHistoryIndex]);
        showToast('↪️ [Ctrl+Y] Đã làm lại thao tác!');
      } else {
        showToast('ℹ️ Không còn thao tác nào để làm lại');
      }
    }

    function restoreTimelineState(snapJson) {
      try {
        const parsed = JSON.parse(snapJson);
        mediaSlots = parsed.map(s => {
          let elem = imgTopicHistory;
          if (s.fileName === 'topic_science_space.jpg') elem = imgTopicScience;
          else if (s.fileName === 'topic_robotic_ai.jpg') elem = imgTopicRobotics;
          else if (s.fileName === 'topic_english_speaking.jpg') elem = imgTopicEnglish;
          else if (s.fileName === 'topic_talk11_celebration.jpg') elem = imgTopicCelebration;
          return { ...s, mediaElement: elem };
        });
        clearTimelineSelection();
        renderTimelineTrackBlocks();
        try { render(previewCurrentSec); } catch(e) {}
      } catch (e) {
        console.error('Lỗi khôi phục timeline state:', e);
      }
    }

    // Khởi tạo snapshot đầu tiên
    setTimeout(() => {
      saveTimelineState('Khởi tạo ban đầu');
    }, 800);

    // Q: Ripple Trim Left (Cắt bỏ phần bên trái clip tới con trỏ phát)
    function rippleTrimLeft() {
      const currentSec = Math.round(previewCurrentSec * 10) / 10;
      let targetSlot = null;
      if (selectedTimelineItem && selectedTimelineItem.type === 'media') {
        targetSlot = mediaSlots.find(s => s.id === selectedTimelineItem.id && s.startSec < currentSec && s.endSec > currentSec);
      }
      if (!targetSlot) {
        targetSlot = mediaSlots.find(s => s.startSec < currentSec && s.endSec > currentSec);
      }
      if (!targetSlot) {
        showToast(`⚠️ Đưa con trỏ (playhead) vào giữa một clip media để cắt bỏ phần bên trái (Hiện tại: ${currentSec}s)!`);
        return;
      }
      saveTimelineState('Ripple Trim Left');
      const cutSec = Math.round((currentSec - targetSlot.startSec) * 10) / 10;
      targetSlot.startSec = currentSec;
      renderTimelineTrackBlocks();
      try { render(previewCurrentSec); } catch(e) {}
      showToast(`✂️ [Q] Đã cắt bỏ ${cutSec}s đầu clip bên trái!`);
    }

    // W: Ripple Trim Right (Cắt bỏ phần bên phải clip tới đuôi clip)
    function rippleTrimRight() {
      const currentSec = Math.round(previewCurrentSec * 10) / 10;
      let targetSlot = null;
      if (selectedTimelineItem && selectedTimelineItem.type === 'media') {
        targetSlot = mediaSlots.find(s => s.id === selectedTimelineItem.id && s.startSec < currentSec && s.endSec > currentSec);
      }
      if (!targetSlot) {
        targetSlot = mediaSlots.find(s => s.startSec < currentSec && s.endSec > currentSec);
      }
      if (!targetSlot) {
        showToast(`⚠️ Đưa con trỏ (playhead) vào giữa một clip media để cắt bỏ phần bên phải (Hiện tại: ${currentSec}s)!`);
        return;
      }
      saveTimelineState('Ripple Trim Right');
      const cutSec = Math.round((targetSlot.endSec - currentSec) * 10) / 10;
      targetSlot.endSec = currentSec;
      renderTimelineTrackBlocks();
      try { render(previewCurrentSec); } catch(e) {}
      showToast(`✂️ [W] Đã cắt bỏ ${cutSec}s đuôi clip bên phải!`);
    }

    // R: Toggle Playback Speed (1x -> 1.5x -> 2x -> 0.5x)
    function togglePlaybackSpeed() {
      const currIdx = availablePlaybackSpeeds.indexOf(timelineSpeedMultiplier);
      const nextIdx = (currIdx + 1) % availablePlaybackSpeeds.length;
      timelineSpeedMultiplier = availablePlaybackSpeeds[nextIdx];
      if (studentVideoElem) {
        try { studentVideoElem.playbackRate = timelineSpeedMultiplier; } catch(e) {}
      }
      showToast(`⚡ [R] Tốc độ phát lại: ${timelineSpeedMultiplier}x`);
    }

    // Alt + G: Gộp clip tổ hợp (Compound Clip)
    function createCompoundClip() {
      if (mediaSlots.length <= 1) {
        showToast('⚠️ Cần ít nhất 2 clip media để gộp thành Compound Clip!');
        return;
      }
      const currentSec = Math.round(previewCurrentSec * 10) / 10;
      let currentIdx = -1;
      if (selectedTimelineItem && selectedTimelineItem.type === 'media') {
        currentIdx = mediaSlots.findIndex(s => s.id === selectedTimelineItem.id);
      }
      if (currentIdx === -1) {
        currentIdx = mediaSlots.findIndex(s => s.startSec <= currentSec && s.endSec >= currentSec);
      }
      if (currentIdx === -1) currentIdx = 0;

      const nextIdx = (currentIdx < mediaSlots.length - 1) ? currentIdx + 1 : currentIdx - 1;
      if (nextIdx < 0 || nextIdx >= mediaSlots.length) {
        showToast('⚠️ Không tìm thấy clip liền kề để gộp!');
        return;
      }

      saveTimelineState('Create Compound Clip');
      const slotA = mediaSlots[Math.min(currentIdx, nextIdx)];
      const slotB = mediaSlots[Math.max(currentIdx, nextIdx)];

      slotA.title = `📦 [Compound] ${slotA.title.replace('📦 [Compound] ', '')} + ${slotB.title.replace('📦 [Compound] ', '')}`;
      slotA.endSec = slotB.endSec;

      mediaSlots = mediaSlots.filter(s => s.id !== slotB.id);
      selectTimelineItem('media', slotA.id);
      renderTimelineTrackBlocks();
      try { render(previewCurrentSec); } catch(e) {}
      showToast('📦 [Alt+G] Đã tạo Compound Clip (Gộp 2 phân cảnh thành một)!');
    }

    // Alt + Shift + G: Hủy gộp / Khớp đều clip
    function ungroupCompoundClip() {
      saveTimelineState('Ungroup Compound Clip');
      autoMatchDurations();
      showToast('🔓 [Alt+Shift+G] Đã rã nhóm và cân đối đều thời lượng các clip!');
    }

    // Ctrl + D: Nhân bản clip (Duplicate)
    function duplicateCurrentSlot() {
      const currentSec = Math.round(previewCurrentSec * 10) / 10;
      let targetSlot = null;
      if (selectedTimelineItem && selectedTimelineItem.type === 'media') {
        targetSlot = mediaSlots.find(s => s.id === selectedTimelineItem.id);
      }
      if (!targetSlot) {
        targetSlot = mediaSlots.find(s => s.startSec <= currentSec && s.endSec >= currentSec);
      }
      if (!targetSlot) {
        showToast('⚠️ Chọn hoặc đưa con trỏ vào clip muốn nhân bản (Ctrl+D)!');
        return;
      }

      saveTimelineState('Duplicate Slot');
      const newId = 'slot_' + Date.now();
      const dur = Math.max(1.0, Math.round((targetSlot.endSec - targetSlot.startSec) * 10) / 10);
      const newSlot = {
        ...targetSlot,
        id: newId,
        title: `${targetSlot.title} (Bản sao)`,
        startSec: targetSlot.endSec,
        endSec: Math.min(totalDurationSec, Math.round((targetSlot.endSec + dur) * 10) / 10)
      };
      const idx = mediaSlots.findIndex(s => s.id === targetSlot.id);
      mediaSlots.splice(idx + 1, 0, newSlot);
      selectTimelineItem('media', newId);
      renderTimelineTrackBlocks();
      try { render(previewCurrentSec); } catch(e) {}
      showToast(`📋 [Ctrl+D] Đã nhân bản clip: ${newSlot.title}!`);
    }

    // M: Add / Remove Marker tại Playhead
    function toggleTimelineMarker() {
      const sec = Math.round(previewCurrentSec * 10) / 10;
      const existIdx = timelineMarkers.findIndex(m => Math.abs(m - sec) < 0.25);
      if (existIdx >= 0) {
        timelineMarkers.splice(existIdx, 1);
        showToast(`📍 [M] Đã xóa điểm đánh dấu tại giây ${sec}s!`);
      } else {
        timelineMarkers.push(sec);
        timelineMarkers.sort((a, b) => a - b);
        showToast(`📍 [M] Đã ghim điểm đánh dấu nhịp thời sự tại giây ${sec}s!`);
      }
      try { render(previewCurrentSec); } catch(e) {}
    }

    // Nhảy tới điểm cắt tiếp theo (Arrow Down)
    function jumpToNextCutPoint() {
      const pts = [];
      mediaSlots.forEach(s => { pts.push(s.startSec); pts.push(s.endSec); });
      timelineMarkers.forEach(m => pts.push(m));
      pts.push(totalDurationSec);
      const sorted = Array.from(new Set(pts)).sort((a, b) => a - b);
      const next = sorted.find(p => p > previewCurrentSec + 0.08);
      if (next !== undefined) {
        previewCurrentSec = next;
        updatePlayheadPosition(previewCurrentSec);
        if (playbackTimeDisplay) {
          playbackTimeDisplay.textContent = `${formatTimePrecise(previewCurrentSec)} / ${formatTimePrecise(totalDurationSec)}`;
        }
        if (studentVideoElem && (studentVideoDuration > 0 || rawStudentVideoDuration > 0)) {
          try {
            studentVideoElem.currentTime = getStudentVideoPlaybackTime(previewCurrentSec);
          } catch(e) {}
        }
        try { render(previewCurrentSec); } catch(e) {}
        showToast(`⏭️ Nhảy tới điểm cắt: ${formatTimePrecise(previewCurrentSec)} (Phím ↓)`);
      }
    }

    // Nhảy tới điểm cắt trước đó (Arrow Up)
    function jumpToPrevCutPoint() {
      const pts = [0];
      mediaSlots.forEach(s => { pts.push(s.startSec); pts.push(s.endSec); });
      timelineMarkers.forEach(m => pts.push(m));
      const sorted = Array.from(new Set(pts)).sort((a, b) => a - b);
      const prev = sorted.filter(p => p < previewCurrentSec - 0.08).pop();
      if (prev !== undefined) {
        previewCurrentSec = prev;
        updatePlayheadPosition(previewCurrentSec);
        if (playbackTimeDisplay) {
          playbackTimeDisplay.textContent = `${formatTimePrecise(previewCurrentSec)} / ${formatTimePrecise(totalDurationSec)}`;
        }
        if (studentVideoElem && (studentVideoDuration > 0 || rawStudentVideoDuration > 0)) {
          try {
            studentVideoElem.currentTime = getStudentVideoPlaybackTime(previewCurrentSec);
          } catch(e) {}
        }
        try { render(previewCurrentSec); } catch(e) {}
        showToast(`⏮️ Nhảy lùi điểm cắt: ${formatTimePrecise(previewCurrentSec)} (Phím ↑)`);
      }
    }

    function renderTimelineInOutRange() {
      if (!timelineRuler) return;
      let rangeEl = document.getElementById('timelineInOutRange');
      if (timelineMarkIn === null && timelineMarkOut === null) {
        if (rangeEl) rangeEl.remove();
        return;
      }
      const startSec = timelineMarkIn !== null ? timelineMarkIn : 0;
      const endSec = timelineMarkOut !== null ? timelineMarkOut : totalDurationSec;
      const leftSec = Math.max(0, Math.min(startSec, endSec));
      const widthSec = Math.max(0.05, Math.abs(endSec - startSec));
      if (!rangeEl) {
        rangeEl = document.createElement('div');
        rangeEl.id = 'timelineInOutRange';
        rangeEl.style.cssText = 'position:absolute;top:0;bottom:0;background:rgba(56,189,248,0.18);border-left:2px solid #38BDF8;border-right:2px solid #F59E0B;pointer-events:none;z-index:1;';
        timelineRuler.appendChild(rangeEl);
      }
      rangeEl.style.left = `${leftSec * timelineZoomPxPerSec}px`;
      rangeEl.style.width = `${widthSec * timelineZoomPxPerSec}px`;
    }

    function setActiveTimelineTool(tool) {
      activeTimelineTool = tool;
      const panel = document.getElementById('bottomTimelinePanel');
      if (panel) panel.dataset.activeTool = tool;
      showToast(`Timeline tool: ${tool.replace('-', ' ')}`);
    }

    function startReversePlayback() {
      if (reversePlaybackTimer) return;
      if (isTimelinePlaying && btnTimelinePlayPause) btnTimelinePlayPause.click();
      reversePlaybackTimer = window.setInterval(() => {
        seekByFrames(-Math.max(1, Math.round(30 * 0.08 * timelineSpeedMultiplier)));
        if (previewCurrentSec <= 0) {
          window.clearInterval(reversePlaybackTimer);
          reversePlaybackTimer = null;
        }
      }, 80);
      showToast('Playing in reverse.');
    }

    function stopTimelinePlayback() {
      if (reversePlaybackTimer) {
        window.clearInterval(reversePlaybackTimer);
        reversePlaybackTimer = null;
      }
      if (isTimelinePlaying && btnTimelinePlayPause) btnTimelinePlayPause.click();
    }

    function runTextCommand(commandId) {
      const editor = document.activeElement;
      if (!editor || !editor.isContentEditable) return;
      if (commandId === 'textBold') document.execCommand('bold');
      else if (commandId === 'textItalic') document.execCommand('italic');
      else if (commandId === 'textLarger') document.execCommand('fontSize', false, '5');
      else if (commandId === 'textSmaller') document.execCommand('fontSize', false, '3');
    }

    if (timelineScrollArea) {
      timelineScrollArea.addEventListener('pointerdown', event => {
        if (activeTimelineTool !== 'hand' || event.button !== 0 || event.target.closest('.timeline-block')) return;
        const startX = event.clientX;
        const initialScroll = timelineScrollArea.scrollLeft;
        const move = moveEvent => {
          timelineScrollArea.scrollLeft = initialScroll - (moveEvent.clientX - startX);
        };
        const end = () => {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', end);
          window.removeEventListener('pointercancel', end);
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', end, { once: true });
        window.addEventListener('pointercancel', end, { once: true });
        event.preventDefault();
      });
    }

    window.Talk11KeyboardShortcuts?.registerActions({
      delete: () => { saveTimelineState('Delete Selected Item'); deleteSelectedTimelineItem(); },
      copy: copySelectedTimelineItems,
      paste: pasteTimelineItems,
      cut: () => { copySelectedTimelineItems(); saveTimelineState('Cut Selected Items'); deleteSelectedTimelineItem(); },
      undo: undoTimeline,
      redo: redoTimeline,
      selectAll: selectAllTimelineItems,
      save: () => document.getElementById('btnSaveProjectJSON')?.click(),
      cancel: () => {
        if (isPickingKeyColor) {
          isPickingKeyColor = false;
          canvas.style.cursor = 'default';
          showToast('Đã hủy hút màu nền');
          return;
        }
        const openModals = document.querySelectorAll('.modal-backdrop.show');
        if (openModals.length) openModals.forEach(item => item.classList.remove('show'));
        else clearTimelineSelection();
      },
      confirm: () => {
        const dialog = document.querySelector('.modal-backdrop.show');
        const button = dialog?.querySelector('[data-shortcut-default], .btn-primary:not(:disabled)');
        button?.click();
      },
      playPause: () => {
        if (reversePlaybackTimer) stopTimelinePlayback();
        else btnTimelinePlayPause?.click();
      },
      bladeTool: () => setActiveTimelineTool('razor'),
      selectionTool: () => setActiveTimelineTool('select'),
      rippleTool: () => setActiveTimelineTool('ripple'),
      rateTool: () => setActiveTimelineTool('rate'),
      trimTool: () => setActiveTimelineTool('trim'),
      textTool: () => document.getElementById('btnOpenAutoScriptModal')?.click(),
      trackSelectTool: () => setActiveTimelineTool('track-select'),
      rollingTool: () => setActiveTimelineTool('rolling'),
      slipTool: () => setActiveTimelineTool('slip'),
      slideTool: () => setActiveTimelineTool('slide'),
      handTool: () => setActiveTimelineTool('hand'),
      zoomTool: () => setActiveTimelineTool('zoom'),
      framePrev: () => seekByFrames(-1),
      frameNext: () => seekByFrames(1),
      editPrev: jumpToPrevCutPoint,
      editNext: jumpToNextCutPoint,
      timelineStart: () => document.getElementById('btnTimelineRestart')?.click(),
      timelineEnd: () => {
        previewCurrentSec = totalDurationSec;
        seekByFrames(0);
      },
      pagePrev: jumpToPrevCutPoint,
      pageNext: jumpToNextCutPoint,
      zoomIn: () => document.getElementById('btnZoomIn')?.click(),
      zoomOut: () => document.getElementById('btnZoomOut')?.click(),
      playReverse: startReversePlayback,
      playStop: stopTimelinePlayback,
      playForward: () => {
        if (reversePlaybackTimer) stopTimelinePlayback();
        if (!isTimelinePlaying) btnTimelinePlayPause?.click();
      },
      playSlower: () => {
        timelineSpeedMultiplier = 0.5;
        if (studentVideoElem) studentVideoElem.playbackRate = timelineSpeedMultiplier;
        if (!isTimelinePlaying) btnTimelinePlayPause?.click();
      },
      playFaster: togglePlaybackSpeed,
      markIn: () => {
        timelineMarkIn = previewCurrentSec;
        window.talk11TimelineRange = { in: timelineMarkIn, out: timelineMarkOut };
        renderTimelineInOutRange();
        showToast(`Mark In: ${formatTimePrecise(timelineMarkIn)}`);
      },
      markOut: () => {
        timelineMarkOut = previewCurrentSec;
        window.talk11TimelineRange = { in: timelineMarkIn, out: timelineMarkOut };
        renderTimelineInOutRange();
        showToast(`Mark Out: ${formatTimePrecise(timelineMarkOut)}`);
      },
      split: () => { saveTimelineState('Split Clip'); splitSlotAtPlayhead(); },
      splitAll: splitAllTracksAtPlayhead,
      duplicate: () => selectedTimelineItems.length > 1 ? (copySelectedTimelineItems(), pasteTimelineItems()) : duplicateCurrentSlot(),
      rippleDelete: () => { saveTimelineState('Ripple Delete'); deleteSelectedTimelineItem(true); },
      speedDuration: togglePlaybackSpeed,
      marker: toggleTimelineMarker,
      snap: () => document.getElementById('btnTimelineSnap')?.click(),
      fitTimeline: () => document.getElementById('btnZoomFit')?.click(),
      trimLeft: rippleTrimLeft,
      trimRight: rippleTrimRight,
      compound: createCompoundClip,
      ungroup: ungroupCompoundClip,
      restart: () => document.getElementById('btnTimelineRestart')?.click(),
      panelNext: () => {
        const tabs = Array.from(document.querySelectorAll('.sidebar-tab-pill'));
        if (tabs.length) tabs[(tabs.findIndex(tab => tab.classList.contains('active')) + 1) % tabs.length].click();
      },
      panelPrev: () => {
        const tabs = Array.from(document.querySelectorAll('.sidebar-tab-pill'));
        if (tabs.length) tabs[(tabs.findIndex(tab => tab.classList.contains('active')) - 1 + tabs.length) % tabs.length].click();
      },
      fullscreen: () => {
        const panel = window.Talk11KeyboardShortcuts?.getHoveredPanel();
        const target = panel || document.getElementById('canvasWrapper') || canvas;
        if (document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => showToast('Could not exit fullscreen mode.'));
        } else if (target?.requestFullscreen) {
          target.requestFullscreen().catch(() => showToast('Could not enter fullscreen mode.'));
        } else {
          showToast('Fullscreen is unavailable for this panel.');
        }
      },
      maximizePanel: () => {
        const panel = window.Talk11KeyboardShortcuts?.getHoveredPanel();
        if (panel) panel.classList.toggle('keyboard-panel-maximized');
        else showToast('Point at a panel before maximizing it.');
      },
      uiZoomIn: () => document.getElementById('btnZoomIn')?.click(),
      uiZoomOut: () => document.getElementById('btnZoomOut')?.click(),
      textBold: () => runTextCommand('textBold'),
      textItalic: () => runTextCommand('textItalic'),
      textLarger: () => runTextCommand('textLarger'),
      textSmaller: () => runTextCommand('textSmaller'),
      nudgeLeft: () => nudgeSelectedItems(-1),
      nudgeRight: () => nudgeSelectedItems(1),
      nudgeManyLeft: () => nudgeSelectedItems(-5),
      nudgeManyRight: () => nudgeSelectedItems(5),
      trackUp: () => showToast('This project has no additional video tracks to move to.'),
      trackDown: () => showToast('This project has no additional video tracks to move to.'),
      help: () => window.Talk11KeyboardShortcuts?.open(),
      export: () => {
        const button = document.getElementById('btnQuickStudio60s') || document.getElementById('btnExportVideo');
        button?.click();
      }
    });

    // MASTER GLOBAL SHORTCUT DISPATCHER
    window.addEventListener('keydown', (e) => {
      if (window.Talk11KeyboardShortcuts) {
        return;
      }
      const activeEl = document.activeElement;
      const tag = (activeEl && activeEl.tagName) ? activeEl.tagName.toUpperCase() : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (activeEl && activeEl.isContentEditable)) {
        if (e.key === 'Escape') {
          activeEl.blur();
        }
        return;
      }

      // Ngăn chặn sự kiện repeat liên tục làm loạn các phím toggle đơn lẻ
      if (e.repeat && ['Space', 'KeyC', 'KeyQ', 'KeyW', 'KeyM', 'KeyS', 'KeyR', 'KeyT', 'Delete', 'Backspace'].includes(e.code)) {
        e.preventDefault();
        return;
      }

      // 1. Esc: Đóng toàn bộ modals
      if (e.key === 'Escape') {
        e.preventDefault();
        document.querySelectorAll('.modal-backdrop.show').forEach(m => m.classList.remove('show'));
        return;
      }

      // 2. Ctrl + Z: Undo Timeline
      if (e.ctrlKey && !e.shiftKey && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        undoTimeline();
        return;
      }

      // 3. Ctrl + Y hoặc Ctrl + Shift + Z: Redo Timeline
      if ((e.ctrlKey && (e.key === 'y' || e.key === 'Y')) || (e.ctrlKey && e.shiftKey && (e.key === 'z' || e.key === 'Z'))) {
        e.preventDefault();
        redoTimeline();
        return;
      }

      // 4. Alt + Shift + G: Ungroup / Khớp đều clip
      if (e.altKey && e.shiftKey && (e.key === 'g' || e.key === 'G')) {
        e.preventDefault();
        ungroupCompoundClip();
        return;
      }

      // 5. Alt + G: Compound Clip (Gộp clip tổ hợp)
      if (e.altKey && !e.shiftKey && (e.key === 'g' || e.key === 'G')) {
        e.preventDefault();
        createCompoundClip();
        return;
      }

      // 6. Ctrl + D: Duplicate Clip (Nhân bản clip đang chọn)
      if (e.ctrlKey && !e.shiftKey && (e.key === 'd' || e.key === 'D')) {
        e.preventDefault();
        duplicateCurrentSlot();
        return;
      }

      // 7. Ctrl + E: Kích hoạt Xuất Video
      if (e.ctrlKey && !e.shiftKey && (e.key === 'e' || e.key === 'E')) {
        e.preventDefault();
        const exportDur = getFinalExportDuration();
        startExport(exportDur);
        return;
      }

      // 8. Space: Phát / Tạm dừng
      if (e.code === 'Space') {
        e.preventDefault();
        if (btnTimelinePlayPause) btnTimelinePlayPause.click();
        return;
      }

      // 9. C hoặc Ctrl + B: Cắt clip tại vị trí Playhead (Split)
      if ((!e.ctrlKey && !e.altKey && (e.key === 'c' || e.key === 'C')) || (e.ctrlKey && (e.key === 'b' || e.key === 'B'))) {
        e.preventDefault();
        saveTimelineState('Split Clip');
        splitSlotAtPlayhead();
        return;
      }

      // 10. Q: Ripple Trim Left (Cắt bỏ phần bên trái tới đầu clip)
      if (!e.ctrlKey && !e.altKey && !e.shiftKey && (e.key === 'q' || e.key === 'Q')) {
        e.preventDefault();
        rippleTrimLeft();
        return;
      }

      // 11. W: Ripple Trim Right (Cắt bỏ phần bên phải tới đuôi clip)
      if (!e.ctrlKey && !e.altKey && !e.shiftKey && (e.key === 'w' || e.key === 'W')) {
        e.preventDefault();
        rippleTrimRight();
        return;
      }

      // 12. T: Mở công cụ Kịch bản & Phụ đề tự động
      if (!e.ctrlKey && !e.altKey && !e.shiftKey && (e.key === 't' || e.key === 'T')) {
        e.preventDefault();
        const autoModal = document.getElementById('autoScriptModal');
        if (autoModal) {
          autoModal.classList.toggle('show');
          if (autoModal.classList.contains('show') && rawScriptInput && !rawScriptInput.value.trim()) {
            rawScriptInput.value = sampleNewsScript;
            rawScriptInput.dispatchEvent(new Event('input'));
          }
          showToast('📝 [T] Mở công cụ Phụ đề & Kịch bản tự động');
        }
        return;
      }

      // 13. R: Đổi tốc độ phát lại (Speed) hoặc Shift + R: Reset về 0s
      if (!e.ctrlKey && !e.altKey && (e.key === 'r' || e.key === 'R')) {
        e.preventDefault();
        if (e.shiftKey) {
          if (btnTimelineRestart) btnTimelineRestart.click();
          showToast('⏮️ [Shift+R] Đã về đầu timeline 0s');
        } else {
          togglePlaybackSpeed();
        }
        return;
      }

      // 14. M: Thêm điểm đánh dấu (Marker)
      if (!e.ctrlKey && !e.altKey && !e.shiftKey && (e.key === 'm' || e.key === 'M')) {
        e.preventDefault();
        toggleTimelineMarker();
        return;
      }

      // 14b. S: Bật / Tắt Hút nam châm (Magnetic Snapping)
      if (!e.ctrlKey && !e.altKey && !e.shiftKey && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        const btnSnap = document.getElementById('btnTimelineSnap');
        if (btnSnap) {
          btnSnap.click();
        } else {
          isTimelineSnapping = !isTimelineSnapping;
          showToast(isTimelineSnapping ? '🧲 [S] Hút nam châm (Snap): ĐÃ BẬT' : '⚪ [S] Hút nam châm (Snap): ĐÃ TẮT');
        }
        return;
      }

      // 14c. Ctrl + = / Ctrl + +: Phóng to Timeline
      if ((e.ctrlKey || e.metaKey) && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        const btnPlus = document.getElementById('btnZoomIn');
        if (btnPlus) btnPlus.click();
        return;
      }

      // 14d. Ctrl + -: Thu nhỏ Timeline
      if ((e.ctrlKey || e.metaKey) && (e.key === '-' || e.key === '_')) {
        e.preventDefault();
        const btnMinus = document.getElementById('btnZoomOut');
        if (btnMinus) btnMinus.click();
        return;
      }

      // 14e. Shift + Z: Thu phóng vừa khít màn hình (Fit Timeline)
      if (e.shiftKey && !e.ctrlKey && !e.altKey && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        const btnFit = document.getElementById('btnZoomFit');
        if (btnFit) {
          btnFit.click();
        } else if (typeof zoomTimelineFit === 'function') {
          zoomTimelineFit();
        }
        return;
      }

      // 14f. Ctrl + S: Lưu dự án JSON
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        const btnSave = document.getElementById('btnSaveProjectJSON');
        if (btnSave) btnSave.click();
        return;
      }

      // 15. Delete hoặc Backspace: Xóa clip / phụ đề đang chọn
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        saveTimelineState('Delete Selected Item');
        deleteSelectedTimelineItem();
        return;
      }

      // 16. Arrow Left: Tua lùi 0.1s (Shift: 1s)
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const step = e.shiftKey ? 1.0 : 0.1;
        previewCurrentSec = Math.max(0, Math.round((previewCurrentSec - step) * 10) / 10);
        updatePlayheadPosition(previewCurrentSec);
        if (playbackTimeDisplay) {
          playbackTimeDisplay.textContent = `${formatTimePrecise(previewCurrentSec)} / ${formatTimePrecise(totalDurationSec)}`;
        }
        if (studentVideoElem && (studentVideoDuration > 0 || rawStudentVideoDuration > 0)) {
          try {
            const vidTarget = getStudentVideoPlaybackTime(previewCurrentSec);
            if (studentVideoElem.fastSeek) {
              try { studentVideoElem.fastSeek(vidTarget); } catch(eFast) { studentVideoElem.currentTime = vidTarget; }
            } else {
              studentVideoElem.currentTime = vidTarget;
            }
          } catch(e) {}
        }
        try { render(previewCurrentSec); } catch(err) {}
        return;
      }

      // 17. Arrow Right: Tua tới 0.1s (Shift: 1s)
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        const step = e.shiftKey ? 1.0 : 0.1;
        previewCurrentSec = Math.min(totalDurationSec, Math.round((previewCurrentSec + step) * 10) / 10);
        updatePlayheadPosition(previewCurrentSec);
        if (playbackTimeDisplay) {
          playbackTimeDisplay.textContent = `${formatTimePrecise(previewCurrentSec)} / ${formatTimePrecise(totalDurationSec)}`;
        }
        if (studentVideoElem && (studentVideoDuration > 0 || rawStudentVideoDuration > 0)) {
          try {
            const vidTarget = getStudentVideoPlaybackTime(previewCurrentSec);
            if (studentVideoElem.fastSeek) {
              try { studentVideoElem.fastSeek(vidTarget); } catch(eFast) { studentVideoElem.currentTime = vidTarget; }
            } else {
              studentVideoElem.currentTime = vidTarget;
            }
          } catch(e) {}
        }
        try { render(previewCurrentSec); } catch(err) {}
        return;
      }

      // 18. Arrow Up: Nhảy về điểm cắt trước đó
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        jumpToPrevCutPoint();
        return;
      }

      // 19. Arrow Down: Nhảy tới điểm cắt tiếp theo
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        jumpToNextCutPoint();
        return;
      }

      // 20. Home: Seek to 0s
      if (e.key === 'Home') {
        e.preventDefault();
        if (btnTimelineRestart) btnTimelineRestart.click();
        return;
      }

      // 21. End: Seek to end
      if (e.key === 'End') {
        e.preventDefault();
        previewCurrentSec = totalDurationSec;
        updatePlayheadPosition(previewCurrentSec);
        if (playbackTimeDisplay) {
          playbackTimeDisplay.textContent = `${formatTimePrecise(previewCurrentSec)} / ${formatTimePrecise(totalDurationSec)}`;
        }
        try { render(previewCurrentSec); } catch(err) {}
        return;
      }

      // 22. F: Toàn màn hình Preview
      if (!e.ctrlKey && !e.altKey && (e.key === 'f' || e.key === 'F')) {
        e.preventDefault();
        const container = document.getElementById('canvasWrapper') || canvas;
        if (!document.fullscreenElement) {
          if (container && container.requestFullscreen) container.requestFullscreen().catch(() => {});
        } else {
          if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
        }
        return;
      }

      // 23. ? hoặc /: Bật tắt bảng phím tắt
      if (e.key === '?' || (e.key === '/' && e.shiftKey)) {
        e.preventDefault();
        const m = document.getElementById('shortcutsModal');
        if (m) m.classList.toggle('show');
        return;
      }
    });

