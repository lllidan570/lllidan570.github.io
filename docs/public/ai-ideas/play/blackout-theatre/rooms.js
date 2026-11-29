(function (root, build) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = build();
  else root.DarkRooms = build();
})(globalThis, function () {
  'use strict';

  const compass = ['北', '东', '南', '西'];
  const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const props = {
    W: { name: '木梆', icon: '木', color: '#e5b87f', family: 'wood' },
    P: { name: '瓷铃', icon: '瓷', color: '#a9d7f3', family: 'china' },
    C: { name: '铜铃', icon: '铜', color: '#eb9b7b', family: 'brass' },
    E: { name: '出口', icon: '出', color: '#a1d7b3', family: 'exit' },
  };

  function makeRoom(title, rows, note) {
    const width = rows[0].length;
    if (rows.some((row) => row.length !== width)) throw new Error('Inconsistent theatre width');
    const tiles = rows.join('');
    const exit = tiles.indexOf('E');
    const start = tiles.indexOf('S');
    if (start < 0 || exit < 0) throw new Error('Missing theatre doors');
    const items = Object.keys(props).filter((id) => id !== 'E' && tiles.includes(id));
    return { title, width, height: rows.length, tiles, start, exit, note, items };
  }

  const rooms = [
    makeRoom('幕布外', ['#########', '#S..#..C#', '#.#.#.#.#', '#.#...#.#', '#.###.#.#', '#W....#E#', '#########'],
      '停电之后，演员都出去了。木梆和铜铃还在侧台，你得把它们带到出口。'),
    makeRoom('仓库的门', ['###########', '#S..#.....#', '#.#.#.###.#', '#.#..P..#.#', '#.#####.#.#', '#...W...#.#', '###.#######', '#C...D...E#', '###########'],
      '尾场的三件道具分开存着。收齐后，仓库门才会从里面弹开。'),
  ];

  function initial(room) { return { at: room.start, facing: 1, bag: [], steps: 0 }; }

  function neighbor(room, from, heading) {
    const [dx, dy] = directions[heading];
    const x = from % room.width + dx;
    const y = Math.floor(from / room.width) + dy;
    return x >= 0 && x < room.width && y >= 0 && y < room.height ? y * room.width + x : -1;
  }

  function blocked(room, at, bag) {
    return at < 0 || room.tiles[at] === '#' || (room.tiles[at] === 'D' && bag.length < room.items.length);
  }

  function turn(state, direction) { return { ...state, facing: (state.facing + direction + 4) % 4 }; }

  function walk(room, state, stride = 1) {
    const heading = (state.facing + (stride < 0 ? 2 : 0)) % 4;
    const at = neighbor(room, state.at, heading);
    if (blocked(room, at, state.bag)) return { state, struck: at, taken: null, moved: false };
    const item = room.tiles[at];
    const taken = room.items.includes(item) && !state.bag.includes(item) ? item : null;
    const bag = taken ? [...state.bag, taken] : state.bag;
    return { state: { ...state, at, bag, steps: state.steps + 1 }, struck: null, taken, moved: true };
  }

  function wallEchoes(room, state) {
    return directions.map((_, heading) => {
      const cells = [];
      let origin = state.at;
      for (;;) {
        const step = neighbor(room, origin, heading);
        if (step < 0) break;
        cells.push(step);
        if (blocked(room, step, state.bag)) break;
        origin = step;
      }
      return { heading, relative: (heading - state.facing + 4) % 4, cells, distance: cells.length };
    });
  }

  function findPath(room, state, goal) {
    if (state.at === goal) return { distance: 0, heading: state.facing, relative: 0 };
    const visited = new Set([state.at]);
    const queue = [{ at: state.at, distance: 0, first: null }];
    for (let i = 0; i < queue.length; i++) {
      const { at, distance, first } = queue[i];
      for (let heading = 0; heading < directions.length; heading++) {
        const next = neighbor(room, at, heading);
        if (visited.has(next) || blocked(room, next, state.bag)) continue;
        const step = first ?? heading;
        if (next === goal) return { distance: distance + 1, heading: step, relative: (step - state.facing + 4) % 4 };
        visited.add(next);
        queue.push({ at: next, distance: distance + 1, first: step });
      }
    }
    return null;
  }

  function cue(room, state, selected = 'auto') {
    const need = room.items.filter((id) => !state.bag.includes(id));
    const targets = need.length ? need : ['E'];
    const options = targets.includes(selected) ? [selected] : targets;
    return options.map((id) => {
      const path = findPath(room, state, room.tiles.indexOf(id));
      return path ? { ...path, id } : null;
    }).filter(Boolean).sort((a, b) => a.distance - b.distance)[0] || null;
  }

  function won(room, state) {
    return state.at === room.exit && state.bag.length === room.items.length;
  }

  function coordinate(room, at) {
    return [at % room.width + 1, Math.floor(at / room.width) + 1];
  }

  return { rooms, props, compass, initial, turn, walk, wallEchoes, cue, won, coordinate };
});
