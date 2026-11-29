(function (root) {
  'use strict';

  const symbols = 'ABCDEFGHIJKL';
  const transparent = 110;
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const linear = (x) => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  const gamma = (x) => x <= 0.0031308 ? x * 12.92 : 1.055 * (x ** (1 / 2.4)) - 0.055;
  const pivot = (t) => t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116;
  const unpivot = (t) => t > 6 / 29 ? t ** 3 : (116 * t - 16) / (24389 / 27);

  function lab(red, green, blue) {
    const r = linear(red / 255);
    const g = linear(green / 255);
    const b = linear(blue / 255);
    const x = pivot((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
    const y = pivot(0.2126729 * r + 0.7151522 * g + 0.0721750 * b);
    const z = pivot((0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }

  function rgb([l, a, b]) {
    const f = (l + 16) / 116;
    const x = 0.95047 * unpivot(f + a / 500);
    const y = unpivot(f);
    const z = 1.08883 * unpivot(f - b / 200);
    return [
      3.2404542 * x - 1.5371385 * y - 0.4985314 * z,
      -0.9692660 * x + 1.8760108 * y + 0.0415560 * z,
      0.0556434 * x - 0.2040259 * y + 1.0572252 * z,
    ].map((component) => Math.round(clamp(gamma(component), 0, 1) * 255));
  }

  function distance(a, b) {
    return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  }

  function nearest(value, points) {
    let index = 0;
    let minimum = Infinity;
    for (let i = 0; i < points.length; i++) {
      const d = distance(value, points[i]);
      if (d < minimum) { minimum = d; index = i; }
    }
    return index;
  }

  const hex = (rgb) => '#' + rgb.map((value) => value.toString(16).padStart(2, '0')).join('').toUpperCase();

  function collect(data) {
    const histogram = new Map();
    const pixels = new Array(data.length / 4).fill(null);
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < transparent) continue;
      const color = (data[i] << 16) + (data[i + 1] << 8) + data[i + 2];
      if (!histogram.has(color)) histogram.set(color, { value: lab(data[i], data[i + 1], data[i + 2]), weight: 0 });
      const entry = histogram.get(color);
      entry.weight++;
      pixels[i / 4] = entry.value;
    }
    return { entries: [...histogram.values()], pixels };
  }

  function clusters(entries, count) {
    if (entries.length <= count) return entries.map(({ value }) => value);
    const heaviest = entries.reduce((a, b) => a.weight >= b.weight ? a : b);
    const centers = [heaviest.value];
    const minimums = Float64Array.from(entries, ({ value }) => distance(heaviest.value, value));
    while (centers.length < count) {
      let largest = -1;
      let selected = 0;
      for (let i = 0; i < entries.length; i++) {
        const suitability = minimums[i] * entries[i].weight ** 0.28;
        if (suitability > largest) { largest = suitability; selected = i; }
      }
      const next = entries[selected].value;
      centers.push(next);
      entries.forEach(({ value }, i) => { minimums[i] = Math.min(minimums[i], distance(next, value)); });
    }
    for (let pass = 0; pass < 18; pass++) {
      const sums = Array.from({ length: count }, () => [0, 0, 0, 0]);
      for (const { value, weight } of entries) {
        const sum = sums[nearest(value, centers)];
        sum[0] += value[0] * weight;
        sum[1] += value[1] * weight;
        sum[2] += value[2] * weight;
        sum[3] += weight;
      }
      let change = 0;
      for (let i = 0; i < count; i++) {
        const [l, a, b, w] = sums[i];
        if (!w) continue;
        const next = [l / w, a / w, b / w];
        change += distance(next, centers[i]);
        centers[i] = next;
      }
      if (change < 0.003) break;
    }
    return centers;
  }

  function quantize(data, width, height, limit = 7, dither = false) {
    if (data.length !== width * height * 4 || width < 1 || height < 1) throw new Error('Unexpected pixel dimensions');
    const { entries, pixels } = collect(data);
    const cells = new Int16Array(width * height).fill(-1);
    if (!entries.length) return { width, height, palette: [], cells };
    const max = Math.floor(clamp(limit, 1, symbols.length));
    const colors = new Map();
    for (const center of clusters(entries, max)) {
      const channels = rgb(center);
      colors.set(hex(channels), lab(...channels));
    }
    const ordered = [...colors.entries()].sort((a, b) => a[1][0] - b[1][0]);
    const palette = ordered.map(([code, value], index) => ({ code, symbol: symbols[index], lightness: value[0] }));
    const labPalette = ordered.map(([, point]) => point);
    const error = dither ? new Float64Array(cells.length * 3) : null;

    function transfer(x, y, power, residual) {
      if (x < 0 || x >= width || y >= height) return;
      const at = y * width + x;
      if (!pixels[at]) return;
      for (let c = 0; c < 3; c++) error[at * 3 + c] += residual[c] * power;
    }

    for (let y = 0; y < height; y++) {
      const stride = !dither || y % 2 === 0 ? 1 : -1;
      for (let offset = 0; offset < width; offset++) {
        const x = stride > 0 ? offset : width - 1 - offset;
        const i = y * width + x;
        if (!pixels[i]) continue;
        const adjusted = error ? pixels[i].map((value, c) => value + error[i * 3 + c]) : pixels[i];
        const ink = nearest(adjusted, labPalette);
        cells[i] = ink;
        if (error) {
          const residual = adjusted.map((value, c) => value - labPalette[ink][c]);
          transfer(x + stride, y, 7 / 16, residual);
          transfer(x - stride, y + 1, 3 / 16, residual);
          transfer(x, y + 1, 5 / 16, residual);
          transfer(x + stride, y + 1, 1 / 16, residual);
        }
      }
    }
    return { width, height, palette, cells };
  }

  function tally(pattern) {
    const counts = new Uint32Array(pattern.palette.length);
    for (const pixel of pattern.cells) if (pixel >= 0) counts[pixel]++;
    return counts;
  }

  // Integer grid interpolation keeps a press-and-drag stroke continuous.
  function brush(from, to, width) {
    let x = from % width;
    let y = Math.floor(from / width);
    const lastX = to % width;
    const lastY = Math.floor(to / width);
    const dx = Math.abs(lastX - x);
    const dy = -Math.abs(lastY - y);
    const sx = x < lastX ? 1 : -1;
    const sy = y < lastY ? 1 : -1;
    let error = dx + dy;
    const pixels = [];
    for (;;) {
      pixels.push(y * width + x);
      if (x === lastX && y === lastY) return pixels;
      const twice = error * 2;
      if (twice >= dy) { error += dy; x += sx; }
      if (twice <= dx) { error += dx; y += sy; }
    }
  }

  const library = { lab, rgb, quantize, tally, brush };
  if (typeof module === 'object' && module.exports) module.exports = library;
  else root.TileAtelier = library;
})(globalThis);
