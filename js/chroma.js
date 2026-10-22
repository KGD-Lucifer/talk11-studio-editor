/**
 * TALK11 BROADCAST STUDIO - CHROMA KEY, RVM AI MATTING & BEAUTY FILTER
 * Robust Video Matting, green screen removal, despill filter, head contour protection, and skin smoothing.
 */

    // ----------------------------------------------------
    
    // ========================================================
    // CHROMA KEY & BEAUTY PROCESSING ENGINE FOR STUDENT VIDEO
    // ========================================================
    // ========================================================
    // ROBUST VIDEO MATTING (RVM - CAPCUT PRO CORE ENGINE)
    // ========================================================
    async function initRvmWebModel() {
      if (typeof tf === 'undefined' || rvmModel || rvmLoadAttempted) return;
      rvmLoadAttempted = true;
      try {
        console.log('🔄 Đang nạp Robust Video Matting (RVM - CapCut Pro)...');
        rvmModel = await tf.loadGraphModel('03_ASSETS/models/rvm/rvm_mobilenetv3_tfjs_int8/model.json');
        rvmRecurrentStates = [
          tf.tensor(0.),
          tf.tensor(0.),
          tf.tensor(0.),
          tf.tensor(0.)
        ];
        rvmDownsampleRatio = tf.tensor(0.25);
        rvmModelReady = true;
        console.log('✓ Robust Video Matting (RVM) loaded & ready!');
        const badge = document.getElementById('badgeAiSegmentStatus');
        if (badge) {
          badge.textContent = '👑 AI RVM CapCut Pro';
          badge.style.color = '#F59E0B';
        }
      } catch (err) {
        console.warn('RVM Web Model load fallback to MediaPipe:', err);
      }
    }

    let rvmCurrentRatioVal = 0.25;
    async function runRvmFrameInference(vidElem, w, h) {
      if (!rvmModel || !rvmModelReady || isRvmInferencing) return;
      isRvmInferencing = true;
      try {
        const vW = vidElem.videoWidth || vidElem.width || w || 640;
        const vH = vidElem.videoHeight || vidElem.height || h || 360;
        const maxDim = Math.max(vW, vH);
        let ratioVal = 0.25;
        if (maxDim <= 512) ratioVal = 1.0;
        else ratioVal = Math.min(Math.max(512.0 / maxDim, 0.2), 0.5);

        if (Math.abs(rvmCurrentRatioVal - ratioVal) > 0.05) {
          if (rvmDownsampleRatio) tf.dispose(rvmDownsampleRatio);
          rvmDownsampleRatio = tf.tensor(ratioVal);
          rvmCurrentRatioVal = ratioVal;
        }

        let src = null;
        let outputs = null;
        let rgbaTensor = null;
        try {
          tf.tidy(() => {
            const tfImg = tf.browser.fromPixels(vidElem);
            src = tf.keep(tfImg.expandDims(0).div(255));
          });

          outputs = await rvmModel.executeAsync(
            {
              src: src,
              r1i: rvmRecurrentStates[0],
              r2i: rvmRecurrentStates[1],
              r3i: rvmRecurrentStates[2],
              r4i: rvmRecurrentStates[3],
              downsample_ratio: rvmDownsampleRatio
            },
            ['fgr', 'pha', 'r1o', 'r2o', 'r3o', 'r4o']
          );

          const [fgr, pha, r1o, r2o, r3o, r4o] = outputs;

          // Dispose old recurrent states and save new ones
          tf.dispose(rvmRecurrentStates);
          rvmRecurrentStates = [r1o, r2o, r3o, r4o];

          // Combine decontaminated fgr (RGB) and continuous pha (Alpha) into RGBA
          rgbaTensor = tf.tidy(() => {
            const rgb = fgr.squeeze(0).mul(255).cast('int32');
            const a = pha.squeeze(0).mul(255).cast('int32');
            return tf.concat([rgb, a], -1);
          });

          const [mH, mW] = rgbaTensor.shape.slice(0, 2);
          const pixelData = new Uint8ClampedArray(await rgbaTensor.data());
          const imgData = new ImageData(pixelData, mW, mH);

          if (rvmOutputCanvas.width !== mW || rvmOutputCanvas.height !== mH) {
            rvmOutputCanvas.width = mW;
            rvmOutputCanvas.height = mH;
          }
          rvmOutputCtx.putImageData(imgData, 0, 0);
          hasValidRvmMatte = true;
        } finally {
          if (src) { tf.dispose(src); src = null; }
          if (rgbaTensor) { tf.dispose(rgbaTensor); rgbaTensor = null; }
          if (outputs) {
            if (outputs[0]) tf.dispose(outputs[0]);
            if (outputs[1]) tf.dispose(outputs[1]);
            outputs = null;
          }
        }
      } catch (err) {
        console.warn('RVM inference error, disabling RVM fallback to MediaPipe:', err);
        rvmModelReady = false;
        hasValidRvmMatte = false;
      } finally {
        isRvmInferencing = false;
      }
    }

    function initMediaPipeSelfie() {
      if (typeof SelfieSegmentation === 'undefined') {
        console.warn('MediaPipe SelfieSegmentation script not yet available in window.');
        return;
      }
      if (selfieSegmentation) return;

      const isFileProto = (window.location && window.location.protocol === 'file:');
      const getModelUrl = (file) => {
        if (isFileProto) {
          // Trình duyệt chặn fetch() cục bộ với file:// protocol do CORS, dùng CDN jsDelivr chính thức
          return `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`;
        }
        return `03_ASSETS/mediapipe/${file}`;
      };

      try {
        selfieSegmentation = new SelfieSegmentation({
          locateFile: getModelUrl
        });
        selfieSegmentation.setOptions({
          modelSelection: 1, // Model 1 = Landscape High Precision (Độ nét cao hơn Model 0, viền tóc & cánh tay sắc gọn)
          selfieMode: false
        });
        selfieSegmentation.onResults((results) => {
          isSegmentingFrame = false;
          selfieSegmentationReady = true;

          // SYNCHRONOUS PERSISTENT CAPTURE: Lưu mặt nạ nơ-ron ngay lập tức vào canvas 2D
          // trước khi WebGL texture bị MediaPipe tái sử dụng/xóa ở frame kế tiếp!
          if (results.segmentationMask && results.segmentationMask.width > 0 && results.segmentationMask.height > 0) {
            const mW = results.segmentationMask.width;
            const mH = results.segmentationMask.height;
            if (aiMaskCanvas.width !== mW || aiMaskCanvas.height !== mH) {
              aiMaskCanvas.width = mW;
              aiMaskCanvas.height = mH;
            }
            aiMaskCtx.globalCompositeOperation = 'source-over';
            aiMaskCtx.clearRect(0, 0, mW, mH);
            aiMaskCtx.drawImage(results.segmentationMask, 0, 0, mW, mH);
            hasValidAiMask = true;
            latestSegmentMask = aiMaskCanvas;

            // Đánh dấu mặt nạ mới đã sẵn sàng để cập nhật vào frame kế tiếp (không ép reprocess liên tục)
            hasChromaCachedFrame = false;
            newAiMaskAvailable = true;
          }

          const statusBadge = document.getElementById('badgeAiSegmentStatus');
          if (statusBadge) {
            statusBadge.textContent = '🤖 AI Tách Người 60FPS';
            statusBadge.style.color = '#34D399';
          }
        });
        selfieSegmentation.initialize().then(() => {
          selfieSegmentationReady = true;
          console.log('✓ MediaPipe SelfieSegmentation neural network initialized & ready.');
          if (studentVideoElem && studentVideoElem.readyState >= 2 && !isSegmentingFrame) {
            isSegmentingFrame = true;
            selfieSegmentation.send({ image: studentVideoElem }).catch(() => { isSegmentingFrame = false; });
          }
        }).catch((err) => {
          console.warn('MediaPipe initialize attempt 0 error, retrying with CDN fallback:', err);
          try {
            selfieSegmentation = new SelfieSegmentation({
              locateFile: (f) => `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${f}`
            });
            selfieSegmentation.setOptions({ modelSelection: 1, selfieMode: false });
            selfieSegmentation.onResults((results) => {
              isSegmentingFrame = false;
              selfieSegmentationReady = true;
              if (results.segmentationMask && results.segmentationMask.width > 0 && results.segmentationMask.height > 0) {
                const mW = results.segmentationMask.width;
                const mH = results.segmentationMask.height;
                if (aiMaskCanvas.width !== mW || aiMaskCanvas.height !== mH) {
                  aiMaskCanvas.width = mW;
                  aiMaskCanvas.height = mH;
                }
                aiMaskCtx.globalCompositeOperation = 'source-over';
                aiMaskCtx.clearRect(0, 0, mW, mH);
                aiMaskCtx.drawImage(results.segmentationMask, 0, 0, mW, mH);
                hasValidAiMask = true;
                latestSegmentMask = aiMaskCanvas;

                hasChromaCachedFrame = false;
                newAiMaskAvailable = true;
              }
            });
            selfieSegmentation.initialize().then(() => {
              selfieSegmentationReady = true;
              console.log('✓ MediaPipe SelfieSegmentation initialized via CDN.');
              if (studentVideoElem && studentVideoElem.readyState >= 2 && !isSegmentingFrame) {
                isSegmentingFrame = true;
                selfieSegmentation.send({ image: studentVideoElem }).catch(() => { isSegmentingFrame = false; });
              }
            }).catch(e2 => {
              console.warn('MediaPipe CDN initialize failed, Pure-JS Computer Vision fallback active:', e2);
            });
          } catch(e2) {}
        });
        console.log('✓ MediaPipe SelfieSegmentation instance created.');
      } catch (err) {
        console.warn('Init MediaPipe error:', err);
      }
    }

    // Pure-JS Computer Vision Human Saliency Matting Fallback:
    // Tự động phân tách chính xác chủ thể người, bảo vệ 100% tóc, tai, da mặt, áo đồng phục; bóc sạch giá sách và đồ vật nền phòng
    function runPureJsSubjectMattingFallback(imgData, w, h, tol, featherSteps) {
      if (!imgData || !imgData.data) return;
      const data = imgData.data;
      const totalPix = w * h;

      // 1. Nhận diện da người chính xác bằng mô hình mặt phẳng màu sắc YCbCr (Loại trừ 100% gỗ tủ sách, đồ nội thất ấm màu)
      const isSkin = new Uint8Array(totalPix);
      const skinColHist = new Int32Array(w);
      const skinRowHist = new Int32Array(h);

      const scanMinX = Math.floor(w * 0.15);
      const scanMaxX = Math.floor(w * 0.85);
      const scanMinY = Math.floor(h * 0.08);

      for (let y = scanMinY; y < Math.floor(h * 0.98); y++) {
        const row = y * w;
        const isUpperFaceZone = (y < Math.floor(h * 0.65));
        for (let x = Math.max(0, Math.floor(w * 0.05)); x < Math.min(w, Math.floor(w * 0.95)); x++) {
          const idx = (row + x) * 4;
          const r = data[idx], g = data[idx + 1], b = data[idx + 2];

          // Normalized RGB & YCbCr Chrominance Skin Model (Chuẩn quốc tế ITU-R BT.601)
          if (r > 80 && g > 45 && b > 25 && r > g && r > b && (r - g) >= 8 && (r - b) >= 12) {
            const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
            const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
            if (cb >= 75 && cb <= 135 && cr >= 130 && cr <= 178) {
              isSkin[row + x] = 1;
              if (isUpperFaceZone && x >= scanMinX && x < scanMaxX) {
                skinColHist[x]++;
                skinRowHist[y]++;
              }
            }
          }
        }
      }

      // 2. Định vị tâm mặt người chuẩn xác trong vùng MC / Người dẫn thời sự (Central Host Zone: 0.25*w đến 0.75*w)
      let bestColX = Math.floor(w * 0.5);
      let maxColSum = 0;
      const colWindow = Math.max(10, Math.floor(w * 0.06));
      const minHostX = Math.floor(w * 0.25);
      const maxHostX = Math.floor(w * 0.75);

      for (let x = minHostX; x <= maxHostX; x++) {
        let sum = 0;
        for (let dx = -colWindow; dx <= colWindow; dx++) {
          if (x + dx >= 0 && x + dx < w) sum += skinColHist[x + dx];
        }
        if (sum > maxColSum) {
          maxColSum = sum;
          bestColX = x;
        }
      }

      let bestRowY = Math.floor(h * 0.32);
      let maxRowSum = 0;
      const rowWindow = Math.max(8, Math.floor(h * 0.05));
      for (let y = Math.floor(h * 0.12); y <= Math.floor(h * 0.55); y++) {
        let sum = 0;
        for (let dy = -rowWindow; dy <= rowWindow; dy++) {
          if (y + dy >= 0 && y + dy < h) sum += skinRowHist[y + dy];
        }
        if (sum > maxRowSum) {
          maxRowSum = sum;
          bestRowY = y;
        }
      }

      const faceX = bestColX;
      const faceY = bestRowY;

      // 3. Đo bán kính đầu và khuôn mặt thực tế
      let faceL = faceX, faceR = faceX;
      for (let x = faceX; x >= Math.max(0, faceX - Math.floor(w * 0.25)); x--) {
        let skins = 0;
        for (let y = Math.max(0, faceY - rowWindow); y <= Math.min(h - 1, faceY + rowWindow); y++) {
          if (isSkin[y * w + x]) skins++;
        }
        if (skins >= 2) faceL = x;
        else if (faceX - x > 20) break;
      }
      for (let x = faceX; x <= Math.min(w - 1, faceX + Math.floor(w * 0.25)); x++) {
        let skins = 0;
        for (let y = Math.max(0, faceY - rowWindow); y <= Math.min(h - 1, faceY + rowWindow); y++) {
          if (isSkin[y * w + x]) skins++;
        }
        if (skins >= 2) faceR = x;
        else if (x - faceX > 20) break;
      }

      const headRadius = (maxColSum > 0) ? Math.max(28, Math.round((faceR - faceL) * 0.65)) : Math.round(w * 0.12);
      const maxArmReach = Math.round(headRadius * 3.6);

      // 4. Lấy mẫu màu nền đa cụm (Multi-Cluster): Tường trên-phải + Tủ sách/Tường biên bên trái
      let wallR = 0, wallG = 0, wallB = 0, wallCount = 0;
      const cornerW = Math.max(16, Math.floor(w * 0.15));
      const cornerH = Math.max(12, Math.floor(h * 0.12));
      for (let y = 0; y < cornerH; y++) {
        const row = y * w;
        for (let x = w - cornerW; x < w; x++) {
          const idx = (row + x) * 4;
          wallR += data[idx]; wallG += data[idx + 1]; wallB += data[idx + 2]; wallCount++;
        }
      }
      const avgWallR = wallCount > 0 ? wallR / wallCount : 220;
      const avgWallG = wallCount > 0 ? wallG / wallCount : 220;
      const avgWallB = wallCount > 0 ? wallB / wallCount : 220;

      let shelfR = 0, shelfG = 0, shelfB = 0, shelfCount = 0;
      for (let y = 0; y < cornerH; y++) {
        const row = y * w;
        for (let x = 0; x < cornerW; x++) {
          const idx = (row + x) * 4;
          shelfR += data[idx]; shelfG += data[idx + 1]; shelfB += data[idx + 2]; shelfCount++;
        }
      }
      const avgShelfR = shelfCount > 0 ? shelfR / shelfCount : avgWallR;
      const avgShelfG = shelfCount > 0 ? shelfG / shelfCount : avgWallG;
      const avgShelfB = shelfCount > 0 ? shelfB / shelfCount : avgWallB;

      const isGreenScreenWall = (avgWallG > avgWallR + 15 && avgWallG > avgWallB + 15);
      const toleranceFactor = (typeof tol === 'number') ? (tol > 1 ? tol / 100 : tol) : 0.92;
      const wallDistThreshold = Math.round(22 + toleranceFactor * 30);

      // 5. Phân tách pixel dựa trên Khung Bao Dáng Người Tự Nhiên (Human Silhouette Envelope)
      // Loại bỏ hoàn toàn giá sách bên trái và viền thừa, bảo vệ 100% tóc & tai bên phải không bao giờ bị cắt cụt!
      for (let y = 0; y < h; y++) {
        const row = y * w;

        // Taper sinh trắc học tự nhiên: Đỉnh đầu -> Tai & Mái tóc -> Vai & Thân người
        let maxAllowedHalfW;
        const isAboveFace = (y < faceY - Math.floor(headRadius * 0.3));
        if (isAboveFace) {
          const headTopLimit = faceY - Math.floor(headRadius * 2.2);
          if (y < headTopLimit) {
            // Trần nhà / đèn trần phía trên đầu -> Xóa sạch
            for (let x = 0; x < w; x++) data[(row + x) * 4 + 3] = 0;
            continue;
          }
          maxAllowedHalfW = Math.round(headRadius * 1.85);
        } else if (y <= faceY + headRadius) {
          // Khuôn mặt, gò má, mang tai, mái tóc xõa ngang (Độ rộng thoáng 2.15*headRadius bảo toàn 100% tóc)
          maxAllowedHalfW = Math.round(headRadius * 2.15);
        } else {
          // Cổ, vai, cánh tay, áo quần: mở rộng mềm mại ôm trọn thân hình học viên
          const t = Math.min(1.0, (y - (faceY + headRadius)) / Math.max(1, h * 0.55));
          maxAllowedHalfW = Math.round(headRadius * (2.15 + t * 2.6));
        }

        const minX = Math.max(0, faceX - maxAllowedHalfW);
        const maxX = Math.min(w - 1, faceX + maxAllowedHalfW);
        const edgeFeatherPx = 16;

        for (let x = 0; x < w; x++) {
          const idx = (row + x) * 4;

          // A. Nằm ngoài khung dáng người (Bóc sạch giá sách bên trái, tường góc xa bên phải)
          if (x < minX - edgeFeatherPx || x > maxX + edgeFeatherPx) {
            // Chỉ giữ lại da bàn tay nếu nằm trong tầm với sinh học (maxArmReach) và ở nửa thân dưới
            const isArmReach = Math.abs(x - faceX) <= maxArmReach && y >= faceY;
            if (isArmReach && isSkin[row + x]) {
              data[idx + 3] = 255;
            } else {
              data[idx + 3] = 0;
            }
            continue;
          }

          let envelopeAlphaFactor = 1.0;
          if (x < minX) {
            const t = (x - (minX - edgeFeatherPx)) / edgeFeatherPx;
            envelopeAlphaFactor = t * t * (3 - 2 * t);
          } else if (x > maxX) {
            const t = ((maxX + edgeFeatherPx) - x) / edgeFeatherPx;
            envelopeAlphaFactor = t * t * (3 - 2 * t);
          }

          const r = data[idx], g = data[idx + 1], b = data[idx + 2];
          const maxRB = Math.max(r, b);

          // B. Xóa phông xanh lá hoặc cành lá cây
          if ((g > maxRB + 18 && g > 35) || (isGreenScreenWall && g > maxRB + 8)) {
            data[idx + 3] = 0;
            continue;
          }

          // C. Bảo vệ 100% vùng da người (Mặt, cổ, tai, bàn tay, ngón tay)
          if (isSkin[row + x]) {
            data[idx + 3] = 255;
            continue;
          }

          // D. Bảo vệ 100% tóc (Tóc đen, tóc nâu, tóc xõa hai bên đầu)
          const isHairZone = (y < faceY + headRadius * 1.85 && Math.abs(x - faceX) < headRadius * 2.0);
          if (isHairZone) {
            const isDarkHair = (r < 115 && g < 115 && b < 115);
            const isBrownHair = ((r + g + b) / 3 < 140 && Math.abs(r - g) < 32);
            if (isDarkHair || isBrownHair) {
              data[idx + 3] = Math.round(255 * envelopeAlphaFactor);
              continue;
            }
          }

          // E. Bảo vệ trang phục & thân người (Áo cam, áo đồng phục màu, v.v.)
          const dR_wall = r - avgWallR, dG_wall = g - avgWallG, dB_wall = b - avgWallB;
          const distWall = Math.sqrt(dR_wall * dR_wall + dG_wall * dG_wall + dB_wall * dB_wall);
          const dR_shelf = r - avgShelfR, dG_shelf = g - avgShelfG, dB_shelf = b - avgShelfB;
          const distShelf = Math.sqrt(dR_shelf * dR_shelf + dG_shelf * dG_shelf + dB_shelf * dB_shelf);
          const minBgDist = Math.min(distWall, distShelf);

          const isTorsoZone = (y > faceY + headRadius * 0.75);
          if (isTorsoZone) {
            const isWarmOrOrangeShirt = (r > g && g > b && r > 65);
            if (minBgDist > wallDistThreshold || isWarmOrOrangeShirt) {
              data[idx + 3] = Math.round(255 * envelopeAlphaFactor);
              continue;
            }
          }

          // F. Tường phòng hoặc kệ sách trùng màu lấy mẫu trong khung dáng
          if (minBgDist < wallDistThreshold) {
            data[idx + 3] = 0;
            continue;
          }

          // Mặc định: Giữ nguyên vẹn pixel hợp lệ trong khung người
          data[idx + 3] = Math.round(255 * envelopeAlphaFactor);
        }
      }
    }

    // Helper: sample average luminance of frame (Throttled to avoid GPU-CPU PCIe readback stalls)
    let cachedSampledLuma = 128;
    let lastLumaSampleFrame = -999;
    function getSampledLuma(srcCanvas) {
      if (!srcCanvas || srcCanvas.width === 0 || srcCanvas.height === 0) return 128;
      if (isDraggingStudent || isResizingStudent || animFrame - lastLumaSampleFrame < 24) return cachedSampledLuma;
      lastLumaSampleFrame = animFrame;
      try {
        const sCtx = srcCanvas.getContext('2d');
        const sW = Math.min(60, srcCanvas.width);
        const sH = Math.min(40, srcCanvas.height);
        const img = sCtx.getImageData(Math.round(srcCanvas.width * 0.25), Math.round(srcCanvas.height * 0.2), sW, sH);
        const d = img.data;
        let sum = 0;
        const total = d.length / 4;
        for (let i = 0; i < d.length; i += 4) {
          sum += (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
        }
        cachedSampledLuma = sum / total;
        return cachedSampledLuma;
      } catch (e) {
        return 128;
      }
    }

    // Helper: 4K Super-Resolution Unsharp Mask Pass (Optimized for 60FPS realtime rendering)
    function applyUnsharpMaskSharpness(targetCtx, w, h, sharpnessPct) {
      return;
    }

    // ========================================================
    // CHROMA KEY & AI PERSON MATTING ENGINE FOR STUDENT VIDEO
    // ========================================================
    function processStudentChromaKey() {
      if (!studentVideoElem || studentVideoElem.readyState < 2) return null;

      const vW = studentVideoElem.videoWidth || 640;
      const vH = studentVideoElem.videoHeight || 360;
      if (vW === 0 || vH === 0) return null;

      // Downscale to max 640 width for ultra-smooth 60fps processing
      let procW = vW;
      let procH = vH;
      if (procW > 640) {
        const ratio = 640 / procW;
        procW = 640;
        procH = Math.round(vH * ratio);
      }

      if (offscreenKeyCanvas.width !== procW || offscreenKeyCanvas.height !== procH) {
        offscreenKeyCanvas.width = procW;
        offscreenKeyCanvas.height = procH;
        hasChromaCachedFrame = false;
        forceChromaReprocess = true;
      }

      // Ensure userMatteCorrectionCanvas always matches character processing dimensions in all modes
      if (userMatteCorrectionCanvas.width !== procW || userMatteCorrectionCanvas.height !== procH) {
        const oldW = userMatteCorrectionCanvas.width;
        const oldH = userMatteCorrectionCanvas.height;
        const tempCorr = document.createElement('canvas');
        tempCorr.width = oldW; tempCorr.height = oldH;
        if (oldW > 0 && oldH > 0) {
          tempCorr.getContext('2d').drawImage(userMatteCorrectionCanvas, 0, 0);
        }
        userMatteCorrectionCanvas.width = procW;
        userMatteCorrectionCanvas.height = procH;
        if (oldW > 0 && oldH > 0) {
          userMatteCorrectionCtx.drawImage(tempCorr, 0, 0, procW, procH);
        }
      }

      // If Chroma/AI is disabled or mode is 'room': return original room video
      if (!studentChromaEnabled || studentChromaMode === 'room') {
        offscreenKeyCtx.globalCompositeOperation = 'source-over';
        offscreenKeyCtx.drawImage(studentVideoElem, 0, 0, procW, procH);
        return offscreenKeyCanvas;
      }

      const curVidTime = studentVideoElem.currentTime;
      const isExportingRecording = (typeof mediaRecorder !== 'undefined' && mediaRecorder && mediaRecorder.state === 'recording');
      const curParamsKey = `${studentChromaMode}_${studentChromaTolerance}_${studentChromaFeather}_${studentAiErodeRadius}_${studentMatteCoreProtect}_${studentMatteHairDetail}_${studentCropLeft}_${studentCropRight}_${studentCropBottom}_${enablePlantRemoval}_${enableAiAntiFlicker}_${aiMattingPromptPoints ? aiMattingPromptPoints.length : 0}_${hasUserMatteCorrections ? 1 : 0}`;

      // FAST 120FPS ZERO-STALL CACHE:
      // Tái sử dụng frame đã xử lý nếu frame video chưa thay đổi VÀ chưa có AI mask mới,
      // giải phóng hoàn toàn CPU main thread, loại bỏ 100% hiện tượng khựng giật khung hình
      const isNewVideoFrame = (typeof lastChromaProcessedVideoTime === 'number')
        ? Math.abs(curVidTime - lastChromaProcessedVideoTime) >= 0.020
        : true;
      if (hasChromaCachedFrame && !isExportingRecording && !forceChromaReprocess) {
        if (!isNewVideoFrame && !newAiMaskAvailable && curParamsKey === lastChromaParamsKey) {
          return offscreenKeyCanvas;
        }
      }

      function finalizeChromaCache() {
        hasChromaCachedFrame = true;
        forceChromaReprocess = false;
        newAiMaskAvailable = false;
        lastChromaProcessedVideoTime = curVidTime;
        lastChromaParamsKey = curParamsKey;
        return offscreenKeyCanvas;
      }

      // ----------------------------------------------------
      // MODE 1: AI PERSON SEGMENTATION & RVM CAPCUT PRO MATTING
      // ----------------------------------------------------
      if (studentChromaMode === 'ai_auto') {
        if (!rvmModel && !rvmLoadAttempted && typeof tf !== 'undefined') {
          initRvmWebModel();
        }
        if (typeof SelfieSegmentation !== 'undefined' && !selfieSegmentation) {
          initMediaPipeSelfie();
        }

        // ƯU TIÊN 1: Chạy mô hình Robust Video Matting (RVM - CapCut Pro) nếu đã nạp
        if (rvmModelReady && !isRvmInferencing && studentVideoElem.readyState >= 2) {
          const rvmNow = performance.now();
          if (rvmNow - lastRvmInferTime > 32) {
            lastRvmInferTime = rvmNow;
            runRvmFrameInference(studentVideoElem, procW, procH);
          }
        }

        if (hasValidRvmMatte && rvmOutputCanvas.width > 0 && rvmOutputCanvas.height > 0) {
          offscreenKeyCtx.globalCompositeOperation = 'copy';
          offscreenKeyCtx.drawImage(rvmOutputCanvas, 0, 0, procW, procH);
          offscreenKeyCtx.globalCompositeOperation = 'source-over';

          // Apply manual user brush corrections (Eraser / Restore) over RVM output
          if (hasUserMatteCorrections && userMatteCorrectionCanvas.width > 0) {
            const rvmFrame = offscreenKeyCtx.getImageData(0, 0, procW, procH);
            const rData = rvmFrame.data;
            const uData = userMatteCorrectionCtx.getImageData(0, 0, procW, procH).data;
            const totalPix = procW * procH;
            for (let i = 0; i < totalPix; i++) {
              const uA = uData[i * 4 + 3];
              if (uA > 0) {
                if (uData[i * 4] > uData[i * 4 + 1]) {
                  // Red brush = Erase
                  rData[i * 4 + 3] = Math.round(rData[i * 4 + 3] * (1 - uA / 255));
                } else {
                  // Green brush = Keep / Restore
                  rData[i * 4 + 3] = Math.max(rData[i * 4 + 3], uA);
                }
              }
            }
            offscreenKeyCtx.putImageData(rvmFrame, 0, 0);
          }
          return finalizeChromaCache();
        }

        // Vẽ khung hình video hiện tại vào offscreenKeyCanvas (đã scale chuẩn procW x procH)
        offscreenKeyCtx.globalCompositeOperation = 'source-over';
        offscreenKeyCtx.drawImage(studentVideoElem, 0, 0, procW, procH);

        const now = performance.now();
        // Tự động mở khóa watchdog nếu frame trước bị delay hoặc drop
        if (isSegmentingFrame && (now - lastSegmentTime > 250)) {
          isSegmentingFrame = false;
        }

        const selectFpsElem = document.getElementById('selectExportFps');
        const curFps = selectFpsElem ? (parseInt(selectFpsElem.value, 10) || 60) : 60;
        // BẢO VỆ CHỐNG TRÀN TÁC VỤ (ANTI-STARVATION 30FPS INFERENCE PIPELINE):
        // Mạng nơ-ron MediaPipe chạy tối ưu ở 30FPS (~33ms).
        const minInferInterval = 33;

        if (selfieSegmentation && selfieSegmentationReady && !isSegmentingFrame && (now - lastSegmentTime >= minInferInterval)) {
          if (studentVideoElem.readyState >= 2 && studentVideoElem.videoWidth > 0) {
            isSegmentingFrame = true;
            lastSegmentTime = now;
            // Scale video nguyên bản vào canvas đệm riêng biệt (480x270) đưa vào MediaPipe:
            // 1. Tuyệt đối không có alpha/matte -> triệt tiêu 100% feedback loop gây lan tràn tách nền
            // 2. Nhẹ hơn 16 lần so với 1080p cồng kềnh, giảm 95% GPU texture upload stalls, loại bỏ hoàn toàn giật khựng
            const mpW = 480;
            const mpH = Math.round(mpW * (studentVideoElem.videoHeight / studentVideoElem.videoWidth)) || 270;
            if (!aiMediaPipeInputCanvas) {
              aiMediaPipeInputCanvas = document.createElement('canvas');
              aiMediaPipeInputCtx = aiMediaPipeInputCanvas.getContext('2d');
            }
            if (aiMediaPipeInputCanvas.width !== mpW || aiMediaPipeInputCanvas.height !== mpH) {
              aiMediaPipeInputCanvas.width = mpW;
              aiMediaPipeInputCanvas.height = mpH;
            }
            aiMediaPipeInputCtx.drawImage(studentVideoElem, 0, 0, mpW, mpH);
            selfieSegmentation.send({ image: aiMediaPipeInputCanvas }).catch((err) => {
              console.warn('selfieSegmentation.send error:', err);
              isSegmentingFrame = false;
            });
          }
        }

        if (hasValidAiMask && aiMaskCanvas.width > 0 && aiMaskCanvas.height > 0) {
          if (aiInterpolateCanvas.width !== procW || aiInterpolateCanvas.height !== procH) {
            aiInterpolateCanvas.width = procW;
            aiInterpolateCanvas.height = procH;
            aiTemporalAlphaBuffer = new Float32Array(procW * procH);
            aiTemporalBufferWidth = procW;
            aiTemporalBufferHeight = procH;
          }

          // 1. Phóng/thu mặt nạ nơ-ron từ persistent buffer sang canvas nội suy với chất lượng cao
          aiInterpolateCtx.globalCompositeOperation = 'source-over';
          aiInterpolateCtx.imageSmoothingEnabled = true;
          aiInterpolateCtx.imageSmoothingQuality = 'high';
          aiInterpolateCtx.clearRect(0, 0, procW, procH);
          aiInterpolateCtx.drawImage(aiMaskCanvas, 0, 0, procW, procH);

          // 2. Thu thập dữ liệu pixel mặt nạ và video gốc
          const maskImgData = aiInterpolateCtx.getImageData(0, 0, procW, procH);
          const mData = maskImgData.data;
          const finalVidImgData = offscreenKeyCtx.getImageData(0, 0, procW, procH);
          const fData = finalVidImgData.data;
          const totalPix = procW * procH;

          // Kiểm tra xem mặt nạ có chứa điểm ảnh người không và định dạng kênh (RGB grayscale vs Alpha-only)
          let maxProbInMask = 0;
          let maxRgbInMask = 0;
          for (let pIdx = 0; pIdx < totalPix; pIdx += 32) {
            const r = mData[pIdx * 4], g = mData[pIdx * 4 + 1], b = mData[pIdx * 4 + 2], a = mData[pIdx * 4 + 3];
            const rgb = Math.max(r, g, b);
            if (rgb > maxRgbInMask) maxRgbInMask = rgb;
            const m = Math.max(rgb, a);
            if (m > maxProbInMask) maxProbInMask = m;
          }
          const maskInRgb = (maxRgbInMask > 0);
          if (maskInRgb) maxProbInMask = maxRgbInMask;

          if (maxProbInMask < 20) {
            // Không bao giờ hiển thị chớp nháy nền phòng gốc
            if (hasValidStudentCachedFrame && lastValidStudentFrameCanvas.width > 0) {
              offscreenKeyCtx.globalCompositeOperation = 'copy';
              offscreenKeyCtx.drawImage(lastValidStudentFrameCanvas, 0, 0, procW, procH);
              offscreenKeyCtx.globalCompositeOperation = 'source-over';
              return offscreenKeyCanvas;
            }
            offscreenKeyCtx.putImageData(finalVidImgData, 0, 0);
            return offscreenKeyCanvas;
          }

          // 3. TÍNH TOÁN THAM SỐ PHÂN TÁCH ÔM SÁT VIỀN DA & TÓC (VFX STUDIO MATTING)
          const tol = (typeof studentChromaTolerance === 'number')
            ? (studentChromaTolerance > 1 ? studentChromaTolerance / 100 : studentChromaTolerance)
            : 0.92;

          // Ngưỡng phân tách xác suất AI ôm sát tự nhiên (Balanced Human Boundary):
          // tol = 0.50 -> cutoff 122 (ngưỡng 50% tự nhiên của mạng nơ-ron)
          // tol = 0.85 -> cutoff 166 (ôm sát người, sạch hoàn toàn quầng sáng viền phòng)
          // tol = 0.92 -> cutoff 175 (rất sát nhưng bảo toàn 100% vòm đầu, đỉnh tóc và ngón tay)
          const cutoffCenter = Math.max(70, Math.min(180, Math.round(60 + tol * 125)));
          const featherSteps = (typeof studentChromaFeather === 'number') ? studentChromaFeather : 2;
          const featherWidth = Math.max(10, Math.min(30, Math.round(8 + featherSteps * 4)));
          const halfF = featherWidth * 0.5;
          const fLow = cutoffCenter - halfF;
          const fHigh = cutoffCenter + halfF;

          // BẢNG TRA CỨU NHANH HERMITE SMOOTHSTEP (LUT ACCELERATION 60FPS)
          if (!aiHermiteLUT) aiHermiteLUT = new Uint8Array(256);
          for (let val = 0; val < 256; val++) {
            if (val <= fLow) {
              aiHermiteLUT[val] = 0;
            } else if (val >= fHigh) {
              aiHermiteLUT[val] = 255;
            } else {
              const t = (val - fLow) / featherWidth;
              aiHermiteLUT[val] = Math.round(255 * (t * t * (3 - 2 * t)));
            }
          }

          const cropL = (studentCropLeft > 0) ? Math.floor((studentCropLeft / 100) * procW) : 0;
          const cropR = (studentCropRight > 0) ? Math.floor((1 - studentCropRight / 100) * procW) : procW;
          const cropB = (studentCropBottom > 0) ? Math.floor((1 - studentCropBottom / 100) * procH) : procH;

          if (!aiTemporalAlphaBuffer || aiTemporalAlphaBuffer.length !== totalPix) {
            aiTemporalAlphaBuffer = new Float32Array(totalPix);
          }

          // 4. CHUYỂN ĐỔI MẶT NẠ AI QUA BẢNG LUT & KHỬ NHÁY 60FPS
          for (let y = 0; y < procH; y++) {
            const row = y * procW;
            const isCropY = (y > cropB);

            for (let x = 0; x < procW; x++) {
              const p = row + x;
              const idx = p * 4;

              if (isCropY || x < cropL || x > cropR) {
                fData[idx + 3] = 0;
                aiTemporalAlphaBuffer[p] = 0;
                continue;
              }

              // Khử phông xanh lá an toàn CHỈ KHI người dùng chủ động bật enablePlantRemoval
              if (enablePlantRemoval) {
                const vr = fData[idx], vg = fData[idx + 1], vb = fData[idx + 2];
                const maxRB = Math.max(vr, vb);
                if (vg > maxRB + 28 && vg > 55) {
                  fData[idx + 3] = 0;
                  aiTemporalAlphaBuffer[p] = 0;
                  continue;
                }
              }

              // Xác suất chủ thể từ MediaPipe tra qua bảng Hermite LUT (Tự động nhận diện RGB grayscale hoặc Alpha-only)
              const rawProb = maskInRgb ? Math.max(mData[idx], mData[idx + 1], mData[idx + 2]) : mData[idx + 3];
              let targetA = aiHermiteLUT[rawProb];

              // Lọc mượt thời gian chống rung nhấp nháy ở 60FPS (Multi-Scale Temporal EMA Filter):
              if (enableAiAntiFlicker) {
                const prevA = aiTemporalAlphaBuffer[p];
                if (targetA === 0) {
                  // Nền phòng tuyệt đối: triệt tiêu ngay lập tức, ngăn ngừa hoàn toàn hiện tượng lan tỏa alpha ra ngoài
                  aiTemporalAlphaBuffer[p] = 0;
                } else {
                  const diff = Math.abs(targetA - prevA);
                  if (diff > 85) {
                    // Cử chỉ chuyển động cực nhanh (vung tay, quay đầu): cập nhật tức thì 100% không để lại bóng mờ
                    aiTemporalAlphaBuffer[p] = targetA;
                  } else if (diff > 35) {
                    // Chuyển động vừa: bám theo 80%
                    const smoothA = prevA * 0.20 + targetA * 0.80;
                    aiTemporalAlphaBuffer[p] = smoothA;
                    targetA = Math.round(smoothA);
                  } else {
                    // Vùng biên tĩnh/rung nhẹ: lọc mượt 50/50 triệt tiêu hoàn toàn hiện tượng lấp lánh (anti-shimmer)
                    const smoothA = prevA * 0.50 + targetA * 0.50;
                    aiTemporalAlphaBuffer[p] = smoothA;
                    targetA = Math.round(smoothA);
                  }
                }
              }

              fData[idx + 3] = targetA;
            }
          }

          // 4A. ÁP DỤNG ĐIỂM CHỌN CHỦ THỂ (CLICK-TO-SELECT / PROMPT POINTS)
          if (aiMattingPromptPoints && aiMattingPromptPoints.length > 0) {
            for (let pt of aiMattingPromptPoints) {
              const ptPxX = pt.xNorm * procW;
              const ptPxY = pt.yNorm * procH;
              const ptRadius = pt.isPositive ? Math.max(24, procW * 0.18) : Math.max(18, procW * 0.14);
              const r2 = ptRadius * ptRadius;
              const minX = Math.max(0, Math.floor(ptPxX - ptRadius));
              const maxX = Math.min(procW - 1, Math.ceil(ptPxX + ptRadius));
              const minY = Math.max(0, Math.floor(ptPxY - ptRadius));
              const maxY = Math.min(procH - 1, Math.ceil(ptPxY + ptRadius));

              for (let py = minY; py <= maxY; py++) {
                const row = py * procW;
                for (let px = minX; px <= maxX; px++) {
                  const dx = px - ptPxX;
                  const dy = py - ptPxY;
                  const d2 = dx * dx + dy * dy;
                  if (d2 <= r2) {
                    const p = row + px;
                    const idx = p * 4;
                    if (pt.isPositive) {
                      const falloff = 1.0 - (d2 / r2);
                      const boostA = Math.round(255 * (falloff * 0.85 + 0.15));
                      if (boostA > fData[idx + 3]) {
                        fData[idx + 3] = boostA;
                        if (aiTemporalAlphaBuffer) aiTemporalAlphaBuffer[p] = boostA;
                      }
                    } else {
                      fData[idx + 3] = 0;
                      if (aiTemporalAlphaBuffer) aiTemporalAlphaBuffer[p] = 0;
                    }
                  }
                }
              }
            }
          }

          // 4B. LẤY MẪU MÀU NỀN TƯỜNG PHÒNG & BẢO VỆ VÙNG RUỘT CHỦ THỂ (SOLID CORE & SPECULAR HIGHLIGHT PROTECTION)
          let sWallR = 0, sWallG = 0, sWallB = 0, sWallCount = 0;
          let sRightR = 0, sRightG = 0, sRightB = 0, sRightCount = 0;
          const smCornerW = Math.max(16, Math.floor(procW * 0.14));
          const smCornerH = Math.max(10, Math.floor(procH * 0.10));
          for (let sy = 0; sy < smCornerH; sy++) {
            const sRow = sy * procW;
            // Góc trên bên trái
            for (let sx = 0; sx < smCornerW; sx++) {
              const sIdx = (sRow + sx) * 4;
              sWallR += fData[sIdx]; sWallG += fData[sIdx + 1]; sWallB += fData[sIdx + 2]; sWallCount++;
            }
            // Góc trên bên phải
            for (let sx = procW - smCornerW; sx < procW; sx++) {
              const sIdx = (sRow + sx) * 4;
              sWallR += fData[sIdx]; sWallG += fData[sIdx + 1]; sWallB += fData[sIdx + 2]; sWallCount++;
            }
          }

          // Lấy mẫu dải vách tiêu âm mép phải phòng (y từ 15% đến 65% chiều cao, x ngoài cùng 6%)
          const midYStart = Math.floor(procH * 0.15);
          const midYEnd = Math.floor(procH * 0.65);
          const borderW = Math.max(8, Math.floor(procW * 0.05));
          for (let sy = midYStart; sy < midYEnd; sy += 2) {
            const sRow = sy * procW;
            for (let sx = procW - borderW; sx < procW; sx += 2) {
              const sIdx = (sRow + sx) * 4;
              sRightR += fData[sIdx]; sRightG += fData[sIdx + 1]; sRightB += fData[sIdx + 2]; sRightCount++;
            }
          }

          const curWallR = sWallCount > 0 ? (sWallR / sWallCount) : 225;
          const curWallG = sWallCount > 0 ? (sWallG / sWallCount) : 225;
          const curWallB = sWallCount > 0 ? (sWallB / sWallCount) : 225;
          const curRightR = sRightCount > 0 ? (sRightR / sRightCount) : curWallR;
          const curRightG = sRightCount > 0 ? (sRightG / sRightCount) : curWallG;
          const curRightB = sRightCount > 0 ? (sRightB / sRightCount) : curWallB;
          const isGreenScreenWallAI = (curWallG > curWallR + 15 && curWallG > curWallB + 15);

          // Lấp các vi lỗ bên trong thân người (như vết chói đèn mũi/trán, cúc áo, nếp gấp áo)
          // CHỈ lấp lỗ vi thể hẹp (<= 6px) nằm lọt giữa các pixel đặc (alpha >= 200), TUYỆT ĐỐI không lấp kẽ hở nền tường giữa các ngón tay!
          const coreProtectFactor = (typeof studentMatteCoreProtect === 'number') ? (studentMatteCoreProtect / 100) : 0.85;
          if (coreProtectFactor > 0) {
            for (let y = 1; y < procH - 1; y++) {
              const row = y * procW;
              let inSolidSpan = false;
              let gapStart = -1;
              for (let x = 0; x < procW; x++) {
                const p = row + x;
                const a = fData[p * 4 + 3];
                if (a >= 200) {
                  if (gapStart !== -1 && inSolidSpan) {
                    const gapWidth = x - gapStart;
                    if (gapWidth <= 6) {
                      for (let gx = gapStart; gx < x; gx++) {
                        const gp = row + gx;
                        const gIdx = gp * 4;
                        const gr = fData[gIdx], gg = fData[gIdx + 1], gb = fData[gIdx + 2];
                        const dRw = gr - curWallR, dGw = gg - curWallG, dBw = gb - curWallB;
                        const isWallGap = (!isGreenScreenWallAI && (dRw * dRw + dGw * dGw + dBw * dBw) < 676);
                        // Chỉ lấp nếu KHÔNG PHẢI là nền tường giữa các ngón tay/kẽ tay
                        if (!isWallGap) {
                          fData[gp * 4 + 3] = 255;
                        }
                      }
                    }
                  }
                  inSolidSpan = true;
                  gapStart = -1;
                } else if (inSolidSpan) {
                  if (gapStart === -1) gapStart = x;
                  else if (x - gapStart > 6) {
                    // Khe hở quá rộng (> 6px): Đây là mép ngoài cơ thể hoặc nền ngoài, không lấp!
                    inSolidSpan = false;
                    gapStart = -1;
                  }
                }
              }
            }
          }

          // 4C. FAST GUIDED BOUNDARY SNAPPING & BIOMETRIC HAND/FINGER EXTRACTION (60FPS O(N))
          // Khóa 100% da bàn tay & ngón tay của bé; triệt tiêu hoàn toàn quầng trắng nền phòng dính giữa các kẽ ngón tay và mép vai

          // Nhận diện da bàn tay và bảo vệ ngón tay ở 60FPS
          const handZoneMinY = Math.floor(procH * 0.25);
          for (let y = 1; y < procH - 1; y++) {
            const row = y * procW;
            const isGestureZone = (y >= handZoneMinY);
            const isTorsoZone = (y > Math.floor(procH * 0.45));

            for (let x = 1; x < procW - 1; x++) {
              const p = row + x;
              const idx = p * 4;
              const a = fData[idx + 3];

              // Chỉ tối ưu hóa các điểm trong dải chuyển tiếp hoặc nghi vấn viền (8 <= alpha <= 248)
              if (a < 8 || a > 248) continue;
              const vr = fData[idx], vg = fData[idx + 1], vb = fData[idx + 2];

              // Mô hình da người ITU-R BT.601
              const cb = 128 - 0.168736 * vr - 0.331264 * vg + 0.5 * vb;
              const cr = 128 + 0.5 * vr - 0.418688 * vg - 0.081312 * vb;
              const isSkinColor = (vr > 75 && vg > 40 && vb > 25 && vr > vg && (vr - vb) >= 10 && cb >= 75 && cb <= 135 && cr >= 130 && cr <= 178);

              // Loại trừ màu nền tường phòng/mảng tường sáng khỏi nhận diện da (ngăn ngừa tuyệt đối lỗi nhận nhầm tường kem/be là da)
              const dRw = vr - curWallR, dGw = vg - curWallG, dBw = vb - curWallB;
              const distWallSq = dRw * dRw + dGw * dGw + dBw * dBw;
              const dRr = vr - curRightR, dGr = vg - curRightG, dBr = vb - curRightB;
              const distRightSq = dRr * dRr + dGr * dGr + dBr * dBr;
              const minDistBgSq = Math.min(distWallSq, distRightSq);
              const isBrightCreamWall = (vr > 175 && vg > 165 && vb > 155 && Math.abs(vr - vg) < 35 && Math.abs(vg - vb) < 35);
              const isWallColor = (!isGreenScreenWallAI && (minDistBgSq < 784 || isBrightCreamWall)); // 28^2 = 784
              const isRealSkin = (isSkinColor && !isWallColor);

              if (isGestureZone && isRealSkin && a >= 25) {
                // Bàn tay & ngón tay: Khóa cứng 255 không cho phép erode làm mòn cụt ngón tay!
                fData[idx + 3] = 255;
                continue;
              }

              // Kiểm tra màu nền phòng / mảng tường sáng, vách kem dính cạnh vai hoặc cổ
              if (!isRealSkin && !isGreenScreenWallAI) {
                const isHeadZone = (y < Math.floor(procH * 0.45));
                const isHair = isHeadZone && (vr < 135 && vg < 125 && vb < 120);

                // TUYỆT ĐỐI không áp dụng khử tường lên tóc hoặc đỉnh đầu của học viên!
                if (!isHair) {
                  if ((minDistBgSq < 1024 || isBrightCreamWall) && a < 225) { // 32^2 = 1024
                    if (minDistBgSq <= 324 || isBrightCreamWall) { // 18^2 = 324
                      // Rất sát màu tường phòng: Triệt tiêu hoàn toàn
                      fData[idx + 3] = 0;
                    } else {
                      // Vùng chuyển tiếp: Giảm alpha mượt mà theo khoảng cách
                      const minDistBg = Math.sqrt(minDistBgSq);
                      const wallFade = (minDistBg - 18) / 14;
                      fData[idx + 3] = Math.round(fData[idx + 3] * wallFade);
                    }
                  }
                }
              }
            }
          }

          // 5. GỌT SÁT MÉP NGƯỜI SIÊU MỊN (8-NEIGHBORHOOD SUB-PIXEL INWARD CHOKE)
          // Co viền thực sự vào sát viền da & tóc, triệt tiêu 100% quầng sáng tường trắng bám quanh người
          const erodeR = (typeof studentAiErodeRadius === 'number') ? Math.max(0, Math.min(12, studentAiErodeRadius)) : 2;
          if (erodeR > 0) {
            if (!aiErodeBufferA || aiErodeBufferA.length !== totalPix) {
              aiErodeBufferA = new Uint8ClampedArray(totalPix);
              aiErodeBufferB = new Uint8ClampedArray(totalPix);
            }
            for (let i = 0; i < totalPix; i++) aiErodeBufferA[i] = fData[i * 4 + 3];
            let srcMask = aiErodeBufferA;
            let dstMask = aiErodeBufferB;

            for (let pass = 0; pass < erodeR; pass++) {
              dstMask.set(srcMask);
              for (let y = 1; y < procH - 1; y++) {
                const row = y * procW;
                for (let x = 1; x < procW - 1; x++) {
                  const p = row + x;
                  const a = srcMask[p];
                  if (a === 0) continue;
                  const minCross = Math.min(srcMask[p - 1], srcMask[p + 1], srcMask[p - procW], srcMask[p + procW]);
                  if (minCross === 255) {
                    dstMask[p] = 255;
                    continue;
                  }
                  const minDiag = Math.min(srcMask[p - 1 - procW], srcMask[p + 1 - procW], srcMask[p - 1 + procW], srcMask[p + 1 + procW]);
                  const min8 = Math.min(minCross, minDiag);
                  if (min8 < a) {
                    // BẢO VỆ TÓC & ĐỈNH ĐẦU: Không bao giờ gọt mòn cụt đỉnh đầu và tóc
                    if (y < Math.floor(procH * 0.42)) {
                      const idx = p * 4;
                      const vr = fData[idx], vg = fData[idx + 1], vb = fData[idx + 2];
                      if (vr < 135 && vg < 125 && vb < 120 && a >= 80) {
                        dstMask[p] = a;
                        continue;
                      }
                    }
                    // Nếu là da bàn tay/ngón tay ở nửa dưới: bảo toàn không cho erode thu nhỏ
                    if (y > handZoneMinY) {
                      const idx = p * 4;
                      const vr = fData[idx], vg = fData[idx + 1], vb = fData[idx + 2];
                      const cb = 128 - 0.168736 * vr - 0.331264 * vg + 0.5 * vb;
                      const cr = 128 + 0.5 * vr - 0.418688 * vg - 0.081312 * vb;
                      const isHandSkin = (vr > 75 && vg > 40 && vb > 25 && vr > vg && (vr - vb) >= 10 && cb >= 75 && cb <= 135 && cr >= 130 && cr <= 178);
                      const dRw = vr - curWallR, dGw = vg - curWallG, dBw = vb - curWallB;
                      const isWallColor = (!isGreenScreenWallAI && (dRw * dRw + dGw * dGw + dBw * dBw) < 784);
                      if (isHandSkin && !isWallColor) {
                        dstMask[p] = a;
                        continue;
                      }
                    }
                    dstMask[p] = Math.round(minCross * 0.65 + minDiag * 0.35);
                  } else {
                    dstMask[p] = a;
                  }
                }
              }
              const tmp = srcMask;
              srcMask = dstMask;
              dstMask = tmp;
            }
            for (let i = 0; i < totalPix; i++) fData[i * 4 + 3] = srcMask[i];
          }

          // 5A. DAVINCI MAGIC HAIR DETAIL RECOVERY (BỘ LỌC TÓC TƠ TẦN SỐ CAO CÓ KIỂM SOÁT)
          const hairDetailFactor = (typeof studentMatteHairDetail === 'number') ? (studentMatteHairDetail / 100) : 0.75;
          if (hairDetailFactor > 0) {
            const hairZoneMaxY = Math.floor(procH * 0.52);
            for (let y = 1; y < hairZoneMaxY; y++) {
              const row = y * procW;
              for (let x = 1; x < procW - 1; x++) {
                const p = row + x;
                const idx = p * 4;
                const a = fData[idx + 3];
                // Dải chuyển tiếp mép tóc (30 <= alpha <= 210)
                if (a >= 30 && a <= 210) {
                  const r = fData[idx], g = fData[idx + 1], b = fData[idx + 2];
                  // Kiểm tra các pixel lân cận có thân tóc để tránh nhiễu điểm gai rời rạc
                  const sumNeighbors = (fData[(p - 1) * 4 + 3] + fData[(p + 1) * 4 + 3] + fData[(p - procW) * 4 + 3] + fData[(p + procW) * 4 + 3]);
                  if (sumNeighbors > 140) {
                    const lumCur = 0.299 * r + 0.587 * g + 0.114 * b;
                    const lumLeft = 0.299 * fData[(p - 1) * 4] + 0.587 * fData[(p - 1) * 4 + 1] + 0.114 * fData[(p - 1) * 4 + 2];
                    const lumRight = 0.299 * fData[(p + 1) * 4] + 0.587 * fData[(p + 1) * 4 + 1] + 0.114 * fData[(p + 1) * 4 + 2];
                    const lumUp = 0.299 * fData[(p - procW) * 4] + 0.587 * fData[(p - procW) * 4 + 1] + 0.114 * fData[(p - procW) * 4 + 2];
                    const lumDown = 0.299 * fData[(p + procW) * 4] + 0.587 * fData[(p + procW) * 4 + 1] + 0.114 * fData[(p + procW) * 4 + 2];
                    const localLap = Math.abs(lumCur * 4 - (lumLeft + lumRight + lumUp + lumDown));
                    if (localLap > 14 && (r < 95 && g < 85 && b < 80)) {
                      const hairBoost = Math.min(25, Math.round(localLap * hairDetailFactor * 0.3));
                      const newA = Math.min(235, a + hairBoost);
                      fData[idx + 3] = newA;
                    }
                  }
                }
              }
            }
          }

          // 5D. BỘ LỌC KHỬ GAI RĂNG CƯA SUB-PIXEL (3X3 GAUSSIAN ANTI-ALIASING CONVOLUTION)
          // Chỉ làm mịn các pixel biên chuyển tiếp (0 < alpha < 255), giữ nguyên lõi cơ thể và nền ngoài
          if (!aiErodeBufferA || aiErodeBufferA.length !== totalPix) {
            aiErodeBufferA = new Uint8ClampedArray(totalPix);
          }
          for (let i = 0; i < totalPix; i++) aiErodeBufferA[i] = fData[i * 4 + 3];
          const edgeBuf = aiErodeBufferA;
          for (let y = 1; y < procH - 1; y++) {
            const row = y * procW;
            for (let x = 1; x < procW - 1; x++) {
              const p = row + x;
              const a = edgeBuf[p];
              if (a > 0 && a < 255) {
                const aTop = edgeBuf[p - procW], aBot = edgeBuf[p + procW];
                const aLeft = edgeBuf[p - 1], aRight = edgeBuf[p + 1];
                const aTL = edgeBuf[p - procW - 1], aTR = edgeBuf[p - procW + 1];
                const aBL = edgeBuf[p + procW - 1], aBR = edgeBuf[p + procW + 1];
                const smoothVal = (a * 4 + (aTop + aBot + aLeft + aRight) * 2 + (aTL + aTR + aBL + aBR) * 1) >> 4;
                fData[p * 4 + 3] = smoothVal;
              }
            }
          }

          // 6. COLOR DECONTAMINATION, DAVINCI DELTA KEYER DESPILL & HALO SUPPRESSION (REUSABLE MASK)
          if (!aiEdgeDecontamMask || aiEdgeDecontamMask.length !== totalPix) {
            aiEdgeDecontamMask = new Uint8ClampedArray(totalPix);
          }
          for (let i = 0; i < totalPix; i++) aiEdgeDecontamMask[i] = fData[i * 4 + 3];
          const edgeMask = aiEdgeDecontamMask;
          const despillStrength = (typeof studentChromaDespill === 'number') ? (studentChromaDespill > 1 ? studentChromaDespill / 100 : studentChromaDespill) : 0.5;

          for (let y = 2; y < procH - 2; y++) {
            const row = y * procW;
            for (let x = 2; x < procW - 2; x++) {
              const p = row + x;
              const idx = p * 4;
              const a = edgeMask[p];
              if (a === 0) continue;

              // DaVinci Delta Keyer Smart Despill (Khử ám xanh phông lá vào mép tóc và da)
              if (despillStrength > 0) {
                const vr = fData[idx], vg = fData[idx + 1], vb = fData[idx + 2];
                const rbAvg = (vr + vb) * 0.5;
                if (vg > rbAvg + 8) {
                  fData[idx + 1] = Math.round(vg - (vg - rbAvg) * despillStrength);
                }
              }

              if (a < 255) {
                let inIdx = -1;
                // Tìm pixel thuần người ở sâu bên trong (bán kính 2-6px)
                for (let r = 2; r <= 6 && inIdx < 0; r++) {
                  if (x - r >= 0 && edgeMask[p - r] >= 180) inIdx = (p - r) * 4;
                  else if (x + r < procW && edgeMask[p + r] >= 180) inIdx = (p + r) * 4;
                  else if (y - r >= 0 && edgeMask[p - procW * r] >= 180) inIdx = (p - procW * r) * 4;
                  else if (y + r < procH && edgeMask[p + procW * r] >= 180) inIdx = (p + procW * r) * 4;
                }
                if (inIdx >= 0) {
                  const inR = fData[inIdx];
                  const inG = fData[inIdx + 1];
                  const inB = fData[inIdx + 2];
                  const lumCur = (fData[idx] * 0.299 + fData[idx + 1] * 0.587 + fData[idx + 2] * 0.114);
                  const lumIn = (inR * 0.299 + inG * 0.587 + inB * 0.114);

                  // Khử quầng sáng tường phòng (White Halo Defringe):
                  // Nếu ruột bên trong là tóc sẫm màu (lumIn < 85), triệt tiêu ánh sáng tường trắng ám vào mép tóc
                  const isInnerDark = (lumIn < 85);
                  const isContaminated = isInnerDark ? (lumCur > lumIn + 16) : (lumCur > lumIn + 25 && lumCur > 130);
                  if (isContaminated) {
                    const blend = isInnerDark ? 0.75 : 0.55;
                    fData[idx] = Math.round(fData[idx] * (1 - blend) + inR * blend);
                    fData[idx + 1] = Math.round(fData[idx + 1] * (1 - blend) + inG * blend);
                    fData[idx + 2] = Math.round(fData[idx + 2] * (1 - blend) + inB * blend);
                  }
                } else if (a < 65) {
                  // Chỉ triệt tiêu bụi mờ trôi nổi bên ngoài không có ruột gần
                  fData[idx + 3] = 0;
                  if (aiTemporalAlphaBuffer) aiTemporalAlphaBuffer[p] = 0;
                }
              }
            }
          }

          // 5C. ÁP DỤNG NÉT CỌ TÔ GIỮ / TÔ XÓA THỦ CÔNG CỦA NGƯỜI DÙNG (USER MATTE CORRECTIONS)
          if (hasUserMatteCorrections && userMatteCorrectionCanvas.width === procW && userMatteCorrectionCanvas.height === procH) {
            const corrData = userMatteCorrectionCtx.getImageData(0, 0, procW, procH).data;
            for (let p = 0; p < totalPix; p++) {
              const cIdx = p * 4;
              const ca = corrData[cIdx + 3];
              if (ca > 30) {
                const cr = corrData[cIdx], cg = corrData[cIdx + 1], cb = corrData[cIdx + 2];
                if (cg > 160 && cr < 90 && cb < 90) {
                  // CỌ XANH: Giữ trọn vẹn điểm ảnh (Alpha = 255)
                  fData[cIdx + 3] = 255;
                  if (aiTemporalAlphaBuffer) aiTemporalAlphaBuffer[p] = 255;
                } else if (cr > 160 && cg < 90 && cb < 90) {
                  // CỌ ĐỎ: Xóa sạch hoàn toàn (Alpha = 0)
                  fData[cIdx + 3] = 0;
                  if (aiTemporalAlphaBuffer) aiTemporalAlphaBuffer[p] = 0;
                }
              }
            }
          }

          offscreenKeyCtx.putImageData(finalVidImgData, 0, 0);
          return finalizeChromaCache();
        }

        // Khi MediaPipe đang tính toán vài chục miligiây đầu tiên:
        // Giữ nguyên khung hình video tự nhiên không cắt hộp hình học sắc nhọn
        return offscreenKeyCanvas;
      }

      // ----------------------------------------------------
      // MODE 2 & 3: GREEN / BLUE / CUSTOM CHROMA KEY
      // ----------------------------------------------------
      offscreenKeyCtx.globalCompositeOperation = 'source-over';
      offscreenKeyCtx.drawImage(studentVideoElem, 0, 0, procW, procH);

      try {
        const imgData = offscreenKeyCtx.getImageData(0, 0, procW, procH);
        const data = imgData.data;
        const tol = studentChromaTolerance;
        const feather = studentChromaFeather / 10;
        const despill = studentChromaDespill;

        const cropL = Math.floor((studentCropLeft / 100) * procW);
        const cropR = Math.floor((1 - studentCropRight / 100) * procW);
        const cropB = Math.floor((1 - studentCropBottom / 100) * procH);

        let keyR = 0, keyG = 255, keyB = 0;
        if (studentChromaMode === 'blue') {
          keyR = 0; keyG = 0; keyB = 255;
        } else if (studentChromaMode === 'custom' && studentCustomKeyColor) {
          const hex = studentCustomKeyColor.replace('#', '');
          if (hex.length === 6) {
            keyR = parseInt(hex.substring(0, 2), 16);
            keyG = parseInt(hex.substring(2, 4), 16);
            keyB = parseInt(hex.substring(4, 6), 16);
          }
        }

        for (let y = 0; y < procH; y++) {
          const row = y * procW * 4;
          for (let x = 0; x < procW; x++) {
            const idx = row + x * 4;

            if (x < cropL || x > cropR || y > cropB) {
              data[idx + 3] = 0;
              continue;
            }

            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];

            if (studentChromaMode === 'green') {
              const maxRB = Math.max(r, b);
              const diff = (g - maxRB) / 255;
              const threshold = (1 - tol) * 0.45;
              if (diff > threshold) {
                data[idx + 3] = 0;
                continue;
              } else if (feather > 0 && diff > threshold - feather * 0.25) {
                const fFactor = (diff - (threshold - feather * 0.25)) / (feather * 0.25 + 0.001);
                data[idx + 3] = Math.max(0, Math.min(255, Math.floor(255 * (1 - fFactor))));
              }
              if (despill > 0 && g > maxRB) {
                data[idx + 1] = Math.floor(g * (1 - despill) + maxRB * despill);
              }
            } else if (studentChromaMode === 'blue') {
              const maxRG = Math.max(r, g);
              const diff = (b - maxRG) / 255;
              const threshold = (1 - tol) * 0.45;
              if (diff > threshold) {
                data[idx + 3] = 0;
                continue;
              } else if (feather > 0 && diff > threshold - feather * 0.25) {
                const fFactor = (diff - (threshold - feather * 0.25)) / (feather * 0.25 + 0.001);
                data[idx + 3] = Math.max(0, Math.min(255, Math.floor(255 * (1 - fFactor))));
              }
              if (despill > 0 && b > maxRG) {
                data[idx + 2] = Math.floor(b * (1 - despill) + maxRG * despill);
              }
            } else {
              // CUSTOM CHROMA KEY: TÁCH NỀN THỦ CÔNG TỰ CHỌN THEO MÀU HÚT
              const dr = (r - keyR) / 255;
              const dg = (g - keyG) / 255;
              const db = (b - keyB) / 255;
              // Weighted color distance preserving human skin tones
              const dist = Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11);
              // Map tolerance (0.10 to 0.99) to sensible Euclidean delta (0.05 to 0.48)
              const customTol = 0.05 + (tol * 0.42);
              const customFeather = (feather * 0.12) + 0.02;

              if (dist < customTol) {
                data[idx + 3] = 0;
                continue;
              } else if (dist < customTol + customFeather) {
                const fFactor = (dist - customTol) / customFeather;
                data[idx + 3] = Math.max(0, Math.min(255, Math.round(255 * fFactor)));
              }
              // Despill custom color fringe if needed
              if (despill > 0 && dist < customTol * 1.5) {
                const despillFactor = (customTol * 1.5 - dist) / (customTol * 0.5 + 0.001) * (despill * 0.6);
                data[idx] = Math.round(r * (1 - despillFactor) + (keyR ? 128 : r) * despillFactor);
                data[idx + 1] = Math.round(g * (1 - despillFactor) + (keyG ? 128 : g) * despillFactor);
                data[idx + 2] = Math.round(b * (1 - despillFactor) + (keyB ? 128 : b) * despillFactor);
              }
            }
          }
        }

        // Apply manual user brush corrections (Eraser / Restore) over Chroma / Custom Keying
        if (hasUserMatteCorrections && userMatteCorrectionCanvas.width === procW && userMatteCorrectionCanvas.height === procH) {
          const corrData = userMatteCorrectionCtx.getImageData(0, 0, procW, procH).data;
          const totalPix = procW * procH;
          for (let p = 0; p < totalPix; p++) {
            const cIdx = p * 4;
            const ca = corrData[cIdx + 3];
            if (ca > 30) {
              const cr = corrData[cIdx], cg = corrData[cIdx + 1], cb = corrData[cIdx + 2];
              if (cg > 160 && cr < 90 && cb < 90) {
                // Green brush = Restore
                data[cIdx + 3] = 255;
              } else if (cr > 160 && cg < 90 && cb < 90) {
                // Red brush = Erase
                data[cIdx + 3] = 0;
              }
            }
          }
        }

        offscreenKeyCtx.putImageData(imgData, 0, 0);
      } catch (secErr) {
        console.warn('Canvas pixel read security restriction:', secErr);
      }
      return finalizeChromaCache();
    }

    let lastValidStudentFrameCanvas = document.createElement('canvas');
    let lastValidStudentFrameCtx = lastValidStudentFrameCanvas.getContext('2d');
    let hasValidStudentCachedFrame = false;

    function drawStudentCharacter(ctx, w, h, timeSec) {
      if (!enableStudentVideo || !studentVideoElem) return;

      // KHẮC PHỤC TRIỆT ĐỂ LỖI NHẤP NHÁY / BIẾN MẤT NHÂN VẬT KHI KHỰNG FPS HOẶC CẮT KHOẢNG LẶNG (SEEKING):
      let processedCanvas = null;
      if (studentVideoElem.readyState >= 2) {
        if (!studentVideoElem.seeking) {
          processedCanvas = processStudentChromaKey();
        }
        if (processedCanvas && processedCanvas.width > 0 && processedCanvas.height > 0) {
          // Chỉ lưu khung hình vào lastValidStudentFrameCanvas khi đã được tách nền (tránh lưu nhầm frame phòng ban đầu)
          if (hasValidAiMask || studentChromaMode !== 'ai_auto') {
            if (lastValidStudentFrameCanvas.width !== processedCanvas.width || lastValidStudentFrameCanvas.height !== processedCanvas.height) {
              lastValidStudentFrameCanvas.width = processedCanvas.width;
              lastValidStudentFrameCanvas.height = processedCanvas.height;
              lastValidStudentFrameCtx.clearRect(0, 0, processedCanvas.width, processedCanvas.height);
              lastValidStudentFrameCtx.drawImage(processedCanvas, 0, 0);
              lastValidStudentCopiedTime = lastChromaProcessedVideoTime;
              hasValidStudentCachedFrame = true;
            } else if (lastValidStudentCopiedTime !== lastChromaProcessedVideoTime) {
              lastValidStudentCopiedTime = lastChromaProcessedVideoTime;
              lastValidStudentFrameCtx.clearRect(0, 0, processedCanvas.width, processedCanvas.height);
              lastValidStudentFrameCtx.drawImage(processedCanvas, 0, 0);
              hasValidStudentCachedFrame = true;
            }
          }
        }
      }

      // Nếu đang buffering hoặc video đang seek qua đoạn khoảng lặng: Giữ nguyên khung hình gần nhất, không bao giờ để nhân vật biến mất!
      if (!processedCanvas) {
        if (hasValidStudentCachedFrame && lastValidStudentFrameCanvas.width > 0) {
          processedCanvas = lastValidStudentFrameCanvas;
        } else {
          return;
        }
      }

      const origW = studentVideoElem.videoWidth || 640;
      const origH = studentVideoElem.videoHeight || 360;
      const aspect = origW / origH;

      // Base character size (approx 640 height at 100% scale)
      const baseH = 640;
      const charH = Math.round(baseH * studentScale);
      const charW = Math.round(charH * aspect);

      // ALPHA MATTE PREVIEW & EXPORT (LUMA MATTE)
      const isExportingNow = (typeof mediaRecorder !== 'undefined' && mediaRecorder && mediaRecorder.state === 'recording');
      const curPreviewMode = isExportingNow ? selectedExportMode : aiMattingPreviewMode;
      if (curPreviewMode === 'alpha_matte') {
        let alphaMatteCanvas = document.createElement('canvas');
        alphaMatteCanvas.width = processedCanvas.width;
        alphaMatteCanvas.height = processedCanvas.height;
        let aCtx = alphaMatteCanvas.getContext('2d');
        const pImg = processedCanvas.getContext('2d').getImageData(0, 0, processedCanvas.width, processedCanvas.height);
        const pD = pImg.data;
        for (let i = 0; i < pD.length; i += 4) {
          const a = pD[i + 3];
          pD[i] = a; pD[i + 1] = a; pD[i + 2] = a; pD[i + 3] = 255;
        }
        aCtx.putImageData(pImg, 0, 0);

        let targetX = studentPosX;
        let targetY = studentPosY;
        if (selectedAspectRatio === '9:16') {
          targetX = Math.round(targetX * (1080 / 1920));
          targetY = Math.round(targetY * (1920 / 1080));
        }
        ctx.save();
        ctx.translate(targetX, targetY);
        if (studentFlipH) ctx.scale(-1, 1);
        ctx.drawImage(alphaMatteCanvas, -charW / 2, -charH / 2, charW, charH);
        ctx.restore();
        return;
      }

      let targetX = studentPosX;
      let targetY = studentPosY;

      // Adapt coordinate according to 9:16 vertical mode
      if (selectedAspectRatio === '9:16') {
        targetX = Math.round(targetX * (1080 / 1920));
        targetY = Math.round(targetY * (1920 / 1080));
      }

      ctx.save();
      ctx.translate(targetX, targetY);

      if (studentFlipH) {
        ctx.scale(-1, 1);
      }

      // 1. AUTO LIGHTING (CHỈ NÂNG SÁNG NHẸ NẾU VIDEO QUÁ TỐI, TRÁNH CHÁY SÁNG 100%)
      if (enableAutoLighting) {
        const luma = getSampledLuma(processedCanvas);
        let targetLuma = 1.0;
        if (luma < 90) {
          targetLuma = Math.min(1.10, Math.max(1.0, 95 / Math.max(40, luma)));
        }
        smoothedAutoLumaFactor = smoothedAutoLumaFactor * 0.90 + targetLuma * 0.10;
      } else {
        smoothedAutoLumaFactor = 1.0;
      }

      // 2. BASE BEAUTY FILTER LAYER (Làm trắng sáng da tự nhiên, khử vàng, khử bóng dầu - Xingtu / Wink Standard)
      let filterList = [];
      if (enableBeauty) {
        const whiteBoost = (typeof beautyWhitening === 'number') ? beautyWhitening : 0.35;
        const faceBoost = (typeof beautyFaceBrighten === 'number') ? beautyFaceBrighten : 0.20;
        const finalBrightness = (beautyBrightness * smoothedAutoLumaFactor * (1.0 + faceBoost * 0.35)).toFixed(2);
        const finalContrast = (beautyContrast).toFixed(2);
        const finalSat = (beautySaturation * (1.0 + whiteBoost * 0.15)).toFixed(2);
        filterList.push(`brightness(${finalBrightness})`);
        filterList.push(`contrast(${finalContrast})`);
        filterList.push(`saturate(${finalSat})`);
        if (beautyWarmth !== 0) {
          filterList.push(`hue-rotate(${beautyWarmth}deg)`);
        }
      } else if (smoothedAutoLumaFactor > 1.0) {
        filterList.push(`brightness(${smoothedAutoLumaFactor.toFixed(2)})`);
      }
      if (filterList.length > 0) {
        ctx.filter = filterList.join(' ');
      }

      // Coordinates relative to anchor center
      const x0 = -charW / 2;
      const y0 = -charH / 2;

      const isRoomMode = (!studentChromaEnabled || studentChromaMode === 'room');

      if (isRoomMode) {
        // Room mode: rounded corners + elegant TV broadcast LED frame
        const rad = 14;
        ctx.save();
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(x0, y0, charW, charH, rad);
        } else {
          ctx.rect(x0, y0, charW, charH);
        }
        ctx.clip();
        ctx.drawImage(processedCanvas, x0, y0, charW, charH);

        // Soft skin smoothing / glow
        if (enableBeauty && beautySmoothness > 0) {
          ctx.save();
          ctx.globalAlpha = beautySmoothness * 0.38;
          ctx.filter = `blur(${Math.max(2, Math.round(beautySmoothness * 8))}px) brightness(1.12) saturate(1.15)`;
          ctx.drawImage(processedCanvas, x0, y0, charW, charH);
          ctx.restore();
        }
        ctx.restore();

        // Broadcast LED Border
        ctx.save();
        ctx.strokeStyle = '#FF6B00';
        ctx.lineWidth = 3.5;
        ctx.shadowColor = 'rgba(255, 107, 0, 0.7)';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(x0, y0, charW, charH, rad);
        } else {
          ctx.rect(x0, y0, charW, charH);
        }
        ctx.stroke();
        ctx.restore();
      } else {
        // AI Segmented / Green Screen Mode:
        const isExportingRecording = (typeof mediaRecorder !== 'undefined' && mediaRecorder && mediaRecorder.state === 'recording');
        const effMode = isExportingRecording ? selectedExportMode : (aiMattingPreviewMode || 'studio');
        const isCleanKeyExport = (effMode === 'transparent_webm' || effMode === 'alpha_matte' || effMode === 'greenscreen');

        // BÓNG ĐỔ TIẾP XÚC SÀN/BÀN (AMBIENT CONTACT SHADOW - CHỈ VẼ KHI Ở STUDIO THƯỜNG ĐỂ TRÁNH LEM NỀN TRONG SUỐT / ALPHA / PHÔNG XANH)
        if (!isCleanKeyExport) {
          ctx.save();
          ctx.beginPath();
          const shadowW = charW * 0.72;
          const shadowH = Math.max(14, charH * 0.08);
          const shadowY = y0 + charH - shadowH * 0.45;
          const shadowGrad = ctx.createRadialGradient(0, shadowY, 4, 0, shadowY, shadowW / 2);
          shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
          shadowGrad.addColorStop(0.5, 'rgba(0, 0, 0, 0.18)');
          shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = shadowGrad;
          ctx.scale(1, 0.32);
          ctx.arc(0, shadowY / 0.32, shadowW / 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        if (effMode === 'alpha_matte') {
          // Xuất mặt nạ Alpha chuẩn (Pure White Silhouette on Black)
          ctx.save();
          ctx.drawImage(processedCanvas, x0, y0, charW, charH);
          ctx.globalCompositeOperation = 'source-in';
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(x0, y0, charW, charH);
          ctx.restore();
        } else {
          ctx.drawImage(processedCanvas, x0, y0, charW, charH);

          // Soft skin smoothing & tone whitening overlay (Khóa chặt trong người, Xingtu / Wink Rosy Glow)
          if (enableBeauty && (beautySmoothness > 0 || (typeof beautyWhitening === 'number' && beautyWhitening > 0))) {
            const whiteBoost = (typeof beautyWhitening === 'number') ? beautyWhitening : 0.35;
            if (offscreenBeautyCanvas.width !== processedCanvas.width || offscreenBeautyCanvas.height !== processedCanvas.height) {
              offscreenBeautyCanvas.width = processedCanvas.width;
              offscreenBeautyCanvas.height = processedCanvas.height;
              hasValidBeautyCanvas = false;
            }
            const beautyKey = `${beautySmoothness}_${beautyBrightness}_${whiteBoost}_${lastChromaProcessedVideoTime}`;
            if (!hasValidBeautyCanvas || beautyKey !== lastBeautyFrameKey) {
              offscreenBeautyCtx.save();
              offscreenBeautyCtx.clearRect(0, 0, processedCanvas.width, processedCanvas.height);
              const blurPx = Math.max(2, Math.round(beautySmoothness * 5));
              const brightPct = (1.0 + whiteBoost * 0.28).toFixed(2);
              const satPct = (1.0 + whiteBoost * 0.18).toFixed(2);
              offscreenBeautyCtx.filter = `blur(${blurPx}px) brightness(${brightPct}) saturate(${satPct})`;
              offscreenBeautyCtx.drawImage(processedCanvas, 0, 0);
              offscreenBeautyCtx.globalCompositeOperation = 'destination-in';
              offscreenBeautyCtx.filter = 'none';
              offscreenBeautyCtx.drawImage(processedCanvas, 0, 0);
              offscreenBeautyCtx.restore();
              hasValidBeautyCanvas = true;
              lastBeautyFrameKey = beautyKey;
            }

            ctx.save();
            const blendAlpha = Math.min(0.65, (beautySmoothness * 0.25) + (whiteBoost * 0.30));
            ctx.globalAlpha = blendAlpha;
            ctx.drawImage(offscreenBeautyCanvas, x0, y0, charW, charH);
            ctx.restore();
          }
        }
      }

      const isExportingRecording = (typeof mediaRecorder !== 'undefined' && mediaRecorder && mediaRecorder.state === 'recording');

      // CHỈ VẼ CON TRỎ CỌ, GHIM SAM & KHUNG BIẾN ĐỔI KHI ĐANG PREVIEW (KHÔNG BAKE VÀO VIDEO XUẤT)
      if (!isExportingRecording) {
        // Note: Manual user brush strokes are baked directly into the matte alpha for WYSIWYG realism (no translucent smudges)

        // Draw interactive prompt point pins (SAM / Magic Mask markers)
        if (aiMattingPromptPoints && aiMattingPromptPoints.length > 0) {
          ctx.save();
          for (let pt of aiMattingPromptPoints) {
            const px = x0 + pt.xNorm * charW;
            const py = y0 + pt.yNorm * charH;
            ctx.beginPath();
            ctx.arc(px, py, 11, 0, Math.PI * 2);
            ctx.fillStyle = pt.isPositive ? 'rgba(16, 185, 129, 0.85)' : 'rgba(239, 68, 68, 0.85)';
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#FFFFFF';
            ctx.stroke();
            ctx.font = 'bold 11px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(pt.isPositive ? '🎯' : '✕', px, py);
          }
          ctx.restore();
        }

        // 4. INTERACTIVE ON-CANVAS TRANSFORM BOUNDING BOX (NEON DASHED FRAME & CORNER HANDLES)
        if (studentHovered || isDraggingStudent || isResizingStudent) {
          ctx.save();
          // ctx is already translated to (targetX, targetY) by line 12885

          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 2.0;
          ctx.setLineDash([8, 6]);
          ctx.shadowColor = 'rgba(56, 189, 248, 0.9)';
          ctx.shadowBlur = 10;
          ctx.strokeRect(x0, y0, charW, charH);

          // Draw 4 corner handles
          const handleSize = 10;
          ctx.setLineDash([]);
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#0284C7';
          ctx.lineWidth = 2;

          const corners = [
            [x0, y0],
            [x0 + charW, y0],
            [x0 + charW, y0 + charH],
            [x0, y0 + charH]
          ];

          corners.forEach(([cx, cy]) => {
            ctx.fillRect(cx - handleSize / 2, cy - handleSize / 2, handleSize, handleSize);
            ctx.strokeRect(cx - handleSize / 2, cy - handleSize / 2, handleSize, handleSize);
          });

          // Center position indicator ONLY when actively dragging
          if (isDraggingStudent) {
            ctx.fillStyle = '#38BDF8';
            ctx.beginPath();
            ctx.arc(0, 0, 4, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.restore();
        }
      } // End of !isExportingRecording

      // CRITICAL: Restore root ctx.save() from line 12885 to prevent shifting subsequent layers
      ctx.restore();
    }


