(function (root) {
  'use strict';

  const { angle, RADIUS, dialPoint, halfHeight } = typeof module === 'object' && module.exports ? require('./dial') : root.SunSign;
  const WIDTH = 1000;
  const HEIGHT = 765;
  const MID_X = WIDTH / 2;
  const MID_Y = HEIGHT / 2;
  const SCALE = 2.95;
  const ink = '#1c3939';
  const muted = '#4c6159';
  const pale = '#b5baab';
  const rust = '#9d462d';
  const paper = '#fbf8ee';
  const sx = (x) => MID_X + x * SCALE;
  const sy = (y) => MID_Y - y * SCALE;

  function line(ctx, x, y, u, v, color, width = 1) {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.stroke();
  }

  function label(ctx, value, x, y, size, color, align = 'center') {
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.font = `${size}px "Microsoft YaHei", "PingFang SC", sans-serif`;
    ctx.fillText(value, x, y);
  }

  function circle(ctx, x, y, radius, fill, border = fill, width = 1) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function engraving(ctx, latitude, declination) {
    const height = halfHeight(latitude);
    ctx.beginPath();
    ctx.ellipse(MID_X, MID_Y, RADIUS * SCALE, height * SCALE, 0, 0, Math.PI * 2);
    ctx.strokeStyle = pale;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.setLineDash([3, 8]);
    line(ctx, sx(-RADIUS), MID_Y, sx(RADIUS), MID_Y, pale);
    line(ctx, MID_X, sy(height), MID_X, sy(-height), pale);
    ctx.setLineDash([]);

    const phi = latitude * angle;
    for (let minute = 0; minute < 1440; minute += 15) {
      const hourAngle = (minute / 4 - 180) * angle;
      const daylight = Math.sin(phi) * Math.sin(declination) + Math.cos(phi) * Math.cos(declination) * Math.cos(hourAngle) > 0;
      const whole = minute % 60 === 0;
      const half = minute % 30 === 0;
      const { x, y } = dialPoint(latitude, minute);
      const nx = x / RADIUS ** 2;
      const ny = y / height ** 2;
      const length = Math.hypot(nx, ny);
      const ux = nx / length;
      const uy = ny / length;
      const depth = whole ? 4 : half ? 2.4 : 1.4;
      const color = daylight ? (minute === 720 ? rust : ink) : '#aaa697';
      line(ctx, sx(x - depth * ux), sy(y - depth * uy), sx(x), sy(y), color, whole ? 2.3 : 1.25);
      if (whole) label(ctx, String(minute / 60).padStart(2, '0'), sx(x + 9 * ux), sy(y + 7.9 * uy), 21, color);
    }

    line(ctx, 107, 137, 107, 81, ink, 1.8);
    line(ctx, 107, 81, 101, 96, ink, 1.8);
    line(ctx, 107, 81, 113, 96, ink, 1.8);
    label(ctx, '真北', 107, 59, 23, ink);
    label(ctx, '西', 105, MID_Y, 21, muted);
    label(ctx, '东', WIDTH - 105, MID_Y, 21, muted);
    line(ctx, MID_X, sy(-44), MID_X, sy(44), rust, 1.36);
    for (let n = -44; n <= 44; n++) {
      const major = n % 10 === 0;
      const y = sy(n);
      line(ctx, MID_X, y, MID_X + (major ? 10 : n % 5 === 0 ? 6.5 : 3.8), y, rust, major ? 1.5 : .75);
      if (major) label(ctx, n > 0 ? `+${n}` : String(n), MID_X - 7, y, 14.3, rust, 'right');
    }
  }

  function draw(ctx, latitude, state) {
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    engraving(ctx, latitude, state.declination);
    const startX = sx(state.base.x);
    const startY = sy(state.base.y);

    if (state.tip) {
      const distance = Math.min(5, state.reach);
      const tipX = startX + (sx(state.reading.x) - startX) * distance;
      const tipY = startY + (sy(state.reading.y) - startY) * distance;
      const readingX = sx(state.reading.x);
      const readingY = sy(state.reading.y);
      ctx.save();
      ctx.beginPath();
      ctx.rect(22, 24, WIDTH - 44, HEIGHT - 48);
      ctx.clip();
      ctx.lineCap = 'round';
      line(ctx, startX, startY, tipX, tipY, '#18383830', 10);
      line(ctx, startX, startY, tipX, tipY, ink, 3.5);
      ctx.restore();
      if (state.reach < 1) {
        ctx.setLineDash([7, 7]);
        line(ctx, tipX, tipY, readingX, readingY, muted, 2);
        ctx.setLineDash([]);
      }
      circle(ctx, readingX, readingY, 7.2, paper, rust, 3.1);
    }
    circle(ctx, startX, startY, 8, rust, paper, 1.75);
  }

  const api = { WIDTH, HEIGHT, draw };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SunSignPaint = api;
})(globalThis);
