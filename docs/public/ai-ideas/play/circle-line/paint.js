(function (root) {
  'use strict';

  const isNode = typeof module === 'object' && module.exports;
  const L = isNode ? require('./links') : root.CircleLine;
  const ink = { bg: '#182731', grid: '#6e909733', rule: '#abc4bf85', label: '#e3e9d5', arm: '#5ba7a1', side: '#d29b78', driver: '#f1c875', variable: '#ef8170', guide: '#b8d8ba', pen: '#faeee0' };

  function mapping(width, height) {
    const px = width * .206;
    const py = height / 2;
    const scale = Math.min(width / 145, height / 170);
    return { px, py, scale, project: ({ x, y }) => ({ x: px + x * scale, y: py + y * scale }) };
  }

  function text(ctx, value, x, y, font, color, align = 'left') {
    ctx.font = font;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  }

  function line(ctx, a, b, color, width = 1) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function ring(ctx, point, radius, fill, stroke, wide = 1) {
    ctx.beginPath();
    ctx.arc(point.x, point.y, radius, 0, 2 * Math.PI);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = wide; ctx.stroke(); }
  }

  function paint(ctx, data, path, drawFull = true) {
    const { width, height } = ctx.canvas;
    const { project, scale } = mapping(width, height);
    const out = Object.fromEntries(['O', 'C', 'P', 'Q', 'U', 'V'].map((key) => [key, project(data[key])]));
    ctx.fillStyle = ink.bg;
    ctx.fillRect(0, 0, width, height);
    const spacing = scale * 10;
    ctx.beginPath();
    for (let x = out.O.x % spacing; x <= width; x += spacing) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
    for (let y = out.O.y % spacing; y <= height; y += spacing) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
    ctx.strokeStyle = ink.grid;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.save();
    ctx.setLineDash([6, 8]);
    ring(ctx, out.C, L.crank * scale, null, ink.rule, 1.2);
    const targetX = project({ x: L.guide, y: 0 }).x;
    line(ctx, { x: targetX, y: 18 }, { x: targetX, y: height - 18 }, ink.rule);
    line(ctx, out.O, out.C, '#acbdba9b', 1.3);
    ctx.restore();

    if (drawFull && path.length) {
      ctx.beginPath();
      for (let i = 0; i < path.length; i++) {
        const point = project(path[i].Q);
        if (!i) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      }
      ctx.strokeStyle = data.error ? '#ffa793' : ink.guide;
      ctx.lineWidth = Math.max(1.5, scale * .87);
      ctx.stroke();
    }

    ctx.lineCap = 'round';
    for (const [from, to, type] of L.members) {
      const shade = type === 'variable' && data.error === 0 ? ink.side : ink[type];
      line(ctx, out[from], out[to], '#0e171a90', scale * 3.65);
      line(ctx, out[from], out[to], shade, scale * 2.55);
      line(ctx, out[from], out[to], '#fbf5d478', Math.max(1, scale * .23));
    }
    const locations = { O: [-6, 20], C: [6, 20], P: [13, -15], Q: [-16, 13], U: [9, 19], V: [10, -18] };
    for (const [name, point] of Object.entries(out)) {
      const anchor = name === 'O' || name === 'C';
      const fill = name === 'P' ? ink.driver : name === 'Q' ? ink.pen : anchor ? '#c9d8cf' : '#c5cdc2';
      ring(ctx, point, scale * (anchor ? 2.2 : name === 'P' || name === 'Q' ? 2.7 : 1.75), fill, '#111f26', Math.max(2, scale * .5));
      if (anchor) ring(ctx, point, Math.max(1, scale * .5), '#283942');
      const [dx, dy] = locations[name];
      text(ctx, name, point.x + dx * scale / 4, point.y + dy * scale / 4, `${Math.max(11, scale * 4)}px "Segoe UI", sans-serif`, name === 'P' ? ink.driver : ink.label, 'center');
    }
    ctx.lineCap = 'butt';
  }

  function deviation(ctx, path, active) {
    const { width, height } = ctx.canvas;
    const left = 48, right = width - 17, top = 11, bottom = height - 29;
    const magnitude = Math.max(1, Math.ceil(Math.max(...path.map(({ drift }) => Math.abs(drift)))));
    const x = (degree) => left + (degree + L.sweep) / (2 * L.sweep) * (right - left);
    const y = (mm) => top + (magnitude - mm) / (2 * magnitude) * (bottom - top);
    ctx.fillStyle = '#f8f0dd';
    ctx.fillRect(0, 0, width, height);
    for (const mm of [-magnitude, 0, magnitude]) {
      line(ctx, { x: left, y: y(mm) }, { x: right, y: y(mm) }, mm ? '#b5b5a4' : '#827c70');
      text(ctx, String(mm), left - 7, y(mm), '14px "Segoe UI", sans-serif', '#4b554b', 'right');
    }
    for (const degree of [-L.sweep, 0, L.sweep]) text(ctx, `${degree}°`, x(degree), height - 12, '14px "Segoe UI", sans-serif', '#4b554b', 'center');
    ctx.beginPath();
    path.forEach(({ degrees, drift }, i) => {
      if (i === 0) ctx.moveTo(x(degrees), y(drift));
      else ctx.lineTo(x(degrees), y(drift));
    });
    ctx.strokeStyle = '#a94c37';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ring(ctx, { x: x(active.degrees), y: y(active.drift) }, 4.2, '#a94c37', '#fff7e3', 1);
  }

  const api = { mapping, paint, deviation, text };
  if (isNode) module.exports = api;
  else root.CircleLinePaint = api;
})(globalThis);
