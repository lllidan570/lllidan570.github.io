(function (root) {
  'use strict';

  const width = 27;
  const depth = 25;
  const height = 25;
  const cell = 3;
  const peaks = [2, 3, 5, 8, 11, 14, 12, 10, 11, 13, 16, 19, 22, 24, 22, 21, 19, 14, 10, 11, 14, 17, 14, 11, 8, 5, 3];
  const index = (x, y, z) => (z * depth + y) * width + x;

  function targetShadows() {
    const front = new Uint8Array(width * height);
    const side = new Uint8Array(depth * height);
    for (let z = 0; z < height; z++) {
      for (let x = 0; x < width; x++) front[z * width + x] = Number(z <= peaks[x]);
      for (let y = 0; y < depth; y++) {
        const outer = ((y - 11.9) / 11.7) ** 2 + ((z - 12) / 12.54) ** 2 <= 1;
        const inner = ((y - 17.5) / 10.6) ** 2 + ((z - 12.25) / 10.8) ** 2 < 1;
        side[z * depth + y] = Number(outer && !inner);
      }
    }
    return { front, side };
  }

  function buildVolume() {
    const targets = targetShadows();
    const voxels = new Uint8Array(width * depth * height);
    for (let z = 0; z < height; z++) {
      for (let y = 0; y < depth; y++) {
        if (!targets.side[z * depth + y]) continue;
        for (let x = 0; x < width; x++) {
          if (targets.front[z * width + x]) voxels[index(x, y, z)] = 1;
        }
      }
    }
    return voxels;
  }

  function cast(voxels) {
    const front = new Uint8Array(width * height);
    const side = new Uint8Array(depth * height);
    for (let z = 0; z < height; z++) {
      for (let y = 0; y < depth; y++) {
        for (let x = 0; x < width; x++) {
          if (!voxels[index(x, y, z)]) continue;
          front[z * width + x] = 1;
          side[z * depth + y] = 1;
        }
      }
    }
    return { front, side };
  }

  function occupied(voxels, x, y, z) {
    return x >= 0 && x < width && y >= 0 && y < depth && z >= 0 && z < height && !!voxels[index(x, y, z)];
  }

  function meshFrom(voxels) {
    const positions = [];
    const normals = [];
    const faces = [];
    const colors = [];
    for (let z = 0; z < height; z++) {
      for (let y = 0; y < depth; y++) {
        for (let x = 0; x < width; x++) {
          if (!voxels[index(x, y, z)]) continue;
          const corner = [x, y, z];
          for (let axis = 0; axis < 3; axis++) {
            const across = (axis + 1) % 3;
            const vertical = (axis + 2) % 3;
            for (const side of [-1, 1]) {
              const neighbor = corner.slice();
              neighbor[axis] += side;
              if (occupied(voxels, ...neighbor)) continue;
              const first = positions.length;
              const direction = [0, 0, 0];
              direction[axis] = side;
              const strata = z / (height - 1);
              const trace = z % 5 === 4 ? 8 : 0;
              const hue = [52 + strata * 42 + trace, 101 + strata * 37 + trace, 110 + strata * 42 + trace];
              for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
                const point = corner.slice();
                point[axis] += Number(side > 0);
                point[across] += u;
                point[vertical] += v;
                positions.push([(point[0] - width / 2) * cell, (point[1] - depth / 2) * cell, point[2] * cell]);
                normals.push(direction);
                colors.push(hue);
              }
              if (side > 0) faces.push([first, first + 1, first + 2], [first, first + 2, first + 3]);
              else faces.push([first, first + 2, first + 1], [first, first + 3, first + 2]);
            }
          }
        }
      }
    }
    return { positions, normals, faces, colors };
  }

  const model = { width, depth, height, cell, index, targetShadows, buildVolume, cast, occupied, meshFrom };
  if (typeof module === 'object' && module.exports) module.exports = model;
  else root.TwoShadows = model;
})(globalThis);
