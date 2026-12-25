// Thao tác thật trên trang duyệt bằng Edge. Chạy: node analysis/tests/test_review_page.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const EDGE = process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'talk11-review-'));
const source = path.join(folder, 'bai.json');
fs.copyFileSync(path.join(ROOT, 'docs/contract.sample.json'), source);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(check, name) {
  for (let i = 0; i < 100; i++) { const value = await check(); if (value) return value; await sleep(100); }
  throw new Error(`Quá thời gian: ${name}`);
}

const python = spawn('python', ['-m', 'analysis.review', source, '--no-browser'], {
  cwd: ROOT, env: { ...process.env, PYTHONIOENCODING: 'utf-8' }
});
const profile = path.join(folder, 'profile');
const edge = spawn(EDGE, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
let socket;
try {
  let output = '';
  python.stdout.on('data', data => { output += data; });
  const url = await until(() => output.match(/http:\/\/\S+/)?.[0], 'máy chủ duyệt');
  const portFile = path.join(profile, 'DevToolsActivePort');
  const port = await until(() => { try { return fs.readFileSync(portFile, 'utf8').split('\n')[0]; } catch { return null; } }, 'Edge');
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' })).json();
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let id = 0;
  const waiting = new Map(), errors = [];
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description);
    waiting.get(message.id)?.(message);
  };
  const send = (method, params = {}) => new Promise(resolve => { waiting.set(++id, resolve); socket.send(JSON.stringify({ id, method, params })); });
  const run = async expression => {
    const { result } = await send('Runtime.evaluate', { expression, returnByValue: true });
    assert.ok(!result.exceptionDetails, result.exceptionDetails?.exception?.description);
    return result.result.value;
  };
  const status = () => run(`document.getElementById('status')?.textContent || ''`);
  await send('Runtime.enable');

  await until(async () => (await status()).includes('Còn 2 từ'), 'tải dữ liệu');
  await run(`document.getElementById('next').click()`);
  assert.match(await run(`document.getElementById('heard').textContent`), /“ờ”/);
  await run(`document.getElementById('confirm').click()`);
  assert.match(await run(`document.getElementById('heard').textContent`), /“chời”/, 'tự chuyển sang từ kế tiếp');

  await run(`document.getElementById('text').value = 'giời'; document.getElementById('confirm').click()`);
  assert.match(await status(), /Đã duyệt hết · Chưa lưu/);
  await run(`document.getElementById('undo').click()`);
  assert.match(await status(), /Còn 1 từ/);
  assert.equal(await run(`document.getElementById('text').value`), 'trời', 'hoàn tác trả lại chữ cũ');

  await run(`[...document.querySelectorAll('#choices button')].find(b => b.textContent.includes('chời')).click()`);
  await run(`document.getElementById('save').click()`);
  await until(async () => (await status()).includes('bai.reviewed.srt'), 'lưu');
  assert.match(fs.readFileSync(path.join(folder, 'bai.reviewed.srt'), 'utf8'), /Vì sao bầu chời màu xanh\?/);
  assert.match(await run(`document.getElementById('note').innerText`), /Nhận xét cho bé[\s\S]*Độ trôi chảy/);

  await send('Page.reload');
  await until(async () => (await status()) === 'Đã duyệt hết', 'mở lại phần đã duyệt');
  if (process.env.SCREENSHOT) {
    await run(`select(8)`);
    fs.writeFileSync(process.env.SCREENSHOT, Buffer.from((await send('Page.captureScreenshot')).result.data, 'base64'));
  }
  assert.deepEqual(errors, []);
  console.log('PASS: duyệt, sửa, hoàn tác, lưu và mở lại');
} finally {
  socket?.close();
  python.kill();
  if (edge.exitCode === null) { edge.kill(); await new Promise(resolve => edge.once('exit', resolve)); }
  fs.rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
}
