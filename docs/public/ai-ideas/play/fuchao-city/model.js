(function (root) {
  'use strict';

  const WORLD = { width: 980, height: 640, columns: 147, rows: 96, metresPerUnit: 1.6 };
  const places = {
    station: { name: '钟楼站', x: 175, y: 403, deck: 4.65, landmark: 'station' },
    library: { name: '旧图书馆', x: 186, y: 220, deck: 4.55, landmark: 'library' },
    wind: { name: '风栈高地', x: 326, y: 102, deck: 5.25, landmark: 'wind' },
    pier: { name: '浮钟码头', x: 228, y: 545, deck: 1.42, landmark: 'pier' },
    market: { name: '潮汐市场', x: 729, y: 351, deck: 3.15, landmark: 'market' },
    tower: { name: '白塔观测台', x: 806, y: 106, deck: 5.38, landmark: 'tower' },
    greenhouse: { name: '屋顶温室', x: 843, y: 504, deck: 4.90, landmark: 'greenhouse' },
    copperWest: { x: 353, y: 403, deck: 1.85 },
    copperEast: { x: 605, y: 409, deck: 1.85 },
    roofWest: { x: 410, y: 245, deck: 3.7 },
    roofEast: { x: 688, y: 242, deck: 3.7 },
    highWest: { x: 460, y: 108, deck: 4.65 },
    highEast: { x: 674, y: 119, deck: 4.65 },
  };

  function road(from, to, name, deck, points = [], kind = 'street', effort = 1) {
    const coords = [places[from], ...points.map(([x, y]) => ({ x, y })), places[to]];
    const length = coords.reduce((total, point, i) => {
      if (!i) return total;
      const prior = coords[i - 1];
      return total + Math.hypot(point.x - prior.x, point.y - prior.y);
    }, 0) * WORLD.metresPerUnit;
    return { from, to, name, deck, coords, length, kind, minutes: length / 78 * effort };
  }

  const roads = [
    road('station', 'copperWest', '铜铃街', 1.75, [[249, 422], [310, 417]], 'street', 0.96),
    road('copperWest', 'copperEast', '旧拱桥', 1.85, [[432, 399], [522, 409]], 'bridge', 0.92),
    road('copperEast', 'market', '盐仓巷', 1.75, [[651, 387], [689, 371]]),
    road('market', 'tower', '白塔坡道', 2.9, [[755, 293], [779, 192]]),
    road('station', 'pier', '浮钟码头栈道', 1.30, [[187, 472], [211, 510]]),
    road('station', 'library', '钟楼台阶', 4.35, [[172, 343], [162, 278]], 'street', 1.12),
    road('station', 'roofWest', '西侧楼梯', 3.25, [[240, 353], [323, 294]], 'bridge', 1.22),
    road('library', 'roofWest', '书库连廊', 3.58, [[288, 216], [351, 229]], 'bridge'),
    road('roofWest', 'roofEast', '屋顶连桥', 3.68, [[501, 235], [587, 245]], 'bridge'),
    road('roofEast', 'tower', '观测台步梯', 3.66, [[713, 193], [755, 152]], 'bridge', 1.06),
    road('roofEast', 'market', '市场回廊', 3.12, [[713, 296]], 'bridge'),
    road('library', 'wind', '风栈长阶', 4.40, [[234, 161], [278, 129]], 'street', 1.08),
    road('wind', 'highWest', '防潮墙顶', 4.62, [[397, 97]], 'bridge'),
    road('highWest', 'highEast', '白塔高架', 4.58, [[529, 105], [596, 115]], 'bridge'),
    road('highEast', 'tower', '北脊步道', 4.62, [[738, 113]], 'bridge'),
    road('market', 'greenhouse', '集市南街', 2.75, [[779, 392], [822, 441]]),
    road('roofEast', 'greenhouse', '东岸立体步道', 3.63, [[787, 262], [851, 318], [873, 413]], 'bridge', 1.08),
    road('highEast', 'greenhouse', '东脊高线', 4.32, [[817, 170], [903, 235], [931, 354], [922, 431]], 'bridge', 1.08),
    road('pier', 'copperWest', '水门小径', 1.18, [[280, 508], [304, 451]]),
  ];

  const destinations = Object.keys(places).filter((key) => places[key].name);

  function channelAxis(y) {
    return 522 + 56 * Math.sin((y - 74) / 119) - y * 0.104;
  }

  function elevation(x, y) {
    const channel = 43 + y * 0.079 + 9 * Math.sin(y / 73);
    const shore = Math.abs(x - channelAxis(y)) - channel;
    const basin = 1.22 * Math.exp(-(((x - 285) / 140) ** 2 + ((y - 517) / 115) ** 2));
    const slip = 0.82 * Math.exp(-(((x - 682) / 126) ** 2 + ((y - 368) / 67) ** 2));
    const terrain = 0.46 * Math.sin(x / 39 + y / 63) + 0.3 * Math.cos(x / 61 - y / 77);
    if (shore < 0) return 0.15 + 0.052 * shore + 0.22 * terrain;
    return 0.15 + 5.6 * (1 - Math.exp(-shore / 112)) + terrain - basin - slip;
  }

  function terrainGrid() {
    const { columns, rows, width, height } = WORLD;
    const heights = new Float32Array(columns * rows);
    const sources = [];
    for (let y = 0; y < rows; y++) {
      const worldY = (y + 0.5) / rows * height;
      for (let x = 0; x < columns; x++) {
        const worldX = (x + 0.5) / columns * width;
        const id = y * columns + x;
        heights[id] = elevation(worldX, worldY);
        if (Math.abs(worldX - channelAxis(worldY)) < 9) sources.push(id);
      }
    }
    return { heights, sources, columns, rows };
  }

  function flood(grid, water) {
    const { heights, sources, columns, rows } = grid;
    const wet = new Uint8Array(heights.length);
    const frontier = new Int32Array(heights.length);
    let tail = 0;
    function enqueue(id) {
      if (!wet[id] && heights[id] <= water) {
        wet[id] = 1;
        frontier[tail++] = id;
      }
    }
    sources.forEach(enqueue);
    for (let head = 0; head < tail; head++) {
      const id = frontier[head];
      const x = id % columns;
      if (x > 0) enqueue(id - 1);
      if (x < columns - 1) enqueue(id + 1);
      if (id >= columns) enqueue(id - columns);
      if (id < columns * (rows - 1)) enqueue(id + columns);
    }
    return wet;
  }

  const roadDeck = (road) => Math.min(road.deck, places[road.from].deck, places[road.to].deck);
  const openRoad = (road, tide) => tide < roadDeck(road);

  function route(from, to, tide) {
    if (!places[from] || !places[to] || places[from].deck <= tide || places[to].deck <= tide) return null;
    const remaining = new Set(Object.keys(places));
    const times = new Map([[from, 0]]);
    const previous = new Map();
    while (remaining.size) {
      let current;
      for (const candidate of remaining) {
        if (times.has(candidate) && (!current || times.get(candidate) < times.get(current))) current = candidate;
      }
      if (!current) return null;
      if (current === to) break;
      remaining.delete(current);
      for (const road of roads) {
        const next = road.from === current ? road.to : road.to === current ? road.from : null;
        if (!next || !remaining.has(next) || !openRoad(road, tide)) continue;
        const time = times.get(current) + road.minutes;
        if (!times.has(next) || time < times.get(next)) {
          times.set(next, time);
          previous.set(next, { current, road, reversed: road.to === current });
        }
      }
    }

    const legs = [];
    for (let node = to; node !== from;) {
      const leg = previous.get(node);
      legs.unshift(leg);
      node = leg.current;
    }
    const length = legs.reduce((sum, leg) => sum + leg.road.length, 0);
    const clearance = legs.length ? Math.min(...legs.map(({ road }) => roadDeck(road))) - tide : places[from].deck - tide;
    return { from, to, legs, length, minutes: times.get(to), clearance };
  }

  const model = { WORLD, places, roads, destinations, channelAxis, elevation, terrainGrid, flood, openRoad, route };
  if (typeof module === 'object' && module.exports) module.exports = model;
  else root.Fuchao = model;
})(globalThis);
