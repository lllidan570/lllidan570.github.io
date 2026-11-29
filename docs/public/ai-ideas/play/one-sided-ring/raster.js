'use strict';

const { createCanvas } = require(process.env.ARTIFACT_CANVAS_PACKAGE ?? process.env.ONE_SIDED_CANVAS ?? '@napi-rs/canvas');
const { clamp, dot, normalized } = require('./mesh.js');

function camera(width, height, tilt, turn, scale) {
  const ct = Math.cos(turn);
  const st = Math.sin(turn);
  const cr = Math.cos(tilt);
  const sr = Math.sin(tilt);
  return {
    rotate([x, y, z]) {
      const lateral = x * ct - y * st;
      const forward = x * st + y * ct;
      return [lateral, forward * cr - z * sr, forward * sr + z * cr];
    },
    project([x, y, z]) {
      const dilation = 310 / (310 - z) * scale;
      return { x: width * 0.5 + x * dilation, y: height * 0.50 - y * dilation, z };
    },
  };
}

function raster(mesh, width, height, optics) {
  const surface = createCanvas(width, height);
  const canvas = surface.getContext('2d');
  const picture = canvas.createImageData(width, height);
  const light = normalized([-0.63, 0.58, 0.80]);
  const reflected = normalized([0.35, -0.5, 0.18]);
  const halfway = normalized([light[0], light[1], light[2] + 1]);
  const buffer = new Float64Array(width * height).fill(-Infinity);
  const points = mesh.positions.map((point, i) => {
    const projection = optics.project(optics.rotate(point));
    const normal = optics.rotate(mesh.normals[i]);
    const glow = Math.max(0, dot(normal, halfway)) ** 10;
    const reflection = Math.max(0, dot(normal, reflected));
    const intensity = 0.44 + 0.64 * Math.max(0, dot(normal, light)) + 0.18 * reflection;
    const edge = Math.max(0, 1 - Math.abs(normal[2])) ** 3 * 0.11;
    const channels = mesh.colors[i].map((value, j) => clamp(value * intensity + [234, 229, 204][j] * (0.30 * glow + edge), 0, 255));
    return { ...projection, channels };
  });
  for (const [ai, bi, ci] of mesh.faces) {
    const a = points[ai];
    const b = points[bi];
    const c = points[ci];
    const area = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
    if (Math.abs(area) < 1e-9) continue;
    const left = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x)));
    const right = Math.min(width - 1, Math.ceil(Math.max(a.x, b.x, c.x)));
    const top = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y)));
    const bottom = Math.min(height - 1, Math.ceil(Math.max(a.y, b.y, c.y)));
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        const s = ((b.y - c.y) * (x + 0.5 - c.x) + (c.x - b.x) * (y + 0.5 - c.y)) / area;
        const t = ((c.y - a.y) * (x + 0.5 - c.x) + (a.x - c.x) * (y + 0.5 - c.y)) / area;
        const u = 1 - s - t;
        if (s < -1e-7 || t < -1e-7 || u < -1e-7) continue;
        const depth = s * a.z + t * b.z + u * c.z;
        const at = y * width + x;
        if (buffer[at] >= depth) continue;
        buffer[at] = depth;
        for (let color = 0; color < 3; color++) picture.data[4 * at + color] = s * a.channels[color] + t * b.channels[color] + u * c.channels[color];
        picture.data[4 * at + 3] = 255;
      }
    }
  }
  canvas.putImageData(picture, 0, 0);
  return surface;
}

module.exports = { createCanvas, camera, raster };
