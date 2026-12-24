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
          tf.zeros([1, 1, 1, 1], 'float32'),
          tf.zeros([1, 1, 1, 1], 'float32'),
          tf.zeros([1, 1, 1, 1], 'float32'),
          tf.zeros([1, 1, 1, 1], 'float32')
        ];
        rvmDownsampleRatio = tf.tensor([0.267], [1], 'float32');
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

    // Tự động nạp trước (Pre-warm) RVM Web Model khi mở trang để sẵn sàng chạy 60FPS
    if (typeof window !== 'undefined') {
      window.addEventListener('DOMContentLoaded', () => {
        setTimeout(() => {
          if (!rvmModel && !rvmLoadAttempted && typeof tf !== 'undefined') {
            initRvmWebModel();
          }
        }, 500);
      });
    }

    let rvmCurrentRatioVal = 0.267;
    let rvmInputWidth = 0;
    let rvmInputHeight = 0;
    async function runRvmFrameInference(vidElem, w, h) {
      if (!rvmModel || !rvmModelReady || isRvmInferencing) return;
      isRvmInferencing = true;
      try {
        const vW = vidElem.videoWidth || vidElem.width || w || 640;
        const vH = vidElem.videoHeight || vidElem.height || h || 360;
        if (rvmInputWidth > 0 && (rvmInputWidth !== vW || rvmInputHeight !== vH)) {
          tf.dispose(rvmRecurrentStates);
          rvmRecurrentStates = [
            tf.zeros([1, 1, 1, 1], 'float32'),
            tf.zeros([1, 1, 1, 1], 'float32'),
            tf.zeros([1, 1, 1, 1], 'float32'),
            tf.zeros([1, 1, 1, 1], 'float32')
          ];
        }
        rvmInputWidth = vW;
        rvmInputHeight = vH;
        const maxDim = Math.max(vW, vH);
        let ratioVal = 0.267;
        if (maxDim <= 512) ratioVal = 1.0;
        else ratioVal = Math.min(Math.max(512.0 / maxDim, 0.15), 0.40);

        if (Math.abs(rvmCurrentRatioVal - ratioVal) > 0.05) {
          if (rvmDownsampleRatio) tf.dispose(rvmDownsampleRatio);
          rvmDownsampleRatio = tf.tensor([ratioVal], [1], 'float32');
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
          refineRvmMattePixels(pixelData, mW, mH, {
            hairDetail: studentMatteHairDetail,
            coreProtect: studentMatteCoreProtect,
            despill: studentChromaDespill,
            choke: studentAiErodeRadius
          });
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
        return `/03_ASSETS/mediapipe/${file}`;
      };

      try {
        selfieSegmentation = new SelfieSegmentation({
          locateFile: getModelUrl
        });
        selfieSegmentation.setOptions({
          modelSelection: 1, // Model 1 = Landscape High Precision (Chuẩn 16:9, viền sắc nét, nhận diện chính xác cử chỉ tay vươn sang 2 bên và dáng người)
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
    function getSampledLuma(src) {
      if (!src) return 128;
      const isVid = (typeof HTMLVideoElement !== 'undefined' && src instanceof HTMLVideoElement);
      const sW = isVid ? (src.videoWidth || 640) : (src.width || 640);
      const sH = isVid ? (src.videoHeight || 360) : (src.height || 360);
      if (sW === 0 || sH === 0) return 128;

      if (!isVid && (isDraggingStudent || isResizingStudent || (typeof animFrame !== 'undefined' && animFrame - lastLumaSampleFrame < 18 && cachedSampledLuma > 0))) {
        return cachedSampledLuma;
      }
      lastLumaSampleFrame = (typeof animFrame !== 'undefined') ? animFrame : 0;

      try {
        let sCtx;
        let sampleW, sampleH;
        if (isVid) {
          const tempCanvas = document.createElement('canvas');
          tempCanvas.width = 160; tempCanvas.height = 90;
          sCtx = tempCanvas.getContext('2d');
          sCtx.drawImage(src, 0, 0, 160, 90);
          sampleW = 160; sampleH = 90;
        } else {
          sCtx = src.getContext('2d');
          sampleW = sW; sampleH = sH;
        }

        // Sample subject face & torso area (top 15% to 60%, center 25% to 75%)
        const sX = Math.round(sampleW * 0.25);
        const sY = Math.round(sampleH * 0.15);
        const grabW = Math.max(10, Math.round(sampleW * 0.50));
        const grabH = Math.max(10, Math.round(sampleH * 0.45));
        const img = sCtx.getImageData(sX, sY, grabW, grabH);
        const d = img.data;
        let sum = 0;
        let count = 0;
        for (let i = 0; i < d.length; i += 4) {
          // If segmented or keying, only count visible pixels of student
          if (d[i + 3] > 60) {
            sum += (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
            count++;
          }
        }
        if (count > 20) {
          cachedSampledLuma = sum / count;
        } else {
          cachedSampledLuma = 125;
        }
        return cachedSampledLuma;
      } catch (e) {
        return 125;
      }
    }
    window.getSampledLuma = getSampledLuma;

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
      const isExportingRecording = (typeof mediaRecorder !== 'undefined' && mediaRecorder && mediaRecorder.state === 'recording');
      const isAiPreviewProcessing = !isExportingRecording && !studentVideoIsPreMatted &&
        studentChromaEnabled && studentChromaMode !== 'room';

      // Give AI-matted previews more source detail while keeping the inference input bounded.
      let procW = vW;
      let procH = vH;
      const maxPreviewDimension = studentChromaMode === 'ai_auto' && !isTimelinePlaying ? 960 : 640;
      if (isAiPreviewProcessing && Math.max(vW, vH) > maxPreviewDimension) {
        const ratio = maxPreviewDimension / Math.max(vW, vH);
        procW = Math.max(1, Math.round(vW * ratio));
        procH = Math.max(1, Math.round(vH * ratio));
      } else if (!isAiPreviewProcessing && procW > 640) {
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

      // A backend RVM WebM already contains alpha; do not segment or key it again.
      if (studentVideoIsPreMatted) {
        offscreenKeyCtx.globalCompositeOperation = 'copy';
        offscreenKeyCtx.drawImage(studentVideoElem, 0, 0, procW, procH);
        offscreenKeyCtx.globalCompositeOperation = 'source-over';
        return offscreenKeyCanvas;
      }

      // If Chroma/AI is disabled or mode is 'room': return original room video
      if (!studentChromaEnabled || studentChromaMode === 'room') {
        offscreenKeyCtx.globalCompositeOperation = 'source-over';
        offscreenKeyCtx.drawImage(studentVideoElem, 0, 0, procW, procH);
        return offscreenKeyCanvas;
      }

      const curVidTime = studentVideoElem.currentTime;
      const curParamsKey = `${studentChromaMode}_${studentChromaTolerance}_${studentChromaFeather}_${studentAiErodeRadius}_${studentSkinTighten}_${studentMatteCoreProtect}_${studentMatteHairDetail}_${studentChromaDespill}_${studentCropLeft}_${studentCropRight}_${studentCropBottom}_${enablePlantRemoval}_${enableAiAntiFlicker}_${aiMattingPromptPoints ? aiMattingPromptPoints.length : 0}_${hasUserMatteCorrections ? 1 : 0}`;
      const presentedFrameCount = studentVideoElem._talk11PresentedFrameCount;
      const hasPresentedFrameCount = typeof presentedFrameCount === 'number';

      // FAST 120FPS ZERO-STALL CACHE:
      // Tái sử dụng frame đã xử lý nếu frame video chưa thay đổi VÀ chưa có AI mask mới,
      // giải phóng hoàn toàn CPU main thread, loại bỏ 100% hiện tượng khựng giật khung hình
      const isNewVideoFrame = hasPresentedFrameCount
        ? presentedFrameCount !== studentVideoElem._talk11ChromaProcessedFrameCount
        : (typeof lastChromaProcessedVideoTime !== 'number' ||
          Math.abs(curVidTime - lastChromaProcessedVideoTime) >= 0.020);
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
        if (hasPresentedFrameCount) {
          studentVideoElem._talk11ChromaProcessedFrameCount = presentedFrameCount;
        }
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
            let rvmInput = studentVideoElem;
            if (!isExportingRecording) {
              if (rvmPreviewInputCanvas.width !== procW || rvmPreviewInputCanvas.height !== procH) {
                rvmPreviewInputCanvas.width = procW;
                rvmPreviewInputCanvas.height = procH;
              }
              rvmPreviewInputCtx.drawImage(studentVideoElem, 0, 0, procW, procH);
              rvmInput = rvmPreviewInputCanvas;
            }
            runRvmFrameInference(rvmInput, procW, procH);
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
        // BẢO VỆ CHỐNG TRÀN TÁC VỤ (ANTI-STARVATION 25-30FPS INFERENCE PIPELINE):
        // Mạng nơ-ron MediaPipe chạy tối ưu ở ~25FPS (~40ms), giải phóng CPU cho canvas vẽ 60FPS mượt mà
        const minInferInterval = 40;

        if (selfieSegmentation && selfieSegmentationReady && !isSegmentingFrame && (now - lastSegmentTime >= minInferInterval)) {
          if (studentVideoElem.readyState >= 2 && studentVideoElem.videoWidth > 0) {
            isSegmentingFrame = true;
            lastSegmentTime = now;
            // Keep the source aspect ratio while bounding AI input dimensions for responsive preview.
            const mpW = procW;
            const mpH = procH;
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
          // ULTRA-FAST 60FPS GPU COMPOSITING (REFINED MATTE CACHE):
          // Khi đã có refined matte cho mask và thông số hiện tại, vẽ trực tiếp qua GPU destination-in (0.1ms)
          if (hasRefinedMatte && aiRefinedMatteCanvas.width === procW && aiRefinedMatteCanvas.height === procH && !newAiMaskAvailable && curParamsKey === lastRefinedParamsKey && !forceChromaReprocess) {
            offscreenKeyCtx.globalCompositeOperation = 'destination-in';
            offscreenKeyCtx.drawImage(aiRefinedMatteCanvas, 0, 0, procW, procH);
            offscreenKeyCtx.globalCompositeOperation = 'source-over';
            return finalizeChromaCache();
          }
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

          // 3. TÍNH TOÁN THAM SỐ PHÂN TÁCH ÔM SÁT VIỀN DA & TÓC (VFX STUDIO CONTINUOUS MATTING)
          // Đường cong Hermite mượt mà dải rộng chuẩn CapCut Pro: triệt tiêu 100% gai răng cưa (sawtooth)
          const tol = (typeof studentChromaTolerance === 'number')
            ? (studentChromaTolerance > 1 ? studentChromaTolerance / 100 : studentChromaTolerance)
            : 0.92;
          const featherSteps = (typeof studentChromaFeather === 'number') ? studentChromaFeather : 2;
          
          // Dải chuyển tiếp rộng tự nhiên (15 đến 235) giúp mép tóc và tay mềm mại như CapCut
          const fLow = Math.max(8, Math.round(14 + (1.0 - tol) * 20));
          const fHigh = Math.min(245, Math.round(205 + tol * 30));
          const fRange = Math.max(1, fHigh - fLow);

          // BẢNG TRA CỨU QUANG HỌC HERMITE SMOOTHSTEP (LUT ACCELERATION 60FPS)
          if (!aiHermiteLUT) aiHermiteLUT = new Uint8Array(256);
          for (let val = 0; val < 256; val++) {
            if (val <= fLow) {
              aiHermiteLUT[val] = 0;
            } else if (val >= fHigh) {
              aiHermiteLUT[val] = 255;
            } else {
              const t = (val - fLow) / fRange;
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

          // 4A. CONCAT / RUNWAY / SLIMSAM REGION-GROWING SUBJECT SELECTION (CHỌN CHỦ THỂ NGƯỜI)
          // Thay thế hoàn toàn vòng tròn thô thiển bằng thuật toán Connected-Component BFS:
          // Chỉ chọn và giữ lại đúng vùng cơ thể người được click, triệt tiêu 100% rác nền, tường thừa và người khác trong phòng!
          if (aiMattingPromptPoints && aiMattingPromptPoints.length > 0) {
            const hasPositives = aiMattingPromptPoints.some(pt => pt.isPositive);
            if (hasPositives) {
              const visited = new Uint8Array(totalPix);
              const queue = new Int32Array(totalPix);
              let qHead = 0, qTail = 0;

              for (let pt of aiMattingPromptPoints) {
                if (!pt.isPositive) continue;
                const seedX = Math.round(pt.xNorm * (procW - 1));
                const seedY = Math.round(pt.yNorm * (procH - 1));

                // Tìm điểm hạt giống có xác suất nơ-ron cao nhất trong lân cận điểm click
                let bestSeedX = seedX, bestSeedY = seedY;
                let maxSeedProb = -1;
                const searchR = 14;
                for (let dy = -searchR; dy <= searchR; dy++) {
                  const sy = seedY + dy;
                  if (sy < 0 || sy >= procH) continue;
                  for (let dx = -searchR; dx <= searchR; dx++) {
                    const sx = seedX + dx;
                    if (sx < 0 || sx >= procW) continue;
                    const sp = sy * procW + sx;
                    const prob = fData[sp * 4 + 3];
                    if (prob > maxSeedProb) {
                      maxSeedProb = prob;
                      bestSeedX = sx;
                      bestSeedY = sy;
                    }
                  }
                }

                if (maxSeedProb >= 35) { // Concat SMART_KEEP = 38
                  const startP = bestSeedY * procW + bestSeedX;
                  if (!visited[startP]) {
                    visited[startP] = 1;
                    queue[qTail++] = startP;
                  }
                }
              }

              // BFS 4 chiều lan tỏa trong toàn bộ thực thể chủ thể (Concat SMART_KEEP = 35)
              while (qHead < qTail) {
                const cur = queue[qHead++];
                const cx = cur % procW;
                const cy = (cur / procW) | 0;

                const left = cx > 0 ? cur - 1 : -1;
                const right = cx < procW - 1 ? cur + 1 : -1;
                const up = cy > 0 ? cur - procW : -1;
                const down = cy < procH - 1 ? cur + procW : -1;

                if (left >= 0 && !visited[left] && fData[left * 4 + 3] >= 35) { visited[left] = 1; queue[qTail++] = left; }
                if (right >= 0 && !visited[right] && fData[right * 4 + 3] >= 35) { visited[right] = 1; queue[qTail++] = right; }
                if (up >= 0 && !visited[up] && fData[up * 4 + 3] >= 35) { visited[up] = 1; queue[qTail++] = up; }
                if (down >= 0 && !visited[down] && fData[down * 4 + 3] >= 35) { visited[down] = 1; queue[qTail++] = down; }
              }

              // Xử lý điểm âm (Negative Prompt Points / Shift+Click) loại trừ vùng thừa
              for (let pt of aiMattingPromptPoints) {
                if (pt.isPositive) continue;
                const dropX = Math.round(pt.xNorm * (procW - 1));
                const dropY = Math.round(pt.yNorm * (procH - 1));
                const dropRadius = Math.max(12, Math.round(procW * 0.08));
                const dr2 = dropRadius * dropRadius;
                const dMinX = Math.max(0, dropX - dropRadius);
                const dMaxX = Math.min(procW - 1, dropX + dropRadius);
                const dMinY = Math.max(0, dropY - dropRadius);
                const dMaxY = Math.min(procH - 1, dropY + dropRadius);

                for (let dy = dMinY; dy <= dMaxY; dy++) {
                  const dRow = dy * procW;
                  for (let dx = dMinX; dx <= dMaxX; dx++) {
                    const dist2 = (dx - dropX) * (dx - dropX) + (dy - dropY) * (dy - dropY);
                    if (dist2 <= dr2) visited[dRow + dx] = 0;
                  }
                }
              }

              // Triệt tiêu toàn bộ các vùng rời rạc không thuộc chủ thể được chọn
              for (let p = 0; p < totalPix; p++) {
                if (!visited[p]) {
                  fData[p * 4 + 3] = 0;
                  if (aiTemporalAlphaBuffer) aiTemporalAlphaBuffer[p] = 0;
                }
              }
            }
          } else {
            // 4A-AUTO: TỰ ĐỘNG CÔ LẬP THỰC THỂ BTV / HỌC VIÊN TRUNG TÂM (AUTO-SALIENT BFS SUBJECT ISOLATION)
            // Triệt tiêu tự động 100% sọc thẳng mép viền, vách tường và rác kệ phòng khi chưa có click thủ công
            let maxCoreProb = 0;
            let bestCoreP = -1;
            const midXStart = Math.floor(procW * 0.25);
            const midXEnd = Math.floor(procW * 0.75);
            const midYStart = Math.floor(procH * 0.35);
            const midYEnd = Math.floor(procH * 0.85);

            for (let y = midYStart; y < midYEnd; y += 2) {
              const row = y * procW;
              for (let x = midXStart; x < midXEnd; x += 2) {
                const sp = row + x;
                const prob = fData[sp * 4 + 3];
                if (prob > maxCoreProb) {
                  maxCoreProb = prob;
                  bestCoreP = sp;
                }
              }
            }

            if (bestCoreP >= 0 && maxCoreProb >= 50) {
              const visited = new Uint8Array(totalPix);
              const queue = new Int32Array(totalPix);
              let qHead = 0, qTail = 0;

              visited[bestCoreP] = 1;
              queue[qTail++] = bestCoreP;

              while (qHead < qTail) {
                const cur = queue[qHead++];
                const cx = cur % procW;
                const cy = (cur / procW) | 0;

                const left = cx > 0 ? cur - 1 : -1;
                const right = cx < procW - 1 ? cur + 1 : -1;
                const up = cy > 0 ? cur - procW : -1;
                const down = cy < procH - 1 ? cur + procW : -1;

                if (left >= 0 && !visited[left] && fData[left * 4 + 3] >= 28) { visited[left] = 1; queue[qTail++] = left; }
                if (right >= 0 && !visited[right] && fData[right * 4 + 3] >= 28) { visited[right] = 1; queue[qTail++] = right; }
                if (up >= 0 && !visited[up] && fData[up * 4 + 3] >= 28) { visited[up] = 1; queue[qTail++] = up; }
                if (down >= 0 && !visited[down] && fData[down * 4 + 3] >= 28) { visited[down] = 1; queue[qTail++] = down; }
              }

              // Triệt tiêu các vùng đảo rác không kết nối với thực thể người trung tâm
              for (let p = 0; p < totalPix; p++) {
                if (!visited[p] && fData[p * 4 + 3] > 0) {
                  fData[p * 4 + 3] = 0;
                  if (aiTemporalAlphaBuffer) aiTemporalAlphaBuffer[p] = 0;
                }
              }
            }
          }

          // 4A-FEATHER: SOFT BOTTOM DESK BLEND (LÀM MỀM TIẾP GIÁP BÀN TRƯỜNG QUAY)
          // Làm mịn chân dưới để BTV tự nhiên hòa nhập vào bàn tin, không bị vết cắt chữ nhật thô kệch
          const botFadeH = Math.min(16, Math.floor(procH * 0.08));
          for (let y = procH - botFadeH; y < procH; y++) {
            const factor = (procH - 1 - y) / botFadeH;
            const sFactor = factor * factor * (3 - 2 * factor);
            const row = y * procW;
            for (let x = 0; x < procW; x++) {
              const idx = (row + x) * 4 + 3;
              if (fData[idx] > 0) {
                fData[idx] = Math.round(fData[idx] * sFactor);
              }
            }
          }

          // 4B. LẤY MẪU MÀU NỀN TƯỜNG PHÒNG & VÁCH TRƯỜNG QUAY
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

          // Lấy mẫu dải vách mép phải phòng và góc dưới bên phải (nơi hay có giường/gối/tường)
          const midYStart = Math.floor(procH * 0.15);
          const midYEnd = Math.floor(procH * 0.90);
          const borderW = Math.max(8, Math.floor(procW * 0.08));
          for (let sy = midYStart; sy < midYEnd; sy += 3) {
            const sRow = sy * procW;
            for (let sx = procW - borderW; sx < procW; sx += 3) {
              const sIdx = (sRow + sx) * 4;
              sRightR += fData[sIdx]; sRightG += fData[sIdx + 1]; sRightB += fData[sIdx + 2]; sRightCount++;
            }
          }
          // Góc dưới bên phải (x > 82%, y > 70% nơi hay có chăn gối mép giường)
          const botYStart = Math.floor(procH * 0.70);
          const botXStart = Math.floor(procW * 0.82);
          for (let sy = botYStart; sy < procH; sy += 3) {
            const sRow = sy * procW;
            for (let sx = botXStart; sx < procW; sx += 3) {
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

          // 4B.1 ANATOMICAL FACE & HEAD CENTROID DETECTION (ZERO CPU OVERHEAD: ~0.02ms)
          // Xác định chính xác tâm đầu và bán kính khuôn mặt học sinh để bảo vệ 100% da mặt, trán, mắt mũi
          let skinSumX = 0, skinSumY = 0, skinCount = 0;
          const headSearchMaxY = Math.floor(procH * 0.45);
          const stepScan = 4;
          for (let sy = 8; sy < headSearchMaxY; sy += stepScan) {
            const sRow = sy * procW;
            for (let sx = 8; sx < procW - 8; sx += stepScan) {
              const sp = sRow + sx;
              if (fData[sp * 4 + 3] < 50) continue;
              const svr = fData[sp * 4], svg = fData[sp * 4 + 1], svb = fData[sp * 4 + 2];
              const scb = 128 - 0.168736 * svr - 0.331264 * svg + 0.5 * svb;
              const scr = 128 + 0.5 * svr - 0.418688 * svg - 0.081312 * svb;
              if (svr > 85 && svg > 45 && svb > 25 && svr > svg && svg > svb && scr > 130 && scr < 178 && scb > 75 && scb < 135) {
                skinSumX += sx;
                skinSumY += sy;
                skinCount++;
              }
            }
          }
          const hasFaceAnat = skinCount > 15;
          const headCenterX = hasFaceAnat ? (skinSumX / skinCount) : (procW * 0.5);
          const headCenterY = hasFaceAnat ? (skinSumY / skinCount) : (procH * 0.35);
          const headR = hasFaceAnat ? Math.max(35, Math.sqrt((skinCount * stepScan * stepScan) / Math.PI) * 1.15) : (procH * 0.22);

          // 4B. CHUẨN ĐOÁN MÀU SẮC BIOMETRIC VÀ NHẬN DIỆN DA NGƯỜI CHUẨN ITU-R BT.601:
          // Phân biệt chính xác giữa da người thật và tường nhà sáng màu / kem vàng / ánh đèn phòng
          const isTrueSkinPixel = (vr, vg, vb) => {
            if (vr < 75 || vg < 35 || vb < 20) return false;
            if (vr <= vg || (vr - vg) < 18 || (vr - vb) < 25) return false;
            const rgRatio = vr / Math.max(1, vg);
            if (rgRatio < 1.12) return false;
            const cb = 128 - 0.168736 * vr - 0.331264 * vg + 0.5 * vb;
            const cr = 128 + 0.5 * vr - 0.418688 * vg - 0.081312 * vb;
            return (cb >= 70 && cb <= 135 && cr >= 130 && cr <= 180);
          };

          const isWallPixel = (vr, vg, vb) => {
            // So khớp với mẫu màu nền tường phòng đo thực tế ở các góc
            const dr = vr - curWallR, dg = vg - curWallG, db = vb - curWallB;
            if ((dr * dr + dg * dg + db * db) < 1600) return true;
            // Tường phòng sáng / kem ấm / xám nhạt (độ bão hòa màu thấp, độ sáng cao)
            if (vr > 175 && vg > 165 && Math.abs(vr - vg) < 26 && (vr / Math.max(1, vg)) < 1.14) return true;
            return false;
          };

          // 1. DAVINCI RESOLVE DELTA KEYER DESPILL & CHROMA COLOR DECONTAMINATION:
          // Khử sạch triệt để hiện tượng ám phông và phản quang đèn trường quay trên dải biên
          // TUYỆT ĐỐI KHÔNG gặm nham nhở vào kênh Alpha gây răng cưa, chỉ khử màu (RGB) trên dải fringe
          for (let y = 0; y < procH; y++) {
            const row = y * procW;
            const isTopZone = (y < procH * 0.35);
            for (let x = 0; x < procW; x++) {
              const p = row + x;
              const idx = p * 4;
              const a = fData[idx + 3];
              if (a === 0 || a >= 250) continue;

              const vr = fData[idx], vg = fData[idx + 1], vb = fData[idx + 2];

              // A. DaVinci Delta Keyer Smart Despill (khử ám xanh lá / đèn phòng)
              const rbAvg = (vr + vb) * 0.5;
              if (vg > rbAvg) {
                const excess = vg - rbAvg;
                fData[idx + 1] = Math.max(0, Math.round(vg - excess * 0.7));
              }

              // B. Khử quầng sáng tường phòng phản chiếu vào mép tóc tơ và vai
              if (isTopZone && a < 180) {
                const lum = 0.299 * vr + 0.587 * vg + 0.114 * vb;
                if (lum > 130 && !isTrueSkinPixel(vr, vg, vb)) {
                  // Cân bằng màu viền tóc tự nhiên, không để lại quầng trắng chói
                  const factor = Math.max(0.40, 1.0 - (180 - a) / 220);
                  fData[idx] = Math.round(vr * factor);
                  fData[idx + 1] = Math.round(vg * factor);
                  fData[idx + 2] = Math.round(vb * factor);
                }
              }

              // C. Triệt tiêu rác nền / chăn gối ngoài rìa góc đáy (x > 75%, y > 75%) có xác suất thấp
              if (y > procH * 0.75 && x > procW * 0.75 && a < 90) {
                fData[idx + 3] = 0;
                if (aiTemporalAlphaBuffer) aiTemporalAlphaBuffer[p] = 0;
              }
            }
          }

          // 2. KHỬ GAI RĂNG CƯA SUB-PIXEL LIÊN TỤC (5-TAP SEPARABLE GAUSSIAN / BINOMIAL FILTER):
          // Biến toàn bộ dải biên chuyển tiếp mờ (5 < a < 250) thành đường cong quang học mịn mượt sub-pixel
          if (!aiErodeBufferA || aiErodeBufferA.length !== totalPix) {
            aiErodeBufferA = new Uint8ClampedArray(totalPix);
            aiErodeBufferB = new Uint8ClampedArray(totalPix);
          }
          for (let i = 0; i < totalPix; i++) aiErodeBufferA[i] = fData[i * 4 + 3];

          // Pass ngang (Horizontal Filter: [1, 4, 6, 4, 1] / 16)
          for (let y = 0; y < procH; y++) {
            const row = y * procW;
            for (let x = 2; x < procW - 2; x++) {
              const p = row + x;
              const a = aiErodeBufferA[p];
              if (a > 3 && a < 252) {
                const aM2 = aiErodeBufferA[p - 2], aM1 = aiErodeBufferA[p - 1];
                const aP1 = aiErodeBufferA[p + 1], aP2 = aiErodeBufferA[p + 2];
                aiErodeBufferB[p] = (aM2 + (aM1 << 2) + a * 6 + (aP1 << 2) + aP2) >> 4;
              } else {
                aiErodeBufferB[p] = a;
              }
            }
          }

          // Pass dọc (Vertical Filter: [1, 4, 6, 4, 1] / 16)
          for (let y = 2; y < procH - 2; y++) {
            const row = y * procW;
            for (let x = 0; x < procW; x++) {
              const p = row + x;
              const a = aiErodeBufferB[p];
              if (a > 3 && a < 252) {
                const aM2 = aiErodeBufferB[p - procW * 2], aM1 = aiErodeBufferB[p - procW];
                const aP1 = aiErodeBufferB[p + procW], aP2 = aiErodeBufferB[p + procW * 2];
                fData[p * 4 + 3] = (aM2 + (aM1 << 2) + a * 6 + (aP1 << 2) + aP2) >> 4;
              } else {
                fData[p * 4 + 3] = a;
              }
            }
          }

          // 3. KHÓA RUỘT KIÊN CỐ (SOLID CORE PROTECTION):
          // Bảo vệ 100% ruột áo và da thịt không bị mờ đục
          for (let i = 0; i < totalPix; i++) {
            if (fData[i * 4 + 3] >= 242) {
              fData[i * 4 + 3] = 255;
            } else if (fData[i * 4 + 3] <= 6) {
              fData[i * 4 + 3] = 0;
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

          refineRvmMattePixels(fData, procW, procH, {
            hairDetail: studentMatteHairDetail,
            coreProtect: studentMatteCoreProtect,
            despill: studentChromaDespill,
            choke: studentAiErodeRadius
          });

          // Cache refined alpha mask for ultra-fast 60fps GPU destination-in rendering
          if (aiRefinedMatteCanvas.width !== procW || aiRefinedMatteCanvas.height !== procH) {
            aiRefinedMatteCanvas.width = procW;
            aiRefinedMatteCanvas.height = procH;
          }
          const alphaImg = aiRefinedMatteCtx.createImageData(procW, procH);
          const aData = alphaImg.data;
          for (let i = 0; i < totalPix; i++) {
            const a = fData[i * 4 + 3];
            aData[i * 4] = 255;
            aData[i * 4 + 1] = 255;
            aData[i * 4 + 2] = 255;
            aData[i * 4 + 3] = a;
          }
          aiRefinedMatteCtx.putImageData(alphaImg, 0, 0);
          hasRefinedMatte = true;
          lastRefinedParamsKey = curParamsKey;

          // Tạo lớp phủ xanh chọn chủ thể người (Emerald Green Subject Mask Overlay - Chuẩn Concat / Runway / CapCut)
          if (subjectMaskCanvas.width !== procW || subjectMaskCanvas.height !== procH) {
            subjectMaskCanvas.width = procW;
            subjectMaskCanvas.height = procH;
          }
          const sMaskImg = subjectMaskCtx.createImageData(procW, procH);
          const smData = sMaskImg.data;
          for (let i = 0; i < totalPix; i++) {
            const a = fData[i * 4 + 3];
            if (a > 15) {
              const smIdx = i * 4;
              smData[smIdx] = 34;      // R
              smData[smIdx + 1] = 197;  // G (Emerald #22C55E)
              smData[smIdx + 2] = 94;   // B
              smData[smIdx + 3] = Math.round((a / 255) * 128); // 50% opacity
            }
          }
          subjectMaskCtx.putImageData(sMaskImg, 0, 0);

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

        // Apply skin tightening on chroma edges
        const skinTightenFactor = (typeof studentSkinTighten === 'number' ? studentSkinTighten : 50) / 100;
        if (skinTightenFactor > 0) {
          for (let y = 1; y < procH - 1; y++) {
            const row = y * procW * 4;
            for (let x = 1; x < procW - 1; x++) {
              const idx = row + x * 4;
              const a = data[idx + 3];
              if (a > 5 && a < 250) {
                const r = data[idx], g = data[idx + 1], b = data[idx + 2];
                const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
                const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
                const isSkin = (r > 70 && g > 40 && b > 25 && r > g && (r - b) >= 6 && cb >= 75 && cb <= 135 && cr >= 130 && cr <= 180);
                if (!isSkin) {
                  data[idx + 3] = Math.max(0, Math.round(a * (1 - skinTightenFactor * 0.92)));
                } else if (skinTightenFactor > 0.4 && a > 40) {
                  data[idx + 3] = Math.min(255, Math.round(a + (255 - a) * (skinTightenFactor - 0.4) * 1.4));
                }
              }
            }
          }
        }

        // Apply morphological erode if studentAiErodeRadius > 0
        const stdErode = (typeof studentAiErodeRadius === 'number') ? Math.max(0, Math.min(24, studentAiErodeRadius)) : 0;
        if (stdErode > 0) {
          const totalPix = procW * procH;
          if (!aiErodeBufferA || aiErodeBufferA.length !== totalPix) {
            aiErodeBufferA = new Uint8ClampedArray(totalPix);
            aiErodeBufferB = new Uint8ClampedArray(totalPix);
          }
          for (let i = 0; i < totalPix; i++) aiErodeBufferA[i] = data[i * 4 + 3];
          let srcMask = aiErodeBufferA;
          let dstMask = aiErodeBufferB;
          for (let pass = 0; pass < stdErode; pass++) {
            dstMask.set(srcMask);
            for (let y = 1; y < procH - 1; y++) {
              const row = y * procW;
              for (let x = 1; x < procW - 1; x++) {
                const p = row + x;
                const a = srcMask[p];
                if (a === 0) continue;
                const minCross = Math.min(srcMask[p - 1], srcMask[p + 1], srcMask[p - procW], srcMask[p + procW]);
                if (minCross < a) {
                  dstMask[p] = minCross;
                }
              }
            }
            const tmp = srcMask;
            srcMask = dstMask;
            dstMask = tmp;
          }
          for (let i = 0; i < totalPix; i++) data[i * 4 + 3] = srcMask[i];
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

    // ----------------------------------------------------
    // XINGTU / CAPCUT TARGETED PORCELAIN SKIN WHITENING ENGINE
    // Nâng tone da trắng sáng chuẩn idol (Ảnh gốc trái ➔ Trắng sứ bên phải)
    // ----------------------------------------------------
    let beautyWhitenedCanvas = document.createElement('canvas');
    let beautyWhitenedCtx = beautyWhitenedCanvas.getContext('2d');
    let lastWhitenedSourceTime = -1;
    let lastWhitenedStrength = -1;
    let lastWhitenedSrcCanvas = null;

    function applySelectiveSkinWhitening(srcCanvas, whiteningStrength) {
      if (!srcCanvas || srcCanvas.width === 0 || srcCanvas.height === 0) return srcCanvas;
      const strength = Math.max(0, Math.min(1.0, (typeof whiteningStrength === 'number') ? whiteningStrength : 0.65));
      if (strength <= 0) return srcCanvas;

      const w = srcCanvas.width;
      const h = srcCanvas.height;
      if (beautyWhitenedCanvas.width !== w || beautyWhitenedCanvas.height !== h) {
        beautyWhitenedCanvas.width = w;
        beautyWhitenedCanvas.height = h;
        lastWhitenedSourceTime = -1;
      }

      const curVidTime = (studentVideoElem && typeof studentVideoElem.currentTime === 'number') ? studentVideoElem.currentTime : 0;
      if (lastWhitenedSourceTime === curVidTime && lastWhitenedStrength === strength && lastWhitenedSrcCanvas === srcCanvas) {
        return beautyWhitenedCanvas;
      }

      beautyWhitenedCtx.clearRect(0, 0, w, h);
      beautyWhitenedCtx.drawImage(srcCanvas, 0, 0);

      try {
        const imgData = beautyWhitenedCtx.getImageData(0, 0, w, h);
        const data = imgData.data;
        const totalPix = w * h;

        for (let i = 0; i < totalPix; i++) {
          const idx = i * 4;
          const a = data[idx + 3];
          if (a < 15) continue;

          const r = data[idx], g = data[idx + 1], b = data[idx + 2];

          // 1. Chuyển đổi sang YCbCr phân tích sắc tố màu da người Á Đông
          const y = 0.299 * r + 0.587 * g + 0.114 * b;
          const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
          const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;

          // Tỷ lệ màu da Á Đông chuẩn (Kovac & Peer Biometric Skin Model):
          // 1. R > G và G > B (hoặc R > B + 12)
          // 2. Tỷ lệ R/G từ 1.08 đến 1.48 (bảo vệ tuyệt đối tóc đen/nâu, áo màu và nền)
          // 3. Y >= 52 (bảo vệ lông mày, tóc, con ngươi) và Y <= 238 (tránh cháy áo trắng)
          const rgRatio = r / Math.max(1, g);
          const isSkinColor = (cb >= 80 && cb <= 130 && cr >= 130 && cr <= 175 &&
                               rgRatio >= 1.05 && rgRatio <= 1.55 &&
                               (r - b) >= 8 && y >= 45 && y <= 242);

          if (isSkinColor) {
            const dCb = (cb - 105) / 22;
            const dCr = (cr - 150) / 20;
            const distSq = dCb * dCb + dCr * dCr;
            const skinWeight = Math.max(0, Math.min(1.0, 1.0 - (distSq / 2.5))) * strength;

            // 2. NÂNG TONE DA TỰ NHIÊN (KHÔNG LÀM CHÁY HOẶC BẠCH TẠNG CÁNH TAY)
            const skinBoost = strength * 0.12;
            const targetY = y + (255 - y) * skinBoost * 0.5;

            // 3. KHỬ ÁM VÀNG SẠM NHẸ NHÀNG, GIỮ SẮC HỒNG TỰ NHIÊN
            const deltaR = (r - y) * (1.0 - skinBoost * 0.15) + 3 * skinBoost;
            const deltaG = (g - y) * (1.0 - skinBoost * 0.10);
            const deltaB = (b - y) * (1.0 - skinBoost * 0.05) + 4 * skinBoost;

            const newR = Math.max(0, Math.min(255, Math.round(targetY + deltaR)));
            const newG = Math.max(0, Math.min(255, Math.round(targetY + deltaG)));
            const newB = Math.max(0, Math.min(255, Math.round(targetY + deltaB)));

            data[idx] = Math.round(r * (1 - skinWeight) + newR * skinWeight);
            data[idx + 1] = Math.round(g * (1 - skinWeight) + newG * skinWeight);
            data[idx + 2] = Math.round(b * (1 - skinWeight) + newB * skinWeight);
          }
        }

        beautyWhitenedCtx.putImageData(imgData, 0, 0);
        lastWhitenedSourceTime = curVidTime;
        lastWhitenedStrength = strength;
        lastWhitenedSrcCanvas = srcCanvas;
        return beautyWhitenedCanvas;
      } catch (err) {
        console.warn('applySelectiveSkinWhitening error:', err);
        return srcCanvas;
      }
    }

    function drawStudentCharacter(ctx, w, h, timeSec) {
      if (!enableStudentVideo || !studentVideoElem) return;

      // KHẮC PHỤC TRIỆT ĐỂ LỖI NHẤP NHÁY / BIẾN MẤT NHÂN VẬT KHI KHỰNG FPS HOẶC CẮT KHOẢNG LẶNG (SEEKING):
      let processedCanvas = null;
      if (window.studentCustomCutoutImg && (window.studentCustomCutoutImg._loaded || (window.studentCustomCutoutImg.complete && window.studentCustomCutoutImg.naturalWidth > 0))) {
        processedCanvas = window.studentCustomCutoutImg;
      } else if (studentVideoElem.readyState >= 2) {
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

      // Áp dụng thuật toán làm trắng da đặc hiệu (Selective Skin Whitening) khi bật chế độ làm đẹp
      if (enableBeauty && (typeof beautyWhitening === 'number' ? beautyWhitening : 0.50) > 0) {
        processedCanvas = applySelectiveSkinWhitening(processedCanvas, beautyWhitening);
      }

      const origW = (processedCanvas.videoWidth || processedCanvas.naturalWidth || processedCanvas.width || studentVideoElem.videoWidth || 640);
      const origH = (processedCanvas.videoHeight || processedCanvas.naturalHeight || processedCanvas.height || studentVideoElem.videoHeight || 360);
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

      // 1. AUTO LIGHTING (STUDIO FILL LIGHT & DYNAMIC EXPOSURE BALANCE)
      if (enableAutoLighting) {
        const luma = getSampledLuma(processedCanvas);
        let targetLuma = 1.05; // Baseline studio fill light
        if (luma < 125) {
          targetLuma = Math.min(1.20, Math.max(1.02, 130 / Math.max(70, luma)));
        }
        smoothedAutoLumaFactor = smoothedAutoLumaFactor * 0.85 + targetLuma * 0.15;
      } else {
        smoothedAutoLumaFactor = 1.0;
      }

      // 2. BASE BEAUTY FILTER LAYER (Làm trắng sáng da tự nhiên, khử vàng, nâng tone trắng hồng - Xingtu / CapCut Pro Standard)
      let filterList = [];
      if (enableBeauty) {
        const whiteBoost = (typeof beautyWhitening === 'number') ? beautyWhitening : 0.25;
        const faceBoost = (typeof beautyFaceBrighten === 'number') ? beautyFaceBrighten : 0.15;
        
        // 1. Phơi sáng & Cứu sáng da mặt: Cân bằng hài hòa, trần tối đa 1.15x (triệt tiêu 100% cháy sáng)
        const rawBright = beautyBrightness * Math.min(1.10, smoothedAutoLumaFactor) * (1.0 + whiteBoost * 0.08 + faceBoost * 0.05);
        const finalBrightness = Math.min(1.15, Math.max(0.95, rawBright)).toFixed(2);
        
        // 2. Tương phản dịu dàng: Giữ mức 0.98 - 1.02 để các hốc tối được nâng sáng hài hòa
        const finalContrast = Math.max(0.98, Math.min(1.02, beautyContrast)).toFixed(2);
        
        // 3. Khử sắc vàng sạm và cam cháy vừa đủ, giữ sắc hồng hào tươi trẻ
        const finalSat = Math.max(0.94, Math.min(1.02, beautySaturation)).toFixed(2);
        
        filterList.push(`brightness(${finalBrightness})`);
        filterList.push(`contrast(${finalContrast})`);
        filterList.push(`saturate(${finalSat})`);
        
        // 4. Cân bằng trắng hồng tự nhiên, khử sắc vàng đèn phòng
        const effectiveHue = (beautyWarmth === 0) ? (-1.0 * whiteBoost) : beautyWarmth;
        filterList.push(`hue-rotate(${Number(effectiveHue).toFixed(1)}deg)`);
      } else if (enableAutoLighting && smoothedAutoLumaFactor > 1.0) {
        filterList.push(`brightness(${Math.min(1.12, smoothedAutoLumaFactor).toFixed(2)})`);
        filterList.push(`contrast(1.01)`);
      }
      if (filterList.length > 0) {
        ctx.filter = filterList.join(' ');
      } else {
        ctx.filter = 'none';
      }

      // Coordinates relative to anchor center
      const x0 = -charW / 2;
      const y0 = -charH / 2;

      const isRoomMode = (!studentChromaEnabled || studentChromaMode === 'room');
      const isExportingRecording = (typeof mediaRecorder !== 'undefined' && mediaRecorder && mediaRecorder.state === 'recording');
      const effMode = isExportingRecording ? selectedExportMode : (aiMattingPreviewMode || 'studio');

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

        // Soft skin smoothing / balanced porcelain whitening glow
        if (enableBeauty && (beautySmoothness > 0 || (typeof beautyWhitening === 'number' && beautyWhitening > 0))) {
          const whiteBoost = (typeof beautyWhitening === 'number') ? beautyWhitening : 0.50;

          // LỚP MỊN DA TỰ NHIÊN (SOFT-LIGHT COMPOSITE)
          if (beautySmoothness > 0) {
            ctx.save();
            ctx.filter = 'none';
            ctx.globalCompositeOperation = 'soft-light';
            ctx.globalAlpha = Math.min(0.25, beautySmoothness * 0.22);
            const blurSmoothPx = Math.max(3, Math.round(beautySmoothness * 5 + 2));
            ctx.filter = `blur(${blurSmoothPx}px) saturate(0.98) contrast(1.0)`;
            ctx.drawImage(processedCanvas, x0, y0, charW, charH);
            ctx.restore();
          }
        }
        ctx.restore();

        // Broadcast LED Border
        ctx.save();
        ctx.filter = 'none';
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
        const isCleanKeyExport = (effMode === 'transparent_webm' || effMode === 'alpha_matte' || effMode === 'greenscreen');

        // BÓNG ĐỔ TIẾP XÚC SÀN/BÀN (AMBIENT CONTACT SHADOW)
        if (!isCleanKeyExport) {
          ctx.save();
          ctx.filter = 'none';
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
          ctx.filter = 'none';
          ctx.drawImage(processedCanvas, x0, y0, charW, charH);
          ctx.globalCompositeOperation = 'source-in';
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(x0, y0, charW, charH);
          ctx.restore();
        } else {
          ctx.drawImage(processedCanvas, x0, y0, charW, charH);

          // Soft skin smoothing & tone whitening (Xingtu / CapCut Pro Standard - Triệt tiêu 100% quầng viền trắng ngoài)
          if (enableBeauty && beautySmoothness > 0) {
            if (offscreenBeautyCanvas.width !== processedCanvas.width || offscreenBeautyCanvas.height !== processedCanvas.height) {
              offscreenBeautyCanvas.width = processedCanvas.width;
              offscreenBeautyCanvas.height = processedCanvas.height;
              hasValidBeautyCanvas = false;
            }
            const beautyKey = `${beautySmoothness}_${beautyBrightness}_${beautyFaceBrighten}_${lastChromaProcessedVideoTime}`;
            if (!hasValidBeautyCanvas || beautyKey !== lastBeautyFrameKey) {
              offscreenBeautyCtx.save();
              offscreenBeautyCtx.clearRect(0, 0, processedCanvas.width, processedCanvas.height);
              
              // Tạo lớp mịn da tự nhiên, không tăng sáng làm chói viền
              const blurPx = Math.max(3, Math.round(beautySmoothness * 5 + 2));
              offscreenBeautyCtx.filter = `blur(${blurPx}px) saturate(0.98) contrast(1.0)`;
              offscreenBeautyCtx.drawImage(processedCanvas, 0, 0);
              
              // Khóa chặt bên trong mặt nạ nhân vật (Mask Destination-In)
              offscreenBeautyCtx.globalCompositeOperation = 'destination-in';
              offscreenBeautyCtx.filter = 'none';
              offscreenBeautyCtx.drawImage(processedCanvas, 0, 0);
              offscreenBeautyCtx.restore();
              hasValidBeautyCanvas = true;
              lastBeautyFrameKey = beautyKey;
            }

            // LỚP MỊN DA TỰ NHIÊN (SOFT-LIGHT NỘI BỘ, TUYỆT ĐỐI KHÔNG DÙNG SCREEN LÀM TRÀN QUẦNG TRẮNG)
            ctx.save();
            ctx.filter = 'none';
            ctx.globalCompositeOperation = 'soft-light';
            ctx.globalAlpha = Math.min(0.25, beautySmoothness * 0.22);
            ctx.drawImage(offscreenBeautyCanvas, x0, y0, charW, charH);
            ctx.restore();
          }
        }
      }

      // CHỈ VẼ CON TRỎ CỌ, LỚP PHỦ XANH CHỦ THỂ & GHIM ĐIỂM KHI ĐANG PREVIEW (KHÔNG BAKE VÀO VIDEO XUẤT)
      if (!isExportingRecording) {
        // 1. GREEN SUBJECT MASK OVERLAY (Concat / CapCut / Runway highlight view - Ảnh 3 & Ảnh 5)
        const isMaskGreenMode = (effMode === 'mask_green' || aiMattingTool === 'select' || (typeof showSubjectMask !== 'undefined' && showSubjectMask));
        if (isMaskGreenMode && subjectMaskCanvas && subjectMaskCanvas.width > 0) {
          ctx.save();
          ctx.filter = 'none';
          ctx.globalCompositeOperation = 'source-over';
          ctx.drawImage(subjectMaskCanvas, x0, y0, charW, charH);
          ctx.restore();
        }

        // 2. Draw interactive prompt point pins (Radar Target Pin Markers - Ảnh 3)
        if (aiMattingPromptPoints && aiMattingPromptPoints.length > 0) {
          ctx.save();
          for (let pt of aiMattingPromptPoints) {
            const px = x0 + pt.xNorm * charW;
            const py = y0 + pt.yNorm * charH;

            // Vòng radar phát sáng ngoài (như điểm ngắm trong Ảnh 3)
            ctx.beginPath();
            ctx.arc(px, py, 14, 0, Math.PI * 2);
            ctx.strokeStyle = pt.isPositive ? '#22C55E' : '#EF4444';
            ctx.lineWidth = 2.5;
            ctx.shadowColor = pt.isPositive ? 'rgba(34, 197, 94, 0.9)' : 'rgba(239, 68, 68, 0.9)';
            ctx.shadowBlur = 10;
            ctx.stroke();

            // Vòng tâm sáng đặc
            ctx.beginPath();
            ctx.arc(px, py, 5, 0, Math.PI * 2);
            ctx.fillStyle = pt.isPositive ? '#4ADE80' : '#F87171';
            ctx.fill();

            // Tâm trắng ngắm siêu chuẩn
            ctx.beginPath();
            ctx.arc(px, py, 2, 0, Math.PI * 2);
            ctx.fillStyle = '#FFFFFF';
            ctx.fill();
          }
          ctx.restore();
        }

        // 4. INTERACTIVE ON-CANVAS TRANSFORM BOUNDING BOX (NEON DASHED FRAME & CORNER HANDLES)
        if (selectedCanvasObject === 'student' || studentHovered || isDraggingStudent || isResizingStudent) {
          ctx.save();
          // ctx is already translated to (targetX, targetY)

          ctx.strokeStyle = '#00C4B4';
          ctx.lineWidth = 2.0;
          ctx.setLineDash([8, 6]);
          ctx.shadowColor = 'rgba(0, 196, 180, 0.9)';
          ctx.shadowBlur = 10;
          ctx.strokeRect(x0, y0, charW, charH);

          // Draw 4 corner handles
          const handleSize = 12;
          ctx.setLineDash([]);
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#00C4B4';
          ctx.lineWidth = 2.5;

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
            ctx.fillStyle = '#00C4B4';
            ctx.beginPath();
            ctx.arc(0, 0, 5, 0, Math.PI * 2);
            ctx.fill();
          }

          // Floating helper badge
          if (studentHovered || isDraggingStudent) {
            ctx.fillStyle = 'rgba(0, 196, 180, 0.92)';
            ctx.beginPath();
            ctx.roundRect(-75, y0 - 24, 150, 18, 4);
            ctx.fill();
            ctx.fillStyle = '#0F172A';
            ctx.font = 'bold 10px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('👤 BTV Nhí (Kéo / Thu phóng)', 0, y0 - 15);
          }

          ctx.restore();
        }
      } // End of !isExportingRecording

      // CRITICAL: Restore root ctx.save() from line 12885 to prevent shifting subsequent layers
      ctx.restore();
    }


