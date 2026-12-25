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
  '.json': 'application/json; charset=UTF-8',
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

// Quan ly cac tac vu tach nen video AI dang chay
const ACTIVE_MATTE_JOBS = new Map();

// --- Bao mat: chi cho phep chinh trang Studio (localhost) goi API ---
const LOCAL_HOSTNAMES = new Set(['127.0.0.1', 'localhost', '[::1]']);
const ROOT_PREFIX = ROOT.endsWith(path.sep) ? ROOT : ROOT + path.sep;

// Chan DNS rebinding (Host la), va chan trang web khac goi API (Origin la).
// Request khong co Origin (script Node/Python, curl) van duoc phep.
function isTrustedRequest(req, isSensitive) {
  let hostname;
  try { hostname = new URL('http://' + (req.headers.host || '')).hostname; } catch { return false; }
  if (!LOCAL_HOSTNAMES.has(hostname)) return false;
  if (!isSensitive) return true;

  const origin = req.headers.origin;
  if (origin) {
    try {
      const o = new URL(origin);
      if (o.host !== req.headers.host || !LOCAL_HOSTNAMES.has(o.hostname)) return false;
    } catch { return false; }
  }
  if (req.headers['sec-fetch-site'] === 'cross-site') return false;
  return true;
}

// Tra ve duong dan tuyet doi neu nam trong thu muc du an, nguoc lai null.
function resolveInRoot(rel) {
  if (typeof rel !== 'string' || !rel) return null;
  const abs = path.resolve(ROOT, rel.replace(/^[\\/]+/, ''));
  return (abs === ROOT || abs.startsWith(ROOT_PREFIX)) ? abs : null;
}

const server = http.createServer((req, res) => {
  const startTime = Date.now();

  // Security Headers (khong bat CORS: API chi danh cho trang cung origin)
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');

  const isSensitive = req.method !== 'GET' && req.method !== 'HEAD' || req.url.startsWith('/api/');
  if (!isTrustedRequest(req, isSensitive)) {
    res.writeHead(403, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, error: 'Forbidden: request khong den tu TALK11 Studio' }));
    return;
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  let reqUrl;
  try {
    reqUrl = decodeURI(req.url.split('?')[0]);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=UTF-8' });
    res.end('400 Bad Request');
    return;
  }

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
        const outputRel = 'TALK11_RVM_Matte_' + Date.now() + '.webm';
        const outputAbs = path.resolve(ROOT, outputRel);

        // Path traversal protection
        if (!inputAbs.startsWith(ROOT_PREFIX) || !outputAbs.startsWith(ROOT_PREFIX)) {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'Path traversal forbidden' }));
          return;
        }

        if (!fs.existsSync(inputAbs)) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=UTF-8' });
          res.end(JSON.stringify({ success: false, error: 'File video khong ton tai' }));
          return;
        }

        const pyArgs = ['tach_nen_rvm_capcut.py', '-i', inputAbs, '-o', outputAbs, '--format', 'transparent_webm'];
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
    const outputRel = 'TALK11_RVM_Matte_' + Date.now() + '.webm';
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
      const pyArgs = ['tach_nen_rvm_capcut.py', '-i', tempUpload, '-o', outputAbs, '--format', 'transparent_webm'];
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
      pyProc.on('error', err => {
        try { fs.unlinkSync(tempUpload); } catch(e) {}
        if (res.writableEnded) return;
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      });
      pyProc.on('close', code => {
        try { fs.unlinkSync(tempUpload); } catch(e) {}
        if (res.writableEnded) return;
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

  // 2.7 TALK11 AI ENGINE: List Available Voices (Facebook News Dubbing & Bilingual)
  if (req.method === 'GET' && reqUrl === '/api/ai/list-voices') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      success: true,
      voices: [
        { id: 'nam_minh', name: 'BTV Nam Minh (Thời Sự Nam - Trầm Ấm)', gender: 'male', voiceId: 'vi-VN-NamMinhNeural', lang: 'vi', desc: 'Chuẩn phát thanh viên VTV / Tin tức Facebook' },
        { id: 'hoai_my', name: 'BTV Hoài My (Thời Sự Nữ - Dịu Dàng)', gender: 'female', voiceId: 'vi-VN-HoaiMyNeural', lang: 'vi', desc: 'Thuyết minh phóng sự / Video ngắn lôi cuốn' },
        { id: 'en_jenny', name: 'BTV Jenny (English US - Nữ Thời Sự)', gender: 'female', voiceId: 'en-US-JennyNeural', lang: 'en', desc: 'Phát thanh viên chuẩn truyền hình Mỹ' },
        { id: 'en_guy', name: 'BTV Guy (English US - Nam Tin Tức)', gender: 'male', voiceId: 'en-US-GuyNeural', lang: 'en', desc: 'Bản tin phóng sự tiếng Anh trang trọng' },
        { id: 'en_sonia', name: 'BTV Sonia (English UK - Giọng Hoàng Gia)', gender: 'female', voiceId: 'en-GB-SoniaNeural', lang: 'en', desc: 'Bản tin quốc tế BBC News chuẩn Anh - Anh' }
      ]
    }));
    return;
  }

  // 2.8.1 TALK11 AI ENGINE: Multilingual speech transcription
  if (req.method === 'POST' && reqUrl === '/api/ai/transcribe') {
    const parsedUrl = new URL(req.url, 'http://127.0.0.1');
    const modelSize = parsedUrl.searchParams.get('model') || 'base';
    const language = parsedUrl.searchParams.get('language') || 'auto';
    const accent = parsedUrl.searchParams.get('accent') || 'auto';
    const audioCleaning = parsedUrl.searchParams.get('audio_cleaning') || 'light';
    const contextCorrection = parsedUrl.searchParams.get('context_correction') === 'true';
    const correctionThresholdValue = parsedUrl.searchParams.get('correction_threshold');
    const correctionThreshold = correctionThresholdValue === null ? 0.65 : Number(correctionThresholdValue);
    const topic = (parsedUrl.searchParams.get('topic') || '').trim();
    const validModels = new Set(['tiny', 'base', 'small']);
    const validLanguages = new Set(['auto', 'vi', 'en', 'en-US', 'en-GB']);
    const validAccents = new Set(['auto', 'en-US', 'en-GB']);
    const validAudioCleaning = new Set(['off', 'light', 'strong']);
    const maxUploadBytes = 300 * 1024 * 1024;

    if (!validModels.has(modelSize)) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=UTF-8' });
      res.end(JSON.stringify({ success: false, error: 'Model Whisper không hợp lệ' }));
      return;
    }
    if (!validLanguages.has(language) || !validAccents.has(accent) || !validAudioCleaning.has(audioCleaning)) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=UTF-8' });
      res.end(JSON.stringify({ success: false, error: 'Ngôn ngữ hoặc giọng Anh không hợp lệ' }));
      return;
    }
    if (!Number.isFinite(correctionThreshold) || correctionThreshold < 0 || correctionThreshold > 1) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=UTF-8' });
      res.end(JSON.stringify({ success: false, error: 'Ngưỡng confidence phải nằm trong khoảng 0 đến 1' }));
      return;
    }
    if (topic.length > 500) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=UTF-8' });
      res.end(JSON.stringify({ success: false, error: 'Chủ đề video không được vượt quá 500 ký tự' }));
      return;
    }

    const respondError = (status, error) => {
      if (res.writableEnded) return;
      res.writeHead(status, { 'Content-Type': 'application/json; charset=UTF-8' });
      res.end(JSON.stringify({ success: false, error }));
    };

    const runTranscription = (inputAbs, tempUpload = null) => {
      const pyArgs = [
        'talk11_ai_engine.py',
        '--action', 'transcribe',
        '-i', inputAbs,
        '--model', modelSize,
        '--language', language,
        '--accent', accent,
        '--audio-cleaning', audioCleaning,
        '--correction-threshold', String(correctionThreshold),
        '--topic', topic
      ];
      if (contextCorrection) pyArgs.push('--context-correction');
      const pyProc = spawn('python', pyArgs, { cwd: ROOT });
      let stdoutData = '';
      let stderrData = '';
      let responded = false;
      const cleanup = () => {
        if (tempUpload) {
          try { fs.unlinkSync(tempUpload); } catch (e) {}
        }
      };

      pyProc.stdout.on('data', data => { stdoutData += data; });
      pyProc.stderr.on('data', data => {
        stderrData += data;
        console.log('[AI Transcription Log]:', data.toString().trim());
      });
      pyProc.on('error', error => {
        cleanup();
        responded = true;
        respondError(500, `Không khởi chạy được tiến trình nhận diện: ${error.message}`);
      });
      pyProc.on('close', code => {
        cleanup();
        if (responded || res.writableEnded) return;
        if (code !== 0) {
          console.error('AI Transcription Error:', code, stderrData);
          respondError(500, stderrData || `Lỗi nhận diện, mã tiến trình: ${code}`);
          return;
        }
        try {
          const result = JSON.parse(stdoutData.trim());
          if (!result.success || !Array.isArray(result.segments)) {
            respondError(500, result.error || 'Kết quả nhận diện không hợp lệ');
            return;
          }
          res.writeHead(200, { 'Content-Type': 'application/json; charset=UTF-8' });
          res.end(JSON.stringify(result));
        } catch (error) {
          respondError(500, `Không đọc được kết quả nhận diện: ${error.message}`);
        }
      });
    };

    if ((req.headers['content-type'] || '').toLowerCase().includes('application/json')) {
      let body = '';
      let bodyBytes = 0;
      let bodyTooLarge = false;
      req.on('data', chunk => {
        if (bodyTooLarge) return;
        bodyBytes += chunk.length;
        if (bodyBytes > 16 * 1024) {
          bodyTooLarge = true;
          body = '';
          respondError(413, 'Dữ liệu yêu cầu quá lớn');
          return;
        }
        body += chunk.toString();
      });
      req.on('end', () => {
        if (bodyTooLarge || res.writableEnded) return;
        try {
          const payload = JSON.parse(body || '{}');
          const inputName = path.basename(payload.input || '');
          if (!inputName) {
            respondError(400, 'Thiếu tên file video cần nhận diện');
            return;
          }
          const candidates = [
            path.resolve(ROOT, inputName),
            path.resolve(ROOT, '01_INPUT_VIDEO', inputName)
          ];
          const inputAbs = candidates.find(candidate => fs.existsSync(candidate));
          if (!inputAbs) {
            respondError(400, `Không tìm thấy file video: ${inputName}`);
            return;
          }
          runTranscription(inputAbs);
        } catch (error) {
          respondError(400, error.message);
        }
      });
      return;
    }

    const contentLength = Number(req.headers['content-length'] || 0);
    if (contentLength > maxUploadBytes) {
      req.resume();
      respondError(413, 'Video vượt quá giới hạn 300MB');
      return;
    }

    const originalName = path.basename(parsedUrl.searchParams.get('filename') || 'student.mp4');
    const extension = path.extname(originalName).toLowerCase();
    const validExtensions = new Set([
      '.mp4', '.mov', '.m4v', '.mkv', '.webm', '.avi',
      '.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac'
    ]);
    if (!validExtensions.has(extension)) {
      req.resume();
      respondError(400, 'Định dạng video hoặc âm thanh không được hỗ trợ');
      return;
    }

    const tempUpload = path.join(
      ROOT,
      `temp_asr_${Date.now()}_${Math.random().toString(36).slice(2)}${extension}`
    );
    const outStream = fs.createWriteStream(tempUpload);
    let receivedBytes = 0;
    let uploadTooLarge = false;
    const removePartialUpload = () => {
      const removeFile = () => {
        try { fs.unlinkSync(tempUpload); } catch (e) {}
      };
      if (outStream.closed) removeFile();
      else outStream.once('close', removeFile);
    };
    req.on('data', chunk => {
      receivedBytes += chunk.length;
      if (receivedBytes > maxUploadBytes && !uploadTooLarge) {
        uploadTooLarge = true;
        req.unpipe(outStream);
        outStream.destroy();
        removePartialUpload();
        respondError(413, 'Video vượt quá giới hạn 300MB');
      }
    });
    req.on('aborted', () => {
      outStream.destroy();
      removePartialUpload();
    });
    outStream.on('error', error => {
      if (!uploadTooLarge) {
        removePartialUpload();
        respondError(500, `Không lưu được video tải lên: ${error.message}`);
      }
    });
    outStream.on('finish', () => {
      if (uploadTooLarge || res.writableEnded) return;
      if (receivedBytes === 0) {
        try { fs.unlinkSync(tempUpload); } catch (e) {}
        respondError(400, 'File video tải lên đang trống');
        return;
      }
      runTranscription(tempUpload, tempUpload);
    });
    req.pipe(outStream);
    return;
  }

  // 2.8 TALK11 AI ENGINE: Transcribe & Translate Video (JSON path or raw upload)
  if (req.method === 'POST' && reqUrl === '/api/ai/transcribe-translate') {
    const parsedUrl = new URL(req.url, 'http://127.0.0.1');
    const modelSize = parsedUrl.searchParams.get('model') || 'base';
    const validModels = new Set(['tiny', 'base', 'small']);
    const maxUploadBytes = 300 * 1024 * 1024;

    if (!validModels.has(modelSize)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: 'Model Whisper không hợp lệ' }));
      return;
    }

    const respondError = (status, error) => {
      if (res.writableEnded) return;
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error }));
    };

    const runTranscribeTranslate = (inputAbs, activeModel, tempUpload = null) => {
      const pyArgs = ['talk11_ai_engine.py', '--action', 'transcribe_translate', '-i', inputAbs, '--model', activeModel];
      const pyProc = spawn('python', pyArgs, { cwd: ROOT });
      let stdoutData = '';
      let stderrData = '';
      const cleanup = () => {
        if (tempUpload) {
          try { fs.unlinkSync(tempUpload); } catch (e) {}
        }
      };

      pyProc.stdout.on('data', d => stdoutData += d);
      pyProc.stderr.on('data', d => {
        stderrData += d;
        console.log('[AI Engine Log]:', d.toString().trim());
      });
      pyProc.on('error', err => {
        cleanup();
        respondError(500, `Không khởi chạy được tiến trình AI: ${err.message}`);
      });
      pyProc.on('close', code => {
        cleanup();
        if (res.writableEnded) return;
        if (code !== 0) {
          console.error('AI Engine Error:', code, stderrData);
          respondError(500, stderrData || `Loi xu ly ma code: ${code}`);
        } else {
          try {
            const result = JSON.parse(stdoutData.trim());
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(result));
          } catch (eJson) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: true, raw: stdoutData }));
          }
        }
      });
    };

    if ((req.headers['content-type'] || '').toLowerCase().includes('application/json')) {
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
            respondError(400, 'File video khong ton tai: ' + inputRel);
            return;
          }
          const reqModel = validModels.has(payload.model) ? payload.model : modelSize;
          runTranscribeTranslate(inputAbs, reqModel);
        } catch (err) {
          respondError(400, err.message);
        }
      });
    } else {
      const contentLength = parseInt(req.headers['content-length'] || '0', 10);
      if (contentLength > maxUploadBytes) {
        respondError(413, 'Video vuot qua gioi han 300MB');
        return;
      }
      const scratchDir = path.join(ROOT, 'scratch');
      if (!fs.existsSync(scratchDir)) fs.mkdirSync(scratchDir, { recursive: true });
      const tempUpload = path.join(scratchDir, `temp_translate_${Date.now()}.mp4`);
      const outStream = fs.createWriteStream(tempUpload);
      let uploadedBytes = 0;
      let aborted = false;

      req.on('data', chunk => {
        if (aborted) return;
        uploadedBytes += chunk.length;
        if (uploadedBytes > maxUploadBytes) {
          aborted = true;
          outStream.destroy();
          try { fs.unlinkSync(tempUpload); } catch (e) {}
          respondError(413, 'Video vuot qua gioi han 300MB');
        }
      });
      req.on('error', err => {
        aborted = true;
        outStream.destroy();
        try { fs.unlinkSync(tempUpload); } catch (e) {}
        respondError(400, err.message);
      });
      req.pipe(outStream);
      outStream.on('finish', () => {
        if (aborted) return;
        runTranscribeTranslate(tempUpload, modelSize, tempUpload);
      });
    }
    return;
  }

  // 2.8.2 TALK11 AI ENGINE: Translate Existing Subtitles
  if (req.method === 'POST' && reqUrl === '/api/ai/translate-subtitles') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const payload = JSON.parse(body || '{}');
        const segments = Array.isArray(payload.segments) ? payload.segments : [];
        if (segments.length === 0) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'Chưa có phụ đề để dịch' }));
          return;
        }
        const scratchDir = path.join(ROOT, 'scratch');
        if (!fs.existsSync(scratchDir)) fs.mkdirSync(scratchDir, { recursive: true });
        const tempJson = path.join(scratchDir, `translate_subs_${Date.now()}.json`);
        fs.writeFileSync(tempJson, JSON.stringify({
          segments,
          sourceLang: payload.sourceLang || 'auto',
          targetLang: payload.targetLang || 'vi'
        }), 'utf-8');

        const pyProc = spawn('python', ['talk11_ai_engine.py', '--action', 'translate_subtitles', '-i', tempJson], { cwd: ROOT });
        let stdoutData = '';
        let stderrData = '';
        const cleanup = () => { try { fs.unlinkSync(tempJson); } catch (e) {} };
        pyProc.stdout.on('data', d => stdoutData += d);
        pyProc.stderr.on('data', d => stderrData += d);
        pyProc.on('error', err => {
          cleanup();
          if (res.writableEnded) return;
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: err.message }));
        });
        pyProc.on('close', code => {
          cleanup();
          if (res.writableEnded) return;
          if (code !== 0) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: stderrData || `Exit code ${code}` }));
            return;
          }
          try {
            const result = JSON.parse(stdoutData.trim());
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(result));
          } catch (eJson) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: 'Kết quả dịch không hợp lệ' }));
          }
        });
      } catch (err) {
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

      pyProc.on('error', err => {
        try { fs.unlinkSync(tempUpload); } catch(e) {}
        if (res.writableEnded) return;
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      });
      pyProc.on('close', code => {
        try { fs.unlinkSync(tempUpload); } catch(e) {}
        if (res.writableEnded) return;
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
  // 2.10.1 HAIZFLOW ENGINE: Audio Ducking Mix (Auto-attenuate BGM when speech is present)
  if (req.method === 'POST' && reqUrl === '/api/haizflow/ducking') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const payload = JSON.parse(body || '{}');
        const voiceRel = path.basename(payload.voice || '');
        const bgmRel = path.basename(payload.bgm || '');
        const duckingDb = payload.duckingDb !== undefined ? Number(payload.duckingDb) : -14;
        
        let voiceAbs = path.resolve(ROOT, voiceRel);
        if (!fs.existsSync(voiceAbs)) {
          const vAsset = path.resolve(ROOT, '03_ASSETS', 'Music_SFX', voiceRel);
          if (fs.existsSync(vAsset)) voiceAbs = vAsset;
        }

        let bgmAbs = path.resolve(ROOT, bgmRel);
        if (!fs.existsSync(bgmAbs)) {
          const bAsset = path.resolve(ROOT, '03_ASSETS', 'Music_SFX', bgmRel);
          if (fs.existsSync(bAsset)) bgmAbs = bAsset;
        }

        if (!fs.existsSync(voiceAbs) || !fs.existsSync(bgmAbs)) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'File voice hoặc BGM không tồn tại trên hệ thống' }));
          return;
        }

        const outDir = path.resolve(ROOT, '03_ASSETS', 'Music_SFX');
        if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
        const outName = 'TALK11_Ducked_Mix_' + Date.now() + '.mp3';
        const outAbs = path.join(outDir, outName);

        const pyArgs = [
          'talk11_ai_engine.py',
          '--action', 'audio_ducking',
          '-i', voiceAbs,
          '--bgm', bgmAbs,
          '--ducking-db', String(duckingDb),
          '-o', outAbs
        ];
        const pyProc = spawn('python', pyArgs, { cwd: ROOT });
        let stdoutData = '';
        let stderrData = '';
        pyProc.stdout.on('data', d => stdoutData += d);
        pyProc.stderr.on('data', d => stderrData += d);
        pyProc.on('close', code => {
          if (code !== 0) {
            console.error('HaizFlow Ducking Error:', code, stderrData);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: stderrData || `Exit code ${code}` }));
          } else {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
              success: true,
              audioUrl: `/03_ASSETS/Music_SFX/${outName}`,
              audioFile: outName,
              duckingDb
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

  // 2.10.2 HAIZFLOW ENGINE: Smart 9:16 Video Reframe (Blur Background / Center Crop)
  if (req.method === 'POST' && reqUrl === '/api/haizflow/reframe-916') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const payload = JSON.parse(body || '{}');
        const inputRel = path.basename(payload.input || 'student_input_sample.mp4');
        const mode = payload.mode || 'blur'; // 'blur' hoặc 'crop'
        const blurSigma = payload.blurSigma !== undefined ? Number(payload.blurSigma) : 25;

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

        const outName = 'TALK11_Reels_916_' + Date.now() + '.mp4';
        const outAbs = path.join(ROOT, outName);

        const pyArgs = [
          'talk11_ai_engine.py',
          '--action', mode === 'crop' ? 'crop_916' : 'blur_background_916',
          '-i', inputAbs,
          '-o', outAbs
        ];
        if (mode !== 'crop') {
          pyArgs.push('--blur-sigma', String(blurSigma));
        }

        const pyProc = spawn('python', pyArgs, { cwd: ROOT });
        let stdoutData = '';
        let stderrData = '';
        pyProc.stdout.on('data', d => stdoutData += d);
        pyProc.stderr.on('data', d => stderrData += d);
        pyProc.on('close', code => {
          if (code !== 0) {
            console.error('HaizFlow Reframe Error:', code, stderrData);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: stderrData || `Exit code ${code}` }));
          } else {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
              success: true,
              videoUrl: `/${outName}`,
              videoFile: outName,
              format: mode === 'crop' ? 'tiktok_9_16_crop' : 'blur_background_9_16'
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

  // 2.11 CAPCUT & CONCAT UNIFIED BRIDGE: Export Direct to CapCut PC Draft
  if (req.method === 'POST' && reqUrl === '/api/capcut/export') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const payload = JSON.parse(body || '{}');
        const projName = (payload.name || 'TALK11_CapCut_Project').replace(/[\\/:*?"<>|]/g, '_');
        const ratio = payload.ratio || '16:9';
        const bg = resolveInRoot(payload.bg);
        const student = resolveInRoot(payload.student);
        const audio = resolveInRoot(payload.audio);
        const srt = resolveInRoot(payload.srt);
        const enableGrain = !!payload.grain;

        const pyArgs = [
          'talk11_capcut_engine.py',
          '--action', 'export',
          '--name', projName,
          '--ratio', ratio
        ];
        if (bg && fs.existsSync(bg)) pyArgs.push('--bg', bg);
        if (student && fs.existsSync(student)) pyArgs.push('--student', student);
        if (audio && fs.existsSync(audio)) pyArgs.push('--audio', audio);
        if (srt && fs.existsSync(srt)) pyArgs.push('--srt', srt);
        if (enableGrain) pyArgs.push('--grain');

        const pyProc = spawn('python', pyArgs, { cwd: ROOT, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
        let stdoutData = '';
        let stderrData = '';

        pyProc.stdout.on('data', d => stdoutData += d);
        pyProc.stderr.on('data', d => stderrData += d);

        pyProc.on('close', code => {
          if (code !== 0) {
            console.error('CapCut Export Error:', code, stderrData);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: stderrData || `Exit code ${code}` }));
          } else {
            try {
              const result = JSON.parse(stdoutData.trim());
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify(result));
            } catch(e) {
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

  // 2.12 CAPCUT & CONCAT: Open Project Folder in Windows Explorer
  if (req.method === 'POST' && reqUrl === '/api/capcut/open-folder') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const payload = JSON.parse(body || '{}');
        const folderPath = typeof payload.path === 'string' ? path.resolve(payload.path) : '';
        // Chi mo thu muc trong du an hoac thu muc draft cua CapCut
        const localAppData = process.env.LOCALAPPDATA || '';
        const allowedRoots = [ROOT_PREFIX];
        if (localAppData) allowedRoots.push(path.join(localAppData, 'CapCut', 'User Data', 'Projects', 'com.lveditor.draft') + path.sep);
        const isAllowed = folderPath && allowedRoots.some(r => (folderPath + path.sep).toLowerCase().startsWith(r.toLowerCase()));
        if (folderPath && !isAllowed) {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'Thu muc nam ngoai pham vi cho phep' }));
          return;
        }
        if (folderPath && fs.existsSync(folderPath) && fs.statSync(folderPath).isDirectory()) {
          spawn('explorer.exe', [folderPath], { detached: true, stdio: 'ignore' }).unref();
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, opened: folderPath }));
        } else {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'Thu muc khong ton tai' }));
        }
      } catch(err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  // 2.13 CAPCUT & CONCAT: System Status & Available Bridges
  if (req.method === 'GET' && reqUrl === '/api/capcut/status') {
    const localAppData = process.env.LOCALAPPDATA || '';
    const capcutDraftDir = localAppData ? path.join(localAppData, 'CapCut', 'User Data', 'Projects', 'com.lveditor.draft') : '';
    const capcutInstalled = fs.existsSync(capcutDraftDir);
    const hmToolDir = path.join(ROOT, 'tools', 'HMcapcutauto');
    const concatDir = path.join(ROOT, 'github_repositories', 'Concat');
    const ffmpegPath = path.join(hmToolDir, 'ffmpeg', 'ffmpeg.exe');

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      success: true,
      capcutInstalled,
      capcutDraftRoot: capcutDraftDir,
      hmCapcutAutoPresent: fs.existsSync(hmToolDir),
      concatRepoPresent: fs.existsSync(concatDir),
      ffmpegPresent: fs.existsSync(ffmpegPath),
      engineVersion: '2.5.0-unified'
    }));
    return;
  }

  // 2.14 CONCAT: Headless Project Render via FFmpeg
  if (req.method === 'POST' && reqUrl === '/api/concat/render') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const payload = JSON.parse(body || '{}');
        const outName = (payload.outName || 'TALK11_Export_' + Date.now()).replace(/[\\/:*?"<>|]/g, '_');
        const outPath = path.join(ROOT, outName + '.mp4');
        const pyArgs = [
          'talk11_capcut_engine.py',
          '--action', 'render',
          '--out', outPath
        ];
        for (const key of ['bg', 'student', 'audio', 'bgm', 'srt']) {
          if (!payload[key]) continue;
          const abs = resolveInRoot(payload[key]);
          if (!abs) throw new Error(`Duong dan ${key} nam ngoai thu muc du an`);
          pyArgs.push('--' + key, abs);
        }
        if (payload.grain) pyArgs.push('--grain');

        const pyProc = spawn('python', pyArgs, { cwd: ROOT, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
        let stdoutData = '';
        let stderrData = '';
        pyProc.stdout.on('data', d => stdoutData += d);
        pyProc.stderr.on('data', d => stderrData += d);

        pyProc.on('close', code => {
          if (code !== 0) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: stderrData || `Exit code ${code}` }));
          } else {
            try {
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(stdoutData.trim());
            } catch(e) {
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

  // 2.15 CONCAT: Multi-Clip Video Concatenation with Transitions
  if (req.method === 'POST' && reqUrl === '/api/concat/concat') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const payload = JSON.parse(body || '{}');
        const clips = payload.clips || [];
        const transition = payload.transition || 'fade';
        const outName = (payload.outName || 'TALK11_Concat_' + Date.now()).replace(/[\\/:*?"<>|]/g, '_');
        const outPath = path.join(ROOT, outName + '.mp4');

        const pyArgs = [
          'talk11_capcut_engine.py',
          '--action', 'concat',
          '--transition', transition,
          '--out', outPath,
          '--clips', ...clips.map(c => {
            const abs = resolveInRoot(c);
            if (!abs) throw new Error('Clip nam ngoai thu muc du an: ' + c);
            return abs;
          })
        ];

        const pyProc = spawn('python', pyArgs, { cwd: ROOT, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
        let stdoutData = '';
        let stderrData = '';
        pyProc.stdout.on('data', d => stdoutData += d);
        pyProc.stderr.on('data', d => stderrData += d);

        pyProc.on('close', code => {
          if (code !== 0) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: stderrData || `Exit code ${code}` }));
          } else {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(stdoutData.trim());
          }
        });
      } catch(err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  // 2.16 CONCAT: Ingest Concat JSON Project File
  if (req.method === 'POST' && reqUrl === '/api/concat/ingest') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const payload = JSON.parse(body || '{}');
        const jsonPath = resolveInRoot(payload.jsonPath) || '';
        if (!jsonPath || !fs.existsSync(jsonPath)) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'Tep Concat JSON khong ton tai' }));
          return;
        }

        const pyArgs = ['talk11_capcut_engine.py', '--action', 'ingest', '--in-json', jsonPath];
        const pyProc = spawn('python', pyArgs, { cwd: ROOT, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
        let stdoutData = '';
        let stderrData = '';
        pyProc.stdout.on('data', d => stdoutData += d);
        pyProc.stderr.on('data', d => stderrData += d);

        pyProc.on('close', code => {
          if (code !== 0) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: stderrData }));
          } else {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(stdoutData.trim());
          }
        });
      } catch(err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  // 2.17 AI BACKGROUND REMOVAL (ChatGPT-Grade Matting: U2Net Human Seg / BiRefNet Portrait)
  if (req.method === 'POST' && reqUrl === '/api/ai/remove-bg') {
    let body = '';
    let tempInputPath = '';
    const cleanupTempInput = () => {
      if (!tempInputPath) return;
      try {
        fs.unlinkSync(tempInputPath);
      } catch (err) {
        if (err.code !== 'ENOENT') {
          console.error('Failed to remove temporary matting input:', err);
        }
      }
    };

    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const payload = JSON.parse(body || '{}');
        const model = payload.model || 'ultra';
        const alphaMatting = !!payload.alphaMatting;
        const timestamp = Date.now();
        const scratchDir = path.join(ROOT, 'scratch');
        if (!fs.existsSync(scratchDir)) fs.mkdirSync(scratchDir, { recursive: true });

        let inPath = '';
        if (payload.imageBase64) {
          const b64Data = payload.imageBase64.replace(/^data:image\/\w+;base64,/, '');
          inPath = path.join(scratchDir, `matting_in_${timestamp}.png`);
          tempInputPath = inPath;
          fs.writeFileSync(inPath, Buffer.from(b64Data, 'base64'));
        } else if (payload.imagePath) {
          inPath = resolveInRoot(payload.imagePath) || '';
        }

        if (!inPath || !fs.existsSync(inPath)) {
          cleanupTempInput();
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'Khong tim thay anh dau vao' }));
          return;
        }

        const outName = `cutout_${timestamp}.png`;
        const outPath = path.join(scratchDir, outName);

        const pyArgs = [
          'tach_nen_chatgpt_ai.py',
          '-i', inPath,
          '-o', outPath,
          '-m', model
        ];
        if (alphaMatting) pyArgs.push('--alpha-matting');
        if (payload.sharpEdge) pyArgs.push('--sharp-edge');

        const pyProc = spawn('python', pyArgs, { cwd: ROOT, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
        let stderrData = '';
        pyProc.stderr.on('data', d => stderrData += d);

        pyProc.on('close', code => {
          cleanupTempInput();
          if (res.writableEnded) return;
          if (code !== 0 || !fs.existsSync(outPath)) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: stderrData || `Exit code ${code}` }));
          } else {
            const outBuffer = fs.readFileSync(outPath);
            const cutoutBase64 = `data:image/png;base64,${outBuffer.toString('base64')}`;
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
              success: true,
              cutoutUrl: `/scratch/${outName}`,
              cutoutBase64,
              modelUsed: model
            }));
          }
        });
        pyProc.on('error', err => {
          cleanupTempInput();
          if (res.writableEnded) return;
          console.error('Failed to start background-removal process:', err);
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: err.message }));
        });
      } catch(err) {
        cleanupTempInput();
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  // 2.17.1 AI BACKGROUND REMOVAL (Direct Binary Image Stream Upload)
  if (req.method === 'POST' && reqUrl.startsWith('/api/ai/upload-and-remove-bg')) {
    const timestamp = Date.now();
    const scratchDir = path.join(ROOT, 'scratch');
    if (!fs.existsSync(scratchDir)) fs.mkdirSync(scratchDir, { recursive: true });

    const inPath = path.join(scratchDir, `upload_img_in_${timestamp}.png`);
    const outName = `cutout_${timestamp}.png`;
    const outPath = path.join(scratchDir, outName);
    const outStream = fs.createWriteStream(inPath);

    req.pipe(outStream);
    outStream.on('finish', () => {
      const parsedUrl = new URL(req.url, 'http://127.0.0.1');
      const model = parsedUrl.searchParams.get('model') || 'fast';
      const alphaMatting = parsedUrl.searchParams.get('alphaMatting') === 'true';
      const sharpEdge = parsedUrl.searchParams.get('sharpEdge') === 'true';

      const pyArgs = ['tach_nen_chatgpt_ai.py', '-i', inPath, '-o', outPath, '-m', model];
      if (alphaMatting) pyArgs.push('--alpha-matting');
      if (sharpEdge) pyArgs.push('--sharp-edge');

      const pyProc = spawn('python', pyArgs, { cwd: ROOT, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
      let stderrData = '';
      pyProc.stderr.on('data', d => stderrData += d);
      pyProc.on('close', code => {
        try { fs.unlinkSync(inPath); } catch(e) {}
        if (code !== 0 || !fs.existsSync(outPath)) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: stderrData || `Exit code ${code}` }));
        } else {
          const outBuffer = fs.readFileSync(outPath);
          const cutoutBase64 = `data:image/png;base64,${outBuffer.toString('base64')}`;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: true,
            cutoutUrl: `/scratch/${outName}`,
            cutoutBase64,
            modelUsed: model
          }));
        }
      });
    });
    outStream.on('error', err => {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: err.message }));
    });
    return;
  }

  // 2.18 AI VIDEO MATTING PIPELINE (Frame-by-Frame Deep Matting with U2Net/BiRefNet)
  function startVideoMatteJob(inputAbs, model, format, scale, maxFrames, temporalSmoothing, res) {
    if (!fs.existsSync(inputAbs)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: 'File video khong ton tai: ' + inputAbs }));
      return;
    }

    const jobId = 'matte_' + Date.now();
    const scratchDir = path.join(ROOT, 'scratch');
    if (!fs.existsSync(scratchDir)) fs.mkdirSync(scratchDir, { recursive: true });

    let outExt = '.webm';
    if (format === 'green_screen') outExt = '.mp4';
    else if (format === 'prores_alpha') outExt = '.mov';

    const outName = `TALK11_Student_Matted_${Date.now()}${outExt}`;
    const outAbs = path.join(scratchDir, outName);
    const outUrl = `/scratch/${outName}`;

    const pyArgs = [
      'tach_nen_chatgpt_ai.py',
      '-i', inputAbs,
      '-o', outAbs,
      '-m', model,
      '--format', format,
      '--scale', String(scale)
    ];
    if (maxFrames > 0) pyArgs.push('--max-frames', String(maxFrames));
    if (!temporalSmoothing) pyArgs.push('--no-smoothing');

    console.log(`[AI Video Matting Server] Khoi chay Job ${jobId}: ${pyArgs.join(' ')}`);

    const pyProc = spawn('python', pyArgs, { cwd: ROOT, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });

    const jobState = {
      jobId,
      status: 'processing',
      percent: 0,
      currentFrame: 0,
      totalFrames: 0,
      fps: 0,
      eta: 0,
      elapsed: 0,
      outName,
      outAbs,
      outUrl,
      format,
      model,
      error: null,
      startTime: Date.now(),
      proc: pyProc
    };
    ACTIVE_MATTE_JOBS.set(jobId, jobState);

    let lineBuffer = '';
    pyProc.stdout.on('data', chunk => {
      lineBuffer += chunk.toString();
      const lines = lineBuffer.split('\n');
      lineBuffer = lines.pop();
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
          try {
            const parsed = JSON.parse(trimmed);
            if (parsed.type === 'progress') {
              jobState.percent = parsed.percent;
              jobState.currentFrame = parsed.frame;
              jobState.totalFrames = parsed.total;
              jobState.fps = parsed.fps;
              jobState.eta = parsed.eta;
              jobState.elapsed = parsed.elapsed;
            } else if (parsed.type === 'complete') {
              jobState.status = 'completed';
              jobState.percent = 100;
              jobState.duration = parsed.duration;
              jobState.size = parsed.size;
            }
          } catch(e) {}
        }
      }
    });

    let stderrData = '';
    pyProc.stderr.on('data', d => stderrData += d);

    pyProc.on('close', code => {
      if (code === 0 && fs.existsSync(outAbs)) {
        jobState.status = 'completed';
        jobState.percent = 100;
        console.log(`[AI Video Matting Server] Job ${jobId} hoan tat thanh cong -> ${outUrl}`);
      } else {
        jobState.status = 'failed';
        jobState.error = stderrData || `Loi tien trinh exit code ${code}`;
        console.error(`[AI Video Matting Server] Job ${jobId} that bai:`, jobState.error);
      }
    });

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      success: true,
      jobId,
      outName,
      outUrl,
      message: 'Job tach nen video da duoc khoi tao thanh cong'
    }));
  }

  // Endpoint 1: Run on existing server video path
  if (req.method === 'POST' && reqUrl === '/api/ai/video-matte') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const payload = JSON.parse(body || '{}');
        const inputRel = (payload.inputVideo || 'student_input_sample.mp4').replace(/^\//, '');
        let inputAbs = resolveInRoot(inputRel) || '';
        if (!inputAbs || !fs.existsSync(inputAbs)) {
          const in01 = resolveInRoot(path.join('01_INPUT_VIDEO', inputRel));
          if (in01 && fs.existsSync(in01)) inputAbs = in01;
        }

        const model = payload.model || 'ultra';
        const format = payload.format || 'webm_alpha';
        const scale = payload.scale !== undefined ? payload.scale : 1.0;
        const maxFrames = parseInt(payload.maxFrames || '0', 10);
        const temporalSmoothing = payload.temporalSmoothing !== false;

        startVideoMatteJob(inputAbs, model, format, scale, maxFrames, temporalSmoothing, res);
      } catch(err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  // Endpoint 2: Direct Upload Video Stream & Auto Matte (handles client-side blob & local file drops)
  if (req.method === 'POST' && reqUrl.startsWith('/api/ai/upload-and-video-matte')) {
    const contentLength = parseInt(req.headers['content-length'] || '0', 10);
    if (contentLength > 500 * 1024 * 1024) {
      res.writeHead(413, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: 'Video vuot qua gioi han 500MB' }));
      return;
    }

    const uploadDir = path.join(ROOT, '01_INPUT_VIDEO');
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    const tempUpload = path.join(uploadDir, 'uploaded_student_' + Date.now() + '.mp4');
    const outStream = fs.createWriteStream(tempUpload);

    req.pipe(outStream);
    outStream.on('finish', () => {
      const parsedUrl = new URL(req.url, 'http://127.0.0.1');
      const model = parsedUrl.searchParams.get('model') || 'ultra';
      const format = parsedUrl.searchParams.get('format') || 'webm_alpha';
      const scale = parseFloat(parsedUrl.searchParams.get('scale') || '1.0');
      const maxFrames = parseInt(parsedUrl.searchParams.get('maxFrames') || '0', 10);
      const temporalSmoothing = parsedUrl.searchParams.get('temporalSmoothing') !== 'false';

      startVideoMatteJob(tempUpload, model, format, scale, maxFrames, temporalSmoothing, res);
    });
    outStream.on('error', (err) => {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: 'Loi upload video: ' + err.message }));
    });
    return;
  }

  if (req.method === 'GET' && reqUrl.startsWith('/api/ai/video-matte/status')) {
    const urlObj = new URL(req.url, 'http://127.0.0.1');
    const jobId = urlObj.searchParams.get('jobId');
    if (!jobId || !ACTIVE_MATTE_JOBS.has(jobId)) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: 'Khong tim thay Job ID' }));
      return;
    }
    const job = ACTIVE_MATTE_JOBS.get(jobId);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      success: true,
      jobId: job.jobId,
      status: job.status,
      percent: job.percent,
      currentFrame: job.currentFrame,
      totalFrames: job.totalFrames,
      fps: job.fps,
      eta: job.eta,
      elapsed: job.elapsed,
      outUrl: job.outUrl,
      format: job.format,
      error: job.error
    }));
    return;
  }

  // 2.20 CANCEL VIDEO MATTING JOB
  if (req.method === 'POST' && reqUrl === '/api/ai/video-matte/cancel') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const payload = JSON.parse(body || '{}');
        const jobId = payload.jobId;
        if (jobId && ACTIVE_MATTE_JOBS.has(jobId)) {
          const job = ACTIVE_MATTE_JOBS.get(jobId);
          if (job.proc) {
            try { job.proc.kill(); } catch(e) {}
          }
          job.status = 'cancelled';
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, message: 'Da huy job thanh cong' }));
          return;
        }
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'Khong tim thay Job ID' }));
      } catch(e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: e.message }));
      }
    });
    return;
  }


  const safePath = path.normalize(path.resolve(ROOT, '.' + reqUrl));
  if (safePath !== ROOT && !safePath.startsWith(ROOT_PREFIX)) {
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
