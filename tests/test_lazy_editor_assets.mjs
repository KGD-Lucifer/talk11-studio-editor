import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const EDGE_PATH = process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP_URL = `file:///${path.join(ROOT, 'Tao_Khung_Thoi_Su_Talk11.html').replace(/\\/g, '/')}`;

async function getFreePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();
  await new Promise(resolve => server.close(resolve));
  return port;
}

async function run() {
  assert.ok(fs.existsSync(EDGE_PATH), `Microsoft Edge was not found at ${EDGE_PATH}`);
  const port = await getFreePort();
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'talk11-lazy-assets-'));
  const edge = spawn(EDGE_PATH, [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`,
    '--disable-gpu',
    '--no-first-run',
    'about:blank'
  ], { stdio: 'ignore' });

  let socket;
  try {
    let targetResponse;
    for (let attempt = 0; attempt < 30; attempt++) {
      try {
        targetResponse = await fetch(
          `http://127.0.0.1:${port}/json/new?about:blank`,
          { method: 'PUT' }
        );
        if (targetResponse.ok) break;
      } catch {}
      await new Promise(resolve => setTimeout(resolve, 300));
    }
    assert.ok(targetResponse?.ok, 'Could not open a headless Edge target.');

    const target = await targetResponse.json();
    socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', reject, { once: true });
    });

    let nextId = 1;
    const pending = new Map();
    socket.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      if (!message.id || !pending.has(message.id)) return;
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    });

    function send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = nextId++;
        pending.set(id, { resolve, reject });
        socket.send(JSON.stringify({ id, method, params }));
      });
    }

    async function evaluate(expression) {
      const response = await send('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true
      });
      if (response.exceptionDetails) {
        throw new Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
      }
      return response.result.value;
    }

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Page.navigate', { url: APP_URL });
    await new Promise(resolve => setTimeout(resolve, 2200));

    const appState = await evaluate(`({
      editorEntry: typeof window.enterEditorView,
      initializer: typeof window.initializeTalk11EditorAssets,
      segmentationInitialized: typeof selfieSegmentation !== 'undefined' && selfieSegmentation !== null
    })`);
    assert.equal(appState.editorEntry, 'function', 'The editor entry point should be available.');
    assert.equal(appState.initializer, 'function', 'The lazy asset initializer should be available.');
    assert.equal(appState.segmentationInitialized, false, 'AI segmentation should not initialize on the home screen.');

    await evaluate(`(() => {
      const initializer = window.initializeTalk11EditorAssets;
      window.__editorAssetInitCalls = 0;
      window.initializeTalk11EditorAssets = (...args) => {
        window.__editorAssetInitCalls += 1;
        return initializer(...args);
      };
    })()`);

    await evaluate('window.enterEditorView()');
    await new Promise(resolve => setTimeout(resolve, 800));
    const enteredState = await evaluate(`({
      calls: window.__editorAssetInitCalls || 0,
      editorDisplay: document.getElementById('talk11EditorScreen')?.style.display
    })`);
    assert.equal(enteredState.editorDisplay, 'flex', 'Entering the editor should display its screen.');
    assert.equal(enteredState.calls, 1, 'Editor media assets should initialize once after entering the editor.');
    console.log('Lazy editor asset initialization checks passed.');
  } finally {
    if (socket && socket.readyState === WebSocket.OPEN) socket.close();
    if (edge.exitCode === null) {
      const exited = new Promise(resolve => edge.once('exit', resolve));
      edge.kill();
      await exited;
    }
    for (let attempt = 0; attempt < 8; attempt++) {
      try {
        fs.rmSync(profileDir, { recursive: true, force: true });
        break;
      } catch (error) {
        if (attempt === 7) throw error;
        await new Promise(resolve => setTimeout(resolve, 250));
      }
    }
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
