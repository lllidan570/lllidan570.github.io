(function (root, build) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = build();
  else root.PaperDies = build();
})(globalThis, function () {
  'use strict';

  const width = 44;
  const body = 4.2;
  const register = [{ x: -17.3, y: -15.3 }, { x: 16.7, y: 15.95 }];
  const normalGap = .22;
  const surfaceWidth = 1.18;

  const swift = [
    [-15, -10.3], [-8.6, -8.3], [-3.5, -4.7], [.1, -2.8], [3.65, -4.45], [6.74, -4.4], [8.65, -2.45],
    [13.15, -1.65], [9.42, -.22], [7.9, 2.23], [4.05, 3.77], [.35, 8.25], [-.93, 12.88], [-5.6, 13.25],
    [-4.1, 8.57], [-1.45, 5.38], [-10.34, 8.49], [-7.52, 3.99], [-12.85, 4.55], [-7.85, 1.9], [-7.1, .22],
  ];

  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

  function segment(x, y, a, b) {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const amount = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1);
    return Math.hypot(x - a[0] - amount * dx, y - a[1] - amount * dy);
  }

  function polygon(vertices, x, y) {
    let inside = false;
    let nearest = Infinity;
    for (let i = 0; i < vertices.length; i++) {
      const a = vertices[i];
      const b = vertices[(i + 1) % vertices.length];
      nearest = Math.min(nearest, segment(x, y, a, b));
      if ((a[1] > y) !== (b[1] > y) && x < a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])) inside = !inside;
    }
    return inside ? -nearest : nearest;
  }

  function ellipse(x, y, cx, cy, a, b, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const dx = x - cx;
    const dy = y - cy;
    return (Math.hypot((dx * c + dy * s) / a, (dy * c - dx * s) / b) - 1) * Math.min(a, b);
  }

  const leaf = (x, y) => Math.min(
    segment(x, y, [-4.6, 11.8], [4.7, -11.2]) - 1.08,
    ellipse(x, y, -5.5, -3.6, 6.5, 2.4, .77),
    ellipse(x, y, 5.8, -2.15, 6.9, 2.7, -.57),
    ellipse(x, y, 3.6, -8.8, 5.7, 2.48, -1.05),
  );

  const stair = [
    [-13.4, 8], [-13.4, 4.7], [-7.7, 4.7], [-7.7, -.68], [-2.05, -.68], [-2.05, -6.06], [3.8, -6.06],
    [3.8, -11.45], [9.67, -11.45], [9.67, -8.05], [7.12, -8.05], [7.12, -2.64], [1.39, -2.64],
    [1.39, 2.7], [-4.24, 2.7], [-4.24, 8],
  ];

  const motifs = [
    { id: 'swift', name: '燕影', shape: (x, y) => polygon(swift, x, y) },
    { id: 'sprout', name: '新叶', shape: leaf },
    { id: 'steps', name: '天梯', shape: (x, y) => Math.min(polygon(stair, x, y), Math.hypot(x - 10.4, y + 2) - 1.86) },
  ];

  const standard = Object.freeze({ motif: 0, height: .82, slack: .4 });

  function ease(value) {
    const t = clamp(value, 0, 1);
    return t * t * (3 - 2 * t);
  }

  function profile(config, x, y, extra = 0) {
    const mark = motifs[config.motif].shape(x, y);
    return config.height * ease((.5 * surfaceWidth + extra - mark) / surfaceWidth);
  }

  function alignment(x, y, extended) {
    const edge = extended ? .43 : 0;
    const cap = extended ? 2.12 : 1.8;
    return register.reduce((height, point) => Math.max(height, cap * ease((2.45 + edge - Math.hypot(x - point.x, y - point.y)) / .56)), 0);
  }

  function face(config, part, x, y) {
    if (part === 'male') return body + Math.max(profile(config, x, y), alignment(x, y, false));
    return body - Math.max(profile(config, -x, y, config.slack), alignment(-x, y, true));
  }

  function solid(config, part, cells = 176) {
    const row = cells + 1;
    const steps = [];
    for (let j = 0; j < cells; j++) steps.push(j);
    const surfaceCount = row * row;
    const perimeter = [
      ...steps,
      ...steps.map((i) => i * row + cells),
      ...steps.map((i) => cells * row + cells - i),
      ...steps.map((i) => (cells - i) * row),
    ];
    const facets = new Uint32Array(3 * (2 * cells * cells + 3 * perimeter.length));
    const positions = new Float32Array(3 * (surfaceCount + perimeter.length + 1));
    const put = (i, x, y, z) => { positions[3 * i] = x; positions[3 * i + 1] = y; positions[3 * i + 2] = z; };
    const write = (i, a, b, c) => { facets[3 * i] = a; facets[3 * i + 1] = b; facets[3 * i + 2] = c; };
    let count = 0;
    for (let rowY = 0; rowY <= cells; rowY++) for (let colX = 0; colX <= cells; colX++) {
      const x = width * (colX / cells - .5);
      const y = width * (rowY / cells - .5);
      const index = rowY * row + colX;
      put(index, x, y, face(config, part, x, y));
      if (colX < cells && rowY < cells) {
        const right = index + 1;
        const below = index + row;
        if (part === 'male') {
          write(count++, index, right, below);
          write(count++, right, below + 1, below);
        } else {
          write(count++, index, right, below + 1);
          write(count++, index, below + 1, below);
        }
      }
    }
    const center = positions.length / 3 - 1;
    perimeter.forEach((topA, i) => {
      const next = (i + 1) % perimeter.length;
      const topB = perimeter[next];
      const bottomA = surfaceCount + i;
      const bottomB = surfaceCount + next;
      put(bottomA, positions[3 * topA], positions[3 * topA + 1], 0);
      write(count++, topA, bottomA, topB);
      write(count++, topB, bottomA, bottomB);
      write(count++, center, bottomB, bottomA);
    });
    return { positions, facets };
  }

  function stl(mesh, label) {
    const { positions, facets } = mesh;
    const buffer = new ArrayBuffer(84 + facets.length / 3 * 50);
    const view = new DataView(buffer);
    const text = new Uint8Array(buffer, 0, 80);
    Array.from(`Paper relief ${label} | millimetres`).slice(0, 80).forEach((c, i) => { text[i] = c.charCodeAt(0); });
    view.setUint32(80, facets.length / 3, true);
    for (let i = 0; i < facets.length; i += 3) {
      const offset = 84 + i / 3 * 50;
      const a = facets[i] * 3;
      const b = facets[i + 1] * 3;
      const c = facets[i + 2] * 3;
      const ux = positions[b] - positions[a];
      const uy = positions[b + 1] - positions[a + 1];
      const uz = positions[b + 2] - positions[a + 2];
      const vx = positions[c] - positions[a];
      const vy = positions[c + 1] - positions[a + 1];
      const vz = positions[c + 2] - positions[a + 2];
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      const scale = 1 / Math.hypot(nx, ny, nz);
      view.setFloat32(offset, nx * scale, true);
      view.setFloat32(offset + 4, ny * scale, true);
      view.setFloat32(offset + 8, nz * scale, true);
      for (let k = 0; k < 3; k++) {
        view.setFloat32(offset + 12 + 4 * k, positions[a + k], true);
        view.setFloat32(offset + 24 + 4 * k, positions[b + k], true);
        view.setFloat32(offset + 36 + 4 * k, positions[c + k], true);
      }
    }
    return buffer;
  }

  return { width, body, normalGap, motifs, standard, register, profile, face, solid, stl };
});
