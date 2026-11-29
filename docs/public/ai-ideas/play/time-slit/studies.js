(function (root) {
  'use strict';

  const tau = 2 * Math.PI;
  const palette = ['#ffb147', '#ff625a', '#91dfc8', '#7f8bff', '#d39cee'];

  function stage(ctx, width, height, center) {
    const vignette = ctx.createRadialGradient(width * .5, height * .44, 0, width * .52, height * .55, width * .66);
    vignette.addColorStop(0, center);
    vignette.addColorStop(1, '#080a12');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#c8d3f419';
    ctx.lineWidth = .6;
    const unit = width / 25;
    for (let x = unit / 2; x < width; x += unit) {
      for (let y = unit / 2; y < height; y += unit) {
        ctx.beginPath();
        ctx.moveTo(x - 1.1, y);
        ctx.lineTo(x + 1.1, y);
        ctx.moveTo(x, y - 1.1);
        ctx.lineTo(x, y + 1.1);
        ctx.stroke();
      }
    }
  }

  function orbiter(ctx, width, height, progress) {
    stage(ctx, width, height, '#191937');
    const cx = width * .5;
    const cy = height * .5;
    const sine = Math.sin;
    const cosine = Math.cos;
    const t = tau * progress;
    const orbit = (theta, offset, lift) => {
      const angle = theta + offset;
      const x = (cosine(angle) * .38 + .04 * sine(theta * 3 + offset + t)) * width;
      const y = (.225 * sine(theta * 2 + offset / 2 + t) + lift + .04 * cosine(angle)) * height;
      return [cx + x, cy + y];
    };

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 5; i++) {
      const shift = i * .46;
      const lift = (i - 2) * .078;
      const color = palette[i];
      ctx.beginPath();
      for (let n = 0; n <= 180; n++) {
        const [x, y] = orbit(tau * n / 180, shift, lift);
        if (n === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `${color}3c`;
      ctx.lineWidth = .9;
      ctx.stroke();

      const spin = (i % 2 ? -2 : 2) * t + shift;
      for (let tail = 46; tail >= 0; tail--) {
        const weight = 1 - tail / 47;
        const [x, y] = orbit(spin - tail * .027, shift, lift);
        ctx.beginPath();
        ctx.arc(x, y, .6 + 8 * weight * weight, 0, tau);
        ctx.fillStyle = color;
        ctx.globalAlpha = .07 + .24 * weight;
        ctx.fill();
      }
      const [x, y] = orbit(spin, shift, lift);
      ctx.globalAlpha = .88;
      ctx.beginPath();
      ctx.arc(x, y, 3.9, 0, tau);
      ctx.fillStyle = '#fff4dd';
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function tickets(ctx, width, height, progress) {
    stage(ctx, width, height, '#262228');
    const unit = width / 12;
    const loop = width + 5 * unit;
    for (let row = 0; row < 5; row++) {
      const direction = row % 2 ? -1 : 1;
      const y = height * (.12 + .16 * row);
      const h = height * .115;
      const phase = direction * progress * loop * (1 + (row % 3 === 2));
      for (let n = 0; n < 5; n++) {
        const base = n * loop / 5 + row * unit * .7;
        const x = ((base + phase) % loop + loop) % loop - 2.5 * unit;
        const color = palette[(n + row) % palette.length];
        const w = (1.6 + .2 * (n % 3)) * unit;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#1a1826';
        for (let mark = 0; mark < 2 + n; mark++) ctx.fillRect(x + w * .13 + mark * w * .113, y + h * .15, w * .045, h * .7);
        ctx.beginPath();
        ctx.arc(x + w, y + h / 2, h * .22, 0, tau);
        ctx.fill();
      }
      ctx.strokeStyle = '#efe1c140';
      ctx.beginPath();
      ctx.moveTo(0, y + h + 4);
      ctx.lineTo(width, y + h + 4);
      ctx.stroke();
    }
  }

  const studies = {
    orbiter: { name: '旋灯', duration: 6, width: 420, height: 272, draw: orbiter },
    tickets: { name: '票带', duration: 6, width: 420, height: 272, draw: tickets },
  };
  if (typeof module === 'object' && module.exports) module.exports = studies;
  else root.TimeSlitStudies = studies;
})(globalThis);
