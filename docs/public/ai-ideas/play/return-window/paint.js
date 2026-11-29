(function (root) {
  'use strict';

  const isNode = typeof module === 'object' && module.exports;
  const { title, duration, shots, clamp, smooth, activeAt, captionAt } = isNode ? require('./story') : root.ReturnWindow;
  const pi = Math.PI;

  function shownImage(image, width, height, shot, time, moving) {
    const t = moving ? smooth((time - shot.at) / (shot.end - shot.at)) : .33;
    const zoom = shot.zoom[0] * (1 - t) + shot.zoom[1] * t;
    const scale = (1 + zoom) * Math.max(width / image.width, height / image.height);
    const wide = image.width * scale;
    const tall = image.height * scale;
    return {
      left: -(wide - width) * shot.subject[0],
      top: -(tall - height) * shot.subject[1],
      wide, tall,
    };
  }

  function spark(ctx, x, y, radius, opacity, upward) {
    if (opacity < .015) return;
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius * 2.15);
    light.addColorStop(0, `rgba(249,231,201,${opacity * .55})`);
    light.addColorStop(1, 'rgba(249,231,201,0)');
    ctx.fillStyle = light;
    ctx.fillRect(x - radius * 2.15, y - radius * 2.15, radius * 4.3, radius * 4.3);
    ctx.beginPath();
    ctx.ellipse(x, y, radius * .41, radius * (upward ? .89 : 1.3), -.12, 0, pi * 2);
    ctx.fillStyle = `rgba(242,235,211,${opacity})`;
    ctx.fill();
  }

  function water(ctx, area, scene, time, height) {
    const at = (x, y) => [area.left + x * area.wide, area.top + y * area.tall];
    if (scene === 2) {
      const path = smooth((time - 34.7) / 3.45);
      const alpha = smooth((time - 34.6) / .5) * (1 - smooth((time - 37.7) / .5));
      if (alpha > .01) {
        const [x, y] = at(.757 - .092 * path, .677 - .213 * path);
        spark(ctx, x, y, (.009 - .0035 * path) * height, .68 * alpha, true);
      }
      return;
    }

    const upward = scene === 1 || time >= 7.0;
    const sceneStart = scene ? 14.2 : upward ? 7 : -3;
    const spread = scene ? .205 : .511;
    const left = scene ? .574 : .345;
    const top = scene ? .303 : .27;
    const down = scene ? .72 : .69;
    const intensity = scene ? .54 : upward ? .48 : .27;
    const life = scene ? 4.65 : upward ? 4.75 : 2.4;
    for (let i = 0; i < (scene ? 6 : 12); i++) {
      const phase = (time - sceneStart + i * 1.663) / (life + (i % 4) * .67);
      const cycle = Math.floor(phase);
      const t = phase - cycle;
      const u = i * .9271 + .416 * cycle;
      const wobble = .005 * Math.sin(pi * t * (i % 3 + 1));
      const x = left + spread * (u - Math.floor(u)) + wobble;
      const p = upward ? 1 - t : t;
      const y = top + (down - top) * p;
      const glow = intensity * smooth(t / .20) * smooth((1 - t) / .19);
      const [a, b] = at(x, y);
      spark(ctx, a, b, height * (.002 + (i % 4) * .00114), glow, upward);
    }
  }

  function shotPaint(ctx, image, width, height, i, time, moving) {
    const area = shownImage(image, width, height, shots[i], time, moving);
    ctx.drawImage(image, area.left, area.top, area.wide, area.tall);
    if (moving) water(ctx, area, i, time, height);
  }

  function typeset(ctx, width, height, time, showCaptions) {
    const headline = time < 3.05;
    const caption = showCaptions ? captionAt(time) : undefined;
    if (!headline && !caption) return;
    const front = ctx.createLinearGradient(0, 0, width * .72, 0);
    front.addColorStop(0, 'rgba(6,9,12,0.74)');
    front.addColorStop(.57, 'rgba(6,9,12,0.38)');
    front.addColorStop(1, 'rgba(6,9,12,0)');
    ctx.fillStyle = front;
    ctx.fillRect(0, 0, width, height);

    const left = width * .065;
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff2db';
    ctx.shadowColor = '#071018';
    ctx.shadowBlur = 4;
    if (headline) {
      ctx.globalAlpha = .45 + .55 * smooth(time / .48);
      ctx.font = `${width * .054}px "KaiTi", "STKaiti", serif`;
      ctx.fillText(title, left, height * .66);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#dcaf74';
      ctx.fillRect(left, height * .744, width * .125, height * .003);
    } else {
      ctx.globalAlpha = smooth((time - caption.at) / .32) * smooth((caption.end - time) / .37);
      const step = height * .071;
      ctx.font = `${width * .033}px "Microsoft YaHei", "PingFang SC", sans-serif`;
      caption.lines.forEach((line, i) => ctx.fillText(line, left, height * .70 + i * step));
    }
    ctx.restore();
  }

  function render(ctx, images, t, { captions = true, motion = true } = {}) {
    const { width, height } = ctx.canvas;
    const time = clamp(t, 0, duration);
    const i = activeAt(time);
    ctx.fillStyle = '#07090e';
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    if (i > 0 && time - shots[i].at < .84) {
      const cross = smooth((time - shots[i].at) / .84);
      shotPaint(ctx, images[i - 1], width, height, i - 1, time, motion);
      ctx.globalAlpha = cross;
    }
    shotPaint(ctx, images[i], width, height, i, time, motion);
    ctx.restore();
    typeset(ctx, width, height, time, captions);
    const end = smooth((time - 40.75) / 1.25);
    if (end) {
      ctx.fillStyle = `rgba(7,10,12,${end})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  if (isNode) module.exports = { render };
  else root.ReturnWindowFilm = { render };
})(globalThis);
