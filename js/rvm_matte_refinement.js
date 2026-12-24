(function (root) {
  let sourceAlphaBuffer = new Uint8Array(0);

  function normalizeStrength(value, fallback) {
    let strength = Number(value);
    if (!Number.isFinite(strength)) strength = fallback;
    if (strength > 1) strength /= 100;
    return Math.max(0, Math.min(1, strength));
  }

  function refineRvmMattePixels(pixelData, width, height, options) {
    if (!(pixelData instanceof Uint8ClampedArray) ||
        !Number.isInteger(width) || !Number.isInteger(height) ||
        width < 1 || height < 1 || pixelData.length !== width * height * 4) {
      throw new TypeError('Expected RGBA pixel data matching the supplied dimensions.');
    }

    const settings = options || {};
    const hairDetail = normalizeStrength(settings.hairDetail, 0.75);
    const coreProtect = normalizeStrength(settings.coreProtect, 0.85);
    const despill = normalizeStrength(settings.despill, 0.5);
    const chokeValue = Number(settings.choke);
    const choke = Number.isFinite(chokeValue) ? Math.max(0, Math.min(4, chokeValue)) : 0;
    const bgThreshold = 0.015 * (1 - 0.9 * hairDetail) + 0.001 * choke;
    const coreThreshold = Math.max(0.92, 0.985 - (1 - coreProtect) * 0.05);
    if (sourceAlphaBuffer.length !== width * height) {
      sourceAlphaBuffer = new Uint8Array(width * height);
    }
    const sourceAlpha = sourceAlphaBuffer;

    for (let pixel = 0; pixel < sourceAlpha.length; pixel++) {
      const index = pixel * 4;
      const alpha = pixelData[index + 3];
      sourceAlpha[pixel] = alpha;
      if (alpha / 255 <= bgThreshold) pixelData[index + 3] = 0;
    }

    if (coreProtect > 0) {
      const coreByteThreshold = coreThreshold * 255;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const pixel = y * width + x;
          if (sourceAlpha[pixel] < coreByteThreshold) continue;

          const hasStableCross =
            (x === 0 || sourceAlpha[pixel - 1] >= coreByteThreshold) &&
            (x === width - 1 || sourceAlpha[pixel + 1] >= coreByteThreshold) &&
            (y === 0 || sourceAlpha[pixel - width] >= coreByteThreshold) &&
            (y === height - 1 || sourceAlpha[pixel + width] >= coreByteThreshold);
          if (hasStableCross) pixelData[pixel * 4 + 3] = 255;
        }
      }
    }

    if (despill > 0) {
      for (let pixel = 0; pixel < sourceAlpha.length; pixel++) {
        const index = pixel * 4;
        const alpha = pixelData[index + 3] / 255;
        const edgeWeight = 4 * alpha * (1 - alpha);
        if (edgeWeight <= 0) continue;

        const red = pixelData[index];
        const green = pixelData[index + 1];
        const blue = pixelData[index + 2];
        const excessGreen = Math.max(0, green - (red + blue) * 0.5);
        pixelData[index + 1] = Math.round(green - excessGreen * despill * edgeWeight);
      }
    }

    return pixelData;
  }

  root.refineRvmMattePixels = refineRvmMattePixels;
})(typeof window !== 'undefined' ? window : globalThis);
