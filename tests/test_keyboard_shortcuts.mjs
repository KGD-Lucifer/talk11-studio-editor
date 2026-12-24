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
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'talk11-shortcuts-'));
  const edge = spawn(EDGE_PATH, [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`,
    '--window-size=1440,900',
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
          `http://127.0.0.1:${port}/json/new?${encodeURIComponent(APP_URL)}`,
          { method: 'PUT' }
        );
        if (targetResponse.ok) break;
      } catch {}
      await new Promise(resolve => setTimeout(resolve, 300));
    }
    assert.ok(targetResponse?.ok, 'Could not open the editor in headless Edge.');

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
    await new Promise(resolve => setTimeout(resolve, 1800));

    const initial = await evaluate(`(() => {
      const manager = window.Talk11KeyboardShortcuts;
      if (!manager) throw new Error('Keyboard shortcut manager did not initialize.');
      document.getElementById('btnHomeShortcuts')?.click();
      const presets = Array.from(document.querySelectorAll('#keyboardShortcutPreset option'), option => option.value);
      const noInitialConflicts = document.getElementById('keyboardConflictSummary').textContent === 'No shortcut conflicts.';
      return { presets, noInitialConflicts, hasRateTool: manager.getCommands().some(command => command.id === 'rateTool') };
    })()`);
    assert.deepEqual(initial.presets, ['capcut', 'premiere', 'davinci', 'custom']);
    assert.equal(initial.noInitialConflicts, true);
    assert.equal(initial.hasRateTool, true);

    const interactions = await evaluate(`(() => {
      const sendKey = (target, key, code) => {
        const event = new KeyboardEvent('keydown', { key, code, bubbles: true, cancelable: true });
        target.dispatchEvent(event);
        return event.defaultPrevented;
      };

      const toolHandled = sendKey(document.body, 'c', 'KeyC');
      const selectedTool = activeTimelineTool;
      const beforeSequence = timelineSpeedMultiplier;
      sendKey(document.body, 'j', 'KeyJ');
      sendKey(document.body, 'j', 'KeyJ');
      const speedAfterSequence = timelineSpeedMultiplier;

      document.querySelector('[data-capture="rateTool"]').click();
      return {
        toolHandled,
        selectedTool,
        beforeSequence,
        speedAfterSequence
      };
    })()`);
    assert.equal(interactions.toolHandled, true);
    assert.equal(interactions.selectedTool, 'razor');
    assert.equal(interactions.speedAfterSequence, 1.5);

    await send('Input.dispatchKeyEvent', {
      type: 'keyDown', key: 'c', code: 'KeyC',
      windowsVirtualKeyCode: 67, nativeVirtualKeyCode: 67
    });
    await send('Input.dispatchKeyEvent', {
      type: 'keyUp', key: 'c', code: 'KeyC',
      windowsVirtualKeyCode: 67, nativeVirtualKeyCode: 67
    });
    const remapping = await evaluate(`(() => {
      const conflictShown = document.getElementById('keyboardConflictSummary').textContent.includes('Blade / Razor tool');
      document.querySelector('[data-shortcut-row="rateTool"] [data-reset]').click();
      const conflictCleared = document.getElementById('keyboardConflictSummary').textContent === 'No shortcut conflicts.';
      const input = document.createElement('input');
      document.body.appendChild(input);
      input.focus();
      const event = new KeyboardEvent('keydown', { key: 'c', code: 'KeyC', bubbles: true, cancelable: true });
      input.dispatchEvent(event);
      const inputPrevented = event.defaultPrevented;
      const inputKeptFocus = document.activeElement === input;
      input.remove();
      const select = document.getElementById('keyboardShortcutPreset');
      select.value = 'davinci';
      select.dispatchEvent(new Event('change', { bubbles: true }));
      const davinciMap = window.Talk11KeyboardShortcuts.getCurrentMap();
      select.value = 'premiere';
      select.dispatchEvent(new Event('change', { bubbles: true }));
      return {
        conflictShown, conflictCleared, inputPrevented, inputKeptFocus,
        davinciBlade: davinciMap.bladeTool,
        davinciSelection: davinciMap.selectionTool
      };
    })()`);
    assert.equal(remapping.conflictShown, true);
    assert.equal(remapping.conflictCleared, true);
    assert.equal(remapping.inputPrevented, false);
    assert.equal(remapping.inputKeptFocus, true);
    assert.deepEqual(remapping.davinciBlade, ['B']);
    assert.deepEqual(remapping.davinciSelection, ['A']);

    await send('Page.reload');
    await new Promise(resolve => setTimeout(resolve, 1000));
    const persisted = await evaluate(`(() => ({
      preset: window.Talk11KeyboardShortcuts.getState().selectedPreset,
      ripple: window.Talk11KeyboardShortcuts.getCurrentMap().rippleTool,
      rate: window.Talk11KeyboardShortcuts.getCurrentMap().rateTool
    }))()`);
    assert.equal(persisted.preset, 'premiere');
    assert.deepEqual(persisted.ripple, ['B']);
    assert.deepEqual(persisted.rate, ['R']);
    console.log('Keyboard shortcuts regression checks passed.');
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
