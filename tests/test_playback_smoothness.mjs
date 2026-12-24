import { spawn } from 'child_process';
import path from 'path';

const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const APP_URL = 'file:///' + path.resolve('Tao_Khung_Thoi_Su_Talk11.html').replace(/\\/g, '/');

async function test() {
  console.log('Testing Playback Smoothness & Zero-Seeking Loop in Headless Edge...');
  const edgeProc = spawn(EDGE_PATH, [
    '--headless=new',
    '--remote-debugging-port=9292',
    '--window-size=1680,980',
    '--disable-gpu',
    'about:blank'
  ]);

  let res = null;
  for (let i = 0; i < 15; i++) {
    await new Promise(r => setTimeout(r, 400));
    try {
      res = await fetch('http://127.0.0.1:9292/json/new?' + encodeURIComponent(APP_URL), { method: 'PUT' });
      if (res.ok) break;
    } catch(e) {}
  }

  const target = await res.json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);

  let idSeq = 1;
  const pending = new Map();
  function send(method, params = {}) {
    return new Promise((resolve) => {
      const id = idSeq++;
      pending.set(id, resolve);
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const resolve = pending.get(msg.id);
      pending.delete(msg.id);
      resolve(msg);
    }
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await new Promise(r => setTimeout(r, 2000));

  const playbackEval = await send('Runtime.evaluate', {
    expression: `(async () => {
      // Create mock video stream
      const c = document.createElement('canvas');
      c.width = 640; c.height = 360;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#FF8C00'; ctx.fillRect(100, 50, 200, 250);
      const stream = c.captureStream(30);
      const vid = document.createElement('video');
      vid.srcObject = stream;
      vid.muted = true;
      document.body.appendChild(vid);
      await vid.play();

      studentVideoElem = vid;
      enableStudentVideo = true;
      rawStudentVideoDuration = 30;
      studentVideoDuration = 30;

      // Start timeline playback
      isTimelinePlaying = true;
      let seekCount = 0;
      vid.addEventListener('seeking', () => { seekCount++; });

      const startSec = previewCurrentSec;
      const t0 = performance.now();
      let framesCounted = 0;

      await new Promise(r => {
        const interval = setInterval(() => {
          framesCounted++;
          if (performance.now() - t0 >= 1500) {
            clearInterval(interval);
            r();
          }
        }, 16);
      });

      return {
        playedForMs: performance.now() - t0,
        seekCountDuringPlay: seekCount,
        previewCurrentSec,
        videoCurrentTime: vid.currentTime,
        isTimelinePlaying,
        isPaused: vid.paused
      };
    })()`,
    awaitPromise: true,
    returnByValue: true
  });

  const playbackResult = playbackEval.result?.result?.value;
  if (!playbackResult) {
    throw new Error(playbackEval.result?.exceptionDetails?.exception?.description || 'Playback test returned no result');
  }
  if (playbackResult.seekCountDuringPlay !== 0) {
    throw new Error(`Playback unexpectedly sought ${playbackResult.seekCountDuringPlay} times`);
  }
  console.log('Playback Smoothness Results:', playbackResult);

  const interactionEval = await send('Runtime.evaluate', {
    expression: `(async () => {
      const previousPlaying = isTimelinePlaying;
      const previousActiveElement = document.activeElement;
      const slider = document.createElement('input');
      slider.type = 'range';
      document.body.appendChild(slider);
      slider.focus();
      isTimelinePlaying = false;

      const originalRenderNow = renderNow;
      let renderCount = 0;
      renderNow = function(timeSec) {
        renderCount++;
        return originalRenderNow(timeSec);
      };

      try {
        render(previewCurrentSec);
        render(previewCurrentSec);
        const immediateRenderCount = renderCount;
        await new Promise(resolve => setTimeout(resolve, 100));
        return {
          immediateRenderCount,
          renderCount,
          requestConsumed: !previewRenderRequested
        };
      } finally {
        renderNow = originalRenderNow;
        slider.remove();
        if (previousActiveElement && typeof previousActiveElement.focus === 'function') {
          previousActiveElement.focus();
        }
        isTimelinePlaying = previousPlaying;
      }
    })()`,
    awaitPromise: true,
    returnByValue: true
  });
  const interactionResult = interactionEval.result?.result?.value;
  if (!interactionResult || interactionResult.immediateRenderCount !== 0 ||
      interactionResult.renderCount !== 1 || !interactionResult.requestConsumed) {
    throw new Error(
      interactionEval.result?.exceptionDetails?.exception?.description ||
      `Preview renders were not coalesced: ${JSON.stringify(interactionResult)}`
    );
  }
  console.log('Paused interaction render coalescing:', interactionResult);

  const previewChromaEval = await send('Runtime.evaluate', {
    expression: `(async () => {
      const source = document.createElement('canvas');
      source.width = 720;
      source.height = 1280;
      const sourceCtx = source.getContext('2d');
      sourceCtx.fillStyle = '#00FF00';
      sourceCtx.fillRect(0, 0, source.width, source.height);

      const video = document.createElement('video');
      video.muted = true;
      video.srcObject = source.captureStream(30);
      document.body.appendChild(video);
      await video.play();

      const old = {
        video: studentVideoElem,
        playing: isTimelinePlaying,
        enabled: studentChromaEnabled,
        mode: studentChromaMode,
        preMatted: studentVideoIsPreMatted,
        forceReprocess: forceChromaReprocess
      };
      try {
        isTimelinePlaying = false;
        studentVideoElem = video;
        studentChromaEnabled = true;
        studentChromaMode = 'ai_auto';
        studentVideoIsPreMatted = false;
        forceChromaReprocess = true;
        const aiProcessed = processStudentChromaKey();
        const aiPreview = {
          width: aiProcessed ? aiProcessed.width : 0,
          height: aiProcessed ? aiProcessed.height : 0
        };
        isTimelinePlaying = true;
        forceChromaReprocess = true;
        const aiPlaybackProcessed = processStudentChromaKey();
        const aiPlaybackPreview = {
          width: aiPlaybackProcessed ? aiPlaybackProcessed.width : 0,
          height: aiPlaybackProcessed ? aiPlaybackProcessed.height : 0
        };
        studentChromaMode = 'green';
        forceChromaReprocess = true;
        const chromaProcessed = processStudentChromaKey();
        return {
          aiPreview,
          aiPlaybackPreview,
          chromaPreview: { width: chromaProcessed ? chromaProcessed.width : 0, height: chromaProcessed ? chromaProcessed.height : 0 }
        };
      } finally {
        video.pause();
        video.srcObject.getTracks().forEach(track => track.stop());
        video.remove();
        studentVideoElem = old.video;
        isTimelinePlaying = old.playing;
        studentChromaEnabled = old.enabled;
        studentChromaMode = old.mode;
        studentVideoIsPreMatted = old.preMatted;
        forceChromaReprocess = old.forceReprocess;
      }
    })()`,
    awaitPromise: true,
    returnByValue: true
  });
  const previewChromaResult = previewChromaEval.result?.result?.value;
  if (!previewChromaResult ||
      previewChromaResult.aiPreview.width !== 540 || previewChromaResult.aiPreview.height !== 960 ||
      previewChromaResult.aiPlaybackPreview.width !== 360 || previewChromaResult.aiPlaybackPreview.height !== 640 ||
      previewChromaResult.chromaPreview.width !== 360 || previewChromaResult.chromaPreview.height !== 640) {
    throw new Error(
      previewChromaEval.result?.exceptionDetails?.exception?.description ||
      `Unexpected portrait preview dimensions: ${JSON.stringify(previewChromaResult)}`
    );
  }
  console.log('Portrait AI preview dimensions:', previewChromaResult);

  ws.close();
  edgeProc.kill();
}

test().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
