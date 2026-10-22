import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { exec, spawn } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 8080;
const ROOT = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=UTF-8',
  '.js': 'text/javascript; charset=UTF-8',
  '.mjs': 'text/javascript; charset=UTF-8',
  '.css': 'text/css; charset=UTF-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
  '.tflite': 'application/octet-stream',
  '.binarypb': 'application/octet-stream'
};

const server = http.createServer((req, res) => {
  const startTime = Date.now();

  // Production Security Headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  let reqUrl = decodeURI(req.url.split('?')[0]);

  // 1. Production Health Check Endpoint
  if (reqUrl === '/health' || reqUrl === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      status: 'UP',
      service: 'TALK11 Broadcast Studio',
      uptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString()
    }));
    return;
  }

  if (reqUrl === '/' || reqUrl === '') {
    reqUrl = '/Tao_Khung_Thoi_Su_Talk11.html';
  }

  // 2. Safe Video Save Endpoint with Payload Limit (Max 200MB)
  if (req.method === 'POST' && reqUrl === '/api/save-test-video') {
    const targetFile = path.join(ROOT, 'TALK11_E2E_Test_Output.webm');
    let receivedBytes = 0;
    const MAX_UPLOAD_BYTES = 200 * 1024 * 1024; // 200 MB limit
    const outStream = fs.createWriteStream(targetFile);

    req.on('data', (chunk) => {
      receivedBytes += chunk.length;
      if (receivedBytes > MAX_UPLOAD_BYTES) {
        req.destroy();
        outStream.destroy();
        try { fs.unlinkSync(targetFile); } catch(e) {}
        res.writeHead(413, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Payload Too Large: Toi da 200MB' }));
      }
    });

    req.pipe(outStream);
    req.on('end', () => {
      if (receivedBytes <= MAX_UPLOAD_BYTES) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, file: targetFile, bytes: receivedBytes }));
      }
    });
    return;
  }

  // 2.5 RVM AI Video Matting Endpoint (CapCut Pro Standard - Secure Spawn)
  if (req.method === 'POST' && reqUrl === '/api/rvm-matte') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const payload = JSON.parse(body || '{}');
        const inputRel = path.basename(payload.input || 'student_input_sample.mp4');
        const inputAbs = path.resolve(ROOT, inputRel);
        const outputRel = 'TALK11_RVM_Matte_' + Date.now() + '.mp4';
        const outputAbs = path.resolve(ROOT, outputRel);

        // Path traversal protection
        if (!inputAbs.startsWith(ROOT) || !outputAbs.startsWith(ROOT)) {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'Path traversal forbidden' }));
          return;
        }

        if (!fs.existsSync(inputAbs)) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'File video khong ton tai' }));
          return;
        }

        const pyArgs = ['tach_nen_rvm_capcut.py', '-i', inputAbs, '-o', outputAbs];
        if (payload.hairDetail !== undefined) pyArgs.push('--hair-detail', String(payload.hairDetail));
        if (payload.coreProtect !== undefined) pyArgs.push('--core-protect', String(payload.coreProtect));
        if (payload.despill !== undefined) pyArgs.push('--despill', String(payload.despill));
        if (payload.choke !== undefined) pyArgs.push('--choke', String(payload.choke));
        const pyProc = spawn('python', pyArgs, { cwd: ROOT });
        let stderrData = '';
        pyProc.stderr.on('data', d => stderrData += d);
        pyProc.on('close', code => {
          if (code !== 0) {
            console.error('RVM Execution error code:', code, stderrData);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: stderrData || `Process exited with code ${code}` }));
          } else {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
              success: true,
              outputFile: outputRel,
              outputUrl: `/${outputRel}`
            }));
          }
        });
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  // 2.6 Direct Upload & RVM AI Video Matting Endpoint (With 200MB size limit)
  if (req.method === 'POST' && reqUrl === '/api/upload-and-rvm-matte') {
    const contentLength = parseInt(req.headers['content-length'] || '0', 10);
    if (contentLength > 200 * 1024 * 1024) {
      res.writeHead(413, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: 'Tep video vuot qua gioi han 200MB' }));
      return;
    }

    const tempUpload = path.join(ROOT, 'temp_rvm_in_' + Date.now() + '.mp4');
    const outputRel = 'TALK11_RVM_Matte_' + Date.now() + '.mp4';
    const outputAbs = path.join(ROOT, outputRel);
    const outStream = fs.createWriteStream(tempUpload);

    let bytesReceived = 0;
    req.on('data', chunk => {
      bytesReceived += chunk.length;
      if (bytesReceived > 200 * 1024 * 1024) {
        req.destroy();
        try { fs.unlinkSync(tempUpload); } catch(e) {}
      }
    });

    req.pipe(outStream);
    outStream.on('finish', () => {
      const parsedUrl = new URL(req.url, 'http://127.0.0.1');
      const pyArgs = ['tach_nen_rvm_capcut.py', '-i', tempUpload, '-o', outputAbs];
      const hDetail = parsedUrl.searchParams.get('hairDetail');
      const cProtect = parsedUrl.searchParams.get('coreProtect');
      const dSpill = parsedUrl.searchParams.get('despill');
      const cChoke = parsedUrl.searchParams.get('choke');
      if (hDetail) pyArgs.push('--hair-detail', hDetail);
      if (cProtect) pyArgs.push('--core-protect', cProtect);
      if (dSpill) pyArgs.push('--despill', dSpill);
      if (cChoke) pyArgs.push('--choke', cChoke);
      const pyProc = spawn('python', pyArgs, { cwd: ROOT });
      let stderrData = '';
      pyProc.stderr.on('data', d => stderrData += d);
      pyProc.on('close', code => {
        try { fs.unlinkSync(tempUpload); } catch(e) {}
        if (code !== 0) {
          console.error('Upload RVM error code:', code, stderrData);
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: stderrData || `Process exited with code ${code}` }));
        } else {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: true,
            outputFile: outputRel,
            outputUrl: `/${outputRel}`
          }));
        }
      });
    });
    return;
  }

  // 2.7 TALK11 AI ENGINE: List Available Voices (Facebook News Dubbing)
  if (req.method === 'GET' && reqUrl === '/api/ai/list-voices') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      success: true,
      voices: [
        { id: 'nam_minh', name: 'BTV Nam Minh (Thời Sự Nam - Trầm Ấm)', gender: 'male', voiceId: 'vi-VN-NamMinhNeural', desc: 'Chuẩn phát thanh viên VTV / Tin tức Facebook' },
        { id: 'hoai_my', name: 'BTV Hoài My (Thời Sự Nữ - Dịu Dàng)', gender: 'female', voiceId: 'vi-VN-HoaiMyNeural', desc: 'Thuyết minh phóng sự / Video ngắn lôi cuốn' }
      ]
    }));
    return;
  }

  // 2.8 TALK11 AI ENGINE: Transcribe & Translate English Video
  if (req.method === 'POST' && reqUrl === '/api/ai/transcribe-translate') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const payload = JSON.parse(body || '{}');
        const inputRel = path.basename(payload.input || 'student_input_sample.mp4');
        let inputAbs = path.resolve(ROOT, inputRel);
        if (!fs.existsSync(inputAbs)) {
          const in01 = path.resolve(ROOT, '01_INPUT_VIDEO', inputRel);
          if (fs.existsSync(in01)) inputAbs = in01;
        }

        if (!fs.existsSync(inputAbs)) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'File video khong ton tai: ' + inputRel }));
          return;
        }

        const modelSize = payload.model || 'base';
        const pyArgs = ['talk11_ai_engine.py', '--action', 'transcribe_translate', '-i', inputAbs, '--model', modelSize];
        const pyProc = spawn('python', pyArgs, { cwd: ROOT });
        let stdoutData = '';
        let stderrData = '';

        pyProc.stdout.on('data', d => stdoutData += d);
        pyProc.stderr.on('data', d => {
          stderrData += d;
          console.log('[AI Engine Log]:', d.toString().trim());
        });

        pyProc.on('close', code => {
          if (code !== 0) {
            console.error('AI Engine Error:', code, stderrData);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: stderrData || `Loi xu ly ma code: ${code}` }));
          } else {
            try {
              const result = JSON.parse(stdoutData.trim());
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify(result));
            } catch(eJson) {
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ success: true, raw: stdoutData }));
            }
          }
        });
      } catch(err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  // 2.9 TALK11 AI ENGINE: Dub Text with Vietnamese AI Voice
  if (req.method === 'POST' && reqUrl === '/api/ai/dub-voice') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const payload = JSON.parse(body || '{}');
        const text = (payload.text || '').trim();
        if (!text) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'Thieu van ban long tieng (text)' }));
          return;
        }

        const voiceKey = payload.voice || 'nam_minh';
        const rate = payload.rate || '+0%';
        const outDir = path.resolve(ROOT, '03_ASSETS', 'Music_SFX');
        if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

        const filename = 'TALK11_Voice_' + Date.now() + '.mp3';
        const outputAbs = path.join(outDir, filename);

        const pyArgs = ['talk11_ai_engine.py', '--action', 'dub_text', '--text', text, '--voice', voiceKey, '--rate', rate, '-o', outputAbs];
        const pyProc = spawn('python', pyArgs, { cwd: ROOT });
        let stdoutData = '';
        let stderrData = '';

        pyProc.stdout.on('data', d => stdoutData += d);
        pyProc.stderr.on('data', d => stderrData += d);

        pyProc.on('close', code => {
          if (code !== 0) {
            console.error('AI Dub Error:', code, stderrData);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: stderrData || `Process code ${code}` }));
          } else {
            const relUrl = `/03_ASSETS/Music_SFX/${filename}`;
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
              success: true,
              audioUrl: relUrl,
              audioFile: filename,
              textLength: text.length
            }));
          }
        });
      } catch(err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  // 2.10 TALK11 AI ENGINE: Upload English Video & Full Auto Dubbing
  if (req.method === 'POST' && reqUrl.startsWith('/api/ai/upload-and-dub')) {
    const contentLength = parseInt(req.headers['content-length'] || '0', 10);
    if (contentLength > 300 * 1024 * 1024) {
      res.writeHead(413, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: 'Video vuot qua gioi han 300MB' }));
      return;
    }

    const tempUpload = path.join(ROOT, 'temp_en_upload_' + Date.now() + '.mp4');
    const outStream = fs.createWriteStream(tempUpload);

    req.pipe(outStream);
    outStream.on('finish', () => {
      const parsedUrl = new URL(req.url, 'http://127.0.0.1');
      const voiceKey = parsedUrl.searchParams.get('voice') || 'nam_minh';
      const modelSize = parsedUrl.searchParams.get('model') || 'base';

      const pyArgs = ['talk11_ai_engine.py', '--action', 'process_video', '-i', tempUpload, '--voice', voiceKey, '--model', modelSize];
      const pyProc = spawn('python', pyArgs, { cwd: ROOT });
      let stdoutData = '';
      let stderrData = '';

      pyProc.stdout.on('data', d => stdoutData += d);
      pyProc.stderr.on('data', d => {
        stderrData += d;
        console.log('[AI Process Video Log]:', d.toString().trim());
      });

      pyProc.on('close', code => {
        try { fs.unlinkSync(tempUpload); } catch(e) {}
        if (code !== 0) {
          console.error('AI Upload Video Error:', code, stderrData);
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: stderrData || `Loi xu ly: ${code}` }));
        } else {
          try {
            const result = JSON.parse(stdoutData.trim());
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(result));
          } catch(eJson) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: true, raw: stdoutData }));
          }
        }
      });
    });
    return;
  }
  const safePath = path.normalize(path.resolve(ROOT, '.' + reqUrl));
  if (!safePath.startsWith(ROOT)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=UTF-8' });
    res.end('403 Forbidden');
    return;
  }

  const filePath = safePath;

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=UTF-8' });
      res.end('404 Not Found: ' + reqUrl);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stats.size,
      'Cache-Control': 'no-cache'
    });

    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  });
});

server.listen(PORT, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${PORT}/Tao_Khung_Thoi_Su_Talk11.html`;
  console.log(`=======================================================`);
  console.log(`  TALK11 BROADCAST STUDIO (CAPCUT PC DESKTOP ENGINE)`);
  console.log(`  Server dang chay tai: ${url}`);
  console.log(`=======================================================`);

  // Open browser in Desktop App mode (CapCut PC style frameless window)
  let startCmd = `start "" "${url}"`;
  if (process.platform === 'win32') {
    const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
    const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
    if (fs.existsSync(edgePath)) {
      startCmd = `start "" "${edgePath}" --app="${url}" --window-size=1680,980`;
    } else if (fs.existsSync(chromePath)) {
      startCmd = `start "" "${chromePath}" --app="${url}" --window-size=1680,980`;
    }
  } else if (process.platform === 'darwin') {
    startCmd = `open "${url}"`;
  } else {
    startCmd = `xdg-open "${url}"`;
  }
  if (!process.env.NO_AUTO_OPEN) {
    exec(startCmd, () => {});
  } else {
    console.log(`[TEST MODE] Auto-open browser suppressed (NO_AUTO_OPEN=1)`);
  }
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    const nextPort = Number(PORT) + 1;
    console.log(`Port ${PORT} dang ban, chuyen sang port ${nextPort}...`);
    process.env.PORT = nextPort;
    server.listen(nextPort, '127.0.0.1');
  } else {
    console.error('Server error:', err);
  }
});
