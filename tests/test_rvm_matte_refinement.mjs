import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const source = fs.readFileSync(new URL('../js/rvm_matte_refinement.js', import.meta.url), 'utf8');
const browser = {};
vm.runInNewContext(source, { window: browser, Uint8Array, Uint8ClampedArray, Math, Number, TypeError });
const refineRvmMattePixels = browser.refineRvmMattePixels;

test('preserves stable opaque subject color and only despills translucent edges', () => {
  const pixels = new Uint8ClampedArray(3 * 3 * 4);
  for (let pixel = 0; pixel < 9; pixel++) {
    pixels.set([26, 255, 26, 0], pixel * 4);
  }
  for (const pixel of [1, 3, 4, 5, 7]) pixels[pixel * 4 + 3] = 250;
  pixels[0 * 4 + 3] = 128;
  const coreBefore = pixels.slice(4 * 4, 4 * 4 + 4);

  refineRvmMattePixels(pixels, 3, 3, {
    hairDetail: 100,
    coreProtect: 85,
    despill: 0.5,
    choke: 0
  });

  assert.equal(pixels[4 * 4 + 3], 255);
  assert.equal(pixels[4 * 4 + 1], coreBefore[1]);
  assert.ok(pixels[1] < 255);
  assert.equal(pixels[0 * 4 + 3], 128);
});

test('matches backend weak-alpha cutoff when hair detail is low', () => {
  const pixels = new Uint8ClampedArray([80, 80, 80, 2]);
  refineRvmMattePixels(pixels, 1, 1, {
    hairDetail: 0,
    coreProtect: 0,
    despill: 0,
    choke: 0
  });
  assert.equal(pixels[3], 0);
});

test('rejects mismatched pixel dimensions rather than silently returning a bad matte', () => {
  assert.throws(
    () => refineRvmMattePixels(new Uint8ClampedArray(4), 2, 2, {}),
    /Expected RGBA pixel data/
  );
});

test('the studio page loads the refinement before the chroma engine', () => {
  const pages = ['../Tao_Khung_Thoi_Su_Talk11.html'];

  for (const page of pages) {
    const html = fs.readFileSync(new URL(page, import.meta.url), 'utf8');
    const refinementIndex = html.indexOf('js/rvm_matte_refinement.js');
    const chromaIndex = html.indexOf('js/chroma.js');
    assert.ok(refinementIndex >= 0, `${page} must load the RVM refinement`);
    assert.ok(chromaIndex > refinementIndex, `${page} must load refinement before chroma`);
  }
});
