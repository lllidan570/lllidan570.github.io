(function (root) {
  'use strict';

  const presets = {
    reef: { title: '珊瑚', feed: 0.0545, drain: 0.062, warmup: 740, radius: 5, seeds: 17 },
    lace: { title: '潮纹', feed: 0.035, drain: 0.059, warmup: 1260, radius: 5, seeds: 18 },
    dots: { title: '鳞斑', feed: 0.029, drain: 0.062, warmup: 870, radius: 5, seeds: 17 },
  };

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const wrap = (x, size) => ((x % size) + size) % size;

  function random(seed) {
    let saved = seed >>> 0 || 1;
    return () => {
      saved ^= saved << 13;
      saved ^= saved >>> 17;
      saved ^= saved << 5;
      return (saved >>> 0) / 4294967296;
    };
  }

  function build(width, height, seed, profile) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 3 || height < 3) throw new Error('Use a grid with at least three cells on both sides');
    const length = width * height;
    const field = {
      width, height, iteration: 0, seed,
      u: new Float32Array(length).fill(1),
      v: new Float32Array(length),
      nextU: new Float32Array(length),
      nextV: new Float32Array(length),
      left: Uint32Array.from({ length: width }, (_, x) => wrap(x - 1, width)),
      right: Uint32Array.from({ length: width }, (_, x) => wrap(x + 1, width)),
      above: Uint32Array.from({ length: height }, (_, y) => wrap(y - 1, height) * width),
      below: Uint32Array.from({ length: height }, (_, y) => wrap(y + 1, height) * width),
    };
    const rng = random(seed);
    for (let i = 0; i < profile.seeds; i++) {
      const angle = i * 2.399963229728653;
      const distance = Math.sqrt((i + 0.5) / profile.seeds) * 0.462;
      const x = width * (0.5 + Math.cos(angle) * distance + (rng() - 0.5) * 0.09);
      const y = height * (0.5 + Math.sin(angle) * distance + (rng() - 0.5) * 0.09);
      const radius = Math.max(1.8, profile.radius * width / 150 + rng() * 1.1);
      stamp(field, x, y, radius, 'ink', rng);
    }
    return field;
  }

  function stamp(field, x, y, radius, mode = 'ink', rng = () => 0.5) {
    const { width, height, u, v } = field;
    for (let py = Math.ceil(y - radius); py <= Math.floor(y + radius); py++) {
      for (let px = Math.ceil(x - radius); px <= Math.floor(x + radius); px++) {
        const distance = (px - x) ** 2 + (py - y) ** 2;
        if (distance > radius * radius) continue;
        const i = wrap(py, height) * width + wrap(px, width);
        const strength = 1 - distance / (radius * radius);
        if (mode === 'clear') {
          u[i] = 1;
          v[i] = 0;
        } else {
          u[i] = Math.min(u[i], 0.54 - 0.10 * strength + rng() * 0.043);
          v[i] = Math.max(v[i], 0.255 + strength * 0.10 + rng() * 0.026);
        }
      }
    }
  }

  function advance(field, feed, drain, steps = 1) {
    const { width, height, left, right, above, below } = field;
    const sink = feed + drain;
    for (let step = 0; step < steps; step++) {
      const { u, v, nextU, nextV } = field;
      for (let y = 0; y < height; y++) {
        const row = y * width;
        const prevRow = above[y];
        const nextRow = below[y];
        for (let x = 0; x < width; x++) {
          const i = row + x;
          const a = u[i];
          const b = v[i];
          const lx = left[x];
          const rx = right[x];
          const lu = 0.20 * (u[row + lx] + u[row + rx] + u[prevRow + x] + u[nextRow + x])
            + 0.05 * (u[prevRow + lx] + u[prevRow + rx] + u[nextRow + lx] + u[nextRow + rx]) - a;
          const lv = 0.20 * (v[row + lx] + v[row + rx] + v[prevRow + x] + v[nextRow + x])
            + 0.05 * (v[prevRow + lx] + v[prevRow + rx] + v[nextRow + lx] + v[nextRow + rx]) - b;
          const reaction = a * b * b;
          nextU[i] = clamp(a + lu - reaction + feed * (1 - a), 0, 1);
          nextV[i] = clamp(b + 0.5 * lv + reaction - sink * b, 0, 1);
        }
      }
      field.u = nextU;
      field.v = nextV;
      field.nextU = u;
      field.nextV = v;
      field.iteration++;
    }
    return field;
  }

  const library = { presets, build, stamp, advance };
  if (typeof module === 'object' && module.exports) module.exports = library;
  else root.InkGrowth = library;
})(globalThis);
