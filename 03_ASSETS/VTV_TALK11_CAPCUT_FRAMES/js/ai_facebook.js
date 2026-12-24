/**
 * TALK11 BROADCAST STUDIO - AI DUBBING & FACEBOOK NEWS SUBTITLE ENGINE
 * Whisper speech recognition, Google Translation, Edge-TTS Vietnamese broadcast voices, and viral subtitle styling.
 */

// =========================================================================
// TALK11 AI CONTROLLER: DỊCH TIẾNG ANH & LỒNG TIẾNG THỜI SỰ CHUYÊN ĐĂNG FACEBOOK
// =========================================================================
let aiCurrentSegments = [];
let aiDubAudio = null;

function setAiStatus(text, progressPct = null, show = true) {
  const box = document.getElementById('aiProcessStatusBox');
  const txt = document.getElementById('aiProcessStatusText');
  const bar = document.getElementById('aiProgressBar');
  if (!box || !txt) return;
  box.style.display = show ? 'block' : 'none';
  txt.textContent = text;
  if (bar && progressPct !== null) {
    bar.style.width = Math.max(5, Math.min(100, progressPct)) + '%';
  }
}

function renderBilingualReview(segments) {
  const box = document.getElementById('aiBilingualReviewBox');
  const countEl = document.getElementById('aiBilingualCount');
  const container = document.getElementById('aiBilingualTableContainer');
  if (!box || !container) return;

  aiCurrentSegments = segments || [];
  if (countEl) countEl.textContent = aiCurrentSegments.length;

  container.innerHTML = '';
  aiCurrentSegments.forEach((s, idx) => {
    const row = document.createElement('div');
    row.className = 'ai-bilingual-row';
    row.style.cssText = 'background: rgba(7, 13, 30, 0.7); border: 1px solid rgba(56, 189, 248, 0.25); border-radius: 5px; padding: 4px 6px; font-size: 9.5px; display: flex; flex-direction: column; gap: 2px;';
    row.innerHTML = `
          <div style="display: flex; justify-content: space-between; color: #38BDF8; font-weight: 700;">
            <span>#${idx + 1} [${s.start}s ➔ ${s.end}s]</span>
            <span style="font-size: 8.5px; color: #94A3B8;">${s.duration || Math.round((s.end - s.start) * 10) / 10}s</span>
          </div>
          <div style="color: #94A3B8; font-size: 9px; font-style: italic;">🇺🇸 ${s.text_en || ''}</div>
          <input type="text" class="ai-vi-input" data-idx="${idx}" value="${(s.text_vi || '').replace(/"/g, '&quot;')}" style="width: 100%; background: #030712; color: #F8FAFC; border: 1px solid rgba(56, 189, 248, 0.4); border-radius: 4px; padding: 2px 4px; font-size: 9.5px; outline: none; margin-top: 1px;">
        `;
    container.appendChild(row);
  });

  box.style.display = aiCurrentSegments.length > 0 ? 'flex' : 'none';
}

function applyAiSubtitlesToTimeline() {
  if (!aiCurrentSegments || aiCurrentSegments.length === 0) return;
  subtitlesList = aiCurrentSegments.map((s, idx) => {
    const inputEl = document.querySelector(`.ai-vi-input[data-idx="${idx}"]`);
    const textVi = inputEl ? inputEl.value.trim() : (s.text_vi || s.text_en);
    return {
      id: idx + 1,
      text: textVi,
      text_en: s.text_en || '',
      startSec: parseFloat(s.start) || 0,
      endSec: parseFloat(s.end) || 5,
      words: s.words || []
    };
  });

  renderSubtitlesUI();
  try { render(previewCurrentSec); } catch (e) { }
  showToast(`✓ Đã nạp thành công ${subtitlesList.length} câu phụ đề dịch vào Timeline!`);
}

document.getElementById('btnApplyAiSubtitlesToTimeline')?.addEventListener('click', applyAiSubtitlesToTimeline);

// Xử lý nạp File Video tiếng Anh & Tự động chạy
document.getElementById('aiInputEnVideoFile')?.addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const voice = document.getElementById('selectAiDubVoice')?.value || 'nam_minh';
  setAiStatus(`Đang tải lên "${file.name}" & Chạy Whisper ASR...`, 25, true);

  try {
    const url = `/api/ai/upload-and-dub?voice=${encodeURIComponent(voice)}&model=base`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: file
    });
    const data = await res.json();
    if (!data.success) {
      throw new Error(data.error || 'Lỗi nhận diện video');
    }

    setAiStatus('Hoàn tất nhận diện và dịch thuật!', 100, true);
    setTimeout(() => setAiStatus('', 0, false), 2500);

    renderBilingualReview(data.segments);
    applyAiSubtitlesToTimeline();

    if (data.dubbing && data.dubbing.audio_file) {
      if (aiDubAudio) { aiDubAudio.pause(); aiDubAudio = null; }
      aiDubAudio = new Audio('/' + data.dubbing.audio_file);
      const pBox = document.getElementById('aiDubAudioPlayerBox');
      if (pBox) pBox.style.display = 'flex';
      showToast(`🔊 Đã tự động tạo track lồng tiếng: ${data.dubbing.voice}`);
    }
  } catch (err) {
    console.error('AI Upload & Dub Error:', err);
    setAiStatus(`Lỗi: ${err.message}`, 0, true);
    showToast(`❌ Thất bại: ${err.message}`);
  }
});

// Dùng video hiện tại trong Studio để nhận diện & dịch
document.getElementById('btnAiTranscribeCurrentVideo')?.addEventListener('click', async () => {
  const inputVideo = studentVideoFileName || 'student_input_sample.mp4';
  setAiStatus(`Đang phân tích âm thanh tiếng Anh từ "${inputVideo}"...`, 35, true);

  try {
    const res = await fetch('/api/ai/transcribe-translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input: inputVideo, model: 'base' })
    });
    const data = await res.json();
    if (!data.success) {
      throw new Error(data.error || 'Lỗi phân tích video');
    }

    setAiStatus('Đã nhận diện và dịch thành công!', 100, true);
    setTimeout(() => setAiStatus('', 0, false), 2500);

    renderBilingualReview(data.segments);
    applyAiSubtitlesToTimeline();
    showToast(`✓ Đã dịch thành công ${data.total_segments} câu tiếng Anh!`);
  } catch (err) {
    console.error('AI Transcribe Error:', err);
    setAiStatus(`Lỗi: ${err.message}`, 0, true);
    showToast(`❌ Thất bại: ${err.message}`);
  }
});

// Nghe thử giọng đọc BTV AI
document.getElementById('btnPreviewAiSampleVoice')?.addEventListener('click', async () => {
  const voice = document.getElementById('selectAiDubVoice')?.value || 'nam_minh';
  const rate = document.getElementById('selectAiDubSpeed')?.value || '+0%';
  const demoText = voice === 'nam_minh'
    ? "Chào mừng quý vị và các bạn đến với bản tin thời sự Talk11 trên Facebook."
    : "Talk11 xin kính chào quý khán giả, sau đây là những tin tức nổi bật nhất hôm nay.";

  showToast(`🔊 Đang tạo giọng đọc thử nghiệm (${voice === 'nam_minh' ? 'BTV Nam Minh' : 'BTV Hoài My'})...`);
  try {
    const res = await fetch('/api/ai/dub-voice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: demoText, voice, rate })
    });
    const data = await res.json();
    if (data.success && data.audioUrl) {
      const sample = new Audio(data.audioUrl);
      sample.play().catch(() => { });
      showToast(`▶ Đang phát giọng đọc mẫu`);
    } else {
      showToast(`❌ Lỗi tạo giọng mẫu: ${data.error || 'Thất bại'}`);
    }
  } catch (err) {
    showToast(`❌ Lỗi kết nối: ${err.message}`);
  }
});

// Tạo giọng đọc lồng tiếng AI toàn bộ bản tin
document.getElementById('btnGenerateAiDubbingTrack')?.addEventListener('click', async () => {
  const fullText = subtitlesList.map(s => s.text).filter(t => t && t.trim()).join('. ');
  if (!fullText) {
    showToast('⚠️ Chưa có phụ đề nào để lồng tiếng!');
    return;
  }

  const voice = document.getElementById('selectAiDubVoice')?.value || 'nam_minh';
  const rate = document.getElementById('selectAiDubSpeed')?.value || '+0%';

  setAiStatus(`Đang tạo giọng lồng tiếng BTV thời sự AI (${subtitlesList.length} câu)...`, 50, true);
  try {
    const res = await fetch('/api/ai/dub-voice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: fullText, voice, rate })
    });
    const data = await res.json();
    if (data.success && data.audioUrl) {
      if (aiDubAudio) { aiDubAudio.pause(); aiDubAudio = null; }
      aiDubAudio = new Audio(data.audioUrl);
      aiDubAudio.volume = 1.0;

      const pBox = document.getElementById('aiDubAudioPlayerBox');
      if (pBox) pBox.style.display = 'flex';

      setAiStatus('Đã nạp file lồng tiếng AI vào Studio!', 100, true);
      setTimeout(() => setAiStatus('', 0, false), 2500);
      showToast(`✓ Đã tạo thành công giọng lồng tiếng cho ${subtitlesList.length} câu!`);
    } else {
      throw new Error(data.error || 'Tạo giọng đọc thất bại');
    }
  } catch (err) {
    console.error('AI Dub Error:', err);
    setAiStatus(`Lỗi: ${err.message}`, 0, true);
    showToast(`❌ Lỗi: ${err.message}`);
  }
});

// Điều khiển nghe thử / dừng track lồng tiếng
document.getElementById('btnPlayPauseAiDub')?.addEventListener('click', () => {
  if (!aiDubAudio) return;
  const btn = document.getElementById('btnPlayPauseAiDub');
  if (aiDubAudio.paused) {
    aiDubAudio.play().then(() => {
      if (btn) btn.textContent = '⏸ Tạm dừng';
    }).catch(() => { });
  } else {
    aiDubAudio.pause();
    if (btn) btn.textContent = '▶ Nghe';
  }
});

document.getElementById('btnRemoveAiDub')?.addEventListener('click', () => {
  if (aiDubAudio) {
    aiDubAudio.pause();
    aiDubAudio = null;
  }
  const pBox = document.getElementById('aiDubAudioPlayerBox');
  if (pBox) pBox.style.display = 'none';
  showToast('✕ Đã gỡ bỏ file lồng tiếng AI');
});

// PRESET 1: FACEBOOK REELS (9:16)
document.getElementById('btnPresetFbReels')?.addEventListener('click', () => {
  // 1. Chuyển tỉ lệ 9:16 dọc
  document.getElementById('btnRatio9x16')?.click();

  // 2. Chuyển subPosY lên vùng an toàn Facebook Reels (tránh caption & nút like ở đáy)
  subPosY = 1480;
  const sliderY = document.getElementById('sliderSubPosY');
  const valY = document.getElementById('valSubPosY');
  if (sliderY) sliderY.value = 1480;
  if (valY) valY.textContent = '1480px';

  // 3. Tăng cỡ chữ lên 32px cho màn hình điện thoại
  subFontSize = 32;
  const sliderF = document.getElementById('sliderSubFontSize');
  const valF = document.getElementById('valSubFontSize');
  if (sliderF) sliderF.value = 32;
  if (valF) valF.textContent = '32px';

  // 4. Chọn phong cách chữ vàng viền đen TikTok / Reels
  document.querySelector('.btn-sub-style-pill[data-sub-style="tiktok"]')?.click();

  try { render(previewCurrentSec); } catch (e) { }
  showToast('📱 Đã áp dụng cấu hình chuẩn Facebook Reels (9:16, Sub Y:1480px, Chữ vàng viền đen)!');
});

// PRESET 2: FACEBOOK FEED (16:9)
document.getElementById('btnPresetFbFeed')?.addEventListener('click', () => {
  // 1. Chuyển tỉ lệ 16:9 ngang
  document.getElementById('btnRatio16x9')?.click();

  // 2. Chuyển subPosY về đáy bản tin truyền hình
  subPosY = 960;
  const sliderY = document.getElementById('sliderSubPosY');
  const valY = document.getElementById('valSubPosY');
  if (sliderY) sliderY.value = 960;
  if (valY) valY.textContent = '960px';

  // 3. Cỡ chữ 24px chuẩn bản tin
  subFontSize = 24;
  const sliderF = document.getElementById('sliderSubFontSize');
  const valF = document.getElementById('valSubFontSize');
  if (sliderF) sliderF.value = 24;
  if (valF) valF.textContent = '24px';

  // 4. Hộp kính bo cong sang trọng
  document.querySelector('.btn-sub-style-pill[data-sub-style="glass"]')?.click();

  try { render(previewCurrentSec); } catch (e) { }
  showToast('📺 Đã áp dụng cấu hình Facebook Video (16:9, Hộp kính bo cong)!');
});

// XUẤT FILE PHỤ ĐỀ FACEBOOK (.SRT)
document.getElementById('btnExportFbSrt')?.addEventListener('click', () => {
  if (!subtitlesList || subtitlesList.length === 0) {
    showToast('⚠️ Không có phụ đề để xuất SRT!');
    return;
  }

  function formatSrtTime(sec) {
    const ms = Math.floor((sec - Math.floor(sec)) * 1000);
    const totalSec = Math.floor(sec);
    const s = totalSec % 60;
    const m = Math.floor((totalSec / 60) % 60);
    const h = Math.floor(totalSec / 3600);
    const pad = (n, len = 2) => String(n).padStart(len, '0');
    return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms, 3)}`;
  }

  let srtContent = '';
  subtitlesList.forEach((sub, i) => {
    srtContent += `${i + 1}\n`;
    srtContent += `${formatSrtTime(sub.startSec)} --> ${formatSrtTime(sub.endSec)}\n`;
    srtContent += `${sub.text}\n\n`;
  });

  const blob = new Blob([srtContent], { type: 'text/plain;charset=utf-8' });
  const dlLink = document.createElement('a');
  dlLink.href = URL.createObjectURL(blob);
  dlLink.download = `TALK11_Facebook_Subtitles_${Date.now()}.srt`;
  document.body.appendChild(dlLink);
  dlLink.click();
  document.body.removeChild(dlLink);
  showToast('📥 Đã tải xuống file phụ đề Facebook .SRT!');
});

// 10. BACKGROUND MUSIC & AUDIO MIXER
document.getElementById('inputBgmAudioFile')?.addEventListener('change', (e) => {
  const f = e.target.files[0];
  if (!f) return;
  if (bgmAudio) { bgmAudio.pause(); bgmAudio = null; }
  bgmAudio = new Audio(URL.createObjectURL(f));
  bgmAudio.loop = true;
  bgmAudio.volume = bgmVolume;
  if (isTimelinePlaying) bgmAudio.play().catch(() => { });
  const st = document.getElementById('bgmAudioStatus');
  if (st) st.textContent = `🎵 Đang phát: ${f.name.substring(0, 24)}`;
  showToast(`✓ Đã nạp nhạc nền BGM: ${f.name}`);
});

document.getElementById('sliderBgmVolume')?.addEventListener('input', (e) => {
  bgmVolume = (parseInt(e.target.value) || 0) / 100;
  if (bgmAudio) bgmAudio.volume = bgmVolume;
  const lbl = document.getElementById('valBgmVolume');
  if (lbl) lbl.textContent = `${Math.round(bgmVolume * 100)}%`;
});

document.getElementById('sliderSfxMasterVolume')?.addEventListener('input', (e) => {
  sfxMasterVolume = (parseInt(e.target.value) || 100) / 100;
  const lbl = document.getElementById('valSfxMasterVolume');
  if (lbl) lbl.textContent = `${Math.round(sfxMasterVolume * 100)}%`;
});

// Tự động gắn SFX chuyển cảnh khớp media
document.getElementById('btnAutoPlaceSfxTransitions')?.addEventListener('click', () => {
  soundFxTimeline = [];
  soundFxTimeline.push({ id: 'sfx_auto_0', sfxId: 'sfx_breaking', timeSec: 0 });
  mediaSlots.forEach((slot, idx) => {
    if (slot.startSec > 0.5) {
      soundFxTimeline.push({
        id: 'sfx_auto_' + (idx + 1),
        sfxId: (idx % 2 === 0) ? 'sfx_pop' : 'sfx_whoosh',
        timeSec: slot.startSec
      });
    }
  });
  renderSoundFXUI();
  showToast(`⚡ Đã tự động gắn ${soundFxTimeline.length} SFX chuyển cảnh chuẩn khớp các clip!`);
});

// 11. WALL SCREENS DYNAMIC FX & GLOW
document.getElementById('selectWallDynamicFx')?.addEventListener('change', (e) => {
  wallDynamicFx = e.target.value || 'scanline';
  try { render(previewCurrentSec); } catch (err) { }
});

document.getElementById('sliderWallGlow')?.addEventListener('input', (e) => {
  wallGlowIntensity = parseInt(e.target.value) || 100;
  const lbl = document.getElementById('valWallGlow');
  if (lbl) lbl.textContent = `${wallGlowIntensity}%`;
  try { render(previewCurrentSec); } catch (err) { }
});

// 12. CAMERA ANGLE PRESETS
document.querySelectorAll('.btn-cam-pill').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.btn-cam-pill').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    cameraAnglePreset = btn.getAttribute('data-cam') || 'drift';
    try { render(previewCurrentSec); } catch (e) { }
  });
});

// 13. TIMELINE LOOP & SNAPPING
document.getElementById('btnTimelineLoop')?.addEventListener('click', () => {
  isLoopPlayback = !isLoopPlayback;
  document.getElementById('btnTimelineLoop')?.classList.toggle('btn-timeline-active', isLoopPlayback);
  showToast(isLoopPlayback ? '🔁 Đã bật chế độ lặp lại video' : '🔁 Đã tắt lặp lại');
});

document.getElementById('btnTimelineSnap')?.addEventListener('click', () => {
  isTimelineSnapping = !isTimelineSnapping;
  document.getElementById('btnTimelineSnap')?.classList.toggle('btn-timeline-active', isTimelineSnapping);
  showToast(isTimelineSnapping ? '🧲 Đã bật chế độ hít nam châm (Snapping)' : '🧲 Đã tắt nam châm');
});

// 14. SIDEBAR SEARCH BOX
document.getElementById('inputSidebarSearch')?.addEventListener('input', (e) => {
  const q = e.target.value.toLowerCase().trim();
  document.querySelectorAll('.section-container').forEach(sec => {
    if (!q) {
      sec.style.display = '';
    } else {
      const txt = sec.textContent.toLowerCase();
      sec.style.display = txt.includes(q) ? '' : 'none';
    }
  });
});

// 15. RESET DEFAULTS
document.getElementById('btnResetToDefaults')?.addEventListener('click', () => {
  if (!confirm('Bạn có muốn đặt lại toàn bộ cài đặt về mặc định không?')) return;
  window.location.reload();
});

// 16. GLOBAL KEYBOARD SHORTCUTS (CONSOLIDATED)
// Toàn bộ hệ thống phím tắt đã được nâng cấp đồng bộ vào CapCut PC Shortcuts Engine ở trên.

// =========================================================================
// 17. HAIZFLOW INTEGRATION: AUDIO DUCKING & SMART 9:16 FRAMING (REELS/TIKTOK)
// =========================================================================

// HaizFlow Audio Ducking
document.getElementById('btnApplyHaizflowDucking')?.addEventListener('click', async () => {
  const duckingDb = parseFloat(document.getElementById('selectHaizflowDuckingDb')?.value || '-14');
  const voiceSrc = (aiDubAudio && aiDubAudio.src) ? aiDubAudio.src.split('/').pop() : 'TALK11_Voice_Output.mp3';
  const bgmSrc = (typeof bgMusicFileName !== 'undefined' && bgMusicFileName) ? bgMusicFileName : 'CantinaBand60.wav';

  setAiStatus(`Đang chạy HaizFlow Audio Ducking (${duckingDb}dB)...`, 40, true);
  try {
    const res = await fetch('/api/haizflow/ducking', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ voice: voiceSrc, bgm: bgmSrc, duckingDb })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Lỗi Audio Ducking');

    setAiStatus('Hoàn tất hòa âm Audio Ducking!', 100, true);
    setTimeout(() => setAiStatus('', 0, false), 2500);

    if (aiDubAudio) { aiDubAudio.pause(); aiDubAudio = null; }
    aiDubAudio = new Audio(data.audioUrl);
    aiDubAudio.volume = 1.0;
    showToast(`✓ Đã tự động giảm BGM (${duckingDb}dB) khi BTV lên tiếng!`);
  } catch (err) {
    setAiStatus(`Lỗi: ${err.message}`, 0, true);
    showToast(`❌ Ducking thất bại: ${err.message}`);
  }
});

// HaizFlow Blur Background 9:16
document.getElementById('btnHaizflowBlurBg916')?.addEventListener('click', async () => {
  const inputVideo = (typeof studentVideoFileName !== 'undefined' && studentVideoFileName) ? studentVideoFileName : 'student_input_sample.mp4';
  setAiStatus(`Đang tạo nền mờ 9:16 (HaizFlow Blur Background)...`, 35, true);
  try {
    const res = await fetch('/api/haizflow/reframe-916', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input: inputVideo, mode: 'blur', blurSigma: 25 })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Lỗi tạo nền mờ 9:16');

    setAiStatus('Hoàn tất định dạng 9:16 nền mờ!', 100, true);
    setTimeout(() => setAiStatus('', 0, false), 2500);
    showToast(`✓ Đã tạo video 9:16 nền mờ chuẩn Reels/TikTok: ${data.videoFile}`);
  } catch (err) {
    setAiStatus(`Lỗi: ${err.message}`, 0, true);
    showToast(`❌ Lỗi 9:16: ${err.message}`);
  }
});

// HaizFlow Center Crop 9:16
document.getElementById('btnHaizflowCrop916')?.addEventListener('click', async () => {
  const inputVideo = (typeof studentVideoFileName !== 'undefined' && studentVideoFileName) ? studentVideoFileName : 'student_input_sample.mp4';
  setAiStatus(`Đang phóng đầy 9:16 (HaizFlow Crop)...`, 35, true);
  try {
    const res = await fetch('/api/haizflow/reframe-916', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input: inputVideo, mode: 'crop' })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Lỗi crop 9:16');

    setAiStatus('Hoàn tất phóng đầy khung 9:16!', 100, true);
    setTimeout(() => setAiStatus('', 0, false), 2500);
    showToast(`✓ Đã phóng đầy khung hình 9:16: ${data.videoFile}`);
  } catch (err) {
    setAiStatus(`Lỗi: ${err.message}`, 0, true);
    showToast(`❌ Lỗi 9:16: ${err.message}`);
  }
});


