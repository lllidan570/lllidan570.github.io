'use strict';

const TAU = Math.PI * 2;
const RING = { radius: 44, halfWidth: 12, halfThickness: 1.65, roundness: 0.38 };
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const subtract = (a, b) => a.map((x, i) => x - b[i]);
const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function normalized(vector) {
  const size = Math.hypot(...vector);
  return size ? vector.map((measure) => measure / size) : [0, 0, 0];
}

function coordinate(theta, across, through) {
  const { radius, halfWidth, halfThickness } = RING;
  const width = halfWidth * (1 + 0.17 * Math.cos(theta - 1.04) - 0.047 * Math.cos(theta * 2 + 0.7));
  const u = across * width;
  const v = through * halfThickness;
  const twist = theta / 2;
  const radial = u * Math.cos(twist) - v * Math.sin(twist);
  const z = u * Math.sin(twist) + v * Math.cos(twist);
  return [(radius + radial) * Math.cos(theta), (radius + radial) * Math.sin(theta), z];
}

function windowColor(across, theta) {
  const edge = clamp((Math.abs(across) - 0.905) / 0.08, 0, 1);
  const blend = edge * edge * (3 - 2 * edge);
  const acrossTint = 0.5 + 0.5 * Math.cos(theta * 3 + across * Math.sin(theta / 2) * 7);
  const base = [41 + acrossTint * 19, 101 + acrossTint * 23, 112 + acrossTint * 24];
  return base.map((channel, i) => channel * (1 - blend) + [232, 166, 84][i] * blend);
}

function buildMesh(facets = 256, crossSection = 40) {
  if (!Number.isInteger(facets) || facets < 8 || !Number.isInteger(crossSection) || crossSection < 8 || crossSection % 2) {
    throw new Error('Use at least eight segments and an even cross-section');
  }
  const profile = Array.from({ length: crossSection }, (_, j) => {
    const t = TAU * j / crossSection;
    const shape = (value) => Math.sign(value) * Math.abs(value) ** RING.roundness;
    return [shape(Math.cos(t)), shape(Math.sin(t))];
  });
  const positions = [];
  const colors = [];
  const faces = [];
  const normals = [];
  const vertex = (i, j) => i === facets ? (j + crossSection / 2) % crossSection : i * crossSection + j % crossSection;
  for (let i = 0; i < facets; i++) {
    const theta = TAU * i / facets;
    for (const [across, through] of profile) {
      positions.push(coordinate(theta, across, through));
      colors.push(windowColor(across, theta));
      normals.push([0, 0, 0]);
    }
    for (let j = 0; j < crossSection; j++) {
      const a = vertex(i, j);
      const b = vertex(i + 1, j);
      const c = vertex(i, j + 1);
      const d = vertex(i + 1, j + 1);
      faces.push([a, b, c], [c, b, d]);
    }
  }
  for (const face of faces) {
    const [a, b, c] = face.map((i) => positions[i]);
    const area = cross(subtract(b, a), subtract(c, a));
    for (const i of face) {
      for (let axis = 0; axis < 3; axis++) normals[i][axis] += area[axis];
    }
  }
  return { positions, colors, faces, normals: normals.map(normalized) };
}

function bounds(positions) {
  const minimum = [Infinity, Infinity, Infinity];
  const maximum = [-Infinity, -Infinity, -Infinity];
  for (const point of positions) {
    for (let i = 0; i < 3; i++) {
      minimum[i] = Math.min(minimum[i], point[i]);
      maximum[i] = Math.max(maximum[i], point[i]);
    }
  }
  return { minimum, maximum, dimensions: subtract(maximum, minimum) };
}

function stl(mesh, title = 'ONE SIDED RING | millimetres | rounded Mobius band') {
  const buffer = Buffer.alloc(84 + 50 * mesh.faces.length);
  buffer.write(title, 0, 80, 'ascii');
  buffer.writeUInt32LE(mesh.faces.length, 80);
  let offset = 84;
  const { minimum } = bounds(mesh.positions);
  for (const face of mesh.faces) {
    const [a, b, c] = face.map((i) => mesh.positions[i]);
    const normal = normalized(cross(subtract(b, a), subtract(c, a)));
    for (const coordinate of [...normal, ...[a, b, c].flatMap(([x, y, z]) => [x, y, z - minimum[2]])]) {
      buffer.writeFloatLE(coordinate, offset);
      offset += 4;
    }
    offset += 2;
  }
  return buffer;
}

function glb(mesh, { title = '一侧 · 莫比乌斯环', material = 'Oxide and brass', generator = 'One-Sided Ring' } = {}) {
  if (mesh.positions.length > 65536) throw new Error('Vertex count exceeds the 16-bit GLB export');
  const gltf = {
    asset: { version: '2.0', generator },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: title, mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, indices: 3, material: 0 }] }],
    materials: [{ name: material, pbrMetallicRoughness: { metallicFactor: 0.19, roughnessFactor: 0.42 } }],
    buffers: [], bufferViews: [], accessors: [],
  };
  const ranges = [];
  let size = 0;
  function add(numbers, target, type, entries, index = false) {
    const width = index ? 2 : 4;
    const payload = Buffer.alloc(Math.ceil(numbers.length * width / 4) * 4);
    numbers.forEach((value, i) => {
      if (index) payload.writeUInt16LE(value, i * width);
      else payload.writeFloatLE(value, i * width);
    });
    const bufferView = gltf.bufferViews.length;
    gltf.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: numbers.length * width, target });
    gltf.accessors.push({ bufferView, componentType: index ? 5123 : 5126, count: entries, type });
    ranges.push(payload);
    size += payload.length;
  }
  add(mesh.positions.flatMap(([x, y, z]) => [x / 1000, z / 1000, -y / 1000]), 34962, 'VEC3', mesh.positions.length);
  add(mesh.normals.flatMap(([x, y, z]) => [x, z, -y]), 34962, 'VEC3', mesh.normals.length);
  const color = (x) => x / 255 <= 0.04045 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4;
  add(mesh.colors.flatMap((value) => value.map(color)), 34962, 'VEC3', mesh.colors.length);
  add(mesh.faces.flat(), 34963, 'SCALAR', mesh.faces.length * 3, true);
  const { minimum, maximum } = bounds(mesh.positions);
  gltf.accessors[0].min = [minimum[0] / 1000, minimum[2] / 1000, -maximum[1] / 1000];
  gltf.accessors[0].max = [maximum[0] / 1000, maximum[2] / 1000, -minimum[1] / 1000];
  gltf.buffers.push({ byteLength: size });

  const json = Buffer.from(JSON.stringify(gltf), 'utf8');
  const padded = Buffer.alloc(Math.ceil(json.length / 4) * 4, 0x20);
  json.copy(padded);
  const preamble = Buffer.alloc(20);
  preamble.write('glTF', 0, 'ascii');
  preamble.writeUInt32LE(2, 4);
  preamble.writeUInt32LE(preamble.length + padded.length + 8 + size, 8);
  preamble.writeUInt32LE(padded.length, 12);
  preamble.write('JSON', 16, 'ascii');
  const binary = Buffer.alloc(8);
  binary.writeUInt32LE(size, 0);
  binary.write('BIN\0', 4, 'ascii');
  return Buffer.concat([preamble, padded, binary, ...ranges]);
}

const ringModel = { RING, TAU, clamp, subtract, dot, cross, normalized, coordinate, buildMesh, bounds };
if (typeof module === 'object' && module.exports) module.exports = { ...ringModel, stl, glb };
else globalThis.OneSidedRing = ringModel;
