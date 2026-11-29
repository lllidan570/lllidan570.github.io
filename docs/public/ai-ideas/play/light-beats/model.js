(function (root) {
  'use strict';

  const STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const REFLECTIONS = [[1, 0, 3, 2], [3, 2, 1, 0]];
  const beam = (x, y, direction, id) => ({ x, y, direction, id });
  const port = (x, y, id) => ({ x, y, id });
  const mirror = (x, y, initial = 1) => ({ x, y, kind: 'mirror', initial, options: 2 });
  const delay = (x, y, limit = 3, initial = 0) => ({ x, y, kind: 'delay', initial, options: limit + 1 });

  const levels = [
    {
      name: '第一次折转', goal: '旋转两面镜子，让琥珀光到达同色接收口。', width: 9, height: 7,
      emitters: [beam(0, 3, 1, 'amber')], ports: [port(7, 1, 'amber')],
      controls: [mirror(3, 3), mirror(3, 1)], walls: [[2, 2], [5, 4], [6, 4], [7, 4]],
    },
    {
      name: '多等三拍', goal: '两束光必须同一拍抵达。可以用延时器给较快的一束加拍。', width: 9, height: 7,
      emitters: [beam(0, 3, 1, 'amber'), beam(2, 6, 0, 'mint')], ports: [port(7, 0, 'amber'), port(8, 5, 'mint')],
      controls: [mirror(4, 3), mirror(4, 0, 0), mirror(2, 5), delay(5, 5)], walls: [[1, 1], [1, 2], [7, 2], [7, 3]],
    },
    {
      name: '共用折镜', goal: '两条光路会共用一面镜子。先让两路都通，再校准到达拍数。', width: 10, height: 8,
      emitters: [beam(0, 4, 1, 'amber'), beam(4, 7, 0, 'mint')], ports: [port(6, 0, 'amber'), port(8, 2, 'mint')],
      controls: [mirror(4, 4), mirror(4, 1, 0), mirror(6, 1), mirror(8, 4), delay(4, 6)], walls: [[2, 2], [2, 3], [7, 5], [8, 5]],
    },
    {
      name: '绕远的光', goal: '琥珀光有两条送达路线。找出能与薄荷光同一拍抵达的那条。', width: 10, height: 8,
      emitters: [beam(0, 4, 1, 'amber'), beam(3, 0, 2, 'mint')], ports: [port(8, 2, 'amber'), port(1, 7, 'mint')],
      controls: [mirror(3, 4), mirror(3, 2, 0), mirror(3, 6, 1), mirror(8, 6, 0), mirror(1, 2, 0), delay(1, 5)],
      walls: [[5, 0], [6, 0], [5, 4], [6, 4], [2, 7]],
    },
  ];

  const tileKey = (x, y, width) => y * width + x;

  function compile(level) {
    const lookup = new Map();
    const place = (object, value) => {
      const key = tileKey(object.x, object.y, level.width);
      if (lookup.has(key) || object.x < 0 || object.x >= level.width || object.y < 0 || object.y >= level.height) {
        throw new Error(`Invalid overlap or out-of-board tile at ${object.x},${object.y}`);
      }
      lookup.set(key, value);
    };
    for (const [x, y] of level.walls) place({ x, y }, { kind: 'wall' });
    for (const emitter of level.emitters) place(emitter, { ...emitter, kind: 'emitter' });
    for (const receiver of level.ports) place(receiver, { ...receiver, kind: 'receiver' });
    level.controls.forEach((control, index) => place(control, { ...control, index }));
    return lookup;
  }

  function trace(level, lookup, source, settings) {
    let { x, y, direction } = source;
    let tick = 0;
    const steps = [{ x, y, tick, leave: tick }];
    const visited = new Set();
    let arrival = null;
    let reason = 'edge';
    for (;;) {
      const [dx, dy] = STEPS[direction];
      x += dx;
      y += dy;
      tick++;
      if (x < 0 || x >= level.width || y < 0 || y >= level.height) {
        steps.push({ x: x - dx * 0.5, y: y - dy * 0.5, tick, leave: tick });
        break;
      }
      const key = tileKey(x, y, level.width);
      const tile = lookup.get(key);
      const state = key * 4 + direction;
      if (visited.has(state)) { reason = 'cycle'; break; }
      visited.add(state);
      const paused = tile?.kind === 'delay' ? settings[tile.index] : 0;
      steps.push({ x, y, tick, leave: tick + paused });
      tick += paused;
      if (tile?.kind === 'mirror') direction = REFLECTIONS[settings[tile.index]][direction];
      if (tile?.kind === 'wall' || tile?.kind === 'emitter') { reason = 'blocked'; break; }
      if (tile?.kind === 'receiver') {
        reason = tile.id === source.id ? 'received' : 'wrong-port';
        if (reason === 'received') arrival = tick;
        break;
      }
    }
    return { id: source.id, steps, arrival, reason };
  }

  function simulate(level, settings, lookup = compile(level)) {
    const beams = level.emitters.map((source) => trace(level, lookup, source, settings));
    const connected = beams.every((result) => result.arrival !== null);
    return { beams, connected, synchronized: connected && beams.every((result) => result.arrival === beams[0].arrival) };
  }

  function solve(level, current, lookup = compile(level)) {
    const candidate = [];
    let best = null;
    let fewestChanges = Infinity;
    function explore(index, changes) {
      if (changes >= fewestChanges) return;
      if (index === level.controls.length) {
        if (simulate(level, candidate, lookup).synchronized) {
          fewestChanges = changes;
          best = candidate.slice();
        }
        return;
      }
      for (let option = 0; option < level.controls[index].options; option++) {
        candidate[index] = option;
        explore(index + 1, changes + Number(option !== current[index]));
      }
    }
    explore(0, 0);
    return best;
  }

  const model = { STEPS, tileKey, levels, compile, simulate, solve };
  if (typeof module === 'object' && module.exports) module.exports = model;
  else root.LightBeats = model;
})(globalThis);
