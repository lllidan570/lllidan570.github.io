(function (root, build) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = build(require('./basin'));
  else root.RainDraw = build(root.RainBasin);
})(globalThis, function (model) {
  'use strict';

  const { columns, rows, scale } = model;
  const bands = [[-12, [64, 90, 76]], [6, [106, 143, 102]], [20, [148, 168, 116]], [35, [194, 186, 132]], [60, [223, 200, 154]], [100, [235, 222, 181]], [115, [249, 240, 204]]];
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

  function measure(src, x, y) {
    const u = clamp(x, 0, columns - 1);
    const v = clamp(y, 0, rows - 1);
    const x0 = Math.floor(u);
    const y0 = Math.floor(v);
    const x1 = Math.min(x0 + 1, columns - 1);
    const y1 = Math.min(y0 + 1, rows - 1);
    const a = u - x0;
    const b = v - y0;
    const high = (1 - a) * src[y0 * columns + x0] + a * src[y0 * columns + x1];
    const low = (1 - a) * src[y1 * columns + x0] + a * src[y1 * columns + x1];
    return (1 - b) * high + b * low;
  }

  function rock(z) {
    const i = bands.findIndex(([at]) => at >= z);
    if (i <= 0) return bands[i === 0 ? 0 : bands.length - 1][1];
    const [low, a] = bands[i - 1];
    const [high, b] = bands[i];
    const x = (z - low) / (high - low);
    return a.map((n, j) => n + (b[j] - n) * x);
  }

  function texture(ctx, terrain, solved, water) {
    const width = ctx.canvas.width;
    const height = ctx.canvas.height;
    const art = ctx.createImageData(width, height);
    const values = art.data;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const u = (x + .5) * columns / width - .5;
      const v = (y + .5) * rows / height - .5;
      const z = measure(terrain, u, v);
      const ocean = z < -.02 && v >= rows * .72;
      const dx = measure(terrain, u - .56, v) - measure(terrain, u + .56, v);
      const dy = measure(terrain, u, v - .56) - measure(terrain, u, v + .56);
      const l = clamp(.97 - (dx * .029 + dy * .053), .55, 1.32);
      const color = ocean ? [43 + 2.5 * z, 94 + 3.8 * z, 113 + 3.5 * z] : rock(z);
      const d = water && !ocean ? measure(solved.depth, u, v) : 0;
      const flood = clamp((d - .12) * .345, 0, .89);
      const wet = [35, 102 + Math.min(d, 9) * 2, 133 + Math.min(d, 7) * 2];
      const noise = ((Math.imul(x + 458, 22121) ^ Math.imul(y + 41, 16453)) & 31) / 8 - 2;
      const ripple = ocean ? .8 * Math.sin(1.8 * (v + Math.sin(u * .47) * .38)) : 0;
      const i = (y * width + x) * 4;
      for (let k = 0; k < 3; k++) values[i + k] = color[k] * l * (1 - flood) + wet[k] * flood + noise + ripple;
      values[i + 3] = 255;
    }
    ctx.putImageData(art, 0, 0);
  }

  function coords(index, width, height) { return [((index % columns) + .5) * width / columns, (Math.floor(index / columns) + .5) * height / rows]; }

  function contours(ctx, area, ground, values = [0, 8, 16, 24, 32, 40, 48, 56, 64, 72, 80]) {
    const { width, height } = area;
    const position = (i) => coords(i, width, height);
    for (const level of values) {
      ctx.beginPath();
      for (let y = 0; y < rows - 1; y++) for (let x = 0; x < columns - 1; x++) {
        const a = y * columns + x;
        const b = a + 1;
        const c = a + columns;
        const d = c + 1;
        for (const triangle of [[a, b, c], [b, d, c]]) {
          const hits = [];
          for (let i = 0; i < 3; i++) {
            const node = triangle[i];
            const next = triangle[(i + 1) % 3];
            const f = ground[node];
            const t = ground[next];
            if ((f < level) === (t < level)) continue;
            const rate = (level - f) / (t - f);
            const [p, q] = position(node);
            const [u, v] = position(next);
            hits.push([p + rate * (u - p), q + rate * (v - q)]);
          }
          if (hits.length !== 2) continue;
          ctx.moveTo(...hits[0]); ctx.lineTo(...hits[1]);
        }
      }
      ctx.lineWidth = level === 0 ? width * .0017 : width * .00123;
      ctx.strokeStyle = level === 0 ? '#c4d7b67d' : '#d1d0a885';
      ctx.stroke();
    }
  }

  function prepare(ctx, terrain, solved, water) {
    texture(ctx, terrain, solved, water);
    contours(ctx, ctx.canvas, terrain);
  }

  function map(ctx, area, raster, route, phase = -1) {
    const { x, y, width, height } = area;
    ctx.save();
    ctx.translate(x, y);
    ctx.drawImage(raster, 0, 0, width, height);
    const flow = route.map((index) => coords(index, width, height));
    if (flow.length) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(...flow[0]);
      for (const p of flow.slice(1)) ctx.lineTo(...p);
      ctx.strokeStyle = '#183743b0'; ctx.lineWidth = width * .011; ctx.stroke();
      ctx.strokeStyle = '#ffe0a0'; ctx.lineWidth = width * .0045; ctx.stroke();
      for (const [position, base] of [[flow[0], '#f6e0a3'], [flow.at(-1), '#a7e0d1']]) {
        ctx.beginPath(); ctx.arc(position[0], position[1], width * .011, 0, 2 * Math.PI);
        ctx.fillStyle = base; ctx.fill();
        ctx.strokeStyle = '#2e504d'; ctx.lineWidth = width * .002; ctx.stroke();
      }
      if (phase >= 0 && flow.length > 1) {
        const distance = clamp(phase * (flow.length - 1), 0, flow.length - 1);
        const i = Math.min(flow.length - 2, Math.floor(distance));
        const f = distance - i;
        const dx = flow[i][0] * (1 - f) + flow[i + 1][0] * f;
        const dy = flow[i][1] * (1 - f) + flow[i + 1][1] * f;
        ctx.fillStyle = '#fff3cc'; ctx.beginPath(); ctx.arc(dx, dy, width * .008, 0, 2 * Math.PI); ctx.fill();
      }
    }
    ctx.restore();
  }

  function profile(ctx, width, height, ground, flooded, route) {
    ctx.fillStyle = '#324b52'; ctx.fillRect(0, 0, width, height);
    if (!route.length) return;
    const top = 14;
    const left = 35;
    const right = width - 35;
    const bottom = height - 27;
    const rise = route.map((index) => ground[index]);
    const waterline = flooded.head[route[0]];
    const low = Math.min(...rise) - 1;
    const high = Math.max(waterline, ...rise) + 2;
    const yp = (n) => top + (bottom - top) * (high - n) / (high - low);
    const xp = (i) => left + (right - left) * i / Math.max(1, rise.length - 1);
    ctx.beginPath(); ctx.moveTo(xp(0), yp(rise[0]));
    rise.forEach((h, i) => ctx.lineTo(xp(i), yp(h)));
    ctx.lineTo(right, bottom); ctx.lineTo(left, bottom); ctx.closePath();
    ctx.fillStyle = '#a1a27b'; ctx.fill();
    ctx.strokeStyle = '#c6c394'; ctx.lineWidth = 1.35; ctx.stroke();
    ctx.setLineDash([7, 4]);
    ctx.strokeStyle = '#a9dbd4'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(left, yp(waterline)); ctx.lineTo(right, yp(waterline)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#dae0c5'; ctx.font = '13px Consolas, monospace'; ctx.textAlign = 'left';
    ctx.fillText('0 m', left, height - 8);
    ctx.textAlign = 'right'; ctx.fillText(`${(route.length - 1) * scale} m`, right, height - 8);
  }

  return { prepare, map, profile };
});
