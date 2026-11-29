'use strict';

(function expose() {
  const size = 24;
  const maxFrames = 24;
  const palette = [null, '#172533', '#304455', '#395448', '#648764', '#9fbc79', '#774143', '#b6604d', '#e78b5b', '#ffd37a', '#fff0ad', '#ffad55', '#65a6aa', '#b6d5d1', '#a987a5', '#f2ded5'];

  function snail(phase) {
    const pixels = new Uint8Array(size * size);
    const rise = [0, 0, -1, -1, -1, 0, 0, 0][phase];
    const point = (x, y, color) => { pixels[y * size + x] = color; };
    function rect(x, y, width, height, color) {
      for (let row = y; row < y + height; row++) {
        pixels.fill(color, row * size + x, row * size + x + width);
      }
    }
    function ellipse(cx, cy, rx, ry, color) {
      for (let y = cy - ry; y <= cy + ry; y++) {
        for (let x = cx - rx; x <= cx + rx; x++) {
          if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) point(x, y, color);
        }
      }
    }

    ellipse(11, 19, 10, 3, 1);
    ellipse(11, 19, 9, 2, 3);
    ellipse(18, 17, 4, 4, 1);
    ellipse(18, 17, 3, 3, 4);
    rect(5, 19, 12, 1, 4);
    rect(15, 18, 4, 1, 5);
    rect(17, 12 + rise, 1, 4 - rise, 4);
    rect(20, 11 - rise, 1, 5 + rise, 4);
    point(16, 12 + rise, 5);
    point(20, 10 - rise, 5);
    point(20, 16, 1);
    point(21, 18, 8);
    ellipse(9, 15 + rise, 7, 6, 1);
    ellipse(9, 15 + rise, 6, 5, 6);
    ellipse(9, 14 + rise, 5, 4, 7);
    rect(7, 12 + rise, 5, 1, 8);
    rect(11, 13 + rise, 1, 3, 8);
    rect(8, 16 + rise, 3, 1, 8);
    rect(8, 14 + rise, 1, 2, 8);
    point(9, 14 + rise, 9);

    const lampY = 4 + rise;
    rect(8, lampY - 1, 2, 2, 2);
    rect(6, lampY, 6, 7, 1);
    rect(7, lampY + 1, 4, 5, 11);
    rect(8, lampY + 1, 2, 4, 9);
    point(9, lampY + 3, 10);
    rect(6, lampY + 5, 6, 1, 2);
    point(9, lampY + 6, 7);
    const sparks = [[13, 6], [14, 5], [15, 4], [16, 3], [15, 2], [13, 2], [12, 3], [12, 5]];
    const [sparkX, sparkY] = sparks[phase];
    point(sparkX, sparkY, 9);
    if (phase >= 2 && phase <= 4) point(4, 7 + rise, 8);
    return pixels;
  }

  function preset(name) {
    if (name === 'blank') return [new Uint8Array(size * size)];
    return Array.from({ length: 8 }, (_, phase) => snail(phase));
  }

  function paintLine(frame, from, to, color) {
    let [x, y] = from;
    const [endX, endY] = to;
    const dx = Math.abs(endX - x);
    const dy = -Math.abs(endY - y);
    const stepX = Math.sign(endX - x);
    const stepY = Math.sign(endY - y);
    let error = dx + dy;
    let changed = false;
    for (;;) {
      const index = y * size + x;
      changed ||= frame[index] !== color;
      frame[index] = color;
      if (x === endX && y === endY) return changed;
      const twice = 2 * error;
      if (twice >= dy) { error += dy; x += stepX; }
      if (twice <= dx) { error += dx; y += stepY; }
    }
  }

  function duration(fps) {
    return Math.round(100 / fps) * 10;
  }

  function literalCodes(pixels) {
    const bytes = [];
    let pending = 0;
    let bits = 0;
    function write(code) {
      pending |= code << bits;
      bits += 5;
      if (bits >= 8) {
        bytes.push(pending & 255);
        pending >>= 8;
        bits -= 8;
      }
    }
    // Clear before the decoder's dictionary would require six-bit codes.
    for (let i = 0; i < pixels.length; i += 14) {
      write(16);
      for (const pixel of pixels.subarray(i, i + 14)) write(pixel);
    }
    write(17);
    if (bits) bytes.push(pending);
    return bytes;
  }

  function gif(frames, fps) {
    const bytes = [];
    const ascii = (value) => bytes.push(...Array.from(value, (character) => character.charCodeAt(0)));
    const short = (value) => bytes.push(value & 255, value >> 8);
    ascii('GIF89a');
    short(size);
    short(size);
    bytes.push(0xf3, 0, 0);
    for (const color of palette) {
      const rgb = Number.parseInt((color ?? '#000000').slice(1), 16);
      bytes.push(rgb >> 16, (rgb >> 8) & 255, rgb & 255);
    }
    bytes.push(0x21, 0xff, 11);
    ascii('NETSCAPE2.0');
    bytes.push(3, 1, 0, 0, 0);
    for (const frame of frames) {
      bytes.push(0x21, 0xf9, 4, 9);
      short(duration(fps) / 10);
      bytes.push(0, 0, 0x2c, 0, 0, 0, 0);
      short(size);
      short(size);
      bytes.push(0, 4);
      const data = literalCodes(frame);
      for (let i = 0; i < data.length; i += 255) {
        const block = data.slice(i, i + 255);
        bytes.push(block.length, ...block);
      }
      bytes.push(0);
    }
    bytes.push(0x3b);
    return Uint8Array.from(bytes);
  }

  function readProject(source) {
    const data = JSON.parse(source);
    if (data?.format !== 'lantern-frames-v1' || !Number.isInteger(data.fps) || data.fps < 2 || data.fps > 16 ||
        !Array.isArray(data.frames) || data.frames.length < 1 || data.frames.length > maxFrames ||
        data.frames.some((frame) => typeof frame !== 'string' || frame.length !== size ** 2 || /[^0-9a-f]/i.test(frame))) {
      throw new Error('无效的动画工程');
    }
    return { fps: data.fps, frames: data.frames.map((frame) => Uint8Array.from(frame, (index) => Number.parseInt(index, 16))) };
  }

  function writeProject(frames, fps) {
    return JSON.stringify({ format: 'lantern-frames-v1', fps, frames: frames.map((frame) => Array.from(frame, (index) => index.toString(16)).join('')) }, null, 2);
  }

  const api = { size, maxFrames, palette, preset, paintLine, duration, gif, readProject, writeProject };
  if (typeof module !== 'undefined') module.exports = api;
  else globalThis.LanternFrames = api;
})();
