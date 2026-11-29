(function (root, build) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = build(require('./dies'));
  else root.ReliefView = build(root.PaperDies);
})(globalThis, function (dies) {
  'use strict';

  const palette = { male: [176, 126, 77], female: [55, 100, 102] };

  function word(ctx, value, x, y, size, color, align = 'left') {
    ctx.fillStyle = color;
    ctx.font = `${size}px ${globalThis.RELIEF_FONT || '"Microsoft YaHei", sans-serif'}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(value, x, y);
  }

  function shade(mesh, part) {
    const { positions, facets } = mesh;
    const colors = new Map();
    const seasoning = palette[part];
    const result = [];
    for (let i = 0; i < facets.length; i += 3) {
      const a = 3 * facets[i];
      const b = 3 * facets[i + 1];
      const c = 3 * facets[i + 2];
      const dx = positions[b] - positions[a];
      const dy = positions[b + 1] - positions[a + 1];
      const dz = positions[b + 2] - positions[a + 2];
      const ex = positions[c] - positions[a];
      const ey = positions[c + 1] - positions[a + 1];
      const ez = positions[c + 2] - positions[a + 2];
      const nx = dy * ez - dz * ey;
      const ny = dz * ex - dx * ez;
      const nz = dx * ey - dy * ex;
      if (nz < 0) continue;
      const scale = 1 / Math.hypot(nx, ny, nz);
      const brightness = Math.max(0, (-.37 * nx - .42 * ny + .823 * nz) * scale);
      const light = Math.round(36 + 67 * brightness);
      if (!colors.has(light)) {
        const rgb = seasoning.map((channel, j) => Math.min(255, Math.round(channel * (.63 + light / 177) + light * [.39, .41, .35][j])));
        colors.set(light, `rgb(${rgb.join(',')})`);
      }
      result.push({ a, b, c, nx: scale * nx, ny: scale * ny, nz: scale * nz, color: colors.get(light) });
    }
    return { positions, triangles: result };
  }

  function displayPiece(ctx, area, mesh, yaw, tilt) {
    const spin = yaw * Math.PI / 180;
    const elev = tilt * Math.PI / 180;
    const c = Math.cos(spin);
    const s = Math.sin(spin);
    const ce = Math.cos(elev);
    const se = Math.sin(elev);
    const scale = Math.min(area.width / 63, area.height / 49);
    const cx = area.x + area.width * .5;
    const cy = area.y + area.height * .53;
    const { positions, triangles } = mesh;
    const projection = new Float32Array(positions.length);
    for (let i = 0; i < positions.length; i += 3) {
      const u = c * positions[i] - s * positions[i + 1];
      const v = s * positions[i] + c * positions[i + 1];
      const z = positions[i + 2] - 2.1;
      projection[i] = cx + u * scale;
      projection[i + 1] = cy + (se * v - ce * z) * scale;
      projection[i + 2] = ce * v + se * z;
    }
    const visible = triangles.filter(({ nx, ny, nz }) => (s * nx + c * ny) * ce + se * nz > .0004);
    const depth = ({ a, b, c }) => projection[a + 2] + projection[b + 2] + projection[c + 2];
    visible.sort((a, b) => depth(a) - depth(b));

    ctx.save();
    const q = .5 * dies.width * scale;
    ctx.beginPath();
    ctx.ellipse(cx + scale * 1.4, cy + scale * 6.2, q * 1.26, q * Math.max(.28, se * .77), -.12, 0, Math.PI * 2);
    ctx.fillStyle = '#31383125';
    ctx.shadowColor = '#31383154';
    ctx.shadowBlur = scale * 2.25;
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = Math.max(.7, area.width / 850);
    ctx.lineJoin = 'round';
    for (const { a, b, c, color } of visible) {
      ctx.fillStyle = color;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(projection[a], projection[a + 1]);
      ctx.lineTo(projection[b], projection[b + 1]);
      ctx.lineTo(projection[c], projection[c + 1]);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  function ground(ctx, width, height) {
    const light = ctx.createRadialGradient(width * .43, height * .37, height * .03, width * .51, height * .51, width * .68);
    light.addColorStop(0, '#f1ebd9');
    light.addColorStop(1, '#b6c8b9');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, width, height);
  }

  function rule(ctx, points, color, fill, weight = 1) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    if (fill) { ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.stroke();
  }

  function section(ctx, width, height, config, cut = 0) {
    ground(ctx, width, height);
    const originX = width * .07;
    const span = width * .86;
    const mid = height * .54;
    const scale = height * .071;
    const l = -dies.width / 2;
    const r = dies.width / 2;
    const forward = [];
    const reverse = [];
    const paper = [];
    for (let i = 0; i <= 185; i++) {
      const x = l + (r - l) * i / 185;
      const px = originX + span * i / 185;
      const positive = dies.face(config, 'male', x, cut) - dies.body;
      const cavity = dies.body - dies.face(config, 'female', -x, cut);
      forward.push([px, mid - scale * positive]);
      reverse.push([px, mid - scale * (cavity + dies.normalGap)]);
      paper.push([px, mid - scale * (positive + cavity + dies.normalGap) * .5]);
    }
    rule(ctx, [...forward, [originX + span, mid + scale * 3.75], [originX, mid + scale * 3.75]], '#795b44', '#cfaa8b', 1.25);
    rule(ctx, [...reverse, [originX + span, mid - scale * 3.75], [originX, mid - scale * 3.75]], '#376764', '#92b8ac', 1.25);
    if (cut === 0) rule(ctx, paper, '#fff8d1', null, Math.max(1, scale * .101));
    word(ctx, '凹模', originX + span * .038, mid - scale * 2.69, width * .028, '#244e4b');
    word(ctx, '凸模', originX + span * .038, mid + scale * 2.62, width * .028, '#63402c');
    word(ctx, cut === 0 ? '白线标出纸的位置' : '定位销伸入凹模的定位孔', originX, height * .865, width * .022, '#3e5a50');
    word(ctx, '竖向放大', originX + span, height * .865, width * .021, '#3e5a50', 'right');
  }

  return { shade, displayPiece, ground, section };
});
