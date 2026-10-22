/**
 * TALK11 BROADCAST STUDIO - UNDO / REDO HISTORY MANAGER
 * State snapshot capture, history undo/redo stack, and Ctrl+Z / Ctrl+Y shortcuts.
 */

    // ========================================================
    // UNDO / REDO STATE MANAGER (CTRL+Z / CTRL+Y)
    // ========================================================
    function captureAppStateSnapshot() {
      return {
        studentPosX,
        studentPosY,
        studentScale,
        studentFlipH,
        studentChromaEnabled,
        studentChromaMode,
        studentChromaTolerance,
        studentChromaFeather,
        studentChromaDespill,
        studentAiErodeRadius,
        studentMatteCoreProtect,
        studentMatteHairDetail,
        studentMattePreset,
        enablePlantRemoval,
        enableBeauty,
        beautySmoothness,
        beautyBrightness,
        beautyWarmth,
        beautyContrast,
        beautySaturation,
        beautySharpness,
        enableAutoLighting,
        studentMicVolume,
        currentVocalFilterMode,
        studentDenoiseIntensity,
        tvBorderColor,
        tvBorderWidth,
        selectedTvLayoutMode,
        selectedStudioTheme,
        selectedAspectRatio,
        showSubtitles,
        subPosX,
        subPosY,
        subScale,
        subtitlesList: JSON.parse(JSON.stringify(subtitlesList)),
        mediaSlots: JSON.parse(JSON.stringify(mediaSlots)),
        studentTimeOffset,
        studentCustomKeyColor,
        userMatteData: (hasUserMatteCorrections && userMatteCorrectionCanvas.width > 0) ? userMatteCorrectionCanvas.toDataURL() : null
      };
    }

    function updateUndoRedoButtons() {
      const btnUndo = document.getElementById('btnUndo');
      const btnRedo = document.getElementById('btnRedo');
      if (btnUndo) {
        btnUndo.disabled = (undoStack.length === 0);
        btnUndo.style.opacity = (undoStack.length === 0) ? '0.45' : '1.0';
      }
      if (btnRedo) {
        btnRedo.disabled = (redoStack.length === 0);
        btnRedo.style.opacity = (redoStack.length === 0) ? '0.45' : '1.0';
      }
    }

    function pushUndoState(actionName) {
      try {
        const snap = captureAppStateSnapshot();
        undoStack.push({ name: actionName || 'Thao tác', state: snap });
        if (undoStack.length > MAX_UNDO_STACK) undoStack.shift();
        redoStack.length = 0; // Clear redo on new action
        updateUndoRedoButtons();
      } catch (err) {
        console.warn('Push undo state error:', err);
      }
    }

    function restoreAppState(state) {
      if (!state) return;
      try {
        studentPosX = state.studentPosX ?? studentPosX;
        studentPosY = state.studentPosY ?? studentPosY;
        studentScale = state.studentScale ?? studentScale;
        studentFlipH = state.studentFlipH ?? studentFlipH;
        studentChromaEnabled = state.studentChromaEnabled ?? studentChromaEnabled;
        studentChromaMode = state.studentChromaMode ?? studentChromaMode;
        studentChromaTolerance = state.studentChromaTolerance ?? studentChromaTolerance;
        studentChromaFeather = state.studentChromaFeather ?? studentChromaFeather;
        studentChromaDespill = state.studentChromaDespill ?? studentChromaDespill;
        studentAiErodeRadius = state.studentAiErodeRadius ?? studentAiErodeRadius;
        studentMatteCoreProtect = state.studentMatteCoreProtect ?? studentMatteCoreProtect;
        studentMatteHairDetail = state.studentMatteHairDetail ?? studentMatteHairDetail;
        studentMattePreset = state.studentMattePreset ?? studentMattePreset;
        enablePlantRemoval = state.enablePlantRemoval ?? enablePlantRemoval;
        enableBeauty = state.enableBeauty ?? enableBeauty;
        beautySmoothness = state.beautySmoothness ?? beautySmoothness;
        beautyBrightness = state.beautyBrightness ?? beautyBrightness;
        beautyWarmth = state.beautyWarmth ?? beautyWarmth;
        beautyContrast = state.beautyContrast ?? beautyContrast;
        beautySaturation = state.beautySaturation ?? beautySaturation;
        beautySharpness = state.beautySharpness ?? beautySharpness;
        enableAutoLighting = state.enableAutoLighting ?? enableAutoLighting;
        studentMicVolume = state.studentMicVolume ?? studentMicVolume;
        currentVocalFilterMode = state.currentVocalFilterMode ?? currentVocalFilterMode;
        studentDenoiseIntensity = state.studentDenoiseIntensity ?? studentDenoiseIntensity;
        tvBorderColor = state.tvBorderColor ?? tvBorderColor;
        tvBorderWidth = state.tvBorderWidth ?? tvBorderWidth;
        selectedTvLayoutMode = state.selectedTvLayoutMode ?? selectedTvLayoutMode;
        selectedStudioTheme = state.selectedStudioTheme ?? selectedStudioTheme;
        showSubtitles = state.showSubtitles ?? showSubtitles;
        subPosX = state.subPosX ?? subPosX;
        subPosY = state.subPosY ?? subPosY;
        subScale = state.subScale ?? subScale;
        studentTimeOffset = state.studentTimeOffset ?? studentTimeOffset;
        studentCustomKeyColor = state.studentCustomKeyColor ?? studentCustomKeyColor;

        if (state.userMatteData) {
          const uImg = new Image();
          uImg.onload = () => {
            if (userMatteCorrectionCanvas.width > 0 && userMatteCorrectionCanvas.height > 0) {
              userMatteCorrectionCtx.clearRect(0, 0, userMatteCorrectionCanvas.width, userMatteCorrectionCanvas.height);
              userMatteCorrectionCtx.drawImage(uImg, 0, 0, userMatteCorrectionCanvas.width, userMatteCorrectionCanvas.height);
              hasUserMatteCorrections = true;
              forceChromaReprocess = true;
              try { render(previewCurrentSec); } catch(err) {}
            }
          };
          uImg.src = state.userMatteData;
        } else if (state.userMatteData === null && hasUserMatteCorrections) {
          if (userMatteCorrectionCanvas.width > 0 && userMatteCorrectionCanvas.height > 0) {
            userMatteCorrectionCtx.clearRect(0, 0, userMatteCorrectionCanvas.width, userMatteCorrectionCanvas.height);
          }
          hasUserMatteCorrections = false;
          forceChromaReprocess = true;
        }

        if (state.subtitlesList) subtitlesList = JSON.parse(JSON.stringify(state.subtitlesList));
        if (state.mediaSlots) mediaSlots = JSON.parse(JSON.stringify(state.mediaSlots));

        // Sync all UI inputs
        const sX = document.getElementById('sliderStudentPosX'); if (sX) sX.value = studentPosX;
        const lX = document.getElementById('valStudentPosX'); if (lX) lX.textContent = `${studentPosX}px`;
        const sY = document.getElementById('sliderStudentPosY'); if (sY) sY.value = studentPosY;
        const lY = document.getElementById('valStudentPosY'); if (lY) lY.textContent = `${studentPosY}px`;
        const sSc = document.getElementById('sliderStudentScale'); if (sSc) sSc.value = Math.round(studentScale * 100);
        const lSc = document.getElementById('valStudentScale'); if (lSc) lSc.textContent = `${Math.round(studentScale * 100)}%`;
        const chkFlip = document.getElementById('chkStudentFlipH'); if (chkFlip) chkFlip.checked = studentFlipH;

        const sSharp = document.getElementById('sliderBeautySharpness'); if (sSharp) sSharp.value = beautySharpness;
        const lSharp = document.getElementById('valBeautySharpness'); if (lSharp) lSharp.textContent = `${beautySharpness}%`;
        const chkBrt = document.getElementById('chkBrtAutoLighting'); if (chkBrt) chkBrt.checked = enableAutoLighting;
        const chkWizBrt = document.getElementById('chkWizAutoLighting'); if (chkWizBrt) chkWizBrt.checked = enableAutoLighting;

        const sDenoise = document.getElementById('sliderStudentDenoise'); if (sDenoise) sDenoise.value = studentDenoiseIntensity;
        const lDenoise = document.getElementById('valStudentDenoise'); if (lDenoise) lDenoise.textContent = `${studentDenoiseIntensity}%`;

        const sTol = document.getElementById('sliderChromaTolerance');
        const lTol = document.getElementById('valChromaTolerance');
        const sWizTol = document.getElementById('sliderWizCutoutTightness');
        const lWizTol = document.getElementById('valWizCutoutTightness');
        const tolPct = Math.round((studentChromaTolerance > 1 ? studentChromaTolerance : studentChromaTolerance * 100));
        if (sTol) sTol.value = tolPct;
        if (lTol) lTol.textContent = `${tolPct}%`;
        if (sWizTol) sWizTol.value = tolPct;
        if (lWizTol) lWizTol.textContent = `${tolPct}%`;

        const sErode = document.getElementById('sliderAiErode');
        const lErode = document.getElementById('valAiErode');
        const sWizErode = document.getElementById('sliderWizAiErode');
        const lWizErode = document.getElementById('valWizAiErode');
        if (sErode) sErode.value = studentAiErodeRadius;
        if (lErode) lErode.textContent = `${studentAiErodeRadius}px`;
        if (sWizErode) sWizErode.value = studentAiErodeRadius;
        if (lWizErode) lWizErode.textContent = `${studentAiErodeRadius}px`;

        const sCoreProt = document.getElementById('sliderMatteCoreProtect');
        const lCoreProt = document.getElementById('valMatteCoreProtect');
        if (sCoreProt) sCoreProt.value = studentMatteCoreProtect;
        if (lCoreProt) lCoreProt.textContent = `${studentMatteCoreProtect}%`;

        const sHairDet = document.getElementById('sliderMatteHairDetail');
        const lHairDet = document.getElementById('valMatteHairDetail');
        if (sHairDet) sHairDet.value = studentMatteHairDetail;
        if (lHairDet) lHairDet.textContent = `${studentMatteHairDetail}%`;

        const presetBtns = {
          ultra: document.getElementById('btnPresetMatteUltra'),
          davinci: document.getElementById('btnPresetMatteDaVinci'),
          photoshop: document.getElementById('btnPresetMattePhotoshop'),
          capcut: document.getElementById('btnPresetMatteCapCut')
        };
        const wizPresetBtns = {
          ultra: document.getElementById('btnWizPresetUltra'),
          davinci: document.getElementById('btnWizPresetDaVinci'),
          photoshop: document.getElementById('btnWizPresetPhotoshop')
        };
        Object.values(presetBtns).forEach(b => b?.classList.remove('active'));
        Object.values(wizPresetBtns).forEach(b => b?.classList.remove('active'));
        if (presetBtns[studentMattePreset]) presetBtns[studentMattePreset].classList.add('active');
        if (wizPresetBtns[studentMattePreset]) wizPresetBtns[studentMattePreset].classList.add('active');

        if (typeof applyVocalFilterMode === 'function') applyVocalFilterMode(currentVocalFilterMode);
        if (typeof setStudentBgMode === 'function') setStudentBgMode(studentChromaMode);
        if (typeof syncDurationUI === 'function') syncDurationUI();
        if (typeof renderTimelineTrackBlocks === 'function') renderTimelineTrackBlocks();
        try { render(previewCurrentSec); } catch (e) {}
      } catch (err) {
        console.warn('Restore app state error:', err);
      }
      updateUndoRedoButtons();
    }

    function executeUndo() {
      if (undoStack.length === 0) {
        showToast('ℹ️ Không có bước nào để hoàn tác.');
        return;
      }
      const currentSnap = captureAppStateSnapshot();
      const prev = undoStack.pop();
      redoStack.push({ name: prev.name, state: currentSnap });
      restoreAppState(prev.state);
      showToast(`↩️ Hoàn tác: ${prev.name}`);
    }

    function executeRedo() {
      if (redoStack.length === 0) {
        showToast('ℹ️ Không có bước nào để làm lại.');
        return;
      }
      const currentSnap = captureAppStateSnapshot();
      const next = redoStack.pop();
      undoStack.push({ name: next.name, state: currentSnap });
      restoreAppState(next.state);
      showToast(`↪️ Làm lại: ${next.name}`);
    }

    // Expose Undo/Redo & Snapshot API
    window.captureAppStateSnapshot = captureAppStateSnapshot;
    window.restoreAppState = restoreAppState;
    window.executeUndo = executeUndo;
    window.executeRedo = executeRedo;

    // Attach global shortcut listener
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        if (e.shiftKey) {
          executeRedo();
        } else {
          executeUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || e.key === 'Y')) {
        e.preventDefault();
        executeRedo();
      }
    });

    document.getElementById('btnUndo')?.addEventListener('click', executeUndo);
    document.getElementById('btnRedo')?.addEventListener('click', executeRedo);


