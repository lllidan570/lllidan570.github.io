(function (root) {
  'use strict';

  const width = 1920;
  const height = 1312;
  const sampleX = 96;
  const samplesAcross = 1728;
  const rowTop = 161;
  const rowPitch = 34;
  const trackHeight = 24;
  const rows = 32;
  const headerX = 192;
  const headerPitch = 24;
  const headerRows = [86, 117];
  const marks = [[46, 42], [1874, 42], [1874, 1275], [46, 1275]];
  const modes = Object.freeze({
    screen: Object.freeze({ id: 0, rate: 8000, repeat: 1, capacity: samplesAcross * rows }),
    paper: Object.freeze({ id: 1, rate: 4000, repeat: 2, capacity: samplesAcross * rows / 2 }),
  });
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function checksum(bytes) {
    let state = 0xffff;
    for (const byte of bytes) {
      state ^= byte << 8;
      for (let i = 0; i < 8; i++) state = ((state & 0x8000 ? (state << 1) ^ 0x1021 : state << 1) & 0xffff);
    }
    return state;
  }

  function metadata(length, mode) {
    const bytes = Uint8Array.from([0x50, 0x53, 1, mode.id, length >> 8, length & 255]);
    const crc = checksum(bytes);
    return Uint8Array.from([...bytes, crc >> 8, crc & 255]);
  }

  function rectangle(buffer, x, y, wide, high, color) {
    for (let v = y; v < y + high; v++) buffer.fill(color, v * width + x, v * width + x + wide);
  }

  function area(buffer, x, y, span, amount) {
    const whole = Math.floor(amount);
    rectangle(buffer, x, y, span, whole, 0);
    if (whole < trackHeight) rectangle(buffer, x, y + whole, span, 1, Math.round(255 * (1 - (amount - whole))));
  }

  function engrave(wave, style = 'screen') {
    if (!Object.hasOwn(modes, style)) throw new RangeError('刻片模式无效。');
    const mode = modes[style];
    if (!wave.length || wave.length > mode.capacity) throw new RangeError('声音长度超过声片容量。');
    const raster = new Uint8Array(width * height).fill(255);
    for (const [x, y] of marks) {
      rectangle(raster, x - 17, y - 17, 34, 34, 0);
      rectangle(raster, x - 10, y - 10, 20, 20, 255);
      rectangle(raster, x - 4, y - 4, 8, 8, 0);
    }
    const message = metadata(wave.length, mode);
    for (const top of headerRows) {
      for (let bit = 0; bit < 64; bit++) {
        const on = message[bit >>> 3] & (128 >>> (bit & 7));
        if (on) rectangle(raster, headerX + bit * headerPitch, top, headerPitch, 14, 0);
      }
    }
    let index = 0;
    for (let row = 0; row < rows; row++) {
      const y = rowTop + row * rowPitch;
      area(raster, 32, y, 20, trackHeight);
      area(raster, 61, y, 20, 12);
      area(raster, 1838, y, 20, 21);
      area(raster, 1869, y, 20, 3);
      for (let x = sampleX; x < sampleX + samplesAcross; x += mode.repeat, index++) {
        const value = wave[index];
        const level = Number.isFinite(value) ? clamp(value, -1, 1) : 0;
        area(raster, x, y, mode.repeat, 12 + 9 * level);
      }
    }
    return raster;
  }

  function luminance(pixels, wide, high) {
    if (!(wide > 0 && high > 0) || pixels.length !== wide * high && pixels.length !== wide * high * 4) {
      throw new RangeError('图片尺寸无效。');
    }
    const rgba = pixels.length === wide * high * 4;
    function brightness(index) {
      if (!rgba) return pixels[index];
      const i = 4 * index;
      const opacity = pixels[i + 3] / 255;
      return (pixels[i] * .2126 + pixels[i + 1] * .7152 + pixels[i + 2] * .0722) * opacity + 255 * (1 - opacity);
    }
    return (x, y) => {
      const cx = clamp(x - .5, 0, wide - 1);
      const cy = clamp(y - .5, 0, high - 1);
      const ix = Math.floor(cx);
      const iy = Math.floor(cy);
      const u = cx - ix;
      const v = cy - iy;
      const ix2 = Math.min(ix + 1, wide - 1);
      const iy2 = Math.min(iy + 1, high - 1);
      const first = brightness(iy * wide + ix) * (1 - u) + brightness(iy * wide + ix2) * u;
      const second = brightness(iy2 * wide + ix) * (1 - u) + brightness(iy2 * wide + ix2) * u;
      return first * (1 - v) + second * v;
    };
  }

  function mapping(corners) {
    if (corners.length !== 4 || corners.some((p) => p.length !== 2 || !p.every(Number.isFinite))) throw new RangeError('请按顺序选四个定位点。');
    const turns = corners.map((a, i) => {
      const b = corners[(i + 1) % 4];
      const c = corners[(i + 2) % 4];
      return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    });
    if (!turns.every((value) => Math.abs(value) >= 10 && Math.sign(value) === Math.sign(turns[0]))) throw new RangeError('四个定位点没有围成完整的声片。');
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = corners;
    const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
    const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    const determinant = dx1 * dy2 - dx2 * dy1;
    const g = (dx3 * dy2 - dx2 * dy3) / determinant;
    const h = (dx1 * dy3 - dx3 * dy1) / determinant;
    if (Math.min(1 + g, 1 + h, 1 + g + h) < 1e-5) throw new RangeError('照片透视太强或定位点顺序有误。');
    const a = x1 - x0 + g * x1;
    const b = x3 - x0 + h * x3;
    const d = y1 - y0 + g * y1;
    const e = y3 - y0 + h * y3;
    return (u, v) => {
      const scale = 1 / (1 + g * u + h * v);
      return [(a * u + b * v + x0) * scale, (d * u + e * v + y0) * scale];
    };
  }

  function cameraCoordinates(corners) {
    const transform = mapping(corners);
    const [left, top] = marks[0];
    const spanX = marks[1][0] - left;
    const spanY = marks[3][1] - top;
    return (x, y) => transform((x - left) / spanX, (y - top) / spanY);
  }

  function rectified(pixels, wide, high, corners) {
    const light = luminance(pixels, wide, high);
    if (!corners) return (x, y) => light(x * wide / width, y * high / height);
    const project = cameraCoordinates(corners);
    return (x, y) => light(...project(x, y));
  }

  function refine(pixels, wide, high, guesses) {
    const light = luminance(pixels, wide, high);
    const warp = cameraCoordinates(guesses);
    // At the three edges of a bull's-eye, compare a black point with a white one.
    const edge = [[3.45, 4.55], [10.45, 9.55], [16.45, 17.55]];
    return marks.map(([x, y], index) => {
      let best = { x: 0, y: 0, value: -Infinity };
      function score(dx, dy) {
        let value = 0;
        for (const [dark, white] of edge) {
          for (const sign of [-1, 1]) {
            value += light(...warp(x + dx + sign * white, y + dy)) - light(...warp(x + dx + sign * dark, y + dy));
            value += light(...warp(x + dx, y + dy + sign * white)) - light(...warp(x + dx, y + dy + sign * dark));
          }
        }
        value -= .5 * Math.hypot(dx, dy);
        if (value > best.value) best = { x: dx, y: dy, value };
      }
      for (let dx = -8; dx <= 8; dx++) for (let dy = -8; dy <= 8; dy++) score(dx, dy);
      const first = best;
      for (let dx = -4; dx <= 4; dx++) for (let dy = -4; dy <= 4; dy++) score(first.x + dx / 4, first.y + dy / 4);
      return best.value > 250 ? warp(x + best.x, y + best.y) : guesses[index];
    });
  }

  function readHeader(light) {
    for (const y0 of headerRows) {
      const signal = Array.from({ length: 64 }, (_, i) => {
        const x = headerX + (i + .5) * headerPitch;
        return (light(x - 3, y0 + 7) + light(x, y0 + 7) + light(x + 3, y0 + 7)) / 3;
      });
      const darkest = Math.min(...signal);
      const brightest = Math.max(...signal);
      if (brightest - darkest < 66) continue;
      const threshold = (brightest + darkest) / 2;
      const bytes = new Uint8Array(8);
      for (let i = 0; i < signal.length; i++) if (signal[i] < threshold) bytes[i >> 3] |= 128 >> (i & 7);
      if (bytes[0] !== 0x50 || bytes[1] !== 0x53 || bytes[2] !== 1 || checksum(bytes.subarray(0, 6)) !== 256 * bytes[6] + bytes[7]) continue;
      const style = Object.keys(modes).find((name) => modes[name].id === bytes[3]);
      if (!style) continue;
      const count = 256 * bytes[4] + bytes[5];
      if (count > 0 && count <= modes[style].capacity) return { mode: modes[style], style, count };
    }
    throw new Error('没有读到声片头。请确认图片完整，或点选四个定位点。');
  }

  function read(light) {
    const { mode, style, count } = readHeader(light);
    const wave = new Float32Array(count);
    let index = 0;
    for (let row = 0; index < count; row++) {
      const y = rowTop + row * rowPitch;
      let black = 0, white = 0;
      for (let dy = 3; dy < trackHeight - 3; dy++) {
        black += light(42, y + dy + .5);
        white += light(18, y + dy + .5);
      }
      black /= trackHeight - 6;
      white /= trackHeight - 6;
      const contrast = white - black;
      if (contrast < 55) throw new Error('这一行的黑白反差太小，无法读音。');
      const breadth = (x) => {
        let sum = 0;
        for (let dy = 0; dy < trackHeight; dy++) sum += clamp((white - light(x, y + dy + .5)) / contrast, 0, 1);
        return sum;
      };
      const center = breadth(71);
      const up = breadth(1848) - center;
      const down = center - breadth(1879);
      if (Math.min(up, down) < 3.5) throw new Error('行标记没有对齐，请重选定位点。');
      for (let column = 0; column < samplesAcross && index < count; column += mode.repeat) {
        const amount = breadth(sampleX + column + mode.repeat / 2) - center;
        wave[index++] = clamp(amount / (amount < 0 ? down : up), -1, 1);
      }
    }
    return { wave, sampleRate: mode.rate, style };
  }

  const api = { width, height, marks, rowTop, rowPitch, rows, trackHeight, sampleX, samplesAcross, modes, checksum, engrave, mapping, luminance, rectified, refine, read };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PaperAudio = api;
})(globalThis);
