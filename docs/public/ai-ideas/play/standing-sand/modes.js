(function (root, build) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = build();
  else root.SandModes = build();
})(globalThis, function () {
  'use strict';

  const lowest = 110;
  const limit = 100;
  const groups = new Map();
  for (let m = 1; m * m < limit; m++) {
    for (let n = 1; m * m + n * n <= limit; n++) {
      const sum = m * m + n * n;
      if (!groups.has(sum)) groups.set(sum, []);
      groups.get(sum).push({ m, n });
    }
  }
  const order = [...groups.keys()].sort((a, b) => a - b);

  const samples = [
    { name: '九曲', sum: 65, weights: [.64, .81, -.76, .56] },
    { name: '十字网', sum: 8, weights: [1] },
    { name: '鹤翼', sum: 25, weights: [1, -1] },
    { name: '金鱼阵', sum: 50, weights: [1, .54, -1] },
    { name: '方眼', sum: 50, weights: [0, 1, 0] },
    { name: '斑雀', sum: 85, weights: [.41, .86, -.7, .44] },
  ];

  function frequency(sum) {
    return lowest * Math.sqrt(sum / 2);
  }

  function normalize(raw) {
    const magnitude = Math.hypot(...raw);
    return magnitude ? raw.map((value) => value / magnitude) : raw.map(() => 0);
  }

  function sampler(sum, weights) {
    const basis = groups.get(sum);
    if (!basis || basis.length !== weights.length || weights.some((weight) => !Number.isFinite(weight))) {
      throw new TypeError('A finite weight is required for each available mode');
    }
    const amplitudes = normalize(weights);
    const modes = basis.map(({ m, n }, i) => ({ x: m * Math.PI, y: n * Math.PI, w: amplitudes[i] })).filter(({ w }) => w);
    return (x, y) => {
      let u = 0;
      let dx = 0;
      let dy = 0;
      for (const mode of modes) {
        const a = mode.x * x;
        const b = mode.y * y;
        const sx = Math.sin(a);
        const sy = Math.sin(b);
        u += mode.w * sx * sy;
        dx += mode.w * mode.x * Math.cos(a) * sy;
        dy += mode.w * mode.y * sx * Math.cos(b);
      }
      return { u, dx, dy };
    };
  }

  function grid(sum, weights, size = 128) {
    const measure = sampler(sum, weights);
    const values = new Float32Array(size * size * 3);
    let peak = 0;
    for (let iy = 0; iy < size; iy++) {
      for (let ix = 0; ix < size; ix++) {
        const x = ix / (size - 1);
        const y = iy / (size - 1);
        const { u, dx, dy } = measure(x, y);
        const at = 3 * (iy * size + ix);
        values[at] = x === 0 || x === 1 || y === 0 || y === 1 ? 0 : u;
        values[at + 1] = dx;
        values[at + 2] = dy;
        peak = Math.max(peak, Math.abs(u));
      }
    }
    return { values, size, peak };
  }

  function grainBed(count, seed = 116) {
    const points = new Float32Array(count * 4);
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < points.length; i += 4) {
      points[i] = .007 + random() * .986;
      points[i + 1] = .007 + random() * .986;
      points[i + 2] = .6 + random() * .33;
      points[i + 3] = random();
    }
    return points;
  }

  function settle(points, field, turns = 1) {
    if (!field.peak) return;
    const { values, size } = field;
    const span = size - 1;
    const stride = 3 * size;
    for (let t = 0; t < turns; t++) {
      for (let i = 0; i < points.length; i += 4) {
        const px = points[i] * span;
        const py = points[i + 1] * span;
        const gx = Math.floor(px);
        const gy = Math.floor(py);
        const ax = px - gx;
        const ay = py - gy;
        const w00 = (1 - ax) * (1 - ay);
        const w10 = ax * (1 - ay);
        const w01 = (1 - ax) * ay;
        const w11 = ax * ay;
        let at = (gy * size + gx) * 3;
        const u = w00 * values[at] + w10 * values[at + 3] + w01 * values[at + stride] + w11 * values[at + stride + 3];
        at++;
        const dx = w00 * values[at] + w10 * values[at + 3] + w01 * values[at + stride] + w11 * values[at + stride + 3];
        at++;
        const dy = w00 * values[at] + w10 * values[at + 3] + w01 * values[at + stride] + w11 * values[at + stride + 3];
        const damping = -.12 * u / (4 + dx * dx + dy * dy);
        const shiftX = Math.max(-.006, Math.min(.006, damping * dx));
        const shiftY = Math.max(-.006, Math.min(.006, damping * dy));
        points[i] = Math.max(.003, Math.min(.997, points[i] + shiftX * points[i + 2]));
        points[i + 1] = Math.max(.003, Math.min(.997, points[i + 1] + shiftY * points[i + 2]));
      }
    }
  }

  return { groups, order, samples, normalize, frequency, sampler, grid, grainBed, settle };
});
