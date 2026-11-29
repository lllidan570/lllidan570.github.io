(function (root, build) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = build();
  else root.NeedleGame = build();
})(globalThis, function () {
  'use strict';

  const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]];

  function makeBoard(name, rows, description) {
    const width = rows[0].length;
    const height = rows.length;
    if (rows.some((row) => row.length !== width) || width * height > 30) throw new Error('Invalid board dimensions');
    const tiles = rows.join('');
    const start = tiles.indexOf('S');
    if (start === -1 || start !== tiles.lastIndexOf('S')) throw new Error('A unique starting point is required');
    const nodes = Array.from(tiles, (tile, id) => tile === '-' ? null : { id, x: id % width, y: Math.floor(id / width), value: Number(tile) || 0, flag: 1 << id });
    const edges = [];
    const links = nodes.map(() => new Map());
    const neighbor = (node, dx, dy) => {
      const x = node.x + dx;
      const y = node.y + dy;
      return x >= 0 && x < width && y >= 0 && y < height ? nodes[y * width + x] : null;
    };
    for (const node of nodes.filter(Boolean)) {
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        const other = neighbor(node, dx, dy);
        if (!other) continue;
        const flag = 1 << edges.length;
        edges.push({ from: node.id, to: other.id, flag });
        links[node.id].set(other.id, flag);
        links[other.id].set(node.id, flag);
      }
    }
    if (edges.length > 30) throw new Error('At most 30 seams can fit in a board');
    const paths = nodes.map((node) => {
      const routes = [];
      if (!node) return routes;
      for (const [dx, dy] of directions) {
        const first = neighbor(node, dx, dy);
        if (!first) continue;
        const step = links[node.id].get(first.id);
        routes.push({ to: first.id, nodes: [first], mask: step, visited: first.flag, long: false });
        const second = neighbor(first, dx, dy);
        if (!second) continue;
        const span = links[first.id].get(second.id);
        routes.push({ to: second.id, nodes: [first, second], mask: step | span, visited: first.flag | second.flag, long: true });
      }
      return routes;
    });
    return { name, width, height, nodes, edges, paths, start, description };
  }

  const boards = [
    makeBoard('九针', ['2.3', '2S2', '1.2'], '九个针眼，线轴落在正中。回到走过的针眼，也可以从它旁边的空线继续走。'),
    makeBoard('窗格', ['..1.', '.S12', '1.22', '.21.'], '两个得分环有时排成一线。长针一手穿过两个针眼，两个环都可以拿走。'),
    makeBoard('岔湾', ['-3.1-', '...1.', '..S.3', '2.-23', '-..3-'], '水湾隔断了一段直路。走到狭窄针眼前，先看看下一手还能往哪边去。'),
  ];

  function start(board) {
    return { at: board.start, used: 0, visited: board.nodes[board.start].flag, tokens: 3, turn: 0, scores: [0, 0], last: null };
  }

  function possible(route, used, hasLong) {
    return !(route.mask & used) && (!route.long || hasLong);
  }

  function points(route, visited) {
    return route.nodes.reduce((earned, node) => earned + (visited & node.flag ? 0 : node.value), 0);
  }

  function legalMoves(board, state) {
    const hasLong = (state.tokens >> state.turn) & 1;
    return board.paths[state.at].filter((route) => possible(route, state.used, hasLong)).map((route) => ({
      to: route.to, long: route.long, gain: points(route, state.visited),
    }));
  }

  function play(board, state, destination) {
    const route = board.paths[state.at].find(({ to }) => to === destination);
    if (!route || !possible(route, state.used, (state.tokens >> state.turn) & 1)) return null;
    const gain = points(route, state.visited);
    const scores = state.scores.map((score, i) => i === state.turn ? score + gain : score);
    return {
      at: route.to,
      used: state.used | route.mask,
      visited: state.visited | route.visited,
      tokens: route.long ? (state.tokens & ~(1 << state.turn)) : state.tokens,
      turn: 1 - state.turn,
      scores,
      last: { from: state.at, through: route.nodes.map(({ id }) => id), player: state.turn, long: route.long, gain },
    };
  }

  function createJudge(board) {
    const cache = new Map();
    const nodeCount = board.nodes.length;

    function search(at, used, visited, ownLong, otherLong) {
      // The start point and endpoints of used edges determine visited, so it adds no information to the cache key.
      const key = (used * nodeCount + at) * 4 + ownLong + otherLong * 2;
      const previous = cache.get(key);
      if (previous !== undefined) return previous;
      let best = -Infinity;
      for (const route of board.paths[at]) {
        if (!possible(route, used, ownLong)) continue;
        const gain = points(route, visited) - search(route.to, used | route.mask, visited | route.visited, otherLong, route.long ? 0 : ownLong);
        best = Math.max(gain, best);
      }
      const resolved = best === -Infinity ? 0 : best;
      cache.set(key, resolved);
      return resolved;
    }

    return (state) => {
      const ownLong = (state.tokens >> state.turn) & 1;
      const otherLong = (state.tokens >> (1 - state.turn)) & 1;
      return board.paths[state.at].filter((route) => possible(route, state.used, ownLong)).map((route) => {
        const gain = points(route, state.visited);
        const remaining = search(route.to, state.used | route.mask, state.visited | route.visited, otherLong, route.long ? 0 : ownLong);
        return { to: route.to, long: route.long, gain, margin: state.scores[state.turn] - state.scores[1 - state.turn] + gain - remaining };
      }).sort((a, b) => b.margin - a.margin || b.gain - a.gain || Number(a.long) - Number(b.long) || a.to - b.to);
    };
  }

  return { boards, start, legalMoves, play, createJudge };
});
