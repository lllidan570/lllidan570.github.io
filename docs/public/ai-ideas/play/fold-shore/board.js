(function (root) {
  'use strict';

  const directions = { north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] };

  function compile(spec) {
    const height = spec.front.length;
    const width = spec.front[0]?.length;
    if (!width || !height || width > 12 || height > 12 || spec.back.length !== height ||
        [...spec.front, ...spec.back].some((line) => line.length !== width || /[^.#]/u.test(line))) throw new Error('Mismatched board');
    const index = (x, y) => y * width + x;
    function position([x, y]) {
      if (!Number.isInteger(x) || !Number.isInteger(y) || y < 0 || y >= height || x < 0 || x >= width) throw new Error('Point outside the board');
      return index(x, y);
    }
    const keys = new Map(spec.levers.map(({ x, y, axis }) => {
      if (axis !== 'row' && axis !== 'column') throw new Error('Invalid lever axis');
      return [position([x, y]), { axis, label: axis === 'row' ? y + 1 : x + 1 }];
    }));
    const seals = new Map(spec.seals.map(({ x, y, face }, i) => {
      const at = position([x, y]);
      if ((face !== 0 && face !== 1) || (face ? spec.back : spec.front)[y][x] !== '.') throw new Error('Seal must be on an open face');
      return [at, { bit: 1 << i, face }];
    }));
    if (keys.size !== spec.levers.length || seals.size !== spec.seals.length || seals.size > 9) throw new Error('Overlapping lever or seal');
    const front = spec.front.join('');
    const back = spec.back.join('');
    const start = position(spec.start);
    const exit = position(spec.exit);
    if ([start, exit, ...keys.keys()].some((at) => front[at] !== '.' || back[at] !== '.')) throw new Error('Safe tiles must be open on both faces');
    return { ...spec, width, height, start, exit, index, front, back, keys, seals, all: (1 << seals.size) - 1 };
  }

  function face(level, state, at) {
    const x = at % level.width;
    const y = Math.floor(at / level.width);
    return ((state.rows >>> y) ^ (state.columns >>> x)) & 1;
  }

  function walkable(level, state, at, invert = false) {
    const side = face(level, state, at) ^ Number(invert);
    return (side ? level.back : level.front)[at] === '.';
  }

  function collect(level, state) {
    const token = level.seals.get(state.at);
    if (!token || token.face !== face(level, state, state.at)) return state;
    return { ...state, collected: state.collected | token.bit };
  }

  const start = (level) => collect(level, { at: level.start, rows: 0, columns: 0, collected: 0 });
  const won = (level, state) => state.at === level.exit && state.collected === level.all;

  function act(level, state, choice) {
    const x = state.at % level.width;
    const y = Math.floor(state.at / level.width);
    if (choice === 'flip') {
      const key = level.keys.get(state.at);
      if (!key) return null;
      const options = key.axis === 'row' ? { rows: state.rows ^ (1 << y) } : { columns: state.columns ^ (1 << x) };
      const next = { ...state, ...options };
      return walkable(level, next, state.at) ? collect(level, next) : null;
    }
    if (!Object.hasOwn(directions, choice)) return null;
    const direction = directions[choice];
    const nx = x + direction[0];
    const ny = y + direction[1];
    if (nx < 0 || ny < 0 || nx >= level.width || ny >= level.height) return null;
    const at = level.index(nx, ny);
    return walkable(level, state, at) ? collect(level, { ...state, at }) : null;
  }

  function solve(level, state = start(level), allowed = [...Object.keys(directions), 'flip']) {
    const queue = [{ state, previous: -1, move: null }];
    const tag = ({ at, rows, columns, collected }) => `${at}/${rows}/${columns}/${collected}`;
    const visited = new Set([tag(state)]);
    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      if (won(level, item.state)) {
        const trace = [];
        let step = i;
        while (queue[step].previous >= 0) {
          trace.push(queue[step].move);
          step = queue[step].previous;
        }
        return trace.reverse();
      }
      for (const move of allowed) {
        const next = act(level, item.state, move);
        if (!next) continue;
        const reference = tag(next);
        if (visited.has(reference)) continue;
        visited.add(reference);
        queue.push({ state: next, previous: i, move });
      }
    }
    return null;
  }

  const library = { directions, compile, start, face, walkable, won, act, solve };
  if (typeof module === 'object' && module.exports) module.exports = library;
  else root.FoldShore = library;
})(globalThis);
