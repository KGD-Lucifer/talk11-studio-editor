import { spawn } from 'child_process';
import path from 'path';

const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const fileUrl = 'file:///' + path.resolve('Tao_Khung_Thoi_Su_Talk11.html').replace(/\\/g, '/');

async function main() {
  console.log('Testing 6 Pillars and Category Tabs in Headless Edge...');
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
      const expectedCards = [
        'cardStudioTheme',
        'cardStudentVideo',
        'cardSubtitles',
        'cardBeautyEnhancer',
        'cardTvMedia',
        'cardDeskAndTransform'
      ];

      const actualCards = Array.from(document.querySelectorAll('.sidebar > .section-container, .sidebar > .card-box.section-container'))
        .map(el => el.id)
        .filter(id => expectedCards.includes(id));

      const cardsInExactOrder = expectedCards.every((id, idx) => actualCards[idx] === id);

      const hasBeautyWhitening = !!document.getElementById('sliderBeautyWhitening');
      const hasBeautyFaceBrighten = !!document.getElementById('sliderBeautyFaceBrighten');
      const hasBeautySmooth = !!document.getElementById('sliderBeautySmooth');
      const hasBtnAutoBeauty = !!document.getElementById('btnAutoBeautyEnhance');

      const hasDeskOverlay = !!document.getElementById('chkEnableDeskOverlay');
      const hasDeskOffsetY = !!document.getElementById('sliderDeskOffsetY');
      const hasResetDesk = !!document.getElementById('btnResetDeskOverlay');
      const hasResetTv = !!document.getElementById('btnResetTvPosition');
      const hasResetStudentPos = !!document.getElementById('btnResetStudentPos');
      const hasStudentPosX = !!document.getElementById('sliderStudentPosX');
      const hasStudentPosY = !!document.getElementById('sliderStudentPosY');
      const hasStudentScale = !!document.getElementById('sliderStudentScale');

      const tabPillar1 = document.querySelector('.sidebar-tab-pill[data-tab="pillar1"]');
      const tabPillar6 = document.querySelector('.sidebar-tab-pill[data-tab="pillar6"]');
      const tabAll = document.querySelector('.sidebar-tab-pill[data-tab="all"]');

      let pillar1ClickWorks = false;
      if (tabPillar1) {
        tabPillar1.click();
        const card1 = document.getElementById('cardStudioTheme');
        const card2 = document.getElementById('cardStudentVideo');
        pillar1ClickWorks = !card1.classList.contains('sidebar-hidden-by-tab') && card2.classList.contains('sidebar-hidden-by-tab');
      }

      let pillar6ClickWorks = false;
      if (tabPillar6) {
        tabPillar6.click();
        const card6 = document.getElementById('cardDeskAndTransform');
        const card1 = document.getElementById('cardStudioTheme');
        pillar6ClickWorks = !card6.classList.contains('sidebar-hidden-by-tab') && card1.classList.contains('sidebar-hidden-by-tab');
      }

      let allClickWorks = false;
      if (tabAll) {
        tabAll.click();
        const card1 = document.getElementById('cardStudioTheme');
        const card6 = document.getElementById('cardDeskAndTransform');
        allClickWorks = !card1.classList.contains('sidebar-hidden-by-tab') && !card6.classList.contains('sidebar-hidden-by-tab');
      }

      return {
        actualCards,
        cardsInExactOrder,
        hasBeautyWhitening,
        hasBeautyFaceBrighten,
        hasBeautySmooth,
        hasBtnAutoBeauty,
        hasDeskOverlay,
        hasDeskOffsetY,
        hasResetDesk,
        hasResetTv,
        hasResetStudentPos,
        hasStudentPosX,
        hasStudentPosY,
        hasStudentScale,
        pillar1ClickWorks,
        pillar6ClickWorks,
        allClickWorks
      };
    })()
  `);

  console.log('Results:\n', JSON.stringify(results, null, 2));
  console.log('Console Errors count:', consoleErrors.length);
  if (consoleErrors.length > 0) {
    console.error('Console errors:', consoleErrors);
  }

  ws.close();
  edgeProc.kill();

  const allPassed = results &&
    results.cardsInExactOrder &&
    results.hasBeautyWhitening &&
    results.hasDeskOverlay &&
    results.hasResetStudentPos &&
    results.pillar1ClickWorks &&
    results.pillar6ClickWorks &&
    results.allClickWorks &&
    consoleErrors.length === 0;

  if (allPassed) {
    console.log('\n🎉 ALL 6 PILLARS & INTERACTIONS PASSED 100%!');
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
