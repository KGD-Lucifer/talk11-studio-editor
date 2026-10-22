/**
 * TALK11 BROADCAST STUDIO - AUDIO ENGINE, WEB AUDIO SYNTHESIZER & VOICE PROCESSOR
 * 10 studio sound effects, student audio noise reduction, dynamic ducking, and AI-VAD silence cutter.
 */

    // ========================================================
    // CUSTOM SOCIAL MEDIA FONTS SYSTEM (INDEXEDDB PERSISTED)
    // ========================================================
    const FONT_DB_NAME = 'TALK11_FONTS_DB';
    const FONT_STORE = 'custom_fonts';
    let fontDbInstance = null;
    let customFontList = [];
    let currentSelectedFont = 'Be Vietnam Pro';

    function getFontDB() {
      return new Promise((resolve, reject) => {
        if (fontDbInstance) return resolve(fontDbInstance);
        const req = indexedDB.open(FONT_DB_NAME, 1);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(FONT_STORE)) {
            db.createObjectStore(FONT_STORE, { keyPath: 'name' });
          }
        };
        req.onsuccess = (e) => {
          fontDbInstance = e.target.result;
          resolve(fontDbInstance);
        };
        req.onerror = (e) => reject(e.target.error);
      });
    }

    async function saveCustomFontToDB(fontName, fileName, arrayBuffer) {
      try {
        const db = await getFontDB();
        const tx = db.transaction(FONT_STORE, 'readwrite');
        tx.objectStore(FONT_STORE).put({
          name: fontName,
          fileName: fileName,
          buffer: arrayBuffer,
          createdAt: Date.now()
        });
      } catch (err) {
        console.warn('Save font DB error:', err);
      }
    }

    async function loadAllCustomFontsFromDB() {
      try {
        const db = await getFontDB();
        return new Promise((resolve) => {
          const tx = db.transaction(FONT_STORE, 'readonly');
          const req = tx.objectStore(FONT_STORE).getAll();
          req.onsuccess = async () => {
            const items = req.result || [];
            for (const item of items) {
              try {
                const fontFace = new FontFace(item.name, item.buffer);
                await fontFace.load();
                document.fonts.add(fontFace);
                if (!customFontList.some(f => f.name === item.name)) {
                  customFontList.push({ name: item.name, fileName: item.fileName });
                }
              } catch (e) {
                console.warn('Load font item error:', item.name, e);
              }
            }
            updateFontSelectorsUI();
            resolve(customFontList);
          };
          req.onerror = () => resolve([]);
        });
      } catch (err) {
        console.warn('Load all fonts error:', err);
        return [];
      }
    }

    async function deleteCustomFontFromDB(fontName) {
      try {
        const db = await getFontDB();
        const tx = db.transaction(FONT_STORE, 'readwrite');
        tx.objectStore(FONT_STORE).delete(fontName);
        customFontList = customFontList.filter(f => f.name !== fontName);
        if (currentSelectedFont === fontName) {
          currentSelectedFont = 'Be Vietnam Pro';
        }
        updateFontSelectorsUI();
        try { render(previewCurrentSec); } catch (e) {}
        showToast(`🗑️ Đã xóa phông chữ: ${fontName}`);
      } catch (err) {
        console.warn('Delete font error:', err);
      }
    }

    async function handleCustomFontFileUpload(files) {
      if (!files || files.length === 0) return;
      let loadedCount = 0;
      for (const file of Array.from(files)) {
        const ext = file.name.split('.').pop().toLowerCase();
        if (!['ttf', 'otf', 'woff', 'woff2'].includes(ext)) {
          showToast(`⚠️ File "${file.name}" không phải định dạng font (.ttf, .otf, .woff, .woff2)!`);
          continue;
        }
        let cleanFontName = file.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_\s-]/g, '').trim();
        if (!cleanFontName) cleanFontName = 'CustomFont_' + Date.now();
        try {
          const buffer = await file.arrayBuffer();
          const fontFace = new FontFace(cleanFontName, buffer);
          await fontFace.load();
          document.fonts.add(fontFace);
          await saveCustomFontToDB(cleanFontName, file.name, buffer);
          if (!customFontList.some(f => f.name === cleanFontName)) {
            customFontList.push({ name: cleanFontName, fileName: file.name });
          }
          currentSelectedFont = cleanFontName;
          loadedCount++;
        } catch (eFont) {
          console.error('Lỗi nạp font:', eFont);
          showToast(`⚠️ Không thể nạp font "${file.name}": định dạng lỗi.`);
        }
      }
      if (loadedCount > 0) {
        updateFontSelectorsUI();
        try { render(previewCurrentSec); } catch (e) {}
        showToast(`✨ Đã nạp thành công ${loadedCount} phông chữ mới từ mạng xã hội!`);
      }
    }

    function updateFontSelectorsUI() {
      const select1 = document.getElementById('selectAppFont');
      const select2 = document.getElementById('wizSelectFont');
      const badgeContainer = document.getElementById('customFontsBadgeContainer');
      const fontBadge = document.getElementById('fontCountBadge');

      const baseFonts = [
        { value: 'Be Vietnam Pro', label: '★ Be Vietnam Pro (Mặc định chuẩn)' },
        { value: 'Montserrat', label: '🔥 Montserrat (Đậm nét Vlog)' },
        { value: 'Anton', label: '⚡ Anton (Tin nóng CapCut)' },
        { value: 'Baloo 2', label: '🎈 Baloo 2 (Bo tròn BTV Nhí)' },
        { value: 'Lexend', label: '📖 Lexend (Rõ ràng giáo dục)' },
        { value: 'Comfortaa', label: '🌸 Comfortaa (Tròn trịa nhẹ nhàng)' },
        { value: 'Playfair Display', label: '🏛️ Playfair (Sang trọng tài liệu)' }
      ];

      [select1, select2].forEach(sel => {
        if (!sel) return;
        const curVal = currentSelectedFont || sel.value || 'Be Vietnam Pro';
        sel.innerHTML = '';
        baseFonts.forEach(bf => {
          const opt = document.createElement('option');
          opt.value = bf.value;
          opt.textContent = bf.label;
          if (bf.value === curVal) opt.selected = true;
          sel.appendChild(opt);
        });

        if (customFontList.length > 0) {
          const optGroup = document.createElement('optgroup');
          optGroup.label = '── Phông Bạn Tự Nạp Từ MXH ──';
          customFontList.forEach(cf => {
            const opt = document.createElement('option');
            opt.value = cf.name;
            opt.textContent = `✨ ${cf.name}`;
            if (cf.name === curVal) opt.selected = true;
            optGroup.appendChild(opt);
          });
          sel.appendChild(optGroup);
        }
        sel.value = currentSelectedFont;
      });

      if (fontBadge) {
        fontBadge.textContent = `${baseFonts.length + customFontList.length} Font Sẵn Sàng`;
      }

      if (badgeContainer) {
        badgeContainer.innerHTML = '';
        customFontList.forEach(cf => {
          const badge = document.createElement('span');
          badge.style.display = 'inline-flex';
          badge.style.alignItems = 'center';
          badge.style.gap = '4px';
          badge.style.fontSize = '9px';
          badge.style.background = 'rgba(255,107,0,0.18)';
          badge.style.color = '#FFB703';
          badge.style.border = '1px solid rgba(255,107,0,0.4)';
          badge.style.padding = '1px 6px';
          badge.style.borderRadius = '5px';
          badge.innerHTML = `<span>✨ ${cf.name}</span><span class="del-font" data-name="${cf.name}" style="cursor: pointer; font-weight: 800; color: #F87171; margin-left: 2px;" title="Xóa phông này">×</span>`;
          badge.querySelector('.del-font')?.addEventListener('click', (e) => {
            e.stopPropagation();
            deleteCustomFontFromDB(cf.name);
          });
          badgeContainer.appendChild(badge);
        });
      }
    }

    // ========================================================
    // CUSTOM SOCIAL MEDIA SOUND FX SYSTEM (INDEXEDDB PERSISTED)
    // ========================================================
    const SFX_DB_NAME = 'TALK11_CUSTOM_SFX_DB';
    const SFX_STORE = 'custom_sfx';
    let sfxDbInstance = null;
    let customSfxList = [];

    function getSfxDB() {
      return new Promise((resolve, reject) => {
        if (sfxDbInstance) return resolve(sfxDbInstance);
        const req = indexedDB.open(SFX_DB_NAME, 1);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(SFX_STORE)) {
            db.createObjectStore(SFX_STORE, { keyPath: 'id' });
          }
        };
        req.onsuccess = (e) => {
          sfxDbInstance = e.target.result;
          resolve(sfxDbInstance);
        };
        req.onerror = (e) => reject(e.target.error);
      });
    }

    async function saveCustomSfxToDB(item) {
      try {
        const db = await getSfxDB();
        const tx = db.transaction(SFX_STORE, 'readwrite');
        tx.objectStore(SFX_STORE).put({
          id: item.id,
          name: item.name,
          blob: item.blob,
          duration: item.duration,
          createdAt: Date.now()
        });
      } catch (err) {
        console.warn('Save custom SFX error:', err);
      }
    }

    async function loadAllCustomSfxFromDB() {
      try {
        const db = await getSfxDB();
        const actx = getAudioCtx();
        return new Promise((resolve) => {
          const tx = db.transaction(SFX_STORE, 'readonly');
          const req = tx.objectStore(SFX_STORE).getAll();
          req.onsuccess = async () => {
            const items = req.result || [];
            customSfxList = [];
            for (const it of items) {
              try {
                const arrayBuffer = await it.blob.arrayBuffer();
                const bufferForDecode = arrayBuffer.slice(0);
                const audioBuffer = await actx.decodeAudioData(bufferForDecode);
                customSfxList.push({
                  id: it.id,
                  name: it.name,
                  blob: it.blob,
                  buffer: audioBuffer,
                  duration: audioBuffer.duration
                });
              } catch (e) {
                console.warn('Decode custom SFX error:', it.name, e);
              }
            }
            renderSoundFXUI();
            resolve(customSfxList);
          };
          req.onerror = () => resolve([]);
        });
      } catch (err) {
        console.warn('Load all custom SFX error:', err);
        return [];
      }
    }

    async function deleteCustomSfxFromDB(sfxId) {
      try {
        const db = await getSfxDB();
        const tx = db.transaction(SFX_STORE, 'readwrite');
        tx.objectStore(SFX_STORE).delete(sfxId);
        customSfxList = customSfxList.filter(s => s.id !== sfxId);
        soundFxTimeline = soundFxTimeline.filter(s => s.sfxId !== sfxId);
        renderSoundFXUI();
        showToast('🗑️ Đã xóa âm thanh tự nạp khỏi kho!');
      } catch (err) {
        console.warn('Delete custom SFX error:', err);
      }
    }

    async function handleCustomSfxUpload(files) {
      if (!files || files.length === 0) return;
      const actx = getAudioCtx();
      let loadedCount = 0;
      for (const file of Array.from(files)) {
        const isAudio = file.type.startsWith('audio/') || /\.(mp3|wav|m4a|aac|ogg|weba|flac)$/i.test(file.name);
        if (!isAudio) {
          showToast(`⚠️ File "${file.name}" không phải định dạng âm thanh (.mp3, .wav, .m4a, .aac, .ogg)!`);
          continue;
        }
        const cleanName = file.name.replace(/\.[^/.]+$/, '').trim() || 'Audio_' + Date.now();
        try {
          const arrayBuffer = await file.arrayBuffer();
          const bufferForDecode = arrayBuffer.slice(0);
          const audioBuffer = await actx.decodeAudioData(bufferForDecode);
          const sfxId = 'sfx_custom_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
          const item = {
            id: sfxId,
            name: `🎵 ${cleanName}`,
            blob: file,
            buffer: audioBuffer,
            duration: audioBuffer.duration
          };
          customSfxList.push(item);
          await saveCustomSfxToDB(item);
          loadedCount++;
        } catch (eAudio) {
          console.error('Lỗi giải mã audio:', eAudio);
          showToast(`⚠️ Không thể nạp âm thanh "${file.name}": định dạng nén không tương thích.`);
        }
      }
      if (loadedCount > 0) {
        renderSoundFXUI();
        showToast(`✨ Đã nạp thành công ${loadedCount} Sound FX từ mạng xã hội vào kho!`);
      }
    }

    // ----------------------------------------------------
    // WEB AUDIO SYNTHESIZER (10 SOUNDS CHUẨN VLOG & PHÓNG SỰ + CUSTOM SFX)
    // ----------------------------------------------------
    let sharedAudioCtx = null;
    function getAudioCtx() {
      if (!sharedAudioCtx) {
        sharedAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (sharedAudioCtx.state === 'suspended') sharedAudioCtx.resume();
      return sharedAudioCtx;
    }

    // ========================================================
    // STUDENT VIDEO AUDIO ENGINE: NOISE REDUCTION, VOCAL ISOLATION, VOLUME & SILENCE CUTTER
    // ========================================================
    function setupStudentAudioChain(actx) {
      if (!actx || !studentVideoElem) return null;
      if (!studentAudioChain) {
        try {
          if (!studentVideoElem._actxSource) {
            studentVideoElem._actxSource = actx.createMediaElementSource(studentVideoElem);
          }

          // 1. Highpass Filter (Cuts deep AC rumble & desk thumps < 95Hz)
          const highpass = actx.createBiquadFilter();
          highpass.type = 'highpass';
          highpass.frequency.setValueAtTime(95, actx.currentTime);
          highpass.Q.setValueAtTime(0.8, actx.currentTime);

          // 2. Power Hum Notch Filters (50Hz & 60Hz ground hum)
          const notch50 = actx.createBiquadFilter();
          notch50.type = 'notch';
          notch50.frequency.setValueAtTime(50, actx.currentTime);
          notch50.Q.setValueAtTime(4.0, actx.currentTime);

          const notch60 = actx.createBiquadFilter();
          notch60.type = 'notch';
          notch60.frequency.setValueAtTime(60, actx.currentTime);
          notch60.Q.setValueAtTime(4.0, actx.currentTime);

          // 3. De-Esser Notch Filter (Tames harsh sibilance around 6.8kHz)
          const deEsser = actx.createBiquadFilter();
          deEsser.type = 'peaking';
          deEsser.frequency.setValueAtTime(6800, actx.currentTime);
          deEsser.Q.setValueAtTime(2.5, actx.currentTime);
          deEsser.gain.setValueAtTime(-5.0, actx.currentTime);

          // 4. Vocal Formant Presence Filter (Crystal clear speech intelligibility: 2.9kHz)
          const vocalPresence = actx.createBiquadFilter();
          vocalPresence.type = 'peaking';
          vocalPresence.frequency.setValueAtTime(2900, actx.currentTime);
          vocalPresence.Q.setValueAtTime(1.1, actx.currentTime);
          vocalPresence.gain.setValueAtTime(5.5, actx.currentTime);

          // 5. Vocal Body Warmth (Chest resonance for child voice: 260Hz)
          const vocalWarmth = actx.createBiquadFilter();
          vocalWarmth.type = 'peaking';
          vocalWarmth.frequency.setValueAtTime(260, actx.currentTime);
          vocalWarmth.Q.setValueAtTime(1.0, actx.currentTime);
          vocalWarmth.gain.setValueAtTime(2.0, actx.currentTime);

          // 6. Lowpass Anti-Hiss Filter (Cuts sharp room hiss > 9.5kHz)
          const lowpass = actx.createBiquadFilter();
          lowpass.type = 'lowpass';
          lowpass.frequency.setValueAtTime(9500, actx.currentTime);
          lowpass.Q.setValueAtTime(0.7, actx.currentTime);

          // 7. Dynamic Noise Gate & Broadcast Leveler Compressor
          const compressor = actx.createDynamicsCompressor();
          compressor.threshold.setValueAtTime(-26, actx.currentTime);
          compressor.knee.setValueAtTime(10, actx.currentTime);
          compressor.ratio.setValueAtTime(5.5, actx.currentTime);
          compressor.attack.setValueAtTime(0.002, actx.currentTime);
          compressor.release.setValueAtTime(0.16, actx.currentTime);

          // 8. Master Gain node (Volume 0% to 250%)
          const gainNode = actx.createGain();
          gainNode.gain.setValueAtTime(studentMicVolume, actx.currentTime);

          // Chain nodes together
          studentVideoElem._actxSource.connect(highpass);
          highpass.connect(notch50);
          notch50.connect(notch60);
          notch60.connect(deEsser);
          deEsser.connect(vocalPresence);
          vocalPresence.connect(vocalWarmth);
          vocalWarmth.connect(lowpass);
          lowpass.connect(compressor);
          compressor.connect(gainNode);
          gainNode.connect(actx.destination);

          studentAudioChain = {
            highpass,
            notch50,
            notch60,
            deEsser,
            vocalPresence,
            vocalWarmth,
            lowpass,
            compressor,
            gainNode
          };
        } catch(e) {
          console.warn('Init student audio graph error:', e);
        }
      }

      applyVocalFilterMode(currentVocalFilterMode);
      return studentAudioChain;
    }

    function applyVocalFilterMode(mode) {
      currentVocalFilterMode = mode || 'vocal_isolate';
      const badge = document.getElementById('badgeVoiceEnhanceStatus');
      const selectWiz = document.getElementById('selectWizVocalClean');
      if (selectWiz && selectWiz.value !== currentVocalFilterMode) {
        selectWiz.value = currentVocalFilterMode;
      }

      document.querySelectorAll('#vocalFilterPills .btn-tint-pill').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-vocal') === currentVocalFilterMode);
      });

      if (!studentAudioChain) return;
      const { highpass, deEsser, vocalPresence, vocalWarmth, lowpass, compressor } = studentAudioChain;
      const actx = getAudioCtx();
      const t = actx.currentTime;

      // Adjust threshold according to denoise intensity slider (0 - 100%)
      const intensity = (typeof studentDenoiseIntensity === 'number') ? (studentDenoiseIntensity / 100) : 0.75;

      if (currentVocalFilterMode === 'none') {
        highpass.frequency.setValueAtTime(20, t);
        if (deEsser) deEsser.gain.setValueAtTime(0, t);
        vocalPresence.gain.setValueAtTime(0, t);
        if (vocalWarmth) vocalWarmth.gain.setValueAtTime(0, t);
        lowpass.frequency.setValueAtTime(22000, t);
        compressor.threshold.setValueAtTime(0, t);
        if (badge) badge.textContent = 'Âm Thanh Gốc';
      } else if (currentVocalFilterMode === 'standard') {
        highpass.frequency.setValueAtTime(85, t);
        if (deEsser) deEsser.gain.setValueAtTime(-3.0 * intensity, t);
        vocalPresence.gain.setValueAtTime(3.0 * intensity, t);
        if (vocalWarmth) vocalWarmth.gain.setValueAtTime(1.5, t);
        lowpass.frequency.setValueAtTime(10000, t);
        compressor.threshold.setValueAtTime(-18 - 8 * intensity, t);
        compressor.ratio.setValueAtTime(3.5, t);
        if (badge) badge.textContent = 'Khử Ồn Phòng';
      } else if (currentVocalFilterMode === 'vocal_isolate') {
        highpass.frequency.setValueAtTime(105, t);
        if (deEsser) deEsser.gain.setValueAtTime(-6.0 * intensity, t);
        vocalPresence.gain.setValueAtTime(6.0 * intensity, t);
        if (vocalWarmth) vocalWarmth.gain.setValueAtTime(2.5, t);
        lowpass.frequency.setValueAtTime(8500, t);
        compressor.threshold.setValueAtTime(-24 - 10 * intensity, t);
        compressor.ratio.setValueAtTime(6.0, t);
        if (badge) badge.textContent = 'Tách Lời BTV Nhí';
      } else if (currentVocalFilterMode === 'studio_presence') {
        highpass.frequency.setValueAtTime(115, t);
        if (deEsser) deEsser.gain.setValueAtTime(-7.0 * intensity, t);
        vocalPresence.gain.setValueAtTime(7.5 * intensity, t);
        if (vocalWarmth) vocalWarmth.gain.setValueAtTime(3.0, t);
        lowpass.frequency.setValueAtTime(8000, t);
        compressor.threshold.setValueAtTime(-28 - 10 * intensity, t);
        compressor.ratio.setValueAtTime(7.0, t);
        if (badge) badge.textContent = 'Studio Vocal Broadcast';
      } else if (currentVocalFilterMode === 'ai_boost') {
        highpass.frequency.setValueAtTime(125, t);
        if (deEsser) deEsser.gain.setValueAtTime(-8.0 * intensity, t);
        vocalPresence.gain.setValueAtTime(8.5 * intensity, t);
        if (vocalWarmth) vocalWarmth.gain.setValueAtTime(2.0, t);
        lowpass.frequency.setValueAtTime(7500, t);
        compressor.threshold.setValueAtTime(-30 - 10 * intensity, t);
        compressor.ratio.setValueAtTime(8.0, t);
        if (badge) badge.textContent = 'Siêu Tách Lời AI';
      }
    }

    function setStudentVolume(val) {
      studentMicVolume = Math.max(0, Math.min(2.5, val / 100));
      const pct = Math.round(studentMicVolume * 100);

      // Update Sliders and Labels
      const s1 = document.getElementById('sliderStudentVolume');
      const s2 = document.getElementById('sliderWizStudentVolume');
      const l1 = document.getElementById('valStudentVolume');
      const l2 = document.getElementById('valWizStudentVolume');

      if (s1 && parseInt(s1.value) !== pct) s1.value = pct;
      if (s2 && parseInt(s2.value) !== pct) s2.value = pct;
      if (l1) l1.textContent = `${pct}%`;
      if (l2) l2.textContent = `${pct}%`;

      if (studentAudioChain && studentAudioChain.gainNode) {
        studentAudioChain.gainNode.gain.setValueAtTime(studentMicVolume, getAudioCtx().currentTime);
      }
      if (studentVideoElem) {
        studentVideoElem.volume = Math.min(1.0, studentMicVolume);
        studentVideoElem.muted = (studentMicVolume === 0);
      }
    }

    // ----------------------------------------------------
    // ADVANCED AI-VAD & BREATH CUTTER ENGINE (TỰ ĐỘNG CẮT KHOẢNG LẶNG, LẤY HƠI & TẠP ÂM PHI NGÔN NGỮ)
    // ----------------------------------------------------
    async function analyzeVideoAudioForSilence(blob, sensitivity = 'standard') {
      try {
        const actx = getAudioCtx();
        const arrayBuffer = await blob.arrayBuffer();
        const bufferForDecode = arrayBuffer.slice(0);
        const audioBuffer = await actx.decodeAudioData(bufferForDecode);

        const channelData = audioBuffer.getChannelData(0);
        const sampleRate = audioBuffer.sampleRate;
        const totalSamples = channelData.length;
        const duration = audioBuffer.duration;

        if (totalSamples < sampleRate * 0.4) return [];

        // 1. Phân chia khung 30ms chuẩn phòng thu
        const windowSec = 0.03; // 30ms window
        const windowSize = Math.floor(sampleRate * windowSec);
        const numWindows = Math.floor(totalSamples / windowSize);

        const frameRms = new Float32Array(numWindows);
        const sortedRms = [];

        for (let i = 0; i < numWindows; i++) {
          let sumSq = 0;
          const startIdx = i * windowSize;
          for (let j = 0; j < windowSize; j++) {
            const v = channelData[startIdx + j];
            sumSq += v * v;
          }
          const rms = Math.sqrt(sumSq / windowSize);
          frameRms[i] = rms;
          sortedRms.push(rms);
        }

        // 2. Ngưỡng âm thanh thích ứng tự nhiên (Adaptive Noise Floor)
        sortedRms.sort((a, b) => a - b);
        const noiseFloorIdx = Math.floor(numWindows * 0.15);
        const noiseFloor = Math.max(0.003, sortedRms[noiseFloorIdx]);

        // Cấu hình chuẩn CapCut / Premiere:
        // Cắt sạch khoảng lặng và tiếng thở/lấy hơi giữa các câu nhưng KHÔNG cắt vụn từ ngữ trong câu
        let threshold = Math.max(noiseFloor * 2.2, 0.018);
        let minSilenceDur = 0.42; // Chuẩn: 420ms (nghỉ câu & lấy hơi rõ rệt)
        let leadInPadding = 0.08; // 80ms: bảo vệ âm bật và chuyển động khẩu hình tự nhiên
        let leadOutPadding = 0.09; // 90ms: giữ trọn đuôi câu, không bị giật tiếng

        if (sensitivity === 'tight') {
          threshold = Math.max(noiseFloor * 2.5, 0.022);
          minSilenceDur = 0.32; // 320ms: gọn gàng
          leadInPadding = 0.06;
          leadOutPadding = 0.07;
        } else if (sensitivity === 'relaxed') {
          threshold = Math.max(noiseFloor * 1.8, 0.014);
          minSilenceDur = 0.60; // 600ms
          leadInPadding = 0.10;
          leadOutPadding = 0.12;
        }

        const isSilent = new Uint8Array(numWindows);
        for (let i = 0; i < numWindows; i++) {
          isSilent[i] = (frameRms[i] < threshold) ? 1 : 0;
        }

        // 3. Gom các đoạn lặng & lấy hơi thành danh sách phân đoạn cắt
        const minSilentWindows = Math.floor(minSilenceDur / windowSec);
        const segments = [];
        let inSilence = false;
        let silenceStartWin = 0;

        for (let i = 0; i < numWindows; i++) {
          if (isSilent[i] === 1) {
            if (!inSilence) {
              inSilence = true;
              silenceStartWin = i;
            }
          } else {
            if (inSilence) {
              inSilence = false;
              const len = i - silenceStartWin;
              if (len >= minSilentWindows) {
                let startSec = silenceStartWin * windowSec + leadOutPadding;
                let endSec = i * windowSec - leadInPadding;

                if (startSec < 0.10) startSec = 0.10;
                if (endSec > duration - 0.10) endSec = duration - 0.10;

                // Chỉ cắt các khoảng lặng đủ lớn (> 0.20s) để tránh nháy giật khung hình
                if (endSec > startSec + 0.20) {
                  segments.push({
                    start: parseFloat(startSec.toFixed(2)),
                    end: parseFloat(endSec.toFixed(2)),
                    dur: parseFloat((endSec - startSec).toFixed(2))
                  });
                }
              }
            }
          }
        }

        if (inSilence && (numWindows - silenceStartWin) >= minSilentWindows) {
          let startSec = silenceStartWin * windowSec + leadOutPadding;
          let endSec = duration;
          if (endSec > startSec + 0.20) {
            segments.push({
              start: parseFloat(startSec.toFixed(2)),
              end: parseFloat(endSec.toFixed(2)),
              dur: parseFloat((endSec - startSec).toFixed(2))
            });
          }
        }

        return segments;
      } catch (err) {
        console.warn('Audio silence scan error:', err);
        return [];
      }
    }

    function buildStitchedSpeechClips(rawDuration, silences) {
      const baseDur = Number(rawDuration) || 60;
      if (baseDur <= 0) return [];
      if (!silences || silences.length === 0) {
        return [{
          clipIndex: 0,
          origStart: 0,
          origEnd: baseDur,
          timelineStart: 0,
          timelineEnd: baseDur,
          duration: baseDur
        }];
      }

      // 1. Chuẩn hóa & sắp xếp các khoảng im lặng
      const sortedSilences = [...silences]
        .map(s => ({
          start: Math.max(0, Math.min(baseDur, Number(s.start) || 0)),
          end: Math.max(0, Math.min(baseDur, Number(s.end) || 0))
        }))
        .filter(s => s.end > s.start + 0.05)
        .sort((a, b) => a.start - b.start);

      // 2. Gộp các khoảng im lặng chạm/đè nhau
      const mergedSilences = [];
      for (const s of sortedSilences) {
        if (mergedSilences.length === 0) {
          mergedSilences.push({ start: s.start, end: s.end });
        } else {
          const last = mergedSilences[mergedSilences.length - 1];
          if (s.start <= last.end + 0.04) {
            last.end = Math.max(last.end, s.end);
          } else {
            mergedSilences.push({ start: s.start, end: s.end });
          }
        }
      }

      // 3. Tách các phân đoạn có tiếng nói (Speech Segments)
      const speechSegments = [];
      let curPointer = 0;

      for (const s of mergedSilences) {
        if (s.start > curPointer + 0.08) {
          speechSegments.push({
            origStart: curPointer,
            origEnd: s.start,
            duration: s.start - curPointer
          });
        }
        curPointer = Math.max(curPointer, s.end);
      }

      if (curPointer < baseDur - 0.08) {
        speechSegments.push({
          origStart: curPointer,
          origEnd: baseDur,
          duration: baseDur - curPointer
        });
      }

      if (speechSegments.length === 0) {
        return [{
          clipIndex: 0,
          origStart: 0,
          origEnd: baseDur,
          timelineStart: 0,
          timelineEnd: baseDur,
          duration: baseDur
        }];
      }

      // 4. Dồn toàn bộ các đoạn nói về mốc 0s và nối khít liên tục (Zero Gap)
      let timelineClock = 0;
      const stitchedClips = speechSegments.map((seg, idx) => {
        const tStart = timelineClock;
        const tEnd = timelineClock + seg.duration;
        timelineClock = tEnd;
        return {
          clipIndex: idx,
          origStart: parseFloat(seg.origStart.toFixed(2)),
          origEnd: parseFloat(seg.origEnd.toFixed(2)),
          timelineStart: parseFloat(tStart.toFixed(2)),
          timelineEnd: parseFloat(tEnd.toFixed(2)),
          duration: parseFloat(seg.duration.toFixed(2))
        };
      });

      return stitchedClips;
    }

    function getStudentVideoPlaybackTime(timelineSec) {
      if (!isSilenceCutEnabled || !studentStitchedClips || studentStitchedClips.length === 0) {
        const dur = (studentVideoDuration > 0) ? studentVideoDuration : (rawStudentVideoDuration || 60);
        return Math.max(0, timelineSec % dur);
      }

      const lastClip = studentStitchedClips[studentStitchedClips.length - 1];
      const totalStitched = lastClip.timelineEnd;
      if (totalStitched <= 0) return 0;

      const wrappedSec = Math.max(0, timelineSec % totalStitched);

      for (let i = 0; i < studentStitchedClips.length; i++) {
        const clip = studentStitchedClips[i];
        if (wrappedSec >= clip.timelineStart && wrappedSec < clip.timelineEnd) {
          const progressInClip = wrappedSec - clip.timelineStart;
          return clip.origStart + progressInClip;
        }
      }

      return lastClip.origEnd;
    }

    function fitMediaSlotsToDuration(newDur) {
      if (!Array.isArray(mediaSlots) || mediaSlots.length === 0 || !newDur || newDur <= 0) return;
      const slotCount = mediaSlots.length;
      const segmentDur = Math.max(2, Math.floor(newDur / slotCount));
      let curStart = 0;
      mediaSlots.forEach((slot, idx) => {
        slot.startSec = curStart;
        slot.endSec = (idx === slotCount - 1) ? newDur : (curStart + segmentDur);
        curStart = slot.endSec;
      });
      if (typeof renderMediaSlotsUI === 'function') {
        renderMediaSlotsUI();
      }
    }

    function applyRippleStitchSilences(segs) {
      studentSilenceSegments = segs || [];
      const baseDur = rawStudentVideoDuration || studentVideoDuration || 60;
      const reportBox = document.getElementById('silenceCutReportBox');
      const badgeWiz = document.getElementById('badgeWizSilenceStats');
      const flowBox = document.getElementById('silenceStitchFlowBadge');
      const wizFlowBadge = document.getElementById('wizSilenceStitchBadge');

      if (!isSilenceCutEnabled || !segs || segs.length === 0) {
        studentStitchedClips = [];
        totalDurationSec = Math.max(5, Math.round(baseDur));
        fitMediaSlotsToDuration(totalDurationSec);
        if (typeof syncDurationUI === 'function') syncDurationUI();
        if (typeof updateExportButtonText === 'function') updateExportButtonText();
        if (flowBox) flowBox.style.display = 'none';
        if (wizFlowBadge) wizFlowBadge.style.display = 'none';
        return;
      }

      studentStitchedClips = buildStitchedSpeechClips(baseDur, segs);
      const stitchedDuration = studentStitchedClips[studentStitchedClips.length - 1].timelineEnd;
      const roundedStitched = Math.max(5, Math.round(stitchedDuration));
      const totalCutSec = Math.max(0, baseDur - stitchedDuration).toFixed(1);

      // Cắt gọn timeline theo bài nói thực tế, kéo các màn hình TV khớp lại
      totalDurationSec = roundedStitched;
      fitMediaSlotsToDuration(totalDurationSec);

      if (typeof syncDurationUI === 'function') syncDurationUI();
      if (typeof updateExportButtonText === 'function') updateExportButtonText();

      const durBadge = document.getElementById('wizVideoDurationBadge');
      if (durBadge) {
        durBadge.textContent = `⏱️ ${roundedStitched}s • Nối khít`;
        durBadge.style.color = '#34D399';
      }

      if (reportBox) {
        reportBox.innerHTML = `⚡ <strong>Đã tự động cắt ${segs.length} đoạn (lặng + lấy hơi, tiết kiệm ${totalCutSec}s)</strong><br><span style="color:#FDE047;">🔗 Giữ trọn ${studentStitchedClips.length} câu nói chuẩn, dồn về 0s và nối khít (0s hở). Tổng: ${stitchedDuration.toFixed(1)}s</span>`;
        reportBox.style.color = '#34D399';
        reportBox.style.background = 'rgba(16,185,129,0.15)';
      }

      if (badgeWiz) {
        badgeWiz.textContent = `✂️ Nối ${studentStitchedClips.length} đoạn (${roundedStitched}s)`;
        badgeWiz.style.color = '#34D399';
      }

      if (flowBox) {
        flowBox.style.display = 'block';
        const clipBadges = studentStitchedClips.map((c, i) => 
          `<span style="background: rgba(56,189,248,0.25); color: #38BDF8; padding: 1px 4px; border-radius: 3px; font-weight: 700;">Đoạn ${i+1}: ${c.timelineStart}s ➔ ${c.timelineEnd}s</span>`
        ).join(' <span style="color:#FFB703;">🔗</span> ');
        flowBox.innerHTML = `⚡ <strong>Dòng nói nối khít:</strong> ${clipBadges} <span style="color:#34D399; font-weight:800;">✓ 0s Hở</span>`;
      }

      if (wizFlowBadge) {
        wizFlowBadge.style.display = 'block';
        wizFlowBadge.textContent = `🔗 Đã dồn & nối khít ${studentStitchedClips.length} đoạn nói không hở (Tổng ${roundedStitched}s)`;
      }

      showToast(`✂️ Đã dồn & nối khít ${studentStitchedClips.length} đoạn nói không để hở (Tiết kiệm ${totalCutSec}s)!`);
    }

        const leadInSafetyPadding = 0.08; // 80ms an toàn trước tiếng nói
    const leadOutSafetyPadding = 0.12; // 120ms an toàn sau tiếng nói

    async function detectStudentVideoSilence(blob) {
      if (!blob) return;
      currentStudentVideoBlob = blob;
      const reportBox = document.getElementById('silenceCutReportBox');
      const badgeWiz = document.getElementById('badgeWizSilenceStats');
      if (reportBox) reportBox.textContent = '⏳ Đang phân tích sóng âm tìm khoảng lặng...';

      // 1. Phân tích khoảng lặng cắt ghép video (Ripple Stitch)
      try {
        const segs = await analyzeVideoAudioForSilence(blob, silenceSensitivity);
        studentSilenceSegments = segs || [];
        applyRippleStitchSilences(studentSilenceSegments);
      } catch (err) {
        console.warn('Silence segmentation error:', err);
      }

      // 2. Trích xuất năng lượng RMS sóng âm thực tế (Waveform 120 bars & Auto-Ducking VAD)
      try {
        const actx = getAudioCtx();
        const arrayBuf = await blob.arrayBuffer();
        const audioBuf = await actx.decodeAudioData(arrayBuf);
        const totalSamples = audioBuf.length;
        const dur = audioBuf.duration;
        if (!totalSamples || dur <= 0) return;

        const rawData = audioBuf.getChannelData(0);
        const numBuckets = 120;
        const bucketSize = Math.max(1, Math.floor(totalSamples / numBuckets));
        const peaks = [];
        const rawRmsList = [];
        let maxRms = 0;

        for (let b = 0; b < numBuckets; b++) {
          let sumSq = 0;
          const start = b * bucketSize;
          const end = Math.min(totalSamples, start + bucketSize);
          const step = Math.max(1, Math.floor((end - start) / 250));
          let count = 0;
          for (let i = start; i < end; i += step) {
            sumSq += rawData[i] * rawData[i];
            count++;
          }
          const rms = Math.sqrt(sumSq / Math.max(1, count));
          rawRmsList.push(rms);
          if (rms > maxRms) maxRms = rms;
        }

        const normFactor = maxRms > 0.0001 ? (1.0 / maxRms) : 1;
        const speechThreshold = 0.08;
        studentSpeechIntervals = [];
        let currentSpeechStart = null;

        for (let b = 0; b < numBuckets; b++) {
          const normRms = rawRmsList[b] * normFactor;
          peaks.push(normRms);
          const tSec = (b / numBuckets) * dur;
          if (normRms >= speechThreshold) {
            if (currentSpeechStart === null) currentSpeechStart = tSec;
          } else {
            if (currentSpeechStart !== null) {
              studentSpeechIntervals.push({ start: currentSpeechStart, end: tSec });
              currentSpeechStart = null;
            }
          }
        }
        if (currentSpeechStart !== null) {
          studentSpeechIntervals.push({ start: currentSpeechStart, end: dur });
        }

        studentAudioPeaks = peaks;
        try { renderStudentVideoTrackUI(); } catch(e) {}
      } catch (err) {
        console.warn('Real audio waveform decoding error:', err);
        studentAudioPeaks = null;
        studentSpeechIntervals = [];
      }
    }

    function mapCompressedTimeToOriginal(compTime, silences) {
      if (studentStitchedClips && studentStitchedClips.length > 0) {
        return getStudentVideoPlaybackTime(compTime);
      }
      if (!silences || silences.length === 0) return compTime;
      let orig = compTime;
      for (const seg of silences) {
        if (orig >= seg.start) {
          orig += (seg.end - seg.start);
        } else {
          break;
        }
      }
      return orig;
    }

    function calculateSpeechDuration(totalDur, silences) {
      if (studentStitchedClips && studentStitchedClips.length > 0) {
        return studentStitchedClips[studentStitchedClips.length - 1].timelineEnd;
      }
      if (!silences || silences.length === 0) return totalDur;
      let silenceSum = 0;
      for (const s of silences) {
        silenceSum += Math.max(0, s.end - s.start);
      }
      return Math.max(2, totalDur - silenceSum);
    }

    function playSyntheticSFX(sfxId, destNode, customTime) {
      try {
        const actx = getAudioCtx();
        const targetDest = destNode || actx.destination;
        const masterVol = (typeof sfxMasterVolume === 'number') ? sfxMasterVolume : 1.0;
        const now = (typeof customTime === 'number') ? customTime : actx.currentTime;

        // 0. Âm thanh tự nạp từ mạng xã hội (Custom AudioBuffer)
        const customItem = customSfxList.find(s => s.id === sfxId);
        if (customItem && customItem.buffer) {
          try {
            const source = actx.createBufferSource();
            source.buffer = customItem.buffer;
            const gainNode = actx.createGain();
            gainNode.gain.setValueAtTime(masterVol, now);
            source.connect(gainNode);
            gainNode.connect(targetDest);
            source.start(now);
            return;
          } catch(eBuf) {
            console.warn('Custom SFX buffer play error:', eBuf);
          }
        }

        // 1. 📸 SHUTTER FLASH (Chụp ảnh phóng sự / tư liệu)
        if (sfxId === 'sfx_camera') {
          [0, 0.07].forEach((t, i) => {
            const osc = actx.createOscillator();
            const gain = actx.createGain();
            const filter = actx.createBiquadFilter();
            filter.type = 'highpass';
            filter.frequency.setValueAtTime(1200, now + t);
            osc.type = (i === 0) ? 'triangle' : 'square';
            osc.frequency.setValueAtTime(i === 0 ? 1800 : 950, now + t);
            gain.gain.setValueAtTime(0.4 * masterVol, now + t);
            gain.gain.exponentialRampToValueAtTime(0.001, now + t + 0.045);
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(targetDest);
            osc.start(now + t);
            osc.stop(now + t + 0.05);
          });
        }
        // 2. 💨 SMOOTH WHOOSH (Vút gió chuyển cảnh tự nhiên cho Vlog & Phóng Sự)
        else if (sfxId === 'sfx_whoosh' || sfxId === 'sfx_swish') {
          const dur = 0.35;
          const bufferSize = Math.floor(actx.sampleRate * dur);
          const noiseBuffer = actx.createBuffer(1, bufferSize, actx.sampleRate);
          const output = noiseBuffer.getChannelData(0);
          for (let i = 0; i < bufferSize; i++) {
            output[i] = Math.random() * 2 - 1;
          }
          const whiteNoise = actx.createBufferSource();
          whiteNoise.buffer = noiseBuffer;

          const filter = actx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.Q.setValueAtTime(3.0, now);
          filter.frequency.setValueAtTime(350, now);
          filter.frequency.exponentialRampToValueAtTime(2400, now + dur * 0.45);
          filter.frequency.exponentialRampToValueAtTime(400, now + dur);

          const gain = actx.createGain();
          gain.gain.setValueAtTime(0.01, now);
          gain.gain.linearRampToValueAtTime(0.45 * masterVol, now + dur * 0.4);
          gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

          whiteNoise.connect(filter);
          filter.connect(gain);
          gain.connect(targetDest);
          whiteNoise.start(now);
          whiteNoise.stop(now + dur);
        }
        // 3. 💬 BUBBLE POP (Bật bọt nước hiện chữ, sticker, icon vlog)
        else if (sfxId === 'sfx_pop' || sfxId === 'sfx_tv_pop') {
          const osc = actx.createOscillator();
          const gain = actx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(320, now);
          osc.frequency.exponentialRampToValueAtTime(1600, now + 0.06);
          osc.frequency.exponentialRampToValueAtTime(240, now + 0.12);
          gain.gain.setValueAtTime(0.5 * masterVol, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
          osc.connect(gain);
          gain.connect(targetDest);
          osc.start(now);
          osc.stop(now + 0.15);
        }
        // 4. 💡 IDEA DING (Ting chuông thanh thoát, điểm nhấn, từ vựng hay)
        else if (sfxId === 'sfx_ding') {
          [1318.5, 2637].forEach((f, idx) => {
            const osc = actx.createOscillator();
            const gain = actx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f, now);
            const v = (idx === 0 ? 0.35 : 0.18) * masterVol;
            gain.gain.setValueAtTime(v, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
            osc.connect(gain);
            gain.connect(targetDest);
            osc.start(now);
            osc.stop(now + 0.95);
          });
        }
        // 5. 🔔 NEWS FLASH (Cắt tin nóng thời sự, mở đầu phóng sự)
        else if (sfxId === 'sfx_breaking' || sfxId === 'sfx_boom') {
          [698.46, 880.0, 1046.5].forEach((f, i) => {
            const osc = actx.createOscillator();
            const gain = actx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(f, now + i * 0.1);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.setValueAtTime(0.38 * masterVol, now + i * 0.1);
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.4);
            osc.connect(gain);
            gain.connect(targetDest);
            osc.start(now + i * 0.1);
            osc.stop(now + i * 0.1 + 0.45);
          });
        }
        // 6. 📰 PAPER FLIP (Lật trang tài liệu kịch bản / hồ sơ phóng sự)
        else if (sfxId === 'sfx_paper') {
          const dur = 0.28;
          const bufferSize = Math.floor(actx.sampleRate * dur);
          const noiseBuffer = actx.createBuffer(1, bufferSize, actx.sampleRate);
          const data = noiseBuffer.getChannelData(0);
          for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
          }
          const noise = actx.createBufferSource();
          noise.buffer = noiseBuffer;
          const filter = actx.createBiquadFilter();
          filter.type = 'highpass';
          filter.frequency.setValueAtTime(2200, now);
          const gain = actx.createGain();
          gain.gain.setValueAtTime(0.35 * masterVol, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
          noise.connect(filter);
          filter.connect(gain);
          gain.connect(targetDest);
          noise.start(now);
          noise.stop(now + dur);
        }
        // 7. 📻 COUNTDOWN BEEP (Nhịp đếm ngược đồng hồ phát sóng)
        else if (sfxId === 'sfx_beep' || sfxId === 'sfx_riser') {
          [0, 0.12, 0.24, 0.38].forEach((t, idx) => {
            const osc = actx.createOscillator();
            const gain = actx.createGain();
            const isFinal = (idx === 3);
            osc.type = 'sine';
            osc.frequency.setValueAtTime(isFinal ? 1600 : 800, now + t);
            const len = isFinal ? 0.2 : 0.06;
            gain.gain.setValueAtTime(0.35 * masterVol, now + t);
            gain.gain.exponentialRampToValueAtTime(0.001, now + t + len);
            osc.connect(gain);
            gain.connect(targetDest);
            osc.start(now + t);
            osc.stop(now + t + len + 0.02);
          });
        }
        // 8. 🖱️ MOUSE CLICK (Nhấp chuột máy tính, chọn slide bài giảng)
        else if (sfxId === 'sfx_click' || sfxId === 'sfx_laser') {
          [0, 0.04].forEach((t, idx) => {
            const osc = actx.createOscillator();
            const gain = actx.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(idx === 0 ? 1200 : 2200, now + t);
            gain.gain.setValueAtTime(0.25 * masterVol, now + t);
            gain.gain.exponentialRampToValueAtTime(0.001, now + t + 0.02);
            osc.connect(gain);
            gain.connect(targetDest);
            osc.start(now + t);
            osc.stop(now + t + 0.025);
          });
        }
        // 9. 💿 VINYL SCRATCH (Đĩa xước hài hước, chuyển ý bất ngờ vlog)
        else if (sfxId === 'sfx_scratch') {
          const dur = 0.26;
          const osc = actx.createOscillator();
          const gain = actx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(950, now);
          osc.frequency.exponentialRampToValueAtTime(90, now + dur * 0.85);
          gain.gain.setValueAtTime(0.35 * masterVol, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
          osc.connect(gain);
          gain.connect(targetDest);
          osc.start(now);
          osc.stop(now + dur);
        }
        // 10. 🎙️ MIC TAP (Gõ nhẹ micro thử giọng lên sóng)
        else if (sfxId === 'sfx_mic') {
          [0, 0.14].forEach(t => {
            const osc = actx.createOscillator();
            const filter = actx.createBiquadFilter();
            const gain = actx.createGain();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(280, now + t);
            osc.type = 'sine';
            osc.frequency.setValueAtTime(110, now + t);
            osc.frequency.exponentialRampToValueAtTime(45, now + t + 0.07);
            gain.gain.setValueAtTime(0.55 * masterVol, now + t);
            gain.gain.exponentialRampToValueAtTime(0.001, now + t + 0.08);
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(targetDest);
            osc.start(now + t);
            osc.stop(now + t + 0.09);
          });
        }
      } catch (err) {
        console.warn('SFX synth error:', err);
      }
    }


