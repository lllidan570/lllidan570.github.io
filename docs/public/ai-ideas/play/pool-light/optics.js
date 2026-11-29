(function (root, build) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = build();
  else root.PoolOptics = build();
})(globalThis, function () {
  'use strict';

  const air = 1;
  const water = 1.333;
  const tau = Math.PI * 2;
  const recipes = [
    { name: '细风', waves: [[.017, .39, .32, .33, .5], [.012, .35, 1.88, .26, 2.9], [.0075, .55, 2.73, .22, 1.25]] },
    { name: '斜浪', waves: [[.026, .69, .71, .26, 1.2], [.019, .47, -1.35, .31, 5.1], [.005, .27, .22, .22, 4.2]] },
    { name: '小涌', waves: [[.021, .48, 1.64, .4, 3.2], [.015, .61, -.53, .34, .7], [.009, .34, .58, .16, 2.5]] },
    { name: '静水', waves: [] },
  ];

  function sun(degrees, azimuth = .49) {
    const theta = degrees * Math.PI / 180;
    const side = Math.sin(theta);
    return { x: side * Math.cos(azimuth), y: side * Math.sin(azimuth), z: -Math.cos(theta) };
  }

  function refract(ray, dx, dy) {
    const nz = 1 / Math.sqrt(1 + dx * dx + dy * dy);
    const nx = -dx * nz;
    const ny = -dy * nz;
    const ca = -(ray.x * nx + ray.y * ny + ray.z * nz);
    if (ca <= 0) return null;
    const eta = air / water;
    const cb = Math.sqrt(1 - eta * eta * (1 - ca * ca));
    const bend = eta * ca - cb;
    const z = eta * ray.z + bend * nz;
    if (z >= 0) return null;
    const s = (air * ca - water * cb) / (air * ca + water * cb);
    const p = (water * ca - air * cb) / (water * ca + air * cb);
    const power = ca / nz * (1 - .5 * (s * s + p * p));
    return { x: eta * ray.x + bend * nx, y: eta * ray.y + bend * ny, z, power };
  }

  function makeSurface(waves, strength, time, rings = []) {
    const terms = waves.map(([height, length, direction, speed, phase]) => {
      const k = tau / length;
      return { kx: k * Math.cos(direction), ky: k * Math.sin(direction), offset: phase - k * time * speed, amp: height * strength };
    });
    const pulses = rings.filter(({ at }) => at <= time && time - at < 3).map(({ x, y, at }) => {
      const age = time - at;
      return { x, y, radius: age * .39, width: .041 + age * .037, amp: .0205 * Math.min(1, age / .14) * Math.exp(-age * .76) };
    });
    return (x, y) => {
      let z = 0;
      let dx = 0;
      let dy = 0;
      for (const { kx, ky, offset, amp } of terms) {
        const phase = kx * x + ky * y + offset;
        const slope = amp * Math.cos(phase);
        z += amp * Math.sin(phase);
        dx += kx * slope;
        dy += ky * slope;
      }
      for (const pulse of pulses) {
        const xx = x - pulse.x;
        const yy = y - pulse.y;
        const r = Math.sqrt(.00016 + xx * xx + yy * yy);
        const d = r - pulse.radius;
        if (Math.abs(d) > 3.25 * pulse.width) continue;
        const c = 47 * d;
        const env = pulse.amp * Math.exp(-.5 * (d / pulse.width) ** 2);
        const sine = Math.sin(c);
        z += env * sine;
        const slope = env * (47 * Math.cos(c) - d / (pulse.width ** 2) * sine) / r;
        dx += slope * xx;
        dy += slope * yy;
      }
      return { z, dx, dy };
    };
  }

  function through(surface, incidence, depth, x, y) {
    const { z, dx, dy } = surface(x, y);
    const transmitted = refract(incidence, dx, dy);
    if (!transmitted) return null;
    const t = (-depth - z) / transmitted.z;
    if (t <= 0) return null;
    return { x: x + t * transmitted.x, y: y + t * transmitted.y, startHeight: z, power: transmitted.power };
  }

  function makeSampler(rows, seed = 830) {
    const samples = new Float32Array(rows * rows * 2);
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < rows; x++) {
        const i = 2 * (y * rows + x);
        samples[i] = (x + .15 + .7 * random()) / rows - .5;
        samples[i + 1] = (y + .15 + .7 * random()) / rows - .5;
      }
    }
    return samples;
  }

  function diffuse(source, scratch, size) {
    const weights = [1 / 16, 1 / 4, 3 / 8, 1 / 4, 1 / 16];
    for (let row = 0; row < size; row++) {
      const y = row * size;
      for (let col = 0; col < size; col++) {
        let accumulated = 0;
        for (let i = -2; i <= 2; i++) accumulated += source[y + Math.min(size - 1, Math.max(0, col + i))] * weights[i + 2];
        scratch[y + col] = accumulated;
      }
    }
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        let accumulated = 0;
        for (let i = -2; i <= 2; i++) accumulated += scratch[Math.min(size - 1, Math.max(0, row + i)) * size + col] * weights[i + 2];
        source[row * size + col] = accumulated;
      }
    }
  }

  function makeMap(size, rows) {
    const probes = makeSampler(rows);
    const flux = new Float32Array(size * size);
    const scratch = new Float32Array(flux.length);
    return (surface, incidence, depth) => {
      flux.fill(0);
      const straight = refract(incidence, 0, 0);
      const shiftX = depth * straight.x / straight.z;
      const shiftY = depth * straight.y / straight.z;
      const width = 1 + depth * .91;
      const factor = (width * size / rows) ** 2;
      for (let i = 0; i < probes.length; i += 2) {
        const sx = probes[i] * width + shiftX;
        const sy = probes[i + 1] * width + shiftY;
        const ray = through(surface, incidence, depth, sx, sy);
        if (!ray) continue;
        const px = (ray.x + .5) * size - .5;
        const py = (ray.y + .5) * size - .5;
        const x = Math.floor(px);
        const y = Math.floor(py);
        if (x >= size || x < -1 || y >= size || y < -1) continue;
        const power = ray.power * factor;
        const fx = px - x;
        const fy = py - y;
        if (y >= 0) {
          if (x >= 0) flux[y * size + x] += (1 - fx) * (1 - fy) * power;
          if (x + 1 < size) flux[y * size + x + 1] += fx * (1 - fy) * power;
        }
        if (y + 1 < size) {
          if (x >= 0) flux[(y + 1) * size + x] += (1 - fx) * fy * power;
          if (x + 1 < size) flux[(y + 1) * size + x + 1] += fx * fy * power;
        }
      }
      diffuse(flux, scratch, size);
      return flux;
    };
  }

  return { air, water, recipes, sun, refract, makeSurface, through, makeMap };
});
