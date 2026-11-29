(function (root) {
  'use strict';

  const directions = [
    { x: 0, y: -1, bit: 1, opposite: 4, name: 'N' },
    { x: 1, y: 0, bit: 2, opposite: 8, name: 'E' },
    { x: 0, y: 1, bit: 4, opposite: 1, name: 'S' },
    { x: -1, y: 0, bit: 8, opposite: 2, name: 'W' },
  ];

  function trim(cells) {
    const left = Math.min(...cells.map(({ x }) => x));
    const top = Math.min(...cells.map(({ y }) => y));
    return cells.map(({ x, y, water }) => ({ x: x - left, y: y - top, water }))
      .sort((a, b) => a.y - b.y || a.x - b.x);
  }

  function rotate(cells) {
    return trim(cells.map(({ x, y, water }) => ({ x: -y, y: x, water: ((water << 1) | (water >>> 3)) & 15 })));
  }

  function variants(cells) {
    const options = [];
    const checked = new Set();
    let draw = trim(cells);
    for (let i = 0; i < 4; i++) {
      const description = draw.map(({ x, y, water }) => `${x}/${y}/${water}`).join(';');
      if (!checked.has(description)) {
        checked.add(description);
        options.push({ cells: draw, width: Math.max(...draw.map(({ x }) => x)) + 1, height: Math.max(...draw.map(({ y }) => y)) + 1 });
      }
      draw = rotate(draw);
    }
    return options;
  }

  function compile({ name, land, river }) {
    const height = land.length;
    const width = land[0].length;
    if (height > 9 || width > 9 || land.some((row) => row.length !== width || /[^A-Z.]/u.test(row))) throw new Error('Invalid land map');
    const map = [...land.join('')].map((tile) => tile !== '.');
    const position = (x, y) => x >= 0 && y >= 0 && x < width && y < height && map[y * width + x] ? y * width + x : -1;
    const neighbors = map.map((usable, i) => directions.map(({ x, y }) => usable ? position(i % width + x, Math.floor(i / width) + y) : -1));
    const indexOf = (id) => {
      const index = directions.findIndex(({ name: key }) => key === id);
      if (index < 0) throw new Error('Unknown direction');
      return index;
    };
    const inlet = position(...river.from);
    const first = indexOf(river.into);
    if (inlet < 0 || neighbors[inlet][first] !== -1) throw new Error('River must enter from outside');
    const flow = new Uint8Array(map.length);
    const outer = new Uint8Array(map.length);
    outer[inlet] = flow[inlet] = directions[first].bit;
    const course = [inlet];
    let at = inlet;
    for (const flag of river.turns) {
      const turn = indexOf(flag);
      const next = neighbors[at][turn];
      if (next === -1 || flow[next]) throw new Error('River crosses a hole or revisits a square');
      flow[at] |= directions[turn].bit;
      flow[next] |= directions[turn].opposite;
      at = next;
      course.push(at);
    }
    const exit = at;
    const last = indexOf(river.out);
    if (neighbors[exit][last] !== -1 || inlet === exit) throw new Error('River must leave through a boundary');
    outer[exit] |= directions[last].bit;
    flow[exit] |= directions[last].bit;

    const groups = new Map();
    for (let i = 0; i < map.length; i++) {
      if (!map[i]) continue;
      const part = land[Math.floor(i / width)][i % width];
      if (!groups.has(part)) groups.set(part, []);
      groups.get(part).push({ x: i % width, y: Math.floor(i / width), water: flow[i] });
    }
    const parts = [...groups].map(([key, tiles]) => ({ key, turns: variants(tiles) }));
    const lookup = new Map();
    const candidates = Array.from({ length: map.length }, () => []);
    const check = (at, water) => neighbors[at].every((near, side) => near >= 0 || Boolean(water & directions[side].bit) === Boolean(outer[at] & directions[side].bit));

    parts.forEach(({ turns }, piece) => turns.forEach(({ cells, width: wide, height: tall }, turn) => {
      for (let y = 0; y <= height - tall; y++) for (let x = 0; x <= width - wide; x++) {
        const squares = cells.map((tile) => ({ at: position(x + tile.x, y + tile.y), water: tile.water }));
        if (squares.some(({ at, water }) => at < 0 || !check(at, water))) continue;
        const record = { piece, turn, x, y, squares };
        lookup.set(`${piece}/${turn}/${x}/${y}`, record);
        for (const { at } of squares) candidates[at].push(record);
      }
    }));
    return { name, width, height, map, outer, neighbors, inlet, exit, course, parts, lookup, candidates };
  }

  const option = (level, piece, turn, x, y) => level.lookup.get(`${piece}/${turn}/${x}/${y}`);

  function fits(level, field, move) {
    if (!move || move.squares.some(({ at }) => field[at] !== -1)) return false;
    for (const { at, water } of move.squares) {
      for (let i = 0; i < 4; i++) {
        const n = level.neighbors[at][i];
        if (n < 0 || field[n] < 0) continue;
        if (Boolean(water & directions[i].bit) !== Boolean(field[n] & directions[i].opposite)) return false;
      }
    }
    return true;
  }

  function deposit(field, move, fill = true) {
    for (const { at, water } of move.squares) field[at] = fill ? water : -1;
  }

  function state(level, moves) {
    const field = new Int8Array(level.map.length).fill(-1);
    const used = new Set();
    for (const step of moves) {
      if (used.has(step.piece) || option(level, step.piece, step.turn, step.x, step.y) !== step || !fits(level, field, step)) return null;
      used.add(step.piece);
      deposit(field, step);
    }
    return { field, used };
  }

  function connected(level, field) {
    const visited = new Set([level.inlet]);
    const queue = [level.inlet];
    for (let i = 0; i < queue.length; i++) {
      const at = queue[i];
      for (let dir = 0; dir < 4; dir++) {
        const next = level.neighbors[at][dir];
        if (next < 0 || visited.has(next) || !(field[at] & directions[dir].bit) || !(field[next] & directions[dir].opposite)) continue;
        visited.add(next);
        queue.push(next);
      }
    }
    return visited.has(level.exit) && visited.size === level.course.length;
  }

  function won(level, moves) {
    if (moves.length !== level.parts.length) return false;
    const board = state(level, moves);
    return Boolean(board && connected(level, board.field));
  }

  function solve(level, already = [], budget = 80000) {
    const board = state(level, already);
    if (!board) return { moves: null, exhausted: false, tested: 0 };
    const { field, used } = board;
    const staged = [];
    let tested = 0;
    let exhausted = false;

    function search() {
      if (++tested > budget) { exhausted = true; return false; }
      if (used.size === level.parts.length) return connected(level, field);
      let best = null;
      for (let i = 0; i < field.length; i++) {
        if (field[i] >= 0 || !level.map[i]) continue;
        const matches = level.candidates[i].filter((move) => !used.has(move.piece) && fits(level, field, move));
        if (!matches.length) return false;
        if (!best || matches.length < best.length) best = matches;
        if (best.length === 1) break;
      }
      for (const step of best ?? []) {
        deposit(field, step);
        used.add(step.piece);
        staged.push(step);
        if (search()) return true;
        staged.pop();
        used.delete(step.piece);
        deposit(field, step, false);
        if (exhausted) break;
      }
      return false;
    }

    const success = search();
    return { moves: success ? [...already, ...staged] : null, exhausted, tested };
  }

  const api = { directions, compile, option, state, fits, won, solve };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RiverPuzzle = api;
})(globalThis);
