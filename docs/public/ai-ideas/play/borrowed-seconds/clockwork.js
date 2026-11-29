(function (root, build) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = build();
  else root.Clockwork = build();
})(globalThis, function () {
  'use strict';

  const movement = Object.freeze({ U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0], '.': [0, 0] });
  const gates = Object.freeze({
    A: { label: '甲门', rule: '甲台有人时开启', open: ({ a }) => a },
    B: { label: '乙门', rule: '乙台有人时开启', open: ({ b }) => b },
    X: { label: '合门', rule: '甲、乙台同时有人时开启', open: ({ a, b }) => a && b },
    N: { label: '反门', rule: '甲台空着时开启', open: ({ a }) => !a },
  });

  const makeRoom = (name, map, slots, dispatch, hints) => {
    const rows = map.split('/');
    const width = rows[0].length;
    const tiles = rows.join('');
    const start = tiles.indexOf('S');
    const exit = tiles.indexOf('E');
    if (rows.some((row) => row.length !== width) || start === -1 || exit === -1) {
      throw new Error(`Invalid room: ${name}`);
    }
    return { name, tiles, width, height: rows.length, start, exit, slots, dispatch, hints };
  };

  const rooms = [
    makeRoom('留个人开门', '#########/#a#######/#S..A..E#/#########', 1,
      '你留在甲台的那十秒，下一次还能用。', [
        '先向上一步，踩亮甲台，再封存。余下的拍子会自动等待。',
        '第二轮从起点一直向右。门在回放踩亮甲台后就会开启。',
      ]),
    makeRoom('把人交给下一拍', '###########/#a####b####/#.####.####/#S..A...BE#/###########', 2,
      '有人要守甲台，还有人得借着那扇开着的门去找乙台。', [
        '先封存一条留在甲台的回放。再借着甲门向右，走五步向上两步就是乙台。',
        '封存第二条回放后，第三轮可在乙门前等一拍。乙台亮起后的下一步就能进门。',
      ]),
    makeRoom('同一个人要走', '##########/#..a..b..#/#.########/#S..A.B.E#/##########', 1,
      '只带得走一条回放。甲门和乙门需要的那个人，可以是同一个。', [
        '沿着上方走廊，回放能依次踩到甲台和乙台。甲台至少要在第四拍末被踩亮。',
        '回放走「上上右右右右右」。这一轮先向右两步，等两拍再进甲门。在乙门前再等一拍。',
      ]),
    makeRoom('放手的时刻', '###########/#a####b####/#.####.####/#S..A..XNE#/###########', 2,
      '合门等两个人都在。它后面那扇门，要等甲台上那个人离开。', [
        '乙台最早第七拍到达，第八拍才进得了合门。甲台在第七拍末仍要有人。',
        '第一条回放走「上上」，等五拍，在第八拍向下走。过合门的同一拍，甲台刚好腾空。',
      ]),
  ];

  function signals(room, positions) {
    const active = { a: false, b: false };
    for (const position of positions) {
      const tile = room.tiles[position];
      if (tile === 'a' || tile === 'b') active[tile] = true;
    }
    return active;
  }

  function move(room, position, action, active) {
    const direction = movement[action];
    if (!direction) throw new Error(`Unknown move: ${action}`);
    const [dx, dy] = direction;
    const x = position % room.width + dx;
    const y = Math.floor(position / room.width) + dy;
    if (x < 0 || x >= room.width || y < 0 || y >= room.height) return position;
    const next = y * room.width + x;
    if (next === position) return position;
    const tile = room.tiles[next];
    if (tile === '#' || (Object.hasOwn(gates, tile) && !gates[tile].open(active))) return position;
    return next;
  }

  const clockLength = 10;

  function replay(room, echoes, current) {
    if (echoes.length > room.slots || [...echoes, current].some((tape) => tape.length > clockLength)) {
      throw new RangeError('Too many records or turns');
    }
    const tapes = [...echoes, current];
    const start = tapes.map(() => room.start);
    const frames = [{ positions: start, active: signals(room, start), blocked: start.map(() => false) }];
    for (let t = 0; t < current.length; t++) {
      const phase = frames[t];
      const actions = tapes.map((tape) => tape[t] || '.');
      const positions = phase.positions.map((origin, i) => move(room, origin, actions[i], phase.active));
      frames.push({ positions, active: signals(room, positions),
        blocked: positions.map((position, i) => actions[i] !== '.' && position === phase.positions[i]) });
    }
    return frames;
  }

  return { rooms, gates, clockLength, replay };
});
