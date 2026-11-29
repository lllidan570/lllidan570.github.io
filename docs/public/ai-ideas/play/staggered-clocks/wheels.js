(function (root, build) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = build(require('./rhythm'));
  else root.ClockWheels = build(root.ClockRhythm);
})(globalThis, function (rhythm) {
  'use strict';

  const tau = Math.PI * 2;

  function circle(ctx, x, y, r, fill, border, width) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (border) { ctx.strokeStyle = border; ctx.lineWidth = width; ctx.stroke(); }
  }

  function text(ctx, value, x, y, size, color, align = 'center') {
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.font = `${size}px ${globalThis.CLOCK_WHEEL_FONT || 'Consolas, monospace'}`;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  }

  function draw(ctx, x, y, size, pattern, position, running = true) {
    ctx.save();
    ctx.translate(x, y);
    const pad = size * .035;
    const ox = size * .5;
    const oy = size * .51;
    const glow = ctx.createRadialGradient(ox, oy, size * .08, size * .54, size * .53, size * .73);
    glow.addColorStop(0, '#2b3447');
    glow.addColorStop(.55, '#1b2334');
    glow.addColorStop(1, '#101724');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#526176';
    ctx.lineWidth = Math.max(1, size * .0013);
    ctx.strokeRect(pad, pad, size - 2 * pad, size - 2 * pad);
    for (const i of [-1, 1]) for (const j of [-1, 1]) {
      circle(ctx, ox + i * size * .428, oy + j * size * .428, size * .0051, '#232e42', '#708094', size * .0013);
    }
    const periods = [.379, .296, .214];
    const terms = Math.floor(position);
    const progress = position - terms;
    pattern.tracks.forEach((track, i) => {
      const length = track.steps.length;
      const radius = size * periods[i];
      const tint = rhythm.instruments[i].color;
      const active = terms % length;
      const opacity = track.mute ? .28 : 1;
      ctx.globalAlpha = opacity;
      circle(ctx, ox, oy, radius, null, `${tint}31`, size * .004);
      circle(ctx, ox, oy, radius - size * .014, null, '#6a7b8f55', size * .001);
      const arm = -Math.PI / 2 + (active + progress) * tau / length;
      ctx.beginPath();
      ctx.arc(ox, oy, radius, -Math.PI / 2, arm);
      ctx.strokeStyle = `${tint}91`;
      ctx.lineWidth = size * .0032;
      ctx.stroke();
      track.steps.forEach((strike, on) => {
        const angle = -Math.PI / 2 + on * tau / length;
        const px = ox + Math.cos(angle) * radius;
        const py = oy + Math.sin(angle) * radius;
        if (on === active && running) {
          ctx.save();
          ctx.shadowColor = tint;
          ctx.shadowBlur = size * .022;
          circle(ctx, px, py, size * (.013 + (strike ? .01 * (1 - progress) : .003)), strike ? tint : '#27374e', tint, size * .0018);
          ctx.restore();
        } else if (strike) {
          circle(ctx, px, py, size * (strike === 2 ? .0127 : .009), strike === 2 ? tint : `${tint}80`, tint, size * .0011);
        } else {
          circle(ctx, px, py, size * .0053, '#4b5360', `${tint}72`, size * .001);
        }
        if (on === 0) circle(ctx, px, py, size * .02, null, `${tint}a5`, size * .001);
      });
      const handX = ox + Math.cos(arm) * (radius - size * .038);
      const handY = oy + Math.sin(arm) * (radius - size * .038);
      circle(ctx, handX, handY, size * .0042, tint);
    });
    ctx.globalAlpha = 1;
    circle(ctx, ox, oy, size * .132, '#101a29', '#4e6177', size * .0018);
    circle(ctx, ox, oy, size * .121, null, '#3e5569', size * .00125);
    const total = rhythm.cycle(pattern);
    text(ctx, String(terms % total + 1).padStart(2, '0'), ox, oy - size * .022, size * .051, '#f4dfa4');
    text(ctx, `/ ${total}`, ox, oy + size * .042, size * .025, '#95aac0');
    ctx.restore();
  }

  return { draw };
});
