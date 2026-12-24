/**
 * TALK11 BROADCAST STUDIO - 2D/3D CANVAS RENDERER & EXPORT ENGINE
 * Affine texture projection, 3D TV & wall screens, particles, ticker, lower-third anchor card, and video export recorder.
 */

    // ----------------------------------------------------
    // AFFINE TEXTURE PROJECTION FOR 3D SCREENS
    // ----------------------------------------------------
    function drawTextureQuad(ctx, imgOrCanvas, p0, p1, p2, p3, opacity = 1.0) {
      if (!imgOrCanvas) return;
      const w = imgOrCanvas.videoWidth || imgOrCanvas.naturalWidth || imgOrCanvas.width || 400;
      const h = imgOrCanvas.videoHeight || imgOrCanvas.naturalHeight || imgOrCanvas.height || 300;
      if (!w || !h) return;

      // Auto 16:9 horizontal cover crop for uniform widescreen display
      const targetRatio = 16 / 9;
      const mediaRatio = w / h;
      let srcX = 0, srcY = 0, srcW = w, srcH = h;
      if (mediaRatio > targetRatio) {
        srcH = h;
        srcW = h * targetRatio;
        srcX = (w - srcW) / 2;
        srcY = 0;
      } else {
        srcW = w;
        srcH = w / targetRatio;
        srcX = 0;
        srcY = (h - srcH) / 2;
      }

      function renderTri(x0, y0, x1, y1, x2, y2, u0, v0, u1, v1, u2, v2) {
        const delta = u0*(v1 - v2) - v0*(u1 - u2) + (u1*v2 - u2*v1);
        if (Math.abs(delta) < 0.00001) return;
        const a = (x0*(v1 - v2) - v0*(x1 - x2) + (x1*v2 - x2*v1)) / delta;
        const b = (y0*(v1 - v2) - v0*(y1 - y2) + (y1*v2 - y2*v1)) / delta;
        const c = (u0*(x1 - x2) - x0*(u1 - u2) + (u1*x2 - u2*x1)) / delta;
        const d = (u0*(y1 - y2) - y0*(u1 - u2) + (u1*y2 - u2*y1)) / delta;
        const e = (u0*(v1*x2 - v2*x1) - v0*(u1*x2 - u2*x1) + x0*(u1*v2 - u2*v1)) / delta;
        const f = (u0*(v1*y2 - v2*y1) - v0*(u1*y2 - u2*y1) + y0*(u1*v2 - u2*v1)) / delta;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.closePath();
        ctx.clip();
        ctx.transform(a, b, c, d, e, f);
        ctx.globalAlpha = opacity;
        ctx.drawImage(imgOrCanvas, srcX, srcY, srcW, srcH, 0, 0, srcW, srcH);
        ctx.restore();
      }

      // Triangle 1: p0, p1, p2
      renderTri(p0.x, p0.y, p1.x, p1.y, p2.x, p2.y, 0, 0, srcW, 0, srcW, srcH);
      // Triangle 2: p0, p2, p3
      renderTri(p0.x, p0.y, p2.x, p2.y, p3.x, p3.y, 0, 0, srcW, srcH, 0, srcH);
    }

    function drawQuadFrame(ctx, p0, p1, p2, p3, labelText = '') {
      ctx.save();
      // Quad rim border
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.closePath();
      ctx.strokeStyle = 'rgba(255, 125, 20, 0.8)';
      ctx.lineWidth = 1.5;
      ctx.shadowColor = '#FF6B00';
      ctx.shadowBlur = 6;
      ctx.stroke();

      // Subtle glass sheen reflection
      const sheenGrad = ctx.createLinearGradient(p0.x, p0.y, p2.x, p2.y);
      sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0.15)');
      sheenGrad.addColorStop(0.35, 'rgba(255, 255, 255, 0.02)');
      sheenGrad.addColorStop(1, 'rgba(0, 0, 0, 0.2)');
      ctx.fillStyle = sheenGrad;
      ctx.fill();

      // Bottom badge banner
      if (labelText && labelText.trim()) {
        const hRatio = 0.165;
        const bTopL = { x: p3.x + (p0.x - p3.x) * hRatio, y: p3.y + (p0.y - p3.y) * hRatio };
        const bTopR = { x: p2.x + (p1.x - p2.x) * hRatio, y: p2.y + (p1.y - p2.y) * hRatio };
        
        ctx.beginPath();
        ctx.moveTo(bTopL.x, bTopL.y);
        ctx.lineTo(bTopR.x, bTopR.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.closePath();
        ctx.fillStyle = 'rgba(10, 16, 32, 0.88)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 107, 0, 0.6)';
        ctx.lineWidth = 1;
        ctx.stroke();

        const midX = (p3.x + p2.x + bTopL.x + bTopR.x) / 4;
        const midY = (p3.y + p2.y + bTopL.y + bTopR.y) / 4;
        
        // Calculate angle of base
        const angle = Math.atan2(p2.y - p3.y, p2.x - p3.x);
        ctx.save();
        ctx.translate(midX, midY);
        ctx.rotate(angle);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `800 10.5px "${currentSelectedFont}", "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labelText.trim(), 0, 0);
        ctx.restore();
      }

      ctx.restore();
    }

    // ----------------------------------------------------
    // RENDER WALL SCREENS UI
    // ----------------------------------------------------
    function renderWallScreensUI() {
      if (!wallScreensGrid) return;
      wallScreensGrid.innerHTML = '';

      wallScreens.forEach((sc, idx) => {
        const card = document.createElement('div');
        card.className = 'wall-screen-card';
        card.id = `wall_card_${sc.id}`;

        const isVid = (sc.mediaType === 'video');
        const thumbSrc = sc.thumbUrl || (sc.mediaElement && sc.mediaElement.src ? sc.mediaElement.src : '03_ASSETS/Studio_Backgrounds/topic_vietnam_history.jpg');

        card.innerHTML = `
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 4px;">
            <span style="font-size: 10px; font-weight: 800; color: #FFB703; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
              ${sc.name}
            </span>
            <button type="button" class="btn btn-secondary btn-reset-wall-sc" data-id="${sc.id}" style="padding: 1px 4px; font-size: 9px; color: #F87171;" title="Đặt lại ảnh/video này">✕</button>
          </div>

          <div class="wall-thumb-box">
            ${isVid ? `<span style="position: absolute; top: 2px; right: 2px; font-size: 8px; background: rgba(255,107,0,0.85); color: #fff; padding: 1px 3px; border-radius: 3px; z-index: 2;">🎬 Video</span>` : ''}
            <img src="${thumbSrc}" class="wall-thumb-img" id="wall_thumb_img_${sc.id}" alt="${sc.name}">
          </div>

          <div style="display: flex; gap: 3px; margin-top: 1px;">
            <label class="btn btn-primary" style="flex: 1; justify-content: center; padding: 2px 4px; font-size: 9.5px; cursor: pointer;">
              📁 Đổi Ảnh / Video
              <input type="file" class="input-wall-file" data-id="${sc.id}" accept="image/*,video/*" style="display: none;">
            </label>
          </div>

          <input type="text" class="form-control input-wall-label" data-id="${sc.id}" value="${sc.label || ''}" placeholder="Chữ gắn dưới ô..." style="font-size: 9.5px; padding: 2px 5px; margin-top: 2px;">
        `;

        wallScreensGrid.appendChild(card);
      });

      // Events for single wall screen uploads
      wallScreensGrid.querySelectorAll('.input-wall-file').forEach(inp => {
        inp.addEventListener('change', (e) => {
          const sc = wallScreens.find(x => x.id === inp.getAttribute('data-id'));
          if (sc && e.target.files[0]) {
            const f = e.target.files[0];
            const isVid = f.type.startsWith('video/');
            if (isVid) {
              const vid = document.createElement('video');
              vid.src = URL.createObjectURL(f);
              vid.muted = true;
              vid.loop = true;
              vid.playsInline = true;
              vid.onloadeddata = () => {
                sc.mediaType = 'video';
                sc.mediaElement = vid;
                sc.thumbUrl = '03_ASSETS/Studio_Backgrounds/intro_breaking_news.jpg';
                renderWallScreensUI();
                showToast(`✓ Đã nạp Video cho ${sc.name}`);
              };
            } else {
              const reader = new FileReader();
              reader.onload = (ev) => {
                const img = new Image();
                img.onload = () => {
                  sc.mediaType = 'image';
                  sc.mediaElement = img;
                  sc.thumbUrl = ev.target.result;
                  renderWallScreensUI();
                  showToast(`✓ Đã đổi ảnh cho ${sc.name}`);
                };
                img.src = ev.target.result;
              };
              reader.readAsDataURL(f);
            }
          }
        });
      });

      // Events for label inputs
      wallScreensGrid.querySelectorAll('.input-wall-label').forEach(inp => {
        inp.addEventListener('input', (e) => {
          const sc = wallScreens.find(x => x.id === inp.getAttribute('data-id'));
          if (sc) {
            sc.label = e.target.value.trim();
          }
        });
      });

      // Events for reset buttons
      wallScreensGrid.querySelectorAll('.btn-reset-wall-sc').forEach(btn => {
        btn.addEventListener('click', () => {
          const sc = wallScreens.find(x => x.id === btn.getAttribute('data-id'));
          if (sc) {
            sc.mediaElement = null;
            sc.thumbUrl = '';
            renderWallScreensUI();
            showToast(`✓ Đã đặt lại ${sc.name}`);
          }
        });
      });
    }

    // Batch upload for all 9 wall screens at once
    if (inputBatchWallFiles) {
      inputBatchWallFiles.addEventListener('change', (e) => {
        if (!e.target.files || e.target.files.length === 0) return;
        const files = Array.from(e.target.files).slice(0, 12);
        files.forEach((f, idx) => {
          if (wallScreens[idx]) {
            const sc = wallScreens[idx];
            const isVid = f.type.startsWith('video/');
            if (isVid) {
              const vid = document.createElement('video');
              vid.src = URL.createObjectURL(f);
              vid.muted = true;
              vid.loop = true;
              vid.playsInline = true;
              vid.onloadeddata = () => {
                sc.mediaType = 'video';
                sc.mediaElement = vid;
                sc.thumbUrl = '03_ASSETS/Studio_Backgrounds/intro_breaking_news.jpg';
                renderWallScreensUI();
              };
            } else {
              const reader = new FileReader();
              reader.onload = (ev) => {
                const img = new Image();
                img.onload = () => {
                  sc.mediaType = 'image';
                  sc.mediaElement = img;
                  sc.thumbUrl = ev.target.result;
                  renderWallScreensUI();
                };
                img.src = ev.target.result;
              };
              reader.readAsDataURL(f);
            }
          }
        });
        showToast(`✓ Đã nạp ${files.length} file vào 12 khung tranh 2 bên tường!`);
      });
    }

    // Wall Screen Presets
    document.querySelectorAll('.btn-wall-preset').forEach(btn => {
      btn.addEventListener('click', () => {
        const preset = btn.getAttribute('data-preset');
                if (preset === 'reset') {
          wallScreens.forEach(sc => { sc.mediaElement = null; sc.thumbUrl = ''; });
          showToast('✓ Đã đặt lại toàn bộ 12 khung tranh trên tường!');
        } else if (preset === 'history') {
          // Tường Trái (6 khung)
          wallScreens[0].mediaElement = imgHistoryGold; wallScreens[0].thumbUrl = imgHistoryGold.src; wallScreens[0].label = 'VIỆT NAM';
          wallScreens[1].mediaElement = imgTopicHistory; wallScreens[1].thumbUrl = imgTopicHistory.src; wallScreens[1].label = 'HISTORIC PARADES';
          wallScreens[2].mediaElement = imgHistoryBlue; wallScreens[2].thumbUrl = imgHistoryBlue.src; wallScreens[2].label = 'QUÂN ĐỘI';
          wallScreens[3].mediaElement = imgTopicBreaking; wallScreens[3].thumbUrl = imgTopicBreaking.src; wallScreens[3].label = 'VIETNAM NEWS';
          wallScreens[4].mediaElement = imgDocReport; wallScreens[4].thumbUrl = imgDocReport.src; wallScreens[4].label = "NATION'S JOURNEY";
          wallScreens[5].mediaElement = imgHistoryGold; wallScreens[5].thumbUrl = imgHistoryGold.src; wallScreens[5].label = '3RD REGIMENT';
          // Tường Phải (6 khung)
          wallScreens[6].mediaElement = imgTopicHistory; wallScreens[6].thumbUrl = imgTopicHistory.src; wallScreens[6].label = 'DOCUMENTARY';
          wallScreens[7].mediaElement = imgDocReport; wallScreens[7].thumbUrl = imgDocReport.src; wallScreens[7].label = 'LIVE BROADCAST';
          wallScreens[8].mediaElement = imgHistoryBlue; wallScreens[8].thumbUrl = imgHistoryBlue.src; wallScreens[8].label = 'TƯ LIỆU';
          wallScreens[9].mediaElement = imgTalk11Full; wallScreens[9].thumbUrl = imgTalk11Full.src; wallScreens[9].label = "NATION'S JOURNEY";
          wallScreens[10].mediaElement = imgTopicBreaking; wallScreens[10].thumbUrl = imgTopicBreaking.src; wallScreens[10].label = 'QUỐC KỲ';
          wallScreens[11].mediaElement = imgTopicScience; wallScreens[11].thumbUrl = imgTopicScience.src; wallScreens[11].label = 'DIỄU BINH';
          showToast('✓ Đã áp dụng Bộ 12 Ảnh Lịch Sử VN');
        } else if (preset === 'talk11') {
          wallScreens[0].mediaElement = imgTalk11Full; wallScreens[0].thumbUrl = imgTalk11Full.src; wallScreens[0].label = 'TALK11 NEWS';
          wallScreens[1].mediaElement = imgTopicBreaking; wallScreens[1].thumbUrl = imgTopicBreaking.src; wallScreens[1].label = 'BẢN TIN NHÍ';
          wallScreens[2].mediaElement = imgTalk11Full; wallScreens[2].thumbUrl = imgTalk11Full.src; wallScreens[2].label = 'HỌC VIÊN';
          wallScreens[3].mediaElement = imgDocReport; wallScreens[3].thumbUrl = imgDocReport.src; wallScreens[3].label = 'PHÒNG THU 3D';
          wallScreens[4].mediaElement = imgTalk11Full; wallScreens[4].thumbUrl = imgTalk11Full.src; wallScreens[4].label = 'COMMUNITY';
          wallScreens[5].mediaElement = imgHistoryGold; wallScreens[5].thumbUrl = imgHistoryGold.src; wallScreens[5].label = 'MC NHÍ';
          wallScreens[6].mediaElement = imgTopicBreaking; wallScreens[6].thumbUrl = imgTopicBreaking.src; wallScreens[6].label = 'STUDENT NEWS';
          wallScreens[7].mediaElement = imgTalk11Full; wallScreens[7].thumbUrl = imgTalk11Full.src; wallScreens[7].label = 'TALK11 BROADCAST';
          wallScreens[8].mediaElement = imgDocReport; wallScreens[8].thumbUrl = imgDocReport.src; wallScreens[8].label = 'HOẠT ĐỘNG';
          wallScreens[9].mediaElement = imgTalk11Full; wallScreens[9].thumbUrl = imgTalk11Full.src; wallScreens[9].label = 'SỰ KIỆN NỔI BẬT';
          wallScreens[10].mediaElement = imgTopicBreaking; wallScreens[10].thumbUrl = imgTopicBreaking.src; wallScreens[10].label = 'KẾT NỐI';
          wallScreens[11].mediaElement = imgTalk11Full; wallScreens[11].thumbUrl = imgTalk11Full.src; wallScreens[11].label = 'TỎA SÁNG';
          showToast('✓ Đã áp dụng Bộ 12 Ảnh Talk11 Student');
        } else if (preset === 'science') {
          wallScreens[0].mediaElement = imgTopicScience; wallScreens[0].thumbUrl = imgTopicScience.src; wallScreens[0].label = 'SPACE & SCIENCE';
          wallScreens[1].mediaElement = imgTopicBreaking; wallScreens[1].thumbUrl = imgTopicBreaking.src; wallScreens[1].label = 'KHOA HỌC 4.0';
          wallScreens[2].mediaElement = imgTopicScience; wallScreens[2].thumbUrl = imgTopicScience.src; wallScreens[2].label = 'VŨ TRỤ';
          wallScreens[3].mediaElement = imgTopicScience; wallScreens[3].thumbUrl = imgTopicScience.src; wallScreens[3].label = 'AI & ROBOTICS';
          wallScreens[4].mediaElement = imgDocReport; wallScreens[4].thumbUrl = imgDocReport.src; wallScreens[4].label = 'CÔNG NGHỆ';
          wallScreens[5].mediaElement = imgTopicScience; wallScreens[5].thumbUrl = imgTopicScience.src; wallScreens[5].label = 'KHÁM PHÁ';
          wallScreens[6].mediaElement = imgTopicScience; wallScreens[6].thumbUrl = imgTopicScience.src; wallScreens[6].label = 'TƯƠNG LAI';
          wallScreens[7].mediaElement = imgTopicBreaking; wallScreens[7].thumbUrl = imgTopicBreaking.src; wallScreens[7].label = 'NGHIÊN CỨU';
          wallScreens[8].mediaElement = imgTopicScience; wallScreens[8].thumbUrl = imgTopicScience.src; wallScreens[8].label = 'ĐỔI MỚI';
          wallScreens[9].mediaElement = imgTopicScience; wallScreens[9].thumbUrl = imgTopicScience.src; wallScreens[9].label = 'GALAXY';
          wallScreens[10].mediaElement = imgTopicScience; wallScreens[10].thumbUrl = imgTopicScience.src; wallScreens[10].label = 'INNOVATION';
          wallScreens[11].mediaElement = imgTopicScience; wallScreens[11].thumbUrl = imgTopicScience.src; wallScreens[11].label = 'DISCOVERY';
          showToast('✓ Đã áp dụng Bộ 12 Ảnh Khoa Học Vũ Trụ');
        }
        renderWallScreensUI();
      });
    });

    // ----------------------------------------------------

    // ----------------------------------------------------
    // INTERACTIVE CANVAS MANIPULATION: STUDENT DRAGGING & RESIZING + SUBTITLES
    // ----------------------------------------------------
    // ----------------------------------------------------
    // INTERACTIVE CANVAS MANIPULATION: STUDENT DRAGGING & RESIZING + SUBTITLES (MOUSE & TOUCH)
    // ----------------------------------------------------
    let elSliderStudentPosX = null;
    let elValStudentPosX = null;
    let elSliderStudentPosY = null;
    let elValStudentPosY = null;
    let elSliderStudentScale = null;
    let elValStudentScale = null;
    let studentSliderRafPending = false;
    let elWizStudentPosX = null, elValWizStudentPosX = null;
    let elWizStudentPosY = null, elValWizStudentPosY = null;
    let elWizStudentScale = null, elValWizStudentScale = null;

    function scheduleStudentSliderSync() {
      if (studentSliderRafPending) return;
      studentSliderRafPending = true;
      requestAnimationFrame(() => {
        studentSliderRafPending = false;
        if (!elSliderStudentPosX) {
          elSliderStudentPosX = document.getElementById('sliderStudentPosX');
          elValStudentPosX = document.getElementById('valStudentPosX');
          elSliderStudentPosY = document.getElementById('sliderStudentPosY');
          elValStudentPosY = document.getElementById('valStudentPosY');
          elSliderStudentScale = document.getElementById('sliderStudentScale');
          elValStudentScale = document.getElementById('valStudentScale');
          elWizStudentPosX = document.getElementById('sliderWizStudentPosX');
          elValWizStudentPosX = document.getElementById('valWizStudentPosX');
          elWizStudentPosY = document.getElementById('sliderWizStudentPosY');
          elValWizStudentPosY = document.getElementById('valWizStudentPosY');
          elWizStudentScale = document.getElementById('sliderWizStudentScale');
          elValWizStudentScale = document.getElementById('valWizStudentScale');
        }

        if (elSliderStudentPosX) elSliderStudentPosX.value = studentPosX;
        if (elValStudentPosX) elValStudentPosX.textContent = `${studentPosX}px`;
        if (elSliderStudentPosY) elSliderStudentPosY.value = studentPosY;
        if (elValStudentPosY) elValStudentPosY.textContent = `${studentPosY}px`;
        if (elSliderStudentScale) elSliderStudentScale.value = Math.round(studentScale * 100);
        if (elValStudentScale) elValStudentScale.textContent = `${Math.round(studentScale * 100)}%`;

        if (elWizStudentPosX) elWizStudentPosX.value = studentPosX;
        if (elValWizStudentPosX) elValWizStudentPosX.textContent = `${studentPosX}px`;
        if (elWizStudentPosY) elWizStudentPosY.value = studentPosY;
        if (elValWizStudentPosY) elValWizStudentPosY.textContent = `${studentPosY}px`;
        if (elWizStudentScale) elWizStudentScale.value = Math.round(studentScale * 100);
        if (elValWizStudentScale) elValWizStudentScale.textContent = `${Math.round(studentScale * 100)}%`;
      });
    }


    function handleCanvasPointerMove(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const mouseX = (clientX - rect.left) * scaleX;
      const mouseY = (clientY - rect.top) * scaleY;

      canvasHoverScreenX = mouseX;
      canvasHoverScreenY = mouseY;

      // Handle Interactive Matte Brush Painting
      if (isPaintingMatteBrush && (aiMattingTool === 'brush_keep' || aiMattingTool === 'brush_remove')) {
        const studentBox = getStudentCharacterScreenBounds();
        if (studentBox && userMatteCorrectionCanvas.width > 0 && userMatteCorrectionCanvas.height > 0) {
          const normX = Math.max(0, Math.min(1, (mouseX - studentBox.x) / studentBox.w));
          const normY = Math.max(0, Math.min(1, (mouseY - studentBox.y) / studentBox.h));
          const px = normX * userMatteCorrectionCanvas.width;
          const py = normY * userMatteCorrectionCanvas.height;
          const lastPx = lastBrushNormX * userMatteCorrectionCanvas.width;
          const lastPy = lastBrushNormY * userMatteCorrectionCanvas.height;

          userMatteCorrectionCtx.beginPath();
          userMatteCorrectionCtx.strokeStyle = (aiMattingTool === 'brush_keep') ? '#00FF00' : '#FF0000';
          userMatteCorrectionCtx.lineWidth = Math.max(3, (aiMattingBrushSize / studentBox.w) * userMatteCorrectionCanvas.width);
          userMatteCorrectionCtx.lineCap = 'round';
          userMatteCorrectionCtx.lineJoin = 'round';
          userMatteCorrectionCtx.moveTo(lastPx, lastPy);
          userMatteCorrectionCtx.lineTo(px, py);
          userMatteCorrectionCtx.stroke();

          lastBrushNormX = normX;
          lastBrushNormY = normY;
          hasUserMatteCorrections = true;
          forceChromaReprocess = true;
          try { render(previewCurrentSec); } catch(err) {}
        }
        return true;
      }

      // 1. Handle Subtitle Dragging
      if (isDraggingSubtitle && currentSubBox) {
        const newBoxY = mouseY - subDragStartY;
        const newBoxX = mouseX - subDragStartX;
        subPosY = Math.max(40, Math.min(canvas.height - currentSubBox.h - 40, newBoxY));
        subPosX = Math.max(-600, Math.min(600, newBoxX - (canvas.width - currentSubBox.w) / 2));

        if (sliderSubPosY) sliderSubPosY.value = Math.round(subPosY);
        if (valSubPosY) valSubPosY.textContent = `${Math.round(subPosY)}px`;
        if (sliderSubPosX) sliderSubPosX.value = Math.round(subPosX);
        if (valSubPosX) valSubPosX.textContent = `${Math.round(subPosX)}px`;

        return true;
      }

      // 1.5 Handle TV Dragging (Canva / CapCut Magic Transform)
      if (isDraggingTv) {
        tvCustomOffsetX = Math.round(mouseX - tvDragStartX);
        tvCustomOffsetY = Math.round(mouseY - tvDragStartY);
        return true;
      }

      // 1.6 Handle TV Corner Resizing
      if (isResizingTv && window.currentTvScreenBounds) {
        const tvB = window.currentTvScreenBounds;
        const curDist = Math.hypot(mouseX - tvB.centerX, mouseY - tvB.centerY);
        const ratio = curDist / Math.max(20, tvInitialDist);
        tvCustomScale = Math.max(0.35, Math.min(2.5, Math.round(tvInitialScale * ratio * 50) / 50));
        return true;
      }

      // 2. Handle Student Character Dragging
      if (isDraggingStudent) {
        if (selectedAspectRatio === '9:16') {
          const dx = mouseX - studentDragStartX;
          const dy = mouseY - studentDragStartY;
          studentPosX = Math.max(560, Math.min(1360, studentPosX + dx));
          studentPosY = Math.max(240, Math.min(1040, studentPosY + dy));
          studentDragStartX = mouseX;
          studentDragStartY = mouseY;
          scheduleStudentSliderSync();
          return true;
        }
        const curTargetX = mouseX - studentDragOffsetX;
        const curTargetY = mouseY - studentDragOffsetY;

        studentPosX = Math.round(curTargetX);
        studentPosY = Math.round(curTargetY);

        studentPosX = Math.max(100, Math.min(1820, studentPosX));
        studentPosY = Math.max(100, Math.min(1150, studentPosY));

        scheduleStudentSliderSync();
        return true;
      }

      // 3. Handle Student Character Corner Resizing
      if (isResizingStudent) {
        const charBounds = getStudentCharacterScreenBounds();
        if (charBounds) {
          const curDist = Math.hypot(mouseX - charBounds.centerX, mouseY - charBounds.centerY);
          const ratio = curDist / Math.max(20, studentInitialDist);
          studentScale = Math.max(0.4, Math.min(2.0, Math.round(studentInitialScale * ratio * 50) / 50));
          scheduleStudentSliderSync();
        }
        return true;
      }

      // 4. Hover State Detection
      const studentBox = getStudentCharacterScreenBounds();
      let isOverStudent = false;
      let isOverCorner = false;

      if (studentBox) {
        const cornerSize = 18;
        const corners = [
          [studentBox.x, studentBox.y],
          [studentBox.x + studentBox.w, studentBox.y],
          [studentBox.x + studentBox.w, studentBox.y + studentBox.h],
          [studentBox.x, studentBox.y + studentBox.h]
        ];

        for (let i = 0; i < corners.length; i++) {
          const [cx, cy] = corners[i];
          if (Math.abs(mouseX - cx) <= cornerSize && Math.abs(mouseY - cy) <= cornerSize) {
            isOverCorner = true;
            studentResizeCorner = i;
            break;
          }
        }

        if (isOverCorner) {
          canvas.style.cursor = (studentResizeCorner === 0 || studentResizeCorner === 2) ? 'nwse-resize' : 'nesw-resize';
          studentHovered = true;
          return false;
        }

        if (mouseX >= studentBox.x && mouseX <= studentBox.x + studentBox.w &&
            mouseY >= studentBox.y && mouseY <= studentBox.y + studentBox.h) {
          isOverStudent = true;
          if (isPickingKeyColor || aiMattingTool === 'brush_keep' || aiMattingTool === 'brush_remove') {
            canvas.style.cursor = 'crosshair';
          } else {
            canvas.style.cursor = 'grab';
          }
          studentHovered = true;
          return false;
        }
      }

      if (studentHovered && !isOverStudent && !isOverCorner) {
        studentHovered = false;
      }

      // 5. Hover detection on TV Screen (Canva / CapCut Magic Move)
      if (window.currentTvScreenBounds && (typeof showTvScreen === 'undefined' || showTvScreen) && !isDraggingStudent && !isResizingStudent) {
        const tvB = window.currentTvScreenBounds;
        const cornerSize = 18;
        const tvCorners = [
          [tvB.x, tvB.y],
          [tvB.x + tvB.w, tvB.y],
          [tvB.x + tvB.w, tvB.y + tvB.h],
          [tvB.x, tvB.y + tvB.h]
        ];
        let isOverTvCorner = false;
        for (let i = 0; i < tvCorners.length; i++) {
          const [cx, cy] = tvCorners[i];
          if (Math.abs(mouseX - cx) <= cornerSize && Math.abs(mouseY - cy) <= cornerSize) {
            isOverTvCorner = true;
            canvas.style.cursor = (i === 0 || i === 2) ? 'nwse-resize' : 'nesw-resize';
            tvHovered = true;
            return false;
          }
        }
        if (!isOverTvCorner && mouseX >= tvB.x && mouseX <= tvB.x + tvB.w && mouseY >= tvB.y && mouseY <= tvB.y + tvB.h) {
          if (!studentHovered) {
            canvas.style.cursor = 'grab';
            tvHovered = true;
            return false;
          }
        } else {
          tvHovered = false;
        }
      }

      // 6. Hover detection on Subtitles
      if (showSubtitles && currentSubBox) {
        if (mouseX >= currentSubBox.x && mouseX <= currentSubBox.x + currentSubBox.w &&
            mouseY >= currentSubBox.y && mouseY <= currentSubBox.y + currentSubBox.h) {
          if (!isHoveringSubtitle) {
            isHoveringSubtitle = true;
            canvas.style.cursor = 'grab';
          }
          return false;
        }
      }

      if (isHoveringSubtitle) {
        isHoveringSubtitle = false;
        canvas.style.cursor = 'default';
      } else if (!isOverStudent && !isOverCorner && !tvHovered) {
        canvas.style.cursor = 'default';
      }
      return false;
    }

    function handleCanvasPointerDown(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const mouseX = (clientX - rect.left) * scaleX;
      const mouseY = (clientY - rect.top) * scaleY;

      // 0. EYEDROPPER: HÚT MÀU NỀN TRÊN VIDEO
      if (isPickingKeyColor) {
        const studentBox = getStudentCharacterScreenBounds();
        if (studentBox) {
          const normX = (mouseX - studentBox.x) / studentBox.w;
          const normY = (mouseY - studentBox.y) / studentBox.h;
          if (normX >= -0.1 && normX <= 1.1 && normY >= -0.1 && normY <= 1.1) {
            let hex = '#00FF00';
            if (studentVideoElem && (studentVideoElem.videoWidth > 0 || studentVideoElem.readyState >= 1)) {
              const vW = studentVideoElem.videoWidth || 640;
              const vH = studentVideoElem.videoHeight || 360;
              const sampleCanvas = document.createElement('canvas');
              sampleCanvas.width = 1; sampleCanvas.height = 1;
              const sCtx = sampleCanvas.getContext('2d');
              sCtx.drawImage(studentVideoElem, Math.max(0, Math.min(vW - 1, Math.floor(normX * vW))), Math.max(0, Math.min(vH - 1, Math.floor(normY * vH))), 1, 1, 0, 0, 1, 1);
              const p = sCtx.getImageData(0, 0, 1, 1).data;
              hex = '#' + ((1 << 24) + (p[0] << 16) + (p[1] << 8) + p[2]).toString(16).slice(1).toLowerCase();
            } else {
              const sampleCanvas = document.createElement('canvas');
              sampleCanvas.width = 1; sampleCanvas.height = 1;
              const sCtx = sampleCanvas.getContext('2d');
              sCtx.drawImage(canvas, Math.max(0, Math.min(canvas.width - 1, Math.floor(mouseX))), Math.max(0, Math.min(canvas.height - 1, Math.floor(mouseY))), 1, 1, 0, 0, 1, 1);
              const p = sCtx.getImageData(0, 0, 1, 1).data;
              hex = '#' + ((1 << 24) + (p[0] << 16) + (p[1] << 8) + p[2]).toString(16).slice(1).toLowerCase();
            }

            syncCustomKeyColor(hex);
            isPickingKeyColor = false;
            canvas.style.cursor = 'default';
            setStudentBgMode('custom');
            forceChromaReprocess = true;
            pushUndoState('Hút màu nền video');
            showToast(`🎯 Đã hút thành công mã màu nền: ${hex.toUpperCase()}!`);
            try { render(previewCurrentSec); } catch(err) {}
            return true;
          }
        }
      }

      // 0.4 Check Student Character Corners and Body (ƯU TIÊN LỚP TRÊN CÙNG: NHÂN VẬT BTV)
      const studentBox = getStudentCharacterScreenBounds();
      if (studentBox) {
        // INTERACTIVE MATTE TOOL: BRUSH KEEP / REMOVE (ƯU TIÊN VẼ TRƯỚC CO GIÃN/DI CHUYỂN)
        if (aiMattingTool === 'brush_keep' || aiMattingTool === 'brush_remove') {
          const normX = (mouseX - studentBox.x) / studentBox.w;
          const normY = (mouseY - studentBox.y) / studentBox.h;
          if (normX >= -0.2 && normX <= 1.2 && normY >= -0.2 && normY <= 1.2) {
            isPaintingMatteBrush = true;
            lastBrushNormX = Math.max(0, Math.min(1, normX));
            lastBrushNormY = Math.max(0, Math.min(1, normY));
            if (userMatteCorrectionCanvas.width > 0 && userMatteCorrectionCanvas.height > 0) {
              const px = lastBrushNormX * userMatteCorrectionCanvas.width;
              const py = lastBrushNormY * userMatteCorrectionCanvas.height;
              userMatteCorrectionCtx.fillStyle = (aiMattingTool === 'brush_keep') ? '#00FF00' : '#FF0000';
              userMatteCorrectionCtx.beginPath();
              const r = Math.max(2, (aiMattingBrushSize / studentBox.w) * userMatteCorrectionCanvas.width * 0.5);
              userMatteCorrectionCtx.arc(px, py, r, 0, Math.PI * 2);
              userMatteCorrectionCtx.fill();
              hasUserMatteCorrections = true;
              forceChromaReprocess = true;
              try { render(previewCurrentSec); } catch(err) {}
            }
            return true;
          }
        }

        // INTERACTIVE MATTE TOOL: SELECT SUBJECT (POINT PROMPT)
        if (aiMattingTool === 'select' && mouseX >= studentBox.x && mouseX <= studentBox.x + studentBox.w &&
            mouseY >= studentBox.y && mouseY <= studentBox.y + studentBox.h) {
          const normX = (mouseX - studentBox.x) / studentBox.w;
          const normY = (mouseY - studentBox.y) / studentBox.h;
          const isPos = !(window.event && (window.event.shiftKey || window.event.altKey));
          aiMattingPromptPoints.push({ xNorm: normX, yNorm: normY, isPositive: isPos });
          forceChromaReprocess = true;
          pushUndoState('Thêm điểm chọn chủ thể AI');
          showToast(isPos ? '🎯 Đã ghim điểm giữ chủ thể' : '❌ Đã ghim điểm loại trừ vùng thừa');
          try { render(previewCurrentSec); } catch(err) {}
          return true;
        }

        // Corner resizing handles
        const cornerSize = 22; // Slightly larger for touch fingertips
        const corners = [
          [studentBox.x, studentBox.y],
          [studentBox.x + studentBox.w, studentBox.y],
          [studentBox.x + studentBox.w, studentBox.y + studentBox.h],
          [studentBox.x, studentBox.y + studentBox.h]
        ];

        for (let i = 0; i < corners.length; i++) {
          const [cx, cy] = corners[i];
          if (Math.abs(mouseX - cx) <= cornerSize && Math.abs(mouseY - cy) <= cornerSize) {
            isResizingStudent = true;
            studentResizeCorner = i;
            studentInitialScale = studentScale;
            studentInitialDist = Math.hypot(mouseX - studentBox.centerX, mouseY - studentBox.centerY);
            selectedCanvasObject = 'student';
            return true;
          }
        }

        // Check Student Character Body for dragging
        if (mouseX >= studentBox.x && mouseX <= studentBox.x + studentBox.w &&
            mouseY >= studentBox.y && mouseY <= studentBox.y + studentBox.h) {
          isDraggingStudent = true;
          selectedCanvasObject = 'student';
          canvas.style.cursor = 'grabbing';
          studentDragStartX = mouseX;
          studentDragStartY = mouseY;
          studentDragOffsetX = mouseX - studentBox.centerX;
          studentDragOffsetY = mouseY - studentBox.centerY;
          studentHovered = true;
          try { render(previewCurrentSec); } catch(err) {}
          return true;
        }
      }

      // 0.5 Check TV Corner Resizing & TV Dragging (Canva / CapCut Magic Transform - NẰM SAU NHÂN VẬT)
      if (window.currentTvScreenBounds && (typeof showTvScreen === 'undefined' || showTvScreen) && aiMattingTool !== 'brush_keep' && aiMattingTool !== 'brush_remove') {
        const tvB = window.currentTvScreenBounds;
        const cornerSize = 22;
        const tvCorners = [
          [tvB.x, tvB.y],
          [tvB.x + tvB.w, tvB.y],
          [tvB.x + tvB.w, tvB.y + tvB.h],
          [tvB.x, tvB.y + tvB.h]
        ];
        for (let i = 0; i < tvCorners.length; i++) {
          const [cx, cy] = tvCorners[i];
          if (Math.abs(mouseX - cx) <= cornerSize && Math.abs(mouseY - cy) <= cornerSize) {
            isResizingTv = true;
            tvResizeCorner = i;
            tvInitialScale = (typeof tvCustomScale === 'number') ? tvCustomScale : 1.0;
            tvInitialDist = Math.hypot(mouseX - tvB.centerX, mouseY - tvB.centerY);
            selectedCanvasObject = 'tv';
            return true;
          }
        }

        // Check TV body click (Chỉ kéo TV khi không bấm trúng học viên)
        if (mouseX >= tvB.x && mouseX <= tvB.x + tvB.w && mouseY >= tvB.y && mouseY <= tvB.y + tvB.h) {
          isDraggingTv = true;
          tvDragStartX = mouseX - tvCustomOffsetX;
          tvDragStartY = mouseY - tvCustomOffsetY;
          selectedCanvasObject = 'tv';
          canvas.style.cursor = 'grabbing';
          try { render(previewCurrentSec); } catch(err) {}
          return true;
        }
      }

      // Check Subtitles
      if (showSubtitles && currentSubBox) {
        if (mouseX >= currentSubBox.x && mouseX <= currentSubBox.x + currentSubBox.w &&
            mouseY >= currentSubBox.y && mouseY <= currentSubBox.y + currentSubBox.h) {
          isDraggingSubtitle = true;
          selectedCanvasObject = 'subtitle';
          canvas.style.cursor = 'grabbing';
          subDragStartX = mouseX - currentSubBox.x;
          subDragStartY = mouseY - currentSubBox.y;
          try { render(previewCurrentSec); } catch(err) {}
          return true;
        }
      }

      // Click ra ngoài khoảng trống: Bỏ chọn vật thể (Deselect)
      if (selectedCanvasObject) {
        selectedCanvasObject = null;
        try { render(previewCurrentSec); } catch(err) {}
      }

      return false;
    }

    function handleCanvasPointerUp() {
      let didAct = false;
      if (isPaintingMatteBrush) {
        isPaintingMatteBrush = false;
        pushUndoState('Tô cọ viền mặt nạ BTV');
        didAct = true;
      }
      if (isDraggingStudent) {
        isDraggingStudent = false;
        pushUndoState('Di chuyển nhân vật BTV');
        if (typeof debounceAutoSaveProject === 'function') debounceAutoSaveProject();
        didAct = true;
      }
      if (isResizingStudent) {
        isResizingStudent = false;
        pushUndoState('Co giãn kích thước nhân vật BTV');
        if (typeof debounceAutoSaveProject === 'function') debounceAutoSaveProject();
        didAct = true;
      }
      if (isDraggingTv) {
        isDraggingTv = false;
        pushUndoState('Di chuyển màn hình TV');
        if (typeof debounceAutoSaveProject === 'function') debounceAutoSaveProject();
        didAct = true;
      }
      if (isResizingTv) {
        isResizingTv = false;
        pushUndoState('Co giãn kích thước TV');
        if (typeof debounceAutoSaveProject === 'function') debounceAutoSaveProject();
        didAct = true;
      }
      if (isDraggingSubtitle) {
        isDraggingSubtitle = false;
        pushUndoState('Di chuyển vị trí phụ đề');
        if (typeof debounceAutoSaveProject === 'function') debounceAutoSaveProject();
        didAct = true;
      }
      if (didAct) {
        canvas.style.cursor = 'default';
        try { render(previewCurrentSec); } catch(err) {}
      }
    }

    // Double-click on Canvas to Reset TV Position / Scale to Default
    canvas.addEventListener('dblclick', (e) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const mouseX = (e.clientX - rect.left) * scaleX;
      const mouseY = (e.clientY - rect.top) * scaleY;
      if (window.currentTvScreenBounds &&
          mouseX >= window.currentTvScreenBounds.x && mouseX <= window.currentTvScreenBounds.x + window.currentTvScreenBounds.w &&
          mouseY >= window.currentTvScreenBounds.y && mouseY <= window.currentTvScreenBounds.y + window.currentTvScreenBounds.h) {
        tvCustomOffsetX = 0;
        tvCustomOffsetY = 0;
        tvCustomScale = 1.0;
        selectedCanvasObject = null;
        showToast('↺ Đã đặt lại vị trí & kích thước TV về mặc định!');
        try { render(previewCurrentSec); } catch(err) {}
      }
    });

    // High performance window pointer drag tracking (CapCut PC Standard):
    // Dragging continues smoothly even when mouse rapidly leaves canvas bounds
    window.addEventListener('mousemove', (e) => {
      if (isDraggingStudent || isResizingStudent || isDraggingSubtitle || isPaintingMatteBrush || isDraggingTv || isResizingTv) {
        if (handleCanvasPointerMove(e.clientX, e.clientY)) requestPreviewRender();
      }
    }, { passive: true });

    window.addEventListener('mouseup', () => {
      if (isDraggingStudent || isResizingStudent || isDraggingSubtitle || isPaintingMatteBrush || isDraggingTv || isResizingTv) {
        handleCanvasPointerUp();
      }
    }, { passive: true });

    canvas.addEventListener('mousemove', (e) => {
      if (!isDraggingStudent && !isResizingStudent && !isDraggingSubtitle && !isPaintingMatteBrush && !isDraggingTv && !isResizingTv) {
        handleCanvasPointerMove(e.clientX, e.clientY);
      }
    }, { passive: true });

    canvas.addEventListener('mouseleave', () => {
      if (!isDraggingStudent && !isResizingStudent && !isDraggingSubtitle && !isPaintingMatteBrush && !isDraggingTv && !isResizingTv) {
        if (studentHovered || isHoveringSubtitle || tvHovered) {
          studentHovered = false;
          tvHovered = false;
          isHoveringSubtitle = false;
          canvas.style.cursor = 'default';
        }
        canvasHoverScreenX = -1;
        canvasHoverScreenY = -1;
      }
    });

    canvas.addEventListener('mousedown', (e) => {
      handleCanvasPointerDown(e.clientX, e.clientY);
    });

    window.addEventListener('mouseup', handleCanvasPointerUp);
    window.handleCanvasPointerDown = handleCanvasPointerDown;
    window.handleCanvasPointerMove = handleCanvasPointerMove;
    window.handleCanvasPointerUp = handleCanvasPointerUp;
    window.getSelectedCanvasObject = () => selectedCanvasObject;
    window.getIsDraggingStudent = () => isDraggingStudent;
    window.getStudentPos = () => ({ x: studentPosX, y: studentPosY });

    // Touch event listeners for Canvas on mobile devices
    canvas.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches.length > 0) {
        const handled = handleCanvasPointerDown(e.touches[0].clientX, e.touches[0].clientY);
        if (handled && e.cancelable) e.preventDefault();
      }
    }, { passive: false });

    window.addEventListener('touchmove', (e) => {
      if (isDraggingStudent || isResizingStudent || isDraggingSubtitle || isPaintingMatteBrush) {
        if (e.touches && e.touches.length > 0) {
          if (handleCanvasPointerMove(e.touches[0].clientX, e.touches[0].clientY)) requestPreviewRender();
          if (e.cancelable) e.preventDefault();
        }
      }
    }, { passive: false });

    window.addEventListener('touchend', handleCanvasPointerUp);
    window.addEventListener('touchcancel', handleCanvasPointerUp);

    // ----------------------------------------------------
    // PROPORTIONAL COVER MEDIA DRAWING HELPER
    // ----------------------------------------------------
    function drawCoverMedia(ctx, media, x, y, w, h, zoom = 1.0, offsetX = 0, offsetY = 0) {
      if (!media) return;
      const mWidth = media.videoWidth || media.naturalWidth || media.width;
      const mHeight = media.videoHeight || media.naturalHeight || media.height;
      if (!mWidth || !mHeight) return;

      const targetRatio = w / h;
      const mediaRatio = mWidth / mHeight;

      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();

      if (tvFitMode === 'contain' && zoom === 1.0 && offsetX === 0 && offsetY === 0) {
        // CONTAIN MODE: Draw blurred ambient backdrop to fill entire TV box
        ctx.save();
        ctx.filter = 'blur(16px) brightness(0.6) saturate(1.2)';
        ctx.drawImage(media, x - 20, y - 20, w + 40, h + 40);
        ctx.restore();

        // Draw centered uncropped media inside box
        let renderW, renderH, renderX, renderY;
        if (mediaRatio > targetRatio) {
          renderW = w;
          renderH = w / mediaRatio;
          renderX = x;
          renderY = y + (h - renderH) / 2;
        } else {
          renderH = h;
          renderW = h * mediaRatio;
          renderX = x + (w - renderW) / 2;
          renderY = y;
        }
        ctx.drawImage(media, renderX, renderY, renderW, renderH);
      } else {
        // COVER MODE: Proportionally crop to fill box
        let srcW, srcH, srcX, srcY;
        if (mediaRatio > targetRatio) {
          srcH = mHeight;
          srcW = mHeight * targetRatio;
          srcX = (mWidth - srcW) / 2;
          srcY = 0;
        } else {
          srcW = mWidth;
          srcH = mWidth / targetRatio;
          srcX = 0;
          srcY = (mHeight - srcH) / 2;
        }

        if (zoom !== 1.0 || offsetX !== 0 || offsetY !== 0) {
          ctx.translate(x + w / 2 + offsetX, y + h / 2 + offsetY);
          ctx.scale(zoom, zoom);
          ctx.drawImage(media, srcX, srcY, srcW, srcH, -w / 2, -h / 2, w, h);
        } else {
          ctx.drawImage(media, srcX, srcY, srcW, srcH, x, y, w, h);
        }
      }
      ctx.restore();
    }

    // ----------------------------------------------------
    // ----------------------------------------------------
    // HẠT SƯƠNG NHỎ LI TI BAY LÊN SINH ĐỘNG (DEW PARTICLES)
    // ----------------------------------------------------
    const DEW_PARTICLES_COUNT = 85;
    let dewParticles = [];

    function initDewParticles(w = 1920, h = 1080) {
      dewParticles = [];
      for (let i = 0; i < DEW_PARTICLES_COUNT; i++) {
        dewParticles.push({
          initX: Math.random() * w,
          initY: Math.random() * (h + 40),
          radius: 0.8 + Math.random() * 2.2, // Hạt nhỏ li ti 0.8px - 3.0px
          speedY: 28 + Math.random() * 45, // Tốc độ bay lên (pixels/giây) mượt mà
          wobbleSpeed: 0.8 + Math.random() * 1.6,
          wobbleAmp: 0.5 + Math.random() * 2.2,
          wobblePhase: Math.random() * Math.PI * 2,
          pulseSpeed: 1.2 + Math.random() * 2.4,
          pulsePhase: Math.random() * Math.PI * 2,
          baseAlpha: 0.25 + Math.random() * 0.55,
          colorType: Math.random() < 0.5 ? 'gold' : (Math.random() < 0.8 ? 'white' : 'amber')
        });
      }
    }

    function updateAndDrawDewParticles(w, h, time, timeSecOverride) {
      if (!showDewParticles) return;
      if (dewParticles.length === 0) initDewParticles(w, h);
      const tSec = (typeof timeSecOverride === 'number') ? timeSecOverride : previewCurrentSec;
      const totalH = h + 40;

      ctx.save();
      for (let i = 0; i < dewParticles.length; i++) {
        const p = dewParticles[i];

        // Tọa độ Y chuyển động mượt mà tuyệt đối 100% theo thời gian (giây)
        const rawY = (p.initY - tSec * p.speedY) % totalH;
        const curY = (rawY < 0 ? rawY + totalH : rawY) - 20;

        // Dao động lượn sóng ngang nhẹ nhàng
        const curX = p.initX + Math.sin(time * p.wobbleSpeed + p.wobblePhase) * p.wobbleAmp;

        // Nhấp nháy / lung linh
        const pulse = Math.sin(time * p.pulseSpeed + p.pulsePhase) * 0.3 + 0.7;
        const alpha = Math.max(0.1, Math.min(1.0, p.baseAlpha * pulse));

        let fillStyle, glowColor;
        if (p.colorType === 'gold') {
          fillStyle = `rgba(255, 215, 0, ${alpha})`;
          glowColor = '#FBBF24';
        } else if (p.colorType === 'white') {
          fillStyle = `rgba(255, 255, 255, ${alpha * 0.95})`;
          glowColor = '#FFFFFF';
        } else {
          fillStyle = `rgba(255, 140, 0, ${alpha})`;
          glowColor = '#FF6B00';
        }

        if (!isRecording && p.radius > 1.8) {
          ctx.shadowColor = glowColor;
          ctx.shadowBlur = p.radius * 2.5;
        } else {
          ctx.shadowBlur = 0;
        }
        ctx.fillStyle = fillStyle;

        ctx.beginPath();
        ctx.arc(curX, curY, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // ----------------------------------------------------
    // ÁNH SÁNG LED DI CHUYỂN & NHÁY TRƯỜNG QUAY THỜI SỰ
    // ----------------------------------------------------
    function drawWhiteOrangeStudioDynamicLEDs(w, h, time) {
      if (!showDynamicLeds) return;

      const glowMult = (ledGlowIntensity / 100);
      const breath = (Math.sin(time * 3.0) * 0.25 + 0.75) * glowMult;
      const fastBlink = (Math.sin(time * 6.5) * 0.2 + 0.8) * glowMult;

      ctx.save();
      ctx.globalCompositeOperation = 'screen'; // Additive blending for realistic glowing light

      // 1. Slanted Neon Beams (2 dải LED chéo sáng rực trên vách kính)
      const slantedBeams = [
        { start: { x: 1525, y: 88 }, end: { x: 1215, y: 660 }, width: 4.5, baseColor: 'rgba(255, 140, 20, ', flareSpeed: 0.42 },
        { start: { x: 1420, y: 88 }, end: { x: 1115, y: 660 }, width: 3.5, baseColor: 'rgba(255, 180, 50, ', flareSpeed: 0.5 }
      ];

      slantedBeams.forEach((beam, bIdx) => {
        // Base breathing line
        ctx.save();
        ctx.strokeStyle = beam.baseColor + (0.55 * breath) + ')';
        ctx.lineWidth = beam.width;
        ctx.shadowColor = '#FF8C00';
        ctx.shadowBlur = 14 * glowMult;
        ctx.beginPath();
        ctx.moveTo(beam.start.x, beam.start.y);
        ctx.lineTo(beam.end.x, beam.end.y);
        ctx.stroke();

        // Inner bright white/yellow core
        ctx.strokeStyle = `rgba(255, 250, 210, ${0.75 * breath})`;
        ctx.lineWidth = beam.width * 0.45;
        ctx.shadowBlur = 6 * glowMult;
        ctx.stroke();
        ctx.restore();

        // Traveling Light Flares along the slant
        [0, 0.5].forEach(offset => {
          const flareT = (time * beam.flareSpeed + offset + bIdx * 0.25) % 1.0;
          const fx = beam.start.x + (beam.end.x - beam.start.x) * flareT;
          const fy = beam.start.y + (beam.end.y - beam.start.y) * flareT;

          ctx.save();
          // Outer aura
          const aura = ctx.createRadialGradient(fx, fy, 2, fx, fy, 32);
          aura.addColorStop(0, `rgba(255, 255, 240, ${0.95 * glowMult})`);
          aura.addColorStop(0.35, `rgba(255, 180, 50, ${0.7 * glowMult})`);
          aura.addColorStop(0.7, `rgba(255, 107, 0, ${0.35 * glowMult})`);
          aura.addColorStop(1, 'rgba(255, 107, 0, 0)');
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(fx, fy, 32, 0, Math.PI * 2);
          ctx.fill();

          // Sharp white core
          ctx.fillStyle = `rgba(255, 255, 255, ${0.9 * glowMult})`;
          ctx.shadowColor = '#FFFFFF';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(fx, fy, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
      });

      // 2. Curved Screen Rims (2 dải LED viền màn hình BAN THỜI SỰ)
      const curvedRims = [
        { start: { x: 1545, y: 335 }, mid: { x: 1730, y: 318 }, end: { x: 1920, y: 310 }, speed: 0.55 },
        { start: { x: 1535, y: 595 }, mid: { x: 1730, y: 580 }, end: { x: 1920, y: 570 }, speed: 0.48 }
      ];

      curvedRims.forEach((rim) => {
        ctx.save();
        ctx.strokeStyle = `rgba(255, 160, 40, ${0.65 * breath})`;
        ctx.lineWidth = 3.5;
        ctx.shadowColor = '#FF8C00';
        ctx.shadowBlur = 12 * glowMult;
        ctx.beginPath();
        ctx.moveTo(rim.start.x, rim.start.y);
        ctx.quadraticCurveTo(rim.mid.x, rim.mid.y, rim.end.x, rim.end.y);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 220, ${0.8 * breath})`;
        ctx.lineWidth = 1.5;
        ctx.shadowBlur = 5;
        ctx.stroke();
        ctx.restore();

        // Traveling light flare across the curve
        const flareT = (time * rim.speed) % 1.0;
        const fx = (1 - flareT) * (1 - flareT) * rim.start.x + 2 * (1 - flareT) * flareT * rim.mid.x + flareT * flareT * rim.end.x;
        const fy = (1 - flareT) * (1 - flareT) * rim.start.y + 2 * (1 - flareT) * flareT * rim.mid.y + flareT * flareT * rim.end.y;

        ctx.save();
        const flareGrad = ctx.createRadialGradient(fx, fy, 2, fx, fy, 24);
        flareGrad.addColorStop(0, `rgba(255, 255, 255, ${0.9 * glowMult})`);
        flareGrad.addColorStop(0.4, `rgba(255, 190, 60, ${0.65 * glowMult})`);
        flareGrad.addColorStop(1, 'rgba(255, 107, 0, 0)');
        ctx.fillStyle = flareGrad;
        ctx.beginPath();
        ctx.arc(fx, fy, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // 3. Concentric Radar HUD behind BAN THỜI SỰ
      const hudCx = 1860;
      const hudCy = 455;
      ctx.save();
      [75, 120].forEach((r, idx) => {
        ctx.strokeStyle = `rgba(255, 190, 60, ${(0.35 + 0.25 * fastBlink) * glowMult})`;
        ctx.lineWidth = idx === 0 ? 2 : 1.5;
        ctx.shadowColor = '#FFB703';
        ctx.shadowBlur = 8;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(hudCx, hudCy, r + Math.sin(time * 2.5 + idx) * 2, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // Rotating Radar Sweep Arc
      const sweepAngle = (time * 1.8) % (Math.PI * 2);
      const sweepGrad = ctx.createRadialGradient(hudCx, hudCy, 10, hudCx, hudCy, 130);
      sweepGrad.addColorStop(0, `rgba(255, 220, 80, ${0.25 * glowMult})`);
      sweepGrad.addColorStop(1, 'rgba(255, 140, 0, 0)');
      ctx.fillStyle = sweepGrad;
      ctx.beginPath();
      ctx.moveTo(hudCx, hudCy);
      ctx.arc(hudCx, hudCy, 130, sweepAngle, sweepAngle + 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 4. Desk Glowing Contour (Viền LED bàn BTV thời sự)
      ctx.save();
      ctx.strokeStyle = `rgba(255, 140, 0, ${0.65 * breath})`;
      ctx.lineWidth = 3.5;
      ctx.shadowColor = '#FF6B00';
      ctx.shadowBlur = 15 * glowMult;
      ctx.beginPath();
      ctx.moveTo(1050, 840);
      ctx.lineTo(1155, 680);
      ctx.lineTo(1500, 680);
      ctx.lineTo(1920, 710);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 245, 200, ${0.8 * breath})`;
      ctx.lineWidth = 1.5;
      ctx.shadowBlur = 5;
      ctx.stroke();
      ctx.restore();

      // 5. Ceiling LED Moving Strip
      ctx.save();
      ctx.strokeStyle = `rgba(255, 170, 50, ${0.5 * breath})`;
      ctx.lineWidth = 3;
      ctx.shadowColor = '#FFB703';
      ctx.shadowBlur = 10 * glowMult;
      ctx.beginPath();
      ctx.moveTo(0, 60);
      ctx.lineTo(w, 60);
      ctx.stroke();

      // Horizontal sweep flare along the ceiling
      const ceilX = (time * 380) % (w + 400) - 200;
      const ceilGrad = ctx.createRadialGradient(ceilX, 60, 2, ceilX, 60, 60);
      ceilGrad.addColorStop(0, `rgba(255, 255, 255, ${0.85 * glowMult})`);
      ceilGrad.addColorStop(0.35, `rgba(255, 200, 80, ${0.55 * glowMult})`);
      ceilGrad.addColorStop(1, 'rgba(255, 107, 0, 0)');
      ctx.fillStyle = ceilGrad;
      ctx.beginPath();
      ctx.arc(ceilX, 60, 60, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }

    // ----------------------------------------------------
    // ÁNH SÁNG LED DI CHUYỂN DỌC CÁC RÃNH ĐÈN CAM STUDIO
    // ----------------------------------------------------
    function drawLivestreamDynamicGlow(w, h, timeSec) {
      if (!showDynamicLeds) return;
      const glowMult = (ledGlowIntensity / 100);

      ctx.save();
      // Luồng ánh sáng di chuyển dọc 3 rãnh LED cam trên tường và phía trên bàn làm việc
      const channelsX = [1160, 1370, 1630];
      channelsX.forEach((cx, idx) => {
        const streakY = ((timeSec * 85 + idx * 180) % 640) + 160;
        const grad = ctx.createRadialGradient(cx, streakY, 2, cx, streakY, 32);
        grad.addColorStop(0, `rgba(255, 255, 255, ${0.75 * glowMult})`);
        grad.addColorStop(0.35, `rgba(255, 140, 20, ${0.45 * glowMult})`);
        grad.addColorStop(1, 'rgba(255, 107, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, streakY, 32, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.restore();
    }

    // NEON PARTICLES (TALK11 ORANGE & GOLD THEME)
    // ----------------------------------------------------
    const neonParticles = [];
    const NUM_NEON_PARTICLES = 65;
    const orangeNeonColors = [
      { color: '#FF6B00', glow: 'rgba(255, 107, 0, 0.95)' },  // Talk11 Orange
      { color: '#FFA500', glow: 'rgba(255, 165, 0, 0.9)' },   // Amber
      { color: '#FBBF24', glow: 'rgba(251, 191, 36, 0.95)' },  // Golden Sun
      { color: '#FF3B30', glow: 'rgba(255, 59, 48, 0.85)' },  // Red Flame
      { color: '#06B6D4', glow: 'rgba(6, 182, 212, 0.85)' },  // Cyan Dot
      { color: '#FFFFFF', glow: 'rgba(255, 255, 255, 0.95)' } // White Star
    ];

    function initNeonParticles(w = 1920, h = 1080) {
      neonParticles.length = 0;
      for (let i = 0; i < NUM_NEON_PARTICLES; i++) {
        const colObj = orangeNeonColors[Math.floor(Math.random() * orangeNeonColors.length)];
        neonParticles.push({
          initX: Math.random() * w,
          initY: Math.random() * (h + 60),
          radius: 1.6 + Math.random() * 3.4,
          speedY: 28 + Math.random() * 65, // Tốc độ bay lên (pixels/giây) mượt mà tuyệt đối
          swayAmp: 12 + Math.random() * 26,
          phase: Math.random() * Math.PI * 2,
          color: colObj.color,
          glow: colObj.glow,
          alpha: 0.35 + Math.random() * 0.65
        });
      }
    }

    function updateAndDrawNeonParticles(w, h, time, timeSecOverride) {
      if (neonParticles.length === 0) initNeonParticles(w, h);
      const tSec = (typeof timeSecOverride === 'number') ? timeSecOverride : previewCurrentSec;
      const totalH = h + 60;

      ctx.save();
      for (let i = 0; i < neonParticles.length; i++) {
        const p = neonParticles[i];
        const rawY = (p.initY - tSec * p.speedY) % totalH;
        const curY = (rawY < 0 ? rawY + totalH : rawY) - 30;
        const curX = p.initX + Math.sin(time * 1.6 + p.phase) * p.swayAmp;

        const pulse = 0.45 + 0.55 * Math.sin(time * 3.0 + p.phase * 2);
        const currentAlpha = Math.max(0.12, Math.min(1.0, p.alpha * pulse));

        ctx.save();
        ctx.globalAlpha = currentAlpha;
        if (!isRecording) {
          ctx.shadowColor = p.color;
          ctx.shadowBlur = p.radius * 4.5 + 8;
        } else {
          ctx.shadowBlur = 0;
        }

        ctx.fillStyle = p.glow;
        ctx.beginPath();
        ctx.arc(curX, curY, p.radius * 1.9, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(curX, curY, Math.max(1.0, p.radius * 0.65), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }


        // ----------------------------------------------------
    // DYNAMIC BROADCAST TV STANDBY GRAPHIC (NEVER LEAVES TV BLANK/BLACK)
    // ----------------------------------------------------
    function drawDynamicTvStandby(ctx, tvX, tvY, tvW, tvH, timeSec) {
      ctx.save();
      ctx.beginPath();
      const clipRad = (typeof tvBorderRadius === 'number') ? Math.max(0, tvBorderRadius - 2) : 12;
      ctx.roundRect(tvX + 3, tvY + 3, tvW - 6, tvH - 6, clipRad);
      ctx.clip();

      // 1. Deep broadcast navy background gradient
      const bgGrad = ctx.createLinearGradient(tvX, tvY, tvX + tvW, tvY + tvH);
      bgGrad.addColorStop(0, '#060D1E');
      bgGrad.addColorStop(0.5, '#0E1E38');
      bgGrad.addColorStop(1, '#081326');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(tvX, tvY, tvW, tvH);

      // 2. Futuristic cyber scanning grid
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.lineWidth = 1;
      const gridSize = 42;
      for (let x = tvX; x < tvX + tvW; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, tvY);
        ctx.lineTo(x, tvY + tvH);
        ctx.stroke();
      }
      for (let y = tvY; y < tvY + tvH; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(tvX, y);
        ctx.lineTo(tvX + tvW, y);
        ctx.stroke();
      }

      // 3. Dynamic sweep scanline
      const scanY = tvY + ((timeSec * 140) % tvH);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.fillRect(tvX, scanY, tvW, 2.5);

      // 4. Breaking News Badge
      const topBadgeY = tvY + Math.round(tvH * 0.16);
      const badgeW = 290;
      const badgeH = 34;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.95)';
      ctx.beginPath();
      ctx.roundRect(tvX + (tvW - badgeW) / 2, topBadgeY, badgeW, badgeH, 6);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 13px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const blinkDot = Math.floor(timeSec * 2.5) % 2 === 0 ? '🔴' : '⭕';
      ctx.fillText(`${blinkDot} TALK11 NEWS SPECIAL REPORT`, tvX + tvW / 2, topBadgeY + badgeH / 2);

      // 5. Center Topic Title
      const topicEl = document.getElementById('wizVideoTopic') || document.getElementById('inputVideoTopic');
      const topicText = ((topicEl ? topicEl.value : '') || 'BẢN TIN ĐẶC BIỆT').toUpperCase();
      ctx.fillStyle = '#FFB703';
      ctx.font = '900 28px "Be Vietnam Pro", sans-serif';
      ctx.shadowColor = 'rgba(255, 183, 3, 0.6)';
      ctx.shadowBlur = 12;
      ctx.fillText(topicText, tvX + tvW / 2, tvY + tvH * 0.44);
      ctx.shadowBlur = 0;

      // 6. Sub-headline
      const titleEl = document.getElementById('wizVideoTitle') || document.getElementById('inputHeadline');
      const titleText = (titleEl ? titleEl.value : '') || 'HÀNH TRÌNH VỀ QUÁ KHỨ – DI SẢN CHO TƯƠNG LAI';
      ctx.fillStyle = '#E2E8F0';
      ctx.font = '700 16px "Be Vietnam Pro", sans-serif';
      ctx.fillText(titleText, tvX + tvW / 2, tvY + tvH * 0.55);

      // 7. Dynamic Audio Equalizer Bars (Soundwave animation)
      const numBars = 36;
      const barBaseY = tvY + tvH * 0.86;
      const totalBarsW = tvW - 120;
      const barW = Math.floor(totalBarsW / numBars) - 4;
      const startX = tvX + 60;
      for (let i = 0; i < numBars; i++) {
        const barH = Math.sin(timeSec * 6 + i * 0.45) * 20 + Math.cos(timeSec * 3.5 + i * 0.28) * 14 + 36;
        const barGrad = ctx.createLinearGradient(0, barBaseY, 0, barBaseY - barH);
        barGrad.addColorStop(0, '#00C4B4');
        barGrad.addColorStop(1, '#38BDF8');
        ctx.fillStyle = barGrad;
        ctx.fillRect(startX + i * (barW + 4), barBaseY - barH, barW, barH);
      }

      ctx.restore();
    }

    // ----------------------------------------------------
    // TV SCREEN MEDIA RENDERING
    // ----------------------------------------------------
    function drawStudioTvScreen(tvX, tvY, tvW, tvH, timeSec, tvMotionIntensity) {
      let activeItem = null;
      let activeIdx = -1;

      for (let i = 0; i < mediaSlots.length; i++) {
        const it = mediaSlots[i];
        if (timeSec >= it.startSec && timeSec < it.endSec) {
          activeItem = it;
          activeIdx = i;
          break;
        }
      }

      if (!activeItem && mediaSlots.length > 0) {
        if (timeSec < mediaSlots[0].startSec) {
          activeItem = mediaSlots[0];
          activeIdx = 0;
        } else {
          activeItem = mediaSlots[mediaSlots.length - 1];
          activeIdx = mediaSlots.length - 1;
        }
      }

      if (!activeItem) return;

      // Highlight active card in sidebar (Cached to avoid DOM layout thrashing)
      if (typeof lastHighlightedMediaCardIdx === 'undefined') var lastHighlightedMediaCardIdx = -999;
      if (lastHighlightedMediaCardIdx !== activeIdx) {
        lastHighlightedMediaCardIdx = activeIdx;
        mediaSlots.forEach((it, idx) => {
          const c = document.getElementById(`media_card_${it.id}`);
          if (c) {
            if (idx === activeIdx) c.classList.add('active-now');
            else c.classList.remove('active-now');
          }
        });
      }

      const startSec = activeItem.startSec;
      const endSec = activeItem.endSec;
      const duration = Math.max(0.1, endSec - startSec);
      const elapsed = Math.max(0, timeSec - startSec);
      const transDuration = 0.75;

      ctx.save();
      ctx.beginPath();
      const clipRad = (typeof tvBorderRadius === 'number') ? Math.max(0, tvBorderRadius - 2) : 12;
      if (selectedStudioTheme === 'talk11_classroom') {
        ctx.roundRect(tvX + 3, tvY + 3, tvW - 6, tvH - 6, 14);
      } else {
        ctx.roundRect(tvX + 2, tvY + 2, tvW - 4, tvH - 4, clipRad);
      }
      ctx.clip();

      ctx.fillStyle = '#060B18';
      ctx.fillRect(tvX + 2, tvY + 2, tvW - 4, tvH - 4);

      const cx = tvX + tvW / 2;
      const cy = tvY + tvH / 2;

      let scale = 1.0;
      let alpha = 1.0;
      let offsetX = 0;
      let offsetY = 0;
      let flashBeam = 0;
      let rotateAngle = 0;
      let glitchScanline = 0;
      let dipBlackAlpha = 0;

      const effectType = activeItem.effect || selectedTvTransitionFx || 'combo_zoom_flash';

      const isPlaybackActive = (typeof isTimelinePlaying !== 'undefined' && isTimelinePlaying) || (typeof isRecording !== 'undefined' && isRecording);
      if (!isPlaybackActive) {
        // Khi tạm dừng hoặc xem trước tĩnh: Luôn hiển thị hình ảnh 100% rõ nét, không bị đen/mờ
        scale = 1.0;
        alpha = 1.0;
        offsetX = 0;
        offsetY = 0;
        rotateAngle = 0;
      } else if (elapsed < transDuration) {
        const progress = Math.max(0.1, elapsed / transDuration);
        if (effectType === 'combo_zoom_flash') {
          // CapCut Hot: Combo 3D Zoom In Punch + High-Energy Flash Burst + Dynamic Tilt Settle
          const easeCombo = (t) => 1 - Math.pow(1 - t, 3);
          scale = 1.42 - 0.42 * easeCombo(progress);
          rotateAngle = (1.0 - progress) * 0.05 * Math.sin(progress * Math.PI);
          offsetX = (1.0 - progress) * Math.sin(progress * 24) * 8;
          alpha = Math.min(1.0, progress * 2.8);
          flashBeam = Math.max(0, 1.0 - progress * 1.5);
        } else if (effectType === 'whip_whoosh') {
          // News Whip Pan & Motion Whoosh
          const easeWhip = (t) => 1 - Math.pow(1 - t, 4);
          offsetX = (1.0 - easeWhip(progress)) * (tvW * 0.85);
          scale = 0.95 + 0.05 * progress;
          alpha = Math.min(1.0, progress * 3.0);
        } else if (effectType === 'news_flash') {
          // News Camera Shutter Flash (Press / Paparazzi Bloom)
          flashBeam = Math.pow(1.0 - progress, 1.6);
          scale = 1.15 - 0.15 * progress;
          alpha = Math.min(1.0, progress * 3.5);
        } else if (effectType === 'news_slide_push') {
          // 3D Glass News Slide Push
          const easeSlide = (t) => 1 - Math.pow(1 - t, 3);
          offsetX = -(1.0 - easeSlide(progress)) * (tvW * 0.6);
          scale = 0.88 + 0.12 * easeSlide(progress);
          alpha = Math.min(1.0, progress * 2.5);
        } else if (effectType === 'spin_twist') {
          // Spin Twist & Zoom Warp
          rotateAngle = (1.0 - progress) * 0.45;
          scale = 1.4 - 0.4 * (progress * (2 - progress));
          alpha = Math.min(1.0, progress * 2.2);
        } else if (effectType === 'tv_glitch_static') {
          // Analog TV Glitch & RGB Scanline
          scale = 0.92 + 0.08 * progress;
          offsetX = (1.0 - progress) * (Math.sin(progress * 35) * 16);
          glitchScanline = 1.0 - progress;
          alpha = Math.min(1.0, 0.4 + progress * 0.6);
          flashBeam = (Math.random() > 0.6 && progress < 0.5) ? 0.35 : 0;
        } else if (effectType === 'dip_to_black') {
          // Cinematic Dip to Black
          if (progress < 0.5) {
            dipBlackAlpha = 1.0 - progress * 2;
            alpha = 1.0 - progress * 2;
          } else {
            dipBlackAlpha = (1.0 - progress) * 2;
            alpha = (progress - 0.5) * 2;
          }
        } else if (effectType === 'tv_pop_bounce') {
          const easeOutBack = (t) => {
            const c1 = 1.70158;
            const c3 = c1 + 1;
            return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
          };
          scale = 0.35 + 0.65 * easeOutBack(progress);
          alpha = Math.min(1.0, progress * 2.8);
          flashBeam = Math.max(0, 1.0 - progress * 1.6);
        } else if (effectType === 'ken_burns_zoom') {
          scale = 1.25 - 0.25 * (progress * (2 - progress));
          alpha = progress;
        } else if (effectType === 'hologram_glitch') {
          scale = 0.9 + 0.1 * progress;
          alpha = progress;
          flashBeam = (1.0 - progress);
          offsetX = (1.0 - progress) * (Math.random() * 20 - 10);
        } else if (effectType === 'slide_flip') {
          scale = 0.7 + 0.3 * progress;
          offsetX = (1.0 - progress) * 180;
          alpha = progress;
        } else {
          alpha = progress;
        }
      } else {
        const isMotionExplicitlyOn = (typeof window.is3DMotionEnabled !== 'undefined' && !!window.is3DMotionEnabled) &&
                                     (typeof cameraAnglePreset !== 'undefined' && cameraAnglePreset !== 'static') &&
                                     tvMotionIntensity > 0;
        const isStaticTv = !isMotionExplicitlyOn;
        if (isStaticTv) {
          scale = 1.0;
          offsetX = 0;
          offsetY = 0;
        } else {
          scale = 1.0 + Math.sin(timeSec * 0.4) * 0.03 * tvMotionIntensity;
          offsetX = Math.cos(timeSec * 0.35) * 8 * tvMotionIntensity;
          offsetY = Math.sin(timeSec * 0.3) * 5 * tvMotionIntensity;
        }
      }

      // Draw media
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.translate(cx + offsetX, cy + offsetY);
      if (rotateAngle !== 0) {
        ctx.rotate(rotateAngle);
      }
      ctx.scale(scale, scale);
      ctx.translate(-cx, -cy);

      if (activeItem.mediaType === 'video' && activeItem.mediaElement) {
        const vid = activeItem.mediaElement;
        if (isTimelinePlaying || isRecording) {
          if (vid.paused) {
            vid.muted = true;
            vid.playsInline = true;
            vid.loop = true;
            vid.play().catch(() => {});
          }
        } else {
          if (!vid.paused) {
            vid.pause();
          }
          const slotOffset = Math.max(0, timeSec - activeItem.startSec);
          const targetVidT = slotOffset % (vid.duration || 10);
          if (Math.abs(vid.currentTime - targetVidT) > 0.4) {
            try { vid.currentTime = targetVidT; } catch(eVid) {}
          }
        }
        drawCoverMedia(ctx, vid, tvX + 3, tvY + 3, tvW - 6, tvH - 6);
      } else if (activeItem.mediaElement) {
        drawCoverMedia(ctx, activeItem.mediaElement, tvX + 3, tvY + 3, tvW - 6, tvH - 6);
      }
      ctx.restore();

      // Tự động tạm dừng các video TV không trong phân đoạn hiển thị để tránh hao tổn tài nguyên máy
      mediaSlots.forEach((s, idx) => {
        if (idx !== activeIdx && s.mediaType === 'video' && s.mediaElement && !s.mediaElement.paused) {
          s.mediaElement.pause();
        }
      });

      // Dip to black overlay
      if (dipBlackAlpha > 0) {
        ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(1, Math.max(0, dipBlackAlpha))})`;
        ctx.fillRect(tvX + 3, tvY + 3, tvW - 6, tvH - 6);
      }

      // TV Glitch Scanlines & chromatic slice overlay
      if (glitchScanline > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(tvX + 3, tvY + 3, tvW - 6, tvH - 6);
        ctx.clip();
        ctx.fillStyle = `rgba(0, 240, 255, ${glitchScanline * 0.3})`;
        for (let gy = tvY; gy < tvY + tvH; gy += 7) {
          ctx.fillRect(tvX + 3, gy, tvW - 6, 2);
        }
        const gBarH = 22;
        const gBarY = tvY + ((Math.sin(elapsed * 45) * 0.5 + 0.5) * (tvH - gBarH));
        ctx.fillStyle = `rgba(255, 0, 100, ${glitchScanline * 0.35})`;
        ctx.fillRect(tvX + 3, gBarY, tvW - 6, gBarH);
        ctx.restore();
      }

      // Power-On Flash / White Shutter Flash
      if (flashBeam > 0) {
        const beamH = Math.max(4, (1.0 - flashBeam) * tvH);
        const flashGrad = ctx.createLinearGradient(tvX, cy - beamH / 2, tvX, cy + beamH / 2);
        flashGrad.addColorStop(0, 'rgba(255, 107, 0, 0)');
        flashGrad.addColorStop(0.5, `rgba(255, 255, 255, ${Math.min(1, flashBeam * 0.95)})`);
        flashGrad.addColorStop(1, 'rgba(255, 107, 0, 0)');
        ctx.fillStyle = flashGrad;
        ctx.fillRect(tvX + 3, cy - beamH / 2, tvW - 6, beamH);
      }

      // Whip Whoosh Motion Edge Trail
      if (effectType === 'whip_whoosh' && elapsed < transDuration) {
        const progress = elapsed / transDuration;
        const trailX = cx + offsetX - (tvW * 0.25);
        const trailGrad = ctx.createLinearGradient(trailX - 50, cy, trailX + 50, cy);
        trailGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        trailGrad.addColorStop(0.5, `rgba(255, 255, 255, ${(1 - progress) * 0.5})`);
        trailGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = trailGrad;
        ctx.fillRect(tvX + 3, tvY + 3, tvW - 6, tvH - 6);
      }

      // Vignette
      const tvVignette = ctx.createRadialGradient(cx, cy, tvW * 0.3, cx, cy, tvW * 0.65);
      tvVignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
      tvVignette.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
      ctx.fillStyle = tvVignette;
      ctx.fillRect(tvX + 3, tvY + 3, tvW - 6, tvH - 6);

      ctx.restore();
    }

    // ----------------------------------------------------
    
    // ----------------------------------------------------
    // STUDIO THEME SELECTION (Talkshow Solo vs Lớp Học Google Meet vs Khung Stream Talk11 vs Thời Sự Trực Diện vs Hầm Neon Cyber)
    // ----------------------------------------------------
    const selectStudioTheme = document.getElementById('selectStudioTheme');
    let selectedStudioTheme = selectStudioTheme?.value || 'talk11_talkshow';
    const studioThemeHint = document.getElementById('studioThemeHint');
    const secWallScreens = document.querySelector('[data-target="bodyWallScreens"]')?.closest('.section-container');

    if (selectStudioTheme) {
      selectStudioTheme.value = selectedStudioTheme;
      const selectBannerStyle = document.getElementById('selectBannerStyle');
      const chkShowEqualizer = document.getElementById('chkShowEqualizer');
      const chkShowTvBorder = document.getElementById('chkShowTvBorder');

      if (selectBannerStyle) {
        selectBannerStyle.addEventListener('change', () => {
          selectedBannerStyle = selectBannerStyle.value;
          try { render(previewCurrentSec); } catch (e) {}
          showToast('✓ Đã cập nhật kiểu thanh tiêu đề & viền đáy TV!');
        });
      }

      const selectBannerScale = document.getElementById('selectBannerScale');
      if (selectBannerScale) {
        selectBannerScale.value = String(selectedBannerScale);
        selectBannerScale.addEventListener('change', () => {
          selectedBannerScale = parseFloat(selectBannerScale.value) || 1.35;
          window.selectedBannerScale = selectedBannerScale;
          try { render(previewCurrentSec); } catch (e) {}
          showToast(`✓ Đã đổi cỡ thanh tiêu đề: ${Math.round(selectedBannerScale * 100)}%!`);
        });
      }

      if (chkShowEqualizer) {
        chkShowEqualizer.addEventListener('change', () => {
          showEqualizer = chkShowEqualizer.checked;
          try { render(previewCurrentSec); } catch (e) {}
          showToast(showEqualizer ? '✓ Đã bật dải sóng âm Equalizer' : '✓ Đã tắt dải sóng âm Equalizer');
        });
      }

      if (chkShowTvBorder) {
        chkShowTvBorder.addEventListener('change', () => {
          showTvBorder = chkShowTvBorder.checked;
          try { render(previewCurrentSec); } catch (e) {}
          showToast(showTvBorder ? '✓ Đã bật viền LED quanh TV' : '✓ Đã tắt viền LED quanh TV');
        });
      }

      selectStudioTheme.addEventListener('change', () => {
        selectedStudioTheme = selectStudioTheme.value;
        if (studioThemeHint) studioThemeHint.innerHTML = '';
        if (selectedStudioTheme === 'talk11_talkshow' || selectedStudioTheme === 'talk11_classroom' || selectedStudioTheme === 'talk11_livestream' || selectedStudioTheme === 'white_orange_anchor') {
          if (secWallScreens) secWallScreens.style.display = 'none';
        } else {
          if (secWallScreens) secWallScreens.style.display = 'block';
        }
        render(previewCurrentSec);
      });
      // Initial state
      if ((selectedStudioTheme === 'talk11_talkshow' || selectedStudioTheme === 'talk11_classroom' || selectedStudioTheme === 'white_orange_anchor' || selectedStudioTheme === 'talk11_livestream') && secWallScreens) {
        secWallScreens.style.display = 'none';
      }
    }
    // ----------------------------------------------------
    // CHẾ ĐỘ HIỂN THỊ 2 BÊN TƯỜNG (Tên chương trình / Tường trơn / Tùy chỉnh ảnh)
    // ----------------------------------------------------
    let wallDisplayMode = 'none'; // 'none' | 'program_name' | 'plain_wall' | 'custom_images'
    const selectWallDisplayMode = document.getElementById('selectWallDisplayMode');
    const customImagesPanel = document.getElementById('customImagesPanel');

    if (selectWallDisplayMode) {
      selectWallDisplayMode.addEventListener('change', () => {
        wallDisplayMode = selectWallDisplayMode.value;
        if (customImagesPanel) {
          customImagesPanel.style.display = (wallDisplayMode === 'custom_images') ? 'block' : 'none';
        }
        render(previewCurrentSec);
      });
    }

    // Dynamic procedural textures for Program Branding & Plain Wall
    const wallCanvases = {};
    function getBrandingWallCanvas(title, subtitle, isPlain = false, pulseTime = 0) {
      const key = `${title}_${subtitle}_${isPlain}`;
      if (!wallCanvases[key]) {
        const c = document.createElement('canvas');
        c.width = 640;
        c.height = 360;
        wallCanvases[key] = c;
      }
      const c = wallCanvases[key];
      const tCtx = c.getContext('2d');
      if (!tCtx) return c;

      if (isPlain) {
        // TƯỜNG TRƠN TỐI GIẢN: Deep Dark Cyber Glass Panel
        const g = tCtx.createLinearGradient(0, 0, 640, 360);
        g.addColorStop(0, '#070B16');
        g.addColorStop(0.5, '#0C1426');
        g.addColorStop(1, '#050912');
        tCtx.fillStyle = g;
        tCtx.fillRect(0, 0, 640, 360);

        const sheen = tCtx.createLinearGradient(0, 0, 640, 360);
        sheen.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
        sheen.addColorStop(0.3, 'rgba(255, 255, 255, 0.02)');
        sheen.addColorStop(0.7, 'rgba(0, 0, 0, 0.2)');
        sheen.addColorStop(1, 'rgba(0, 229, 255, 0.05)');
        tCtx.fillStyle = sheen;
        tCtx.fillRect(0, 0, 640, 360);

        tCtx.strokeStyle = 'rgba(255, 107, 0, 0.4)';
        tCtx.lineWidth = 4;
        tCtx.strokeRect(2, 2, 636, 356);
        return c;
      }

      // TÊN CHƯƠNG TRÌNH: TALK11 NEWS & Cyber LED
      const g = tCtx.createLinearGradient(0, 0, 640, 360);
      g.addColorStop(0, '#060B18');
      g.addColorStop(0.5, '#0C162E');
      g.addColorStop(1, '#050914');
      tCtx.fillStyle = g;
      tCtx.fillRect(0, 0, 640, 360);

      // Digital grid
      tCtx.strokeStyle = 'rgba(0, 229, 255, 0.06)';
      tCtx.lineWidth = 1;
      for (let x = 0; x < 640; x += 40) {
        tCtx.beginPath(); tCtx.moveTo(x, 0); tCtx.lineTo(x, 360); tCtx.stroke();
      }
      for (let y = 0; y < 360; y += 40) {
        tCtx.beginPath(); tCtx.moveTo(0, y); tCtx.lineTo(640, y); tCtx.stroke();
      }

      // Ambient center glow
      const glow = tCtx.createRadialGradient(320, 180, 20, 320, 180, 280);
      glow.addColorStop(0, 'rgba(255, 107, 0, 0.25)');
      glow.addColorStop(0.6, 'rgba(0, 229, 255, 0.08)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      tCtx.fillStyle = glow;
      tCtx.fillRect(0, 0, 640, 360);

      // Audio Equalizer / Cyber waves (smooth pulse)
      const barCount = 36;
      const barW = 8;
      const startX = (640 - (barCount * 14)) / 2;
      for (let i = 0; i < barCount; i++) {
        const wave = Math.sin(i * 0.45 + pulseTime * 2.5) * 32 + Math.cos(i * 0.8 - pulseTime * 1.8) * 18;
        const barH = Math.max(12, 18 + wave);
        const bx = startX + i * 14;
        const by = 230 - barH / 2;
        const barGrad = tCtx.createLinearGradient(0, by, 0, by + barH);
        barGrad.addColorStop(0, '#FF8A00');
        barGrad.addColorStop(0.6, '#00E5FF');
        barGrad.addColorStop(1, '#0051FF');
        tCtx.fillStyle = barGrad;
        tCtx.beginPath();
        tCtx.roundRect(bx, by, barW, barH, 3);
        tCtx.fill();
      }

      // Program Title
      tCtx.save();
      tCtx.shadowColor = '#FF6B00';
      tCtx.shadowBlur = 18;
      tCtx.fillStyle = '#FFFFFF';
      tCtx.font = '900 38px "Be Vietnam Pro", Arial, sans-serif';
      tCtx.textAlign = 'center';
      tCtx.textBaseline = 'middle';
      tCtx.fillText(title, 320, 115);
      tCtx.restore();

      // Subtitle
      tCtx.save();
      tCtx.fillStyle = '#00E5FF';
      tCtx.font = '700 15px "Be Vietnam Pro", Arial, sans-serif';
      tCtx.textAlign = 'center';
      tCtx.fillText(subtitle, 320, 155);
      tCtx.restore();

      // Corner HUD brackets
      tCtx.strokeStyle = 'rgba(255, 107, 0, 0.8)';
      tCtx.lineWidth = 2;
      tCtx.beginPath(); tCtx.moveTo(25, 45); tCtx.lineTo(25, 25); tCtx.lineTo(45, 25); tCtx.stroke();
      tCtx.beginPath(); tCtx.moveTo(595, 25); tCtx.lineTo(615, 25); tCtx.lineTo(615, 45); tCtx.stroke();
      tCtx.beginPath(); tCtx.moveTo(25, 315); tCtx.lineTo(25, 335); tCtx.lineTo(45, 335); tCtx.stroke();
      tCtx.beginPath(); tCtx.moveTo(595, 335); tCtx.lineTo(615, 335); tCtx.lineTo(615, 315); tCtx.stroke();

      // Live tag
      tCtx.fillStyle = '#FF3B30';
      tCtx.beginPath(); tCtx.arc(42, 40, 5, 0, Math.PI * 2); tCtx.fill();
      tCtx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      tCtx.font = '700 11px Arial';
      tCtx.textAlign = 'left';
      tCtx.fillText('LIVE • STUDIO 11', 54, 43);

      tCtx.textAlign = 'right';
      tCtx.fillText('4K ULTRA HD', 600, 43);

      // Border
      tCtx.strokeStyle = 'rgba(255, 107, 0, 0.6)';
      tCtx.lineWidth = 3;
      tCtx.strokeRect(10, 10, 620, 340);

      return c;
    }

    const programBrandingScreens = [
      { title: 'TALK11 NEWS', subtitle: 'BẢN TIN THỜI SỰ • 24/7', label: 'TALK11 NEWS' },
      { title: 'TALK11 STUDIO', subtitle: 'BROADCAST NETWORK', label: 'BẢN TIN THỜI SỰ' },
      { title: 'LIVE STREAM', subtitle: 'TALK11 COMMUNITY', label: 'TALK11 BROADCAST' },
      { title: 'TALK11 NEWS', subtitle: 'THỜI SỰ HỌC VIÊN', label: 'THỜI SỰ TALK11' },
      { title: 'TALK11 STUDIO', subtitle: 'STUDENT BROADCAST', label: 'STUDIO 11' },
      { title: 'TALK11 HD', subtitle: 'ENGLISH NEWS NETWORK', label: 'TALK11 HD' }
    ];

    // DRAW WALL GALLERY SCREENS ON 3D STAGE
    // ----------------------------------------------------
    function drawWallGalleryScreens(timeSec) {
      if (wallDisplayMode === 'none') return; // Bỏ ảnh ở 2 bên tường theo yêu cầu
      wallScreens.forEach((sc, idx) => {
        let drawMedia = null;
        let badgeLabel = sc.label;

        if (wallDisplayMode === 'program_name') {
          const brandConfig = programBrandingScreens[idx % programBrandingScreens.length];
          drawMedia = getBrandingWallCanvas(brandConfig.title, brandConfig.subtitle, false, timeSec);
          badgeLabel = brandConfig.label;
        } else if (wallDisplayMode === 'plain_wall') {
          drawMedia = getBrandingWallCanvas('', '', true, 0);
          badgeLabel = '';
        } else {
          // custom_images
          const media = sc.mediaElement;
          if (media) {
            const isVid = (sc.mediaType === 'video' || media.tagName === 'VIDEO');
            if (isVid && media.paused && (isTimelinePlaying || isRecording)) {
              media.muted = true;
              media.playsInline = true;
              media.loop = true;
              media.play().catch(() => {});
            }
            const hasDim = isVid ? (media.videoWidth > 0 || media.readyState >= 2) : (media._loaded || (media.complete && media.naturalWidth > 0) || media.width > 0);
            if (hasDim) drawMedia = media;
          }
        }

        if (drawMedia) {
          drawTextureQuad(ctx, drawMedia, sc.p0, sc.p1, sc.p2, sc.p3, 0.98);
          drawQuadFrame(ctx, sc.p0, sc.p1, sc.p2, sc.p3, badgeLabel);
        }
      });
    }

    // ----------------------------------------------------
    // SUBTITLE DRAWING ON CANVAS (MOVABLE & HIDEABLE)
    // ----------------------------------------------------
    function drawActiveSubtitles(w, h, timeSec) {
      if (!showSubtitles) {
        currentSubBox = null;
        return;
      }

      let currentSub = null;
      let activeSubIdx = -1;
      for (let i = 0; i < subtitlesList.length; i++) {
        const s = subtitlesList[i];
        if (!s.hidden && timeSec >= s.startSec && timeSec < s.endSec && s.text && s.text.trim()) {
          currentSub = s;
          activeSubIdx = i;
          break;
        }
      }

      // Highlight in sidebar (Cached to avoid DOM layout thrashing)
      if (typeof lastHighlightedSubCardIdx === 'undefined') var lastHighlightedSubCardIdx = -999;
      if (lastHighlightedSubCardIdx !== activeSubIdx) {
        lastHighlightedSubCardIdx = activeSubIdx;
        subtitlesList.forEach((s, i) => {
          const c = document.getElementById(`sub_card_${s.id}`);
          if (c) {
            if (i === activeSubIdx) c.classList.add('active-now');
            else c.classList.remove('active-now');
          }
        });
      }

      if (!currentSub) {
        currentSubBox = null;
        return;
      }

      ctx.save();
      const subText = currentSub.text;
      let effectiveSubFontSize = subFontSize;
      ctx.font = `800 ${effectiveSubFontSize}px "${currentSelectedFont}", "Be Vietnam Pro", sans-serif`;

      let textMetrics = ctx.measureText(subText);
      const maxAllowedSubTextW = w - 120;
      if (textMetrics.width > maxAllowedSubTextW && effectiveSubFontSize > 14) {
        effectiveSubFontSize = Math.max(14, Math.floor(subFontSize * (maxAllowedSubTextW / textMetrics.width)));
        ctx.font = `800 ${effectiveSubFontSize}px "${currentSelectedFont}", "Be Vietnam Pro", sans-serif`;
        textMetrics = ctx.measureText(subText);
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const boxW = Math.min(w - 80, textMetrics.width + 56);
      const boxH = Math.max(46, effectiveSubFontSize + 22);

      // Customizable Position X & Y
      let boxX = (w - boxW) / 2 + subPosX;
      boxX = Math.max(40, Math.min(w - boxW - 40, boxX));
      let boxY = Math.max(40, Math.min(h - boxH - 40, subPosY));

      currentSubBox = { x: boxX, y: boxY, w: boxW, h: boxH, subId: currentSub.id };

      // DYNAMIC WORD-BY-WORD HIGHLIGHT & SPRING BOUNCE (CapCut TikTok / Karaoke Style)
      const words = subText.trim().split(/\s+/);
      let activeWordIdx = 0;
      let activeBounce = 1.0;
      if (currentSub.words && Array.isArray(currentSub.words) && currentSub.words.length === words.length) {
        // High-precision per-word timestamp alignment from speech-to-text / transcription
        const foundIdx = currentSub.words.findIndex(w => {
          const ws = (w.startSec !== undefined ? w.startSec : (w.start !== undefined ? w.start : currentSub.startSec));
          const we = (w.endSec !== undefined ? w.endSec : (w.end !== undefined ? w.end : currentSub.endSec));
          return timeSec >= ws && timeSec <= we;
        });
        if (foundIdx !== -1) {
          activeWordIdx = foundIdx;
          const wObj = currentSub.words[foundIdx];
          const ws = (wObj.startSec !== undefined ? wObj.startSec : (wObj.start !== undefined ? wObj.start : currentSub.startSec));
          const we = (wObj.endSec !== undefined ? wObj.endSec : (wObj.end !== undefined ? wObj.end : currentSub.endSec));
          const wDur = Math.max(0.05, we - ws);
          const wNorm = Math.max(0, Math.min(1, (timeSec - ws) / wDur));
          activeBounce = (wNorm < 0.35) ? (1.0 + Math.sin(wNorm / 0.35 * Math.PI) * 0.18) : 1.0;
        } else {
          // If between words or near boundary, find closest past word
          let closestIdx = 0;
          let minDiff = Infinity;
          currentSub.words.forEach((w, idx) => {
            const ws = (w.startSec !== undefined ? w.startSec : (w.start !== undefined ? w.start : currentSub.startSec));
            if (timeSec >= ws && (timeSec - ws) < minDiff) {
              minDiff = timeSec - ws;
              closestIdx = idx;
            }
          });
          activeWordIdx = closestIdx;
          activeBounce = 1.0;
        }
      } else {
        // High-fidelity fallback: Proportional distribution across segment duration
        const subDuration = Math.max(0.2, currentSub.endSec - currentSub.startSec);
        const subElapsed = Math.max(0, Math.min(subDuration, timeSec - currentSub.startSec));
        const subProgress = subElapsed / subDuration;
        activeWordIdx = Math.min(words.length - 1, Math.floor(subProgress * words.length));
        const activeWordNorm = (subProgress * words.length) - activeWordIdx;
        activeBounce = (activeWordNorm < 0.32) ? (1.0 + Math.sin(activeWordNorm / 0.32 * Math.PI) * 0.16) : 1.0;
      }

      const spaceW = ctx.measureText(' ').width;
      let wordMetricsArr = words.map(w => ({ text: w, width: ctx.measureText(w).width }));
      let totalTextW = wordMetricsArr.reduce((acc, m) => acc + m.width, 0) + spaceW * (words.length - 1);

      if (subtitleStyle === 'tiktok') {
        // TIKTOK CLEAN OUTLINE STYLE (No background box, yellow text with thick black stroke + Word Bounce)
        let curWordX = (boxX + boxW / 2) - (totalTextW / 2);
        const centerY = boxY + boxH / 2;

        words.forEach((wrd, wIdx) => {
          const wWidth = wordMetricsArr[wIdx].width;
          const isAct = (wIdx === activeWordIdx);
          const isPast = (wIdx < activeWordIdx);

          ctx.save();
          if (isAct) {
            ctx.translate(curWordX + wWidth / 2, centerY);
            ctx.scale(activeBounce, activeBounce);
            ctx.translate(-(curWordX + wWidth / 2), -centerY);
          }

          ctx.shadowColor = isAct ? 'rgba(0, 240, 255, 0.85)' : 'rgba(0, 0, 0, 0.9)';
          ctx.shadowBlur = isAct ? 16 : 10;
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = isAct ? 6 : 5;
          ctx.strokeText(wrd, curWordX + wWidth / 2, centerY);

          ctx.fillStyle = isAct ? '#00F0FF' : (isPast ? '#FDE047' : '#FFFFFF');
          ctx.fillText(wrd, curWordX + wWidth / 2, centerY);
          ctx.restore();

          curWordX += wWidth + spaceW;
        });
      } else if (subtitleStyle === 'breaking') {
        // BREAKING NEWS RECTANGLE BANNER STYLE
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = 18;
        ctx.fillStyle = 'rgba(225, 29, 72, 0.94)';
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 2.0;
        ctx.strokeRect(boxX, boxY, boxW, boxH);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(subText, boxX + boxW / 2, boxY + boxH / 2);
      } else if (subtitleStyle === 'karaoke') {
        // KARAOKE NEON GLOW STYLE (Glowing rounded card + Word-by-word karaoke filling)
        ctx.shadowColor = '#FF6B00';
        ctx.shadowBlur = 22;
        ctx.fillStyle = 'rgba(8, 14, 28, 0.95)';
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 12);
        ctx.fill();
        ctx.strokeStyle = '#FF6B00';
        ctx.lineWidth = 2.0;
        ctx.stroke();

        let curWordX = (boxX + boxW / 2) - (totalTextW / 2);
        const centerY = boxY + boxH / 2;

        words.forEach((wrd, wIdx) => {
          const wWidth = wordMetricsArr[wIdx].width;
          const isAct = (wIdx === activeWordIdx);
          const isPast = (wIdx < activeWordIdx);

          ctx.save();
          if (isAct) {
            ctx.translate(curWordX + wWidth / 2, centerY);
            ctx.scale(activeBounce, activeBounce);
            ctx.translate(-(curWordX + wWidth / 2), -centerY);
            ctx.shadowColor = '#FFB703';
            ctx.shadowBlur = 16;
            ctx.fillStyle = '#FFB703';
          } else if (isPast) {
            ctx.fillStyle = '#F59E0B';
          } else {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
          }
          ctx.fillText(wrd, curWordX + wWidth / 2, centerY);
          ctx.restore();

          curWordX += wWidth + spaceW;
        });
      } else {
        // GLASSMORPHIC CAPSULE BOX (Default VTV style)
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = 18;
        ctx.fillStyle = 'rgba(8, 14, 28, 0.92)';
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 10);
        ctx.fill();
        ctx.strokeStyle = isDraggingSubtitle || isHoveringSubtitle ? '#38BDF8' : 'rgba(255, 107, 0, 0.6)';
        ctx.lineWidth = isDraggingSubtitle || isHoveringSubtitle ? 2.5 : 1.5;
        ctx.stroke();

        ctx.fillStyle = '#FF6B00';
        ctx.fillRect(boxX + 12, boxY + (boxH - 14) / 2, 4, 14);

        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(subText, boxX + boxW / 2 + 2, boxY + boxH / 2);
      }

      // Interactive Drag Overlay indicator
      if (isHoveringSubtitle || isDraggingSubtitle) {
        ctx.strokeStyle = '#38BDF8';
        ctx.setLineDash([6, 4]);
        ctx.lineWidth = 1.5;
        ctx.strokeRect(boxX - 3, boxY - 3, boxW + 6, boxH + 6);
        ctx.setLineDash([]);

        ctx.fillStyle = 'rgba(56, 189, 248, 0.95)';
        ctx.beginPath();
        ctx.roundRect(boxX + (boxW - 130) / 2, boxY - 22, 130, 18, 4);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.font = '700 10.5px sans-serif';
        ctx.fillText('✋ Kéo để di chuyển', boxX + boxW / 2, boxY - 13);
      }

      ctx.restore();
    }

    // ----------------------------------------------------
    // BOTTOM TICKER
    // ----------------------------------------------------
    function drawScrollingTicker(y, height, text, speed, timeSec) {
      const w = canvas.width;
      ctx.save();

      const bgGrad = ctx.createLinearGradient(0, y, w, y);
      bgGrad.addColorStop(0, 'rgba(8, 12, 24, 0.96)');
      bgGrad.addColorStop(1, 'rgba(15, 23, 42, 0.98)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, y, w, height);

      // Top Orange Accent Line
      ctx.fillStyle = '#FF6B00';
      ctx.fillRect(0, y, w, 2.5);

      const badgeW = 180;
      ctx.fillStyle = '#FF6B00';
      ctx.fillRect(0, y, badgeW, height);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 15px "${currentSelectedFont}", "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tickerBadgeText || '● TALK11 NEWS', badgeW / 2, y + (height / 2));

      ctx.save();
      ctx.beginPath();
      ctx.rect(badgeW + 10, y, w - badgeW - 10, height);
      ctx.clip();

      ctx.font = `700 20px "${currentSelectedFont}", "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';

      const fullText = (text || '') + '     ★     ' + (text || '') + '     ★     ';
      const textWidth = ctx.measureText(fullText).width;
      const t = (typeof timeSec === 'number') ? timeSec : previewCurrentSec;
      const scrollSpeedPx = (speed || 3.2) * 60 * (tickerSpeedMultiplier || 1.0); // 192px/giây trôi mượt mà tuyệt đối độc lập framerate
      const halfW = Math.max(1, textWidth / 2);
      const offset = (t * scrollSpeedPx) % halfW;

      ctx.fillText(fullText, badgeW + 15 - offset, y + (height / 2));
      ctx.restore();

      ctx.restore();
    }

    // ----------------------------------------------------
    // TALK11 STUDENT NEWS 9:16 VERTICAL STUDIO RENDERER
    // Chuẩn Talk11 Student News (Khung trên: Slide hình ảnh • Khung dưới: Video học viên • Nền hoàn chỉnh 9x16)
    // ----------------------------------------------------
    function renderVertical9x16(ctx, w, h, timeSec) {
      window.currentTvScreenBounds = null; // Tắt hoàn toàn 3D TV gizmo trong chế độ dọc 9:16
      window.currentStudentScreenBounds = { x: 50, y: 1025, w: 981, h: 561, centerX: 540, centerY: 1305 };

      // 1. Base Studio Background
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, '#0F172A');
      bgGrad.addColorStop(0.5, '#0B0F19');
      bgGrad.addColorStop(1, '#050811');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      if (customStudioBgImg && (customStudioBgImg._loaded || (customStudioBgImg.complete && customStudioBgImg.naturalWidth > 0))) {
        ctx.save();
        ctx.filter = 'blur(10px) brightness(0.6)';
        ctx.drawImage(customStudioBgImg, 0, 0, w, h);
        ctx.restore();
      }

      // 2. KHUNG TRÊN (Upper Frame: Slide / Hình ảnh minh họa bài nói)
      // Tọa độ cửa sổ: x = 50, y = 280, w = 981, h = 561 (Lỗ trong suốt: x=60..1019, y=290..829 -> tỷ lệ chuẩn 16:9 960x540)
      // Quy chuẩn: "ảnh ở khung trên, không cần thêm tv vào khung trên nữa mà cho thẳng ảnh vào luôn" - "không cần bo viền"
      const upperX = 50;
      const upperY = 280;
      const upperW = 981;
      const upperH = 561;

      let activeSlide = null;
      let activeSlideIdx = -1;
      for (let i = 0; i < mediaSlots.length; i++) {
        const it = mediaSlots[i];
        if (timeSec >= it.startSec && timeSec < it.endSec) {
          activeSlide = it;
          activeSlideIdx = i;
          break;
        }
      }
      if (!activeSlide && mediaSlots.length > 0) {
        if (timeSec < mediaSlots[0].startSec) {
          activeSlide = mediaSlots[0];
          activeSlideIdx = 0;
        } else {
          activeSlide = mediaSlots[mediaSlots.length - 1];
          activeSlideIdx = mediaSlots.length - 1;
        }
      }

      if (activeSlide && activeSlide.mediaElement) {
        const el = activeSlide.mediaElement;
        if (activeSlide.mediaType === 'video') {
          const vid = el;
          if (isTimelinePlaying || isRecording) {
            if (vid.paused) {
              vid.muted = true;
              vid.playsInline = true;
              vid.loop = true;
              vid.play().catch(() => {});
            }
          } else {
            if (!vid.paused) vid.pause();
            const slotOffset = Math.max(0, timeSec - activeSlide.startSec);
            const targetVidT = slotOffset % (vid.duration || 10);
            if (Math.abs(vid.currentTime - targetVidT) > 0.4) {
              try { vid.currentTime = targetVidT; } catch(eVid) {}
            }
          }
        }
        drawCoverMedia(ctx, el, upperX, upperY, upperW, upperH);
      } else {
        // Fallback chủ đề thời sự khi chưa thêm slide
        const fallbackTopic = imgTopicBreaking || imgDocReport || imgHistoryGold || imgStudioCyber;
        if (fallbackTopic && (fallbackTopic._loaded || (fallbackTopic.complete && fallbackTopic.naturalWidth > 0))) {
          drawCoverMedia(ctx, fallbackTopic, upperX, upperY, upperW, upperH);
        } else {
          ctx.save();
          const slideGrad = ctx.createLinearGradient(upperX, upperY, upperX + upperW, upperY + upperH);
          slideGrad.addColorStop(0, '#1E293B');
          slideGrad.addColorStop(1, '#0F172A');
          ctx.fillStyle = slideGrad;
          ctx.fillRect(upperX, upperY, upperW, upperH);
          ctx.fillStyle = '#FF6B00';
          ctx.font = `900 24px "${currentSelectedFont}", "Be Vietnam Pro", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          drawDynamicTvStandby(ctx, upperX, upperY, upperW, upperH, timeSec);
          ctx.restore();
        }
      }

      // 3. KHUNG DƯỚI (Lower Frame: Video học viên thời sự)
      // Tọa độ cửa sổ: x = 50, y = 1025, w = 981, h = 561 (Lỗ trong suốt: x=60..1019, y=1035..1574 -> tỷ lệ chuẩn 16:9 960x540)
      // Quy chuẩn: "chỉ cần đưa video của bé xuống cuối cùng là được. và video của bé sẽ nằm ở khung dưới" - "không cần bo viền"
      const lowerX = 50;
      const lowerY = 1025;
      const lowerW = 981;
      const lowerH = 561;
      const stOffX = (typeof studentPosX === 'number') ? (studentPosX - 960) : 0;
      const stOffY = (typeof studentPosY === 'number') ? (studentPosY - 640) : 0;
      const stScale = (typeof studentScale === 'number') ? studentScale : 1.0;

      if (enableStudentVideo && studentVideoElem) {
        if (studentVideoElem.readyState >= 2 || (studentVideoElem.complete && studentVideoElem.naturalWidth > 0)) {
          if (studentChromaEnabled && studentChromaMode !== 'room') {
            let processedCanvas = null;
            if (window.studentCustomCutoutImg && (window.studentCustomCutoutImg._loaded || (window.studentCustomCutoutImg.complete && window.studentCustomCutoutImg.naturalWidth > 0))) {
              processedCanvas = window.studentCustomCutoutImg;
            } else if (!studentVideoElem.seeking) {
              processedCanvas = processStudentChromaKey();
            }
            if (!processedCanvas && hasValidStudentCachedFrame && lastValidStudentFrameCanvas.width > 0) {
              processedCanvas = lastValidStudentFrameCanvas;
            }
            if (processedCanvas) {
              // Nền trường quay ảo sau lưng nhân vật trong khung dưới
              if (imgStudioCyber && (imgStudioCyber._loaded || (imgStudioCyber.complete && imgStudioCyber.naturalWidth > 0))) {
                drawCoverMedia(ctx, imgStudioCyber, lowerX, lowerY, lowerW, lowerH);
              } else {
                ctx.fillStyle = '#1A1D24';
                ctx.fillRect(lowerX, lowerY, lowerW, lowerH);
              }
              drawCoverMedia(ctx, processedCanvas, lowerX, lowerY, lowerW, lowerH, stScale, stOffX, stOffY);
            } else {
              drawCoverMedia(ctx, studentVideoElem, lowerX, lowerY, lowerW, lowerH, stScale, stOffX, stOffY);
            }
          } else {
            // Chế độ video mộc / phòng thật: Phát trực tiếp vào khung dưới
            drawCoverMedia(ctx, studentVideoElem, lowerX, lowerY, lowerW, lowerH, stScale, stOffX, stOffY);
          }
        }
      } else {
        ctx.save();
        const stGrad = ctx.createLinearGradient(lowerX, lowerY, lowerX + lowerW, lowerY + lowerH);
        stGrad.addColorStop(0, '#111827');
        stGrad.addColorStop(1, '#1F2937');
        ctx.fillStyle = stGrad;
        ctx.fillRect(lowerX, lowerY, lowerW, lowerH);
        ctx.fillStyle = '#FF6B00';
        ctx.font = `900 24px "${currentSelectedFont}", "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('📹 VIDEO BTV NHÍ (KHUNG DƯỚI)', lowerX + lowerW / 2, lowerY + lowerH / 2 - 16);
        ctx.font = `700 16px "${currentSelectedFont}", "Be Vietnam Pro", sans-serif`;
        ctx.fillStyle = '#94A3B8';
        ctx.fillText('(Tải lên video của bé để bắt đầu)', lowerX + lowerW / 2, lowerY + lowerH / 2 + 18);
        ctx.restore();
      }

      // 4. LỚP KHUNG HOÀN CHỈNH 9:16 (Master Overlay Frame - TALK11 Student News)
      // Che toàn bộ mép viền, tạo viền cam sắc nét, header TALK11, thanh phân cách giữa và chân khung
      if (imgVerticalFrame9x16 && (imgVerticalFrame9x16._loaded || (imgVerticalFrame9x16.complete && imgVerticalFrame9x16.naturalWidth > 0))) {
        ctx.drawImage(imgVerticalFrame9x16, 0, 0, w, h);
      }

      // 5. TIÊU ĐỀ BÀI NÓI / CHỦ ĐỀ THỜI SỰ (Thanh phân cách giữa y ~ 928)
      const effectiveVideoTitle = (document.getElementById('inputVideoTitle')?.value || 
                                   document.getElementById('wizVideoTopic')?.value || 
                                   document.getElementById('inputInspectorTopicTitle')?.value || '').trim();
      if (effectiveVideoTitle) {
        ctx.save();
        ctx.font = `900 20px "${currentSelectedFont}", "Be Vietnam Pro", sans-serif`;
        ctx.fillStyle = '#FFB703';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = 6;
        let titleStr = effectiveVideoTitle.toUpperCase();
        while (ctx.measureText(titleStr).width > 480 && titleStr.length > 5) {
          titleStr = titleStr.substring(0, titleStr.length - 2) + '…';
        }
        ctx.fillText(titleStr, 420, 928);
        ctx.restore();
      }

      // 6. THANH PHỤ ĐỀ (Subtitle Bar: y = 1615..1778, tâm y ~ 1696)
      if (showSubtitles) {
        let currentSub = null;
        for (let i = 0; i < subtitlesList.length; i++) {
          const s = subtitlesList[i];
          if (!s.hidden && timeSec >= s.startSec && timeSec < s.endSec && s.text && s.text.trim()) {
            currentSub = s;
            break;
          }
        }
        if (currentSub) {
          const subText = currentSub.text.trim();
          ctx.save();
          let fontSize = 34;
          ctx.font = `900 ${fontSize}px "${currentSelectedFont}", "Be Vietnam Pro", sans-serif`;
          let textW = ctx.measureText(subText).width;
          const maxSubW = 880;
          if (textW > maxSubW) {
            fontSize = Math.max(20, Math.floor(fontSize * (maxSubW / textW)));
            ctx.font = `900 ${fontSize}px "${currentSelectedFont}", "Be Vietnam Pro", sans-serif`;
          }
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const subCenterX = w / 2;
          const subCenterY = 1696;

          ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
          ctx.shadowBlur = 10;
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 4;
          ctx.strokeText(subText, subCenterX, subCenterY);

          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(subText, subCenterX, subCenterY);
          ctx.restore();
        }
      }

      // 7. GIZMO / SELECTION OUTLINE IN PREVIEW MODE
      const isExportingRecording = (typeof mediaRecorder !== 'undefined' && mediaRecorder && mediaRecorder.state === 'recording');
      if (!isExportingRecording) {
        if (selectedCanvasObject === 'student' || studentHovered) {
          ctx.save();
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 2.0;
          ctx.setLineDash([6, 4]);
          ctx.strokeRect(lowerX, lowerY, lowerW, lowerH);
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(14, 165, 233, 0.92)';
          ctx.font = '700 12px sans-serif';
          const tagText = '📹 VIDEO BTV NHÍ (KHUNG DƯỚI)';
          const tagW = ctx.measureText(tagText).width + 16;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(lowerX + lowerW / 2 - tagW / 2, lowerY - 24, tagW, 20, 4);
          else ctx.rect(lowerX + lowerW / 2 - tagW / 2, lowerY - 24, tagW, 20);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(tagText, lowerX + lowerW / 2, lowerY - 14);
          ctx.restore();
        }
      }

      // 8. BRUSH CURSOR FOR AI MATTING TOOL
      if (canvasHoverScreenX >= 0 && canvasHoverScreenY >= 0 && (aiMattingTool === 'brush_keep' || aiMattingTool === 'brush_remove')) {
        ctx.save();
        const isKeep = (aiMattingTool === 'brush_keep');
        ctx.strokeStyle = isKeep ? '#10B981' : '#EF4444';
        ctx.fillStyle = isKeep ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(canvasHoverScreenX, canvasHoverScreenY, aiMattingBrushSize * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(canvasHoverScreenX, canvasHoverScreenY, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // ----------------------------------------------------
    // MAIN RENDER FUNCTION (ORANGE NEON STUDIO THEME)

    function render(timeSecOverride) {
      const activeElement = document.activeElement;
      const inputType = activeElement && activeElement.tagName === 'INPUT' ? activeElement.type : '';
      const isEditingInput = inputType === 'range' || inputType === 'text' || inputType === 'number' ||
        inputType === 'search' || inputType === 'url' || inputType === 'email' || inputType === 'color' ||
        (activeElement && (activeElement.tagName === 'TEXTAREA' || activeElement.isContentEditable));
      const isManipulatingCanvas = isDraggingStudent || isResizingStudent || isDraggingSubtitle ||
        isPaintingMatteBrush || isDraggingTv || isResizingTv;

      if (!isRecording && (isEditingInput || isManipulatingCanvas)) {
        requestPreviewRender(timeSecOverride);
        return;
      }

      renderNow(timeSecOverride);
    }

    let previewRenderRequested = false;
    let requestedPreviewRenderTime = null;
    function requestPreviewRender(timeSecOverride) {
      requestedPreviewRenderTime = (typeof timeSecOverride === 'number') ? timeSecOverride : previewCurrentSec;
      previewRenderRequested = true;
    }
    window.requestPreviewRender = requestPreviewRender;

    function renderNow(timeSecOverride) {
      previewRenderRequested = false;
      requestedPreviewRenderTime = null;
      const w = canvas.width;
      const h = canvas.height;
      ctx.setTransform(1, 0, 0, 1, 0, 0); // Reset transform matrix to normal 1:1

      const timeSec = (typeof timeSecOverride === 'number') ? timeSecOverride : previewCurrentSec;

      // PREVIEW & EXPORT BACKGROUND HANDLING
      const isExportingRecording = (typeof mediaRecorder !== 'undefined' && mediaRecorder && mediaRecorder.state === 'recording');
      const effMode = isExportingRecording ? selectedExportMode : (aiMattingPreviewMode || 'studio');
      const isStudioThemeAllowed = (effMode === 'full' || effMode === 'studio');

      if (effMode === 'transparent_webm' || (!isExportingRecording && aiMattingPreviewMode === 'checkerboard')) {
        if (!isExportingRecording && aiMattingPreviewMode === 'checkerboard') {
          // VFX Checkerboard background (Chuẩn VFX Photoshop / CapCut / Concat như ảnh 2 & 4)
          const chkSize = 24;
          for (let cy = 0; cy < h; cy += chkSize) {
            for (let cx = 0; cx < w; cx += chkSize) {
              ctx.fillStyle = ((Math.floor(cx / chkSize) + Math.floor(cy / chkSize)) % 2 === 0) ? '#CBD5E1' : '#FFFFFF';
              ctx.fillRect(cx, cy, chkSize, chkSize);
            }
          }
        } else {
          ctx.clearRect(0, 0, w, h);
        }
      } else if (effMode === 'alpha_matte') {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, w, h);
      } else if (effMode === 'greenscreen') {
        ctx.fillStyle = '#00FF00';
        ctx.fillRect(0, 0, w, h);
      }
      const time = timeSec * 1.2;

      // 100% STATIC BACKGROUND (ĐỨNG IM TUYỆT ĐỐI THEO YÊU CẦU NGƯỜI DÙNG)
      // Chỉ khi người dùng chủ động tích chọn BẬT 3D và chọn góc quay khác static, và slider > 0 mới cho phép lia máy
      const isMotionExplicitlyOn = (typeof window.is3DMotionEnabled !== 'undefined' && !!window.is3DMotionEnabled) &&
                                   (typeof cameraAnglePreset !== 'undefined' && cameraAnglePreset !== 'static') &&
                                   (parseFloat(sliderCamDrift?.value || 0) > 0 || parseFloat(sliderTvMotion?.value || 0) > 0);
      const isStaticMode = !isMotionExplicitlyOn;

      const camDriftIntensity = isStaticMode ? 0 : (parseFloat(sliderCamDrift?.value || 0) / 100);
      const tvMotionIntensity = isStaticMode ? 0 : (parseFloat(sliderTvMotion?.value || 0) / 100);

      // 3D Camera drift motion (100% static in 2D mode - ĐỨNG IM HOÀN TOÀN)
      const camX = (isStaticMode || camDriftIntensity <= 0) ? 0 : (Math.sin(time * 0.5) * 14 * camDriftIntensity);
      const camY = (isStaticMode || camDriftIntensity <= 0) ? 0 : (Math.cos(time * 0.4) * 8 * camDriftIntensity);
      const camZoom = (isStaticMode || camDriftIntensity <= 0) ? 1.0 : (1.0 + Math.sin(time * 0.25) * 0.015 * camDriftIntensity);

      ctx.save();
      try {
        // 9:16 VERTICAL STUDENT NEWS STUDIO MODE (Chuẩn TALK11 Student News TikTok/Reels)
        if (selectedAspectRatio === '9:16') {
          renderVertical9x16(ctx, w, h, timeSec);
          ctx.restore();
          return;
        }

        if (!isStaticMode && (camX !== 0 || camY !== 0 || camZoom !== 1.0)) {
          ctx.translate(w / 2 + camX, h / 2 + camY);
          ctx.scale(camZoom, camZoom);
          ctx.translate(-w / 2, -h / 2);
        }

      let tvX = 50;
      let tvY = 85;
      let tvW = 1152;
      let tvH = 648;
      let showTvScreen = (selectedTvLayoutMode !== 'hide_tv');

      // 1. Draw Studio Background according to selected theme (Only when in normal studio mode)
      if (isStudioThemeAllowed) {
        if (selectedStudioTheme === 'talk11_talkshow') {
        // TALKSHOW SOLO BÀN TRUNG TÂM (CẬN CẢNH • 1 VỊ TRÍ MC • KHÔNG CẦN MÀN HÌNH)
        if (imgStudioTalkshow && (imgStudioTalkshow._loaded || (imgStudioTalkshow.complete && imgStudioTalkshow.naturalWidth > 0))) {
          ctx.drawImage(imgStudioTalkshow, 0, 0, w, h);
        } else {
          const bgGrad = ctx.createLinearGradient(0, 0, w, h);
          bgGrad.addColorStop(0, '#FFFFFF');
          bgGrad.addColorStop(0.35, '#FFF7ED');
          bgGrad.addColorStop(1, '#FED7AA');
          ctx.fillStyle = bgGrad;
          ctx.fillRect(0, 0, w, h);
        }
      } else if (selectedStudioTheme === 'talk11_classroom') {
        // LỚP HỌC ONLINE GIAO DIỆN GOOGLE MEET (BTV NHÍ LÀM GIÁO VIÊN GIẢNG BÀI)
        if (imgStudioClassroom && (imgStudioClassroom._loaded || (imgStudioClassroom.complete && imgStudioClassroom.naturalWidth > 0))) {
          ctx.drawImage(imgStudioClassroom, 0, 0, w, h);
        } else {
          const bgGrad = ctx.createLinearGradient(0, 0, w, h);
          bgGrad.addColorStop(0, '#202124');
          bgGrad.addColorStop(1, '#121212');
          ctx.fillStyle = bgGrad;
          ctx.fillRect(0, 0, w, h);
        }
      } else if (selectedStudioTheme === 'talk11_livestream') {
        // KHUNG LIVESTREAM TALK11 STUDENT NEWS CHÍNH DIỆN (CAM SÁNG & TRẮNG THẬT)
        if (imgStudioLivestream && (imgStudioLivestream._loaded || (imgStudioLivestream.complete && imgStudioLivestream.naturalWidth > 0))) {
          ctx.drawImage(imgStudioLivestream, 0, 0, w, h);
        } else {
          const bgGrad = ctx.createLinearGradient(0, 0, w, h);
          bgGrad.addColorStop(0, '#FFFFFF');
          bgGrad.addColorStop(0.35, '#FFF7ED');
          bgGrad.addColorStop(1, '#FED7AA');
          ctx.fillStyle = bgGrad;
          ctx.fillRect(0, 0, w, h);
        }

        // ĐÈN LED CHUYỂN ĐỘNG & ĐỒNG HỒ LIVE TRÊN KHUNG STREAM (Chỉ khi bật 3D motion)
        if (!isStaticMode) drawLivestreamDynamicGlow(w, h, timeSec);
      } else if (selectedStudioTheme === 'white_orange_anchor') {
        // TRƯỜNG QUAY THỜI SỰ TRỰC DIỆN: BÀN BTV BÊN TRÁI, MÀN HÌNH TV BÊN PHẢI (CAM SÁNG & TRẮNG)
        if (imgStudioAnchor && (imgStudioAnchor._loaded || (imgStudioAnchor.complete && imgStudioAnchor.naturalWidth > 0))) {
          ctx.drawImage(imgStudioAnchor, 0, 0, w, h);
        } else {
          const bgGrad = ctx.createLinearGradient(0, 0, w, h);
          bgGrad.addColorStop(0, '#FFFFFF');
          bgGrad.addColorStop(1, '#E2E8F0');
          ctx.fillStyle = bgGrad;
          ctx.fillRect(0, 0, w, h);
        }

        // ĐÈN LED DI CHUYỂN & NHÁY TRỰC TIẾP TRÊN TRƯỜNG QUAY (Chỉ khi bật 3D motion)
        if (!isStaticMode) drawWhiteOrangeStudioDynamicLEDs(w, h, timeSec);
      } else {
        // HẦM NEON CYBER 3D
        if (imgStudioCyber && (imgStudioCyber._loaded || (imgStudioCyber.complete && imgStudioCyber.naturalWidth > 0))) {
          ctx.save();
          // Shift purple hue to Talk11 Neon Orange (~95deg rotation)
          ctx.filter = 'hue-rotate(95deg) saturate(1.4) brightness(1.04)';
          ctx.drawImage(imgStudioCyber, 0, 0, w, h);
          ctx.restore();

          // Overlay glowing orange ambient glow
          const orangeAmbient = ctx.createRadialGradient(w / 2, h / 2 - 80, 100, w / 2, h / 2, w / 1.1);
          orangeAmbient.addColorStop(0, 'rgba(255, 107, 0, 0.18)');
          orangeAmbient.addColorStop(0.5, 'rgba(255, 140, 0, 0.08)');
          orangeAmbient.addColorStop(1, 'rgba(6, 11, 24, 0.25)');
          ctx.fillStyle = orangeAmbient;
          ctx.fillRect(0, 0, w, h);
        } else {
          const bgGrad = ctx.createRadialGradient(w/2, h/2, 100, w/2, h/2, w/1.2);
          bgGrad.addColorStop(0, '#2A1406');
          bgGrad.addColorStop(1, '#060913');
          ctx.fillStyle = bgGrad;
          ctx.fillRect(0, 0, w, h);
        }

        // 2. Draw 12 Wall Gallery Screens on Left & Right Walls
        drawWallGalleryScreens(timeSec);

        // 3. Glowing Orange Fireflies / Floating Light Particles (Chỉ vẽ khi bật chuyển động 3D, đứng im khi tĩnh)
        if (!isStaticMode) {
          updateAndDrawNeonParticles(w, h, time, timeSec);
        }
      }

      // HẠT SƯƠNG NHỎ LI TI BAY LÊN SINH ĐỘNG (TOÀN TRƯỜNG QUAY TRỪ GOOGLE MEET - Chỉ vẽ khi bật chuyển động 3D)
      if (selectedStudioTheme !== 'talk11_classroom' && !isStaticMode) {
        updateAndDrawDewParticles(w, h, time, timeSec);
      }

      // 4. TV Frame & Dynamic Media Screen (Thu nhỏ 1 cỡ chuẩn 16:9: 1152 × 648)
      tvX = 50;
      tvY = 85;
      tvW = 1152;
      tvH = 648;
      showTvScreen = (selectedTvLayoutMode !== 'hide_tv');

      if (selectedStudioTheme === 'talk11_talkshow') {
        // Talkshow Solo cận cảnh: Không cần màn hình TV che bối cảnh bàn dẫn và logo Talk11
        showTvScreen = false;
        tvW = 0;
        tvH = 0;
      } else if (selectedStudioTheme === 'talk11_classroom') {
        // Khớp chuẩn 100% khung ghim bài giảng Google Meet lớn 16:9 bên trái (1 khung to, 1 khung nhỏ người nói)
        tvX = 45;
        tvY = 110;
        tvW = 1422;
        tvH = 800;
      } else if (selectedStudioTheme === 'talk11_livestream') {
        // Khớp 100% khung màn hình livestream sắc nét bên trái (Cam Sáng & Trắng Thật)
        tvX = 88;
        tvY = 252;
        tvW = 970;
        tvH = 574;
      } else if (selectedStudioTheme === 'white_orange_anchor') {
        // Khớp chuẩn 100% màn hình TV 16:9 bo tròn thanh lịch (1152 x 648)
        tvX = 102;
        tvY = 130;
        tvW = 1152;
        tvH = 648;
      } else if (selectedTvLayoutMode === 'center_stage') {
        tvX = 384;
        tvY = 85;
        tvW = 1152;
        tvH = 648;
      }

      if (selectedTvScale && selectedTvScale !== 1.0) {
        const origW = tvW;
        const origH = tvH;
        tvW = Math.round(tvW * selectedTvScale);
        tvH = Math.round(tvH * selectedTvScale);
        tvX = Math.round(tvX - (tvW - origW) / 2);
        tvY = Math.round(tvY - (tvH - origH) / 2);
      }

      // CANVA / CAPCUT MAGIC TRANSFORM: Áp dụng tùy biến kéo thả di chuyển & co giãn TV tự do
      if (typeof tvCustomScale === 'number' && tvCustomScale !== 1.0) {
        const origW = tvW;
        const origH = tvH;
        tvW = Math.round(tvW * tvCustomScale);
        tvH = Math.round(tvH * tvCustomScale);
        tvX = Math.round(tvX - (tvW - origW) / 2);
        tvY = Math.round(tvY - (tvH - origH) / 2);
      }
      if (typeof tvCustomOffsetX === 'number') tvX += tvCustomOffsetX;
      if (typeof tvCustomOffsetY === 'number') tvY += tvCustomOffsetY;

      // Lưu lại tọa độ khung TV phục vụ chuột kéo thả & bắt tương tác
      window.currentTvScreenBounds = (showTvScreen && tvW > 0 && tvH > 0) ? {
        x: tvX,
        y: tvY,
        w: tvW,
        h: tvH,
        centerX: tvX + tvW / 2,
        centerY: tvY + tvH / 2
      } : null;

      if (showTvScreen && tvW > 0 && tvH > 0) {
        if (selectedStudioTheme === 'talk11_classroom') {
          // Viền khung ghim bài giảng chuẩn giao diện Google Meet
          ctx.save();
          ctx.strokeStyle = '#3C4043';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.roundRect(tvX, tvY, tvW, tvH, 16);
          ctx.stroke();
          ctx.restore();

          // Draw Dynamic TV Media Screen
          drawStudioTvScreen(tvX, tvY, tvW, tvH, timeSec, tvMotionIntensity);

          // Nhãn Google Meet Pinned Presentation ở góc trên khung
          ctx.save();
          ctx.fillStyle = 'rgba(25, 26, 29, 0.88)';
          ctx.beginPath();
          ctx.roundRect(tvX + 16, tvY + 16, 280, 30, 8);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 107, 0, 0.7)';
          ctx.lineWidth = 1.2;
          ctx.stroke();

          ctx.fillStyle = '#FFFFFF';
          ctx.font = `800 12px "${currentSelectedFont}", "Be Vietnam Pro", Arial, sans-serif`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText('📌 ĐANG GHIM BÀI THUYẾT TRÌNH', tvX + 28, tvY + 31);

          // Unpin & Fullscreen badges at top right
          ctx.fillStyle = 'rgba(25, 26, 29, 0.88)';
          ctx.beginPath();
          ctx.roundRect(tvX + tvW - 85, tvY + 16, 68, 30, 8);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
          ctx.stroke();
          ctx.fillStyle = '#E8EAED';
          ctx.font = `700 12px "${currentSelectedFont}", "Be Vietnam Pro", Arial, sans-serif`;
          ctx.fillText('📌  ⛶', tvX + tvW - 74, tvY + 31);
          ctx.restore();
        } else if (selectedStudioTheme === 'talk11_livestream') {
          // Viền LED Neon quanh khung Livestream Host
          if (showTvBorder && tvBorderWidth > 0 && tvBorderColor !== 'none') {
            const rad = (typeof tvBorderRadius === 'number') ? tvBorderRadius : 20;
            const bColor = tvBorderColor || '#FF6B00';
            const bWidth = (typeof tvBorderWidth === 'number') ? tvBorderWidth : 4;

            ctx.save();
            ctx.strokeStyle = bColor;
            ctx.lineWidth = bWidth + 3.5;
            ctx.shadowColor = bColor;
            ctx.shadowBlur = 24;
            ctx.globalAlpha = 0.75;
            ctx.beginPath();
            ctx.roundRect(tvX, tvY, tvW, tvH, rad);
            ctx.stroke();
            ctx.restore();

            ctx.save();
            ctx.strokeStyle = bColor;
            ctx.lineWidth = bWidth;
            ctx.shadowColor = '#FFFFFF';
            ctx.shadowBlur = 5;
            ctx.beginPath();
            ctx.roundRect(tvX, tvY, tvW, tvH, rad);
            ctx.stroke();
            ctx.restore();
          }

          // Draw Dynamic TV Media Screen
          drawStudioTvScreen(tvX, tvY, tvW, tvH, timeSec, tvMotionIntensity);

          // Nhãn LIVE tinh tế góc trên khung hình
          ctx.save();
          ctx.fillStyle = 'rgba(255, 107, 0, 0.95)';
          ctx.font = `800 12px "${currentSelectedFont}", "Be Vietnam Pro", Arial, sans-serif`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText('🔴 LIVE STREAM • TALK11 STUDENT NEWS', tvX + 18, tvY + 22);
          ctx.restore();
        } else if (selectedStudioTheme === 'white_orange_anchor') {
          // Viền LED phát sáng bo góc mượt mà quanh màn hình TV tường thời sự
          if (showTvBorder && tvBorderWidth > 0 && tvBorderColor !== 'none') {
            const rad = (typeof tvBorderRadius === 'number') ? tvBorderRadius : 14;
            const bColor = tvBorderColor || '#FF6B00';
            const bWidth = (typeof tvBorderWidth === 'number') ? tvBorderWidth : 4;

            ctx.save();
            ctx.strokeStyle = bColor;
            ctx.lineWidth = bWidth + 3.5;
            ctx.shadowColor = bColor;
            ctx.shadowBlur = 24;
            ctx.globalAlpha = 0.75;
            ctx.beginPath();
            ctx.roundRect(tvX, tvY, tvW, tvH, rad);
            ctx.stroke();
            ctx.restore();

            ctx.save();
            ctx.strokeStyle = bColor;
            ctx.lineWidth = bWidth;
            ctx.shadowColor = '#FFFFFF';
            ctx.shadowBlur = 5;
            ctx.beginPath();
            ctx.roundRect(tvX, tvY, tvW, tvH, rad);
            ctx.stroke();
            ctx.restore();
          }

          // Draw Dynamic TV Media Screen
          drawStudioTvScreen(tvX, tvY, tvW, tvH, timeSec, tvMotionIntensity);

          // Nhãn LIVE tinh tế góc trên TV
          ctx.save();
          ctx.fillStyle = 'rgba(255, 107, 0, 0.95)';
          ctx.font = `800 11.5px "${currentSelectedFont}", "Be Vietnam Pro", Arial, sans-serif`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText('🔴 LIVE BROADCAST • TALK11', tvX + 16, tvY + 18);
          ctx.restore();
        } else {
          // Talkshow Solo & Các Theme Khác: Viền LED Neon Rực Rỡ & Nổi Bật (Hoặc Tắt Hoàn Toàn)
          if (showTvBorder && tvBorderWidth > 0 && tvBorderColor !== 'none') {
            const rad = (typeof tvBorderRadius === 'number') ? tvBorderRadius : 14;
            const bColor = tvBorderColor || '#FF6B00';
            const bWidth = (typeof tvBorderWidth === 'number') ? tvBorderWidth : 4;

            // Lớp 1: Neon Aura Glow tỏa sáng rộng rực rỡ
            ctx.save();
            ctx.strokeStyle = bColor;
            ctx.lineWidth = bWidth + 4;
            ctx.shadowColor = bColor;
            ctx.shadowBlur = 26;
            ctx.globalAlpha = 0.8;
            ctx.beginPath();
            ctx.roundRect(tvX, tvY, tvW, tvH, rad);
            ctx.stroke();
            ctx.restore();

            // Lớp 2: Lõi Viền LED Nét Căng & Phát Sáng Sắc Sảo
            ctx.save();
            ctx.strokeStyle = bColor;
            ctx.lineWidth = bWidth;
            ctx.shadowColor = '#FFFFFF';
            ctx.shadowBlur = 6;
            ctx.beginPath();
            ctx.roundRect(tvX, tvY, tvW, tvH, rad);
            ctx.stroke();
            ctx.restore();

            // Lớp 3: Corner Tech Accents (Điểm nhấn góc công nghệ tiệp màu viền)
            const brkLen = Math.min(26, tvW * 0.08);
            ctx.save();
            ctx.strokeStyle = bColor;
            ctx.lineWidth = bWidth + 1.2;
            ctx.shadowColor = bColor;
            ctx.shadowBlur = 8;
            ctx.beginPath();
            // Top-left
            ctx.moveTo(tvX + 6, tvY + 6 + brkLen);
            ctx.lineTo(tvX + 6, tvY + 6);
            ctx.lineTo(tvX + 6 + brkLen, tvY + 6);
            // Top-right
            ctx.moveTo(tvX + tvW - 6 - brkLen, tvY + 6);
            ctx.lineTo(tvX + tvW - 6, tvY + 6);
            ctx.lineTo(tvX + tvW - 6, tvY + 6 + brkLen);
            // Bottom-left
            ctx.moveTo(tvX + 6, tvY + tvH - 6 - brkLen);
            ctx.lineTo(tvX + 6, tvY + tvH - 6);
            ctx.lineTo(tvX + 6 + brkLen, tvY + tvH - 6);
            // Bottom-right
            ctx.moveTo(tvX + tvW - 6 - brkLen, tvY + tvH - 6);
            ctx.lineTo(tvX + tvW - 6, tvY + tvH - 6);
            ctx.lineTo(tvX + tvW - 6, tvY + tvH - 6 - brkLen);
            ctx.stroke();
            ctx.restore();
          }

          // Draw Dynamic TV Media Screen
          drawStudioTvScreen(tvX, tvY, tvW, tvH, timeSec, tvMotionIntensity);
        }
      }
      } // End of isStudioThemeAllowed (Studio Background, Particles, Wall Screens & TV Frame)

      // CANVA / CAPCUT MAGIC TRANSFORM GIZMO CHO TV (Chỉ hiện lúc preview, không vào video xuất)
      const isExportingRecording = (typeof mediaRecorder !== 'undefined' && mediaRecorder && mediaRecorder.state === 'recording');
      if (!isExportingRecording && window.currentTvScreenBounds && (selectedCanvasObject === 'tv' || tvHovered)) {
        ctx.save();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2.0;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(tvX - 2, tvY - 2, tvW + 4, tvH + 4);
        ctx.setLineDash([]);

        // 4 Tay cầm góc (Handles)
        const tvCorners = [
          [tvX - 2, tvY - 2],
          [tvX + tvW + 2, tvY - 2],
          [tvX + tvW + 2, tvY + tvH + 2],
          [tvX - 2, tvY + tvH + 2]
        ];
        tvCorners.forEach(([cx, cy]) => {
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.arc(cx, cy, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });

        // Tag huy hiệu góc trên
        ctx.fillStyle = 'rgba(14, 165, 233, 0.92)';
        ctx.font = '700 11px sans-serif';
        const tagText = '📺 MÀN HÌNH TV (Kéo để di chuyển • Kéo góc để co giãn)';
        const tagW = ctx.measureText(tagText).width + 16;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(tvX + tvW / 2 - tagW / 2, tvY - 26, tagW, 20, 4);
        else ctx.rect(tvX + tvW / 2 - tagW / 2, tvY - 26, tagW, 20);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tagText, tvX + tvW / 2, tvY - 16);
        ctx.restore();
      }

      // ============================================================
      // DRAW STUDENT CHARACTER HOST / ANCHOR (CHROMA KEY & BEAUTY)
      // ============================================================
      drawStudentCharacter(ctx, w, h, timeSec);

      // ============================================================
      // DRAW STUDIO DESK FOREGROUND OVERLAY (BÀN TIỀN CẢNH & CÁC VẬT TRÊN BÀN)
      // Tách riêng cụm bàn, máy tính bảng & mic ra trước mặt bé; ghế ở sau lưng bé!
      // ============================================================
      if (isStudioThemeAllowed && enableDeskForegroundOverlay && (selectedStudioTheme === 'talk11_talkshow' || customDeskOverlayImg)) {
        const deskImg = customDeskOverlayImg || imgDeskOverlay;
        if (deskImg && (deskImg._loaded || (deskImg.complete && deskImg.naturalWidth > 0))) {
          ctx.save();
          const dY = (typeof deskOffsetY === 'number') ? deskOffsetY : 0;
          if (selectedAspectRatio === '9:16') {
            ctx.drawImage(deskImg, (w - 1920) / 2, (h - 1080) / 2 + dY, 1920, 1080);
          } else {
            ctx.drawImage(deskImg, 0, dY, w, h);
          }
          ctx.restore();
        }
      }

      // 5. Headline Banner (Lower-Third) Below or Inside TV Screen (To rõ, Chuẩn VTV/CNN, Không Xếp Lớp)
      if (isStudioThemeAllowed && selectedBannerStyle !== 'hide_banner') {
        const bScale = (typeof selectedBannerScale === 'number' && selectedBannerScale > 0) ? selectedBannerScale : 1.35;
        let bannerX = tvX;
        let bannerY = tvY + tvH + 12;
        let bannerW = tvW;
        let bannerH = Math.round(52 * bScale); // ~70px
        let bannerRadius = Math.round(8 * Math.min(1.4, bScale));

        if (selectedBannerStyle === 'docked_inside') {
          // Gắn liền bên trong chân màn hình TV: cực kỳ bề thế, chuẩn broadcast VTV/CNN, không xếp lớp
          if (showTvScreen && tvW > 0 && tvH > 0) {
            bannerH = Math.max(62, Math.min(Math.round(tvH * 0.20), Math.round(52 * bScale)));
            bannerW = tvW - 28;
            bannerX = tvX + 14;
            bannerY = tvY + tvH - bannerH - 12;
            bannerRadius = 10;
          } else {
            bannerW = Math.min(980, w - 80);
            bannerX = (w - bannerW) / 2;
            bannerH = Math.round(54 * bScale);
            bannerY = (showSubtitles && subPosY > (h * 0.55)) ? Math.min(h - 185, subPosY - bannerH - 12) : (h - 150);
            bannerRadius = 10;
          }
        } else {
          // Nằm dưới màn hình TV (Đã căn chỉnh sạch đẹp, to rõ)
          bannerH = Math.round(54 * bScale);
          bannerRadius = 10;
          if (selectedStudioTheme === 'talk11_talkshow') {
            bannerW = Math.min(980, w - 80);
            bannerX = (w - bannerW) / 2;
            bannerY = (showSubtitles && subPosY > (h * 0.55)) ? Math.min(h - 185, subPosY - bannerH - 12) : (h - 150);
          } else if (selectedStudioTheme === 'talk11_classroom') {
            bannerW = tvW - 36;
            bannerX = tvX + 18;
            bannerY = tvY + tvH - bannerH - 8;
          } else if (selectedStudioTheme === 'talk11_livestream') {
            bannerX = tvX + 14;
            bannerW = tvW - 28;
            bannerY = tvY + tvH + 14;
          } else if (selectedStudioTheme === 'white_orange_anchor') {
            bannerX = tvX + 16;
            bannerW = tvW - 32;
            bannerY = tvY + tvH + 16;
          } else if (!showTvScreen) {
            bannerW = Math.min(980, w - 80);
            bannerX = (w - bannerW) / 2;
            bannerY = (showSubtitles && subPosY > (h * 0.55)) ? Math.min(h - 185, subPosY - bannerH - 12) : (h - 165);
          }
        }

        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.90)';
        ctx.shadowBlur = 20;

        // Khung nền đen kính mờ siêu sang trọng
        ctx.fillStyle = 'rgba(6, 11, 24, 0.94)';
        ctx.beginPath();
        ctx.roundRect(bannerX, bannerY, bannerW, bannerH, bannerRadius);
        ctx.fill();

        // Viền ánh cam neon công nghệ
        ctx.strokeStyle = 'rgba(255, 107, 0, 0.85)';
        ctx.lineWidth = 2.0;
        ctx.stroke();

        // Nẹp highlight trên đỉnh phát sáng đa sắc
        const topHighlightGrad = ctx.createLinearGradient(bannerX, bannerY, bannerX + bannerW, bannerY);
        topHighlightGrad.addColorStop(0, '#FF4500');
        topHighlightGrad.addColorStop(0.5, '#FFB703');
        topHighlightGrad.addColorStop(1, '#FF4500');
        ctx.fillStyle = topHighlightGrad;
        ctx.beginPath();
        ctx.roundRect(bannerX, bannerY, bannerW, 3.5, [bannerRadius, bannerRadius, 0, 0]);
        ctx.fill();

        // Hiển thị Chủ Đề & Tên Của Video (To Rõ, Đậm Nét Truyền Hình)
        const topicVal = (document.getElementById('inputVideoTopic')?.value ?? document.getElementById('wizVideoTopic')?.value ?? (inputVideoTopic ? inputVideoTopic.value : '')).trim();
        const titleVal = (document.getElementById('inputVideoTitle')?.value ?? document.getElementById('wizVideoTitle')?.value ?? (inputVideoTitle ? inputVideoTitle.value : (inputHeadline ? inputHeadline.value : ''))).trim();

        const padX = Math.round(12 * Math.min(1.3, bScale));
        const textCenterY = bannerY + (bannerH / 2);

        if (topicVal) {
          // 1. HUY HIỆU CHỦ ĐỀ TRUYỀN HÌNH (SPECIAL NEWS BADGE STRAP)
          const badgeFontSize = Math.round(Math.min(24, Math.max(17, 16.5 * bScale)));
          ctx.font = `900 ${badgeFontSize}px "${currentSelectedFont}", "Be Vietnam Pro", sans-serif`;
          ctx.textBaseline = 'middle';
          ctx.textAlign = 'left';

          const badgeText = topicVal.toUpperCase();
          const badgeTextW = ctx.measureText(badgeText).width;
          const badgePadH = Math.round(12 * Math.min(1.3, bScale));
          const badgeH = Math.round(bannerH * 0.70);
          const badgeW = badgeTextW + badgePadH * 2 + 18; // 18px cho đèn live dot
          const badgeX = bannerX + padX;
          const badgeY = bannerY + (bannerH - badgeH) / 2;
          const badgeRad = 6;

          // Gradient rực lửa thời sự: Đỏ cam -> Đỏ cờ
          const badgeGrad = ctx.createLinearGradient(badgeX, badgeY, badgeX + badgeW, badgeY + badgeH);
          badgeGrad.addColorStop(0, '#FF4500');
          badgeGrad.addColorStop(1, '#DC2626');

          ctx.save();
          ctx.shadowColor = 'rgba(239, 68, 68, 0.75)';
          ctx.shadowBlur = 12;
          ctx.fillStyle = badgeGrad;
          ctx.beginPath();
          ctx.roundRect(badgeX, badgeY, badgeW, badgeH, badgeRad);
          ctx.fill();

          ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.restore();

          // Live indicator dot (Đèn tròn nhấp nháy phát sáng)
          const livePulse = Math.floor(time * 2.8) % 2 === 0;
          ctx.fillStyle = livePulse ? '#FFFFFF' : '#FFD700';
          ctx.beginPath();
          ctx.arc(badgeX + badgePadH + 3, textCenterY, 3.8, 0, Math.PI * 2);
          ctx.fill();

          // Chữ huy hiệu màu trắng sáng sắc nét
          ctx.fillStyle = '#FFFFFF';
          ctx.font = `900 ${badgeFontSize}px "${currentSelectedFont}", "Be Vietnam Pro", sans-serif`;
          ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
          ctx.shadowBlur = 4;
          ctx.fillText(badgeText, badgeX + badgePadH + 14, textCenterY + 0.5);
          ctx.shadowBlur = 0;

          // 2. TIÊU ĐỀ NỘI DUNG (MAIN HEADLINE TITLE) NGAY CẠNH HUY HIỆU
          if (titleVal) {
            const titleStartX = badgeX + badgeW + Math.round(14 * Math.min(1.3, bScale));
            const titleMaxW = (bannerX + bannerW - padX) - titleStartX;

            if (titleMaxW > 30) {
              let titleFontSize = Math.round(Math.min(28, Math.max(19, 19.5 * bScale)));
              ctx.font = `800 ${titleFontSize}px "${currentSelectedFont}", "Be Vietnam Pro", sans-serif`;
              let titleMeasuredW = ctx.measureText(titleVal).width;

              while (titleMeasuredW > titleMaxW && titleFontSize > 15) {
                titleFontSize -= 1;
                ctx.font = `800 ${titleFontSize}px "${currentSelectedFont}", "Be Vietnam Pro", sans-serif`;
                titleMeasuredW = ctx.measureText(titleVal).width;
              }

              ctx.fillStyle = '#F8FAFC';
              ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
              ctx.shadowBlur = 6;
              ctx.fillText(titleVal, titleStartX, textCenterY);
              ctx.shadowBlur = 0;
            }
          }
        } else if (titleVal) {
          // Không có tag chủ đề: Chỉ hiển thị tiêu đề lớn ở chính giữa hoặc căn trái
          const titleStartX = bannerX + padX + 8;
          const titleMaxW = bannerW - (padX * 2 + 16);
          let titleFontSize = Math.round(Math.min(30, Math.max(20, 22 * bScale)));
          ctx.font = `800 ${titleFontSize}px "${currentSelectedFont}", "Be Vietnam Pro", sans-serif`;
          ctx.textBaseline = 'middle';
          ctx.textAlign = 'left';

          let titleMeasuredW = ctx.measureText(titleVal).width;
          while (titleMeasuredW > titleMaxW && titleFontSize > 16) {
            titleFontSize -= 1;
            ctx.font = `800 ${titleFontSize}px "${currentSelectedFont}", "Be Vietnam Pro", sans-serif`;
            titleMeasuredW = ctx.measureText(titleVal).width;
          }

          ctx.fillStyle = '#F8FAFC';
          ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
          ctx.shadowBlur = 6;
          ctx.fillText(titleVal, titleStartX, textCenterY);
          ctx.shadowBlur = 0;
        }
        ctx.restore();

        // 6. Equalizer Audio Wave (Chỉ vẽ khi người dùng bật trong cài đặt)
        if (showEqualizer && selectedStudioTheme !== 'talk11_classroom') {
          const eqH = 14;
          let eqX = bannerX;
          let eqW = bannerW;
          let eqY = (selectedBannerStyle === 'docked_inside') ? (bannerY - eqH - 4) : (bannerY + bannerH + 8);
          const barCount = 48;
          const barWidth = (eqW / barCount) - 2;
          const maxAmp = 12;
          const baseH = 3;

          ctx.save();
          for (let b = 0; b < barCount; b++) {
            const barPhase = (time * 4.2 + b * 0.38);
            const barHeight = baseH + Math.abs(Math.sin(barPhase) * Math.cos(barPhase * 0.65)) * maxAmp;
            const bx = eqX + b * (barWidth + 2);

            const barGrad = ctx.createLinearGradient(bx, eqY, bx, eqY + eqH);
            barGrad.addColorStop(0, '#FF6B00');
            barGrad.addColorStop(0.5, '#FBBF24');
            barGrad.addColorStop(1, '#38BDF8');

            ctx.fillStyle = barGrad;
            ctx.fillRect(bx, eqY + eqH - barHeight, barWidth, barHeight);
          }
          ctx.restore();
        }
      }

      } finally {
        ctx.restore(); // Camera drift restore
      }

      
      // ============================================================
      // LOWER-THIRD ANCHOR CARD (TÊN HỌC VIÊN & BTV NHÍ TALK11)
      // ============================================================
      const effectiveAnchorName = (document.getElementById('inputAnchorName')?.value || 
                                   document.getElementById('wizStudentName')?.value || 
                                   document.getElementById('inputInspectorAnchorName')?.value || 
                                   anchorName || 'MINH THÀNH').trim();
      const effectiveAnchorTitle = (document.getElementById('inputAnchorTitle')?.value || 
                                    document.getElementById('wizStudentTitle')?.value || 
                                    document.getElementById('inputInspectorAnchorTitle')?.value || 
                                    anchorTitle || 'BIÊN TẬP VIÊN NHÍ TALK11').trim();

      if (isStudioThemeAllowed && showAnchorCard && effectiveAnchorName) {
        const baseCardW = (selectedAspectRatio === '9:16') ? 420 : 390;
        const cardH = 68;
        const cardX = (selectedAspectRatio === '9:16') ? 40 : 50;
        const cardY = (selectedAspectRatio === '9:16') ? (h - 230) : (h - 136);

        // Pre-measure title badge and student name
        const badgeTitle = (effectiveAnchorTitle || 'BIÊN TẬP VIÊN NHÍ TALK11').toUpperCase();
        ctx.font = `900 9.5px "${currentSelectedFont}", "Be Vietnam Pro", sans-serif`;
        const badgeMetrics = ctx.measureText(badgeTitle);
        const badgeW = Math.max(165, Math.ceil(badgeMetrics.width + 24));

        const upperName = effectiveAnchorName.toUpperCase();
        let nameFontSize = 17;
        ctx.font = `900 ${nameFontSize}px "${currentSelectedFont}", "Be Vietnam Pro", sans-serif`;
        let nameMetrics = ctx.measureText(upperName);

        const clockSpace = showBroadcastClock ? 95 : 24;
        const maxAllowedCardW = (selectedAspectRatio === '9:16') ? Math.min(w - 80, 580) : 560;

        let cardW = Math.max(baseCardW, Math.max(badgeW + 28, Math.ceil(nameMetrics.width + 14 + clockSpace + 16)));
        cardW = Math.min(cardW, maxAllowedCardW);

        // Auto-scale font size if name is still too long for card width
        const maxAvailNameW = cardW - 14 - clockSpace;
        while (nameMetrics.width > maxAvailNameW && nameFontSize > 11) {
          nameFontSize -= 0.5;
          ctx.font = `900 ${nameFontSize}px "${currentSelectedFont}", "Be Vietnam Pro", sans-serif`;
          nameMetrics = ctx.measureText(upperName);
        }

        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = 18;

        // Card background
        ctx.fillStyle = 'rgba(8, 14, 28, 0.94)';
        ctx.beginPath();
        ctx.roundRect(cardX, cardY, cardW, cardH, 10);
        ctx.fill();

        // Glowing border
        ctx.strokeStyle = 'rgba(255, 107, 0, 0.8)';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Top accent bar
        ctx.fillStyle = '#FF6B00';
        ctx.beginPath();
        ctx.roundRect(cardX, cardY, cardW, 3, [10, 10, 0, 0]);
        ctx.fill();

        // Chức danh / Lớp badge (Dynamic Width)
        ctx.fillStyle = '#FF6B00';
        ctx.beginPath();
        ctx.roundRect(cardX + 14, cardY + 11, badgeW, 18, 4);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 9.5px "${currentSelectedFont}", "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeTitle, cardX + 14 + (badgeW / 2), cardY + 20);

        // Tên học viên (Auto-scaled)
        ctx.font = `900 ${nameFontSize}px "${currentSelectedFont}", "Be Vietnam Pro", sans-serif`;
        ctx.fillStyle = '#FFB703';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(upperName, cardX + 14, cardY + 47);

        // Đồng hồ đếm giây thời gian thực chuẩn VTV
        if (showBroadcastClock) {
          const sVal = Math.floor(timeSec % 60);
          const clockStr = `19:17:${sVal < 10 ? '0' + sVal : sVal}`;
          ctx.font = '800 12.5px "JetBrains Mono", monospace';
          ctx.fillStyle = '#67E8F9';
          ctx.textAlign = 'right';
          ctx.fillText(clockStr, cardX + cardW - 16, cardY + 47);
        }

        ctx.restore();
      }

      // 7. Subtitles Layer (Chỉ hiển thị trong chế độ trường quay Studio; không in đè lên alpha matte, phông xanh hoặc video tách nền trong suốt)
      if (isStudioThemeAllowed) {
        drawActiveSubtitles(w, h, timeSec);
      }

      // 8. Bottom Ticker (Only when in studio broadcast mode)
      if (isStudioThemeAllowed) {
        // drawScrollingTicker bypassed
      }

      // Interactive Brush Cursor Ring on Canvas (Only during preview, never in export recording)
      if (!isExportingRecording && canvasHoverScreenX >= 0 && canvasHoverScreenY >= 0 && (aiMattingTool === 'brush_keep' || aiMattingTool === 'brush_remove')) {
        ctx.save();
        const isKeep = (aiMattingTool === 'brush_keep');
        ctx.strokeStyle = isKeep ? '#10B981' : '#EF4444';
        ctx.fillStyle = isKeep ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(canvasHoverScreenX, canvasHoverScreenY, aiMattingBrushSize * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // White center dot for precision aiming
        ctx.setLineDash([]);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(canvasHoverScreenX, canvasHoverScreenY, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // ----------------------------------------------------
    // ANIMATION & PLAYBACK LOOP (60FPS / 120FPS)
    // ----------------------------------------------------
    let mainAnimRafId = null;
    let lastRafTimestamp = performance.now();
    let nextPreviewRenderAt = 0;
    const previewRenderIntervalMs = 1000 / 60;
    let previewFrameVideo = null;
    let previewFrameCallbackId = null;

    function trackPresentedVideoFrames() {
      const video = studentVideoElem;
      if (previewFrameVideo !== video) {
        if (previewFrameVideo && previewFrameCallbackId !== null &&
            typeof previewFrameVideo.cancelVideoFrameCallback === 'function') {
          previewFrameVideo.cancelVideoFrameCallback(previewFrameCallbackId);
        }
        previewFrameVideo = video;
        previewFrameCallbackId = null;
      }
      if (!video || video.paused || video.seeking ||
          typeof video.requestVideoFrameCallback !== 'function' ||
          previewFrameCallbackId !== null) return;

      previewFrameCallbackId = video.requestVideoFrameCallback((_now, metadata) => {
        previewFrameCallbackId = null;
        if (video !== studentVideoElem) return;
        if (typeof metadata.presentedFrames === 'number') {
          video._talk11PresentedFrameCount = metadata.presentedFrames;
        }
        trackPresentedVideoFrames();
      });
    }

    function scheduleNextFrame() {
      if (mainAnimRafId) {
        cancelAnimationFrame(mainAnimRafId);
        mainAnimRafId = null;
      }
      if (document.hidden && isRecording) {
        // Khi tab ở chế độ nền (hidden) trong lúc xuất: chỉ dùng timer/worker nhịp đập, tránh nghẽn rAF
        return;
      }
      mainAnimRafId = requestAnimationFrame(animate);
    }

    function animate(timestamp) {
      animFrame++;
      const currentNow = timestamp || performance.now();
      lastRafTimestamp = currentNow;

      if (!lastAnimTimestamp) lastAnimTimestamp = currentNow;
      const delta = Math.max(0, Math.min(0.1, (currentNow - lastAnimTimestamp) / 1000));
      lastAnimTimestamp = currentNow;

      if (isRecording) {
        const elapsed = Math.max(0, (performance.now() - recStartTime) / 1000);
        previewCurrentSec = elapsed;

        if (studentVideoElem && (studentVideoDuration > 0 || rawStudentVideoDuration > 0)) {
          const desiredExportVidTime = getStudentVideoPlaybackTime(elapsed);
          if (studentVideoElem.paused) studentVideoElem.play().catch(() => {});

          let curExpClipIdx = -1;
          if (studentStitchedClips && studentStitchedClips.length > 0) {
            for (let i = 0; i < studentStitchedClips.length; i++) {
              if (elapsed >= studentStitchedClips[i].timelineStart && elapsed < studentStitchedClips[i].timelineEnd) {
                curExpClipIdx = i;
                break;
              }
            }
          }
          const isExpClipJump = (curExpClipIdx !== lastKnownExportClipIdx && curExpClipIdx >= 0);
          const isExpDrift = (!isExpClipJump && Math.abs(studentVideoElem.currentTime - desiredExportVidTime) > 0.35);

          if (!studentVideoElem.seeking && (isExpClipJump || isExpDrift)) {
            lastKnownExportClipIdx = curExpClipIdx;
            if (typeof triggerAudioBoundaryCrossfade === 'function') {
              triggerAudioBoundaryCrossfade(() => {
                studentVideoElem.currentTime = desiredExportVidTime;
              });
            } else {
              studentVideoElem.currentTime = desiredExportVidTime;
            }
          }
        }

        const progress = Math.min(100, (elapsed / targetExportSec) * 100);
        if (modalProgressBar) modalProgressBar.style.width = `${progress}%`;
        if (modalPercent) modalPercent.textContent = `${Math.round(progress)}%`;
        if (modalTimeElapsed) modalTimeElapsed.textContent = formatTime(elapsed);

        const remainSec = Math.max(0, targetExportSec - elapsed);
        const modalEst = document.getElementById('modalEstimatedRemaining');
        if (modalEst) modalEst.textContent = `~${formatTime(remainSec)}`;

        updatePlayheadPosition(previewCurrentSec);
        if (playbackTimeDisplay) {
          playbackTimeDisplay.textContent = `${formatTimePrecise(previewCurrentSec)} / ${formatTimePrecise(targetExportSec)}`;
        }

        if (elapsed >= targetExportSec) {
          previewCurrentSec = targetExportSec;
          if (!isExportFinishing) {
            isExportFinishing = true;
            try { renderNow(targetExportSec); } catch(e) {}
            setTimeout(() => {
              stopExport();
            }, 300);
          }
          return;
        }
      } else if (isTimelinePlaying) {
        const prevSec = previewCurrentSec;
        const speed = (typeof currentPlaybackSpeed === 'number') ? currentPlaybackSpeed : 1.0;

        // MASTER TIMELINE CLOCK (Delta + Video Driven):
        if (studentVideoElem && (studentVideoDuration > 0 || rawStudentVideoDuration > 0)) {
          if (studentVideoElem.playbackRate !== speed) {
            try { studentVideoElem.playbackRate = speed; } catch(eRate) {}
          }
          const offset = (studentTimeOffset || 0);
          const dur = (studentVideoDuration > 0) ? studentVideoDuration : (rawStudentVideoDuration || 60);

          if (isSilenceCutEnabled && studentStitchedClips && studentStitchedClips.length > 0) {
            previewCurrentSec = previewCurrentSec + delta * speed;
            if (previewCurrentSec >= totalDurationSec) {
              previewCurrentSec = 0;
              lastKnownPlaybackClipIdx = -1;
              try { studentVideoElem.currentTime = getStudentVideoPlaybackTime(0); } catch(e) {}
            }
            if (studentVideoElem.paused && !studentVideoElem.ended) {
              studentVideoElem.play().catch(() => {});
            }
            const targetVidTime = getStudentVideoPlaybackTime(previewCurrentSec);
            let curPlaybackClipIdx = -1;
            for (let i = 0; i < studentStitchedClips.length; i++) {
              if (previewCurrentSec >= studentStitchedClips[i].timelineStart && previewCurrentSec < studentStitchedClips[i].timelineEnd) {
                curPlaybackClipIdx = i;
                break;
              }
            }
            const isClipBoundaryJump = (curPlaybackClipIdx !== lastKnownPlaybackClipIdx && curPlaybackClipIdx >= 0);
            if (!studentVideoElem.seeking && isClipBoundaryJump) {
              lastKnownPlaybackClipIdx = curPlaybackClipIdx;
              if (typeof triggerAudioBoundaryCrossfade === 'function') {
                triggerAudioBoundaryCrossfade(() => {
                  studentVideoElem.currentTime = targetVidTime;
                });
              } else {
                studentVideoElem.currentTime = targetVidTime;
              }
            }
          } else {
            // CHẾ ĐỘ PHÁT BÌNH THƯỜNG (SIÊU MƯỢT MÀ 60/120FPS CHUẨN BROADCAST):
            if (previewCurrentSec >= offset && previewCurrentSec < (offset + dur)) {
              if (studentVideoElem.paused && !studentVideoElem.ended) {
                studentVideoElem.play().catch(() => {});
              }
              if (studentVideoElem.playbackRate !== speed) {
                try { studentVideoElem.playbackRate = speed; } catch(eRate) {}
              }
              // Keep the video clock as master; rAF only schedules canvas redraws.
              // Avoid mixing preview rAF time with video currentTime, which creates micro-jitter.
              if (!studentVideoElem.seeking && studentVideoElem.readyState >= 2) {
                previewCurrentSec = offset + studentVideoElem.currentTime;
              } else {
                previewCurrentSec = previewCurrentSec + delta * speed;
              }
            } else {
              previewCurrentSec = previewCurrentSec + delta * speed;
              if (studentVideoElem && !studentVideoElem.paused) {
                studentVideoElem.pause();
              }
            }
            if (previewCurrentSec >= totalDurationSec) {
              previewCurrentSec = 0;
              if (studentVideoElem) {
                try { studentVideoElem.currentTime = 0; } catch(e) {}
              }
            }
          }
        } else {
          previewCurrentSec = previewCurrentSec + delta * speed;
          if (previewCurrentSec >= totalDurationSec) {
            previewCurrentSec = 0;
          }
        }

        updatePlayheadPosition(previewCurrentSec);
        if (playbackTimeDisplay) {
          playbackTimeDisplay.textContent = `${formatTimePrecise(previewCurrentSec)} / ${formatTimePrecise(totalDurationSec)}`;
        }

        // Live Audio Sync cho AI Dubbing Voice
        const activeAiDub = window.aiDubAudio;
        if (activeAiDub) {
          if (isTimelinePlaying && activeAiDub.paused && !activeAiDub.ended) {
            try {
              activeAiDub.currentTime = previewCurrentSec;
              activeAiDub.play().catch(() => {});
            } catch(eAiPlay) {}
          } else if (Math.abs(activeAiDub.currentTime - previewCurrentSec) > 0.45) {
            try { activeAiDub.currentTime = previewCurrentSec; } catch(eAiSeek) {}
          }
        }

        // Live Audio Playback for enabled SFX
        if (enableSoundFX) {
          soundFxTimeline.forEach(inst => {
            if (!inst.muted) {
              if (prevSec <= inst.timeSec && previewCurrentSec >= inst.timeSec && Math.abs(previewCurrentSec - inst.timeSec) < 0.25) {
                playSyntheticSFX(inst.sfxId);
              }
            }
          });
        }

        // AUTO AUDIO DUCKING (CapCut / Broadcast Pro Standard):
        // Tự động hạ âm lượng BGM xuống 22% khi BTV hoặc giọng AI Dubbing đang nói
        if (enableAutoDucking && bgmAudio) {
          const dur = (studentVideoDuration > 0) ? studentVideoDuration : (rawStudentVideoDuration || 60);
          const offset = (studentTimeOffset || 0);
          let isStudentSpeakingNow = false;
          if (activeAiDub && !activeAiDub.paused && !activeAiDub.ended) {
            isStudentSpeakingNow = true;
          } else if (studentVideoElem && !studentVideoElem.paused && previewCurrentSec >= offset && previewCurrentSec <= (offset + dur)) {
            if (studentSpeechIntervals && studentSpeechIntervals.length > 0) {
              const relSec = previewCurrentSec - offset;
              // Check if relSec is inside speech interval with a 0.25s attack/release cushion
              isStudentSpeakingNow = studentSpeechIntervals.some(iv => relSec >= (iv.start - 0.25) && relSec <= (iv.end + 0.25));
            } else {
              isStudentSpeakingNow = true;
            }
          }
          const targetDucking = isStudentSpeakingNow ? 0.22 : 1.0;
          currentDuckingFactor = currentDuckingFactor * 0.88 + targetDucking * 0.12;
          try {
            bgmAudio.volume = Math.max(0, Math.min(1.0, bgmVolume * currentDuckingFactor));
          } catch(eDuck) {}
        }
      } else {
        // Trạng thái tạm dừng: đảm bảo video học viên không phát ngầm
        if (studentVideoElem && !studentVideoElem.paused) {
          studentVideoElem.pause();
        }
      }

      trackPresentedVideoFrames();
      const shouldRenderPreview = isRecording ||
        ((isTimelinePlaying || previewRenderRequested) && currentNow >= nextPreviewRenderAt);
      if (shouldRenderPreview) {
        const timeToRender = (previewRenderRequested && typeof requestedPreviewRenderTime === 'number')
          ? requestedPreviewRenderTime
          : previewCurrentSec;
        if (!isRecording) {
          const skippedIntervals = Math.floor((currentNow - nextPreviewRenderAt) / previewRenderIntervalMs);
          nextPreviewRenderAt += (skippedIntervals + 1) * previewRenderIntervalMs;
        }
        try {
          renderNow(timeToRender);
        } catch (err) {
          console.error('Render error:', err);
        }
      }
      scheduleNextFrame();
    }
    scheduleNextFrame();

    // ----------------------------------------------------
    // EXPORT ENGINE (WITH FULL SOUND FX MIXING)
    // ----------------------------------------------------
    let mediaRecorder = null;
    let recordedChunks = [];
    let targetExportSec = 60;
    let recStartTime = 0;

    const exportModal = document.getElementById('exportModal');
    const modalProgressBar = document.getElementById('modalProgressBar');
    const modalPercent = document.getElementById('modalPercent');
    const modalTimeElapsed = document.getElementById('modalTimeElapsed');
    const modalTimeTotal = document.getElementById('modalTimeTotal');
    const btnCancelExport = document.getElementById('btnCancelExport');
    const btnStopAndSaveNow = document.getElementById('btnStopAndSaveNow');
    const btnQuickStudio60s = document.getElementById('btnQuickStudio60s');

    let totalRecordedBytes = 0;
    let isExportFinishing = false;
    let isExportCancelled = false;
    let exportWorker = null;
    let origDocTitle = document.title;

    function showOriginCleanFixModal() {
      let modal = document.getElementById('originCleanModal');
      if (!modal) {
        modal = document.createElement('div');
        modal.className = 'modal-backdrop show';
        modal.id = 'originCleanModal';
        modal.innerHTML = `
          <div class="modal-card" style="max-width: 500px; border: 2px solid #FF6B00; text-align: center; box-shadow: 0 10px 40px rgba(255,107,0,0.4); background: linear-gradient(180deg, #0F172A 0%, #070D1E 100%);">
            <div style="font-size: 42px; margin-bottom: 6px;">🚀</div>
            <h3 style="font-size: 18px; font-weight: 900; color: #FFB703; margin-bottom: 6px;">KÍCH HOẠT XUẤT VIDEO 60FPS / 120FPS</h3>
            <p style="font-size: 12.5px; color: #E2E8F0; line-height: 1.6; margin-bottom: 14px;">
              Trình duyệt Chrome/Edge bảo mật chặn xuất video trực tiếp khi mở file dạng <code>file:///</code>.<br><br>
              👉 <b>Cách xuất video nhanh nhất:</b><br>
              Hãy bấm đúp chuột vào file <b><span style="color: #38BDF8;">Chay_Studio_Thoi_Su.bat</span></b> trong thư mục tải về. Studio sẽ tự khởi động với tốc độ kết xuất 60FPS - 120FPS mượt mà nhất!
            </p>
            <div style="display: flex; gap: 8px;">
              <button type="button" class="btn btn-video" id="btnConnectLocalServer" style="flex: 1; justify-content: center; font-size: 12px; font-weight: 800; padding: 9px 12px;">
                ⚡ ĐÃ BẬT BAT - KẾT NỐI NGAY
              </button>
              <button type="button" class="btn btn-secondary" onclick="document.getElementById('originCleanModal').classList.remove('show')" style="padding: 9px 16px; font-size: 12px;">
                Đóng
              </button>
            </div>
          </div>
        `;
        document.body.appendChild(modal);
        document.getElementById('btnConnectLocalServer')?.addEventListener('click', () => {
          window.location.href = 'http://127.0.0.1:8080/Tao_Khung_Thoi_Su_Talk11.html';
        });
      } else {
        modal.classList.add('show');
      }
    }

    function startExport(durationSec) {
      if (isRecording) {
        stopExport();
        return;
      }

      if (typeof MediaRecorder === 'undefined') {
        showToast('⚠️ Trình duyệt này không hỗ trợ xuất video. Vui lòng dùng Chrome hoặc Microsoft Edge mới nhất.');
        return;
      }

      isExportCancelled = false;
      isExportFinishing = false;
      // Tự động kết xuất cho đến đoạn ảnh cuối cùng (Tự động cắt khoảng lặng nếu bật)
      const finalDur = getFinalExportDuration();
      const rawDur = Math.max(2, durationSec || finalDur);
      targetExportSec = rawDur;

      const selectFpsElem = document.getElementById('selectExportFps');
      const exportFps = selectFpsElem ? (parseInt(selectFpsElem.value, 10) || 60) : 60;

      let videoStream = null;
      try {
        const captureFn = canvas.captureStream || canvas.mozCaptureStream;
        if (typeof captureFn === 'function') {
          // Bắt hình mượt mà tuyệt đối 60-120 FPS theo chuẩn phát sóng chất lượng cao
          videoStream = captureFn.call(canvas, exportFps);
        } else {
          throw new Error('NOT_SUPPORTED');
        }
      } catch (e) {
        console.error('CaptureStream error:', e);
        if (e.name === 'SecurityError' || String(e).toLowerCase().includes('origin-clean') || String(e).toLowerCase().includes('tainted')) {
          showOriginCleanFixModal();
          return;
        }
        showToast('⚠️ Vui lòng mở trang web trên Chrome hoặc Microsoft Edge để xuất video!');
        return;
      }

      let combinedStream = videoStream;
      try {
        const actx = getAudioCtx();
        if (actx && actx.state === 'suspended') {
          actx.resume().catch(() => {});
        }
        const dest = actx.createMediaStreamDestination();
        const now = actx.currentTime;

        // Schedule SFX timeline events only if enableSoundFX is active and not muted
        if (enableSoundFX) {
          soundFxTimeline.forEach(inst => {
            if (!inst.muted && inst.timeSec <= targetExportSec) {
              playSyntheticSFX(inst.sfxId, dest, now + inst.timeSec);
            }
          });
        }

        // HÒA ÂM GIỌNG NÓI HỌC VIÊN VÀO FILE XUẤT VIDEO (VỚI KHỬ ỒN, TÁCH LỜI & GAIN BOOST)
        if (studentVideoElem && enableStudentVideo && studentMicVolume > 0) {
          try {
            const chain = setupStudentAudioChain(actx);
            const stGain = (chain && chain.gainNode) ? chain.gainNode : actx.createGain();
            if (stGain) {
              stGain.gain.setValueAtTime(studentMicVolume, now);
              stGain.connect(dest);
              stGain.connect(actx.destination);
            }
          } catch(eStAudio) {
            console.warn('Student audio capture fallback:', eStAudio);
            try {
              const capStream = studentVideoElem.captureStream ? studentVideoElem.captureStream() : (studentVideoElem.mozCaptureStream ? studentVideoElem.mozCaptureStream() : null);
              if (capStream) {
                capStream.getAudioTracks().forEach(t => dest.stream.addTrack(t));
              }
            } catch(eTrack) {}
          }
        }

        // HÒA ÂM NHẠC NỀN BGM VÀO FILE XUẤT VIDEO (VỚI AUTO-DUCKING TỰ ĐỘNG THEO LỜI NÓI)
        if (bgmAudio && bgmVolume > 0) {
          try {
            if (!bgmAudio._actxSource) {
              bgmAudio._actxSource = actx.createMediaElementSource(bgmAudio);
            }
            if (exportBgmGain) {
              try { exportBgmGain.disconnect(); } catch(e) {}
              exportBgmGain = null;
            }
            exportBgmGain = actx.createGain();
            exportBgmGain.gain.setValueAtTime(bgmVolume, now);
            bgmAudio._actxSource.connect(exportBgmGain);
            exportBgmGain.connect(dest);

            // AUTO-DUCKING SCHEDULED ON EXPORT
            if (enableAutoDucking && enableStudentVideo && studentMicVolume > 0) {
              const dur = (studentVideoDuration > 0) ? studentVideoDuration : (rawStudentVideoDuration || 60);
              const offset = (studentTimeOffset || 0);
              const duckVal = bgmVolume * 0.22;

              if (studentSpeechIntervals && studentSpeechIntervals.length > 0) {
                // Lập lịch chính xác theo các khoảng nói thực tế của bé
                studentSpeechIntervals.forEach(iv => {
                  const sStart = now + offset + iv.start;
                  const sEnd = now + offset + iv.end;
                  if (sStart < (now + targetExportSec)) {
                    exportBgmGain.gain.setValueAtTime(bgmVolume, Math.max(now, sStart - 0.12));
                    exportBgmGain.gain.linearRampToValueAtTime(duckVal, sStart + 0.08);
                    exportBgmGain.gain.setValueAtTime(duckVal, sEnd);
                    exportBgmGain.gain.linearRampToValueAtTime(bgmVolume, Math.min(now + targetExportSec, sEnd + 0.22));
                  }
                });
              } else {
                // Lập lịch bao trọn khung xuất hiện của video học viên
                const sStart = now + offset;
                const sEnd = Math.min(now + targetExportSec, sStart + dur);
                exportBgmGain.gain.setValueAtTime(bgmVolume, Math.max(now, sStart - 0.15));
                exportBgmGain.gain.linearRampToValueAtTime(duckVal, sStart + 0.15);
                exportBgmGain.gain.setValueAtTime(duckVal, sEnd);
                exportBgmGain.gain.linearRampToValueAtTime(bgmVolume, Math.min(now + targetExportSec, sEnd + 0.35));
              }
            }
          } catch(eBgmAudio) {
            console.warn('BGM audio capture fallback:', eBgmAudio);
          }
        }

        if (dest.stream) {
          // Audio keep-alive oscillator to guarantee continuous audio/video synchronization
          try {
            const silentOsc = actx.createOscillator();
            const silentGain = actx.createGain();
            silentGain.gain.setValueAtTime(0.00001, now);
            silentOsc.connect(silentGain);
            silentGain.connect(dest);
            silentOsc.start(now);
            silentOsc.stop(now + targetExportSec + 2);
          } catch(eSilent) {}

          combinedStream = new MediaStream([
            ...videoStream.getVideoTracks(),
            ...dest.stream.getAudioTracks()
          ]);
        }
      } catch (err) {
        combinedStream = videoStream;
      }

      // Ưu tiên định dạng phù hợp theo chế độ xuất đã chọn
      let mimes = [];
      if (selectedExportMode === 'transparent_webm') {
        // Xuất video trong suốt: Bắt buộc dùng WebM với VP9 alpha codec
        mimes = [
          'video/webm;codecs=vp9,opus',
          'video/webm;codecs=vp9',
          'video/webm;codecs=vp8,opus',
          'video/webm'
        ];
      } else {
        mimes = [
          'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
          'video/mp4;codecs=avc1',
          'video/mp4',
          'video/webm;codecs=h264,opus',
          'video/webm;codecs=h264',
          'video/webm;codecs=vp8,opus',
          'video/webm;codecs=vp8',
          'video/webm',
          'video/webm;codecs=vp9,opus',
          'video/webm;codecs=vp9'
        ];
      }
      let selectedMime = '';
      for (const m of mimes) {
        if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) {
          selectedMime = m;
          break;
        }
      }

      // Tối ưu Bitrate thích ứng thông minh: Phù hợp cho 60 FPS / 120 FPS siêu mượt
      let exportBitrate = 15000000;
      const is4K = (selectedExportResolution === '4k');
      const is720p = (selectedExportResolution === '720p');

      if (exportFps >= 120) {
        exportBitrate = is4K ? 55000000 : (is720p ? 14000000 : 25000000); // 25 Mbps cho 120 FPS Pro siêu mượt
      } else if (exportFps >= 60) {
        exportBitrate = is4K ? 35000000 : (is720p ? 8000000 : 15000000); // 15 Mbps cho 60 FPS chuẩn đài truyền hình
      } else {
        exportBitrate = is4K ? 22000000 : (is720p ? 5000000 : 9000000);
      }

      recordedChunks = [];
      totalRecordedBytes = 0;
      let actualMime = selectedMime;
      try {
        mediaRecorder = selectedMime ? new MediaRecorder(combinedStream, { mimeType: selectedMime, videoBitsPerSecond: exportBitrate }) : new MediaRecorder(combinedStream);
      } catch (preferredRecorderError) {
        console.warn('Preferred MediaRecorder format unavailable; retrying with browser defaults:', preferredRecorderError);
        try {
          mediaRecorder = new MediaRecorder(combinedStream);
        } catch (defaultRecorderError) {
          if (combinedStream === videoStream) {
            console.error('Unable to create MediaRecorder:', defaultRecorderError);
            videoStream.getTracks().forEach(track => track.stop());
            showToast('⚠️ Không thể khởi tạo bộ xuất video. Hãy thử Chrome/Edge mới nhất hoặc giảm độ phân giải/FPS.');
            return;
          }
          console.warn('Combined stream unavailable; retrying video-only recording:', defaultRecorderError);
          try {
            mediaRecorder = new MediaRecorder(videoStream);
          } catch (videoRecorderError) {
            console.error('Unable to create video recorder:', videoRecorderError);
            combinedStream.getTracks().forEach(track => track.stop());
            showToast('⚠️ Trình duyệt không thể ghi video này. Hãy thử Chrome/Edge mới nhất hoặc giảm độ phân giải/FPS.');
            return;
          }
        }
      }
      actualMime = mediaRecorder.mimeType || actualMime || 'video/webm';

      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          recordedChunks.push(e.data);
          totalRecordedBytes += e.data.size;
          const mb = (totalRecordedBytes / (1024 * 1024)).toFixed(1);
          const modalDataSize = document.getElementById('modalDataSize');
          if (modalDataSize) modalDataSize.textContent = `${mb} MB`;
        }
      };

      mediaRecorder.onstop = () => {
        isRecording = false;
        isExportFinishing = false;
        releaseWakeLock();
        combinedStream.getTracks().forEach(track => track.stop());
        if (recordingIntervalTimer) {
          clearInterval(recordingIntervalTimer);
          recordingIntervalTimer = null;
        }
        if (exportWorker) {
          try {
            exportWorker.postMessage('stop');
            exportWorker.terminate();
          } catch(e) {}
          exportWorker = null;
        }
        document.title = origDocTitle;
        exportModal.classList.remove('show');

        if (isExportCancelled || recordedChunks.length === 0) {
          recordedChunks = [];
          if (!isExportCancelled) showToast('⚠️ Không có dữ liệu video để tải xuống!');
          return;
        }

        const rawBlob = new Blob(recordedChunks, { type: actualMime });
        const durationMs = Math.round(targetExportSec * 1000);

        function triggerDownload(finalBlob) {
          const url = URL.createObjectURL(finalBlob);
          const a = document.createElement('a');
          a.href = url;
          const rawTitle = (inputVideoTitle ? inputVideoTitle.value : '').trim() || 'BanTin';
          const cleanTitle = rawTitle.replace(/[^a-zA-Z0-9_\-\s\u00C0-\u024F\u1EA0-\u1EF9]/g, '').trim().replace(/\s+/g, '_').substring(0, 30);
          const ext = actualMime.includes('mp4') ? 'mp4' : 'webm';
          let modeSuffix = '';
          if (selectedExportMode === 'transparent_webm') modeSuffix = '_TrongSuot_Alpha';
          else if (selectedExportMode === 'alpha_matte') modeSuffix = '_MatNa_AlphaMatte';
          else if (selectedExportMode === 'greenscreen') modeSuffix = '_PhongXanh';
          const fileName = `TALK11_${cleanTitle}${modeSuffix}_${targetExportSec}s_${exportFps}fps_${Date.now()}.${ext}`;
          a.download = fileName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);

          // Lưu blob gần nhất để phụ huynh có thể bấm tải lại 1-click
          lastExportedBlob = finalBlob;
          lastExportedFileName = fileName;
          window.lastExportedBlob = finalBlob;
          window.lastExportedFileName = fileName;

          // Cho trình duyệt 3 phút (180,000ms) để ghi file lớn vào ổ đĩa trước khi revoke
          setTimeout(() => {
            try { URL.revokeObjectURL(url); } catch(e) {}
          }, 180000);

          const sizeMb = (finalBlob.size / (1024 * 1024)).toFixed(1);
          showToast(`✓ Đã xuất và tải video thành công (${sizeMb} MB)!`);

          // Hiển thị Celebration Modal chúc mừng BTV nhí & hướng dẫn nộp bài Zalo
          try {
            if (typeof showCelebrationModal === 'function') {
              showCelebrationModal({
                studentName: anchorName || 'MINH THÀNH',
                fileName: fileName,
                durationSec: targetExportSec,
                fps: exportFps,
                sizeMb: sizeMb
              });
            }
          } catch(eCeleb) {
            console.warn('Celebration modal trigger error:', eCeleb);
          }
        }

        // Tự động vá Header Duration WebM để CapCut & trình phát tua được video dài
        const fixWebmFn = (typeof window !== 'undefined' && typeof window.ysFixWebmDuration === 'function') ? window.ysFixWebmDuration : (typeof fixWebmDuration === 'function' ? fixWebmDuration : null);
        if (fixWebmFn && actualMime.includes('webm')) {
          try {
            fixWebmFn(rawBlob, durationMs, (fixedBlob) => {
              triggerDownload(fixedBlob);
            });
          } catch(errFix) {
            console.warn('WebM duration fix fallback:', errFix);
            triggerDownload(rawBlob);
          }
        } else {
          triggerDownload(rawBlob);
        }
      };

      // Reset and play videos
      mediaSlots.forEach(s => {
        if (s.mediaType === 'video' && s.mediaElement) {
          try {
            s.mediaElement.currentTime = 0;
            s.mediaElement.muted = true;
            s.mediaElement.loop = true;
            s.mediaElement.play().catch(() => {});
          } catch(e) {}
        }
      });

      previewCurrentSec = 0;
      recStartTime = performance.now();
      lastAnimTimestamp = performance.now();
      lastRafTimestamp = performance.now();
      lastKnownExportClipIdx = -1;

      try {
        mediaRecorder.start(500);
      } catch (startError) {
        console.error('MediaRecorder start failed:', startError);
        combinedStream.getTracks().forEach(track => track.stop());
        if (exportBgmGain) {
          try { exportBgmGain.disconnect(); } catch(e) {}
          exportBgmGain = null;
        }
        mediaRecorder = null;
        showToast('⚠️ Không thể bắt đầu ghi video. Hãy thử Chrome/Edge mới nhất hoặc giảm độ phân giải/FPS.');
        return;
      }
      isRecording = true;
      requestWakeLock(); // Bật WakeLock chống tắt màn hình

      // Web Worker nhịp đập chống trình duyệt đóng băng tab nền & hỗ trợ đồng bộ 60-120 FPS
      const workerIntervalMs = (exportFps >= 120) ? 8 : 16;
      try {
        const workerScript = `
          let t = null;
          self.onmessage = function(e) {
            const data = e.data;
            if (data === 'start' || (data && data.action === 'start')) {
              const ms = (data && data.interval) ? data.interval : 16;
              if (t) clearInterval(t);
              t = setInterval(() => self.postMessage('tick'), ms);
            } else if (data === 'stop' || (data && data.action === 'stop')) {
              if (t) clearInterval(t);
              t = null;
            }
          };
        `;
        const blob = new Blob([workerScript], { type: 'application/javascript' });
        exportWorker = new Worker(URL.createObjectURL(blob));
        exportWorker.onmessage = (e) => {
          // CHỈ kích hoạt tick khi tab đang bị ẩn (document.hidden), tuyệt đối không tranh chấp với RAF chính khi tab đang xem
          if (e.data === 'tick' && isRecording && document.hidden) {
            const now = performance.now();
            const minGap = (exportFps >= 120) ? 7.5 : 15;
            if (now - lastRafTimestamp >= minGap) {
              lastRafTimestamp = now;
              animate(now);
            }
          }
        };
        exportWorker.postMessage({ action: 'start', interval: workerIntervalMs });
      } catch(eWorker) {
        console.warn('Worker timer fallback:', eWorker);
      }

      // Giám sát khi người dùng chuyển sang tab khác
      origDocTitle = document.title;
      const onVisibilityChange = () => {
        if (!isRecording) return;
        if (document.hidden) {
          document.title = '⚠️ [ĐANG XUẤT VIDEO] Xin giữ mở tab Talk11!';
        } else {
          document.title = origDocTitle;
          scheduleNextFrame(); // Kích hoạt ngay chu kỳ RAF mượt mà khi quay lại tab
        }
      };
      document.addEventListener('visibilitychange', onVisibilityChange);

      // Vòng lặp timer phụ bổ trợ (chỉ kích hoạt nếu tab bị ẩn và RAF bị trình duyệt đóng băng)
      if (recordingIntervalTimer) clearInterval(recordingIntervalTimer);
      const fallbackMs = (exportFps >= 120) ? 8 : 16;
      recordingIntervalTimer = setInterval(() => {
        if (!isRecording) {
          clearInterval(recordingIntervalTimer);
          recordingIntervalTimer = null;
          return;
        }
        if (document.hidden) {
          const now = performance.now();
          const minGap = (exportFps >= 120) ? 7.5 : 15;
          if (now - lastRafTimestamp >= minGap) {
            lastRafTimestamp = now;
            animate(now);
          }
        }
      }, fallbackMs);

      const modalHeading = document.getElementById('modalHeading');
      if (modalHeading) {
        if (exportFps >= 120) {
          modalHeading.textContent = '🚀 ĐANG KẾT XUẤT VIDEO 120FPS SIÊU MƯỢT CỰC ĐẠI';
        } else if (exportFps >= 60) {
          modalHeading.textContent = '⚡ ĐANG KẾT XUẤT VIDEO 60FPS CHUẨN TRUYỀN HÌNH';
        } else {
          modalHeading.textContent = `🎬 ĐANG KẾT XUẤT VIDEO ${exportFps}FPS`;
        }
      }

      modalProgressBar.style.width = '0%';
      modalPercent.textContent = '0%';
      modalTimeElapsed.textContent = '00:00';
      modalTimeTotal.textContent = formatTime(targetExportSec);
      const modalDataSize = document.getElementById('modalDataSize');
      if (modalDataSize) modalDataSize.textContent = '0.0 MB';
      const modalEst = document.getElementById('modalEstimatedRemaining');
      if (modalEst) modalEst.textContent = `~${formatTime(targetExportSec)}`;

      exportModal.classList.add('show');
    }

    function stopExport() {
      if (exportBgmGain) {
        try { exportBgmGain.disconnect(); } catch(e) {}
        exportBgmGain = null;
      }
      if (exportWorker) {
        try {
          exportWorker.postMessage('stop');
          exportWorker.terminate();
        } catch(e) {}
        exportWorker = null;
      }
      document.title = origDocTitle;

      if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        try {
          if (mediaRecorder.state === 'recording') {
            mediaRecorder.stop();
          }
        } catch(e) {
          console.warn('MediaRecorder stop warning:', e);
        }
      }
      isRecording = false;
      isExportFinishing = false;
      releaseWakeLock();
      if (recordingIntervalTimer) {
        clearInterval(recordingIntervalTimer);
        recordingIntervalTimer = null;
      }
      scheduleNextFrame();
    }

    // Expose Export API for testing and automation
    window.startExport = startExport;
    window.stopExport = stopExport;

    btnCancelExport.addEventListener('click', () => {
      isExportCancelled = true;
      recordedChunks = [];
      stopExport();
      releaseWakeLock();
      if (recordingIntervalTimer) {
        clearInterval(recordingIntervalTimer);
        recordingIntervalTimer = null;
      }
      exportModal.classList.remove('show');
      showToast('🛑 Đã hủy kết xuất video an toàn!');
    });

    btnStopAndSaveNow.addEventListener('click', () => {
      stopExport();
    });

    if (btnQuickStudio60s) {
      btnQuickStudio60s.addEventListener('click', () => {
        startExport(getFinalExportDuration());
      });
    }

    // Slider inputs
    if (sliderCamDrift) sliderCamDrift.addEventListener('input', () => { valCamDrift.textContent = `${sliderCamDrift.value}%`; });
    if (sliderTvMotion) sliderTvMotion.addEventListener('input', () => { valTvMotion.textContent = `${sliderTvMotion.value}%`; });


    // WIRE UP MEDIA VAULT CONTROLS
    const btnRestoreVaultToTv = document.getElementById('btnRestoreVaultToTv');
    if (btnRestoreVaultToTv) {
      btnRestoreVaultToTv.addEventListener('click', () => {
        restoreVaultToTimeline();
      });
    }

    const btnUploadToVault = document.getElementById('btnUploadToVault');
    const inputVaultMultiFile = document.getElementById('inputVaultMultiFile');
    if (btnUploadToVault && inputVaultMultiFile) {
      btnUploadToVault.addEventListener('click', () => {
        inputVaultMultiFile.click();
      });
      inputVaultMultiFile.addEventListener('change', async (e) => {
        if (e.target.files && e.target.files.length > 0) {
          const fls = Array.from(e.target.files);
          for (const f of fls) {
            await saveMediaToVault(f, 'vault_direct');
          }
          showToast(`✓ Đã lưu ${fls.length} media vào kho!`);
        }
      });
    }

    const btnClearVault = document.getElementById('btnClearVault');
    if (btnClearVault) {
      btnClearVault.addEventListener('click', () => {
        clearAllVault();
      });
    }

    // Initialize All Components
    initCollapsibleSections();
    try { renderVaultUI(); } catch(eVault) {}
    renderWallScreensUI();
    syncDurationUI();
    renderRuler();
    renderTimelineTrackBlocks();
    updatePlayheadPosition(0);
    if (playbackTimeDisplay) {
      playbackTimeDisplay.textContent = `${formatTimePrecise(0)} / ${formatTimePrecise(totalDurationSec)}`;
    }
    try { render(0); } catch(e) {}
  
