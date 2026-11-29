(function (root, build) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = build();
  else root.MirrorLetter = build();
})(globalThis, function () {
  'use strict';

  const sheet = { width: 210, height: 297, cx: 105, cy: 65 };
  const target = { width: 264, height: 454 };
  const standard = { radius: 27, horizontal: 270, height: 210, cylinder: 75 };
  const unit = (v) => { const length = Math.hypot(...v); return v.map((n) => n / length); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  function viewpoint(config, sway = 0, lift = 0) {
    const eye = [sway, -config.horizontal, config.height + lift];
    const center = [0, -config.radius, 41];
    const facing = unit(center.map((at, i) => at - eye[i]));
    const right = unit(cross(facing, [0, 0, 1]));
    const up = cross(right, facing);
    return { eye, center, right, up };
  }

  function reflected(eye, toward, config) {
    const incident = toward.map((location, i) => location - eye[i]);
    const a = incident[0] ** 2 + incident[1] ** 2;
    const b = 2 * (eye[0] * incident[0] + eye[1] * incident[1]);
    const c = eye[0] ** 2 + eye[1] ** 2 - config.radius ** 2;
    const d = b * b - 4 * a * c;
    if (a <= 0 || d < 0) return null;
    const t = (-b - Math.sqrt(d)) / (2 * a);
    if (t <= 0) return null;
    const hit = eye.map((origin, i) => origin + incident[i] * t);
    if (hit[2] <= 0 || hit[2] > config.cylinder || incident[2] >= 0) return null;
    const nx = hit[0] / config.radius;
    const ny = hit[1] / config.radius;
    const delta = 2 * (incident[0] * nx + incident[1] * ny);
    const reflected = [incident[0] - delta * nx, incident[1] - delta * ny, incident[2]];
    const down = -hit[2] / reflected[2];
    const x = hit[0] + reflected[0] * down;
    const y = hit[1] + reflected[1] * down;
    return { x, y, hit, reflected, px: sheet.cx + x, py: sheet.cy - y };
  }

  function mapper(config, sway = 0, lift = 0) {
    const { eye, center, right, up } = viewpoint(config, sway, lift);
    const width = config.radius * .83;
    const height = width * target.height / target.width;
    return (u, v) => {
      const dx = (u - .5) * width;
      const dy = (.5 - v) * height;
      const sample = center.map((origin, i) => origin + dx * right[i] + dy * up[i]);
      return reflected(eye, sample, config);
    };
  }

  function sampleImage(image, x, y, result, offset) {
    if (x < 0 || y < 0 || x > image.width - 1 || y > image.height - 1) return;
    const col = Math.floor(x);
    const row = Math.floor(y);
    const nextCol = Math.min(image.width - 1, col + 1);
    const nextRow = Math.min(image.height - 1, row + 1);
    const a = x - col;
    const b = y - row;
    const blend = [(1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b];
    const addr = [row * image.width + col, row * image.width + nextCol, nextRow * image.width + col, nextRow * image.width + nextCol];
    const pixels = image.data;
    const weighted = addr.map((cell, i) => pixels[4 * cell + 3] * blend[i]);
    const opacity = weighted[0] + weighted[1] + weighted[2] + weighted[3];
    result[offset + 3] = opacity;
    if (!opacity) return;
    for (let j = 0; j < 3; j++) result[offset + j] = (pixels[4 * addr[0] + j] * weighted[0] + pixels[4 * addr[1] + j] * weighted[1]
      + pixels[4 * addr[2] + j] * weighted[2] + pixels[4 * addr[3] + j] * weighted[3]) / opacity;
  }

  function triangle(image, out, a, b, c) {
    if (!a || !b || !c) return;
    const denom = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
    if (Math.abs(denom) < 1e-8) return;
    const x1 = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x)));
    const x2 = Math.min(out.width - 1, Math.floor(Math.max(a.x, b.x, c.x)));
    const y1 = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y)));
    const y2 = Math.min(out.height - 1, Math.floor(Math.max(a.y, b.y, c.y)));
    for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) {
      const wa = ((b.y - c.y) * (x - c.x) + (c.x - b.x) * (y - c.y)) / denom;
      const wb = ((c.y - a.y) * (x - c.x) + (a.x - c.x) * (y - c.y)) / denom;
      const wc = 1 - wa - wb;
      if (Math.min(wa, wb, wc) < -1e-7) continue;
      const ix = Math.max(0, Math.min(image.width - 1, a.u * wa + b.u * wb + c.u * wc));
      const iy = Math.max(0, Math.min(image.height - 1, a.v * wa + b.v * wb + c.v * wc));
      sampleImage(image, ix, iy, out.data, 4 * (y * out.width + x));
    }
  }

  function warp(image, out, config, resolution = 72) {
    out.data.fill(0);
    const map = mapper(config);
    const size = resolution + 1;
    const positions = [];
    for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) {
      const u = j / resolution;
      const v = i / resolution;
      const point = map(u, v);
      positions.push(point ? { x: point.px * out.width / sheet.width - .5, y: point.py * out.height / sheet.height - .5,
        u: u * (image.width - 1), v: v * (image.height - 1) } : null);
    }
    for (let i = 0; i < resolution; i++) for (let j = 0; j < resolution; j++) {
      const a = i * size + j;
      triangle(image, out, positions[a], positions[a + 1], positions[a + size]);
      triangle(image, out, positions[a + 1], positions[a + size + 1], positions[a + size]);
    }
    return out;
  }

  function preview(paper, out, config, sway = 0, lift = 0) {
    out.data.fill(0);
    const map = mapper(config, sway, lift);
    for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) {
      const location = map((x + .5) / out.width, (y + .5) / out.height);
      if (!location) continue;
      const u = location.px * paper.width / sheet.width - .5;
      const v = location.py * paper.height / sheet.height - .5;
      sampleImage(paper, u, v, out.data, 4 * (y * out.width + x));
    }
    return out;
  }

  return { sheet, target, standard, viewpoint, reflected, mapper, warp, preview };
});
