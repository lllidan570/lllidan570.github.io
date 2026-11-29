(function (root, build) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = build();
  else root.NeedleCloth = build();
})(globalThis, function () {
  'use strict';

  const threads = ['#a03f35', '#255d83'];
  const highlights = ['#e39a6c', '#7db1bb'];

  function point(board, id) {
    const node = board.nodes[id];
    const step = .66 / (Math.max(board.width, board.height) - 1);
    return [.5 + (node.x - (board.width - 1) / 2) * step, .5 + (node.y - (board.height - 1) / 2) * step];
  }

  function stitch(ctx, x1, y1, x2, y2, color, width, dash = []) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function ring(ctx, x, y, radius, fill, border, width) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fillStyle = fill;
    ctx.fill();
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }

  function draw(ctx, size, board, history, available, preview = null) {
    const state = history.at(-1);
    const paper = ctx.createLinearGradient(0, 0, size, size);
    paper.addColorStop(0, '#f8efd7');
    paper.addColorStop(.49, '#e9ddbd');
    paper.addColorStop(1, '#dec9a3');
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 100; i++) {
      const at = (i + .5) * size / 100;
      stitch(ctx, 0, at, size, at, i % 4 ? '#fff3ce45' : '#775e3921', size * .0017);
      stitch(ctx, at, 0, at, size, i % 4 ? '#fff3ce2b' : '#775e391d', size * .0015);
    }
    const inset = size * .047;
    ctx.strokeStyle = '#9d8258';
    ctx.lineWidth = size * .0032;
    ctx.strokeRect(inset, inset, size - inset * 2, size - inset * 2);
    ctx.strokeStyle = '#9d825887';
    ctx.lineWidth = size * .0016;
    ctx.strokeRect(inset * 1.24, inset * 1.24, size - inset * 2.48, size - inset * 2.48);
    const positions = board.nodes.map((node, i) => node ? point(board, i).map((p) => p * size) : null);
    const rowLabel = (id, language) => {
      ctx.fillStyle = '#6d5a43';
      ctx.font = `${size * .025}px Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const fake = .5 + (id - ((language === 'row' ? board.height : board.width) - 1) / 2) * .66 / (Math.max(board.width, board.height) - 1);
      if (language === 'row') ctx.fillText(String(id + 1), size * .105, fake * size);
      else ctx.fillText(String.fromCharCode(65 + id), fake * size, size * .102);
    };
    for (let i = 0; i < board.width; i++) rowLabel(i, 'column');
    for (let i = 0; i < board.height; i++) rowLabel(i, 'row');
    for (const { from, to } of board.edges) {
      stitch(ctx, ...positions[from], ...positions[to], '#aa9171', size * .0036, [size * .007, size * .0065]);
    }
    for (const turn of history.slice(1)) {
      const { from, through, player } = turn.last;
      let cursor = from;
      for (const node of through) {
        const [x1, y1] = positions[cursor];
        const [x2, y2] = positions[node];
        stitch(ctx, x1 + size * .002, y1 + size * .003, x2 + size * .002, y2 + size * .003, '#46302262', size * .016);
        stitch(ctx, x1, y1, x2, y2, threads[player], size * .01422);
        stitch(ctx, x1, y1 - size * .003, x2, y2 - size * .003, highlights[player], size * .003, [size * .004, size * .007]);
        cursor = node;
      }
    }
    if (preview !== null) {
      stitch(ctx, ...positions[state.at], ...positions[preview], `${threads[state.turn]}aa`, size * .011, [size * .009, size * .009]);
    }
    const moveTo = new Map(available.map((move) => [move.to, move]));
    for (const node of board.nodes.filter(Boolean)) {
      const [x, y] = positions[node.id];
      const already = Boolean(state.visited & node.flag);
      const move = moveTo.get(node.id);
      if (move) {
        if (move.long) {
          ctx.setLineDash([size * .008, size * .005]);
          ring(ctx, x, y, size * .04, '#f7ecd166', threads[state.turn], size * .003);
          ctx.setLineDash([]);
        } else ring(ctx, x, y, size * .04, '#f7ecd15a', threads[state.turn], size * .003);
      }
      if (node.value && !already) {
        ring(ctx, x, y, size * .0265, '#faf3d8', '#9e7736', size * .0031);
        ctx.fillStyle = '#694923';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `700 ${size * .032}px Consolas, monospace`;
        ctx.fillText(String(node.value), x, y + size * .002);
      } else {
        ring(ctx, x, y, size * .0137, already ? '#725b47' : '#9b8062', already ? '#4f3a2f' : null, size * .002);
        ring(ctx, x - size * .003, y - size * .003, size * .004, '#ceb893');
      }
    }
    const [x, y] = positions[state.at];
    ring(ctx, x + size * .003, y + size * .005, size * .0296, '#6d422b67');
    ring(ctx, x, y, size * .0296, '#695444', '#442f24', size * .0035);
    ring(ctx, x, y, size * .0226, '#e6d0a4', threads[state.turn], size * .004);
    ring(ctx, x, y, size * .011, '#927456', '#f8e6bc', size * .0017);
  }

  return { point, draw };
});
