(function (root, build) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = build(require('./optics'));
  else root.PoolRender = build(root.PoolOptics);
})(globalThis, function (optics) {
  'use strict';

  const colors = [[7, 36, 56], [10, 87, 107], [16, 140, 138], [92, 194, 167], [188, 241, 204], [255, 248, 209]];
  const ramp = Array.from({ length: 256 }, (_, i) => {
    const p = i / 255 * (colors.length - 1);
    const s = Math.min(colors.length - 2, Math.floor(p));
    return colors[s].map((color, j) => color + (colors[s + 1][j] - color) * (p - s));
  });

  function floorPixels(ctx, flux, size, tiles) {
    const raster = ctx.createImageData(size, size);
    const rgba = raster.data;
    for (let iy = 0; iy < size; iy++) {
      for (let ix = 0; ix < size; ix++) {
        const i = iy * size + ix;
        const x = ix / size;
        const y = iy / size;
        const tone = Math.min(255, Math.round(255 * Math.log1p(1.2 * flux[i]) / 2.08));
        const [r, g, b] = ramp[tone];
        const a = x * 8 + .14;
        const e = y * 8 + .14;
        const dx = a - Math.floor(a);
        const dy = e - Math.floor(e);
        const border = tiles && Math.min(dx, 1 - dx, dy, 1 - dy) < .018;
        const grout = tiles && Math.min(dx, 1 - dx, dy, 1 - dy) < .037;
        const noise = ((Math.imul(ix + 753, 284009) ^ Math.imul(iy + 3, 71143)) & 63) / 32 - 1;
        const tint = border ? .57 : grout ? .86 : (.9 + .1 * Math.cos(x * 3.4 - y * 4));
        rgba[i * 4] = tint * r + noise * 5;
        rgba[i * 4 + 1] = tint * g + noise * 5;
        rgba[i * 4 + 2] = tint * b + noise * 4;
        rgba[i * 4 + 3] = 255;
      }
    }
    ctx.putImageData(raster, 0, 0);
  }

  function label(ctx, value, x, y, size, color, align = 'left') {
    ctx.font = `${size}px ${globalThis.POOL_FONT || '"Microsoft YaHei", sans-serif'}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(value, x, y);
  }

  function line(ctx, x1, y1, x2, y2, color, width = 1) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function crossSection(ctx, area, surface, sunlight, depth) {
    const { width, height } = area;
    ctx.save();
    ctx.translate(area.x, area.y);
    ctx.fillStyle = '#e7f0e6';
    ctx.fillRect(0, 0, width, height);
    const l = width * .085;
    const r = width * .925;
    const top = height * .125;
    const floor = height * .855;
    const surfaceY = height * .37;
    const hScale = (r - l) / 1.65;
    const vScale = (floor - surfaceY) / Math.max(.32, depth);
    const center = (l + r) / 2;
    const px = (x) => center + hScale * x;
    const py = (z) => surfaceY - vScale * z;
    const bottom = py(-depth);

    ctx.save();
    ctx.beginPath();
    ctx.rect(l, top, r - l, floor - top + 7);
    ctx.clip();
    const trace = [];
    for (let i = 0; i <= 140; i++) {
      const x = (i / 140 - .5) * 1.65;
      trace.push([px(x), py(surface(x, 0).z)]);
    }
    ctx.beginPath();
    ctx.moveTo(...trace[0]);
    for (const p of trace.slice(1)) ctx.lineTo(...p);
    ctx.lineTo(r, bottom);
    ctx.lineTo(l, bottom);
    ctx.closePath();
    const pool = ctx.createLinearGradient(0, surfaceY, 0, bottom);
    pool.addColorStop(0, '#68aca6');
    pool.addColorStop(1, '#163c52');
    ctx.fillStyle = pool;
    ctx.fill();

    for (let i = 0; i < 23; i++) {
      const x = (i / 22 - .5) * 1.55;
      const hit = optics.through(surface, sunlight, depth, x, 0);
      if (!hit) continue;
      const airX = x - sunlight.x * (.25 - hit.startHeight) / -sunlight.z;
      line(ctx, px(airX), py(.25), px(x), py(hit.startHeight), '#bb823a98', width * .0014);
      line(ctx, px(x), py(hit.startHeight), px(hit.x), bottom, '#fff1a9b8', width * .00155);
      ctx.beginPath();
      ctx.fillStyle = '#f8e6a6';
      ctx.arc(px(hit.x), bottom, width * .0035, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#245969';
    ctx.lineWidth = width * .0029;
    ctx.beginPath();
    ctx.moveTo(...trace[0]);
    for (const p of trace.slice(1)) ctx.lineTo(...p);
    ctx.stroke();
    line(ctx, l, bottom, r, bottom, '#26536a', width * .0026);
    ctx.restore();
    label(ctx, '空气', l, top * .58, width * .026, '#45594e');
    label(ctx, '水面', r, surfaceY - height * .075, width * .025, '#264d54', 'right');
    label(ctx, '池底', l, bottom + height * .07, width * .025, '#264d54');
    label(ctx, `${depth.toFixed(2)} m`, r, bottom + height * .07, width * .023, '#415b53', 'right');
    ctx.restore();
  }

  return { floorPixels, crossSection };
});
