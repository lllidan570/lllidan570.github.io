(function (root) {
  'use strict';

  const WIDTH = 960;
  const HEIGHT = 450;
  const SLIT = 5;
  const MM_PER_PIXEL = .24;
  const COUNT = 6;
  const mod = (value, cycle) => ((value % cycle) + cycle) % cycle;

  function maskSpans(width, slit, count, phase) {
    const pitch = slit * count;
    const skip = mod(phase, pitch);
    const spans = [];
    for (let x = skip - pitch; x < width; x += pitch) {
      const left = Math.max(0, x + slit);
      const right = Math.min(width, x + pitch);
      if (right > left) spans.push([left, right - left]);
    }
    return spans;
  }

  function encode(frames, width, height, slit = SLIT) {
    if (frames.length < 2 || frames.length > 8 || !Number.isInteger(slit) || slit < 1 ||
        !Number.isInteger(width) || width < slit * frames.length || !Number.isInteger(height) || height < 1 ||
        frames.some((pixels) => pixels.length !== 4 * width * height)) throw new RangeError('Invalid set of frames');

    const pixels = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      let band = 0;
      for (let x = 0; x < width; x += slit, band++) {
        const cursor = (y * width + x) * 4;
        const next = (y * width + Math.min(width, x + slit)) * 4;
        pixels.set(frames[band % frames.length].subarray(cursor, next), cursor);
      }
    }
    return pixels;
  }

  const frameAt = (phase, count, slit = SLIT) => mod(Math.floor(phase / slit + .5), count);
  const api = { WIDTH, HEIGHT, SLIT, MM_PER_PIXEL, COUNT, mod, maskSpans, encode, frameAt };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.StripCinema = api;
})(globalThis);
