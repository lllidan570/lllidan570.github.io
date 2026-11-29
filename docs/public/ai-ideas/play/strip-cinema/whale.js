(function (root) {
  'use strict';

  const tau = 2 * Math.PI;
  const cream = '#f5e3bd';
  const light = '#fbb16c';
  const blue = '#0a4449';
  const dark = '#103537';

  function disk(ctx, x, y, r, color) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function surface(ctx, wave) {
    ctx.beginPath();
    ctx.moveTo(0, 125);
    for (let x = 0; x <= 960; x += 6) ctx.lineTo(x, 115 + 10 * Math.sin(x / 66 + wave) + 5 * Math.sin(x / 131 - wave));
    ctx.lineTo(960, 450);
    ctx.lineTo(0, 450);
    ctx.closePath();
  }

  function background(ctx, wave) {
    ctx.fillStyle = '#edcf9c';
    ctx.fillRect(0, 0, 960, 450);
    const glow = ctx.createLinearGradient(0, 0, 0, 231);
    glow.addColorStop(0, '#edb47c');
    glow.addColorStop(1, '#f4dcaa');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 960, 450);
    disk(ctx, 746, 122, 70, '#ffebc1');
    surface(ctx, wave);
    const water = ctx.createLinearGradient(0, 106, 0, 450);
    water.addColorStop(0, '#337877');
    water.addColorStop(.48, '#175d65');
    water.addColorStop(1, '#0c404a');
    ctx.fillStyle = water;
    ctx.fill();
    ctx.strokeStyle = '#fff0c6b0';
    ctx.lineWidth = 1.7;
    ctx.stroke();

    for (let i = 0; i < 19; i++) {
      const x = (73 + i * 157) % 935;
      const y = 145 + ((i * 559) % 296);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + 15, y - 3, x + 51, y + 2, x + 75 + (i % 3) * 38, y + 1);
      ctx.lineWidth = i % 4 === 0 ? 2 : 1;
      ctx.strokeStyle = i % 3 ? '#b6dbcf33' : '#fccf9a75';
      ctx.stroke();
    }
  }

  function whale(ctx, wave) {
    const top = 28 * Math.sin(wave + .18);
    const lower = 13 * Math.cos(wave);
    const span = 13 * Math.cos(wave + .55);
    const fin = Math.sin(wave + 2);
    ctx.save();
    ctx.translate(474 + 12 * Math.cos(wave), 257 + 17 * Math.sin(wave - .5));
    ctx.rotate(.097 * Math.sin(wave + 1.4));

    const skin = ctx.createLinearGradient(0, -90, 0, 101);
    skin.addColorStop(0, '#f6ad74');
    skin.addColorStop(.5, '#f2bc90');
    skin.addColorStop(1, '#ffe5b4');

    ctx.beginPath();
    ctx.moveTo(-208, 11);
    ctx.bezierCurveTo(-224, -13, -198, -50, -155, -62);
    ctx.bezierCurveTo(-81, -91, 37, -71, 111, -29);
    ctx.bezierCurveTo(154, -5, 182, -7 + top * .45, 212, -17 + top);
    ctx.bezierCurveTo(211, -45 + top, 242, -68 + top - span, 290, -74 + top - span);
    ctx.bezierCurveTo(287, -49 + top, 263, -25 + top, 248, -19 + top);
    ctx.bezierCurveTo(284, -23 + top, 340, -10 + top + lower, 364, 10 + top + lower);
    ctx.bezierCurveTo(328, 25 + top + lower, 274, 23 + top, 245, 5 + top);
    ctx.bezierCurveTo(223, 3 + top, 202, 12 + top * .4, 181, 19);
    ctx.bezierCurveTo(139, 40, 74, 56, 22, 57);
    ctx.bezierCurveTo(-56, 72, -163, 66, -196, 37);
    ctx.bezierCurveTo(-204, 31, -206, 18, -208, 11);
    ctx.closePath();
    ctx.fillStyle = skin;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffd99c';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-194, 25);
    ctx.bezierCurveTo(-139, 37, -71, 43, -16, 26);
    ctx.bezierCurveTo(24, 14, 72, 9, 124, 12);
    ctx.bezierCurveTo(84, 34, 42, 58, 0, 61);
    ctx.bezierCurveTo(-61, 70, -148, 62, -190, 43);
    ctx.closePath();
    ctx.fillStyle = cream;
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-188 + i * 3, 25 + i * 4);
      ctx.bezierCurveTo(-143, 31 + i * 4, -90, 45 + i * 5, -40, 40 + i * 5);
      ctx.strokeStyle = '#8f614859';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.moveTo(-27, 20);
    ctx.bezierCurveTo(10, 24, 46, 59 + fin * 43, 58, 107 + fin * 44);
    ctx.bezierCurveTo(4, 110 + fin * 47, -31, 56 + fin * 16, -51, 33);
    ctx.closePath();
    ctx.fillStyle = light;
    ctx.fill();
    ctx.strokeStyle = '#a7654f';
    ctx.lineWidth = 1.75;
    ctx.stroke();
    disk(ctx, -145, -5, 7, blue);
    disk(ctx, -147, -7, 1.8, '#fff6de');
    ctx.restore();
  }

  function draw(ctx, width, height, frame, count) {
    const wave = tau * frame / count;
    ctx.save();
    ctx.scale(width / 960, height / 450);
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, 960, 450);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(12, 12, 936, 426, 42);
    ctx.clip();
    background(ctx, wave);
    for (let i = 0; i < 8; i++) {
      const progress = (frame / count + i * .153) % 1;
      const x = 364 + 16 * Math.sin(i * 10.4 + progress * 3) + i * 2.4;
      const y = 202 - progress * 73;
      disk(ctx, x, y, (1.5 + (i % 3)) * (.6 + progress), '#ffe6bd9e');
    }
    whale(ctx, wave);
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(12, 12, 936, 426, 42);
    ctx.strokeStyle = '#e5ba82';
    ctx.lineWidth = 2.1;
    ctx.stroke();
    ctx.restore();
  }

  if (typeof module === 'object' && module.exports) module.exports = { draw };
  else root.CinemaWhale = { draw };
})(globalThis);
