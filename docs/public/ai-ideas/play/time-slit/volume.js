(function (root) {
  'use strict';

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function dimensions(width, height, maxEdge = 448) {
    if (!(width > 0 && height > 0 && maxEdge > 0) || ![width, height, maxEdge].every(Number.isFinite)) {
      throw new RangeError('Invalid frame size');
    }
    const scale = Math.min(1, maxEdge / Math.max(width, height));
    return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
  }

  function sampling(duration, width, height) {
    if (!Number.isFinite(duration) || duration <= 0) throw new RangeError('Invalid duration');
    const totalPixels = 16900000;
    return clamp(Math.min(Math.ceil(duration * 30), Math.floor(totalPixels / (width * height))), 2, 220);
  }

  const instant = (frame, count, duration) => ((frame + .5) / count) * duration;
  const frameIndex = (phase, count) => clamp(Math.floor(phase * count), 0, count - 1);

  function linePosition(frame, count, extent, position, drift) {
    const progress = count === 1 ? 0 : frame / (count - 1) - .5;
    return Math.round(clamp(position + progress * drift, 0, 1) * (extent - 1));
  }

  function slice(volume, axis, position, drift = 0) {
    const { width, height, frames } = volume;
    const count = frames.length;
    const vertical = axis === 'vertical';
    if (!vertical && axis !== 'horizontal') throw new RangeError('Invalid axis');
    if (!count || !Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0 ||
        frames.some((data) => data.length !== width * height * 4)) throw new RangeError('Incomplete volume');
    if (!Number.isFinite(position) || !Number.isFinite(drift)) throw new RangeError('Invalid scan position');
    const outputWidth = vertical ? count : width;
    const outputHeight = vertical ? height : count;
    const pixels = new Uint8ClampedArray(outputWidth * outputHeight * 4);

    for (let i = 0; i < count; i++) {
      const frame = frames[i];
      if (vertical) {
        const x = linePosition(i, count, width, position, drift);
        for (let y = 0; y < height; y++) {
          const from = 4 * (y * width + x);
          const target = 4 * (y * count + i);
          pixels[target] = frame[from];
          pixels[target + 1] = frame[from + 1];
          pixels[target + 2] = frame[from + 2];
          pixels[target + 3] = frame[from + 3];
        }
      } else {
        const offset = linePosition(i, count, height, position, drift) * width * 4;
        pixels.set(frame.subarray(offset, offset + width * 4), i * width * 4);
      }
    }
    return { width: outputWidth, height: outputHeight, pixels };
  }

  const api = { dimensions, sampling, instant, frameIndex, linePosition, slice };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TimeSlit = api;
})(globalThis);
