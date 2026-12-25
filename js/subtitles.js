/**
 * TALK11 BROADCAST STUDIO - SUBTITLES, SRT/VTT PARSER & TRANSCRIPT LIBRARY
 * Speech burst auto-alignment, transcript presets vault, subtitle editor, and drag positioning.
 */

    // ----------------------------------------------------
    // 11 SUBTITLES UI & SYNCHRONIZATION (MOVABLE & HIDEABLE)
    // ----------------------------------------------------
    function toggleSubtitlesVisibility(visible) {
      showSubtitles = visible;
      if (chkShowSubtitles) chkShowSubtitles.checked = showSubtitles;
      if (btnToggleSubTrack) btnToggleSubTrack.textContent = showSubtitles ? '👁️' : '🚫';
      if (subVisibilityStatus) {
        subVisibilityStatus.textContent = showSubtitles ? '● Đang hiển thị' : '○ Đã ẩn';
        subVisibilityStatus.style.color = showSubtitles ? '#34D399' : '#EF4444';
      }
      if (trackSubRow) trackSubRow.classList.toggle('track-muted', !showSubtitles);
      renderSubtitlesUI();
      try { render(previewCurrentSec); } catch(e) {}
      showToast(showSubtitles ? '✓ Đã bật hiển thị phụ đề' : '✓ Đã ẩn phụ đề trên video');
    }

    if (chkShowSubtitles) {
      chkShowSubtitles.addEventListener('change', (e) => {
        toggleSubtitlesVisibility(e.target.checked);
      });
    }

    if (btnToggleSubTrack) {
      btnToggleSubTrack.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleSubtitlesVisibility(!showSubtitles);
      });
    }

    // Subtitle Position Presets
    document.querySelectorAll('.btn-sub-preset').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = btn.getAttribute('data-pos');
        if (p === 'bottom') {
          subPosY = 960;
          subPosX = 0;
        } else if (p === 'middle') {
          subPosY = 540;
          subPosX = 0;
        } else if (p === 'top') {
          subPosY = 140;
          subPosX = 0;
        }
        if (sliderSubPosY) sliderSubPosY.value = subPosY;
        if (valSubPosY) valSubPosY.textContent = `${subPosY}px`;
        if (sliderSubPosX) sliderSubPosX.value = subPosX;
        if (valSubPosX) valSubPosX.textContent = `${subPosX}px`;
        try { render(previewCurrentSec); } catch(e) {}
        showToast(`✓ Đã đặt vị trí phụ đề: ${btn.textContent.trim()}`);
      });
    });

    if (sliderSubPosY) {
      sliderSubPosY.addEventListener('input', (e) => {
        subPosY = parseInt(e.target.value) || 960;
        if (valSubPosY) valSubPosY.textContent = `${subPosY}px`;
        try { render(previewCurrentSec); } catch(err) {}
      });
    }

    if (sliderSubPosX) {
      sliderSubPosX.addEventListener('input', (e) => {
        subPosX = parseInt(e.target.value) || 0;
        if (valSubPosX) valSubPosX.textContent = `${subPosX}px`;
        try { render(previewCurrentSec); } catch(err) {}
      });
    }

    if (sliderSubFontSize) {
      sliderSubFontSize.addEventListener('input', (e) => {
        subFontSize = parseInt(e.target.value) || 24;
        if (valSubFontSize) valSubFontSize.textContent = `${subFontSize}px`;
        try { render(previewCurrentSec); } catch(err) {}
      });
    }

    
    // ========================================================
    // AUTO SPEECH-TO-TEXT & SPEECH BURST ALIGNED SUBTITLES ENGINE
    // ========================================================
    function parseSrtOrVtt(content) {
      if (!content || typeof content !== 'string') return [];
      const items = [];
      const clean = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
      const blocks = clean.split(/\n\s*\n/);

      function parseTs(str) {
        if (!str) return 0;
        const p = str.trim().replace(',', '.').split(':');
        if (p.length === 3) return parseFloat(p[0]) * 3600 + parseFloat(p[1]) * 60 + parseFloat(p[2]);
        if (p.length === 2) return parseFloat(p[0]) * 60 + parseFloat(p[1]);
        return parseFloat(p[0]) || 0;
      }

      for (const b of blocks) {
        const lines = b.trim().split('\n').map(l => l.trim()).filter(Boolean);
        if (lines.length < 2) continue;
        let timeIdx = -1;
        for (let i = 0; i < lines.length; i++) {
          if (lines[i].includes('-->')) {
            timeIdx = i;
            break;
          }
        }
        if (timeIdx === -1) continue;
        const parts = lines[timeIdx].split('-->');
        if (parts.length !== 2) continue;
        const startSec = Math.round(parseTs(parts[0]) * 10) / 10;
        const endSec = Math.round(parseTs(parts[1]) * 10) / 10;
        const text = lines.slice(timeIdx + 1).join(' ').replace(/<[^>]*>/g, '').trim();
        if (text && endSec > startSec) {
          items.push({ startSec, endSec, text });
        }
      }
      return items;
    }

    async function autoGenerateSubtitlesFromVideo() {
      if (!studentVideoElem || (studentVideoDuration <= 0 && rawStudentVideoDuration <= 0)) {
        showToast('⚠️ Vui lòng tải video của bé lên trước khi tự tạo phụ đề!');
        return;
      }

      const dur = (studentVideoDuration > 0) ? studentVideoDuration : rawStudentVideoDuration;
      const startOffset = studentTimeOffset || 0;
      const stitchedClips = isSilenceCutEnabled && Array.isArray(studentStitchedClips)
        ? studentStitchedClips
        : [];
      const mapSourceTimeToTimeline = (sourceSec) => {
        const sourceTime = Math.max(0, Number(sourceSec) || 0);
        if (stitchedClips.length === 0) return sourceTime;
        const containingClip = stitchedClips.find(clip =>
          sourceTime >= clip.origStart && sourceTime <= clip.origEnd
        );
        if (containingClip) {
          return containingClip.timelineStart + Math.min(
            containingClip.duration,
            sourceTime - containingClip.origStart
          );
        }
        const nextClip = stitchedClips.find(clip => sourceTime < clip.origStart);
        return nextClip
          ? nextClip.timelineStart
          : stitchedClips[stitchedClips.length - 1].timelineEnd;
      };
      showToast('🎙️ Đang trích xuất âm thanh và nhận diện lời thoại...');

      // 1. Phân tích cụm phát âm thực tế (Speech Bursts) từ dữ liệu Audio Waveform
      let speechIntervals = [];
      if (studentStitchedClips && studentStitchedClips.length > 0) {
        speechIntervals = studentStitchedClips.map(c => ({
          start: Math.round((startOffset + c.timelineStart) * 10) / 10,
          end: Math.round((startOffset + c.timelineEnd) * 10) / 10
        }));
      } else if (studentSilenceSegments && studentSilenceSegments.length > 0) {
        let cur = 0;
        studentSilenceSegments.forEach(sil => {
          if (sil.start > cur + 0.6) {
            speechIntervals.push({
              start: Math.round((startOffset + cur) * 10) / 10,
              end: Math.round((startOffset + sil.start) * 10) / 10
            });
          }
          cur = Math.max(cur, sil.end);
        });
        if (cur < dur - 0.6) {
          speechIntervals.push({
            start: Math.round((startOffset + cur) * 10) / 10,
            end: Math.round((startOffset + dur) * 10) / 10
          });
        }
      }

      // 2. Lấy nguồn câu từ kịch bản người dùng đã nhập (nếu có) hoặc nhận diện giọng nói
      let userScriptSentences = [];
      if (subtitlesScrollTextarea && subtitlesScrollTextarea.value.trim()) {
        userScriptSentences = subtitlesScrollTextarea.value
          .replace(/\r\n/g, '\n')
          .split(/(?<=[.!?;\n])\s+/)
          .map(s => s.trim().replace(/^[-•*]\s*/, ''))
          .filter(s => s.length > 2);
      }

      if (userScriptSentences.length > 0) {
        subtitlesList = userScriptSentences.map((text, idx) => {
          const interval = speechIntervals[idx];
          const stepDur = dur / userScriptSentences.length;
          const startSec = interval
            ? interval.start
            : Math.round((startOffset + idx * stepDur) * 10) / 10;
          const endSec = interval
            ? interval.end
            : Math.round((startOffset + (idx + 1) * stepDur) * 10) / 10;
          return {
            id: idx + 1,
            startSec,
            endSec: Math.min(totalDurationSec, Math.max(startSec + 0.5, endSec)),
            text,
            hidden: false
          };
        });
      } else {
        try {
          const videoBlob = window.currentStudentVideoBlob;
          let response;
          if (videoBlob instanceof Blob) {
            const filename = window.currentStudentVideoFileName || studentVideoFileName || 'student.mp4';
            const languageSelect = document.getElementById('selectSubTabLanguage');
            const dialectSelect = document.getElementById('selectSubTabAccent');
            const cleaningSelect = document.getElementById('selectSubTabAudioCleaning');
            const correctionToggle = document.getElementById('chkSubTabContextCorrection');
            const correctionThresholdSelect = document.getElementById('selectSubTabCorrectionThreshold');
            const language = languageSelect?.value || 'auto';
            const accent = dialectSelect?.value || 'auto';
            const audioCleaning = cleaningSelect?.value || 'light';
            const contextCorrection = correctionToggle?.checked ? 'true' : 'false';
            const correctionThreshold = correctionThresholdSelect?.value || '0.65';
            const topic = document.getElementById('inputVideoTopic')?.value?.trim() || '';
            const query = new URLSearchParams({
              filename,
              model: 'base',
              language,
              accent,
              audio_cleaning: audioCleaning,
              context_correction: contextCorrection,
              correction_threshold: correctionThreshold,
              topic
            });
            response = await fetch(`/api/ai/transcribe?${query.toString()}`, {
              method: 'POST',
              headers: { 'Content-Type': videoBlob.type || 'application/octet-stream' },
              body: videoBlob
            });
          } else {
            const languageSelect = document.getElementById('selectSubTabLanguage');
            const dialectSelect = document.getElementById('selectSubTabAccent');
            const cleaningSelect = document.getElementById('selectSubTabAudioCleaning');
            const correctionToggle = document.getElementById('chkSubTabContextCorrection');
            const correctionThresholdSelect = document.getElementById('selectSubTabCorrectionThreshold');
            const language = languageSelect?.value || 'auto';
            const accent = dialectSelect?.value || 'auto';
            const audioCleaning = cleaningSelect?.value || 'light';
            const contextCorrection = correctionToggle?.checked ? 'true' : 'false';
            const correctionThreshold = correctionThresholdSelect?.value || '0.65';
            const topic = document.getElementById('inputVideoTopic')?.value?.trim() || '';
            const query = new URLSearchParams({
              model: 'base',
              language,
              accent,
              audio_cleaning: audioCleaning,
              context_correction: contextCorrection,
              correction_threshold: correctionThreshold,
              topic
            });
            response = await fetch(`/api/ai/transcribe?${query.toString()}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ input: studentVideoFileName, model: 'base' })
            });
          }

          const data = await response.json();
          if (!response.ok || !data.success) {
            throw new Error(data.error || 'Không thể nhận diện âm thanh video');
          }
          const transcriptSegments = (data.segments || [])
            .filter(segment => segment.text && Number.isFinite(Number(segment.start)) && Number.isFinite(Number(segment.end)))
            .map(segment => {
              const startSec = Math.max(0, startOffset + mapSourceTimeToTimeline(segment.start));
              const endSec = Math.min(
                Number(totalDurationSec) > 0 ? totalDurationSec : startOffset + dur,
                startOffset + mapSourceTimeToTimeline(segment.end)
              );
              const words = (Array.isArray(segment.words) ? segment.words : []).map(word => ({
                ...word,
                startSec: startOffset + mapSourceTimeToTimeline(word.start),
                endSec: startOffset + mapSourceTimeToTimeline(word.end)
              })).filter(word => word.endSec > word.startSec);
              return {
                startSec,
                endSec,
                text: segment.text.trim(),
                originalText: segment.original_text || segment.text.trim(),
                words,
                hidden: false
              };
            })
            .filter(segment => segment.endSec > segment.startSec);

          if (transcriptSegments.length === 0) {
            throw new Error('Không tìm thấy lời thoại trong video. Hãy kiểm tra âm thanh hoặc thử video khác.');
          }

          subtitlesList = transcriptSegments.map((segment, idx) => ({ ...segment, id: idx + 1 }));
          if (subtitlesScrollTextarea) {
            subtitlesScrollTextarea.value = subtitlesList.map(segment => segment.text).join('\n');
            updateScrollScriptStats();
          }
          showSubtitles = true;
          if (chkShowSubtitles) chkShowSubtitles.checked = true;
          renderSubtitlesUI();
          renderTimelineTrackBlocks();
          syncDurationUI();
          try { render(previewCurrentSec); } catch(e) {}
          pushUndoState('Nhận diện lời thoại và tạo phụ đề');
          const correction = data.context_correction;
          const correctionNotice = correction?.enabled
            ? correction.corrected_words > 0
              ? ` Đã sửa ${correction.corrected_words} từ confidence thấp theo ngữ cảnh.${correction.rejected_candidates ? ` Bỏ qua ${correction.rejected_candidates} gợi ý không khớp từ điển.` : ''}`
              : correction.status === 'no_low_confidence_words'
                ? ' Không có từ nào dưới ngưỡng cần hiệu chỉnh.'
                : correction.rejected_candidates > 0
                  ? ` Giữ nguyên lời nhận diện; ${correction.rejected_candidates} gợi ý không khớp từ điển.`
                  : ' Không có gợi ý nào đủ chắc chắn để thay từ.'
            : '';
          showToast(`✓ Đã nhận diện ${subtitlesList.length} câu (${data.asr_engine || data.detected_language || 'tự động'}) và nạp phụ đề lên timeline!${correctionNotice}`);
          return;
        } catch (error) {
          console.error('Subtitle transcription failed:', error);
          showToast(`❌ Nhận diện phụ đề thất bại: ${error.message}`);
          return;
        }
      }

      showSubtitles = true;
      if (chkShowSubtitles) chkShowSubtitles.checked = true;
      renderSubtitlesUI();
      renderTimelineTrackBlocks();
      syncDurationUI();
      try { render(previewCurrentSec); } catch(e) {}
      pushUndoState('Tự động tạo phụ đề theo nhịp giọng nói');
      showToast(`✨ Đã tự động tạo và khớp phụ đề chính xác với nhịp nói của bé!`);
    }

    function renderSubtitlesUI() {
      subtitlesListContainer.innerHTML = '';
      trackSubContent.innerHTML = '';

      subtitlesList.forEach((sub, idx) => {
        // 1. Sidebar Card
        const card = document.createElement('div');
        card.className = `sub-item-card ${sub.hidden ? 'sub-hidden' : ''}`;
        card.id = `sub_card_${sub.id}`;

        card.innerHTML = `
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 4px;">
            <div style="display: flex; align-items: center; gap: 5px;">
              <span style="font-size: 10.5px; font-weight: 800; color: ${sub.hidden ? '#64748B' : '#38BDF8'};">Sub #${idx + 1}</span>
              <button type="button" class="btn-toggle-sub-item" data-id="${sub.id}" style="padding: 1px 5px; font-size: 9.5px; cursor: pointer; border-radius: 3px; background: ${sub.hidden ? 'rgba(239, 68, 68, 0.15)' : 'rgba(56, 189, 248, 0.15)'}; border: 1px solid ${sub.hidden ? 'rgba(239, 68, 68, 0.4)' : 'rgba(56, 189, 248, 0.3)'}; color: ${sub.hidden ? '#FCA5A5' : '#38BDF8'};" title="${sub.hidden ? 'Bấm để hiển thị lại câu này' : 'Bấm để ẩn câu này khỏi video'}">
                ${sub.hidden ? '🚫 Ẩn' : '👁️ Hiện'}
              </button>
            </div>
            <div style="display: flex; align-items: center; gap: 3px; font-size: 10px; color: #94A3B8;">
              <input type="number" min="0" max="${totalDurationSec}" class="form-control input-sub-start" data-id="${sub.id}" value="${sub.startSec}" style="width: 38px; padding: 1px 3px; text-align: center; font-size: 10px;" title="Giây bắt đầu">s
              <span>➔</span>
              <input type="number" min="0" max="${totalDurationSec}" class="form-control input-sub-end" data-id="${sub.id}" value="${sub.endSec}" style="width: 38px; padding: 1px 3px; text-align: center; font-size: 10px;" title="Giây kết thúc">s
            </div>
          </div>
          <input type="text" class="form-control input-sub-text" data-id="${sub.id}" placeholder="Nhập câu phụ đề #${idx + 1}..." style="font-size: 11px; padding: 3px 6px; ${sub.hidden ? 'opacity: 0.55;' : ''}">
        `;
        card.querySelector('.input-sub-text').value = sub.text || '';
        subtitlesListContainer.appendChild(card);

        // 2. Timeline Sub Block
        const block = document.createElement('div');
        const isSelected = typeof isTimelineItemSelected === 'function'
          ? isTimelineItemSelected('sub', sub.id)
          : selectedTimelineItem && selectedTimelineItem.type === 'sub' && selectedTimelineItem.id === sub.id;
        block.className = `timeline-block block-sub ${sub.hidden ? 'block-muted' : ''} ${isSelected ? 'selected-clip' : ''}`;
        block.id = `sub_block_${sub.id}`;
        block.style.left = `${sub.startSec * timelineZoomPxPerSec}px`;
        block.style.width = `${Math.max(20, (sub.endSec - sub.startSec) * timelineZoomPxPerSec)}px`;
        block.textContent = `${sub.hidden ? '🚫 ' : ''}#${idx + 1}. ${sub.text}`;
        block.title = `Sub #${idx + 1} (${sub.startSec}s - ${sub.endSec}s): ${sub.text} [Nhấp để chọn / Phím Del để xóa]`;

        block.addEventListener('click', (e) => {
          e.stopPropagation();
          selectTimelineItem('sub', sub.id, e.shiftKey);
        });

        // Interactive Timeline Dragging for Subtitle Block (Mouse & Touch supported)
        const startDragSubBlock = (ev) => {
          ev.stopPropagation();
          const startX = getPointerClientX(ev);
          if (startX === undefined || isNaN(startX)) return;
          const origStart = sub.startSec;
          const origEnd = sub.endSec;
          const dur = Math.max(1, origEnd - origStart);
          let didMove = false;

          const onMouseMove = (moveEv) => {
            const curX = getPointerClientX(moveEv);
            if (curX === undefined || isNaN(curX)) return;
            const diffPx = curX - startX;
            if (Math.abs(diffPx) > 3) didMove = true;
            const diffSec = Math.round(diffPx / timelineZoomPxPerSec);
            const newStart = Math.max(0, Math.min(totalDurationSec - dur, origStart + diffSec));
            block.style.left = `${newStart * timelineZoomPxPerSec}px`;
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
              const newStart = Math.max(0, Math.min(totalDurationSec - dur, origStart + diffSec));
              sub.startSec = newStart;
              sub.endSec = newStart + dur;
              renderSubtitlesUI();
              try { render(previewCurrentSec); } catch(e) {}
              showToast(`✓ Đã dời Sub #${sub.id} đến ${sub.startSec}s ➔ ${sub.endSec}s`);
            }
          };

          window.addEventListener('mousemove', onMouseMove, { passive: false });
          window.addEventListener('mouseup', onMouseUp);
          window.addEventListener('touchmove', onMouseMove, { passive: false });
          window.addEventListener('touchend', onMouseUp);
          window.addEventListener('touchcancel', onMouseUp);
        };

        block.addEventListener('mousedown', startDragSubBlock);
        block.addEventListener('touchstart', startDragSubBlock, { passive: false });

        trackSubContent.appendChild(block);
      });

      // Events for Sub text
      subtitlesListContainer.querySelectorAll('.input-sub-text').forEach(inp => {
        inp.addEventListener('input', (e) => {
          const s = subtitlesList.find(x => x.id === parseInt(e.target.getAttribute('data-id')));
          if (s) {
            s.text = e.target.value;
            if (Array.isArray(s.words)) delete s.words;
            const b = document.getElementById(`sub_block_${s.id}`);
            if (b) b.textContent = `${s.hidden ? '🚫 ' : ''}#${s.id}. ${s.text}`;
            try { render(previewCurrentSec); } catch(err) {}
          }
        });
      });

      // Events for Toggle Sub item
      subtitlesListContainer.querySelectorAll('.btn-toggle-sub-item').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const s = subtitlesList.find(x => x.id === parseInt(btn.getAttribute('data-id')));
          if (s) {
            s.hidden = !s.hidden;
            renderSubtitlesUI();
            try { render(previewCurrentSec); } catch(err) {}
            showToast(s.hidden ? `✓ Đã ẩn câu phụ đề #${s.id}` : `✓ Đã bật câu phụ đề #${s.id}`);
          }
        });
      });

      // Events for Sub Start and End times
      subtitlesListContainer.querySelectorAll('.input-sub-start').forEach(inp => {
        inp.addEventListener('change', (e) => {
          const s = subtitlesList.find(x => x.id === parseInt(e.target.getAttribute('data-id')));
          if (s) {
            s.startSec = Math.max(0, Math.min(s.endSec - 1, parseInt(e.target.value) || 0));
            renderSubtitlesUI();
            try { render(previewCurrentSec); } catch(err) {}
          }
        });
      });

      subtitlesListContainer.querySelectorAll('.input-sub-end').forEach(inp => {
        inp.addEventListener('change', (e) => {
          const s = subtitlesList.find(x => x.id === parseInt(e.target.getAttribute('data-id')));
          if (s) {
            s.endSec = Math.max(s.startSec + 1, Math.min(totalDurationSec, parseInt(e.target.value) || 1));
            renderSubtitlesUI();
            try { render(previewCurrentSec); } catch(err) {}
          }
        });
      });
    }

    if (btnAutoDistributeSubs) {
      btnAutoDistributeSubs.addEventListener('click', () => {
        const step = totalDurationSec / 11;
        subtitlesList.forEach((s, i) => {
          s.startSec = Math.round(i * step);
          s.endSec = Math.round((i + 1) * step);
        });
        renderSubtitlesUI();
        try { render(previewCurrentSec); } catch(e) {}
        showToast(`✓ Đã chia đều 11 câu phụ đề theo ${totalDurationSec}s!`);
      });
    }

    // ----------------------------------------------------
    // TRANSCRIPT VAULT / LIBRARY SYSTEM (KHO TRANSCRIPT & TẢI FILE)
    // ----------------------------------------------------
    const defaultTranscriptPresets = [
      {
        id: 'preset_thoisu_ai',
        title: 'Thời Sự Công Nghệ AI & Talk11 Studio',
        category: 'congnghe',
        categoryName: 'Công Nghệ AI',
        isDefault: true,
        createdAt: 'Hệ Thống',
        sentences: [
          'Chào mừng quý vị và các bạn đến với bản tin thời sự Talk11 hôm nay.',
          'Thị trường công nghệ toàn cầu vừa chứng kiến bước nhảy vọt mới về ứng dụng trí tuệ nhân tạo.',
          'Nhiều doanh nghiệp hàng đầu đang áp dụng mô hình tự động hóa vào dây chuyền sản xuất tin tức và truyền hình.',
          'Tại Việt Nam, các mô hình trường quay ảo 3D thời gian thực đang dần thay thế phòng thu truyền thống.',
          'Sự kết hợp giữa đồ họa tương tác cao và âm thanh vòm 3D tạo nên trải nghiệm sống động chưa từng có.',
          'Đặc biệt, hệ thống Talk11 Studio hỗ trợ dựng video thời sự chuẩn 60 khung hình/giây cực kỳ mượt mà.',
          'Biên tập viên có thể kéo thả kịch bản, tự động ngắt câu phụ đề và đồng bộ hiệu ứng chuyển cảnh TV tức thì.',
          'Toàn bộ quy trình từ ý tưởng, biên tập đến xuất bản video Full HD chỉ mất chưa đầy vài phút.',
          'Đội ngũ phát triển Talk11 tiếp tục mở rộng thư viện hiệu ứng và kết nối trực tiếp với CapCut PC.',
          'Mục tiêu hướng tới là tự động hóa hoàn toàn quy trình biên tập đa phương tiện thế hệ mới.',
          'Cảm ơn quý vị đã quan tâm theo dõi bản tin Talk11 hôm nay, xin chào và hẹn gặp lại.'
        ]
      },
      {
        id: 'preset_kinhte_taichinh',
        title: 'Bản Tin Kinh Tế - Tài Chính & Thị Trường',
        category: 'kinhte',
        categoryName: 'Kinh Tế',
        isDefault: true,
        createdAt: 'Hệ Thống',
        sentences: [
          'Kính chào quý vị, đây là bản tin tài chính kinh doanh Talk11 cập nhật trong ngày.',
          'Thị trường chứng khoán hôm nay ghi nhận sắc xanh lan tỏa trên hầu hết các nhóm ngành chủ lực.',
          'Dòng tiền khối ngoại tiếp tục mua ròng mạnh vào nhóm cổ phiếu công nghệ và năng lượng tái tạo.',
          'Chính phủ ban hành gói hỗ trợ lãi suất mới nhằm tiếp sức cho các doanh nghiệp vừa và nhỏ phục hồi sản xuất.',
          'Xuất khẩu nông thủy sản đạt mức tăng trưởng ấn tượng hơn mười lăm phần trăm so với cùng kỳ năm trước.',
          'Nhiều tập đoàn quốc tế công bố kế hoạch rót thêm hàng tỷ đô la vốn đầu tư trực tiếp FDI vào Việt Nam.',
          'Các chuyên gia tài chính khuyến nghị nhà đầu tư giữ tâm lý thận trọng trước biến động lãi suất quốc tế.',
          'Hệ sinh thái thanh toán số và thương mại điện tử tiếp tục bùng nổ với hàng triệu giao dịch mỗi ngày.',
          'Talk11 Kinh Tế sẽ liên tục cập nhật chỉ số thị trường và giá vàng trong các bản tin tiếp theo.',
          'Chúc quý nhà đầu tư có những quyết định tài chính hiệu quả và thành công trong phiên giao dịch hôm nay.',
          'Bản tin kinh tế Talk11 xin kính chào tạm biệt và hẹn gặp lại quý vị vào khung giờ ngày mai.'
        ]
      },
      {
        id: 'preset_thoitiet_thientai',
        title: 'Dự Báo Thời Tiết & Cảnh Báo Thiên Tai',
        category: 'thethao_thoitiet',
        categoryName: 'Thời Tiết',
        isDefault: true,
        createdAt: 'Hệ Thống',
        sentences: [
          'Xin kính chào quý vị, sau đây là bản tin dự báo thời tiết đặc biệt của Talk11 News.',
          'Một khối không khí lạnh tăng cường đang di chuyển nhanh xuống các tỉnh thành phía Bắc nước ta.',
          'Nhiệt độ tại thủ đô Hà Nội và các tỉnh đồng bằng giảm sâu, trời rét đậm về đêm và sáng sớm.',
          'Khu vực miền Trung xuất hiện mưa rào rải rác kèm theo dông lốc ở một số huyện ven biển.',
          'Ban chỉ đạo phòng chống thiên tai khuyến cáo ngư dân chủ động neo đậu tàu thuyền vào nơi an toàn.',
          'Trong khi đó tại Nam Bộ và Tây Nguyên, thời tiết duy trì nắng ráo thuận lợi cho các hoạt động dã ngoại ngoài trời.',
          'Chỉ số tia cực tím UV tại Thành phố Hồ Chí Minh ở mức trung bình, độ ẩm không khí dao động quanh mức sáu mươi phần trăm.',
          'Người dân khi lưu thông trên các tuyến đèo núi cần chú ý đề phòng sương mù dày đặc che khuất tầm nhìn.',
          'Talk11 sẽ liên tục cập nhật bản đồ vệ tinh và cảnh báo thời tiết nguy hiểm đến quý khán giả.',
          'Hãy chủ động chuẩn bị trang phục giữ ấm và theo dõi các bản tin thời tiết của chúng tôi.',
          'Cảm ơn quý vị đã đồng hành cùng Talk11 Weather, chúc quý vị một ngày làm việc an lành và may mắn.'
        ]
      },
      {
        id: 'preset_thethao_soidong',
        title: 'Chuyển Động Thể Thao & Đỉnh Cao Tranh Tài',
        category: 'thethao_thoitiet',
        categoryName: 'Thể Thao',
        isDefault: true,
        createdAt: 'Hệ Thống',
        sentences: [
          'Chào mừng quý khán giả đến với nhịp đập thể thao sôi động cùng Talk11 Sports News.',
          'Đội tuyển bóng đá quốc gia vừa hoàn tất buổi tập chiến thuật quan trọng trước trận đấu quyết định.',
          'Huấn luyện viên trưởng bày tỏ sự tự tin vào phong độ thăng hoa của dàn cầu thủ trẻ nhiệt huyết.',
          'Khán đài sân vận động dự kiến sẽ đón hơn bốn mươi nghìn cổ động viên cuồng nhiệt đến tiếp lửa.',
          'Tại các giải đấu thể thao điện tử quốc tế, đại diện Việt Nam đã xuất sắc lọt vào vòng chung kết tranh cúp vô địch.',
          'Bộ môn điền kinh và bơi lội cũng vừa ghi nhận những kỷ lục quốc gia mới được thiết lập.',
          'Tinh thần thi đấu quả cảm và fair-play của các vận động viên nhận được cơn mưa lời khen từ người hâm mộ.',
          'Hàng triệu trái tim yêu thể thao trên cả nước đang hướng về các trận cầu đỉnh cao cuối tuần này.',
          'Talk11 Sports sẽ truyền hình trực tiếp phân tích bình luận chuyên sâu sau trận đấu.',
          'Đừng quên bấm theo dõi để không bỏ lỡ những khoảnh khắc thể thao nghẹt thở và thăng hoa nhất.',
          'Bản tin thể thao Talk11 xin tạm dừng tại đây, chúc quý vị một buổi tối ngập tràn niềm vui chiến thắng.'
        ]
      },
      {
        id: 'preset_giaoduc_hocvien',
        title: 'Giáo Dục & Trải Nghiệm Học Viên Talk11',
        category: 'thoisu',
        categoryName: 'Giáo Dục',
        isDefault: true,
        createdAt: 'Hệ Thống',
        sentences: [
          'Xin chào quý phụ huynh và các bạn học sinh sinh viên đến với bản tin Giáo Dục Talk11.',
          'Hôm nay Talk11 hân hoan chúc mừng lứa học viên tài năng vừa hoàn thành xuất sắc khóa huấn luyện kỹ năng số.',
          'Nhiều dự án công nghệ sáng tạo và clip thời sự do chính các bạn học viên tự dựng đã gây ấn tượng mạnh.',
          'Phương pháp học tập thực chiến thông qua trường quay ảo 3D giúp học viên phát triển toàn diện sự tự tin.',
          'Các bạn trẻ không chỉ làm chủ kỹ năng thuyết trình trước ống kính mà còn thành thạo biên tập video chuyên nghiệp.',
          'Cộng đồng học viên Talk11 ngày càng gắn kết với hàng ngàn thành viên tích cực trao đổi kinh nghiệm học tập.',
          'Các giảng viên tâm huyết luôn đồng hành sát cánh để định hướng và khai phá tiềm năng của từng học viên.',
          'Chương trình học bổng tài năng Talk11 tiếp tục mở đơn xét tuyển cho khóa huấn luyện mùa hè sắp tới.',
          'Chúng tôi tự hào là bệ phóng vững chắc đồng hành cùng ước mơ vươn ra thế giới của thế hệ trẻ.',
          'Cảm ơn các bậc phụ huynh đã luôn tin tưởng và trao gửi kỳ vọng nơi Talk11 Community.',
          'Bản tin học đường Talk11 xin khép lại tại đây, chúc các bạn luôn đam mê và vững bước trên con đường học tập.'
        ]
      },
      {
        id: 'preset_quocte_toancau',
        title: 'Thời Sự Quốc Tế & Hội Nghị Toàn Cầu',
        category: 'thoisu',
        categoryName: 'Quốc Tế',
        isDefault: true,
        createdAt: 'Hệ Thống',
        sentences: [
          'Kính chào quý vị khán giả, mời quý vị theo dõi bản tin thời sự quốc tế nóng nhất trên Talk11 World News.',
          'Hội nghị thượng đỉnh toàn cầu về chuyển dịch năng lượng xanh chính thức khai mạc với sự tham dự của hơn một trăm quốc gia.',
          'Các nhà lãnh đạo cam kết cắt giảm mạnh lượng khí thải carbon và tăng cường tài trợ cho công nghệ sạch.',
          'Cùng lúc đó, thị trường thương mại quốc tế chứng kiến nhiều thỏa thuận song phương quan trọng được ký kết thành công.',
          'Căng thẳng chuỗi cung ứng hàng hải toàn cầu đang từng bước được tháo gỡ nhờ các tuyến luồng vận tải tối ưu mới.',
          'Cộng đồng quốc tế tiếp tục chung tay hỗ trợ nhân đạo và khắc phục hậu quả thiên tai tại các khu vực bị ảnh hưởng.',
          'Các tổ chức kinh tế lớn dự báo tăng trưởng toàn cầu sẽ có sự phục hồi tích cực trong nửa cuối năm nay.',
          'Sự hợp tác chặt chẽ giữa các nền kinh tế lớn được kỳ vọng sẽ mang lại sự ổn định và thịnh vượng lâu dài.',
          'Talk11 sẽ liên tục truyền tải những diễn biến mới nhất từ các hãng thông tấn uy tín trên thế giới.',
          'Quý vị có thể theo dõi lại toàn bộ bản tin và tải kịch bản chi tiết trên hệ thống Talk11 Studio.',
          'Cảm ơn quý vị đã chú ý theo dõi, kính chúc quý vị một ngày làm việc hiệu quả và bình an.'
        ]
      }
    ];

    const sampleNewsScript = defaultTranscriptPresets[0].sentences.join('\n');

    let transcriptVaultList = [];
    const VAULT_STORAGE_KEY = 'talk11_transcripts_vault_v2';
    let currentActiveVaultId = 'preset_thoisu_ai';
    let vaultFilterCategory = 'all';
    let vaultSearchQuery = '';

    function loadTranscriptVaultFromStorage() {
      try {
        if (typeof localStorage !== 'undefined') {
          const raw = localStorage.getItem(VAULT_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) {
              transcriptVaultList = parsed;
              return;
            }
          }
        }
      } catch (e) {}
      transcriptVaultList = JSON.parse(JSON.stringify(defaultTranscriptPresets));
    }

    function saveTranscriptVaultToStorage() {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(transcriptVaultList));
        }
      } catch (e) {}
    }

    function formatSrtTime(sec) {
      const s = Math.max(0, sec || 0);
      const hrs = Math.floor(s / 3600);
      const mins = Math.floor((s % 3600) / 60);
      const secs = Math.floor(s % 60);
      const ms = Math.floor((s - Math.floor(s)) * 1000);
      const pad = (n, len = 2) => String(n).padStart(len, '0');
      return pad(hrs) + ':' + pad(mins) + ':' + pad(secs) + ',' + pad(ms, 3);
    }

    function parseSrtText(srtContent) {
      const lines = srtContent.replace(/\r\n/g, '\n').split('\n');
      const sentences = [];
      let buffer = [];
      for (const line of lines) {
        const t = line.trim();
        if (!t) {
          if (buffer.length) {
            sentences.push(buffer.join(' '));
            buffer = [];
          }
          continue;
        }
        if (/^\d+$/.test(t)) continue;
        if (t.includes('-->')) continue;
        buffer.push(t);
      }
      if (buffer.length) sentences.push(buffer.join(' '));
      return sentences;
    }

    function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
      try {
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }, 300);
      } catch (err) {
        showToast('⚠️ Không thể tải file: ' + err.message);
      }
    }

    function generateSrtFromSubtitles(subs) {
      let srt = '';
      let idx = 1;
      subs.filter(s => !s.hidden && s.text && s.text.trim()).forEach(s => {
        srt += idx + '\n';
        srt += formatSrtTime(s.startSec) + ' --> ' + formatSrtTime(s.endSec) + '\n';
        srt += s.text.trim() + '\n\n';
        idx++;
      });
      return srt;
    }

    function generateSrtFromItem(item) {
      const totalSec = (typeof totalDurationSec !== 'undefined') ? totalDurationSec : 60;
      const count = Math.max(1, item.sentences.length);
      const step = totalSec / count;
      let srt = '';
      item.sentences.forEach((s, idx) => {
        const st = Math.round(idx * step * 10) / 10;
        const et = (idx === count - 1) ? totalSec : Math.round((idx + 1) * step * 10) / 10;
        srt += (idx + 1) + '\n';
        srt += formatSrtTime(st) + ' --> ' + formatSrtTime(et) + '\n';
        srt += s.trim() + '\n\n';
      });
      return srt;
    }

    // DOM ELEMENTS IN SUBTITLE SECTION
    const btnSubTabScrollText = document.getElementById('btnSubTabScrollText');
    const btnSubTabCards = document.getElementById('btnSubTabCards');
    const btnSubTabVault = document.getElementById('btnSubTabVault');
    const badgeVaultCount = document.getElementById('badgeVaultCount');
    const subScrollTextView = document.getElementById('subScrollTextView');
    const subCardsView = document.getElementById('subCardsView');
    const subTranscriptVaultView = document.getElementById('subTranscriptVaultView');
    const subtitlesScrollTextarea = document.getElementById('subtitlesScrollTextarea');
    const scrollScriptWords = document.getElementById('scrollScriptWords');
    const scrollScriptSentences = document.getElementById('scrollScriptSentences');
    const selectQuickTranscriptPreset = document.getElementById('selectQuickTranscriptPreset');
    const btnQuickLoadPresetFromSelect = document.getElementById('btnQuickLoadPresetFromSelect');
    const btnApplyScrollScript = document.getElementById('btnApplyScrollScript');
    const btnCopyScrollScript = document.getElementById('btnCopyScrollScript');
    const btnQuickCopyAllSubs = document.getElementById('btnQuickCopyAllSubs');
    const btnResetSampleScript = document.getElementById('btnResetSampleScript');
    const inputUploadSubTextFile = document.getElementById('inputUploadSubTextFile');
    const inputUploadSubTextFile2 = document.getElementById('inputUploadSubTextFile2');
    const btnExportSrtCurrent = document.getElementById('btnExportSrtCurrent');
    const btnExportTxtCurrent = document.getElementById('btnExportTxtCurrent');
    const btnSaveToVaultFromText = document.getElementById('btnSaveToVaultFromText');
    const inputBatchTranscriptFiles = document.getElementById('inputBatchTranscriptFiles');
    const btnSaveCurrentScriptToVault = document.getElementById('btnSaveCurrentScriptToVault');
    const btnResetTranscriptVault = document.getElementById('btnResetTranscriptVault');
    const inputSearchVault = document.getElementById('inputSearchVault');
    const vaultCategoryFilterPills = document.getElementById('vaultCategoryFilterPills');
    const vaultDragDropZone = document.getElementById('vaultDragDropZone');
    const transcriptVaultGrid = document.getElementById('transcriptVaultGrid');

    function switchSubtitleTab(tabKey) {
      const tabs = [
        { key: 'scroll', btn: btnSubTabScrollText, view: subScrollTextView },
        { key: 'cards', btn: btnSubTabCards, view: subCardsView },
        { key: 'vault', btn: btnSubTabVault, view: subTranscriptVaultView }
      ];
      tabs.forEach(t => {
        if (!t.btn || !t.view) return;
        if (t.key === tabKey) {
          t.btn.classList.add('active');
          t.btn.style.background = 'linear-gradient(135deg, #0284C7, #0369A1)';
          t.btn.style.color = '#FFFFFF';
          t.view.style.display = 'flex';
        } else {
          t.btn.classList.remove('active');
          t.btn.style.background = 'transparent';
          t.btn.style.color = '#94A3B8';
          t.view.style.display = 'none';
        }
      });
      if (tabKey === 'scroll') {
        syncScrollTextFromSubs(true);
      } else if (tabKey === 'vault') {
        renderTranscriptVaultUI();
      }
    }

    function updateScrollScriptStats() {
      if (!subtitlesScrollTextarea) return;
      const text = subtitlesScrollTextarea.value.trim();
      const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
      const sentences = text ? text.split(new RegExp('(?<=[.!?;\\n])\\s+')).filter(s => s.trim().length > 1).length : 0;
      if (scrollScriptWords) scrollScriptWords.textContent = words + ' từ';
      if (scrollScriptSentences) scrollScriptSentences.textContent = sentences + ' câu';
    }

    function syncScrollTextFromSubs(force = false) {
      if (!subtitlesScrollTextarea) return;
      if (force || document.activeElement !== subtitlesScrollTextarea) {
        const text = subtitlesList.filter(s => !s.hidden && s.text.trim()).map(s => s.text).join('\n') || subtitlesList.map(s => s.text).join('\n');
        subtitlesScrollTextarea.value = text;
        updateScrollScriptStats();
      }
    }

    function copyFullSubtitlesToClipboard() {
      const text = (subtitlesScrollTextarea && subtitlesScrollTextarea.value.trim()) 
        ? subtitlesScrollTextarea.value.trim() 
        : subtitlesList.filter(s => !s.hidden).map(s => s.text).join('\n');
      if (!text) {
        showToast('⚠️ Không có nội dung phụ đề để sao chép!');
        return;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
          showToast('📋 Đã sao chép toàn bộ văn bản phụ đề vào bộ nhớ tạm!');
        }).catch(() => {
          if (subtitlesScrollTextarea) {
            subtitlesScrollTextarea.select();
            document.execCommand('copy');
          }
          showToast('📋 Đã sao chép toàn bộ văn bản phụ đề!');
        });
      } else {
        if (subtitlesScrollTextarea) {
          subtitlesScrollTextarea.select();
          document.execCommand('copy');
        }
        showToast('📋 Đã sao chép toàn bộ văn bản phụ đề!');
      }
    }

    function renderTranscriptVaultUI() {
      if (badgeVaultCount) {
        badgeVaultCount.textContent = transcriptVaultList.length;
      }

      // Populate quick select dropdown in Tab 1
      if (selectQuickTranscriptPreset) {
        const curVal = selectQuickTranscriptPreset.value || currentActiveVaultId;
        selectQuickTranscriptPreset.innerHTML = '';
        transcriptVaultList.forEach(item => {
          const opt = document.createElement('option');
          opt.value = item.id;
          opt.textContent = '[' + (item.categoryName || 'Mẫu') + '] ' + item.title;
          if (item.id === curVal) opt.selected = true;
          selectQuickTranscriptPreset.appendChild(opt);
        });
      }

      if (!transcriptVaultGrid) return;
      transcriptVaultGrid.innerHTML = '';

      const query = (vaultSearchQuery || '').toLowerCase().trim();
      const filtered = transcriptVaultList.filter(item => {
        const matchCat = (vaultFilterCategory === 'all') || (item.category === vaultFilterCategory);
        if (!matchCat) return false;
        if (!query) return true;
        const matchTitle = item.title && item.title.toLowerCase().includes(query);
        const matchBody = item.sentences && item.sentences.some(s => s.toLowerCase().includes(query));
        return matchTitle || matchBody;
      });

      if (filtered.length === 0) {
        const emptyDiv = document.createElement('div');
        emptyDiv.style.padding = '16px';
        emptyDiv.style.textAlign = 'center';
        emptyDiv.style.fontSize = '10.5px';
        emptyDiv.style.color = '#64748B';
        emptyDiv.innerHTML = '🔍 Không tìm thấy kịch bản phù hợp. Hãy thử đổi từ khóa hoặc tải thêm file!';
        transcriptVaultGrid.appendChild(emptyDiv);
        return;
      }

      filtered.forEach(item => {
        const card = document.createElement('div');
        const isActive = item.id === currentActiveVaultId;
        card.className = 'transcript-item-card ' + (isActive ? 'is-active-transcript' : '');
        card.id = 'vault_card_' + item.id;

        const sentenceCount = item.sentences ? item.sentences.length : 0;
        const totalWords = item.sentences ? item.sentences.join(' ').split(/\s+/).filter(Boolean).length : 0;
        const snippet = (item.sentences && item.sentences.length > 0) 
          ? (item.sentences.slice(0, 2).join(' ') + '...') 
          : 'Không có nội dung';

        let badgeBg = 'rgba(56, 189, 248, 0.15)';
        let badgeColor = '#38BDF8';
        if (item.category === 'kinhte') { badgeBg = 'rgba(16, 185, 129, 0.15)'; badgeColor = '#34D399'; }
        else if (item.category === 'thethao_thoitiet') { badgeBg = 'rgba(245, 158, 11, 0.15)'; badgeColor = '#FBBF24'; }
        else if (item.category === 'custom') { badgeBg = 'rgba(168, 85, 247, 0.15)'; badgeColor = '#C084FC'; }

        card.innerHTML = `
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 4px;">
            <div style="display: flex; align-items: center; gap: 5px; flex: 1; min-width: 0;">
              <span style="font-size: 9px; font-weight: 800; padding: 1px 5px; border-radius: 4px; background: ${badgeBg}; color: ${badgeColor}; white-space: nowrap;">
                ${item.categoryName || 'Tin tức'}
              </span>
              <span style="font-size: 11px; font-weight: 700; color: #F8FAFC; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${item.title}">
                ${item.title}
              </span>
            </div>
            <span style="font-size: 9px; color: #64748B; white-space: nowrap;">${sentenceCount} câu • ${totalWords} từ</span>
          </div>

          <div style="font-size: 9.5px; color: #94A3B8; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">
            ${snippet}
          </div>

          <div style="display: flex; align-items: center; justify-content: space-between; gap: 4px; margin-top: 2px;">
            <div style="display: flex; gap: 3px;">
              <button type="button" class="btn btn-video btn-load-vault-item" data-id="${item.id}" style="padding: 2px 8px; font-size: 9.5px; font-weight: 800; border-radius: 4px;" title="Nạp kịch bản này vào 11 câu phụ đề trường quay">
                ⚡ Nạp Vào Studio
              </button>
              <button type="button" class="btn btn-secondary btn-export-vault-txt" data-id="${item.id}" style="padding: 2px 5px; font-size: 9px;" title="Tải file văn bản thuần .TXT">
                📄 TXT
              </button>
              <button type="button" class="btn btn-secondary btn-export-vault-srt" data-id="${item.id}" style="padding: 2px 5px; font-size: 9px; color: #C084FC;" title="Tải file phụ đề .SRT chuẩn CapCut PC">
                🎬 SRT
              </button>
            </div>
            ${!item.isDefault ? `
              <button type="button" class="btn btn-secondary btn-del-vault-item" data-id="${item.id}" style="padding: 2px 5px; font-size: 9px; color: #FCA5A5; border-color: rgba(239, 68, 68, 0.3);" title="Xóa bản transcript này khỏi kho">
                🗑️ Xóa
              </button>
            ` : `<span style="font-size: 8.5px; color: #475569;">Bản tin mẫu</span>`}
          </div>
        `;

        transcriptVaultGrid.appendChild(card);
      });

      // Bind events for cards
      transcriptVaultGrid.querySelectorAll('.btn-load-vault-item').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const id = btn.getAttribute('data-id');
          applyTranscriptFromVault(id, true);
        });
      });

      transcriptVaultGrid.querySelectorAll('.btn-export-vault-txt').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const id = btn.getAttribute('data-id');
          const it = transcriptVaultList.find(x => x.id === id);
          if (it) {
            const txt = (it.sentences || []).join('\n');
            const safeName = (it.title || 'transcript').replace(/[^\w\d\-_]+/g, '_');
            downloadTextFile(safeName + '.txt', txt);
            showToast('✓ Đã xuất file ' + safeName + '.txt!');
          }
        });
      });

      transcriptVaultGrid.querySelectorAll('.btn-export-vault-srt').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const id = btn.getAttribute('data-id');
          const it = transcriptVaultList.find(x => x.id === id);
          if (it) {
            const srt = generateSrtFromItem(it);
            const safeName = (it.title || 'transcript').replace(/[^\w\d\-_]+/g, '_');
            downloadTextFile(safeName + '.srt', srt);
            showToast('✓ Đã xuất file phụ đề ' + safeName + '.srt!');
          }
        });
      });

      transcriptVaultGrid.querySelectorAll('.btn-del-vault-item').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const id = btn.getAttribute('data-id');
          const it = transcriptVaultList.find(x => x.id === id);
          if (!it) return;
          if (confirm('Bạn có chắc chắn muốn xóa bản transcript "' + it.title + '" khỏi kho?')) {
            transcriptVaultList = transcriptVaultList.filter(x => x.id !== id);
            saveTranscriptVaultToStorage();
            renderTranscriptVaultUI();
            showToast('✓ Đã xóa bản transcript "' + it.title + '" khỏi kho!');
          }
        });
      });
    }

    function applyTranscriptFromVault(id, switchTab = false) {
      const item = transcriptVaultList.find(x => x.id === id);
      if (!item) return;
      currentActiveVaultId = item.id;
      const fullText = (item.sentences || []).join('\n');
      if (subtitlesScrollTextarea) {
        subtitlesScrollTextarea.value = fullText;
      }
      autoDistributeScriptToSubs(fullText);
      syncScrollTextFromSubs(true);
      if (selectQuickTranscriptPreset) {
        selectQuickTranscriptPreset.value = item.id;
      }
      renderTranscriptVaultUI();
      if (switchTab) {
        switchSubtitleTab('scroll');
      }
      showToast('✓ Đã nạp kịch bản: "' + item.title + '" vào trường quay!');
    }

    function saveCurrentScriptToVault() {
      const text = (subtitlesScrollTextarea && subtitlesScrollTextarea.value.trim()) 
        ? subtitlesScrollTextarea.value.trim() 
        : subtitlesList.filter(s => !s.hidden && s.text.trim()).map(s => s.text).join('\n');

      if (!text) {
        showToast('⚠️ Không có nội dung kịch bản để lưu vào kho!');
        return;
      }

      let defaultName = 'Bản tin tự lưu ' + new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
      const firstLine = text.split('\n')[0].trim().replace(/^[-•*#\d.]+\s*/, '');
      if (firstLine && firstLine.length > 5) {
        defaultName = firstLine.substring(0, 32);
      }

      const title = prompt('Nhập tên cho bản transcript mới để lưu vào kho:', defaultName);
      if (!title || !title.trim()) return;

      const rawSentences = text
        .split(new RegExp('(?<=[.!?;\\n])\\s+'))
        .map(s => s.trim().replace(/^[-•*]\s*/, ''))
        .filter(s => s.length > 2);

      const newItem = {
        id: 'custom_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
        title: title.trim(),
        category: 'custom',
        categoryName: 'Tự Lưu',
        isDefault: false,
        createdAt: new Date().toLocaleDateString('vi-VN'),
        sentences: rawSentences.length > 0 ? rawSentences : [text]
      };

      transcriptVaultList.unshift(newItem);
      currentActiveVaultId = newItem.id;
      saveTranscriptVaultToStorage();
      renderTranscriptVaultUI();
      showToast('✓ Đã lưu kịch bản "' + newItem.title + '" vào Kho Transcript!');
    }

    function handleBatchTranscriptUpload(files) {
      if (!files || files.length === 0) return;
      let loadedCount = 0;
      const totalFiles = files.length;

      Array.from(files).forEach(file => {
        const reader = new FileReader();
        reader.onload = (e) => {
          const content = e.target.result;
          if (!content || !content.trim()) return;

          let sentences = [];
          const lowerName = file.name.toLowerCase();

          if (lowerName.endsWith('.srt')) {
            sentences = parseSrtText(content);
          } else if (lowerName.endsWith('.json')) {
            try {
              const data = JSON.parse(content);
              if (Array.isArray(data)) {
                sentences = data.map(x => (typeof x === 'string' ? x : x.text || '')).filter(Boolean);
              } else if (data.sentences && Array.isArray(data.sentences)) {
                sentences = data.sentences;
              }
            } catch (err) {
              sentences = [];
            }
          }

          if (!sentences || sentences.length === 0) {
            sentences = content
              .replace(/\r\n/g, '\n')
              .split(new RegExp('(?<=[.!?;\\n])\\s+'))
              .map(s => s.trim().replace(/^[-•*]\s*/, ''))
              .filter(s => s.length > 2);
          }

          if (sentences.length === 0) {
            sentences = [content.trim()];
          }

          const cleanTitle = file.name.replace(/\.[^/.]+$/, '').replace(/[_]+/g, ' ');
          const newItem = {
            id: 'custom_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
            title: cleanTitle,
            category: 'custom',
            categoryName: 'Tải Lên',
            isDefault: false,
            createdAt: new Date().toLocaleDateString('vi-VN'),
            sentences: sentences
          };

          transcriptVaultList.unshift(newItem);
          loadedCount++;

          if (loadedCount === totalFiles) {
            saveTranscriptVaultToStorage();
            currentActiveVaultId = newItem.id;
            renderTranscriptVaultUI();
            if (totalFiles === 1) {
              applyTranscriptFromVault(newItem.id, false);
            }
            showToast('✓ Đã nạp thành công ' + totalFiles + ' bản transcript vào Kho!');
          }
        };
        reader.readAsText(file, 'UTF-8');
      });
    }

    function handleSingleTextFileUpload(file) {
      if (!file) return;
      handleBatchTranscriptUpload([file]);
    }

    // EVENT LISTENERS SETUP
    if (btnSubTabScrollText) {
      btnSubTabScrollText.addEventListener('click', () => switchSubtitleTab('scroll'));
    }
    if (btnSubTabCards) {
      btnSubTabCards.addEventListener('click', () => switchSubtitleTab('cards'));
    }
    if (btnSubTabVault) {
      btnSubTabVault.addEventListener('click', () => switchSubtitleTab('vault'));
    }

    if (btnQuickLoadPresetFromSelect && selectQuickTranscriptPreset) {
      btnQuickLoadPresetFromSelect.addEventListener('click', () => {
        applyTranscriptFromVault(selectQuickTranscriptPreset.value, false);
      });
      selectQuickTranscriptPreset.addEventListener('change', () => {
        applyTranscriptFromVault(selectQuickTranscriptPreset.value, false);
      });
    }

    if (btnCopyScrollScript) {
      btnCopyScrollScript.addEventListener('click', () => copyFullSubtitlesToClipboard());
    }
    if (btnQuickCopyAllSubs) {
      btnQuickCopyAllSubs.addEventListener('click', (e) => {
        e.stopPropagation();
        copyFullSubtitlesToClipboard();
      });
    }

    if (inputUploadSubTextFile) {
      inputUploadSubTextFile.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) {
          handleSingleTextFileUpload(e.target.files[0]);
          e.target.value = '';
        }
      });
    }
    if (inputUploadSubTextFile2) {
      inputUploadSubTextFile2.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) {
          handleSingleTextFileUpload(e.target.files[0]);
          e.target.value = '';
        }
      });
    }

    if (btnExportSrtCurrent) {
      btnExportSrtCurrent.addEventListener('click', () => {
        const srt = generateSrtFromSubtitles(subtitlesList);
        downloadTextFile('talk11_subtitles.srt', srt);
        showToast('✓ Đã xuất file phụ đề talk11_subtitles.srt!');
      });
    }

    if (btnExportTxtCurrent) {
      btnExportTxtCurrent.addEventListener('click', () => {
        const txt = (subtitlesScrollTextarea && subtitlesScrollTextarea.value.trim()) 
          ? subtitlesScrollTextarea.value.trim() 
          : subtitlesList.filter(s => !s.hidden).map(s => s.text).join('\n');
        downloadTextFile('talk11_transcript.txt', txt);
        showToast('✓ Đã xuất file văn bản talk11_transcript.txt!');
      });
    }

    if (btnSaveToVaultFromText) {
      btnSaveToVaultFromText.addEventListener('click', () => saveCurrentScriptToVault());
    }

    if (btnSaveCurrentScriptToVault) {
      btnSaveCurrentScriptToVault.addEventListener('click', () => saveCurrentScriptToVault());
    }

    if (inputBatchTranscriptFiles) {
      inputBatchTranscriptFiles.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length > 0) {
          handleBatchTranscriptUpload(e.target.files);
          e.target.value = '';
        }
      });
    }

    if (btnResetTranscriptVault) {
      btnResetTranscriptVault.addEventListener('click', () => {
        if (confirm('Khôi phục lại kho về 6 kịch bản thời sự mặc định? (Các kịch bản tự tải lên sẽ được xóa)')) {
          transcriptVaultList = JSON.parse(JSON.stringify(defaultTranscriptPresets));
          currentActiveVaultId = 'preset_thoisu_ai';
          saveTranscriptVaultToStorage();
          renderTranscriptVaultUI();
          applyTranscriptFromVault('preset_thoisu_ai', false);
          showToast('✓ Đã khôi phục kho về 6 kịch bản thời sự chuẩn!');
        }
      });
    }

    if (btnResetSampleScript) {
      btnResetSampleScript.addEventListener('click', () => {
        applyTranscriptFromVault('preset_thoisu_ai', false);
      });
    }

    if (inputSearchVault) {
      inputSearchVault.addEventListener('input', (e) => {
        vaultSearchQuery = e.target.value;
        renderTranscriptVaultUI();
      });
    }

    if (vaultCategoryFilterPills) {
      vaultCategoryFilterPills.querySelectorAll('.vault-filter-pill').forEach(pill => {
        pill.addEventListener('click', () => {
          vaultCategoryFilterPills.querySelectorAll('.vault-filter-pill').forEach(p => p.classList.remove('active'));
          pill.classList.add('active');
          vaultFilterCategory = pill.getAttribute('data-cat') || 'all';
          renderTranscriptVaultUI();
        });
      });
    }

    if (vaultDragDropZone) {
      vaultDragDropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        vaultDragDropZone.classList.add('drag-over');
      });
      vaultDragDropZone.addEventListener('dragleave', () => {
        vaultDragDropZone.classList.remove('drag-over');
      });
      vaultDragDropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        vaultDragDropZone.classList.remove('drag-over');
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          handleBatchTranscriptUpload(e.dataTransfer.files);
        }
      });
    }

    if (btnApplyScrollScript) {
      btnApplyScrollScript.addEventListener('click', () => {
        if (subtitlesScrollTextarea && subtitlesScrollTextarea.value.trim()) {
          autoDistributeScriptToSubs(subtitlesScrollTextarea.value.trim());
          syncScrollTextFromSubs(true);
          showToast('✓ Đã áp dụng kịch bản và phân bổ 11 câu phụ đề chuẩn xác!');
        } else {
          showToast('⚠️ Vui lòng nhập nội dung văn bản kịch bản!');
        }
      });
    }

    if (subtitlesScrollTextarea) {
      subtitlesScrollTextarea.addEventListener('input', () => {
        updateScrollScriptStats();
      });

      // Drag and Drop support for text files
      subtitlesScrollTextarea.addEventListener('dragover', (e) => {
        e.preventDefault();
        subtitlesScrollTextarea.classList.add('drag-over');
      });
      subtitlesScrollTextarea.addEventListener('dragleave', () => {
        subtitlesScrollTextarea.classList.remove('drag-over');
      });
      subtitlesScrollTextarea.addEventListener('drop', (e) => {
        e.preventDefault();
        subtitlesScrollTextarea.classList.remove('drag-over');
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          handleBatchTranscriptUpload(e.dataTransfer.files);
        }
      });
    }

    // Initialize transcript vault and subtitle text
    loadTranscriptVaultFromStorage();
    renderTranscriptVaultUI();
    syncScrollTextFromSubs(true);

    // ----------------------------------------------------

    // ----------------------------------------------------
    // INTERACTIVE DIRECT DRAGGING FOR SUBTITLE ON CANVAS
    // ----------------------------------------------------
    // Helper to calculate student character bounds on canvas
    function getStudentCharacterScreenBounds() {
      if (!enableStudentVideo) return null;
      if (selectedAspectRatio === '9:16') {
        return {
          x: 50,
          y: 1025,
          w: 981,
          h: 561,
          centerX: 540,
          centerY: 1305
        };
      }
      const origW = (studentVideoElem && studentVideoElem.videoWidth) ? studentVideoElem.videoWidth : 640;
      const origH = (studentVideoElem && studentVideoElem.videoHeight) ? studentVideoElem.videoHeight : 360;
      const aspect = origW / Math.max(1, origH);
      const baseH = 640;
      const charH = Math.round(baseH * studentScale);
      const charW = Math.round(charH * aspect);
      let targetX = studentPosX;
      let targetY = studentPosY;
      return {
        x: targetX - charW / 2,
        y: targetY - charH / 2,
        w: charW,
        h: charH,
        centerX: targetX,
        centerY: targetY
      };
    }
    window.getStudentCharacterScreenBounds = getStudentCharacterScreenBounds;


