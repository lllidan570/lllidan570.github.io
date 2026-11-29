(function (root, build) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = build();
  else root.SandPlate = build();
})(globalThis, function () {
  'use strict';

  const gold = ['#f3d6a3', '#ead7a7', '#bea274', '#b77d51', '#a7916b', '#faf0b7'];
  const negative = [106, 173, 188];
  const positive = [242, 153, 101];
  const base = [15, 32, 43];

  function drawField(ctx, field, x, y, edge) {
    const { values, size, peak } = field;
    const cell = edge / size;
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        const u = values[(row * size + col) * 3];
        const tint = u < 0 ? negative : positive;
        const amount = peak ? Math.min(1, Math.abs(u) / peak) ** .71 : 0;
        const rgb = base.map((value, i) => Math.round(value + (tint[i] - value) * amount));
        ctx.fillStyle = `rgb(${rgb.join(',')})`;
        ctx.fillRect(x + col * cell, y + row * cell, cell + .5, cell + .5);
      }
    }
  }

  function drawSand(ctx, grains, x, y, edge) {
    for (let i = 0; i < grains.length; i += 4) {
      const salt = grains[i + 3];
      const scale = edge / 590;
      const rx = (.48 + .99 * salt) * scale;
      const ry = (.53 + .81 * grains[i + 2]) * scale;
      const px = x + grains[i] * edge + Math.sin(i * 8.31) * .92 * scale;
      const py = y + grains[i + 1] * edge + Math.cos(i * 3.63) * .92 * scale;
      ctx.fillStyle = gold[Math.min(gold.length - 1, Math.floor(salt * gold.length))];
      ctx.globalAlpha = .55 + salt * .39;
      ctx.fillRect(px, py, rx, ry);
    }
    ctx.globalAlpha = 1;
  }

  function draw(ctx, area, field, grains, mode = 'sand') {
    const { x, y, edge } = area;
    const margin = edge * .035;
    const innerX = x + margin;
    const innerY = y + margin;
    const surface = edge - margin * 2;
    const metal = ctx.createLinearGradient(x, y, x + edge, y + edge);
    metal.addColorStop(0, '#827d66');
    metal.addColorStop(.25, '#4b574f');
    metal.addColorStop(.85, '#2b403e');
    metal.addColorStop(1, '#877858');
    ctx.fillStyle = metal;
    ctx.fillRect(x, y, edge, edge);
    const glass = ctx.createRadialGradient(x + .44 * edge, y + .36 * edge, .07 * edge, x + .53 * edge, y + .54 * edge, edge * .72);
    glass.addColorStop(0, '#263f48');
    glass.addColorStop(.65, '#172f3d');
    glass.addColorStop(1, '#112433');
    ctx.fillStyle = glass;
    ctx.fillRect(innerX, innerY, surface, surface);

    ctx.save();
    ctx.beginPath();
    ctx.rect(innerX, innerY, surface, surface);
    ctx.clip();
    if (mode === 'sand') drawSand(ctx, grains, innerX, innerY, surface);
    else drawField(ctx, field, innerX, innerY, surface);
    ctx.restore();

    ctx.strokeStyle = '#a89b749e';
    ctx.lineWidth = Math.max(1, edge * .002);
    ctx.strokeRect(innerX - .5, innerY - .5, surface + 1, surface + 1);
    ctx.strokeStyle = '#323c36';
    ctx.strokeRect(x + .5, y + .5, edge - 1, edge - 1);
    ctx.fillStyle = '#1b2422';
    const r = edge * .0044;
    for (const cx of [x + margin / 2, x + edge - margin / 2]) for (const cy of [y + margin / 2, y + edge - margin / 2]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b6a378';
      ctx.lineWidth = edge * .0009;
      ctx.beginPath();
      ctx.moveTo(cx - r * .55, cy + r * .4);
      ctx.lineTo(cx + r * .55, cy - r * .4);
      ctx.stroke();
    }
  }

  return { draw };
});
