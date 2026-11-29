(function (root) {
  'use strict';

  const isNode = typeof module === 'object' && module.exports;
  const { size, pinPosition } = isNode ? require('./loom') : root.ThreadLoom;
  const paper = Object.freeze({ width: 210, height: 297 });
  const WIDTH = 2480;
  const HEIGHT = 3508;
  const circle = 2 * Math.PI;

  function sample(ctx, source) {
    const side = Math.min(source.width, source.height);
    const pad = size * .072;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(source, (source.width - side) / 2, (source.height - side) / 2, side, side, pad, pad, size - 2 * pad, size - 2 * pad);
    return ctx.getImageData(0, 0, size, size).data;
  }

  function text(ctx, value, x, y, fontSize, shade = '#37302a', align = 'left', serif = false) {
    ctx.font = `${fontSize}px ${serif ? '"KaiTi", "STKaiti", serif' : '"Microsoft YaHei", "PingFang SC", sans-serif'}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = shade;
    ctx.fillText(value, x, y);
  }

  function mark(ctx, x, y, radius, color, stroke = false) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, circle);
    if (stroke) {
      ctx.strokeStyle = color;
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.fill();
    }
  }

  function panel(ctx, target, trail, pins, maxStep, alpha, toggle = {}) {
    const { width, height } = ctx.canvas;
    const turn = Math.min(width, height);
    const cx = width / 2;
    const cy = height / 2;
    const rim = turn * .425;
    const gutter = turn * .023;
    ctx.fillStyle = '#e8decb';
    ctx.fillRect(0, 0, width, height);
    mark(ctx, cx, cy, rim + gutter, '#faf5e9');
    ctx.lineWidth = turn * .0014;
    mark(ctx, cx, cy, rim + gutter, '#b29f86', true);
    const nails = Array.from({ length: pins }, (_, i) => pinPosition(i, pins, cx, cy, rim));
    const step = Math.max(0, Math.min(trail.length - 1, maxStep));

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rim, 0, circle);
    ctx.clip();
    if (toggle.source) ctx.drawImage(target, cx - rim, cy - rim, 2 * rim, 2 * rim);
    else {
      ctx.lineWidth = turn * .0016;
      ctx.strokeStyle = '#171514';
      ctx.globalAlpha = Math.min(.74, alpha * 2.25);
      for (let i = 1; i <= step; i++) {
        const a = nails[trail[i - 1]];
        const b = nails[trail[i]];
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    nails.forEach((p, i) => mark(ctx, p.x, p.y, turn * (i % 8 === 0 ? .002 : .0011), '#74685d'));
    if (toggle.marker && !toggle.source) {
      const start = nails[trail[step]];
      mark(ctx, start.x, start.y, turn * .0065, '#ad452f');
      if (step < trail.length - 1) {
        const next = nails[trail[step + 1]];
        ctx.strokeStyle = '#a2442b';
        ctx.lineWidth = turn * .00255;
        ctx.setLineDash([turn * .012, turn * .008]);
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(next.x, next.y);
        ctx.stroke();
        ctx.setLineDash([]);
        mark(ctx, next.x, next.y, turn * .004, '#ad452f');
      }
    }
    text(ctx, '1', cx, cy - rim - gutter - turn * .012, turn * .019, '#665649', 'center');
  }

  function template(ctx, pins, diameter) {
    const rx = ctx.canvas.width / paper.width;
    const ry = ctx.canvas.height / paper.height;
    const cx = 105;
    const cy = 144;
    const radius = diameter / 2;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.save();
    ctx.scale(rx, ry);
    text(ctx, '线画工坊', 13, 20, 10.3, '#352521', 'left', true);
    text(ctx, `${pins} 个钉位 · 直径 ${diameter.toFixed(0)} mm`, 196, 20, 3.9, '#81442b', 'right');
    ctx.fillStyle = '#a89a8b';
    ctx.fillRect(13, 30, 184, .25);
    text(ctx, '从顶端 1 号开始，顺时针编号。每个黑点中心是钉位。', 13, 38, 3.7, '#4e473f');
    ctx.lineWidth = .22;
    mark(ctx, cx, cy, radius, '#aaa091', true);
    const pitch = 2 * Math.PI * radius / pins;
    for (let i = 0; i < pins; i++) {
      const p = pinPosition(i, pins, cx, cy, radius);
      mark(ctx, p.x, p.y, i === 0 ? .55 : .36, i === 0 ? '#843827' : '#1f1e1d');
      const line = pinPosition(i, pins, cx, cy, radius + (i % 2 ? -3.2 : 3.35));
      text(ctx, String(i + 1), line.x, line.y, Math.min(2.3, pitch * 1.17), i === 0 ? '#843827' : '#352d28', 'center');
    }
    text(ctx, '按 100% 实际大小打印，先用直尺核对 50 mm。', 13, 255, 3.7, '#4e473f');
    text(ctx, '逐行跟着 CSV 钉号绕线。估算用线按直线距离，实际需给固定和绕钉留余量。', 13, 264, 3.4, '#4e473f');
    text(ctx, '50 mm', 13, 279, 3.3, '#4e473f');
    ctx.fillRect(37, 278.7, 50, .36);
    for (const x of [37, 87]) ctx.fillRect(x - .18, 276.4, .36, 4.8);
    ctx.restore();
  }

  const api = { paper, WIDTH, HEIGHT, sample, panel, text, template };
  if (isNode) module.exports = api;
  else root.ThreadPaint = api;
})(globalThis);
