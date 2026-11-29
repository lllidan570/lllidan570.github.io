(function (root) {
  'use strict';

  const isNode = typeof module === 'object' && module.exports;
  const R = isNode ? require('./puzzle') : root.RiverPuzzle;
  const colors = ['#efd8a5', '#acc6ac', '#e0a889', '#cfbbd7', '#a4c8c4', '#e6bf9e', '#c8d09a', '#dfb4be', '#c1bfda'];

  function layout(ctx, level) {
    const { width, height } = ctx.canvas;
    const unit = Math.min((width - 102) / level.width, (height - 57) / level.height);
    const left = (width - level.width * unit) / 2;
    const top = (height - level.height * unit) / 2;
    return { unit, left, top };
  }

  function line(ctx, x1, y1, x2, y2) {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  }

  function water(ctx, x, y, unit, bits, dark = false) {
    if (!bits) return;
    const cx = x + unit / 2;
    const cy = y + unit / 2;
    ctx.beginPath();
    for (const dir of R.directions) {
      if (bits & dir.bit) line(ctx, cx, cy, cx + dir.x * unit / 2, cy + dir.y * unit / 2);
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = dark ? '#78bcbc' : '#378b96';
    ctx.lineWidth = unit * .23;
    ctx.stroke();
    ctx.strokeStyle = dark ? '#d7e6d2' : '#a0d1cc';
    ctx.lineWidth = unit * .075;
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  function cell(ctx, x, y, unit, bits, paint, start = false) {
    ctx.fillStyle = paint;
    ctx.fillRect(x + 1, y + 1, unit - 2, unit - 2);
    water(ctx, x, y, unit, bits, start);
  }

  function bridgeText(ctx, value, x, y, size, color, font = '"Microsoft YaHei", sans-serif') {
    ctx.font = `${size}px ${font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  }

  function map(ctx, level, moves, ghost, isCorrect) {
    const { width, height } = ctx.canvas;
    const { unit, left, top } = layout(ctx, level);
    const xy = (at) => [left + (at % level.width) * unit, top + Math.floor(at / level.width) * unit];
    ctx.fillStyle = '#244549';
    ctx.fillRect(0, 0, width, height);
    for (let at = 0; at < level.map.length; at++) {
      if (!level.map[at]) continue;
      const [x, y] = xy(at);
      cell(ctx, x, y, unit, 0, '#365356');
      ctx.fillStyle = '#9ba79e8a';
      ctx.fillRect(x + unit / 2 - 1, y + unit / 2 - 1, 2, 2);
    }
    for (const place of moves) {
      for (const { at, water: bits } of place.squares) {
        const [x, y] = xy(at);
        cell(ctx, x, y, unit, bits, colors[place.piece], isCorrect);
      }
    }
    if (ghost) {
      const { cells } = level.parts[ghost.piece].turns[ghost.turn];
      ctx.save();
      ctx.globalAlpha = .73;
      for (const temp of cells) {
        const x = left + (ghost.x + temp.x) * unit;
        const y = top + (ghost.y + temp.y) * unit;
        cell(ctx, x, y, unit, temp.water, ghost.valid ? '#d6e1b7' : '#d18779');
      }
      ctx.restore();
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = ghost.valid ? '#f4e9af' : '#f4a89b';
      for (const temp of cells) ctx.strokeRect(left + (ghost.x + temp.x) * unit + 2, top + (ghost.y + temp.y) * unit + 2, unit - 4, unit - 4);
      ctx.setLineDash([]);
    }

    for (const at of [level.inlet, level.exit]) {
      const [x, y] = xy(at);
      const side = R.directions.find((d) => level.outer[at] & d.bit);
      const from = at === level.inlet;
      const x0 = x + unit / 2 + side.x * unit / 2;
      const y0 = y + unit / 2 + side.y * unit / 2;
      const length = Math.min(34, unit * .35);
      const x1 = x0 + side.x * length;
      const y1 = y0 + side.y * length;
      const facing = from ? -1 : 1;
      const tipX = from ? x0 : x1;
      const tipY = from ? y0 : y1;
      ctx.beginPath();
      line(ctx, x0, y0, x1, y1);
      line(ctx, tipX, tipY, tipX - side.x * facing * 7 + side.y * 4, tipY - side.y * facing * 7 - side.x * 4);
      line(ctx, tipX, tipY, tipX - side.x * facing * 7 - side.y * 4, tipY - side.y * facing * 7 + side.x * 4);
      ctx.strokeStyle = from ? '#e6d9ae' : '#ade2cd';
      ctx.lineWidth = 2;
      ctx.stroke();
      bridgeText(ctx, from ? '来水' : '出水', (x1 + x0) / 2, (y1 + y0) / 2 - 14, 13.5, '#e7e5cf');
    }
  }

  function tile(ctx, variant, piece) {
    const { width, height } = ctx.canvas;
    ctx.clearRect(0, 0, width, height);
    const unit = Math.min((width - 8) / variant.width, (height - 8) / variant.height, height * .52);
    const left = (width - unit * variant.width) / 2;
    const top = (height - unit * variant.height) / 2;
    for (const { x, y, water: bits } of variant.cells) cell(ctx, left + x * unit, top + y * unit, unit, bits, colors[piece]);
  }

  const api = { map, tile, layout, bridgeText };
  if (isNode) module.exports = api;
  else root.RiverPaint = api;
})(globalThis);
