(function (root, build) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = build();
  else root.RainBasin = build();
})(globalThis, function () {
  'use strict';

  const columns = 72;
  const rows = 48;
  const scale = 10;
  const westBowl = { x: 25, y: 26 };
  const eastBowl = { x: 49, y: 27 };

  function landscape(width = columns, height = rows) {
    const ground = new Float32Array(width * height);
    const g = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2));
    const ring = (x, y, cx, cy, sx, sy) => {
      const r = Math.hypot((x - cx) / sx, (y - cy) / sy);
      return Math.exp(-(((r - 1) / .32) ** 2));
    };
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const u = x / (width - 1);
      const v = y / (height - 1);
      const coast = .846 + .044 * Math.sin(10.8 * u + .5) + .033 * Math.sin(20.2 * u - 1.5);
      if (v > coast) {
        ground[y * width + x] = Math.max(-5.8, (coast - v) * 44);
        continue;
      }
      const base = 4 + (coast - v) * 27;
      const north = 31 * g(u, v, .21, .18, .20, .19) + 40 * g(u, v, .79, .14, .20, .26);
      const ridge = 12.5 * g(u, v, .54, .39, .085, .37) + 9.9 * g(u, v, .91, .62, .12, .22);
      const west = 13.7 * ring(u, v, .349, .555, .158, .208) - 17 * g(u, v, .349, .555, .103, .131);
      const east = 10.1 * ring(u, v, .687, .574, .116, .187) - 16.1 * g(u, v, .687, .574, .074, .121);
      const shelf = 2.4 * Math.sin(u * 15.5 + v * 21.15) + 1.65 * Math.cos(u * 31.5 - v * 15.2) + .76 * Math.sin(u * 41 + v * 34.8);
      const dry = Math.min(1, (coast - v) * 27);
      ground[y * width + x] = dry * (base + north + ridge + west + east + shelf);
    }
    return ground;
  }

  class MinQueue {
    items = [];

    less(a, b) { return a.level < b.level || (a.level === b.level && a.order < b.order); }

    push(value) {
      const store = this.items;
      let i = store.length;
      store.push(value);
      while (i > 0) {
        const prev = (i - 1) >> 1;
        if (!this.less(value, store[prev])) break;
        store[i] = store[prev];
        i = prev;
      }
      store[i] = value;
    }

    pull() {
      const store = this.items;
      const first = store[0];
      const final = store.pop();
      if (!store.length) return first;
      let i = 0;
      while (2 * i + 1 < store.length) {
        let j = 2 * i + 1;
        if (j + 1 < store.length && this.less(store[j + 1], store[j])) j++;
        if (!this.less(store[j], final)) break;
        store[i] = store[j];
        i = j;
      }
      store[i] = final;
      return first;
    }
  }

  function flood(elevation, width, height) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 2 || height < 2 || elevation.length !== width * height) throw new RangeError('Invalid grid');
    const head = new Float64Array(elevation.length);
    const drains = new Int32Array(elevation.length);
    drains.fill(-1);
    const checked = new Uint8Array(elevation.length);
    const queue = new MinQueue();
    let ordinal = 0;
    const add = (index, level, next) => {
      checked[index] = 1;
      head[index] = level;
      drains[index] = next;
      queue.push({ index, level, order: ordinal++ });
    };
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const at = y * width + x;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) add(at, elevation[at], -1);
    }
    while (queue.items.length) {
      const { index: from, level } = queue.pull();
      const x = from % width;
      const y = Math.floor(from / width);
      const sides = [x > 0 ? from - 1 : -1, x < width - 1 ? from + 1 : -1, y > 0 ? from - width : -1, y < height - 1 ? from + width : -1];
      for (const at of sides) {
        if (at >= 0 && !checked[at]) add(at, Math.max(elevation[at], level), from);
      }
    }
    const depth = head.map((level, i) => Math.max(0, level - elevation[i]));
    const volume = depth.reduce((sum, amount) => sum + amount * scale * scale, 0);
    return { head, drains, depth, volume };
  }

  function trail(drains, source) {
    const path = [];
    for (let at = source; at !== -1; at = drains[at]) {
      if (at < 0 || at >= drains.length || path.length >= drains.length) throw new Error('Invalid drain path');
      path.push(at);
    }
    return path;
  }

  function stamp(terrain, width, height, x, y, spread, change) {
    const e = Math.ceil(spread);
    for (let j = Math.max(0, y - e); j <= Math.min(height - 1, y + e); j++) {
      for (let i = Math.max(0, x - e); i <= Math.min(width - 1, x + e); i++) {
        const r = Math.hypot(i - x, j - y) / spread;
        if (r > 1) continue;
        const k = 1 - r * r;
        const at = j * width + i;
        terrain[at] = Math.min(115, Math.max(-12, terrain[at] + change * k * k));
      }
    }
  }

  function openWestCut(terrain) {
    const copy = terrain.slice();
    for (let y = westBowl.y + 1; y < rows - 2; y++) {
      const x = westBowl.x + Math.floor((y - westBowl.y) / 7);
      for (let dx = -1; dx <= 1; dx++) {
        const at = y * columns + x + dx;
        copy[at] = Math.min(copy[at], 1.9 - (y - westBowl.y) * .44 + Math.abs(dx) * .26);
      }
    }
    return copy;
  }

  return { columns, rows, scale, westBowl, eastBowl, landscape, flood, trail, stamp, openWestCut };
});
