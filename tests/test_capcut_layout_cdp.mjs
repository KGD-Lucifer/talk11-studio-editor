import { spawn } from 'child_process';
import path from 'path';

const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const fileUrl = 'file:///' + path.resolve('Tao_Khung_Thoi_Su_Talk11.html').replace(/\\/g, '/');

async function main() {
  console.log('Testing CapCut Pro 3-Pane Desktop Layout & Transport in Headless Edge...');
  const edgeProc = spawn(EDGE_PATH, [
    '--headless=new',
    '--remote-debugging-port=9229',
    '--window-size=1680,980',
    '--disable-gpu',
    'about:blank'
  ]);

  let res = null;
  for (let i = 0; i < 15; i++) {
    await new Promise(r => setTimeout(r, 400));
    try {
      res = await fetch('http://127.0.0.1:9229/json/new?' + encodeURIComponent(fileUrl), { method: 'PUT' });
      if (res.ok) break;
    } catch (e) {}
  }

  if (!res) {
    console.error('Failed to connect to Edge CDP');
    edgeProc.kill();
    process.exit(1);
  }

  const target = await res.json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);

  let id = 1;
  const pending = new Map();
  const consoleErrors = [];

  function send(method, params = {}) {
    return new Promise((resolve) => {
      const curId = id++;
      pending.set(curId, resolve);
      ws.send(JSON.stringify({ id: curId, method, params }));
    });
  }

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      const text = msg.params.args.map(a => a.value || JSON.stringify(a)).join(' ');
      consoleErrors.push(text);
    }
    if (msg.id && pending.has(msg.id)) {
      const resolve = pending.get(msg.id);
      pending.delete(msg.id);
      resolve(msg.result);
    }
  };

  await new Promise(r => ws.onopen = r);
  await send('Runtime.enable');
  await send('Page.enable');

  console.log('Page loaded, waiting for initialization...');
  await new Promise(r => setTimeout(r, 1500));

  async function evaluate(expr) {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    return r?.result?.value;
  }

  const results = await evaluate(`
    (() => {
      // 1. Check CapCut Top Header
      const hasCapcutLogo = !!document.querySelector('.capcut-brand-btn');
      const hasProjectName = !!document.getElementById('inputCapcutProjectName');
      const hasExportBtn = !!document.getElementById('btnQuickStudio60s');

      // 2. Check Top Row 3 Panes
      const hasMediaPanel = !!document.getElementById('capcutPanelMedia');
      const hasPlayerPanel = !!document.getElementById('capcutPanelPlayer');
      const hasInspectorPanel = !!document.getElementById('capcutPanelInspector');

      // 3. Check Media Tabs in Left Pane
      const mediaTabAudio = document.querySelector('.capcut-media-tab[data-mediatab="audio"]');
      const mediaTabMedia = document.querySelector('.capcut-media-tab[data-mediatab="media"]');
      let tabAudioWorks = false;
      if (mediaTabAudio) {
        mediaTabAudio.click();
        const viewAudio = document.getElementById('viewCapcutAudio');
        const viewMedia = document.getElementById('viewCapcutMedia');
        tabAudioWorks = (viewAudio && viewAudio.style.display !== 'none') && (viewMedia && viewMedia.style.display === 'none');
      }

      // Switch back to media tab
      if (mediaTabMedia) mediaTabMedia.click();

      // 4. Check CapCut Asset Cards Grid
      const hasAssetStudent = !!document.getElementById('assetCardStudentVideo');
      const hasAssetTv = !!document.getElementById('assetCardTvMedia');
      const hasAssetStudio = !!document.getElementById('assetCardStudioTheme');
      const hasAssetSfx = !!document.getElementById('assetCardSfxPack');

      // 5. Check Player Controls Bar under Canvas
      const hasPlayerControls = !!document.querySelector('.capcut-player-controls-bar');
      const hasPlayerPlayPause = !!document.getElementById('btnPlayerPlayPause');
      const hasPlayerTimeCurrent = !!document.getElementById('playerCurrentTimeDisplay');
      const hasPlayerTimeTotal = !!document.getElementById('playerTotalTimeDisplay');
      const hasPlayerRatioBtn = !!document.getElementById('btnPlayerRatioToggle');

      // 6. Check Inspector Tabs (Dự án vs Chi tiết) & Smart Suggestions
      const tabProject = document.getElementById('tabInspectorProject');
      const tabDetails = document.getElementById('tabInspectorDetails');
      const hasSmartSuggestions = !!document.getElementById('boxCapcutSmartSuggestions');
      const hasAnalyzeBtn = !!document.getElementById('btnCapcutAnalyze');

      let inspectorTabSwitchWorks = false;
      if (tabProject && tabDetails) {
        tabProject.click();
        const projView = document.getElementById('inspectorProjectView');
        const projVisible = projView && projView.style.display !== 'none';
        tabDetails.click();
        const projHidden = projView && projView.style.display === 'none';
        inspectorTabSwitchWorks = projVisible && projHidden;
      }

      // 7. Check Full Width Timeline
      const hasTimelineRow = !!document.getElementById('capcutBottomTimeline');
      const hasTimelinePanel = !!document.getElementById('bottomTimelinePanel');
      const hasTimelineRuler = !!document.getElementById('timelineRuler');
      const hasTrackStudent = !!document.getElementById('trackStudentVideoRow');
      const hasTrackMedia = !!document.getElementById('trackMediaRow');
      const hasTrackSub = !!document.getElementById('trackSubRow');
      const hasTrackSfx = !!document.getElementById('trackSfxRow');

      return {
        hasCapcutLogo,
        hasProjectName,
        hasExportBtn,
        hasMediaPanel,
        hasPlayerPanel,
        hasInspectorPanel,
        tabAudioWorks,
        hasAssetStudent,
        hasAssetTv,
        hasAssetStudio,
        hasAssetSfx,
        hasPlayerControls,
        hasPlayerPlayPause,
        hasPlayerTimeCurrent,
        hasPlayerRatioBtn,
        hasSmartSuggestions,
        hasAnalyzeBtn,
        inspectorTabSwitchWorks,
        hasTimelineRow,
        hasTimelinePanel,
        hasTimelineRuler,
        hasTrackStudent,
        hasTrackMedia,
        hasTrackSub,
        hasTrackSfx
      };
    })()
  `);

  console.log('CapCut Layout Test Results:\n', JSON.stringify(results, null, 2));
  console.log('Console Errors count:', consoleErrors.length);
  if (consoleErrors.length > 0) {
    console.error('Console errors:', consoleErrors);
  }

  ws.close();
  edgeProc.kill();

  const allPassed = results &&
    results.hasCapcutLogo &&
    results.hasProjectName &&
    results.hasMediaPanel &&
    results.hasPlayerPanel &&
    results.hasInspectorPanel &&
    results.tabAudioWorks &&
    results.hasAssetStudent &&
    results.hasPlayerControls &&
    results.hasPlayerPlayPause &&
    results.hasSmartSuggestions &&
    results.inspectorTabSwitchWorks &&
    results.hasTimelineRow &&
    results.hasTimelinePanel &&
    results.hasTrackStudent &&
    results.hasTrackMedia &&
    results.hasTrackSub &&
    results.hasTrackSfx &&
    consoleErrors.length === 0;

  if (allPassed) {
    console.log('\n🎉 CAPCUT PRO 3-PANE DESKTOP LAYOUT PASSED 100%!');
    process.exit(0);
  } else {
    console.error('\n❌ SOME CHECKS FAILED!');
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
