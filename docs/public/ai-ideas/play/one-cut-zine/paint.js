(function (root) {
  'use strict';

  const zine = typeof module === 'object' && module.exports ? require('./zine.js') : root.OneCutZine;
  const type = '"KaiTi", "Kaiti SC", "Microsoft YaHei", serif';
  const sans = '"Microsoft YaHei", "PingFang SC", sans-serif';
  const red = '#964c35';
  const jade = '#365449';
  const frame = '#b9b8a9';

  function mark(context, name, left, top, size) {
    context.save();
    context.translate(left, top);
    context.scale(size / 20, size / 20);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = red;
    context.fillStyle = red;
    context.lineWidth = 0.68;
    function path(...points) {
      context.beginPath();
      context.moveTo(...points[0]);
      points.slice(1).forEach((point) => context.lineTo(...point));
      context.stroke();
    }
    function circle(x, y, r, start = 0, end = Math.PI * 2) {
      context.beginPath();
      context.arc(x, y, r, start, end);
      context.stroke();
    }
    function curve(x, y, ...bezier) {
      context.beginPath();
      context.moveTo(x, y);
      context.bezierCurveTo(...bezier);
      context.stroke();
    }
    switch (name) {
      case 'lamp':
        path([5, 4.5], [15, 4.5], [17, 16], [3, 16], [5, 4.5]);
        path([6.2, 16], [7, 18], [13, 18], [13.8, 16]);
        circle(10, 4.4, 2.7, Math.PI, Math.PI * 2);
        curve(9, 14, 7, 11, 12, 10.5, 10.5, 8.3);
        path([7, 7], [13, 7]);
        break;
      case 'clock':
        circle(10, 10, 7);
        path([10, 5], [10, 10], [13.6, 12.5]);
        for (const [x, y] of [[10, 15.5], [4.4, 10], [15.6, 10]]) context.fillRect(x - 0.45, y - 0.45, 0.9, 0.9);
        break;
      case 'river':
        for (const y of [5, 10, 15]) curve(1.5, y, 6.5, y - 5.9, 11.6, y + 6.2, 18.5, y - 1);
        break;
      case 'dial':
        context.strokeRect(2.2, 5.0, 15.3, 11.3);
        circle(12, 10.4, 2.8);
        path([12, 10.4], [13.3, 8.1]);
        for (const x of [4.2, 5.5, 6.8]) path([x, 8.3], [x, 13.2]);
        path([16.0, 5], [19.1, 1.4]);
        break;
      case 'moon':
        curve(15.5, 3, 1.8, -0.5, 0.7, 20.3, 15.5, 17.4);
        curve(15.5, 3, 6.7, 6.2, 8.6, 15.4, 15.5, 17.4);
        break;
      case 'notes':
        path([6.8, 15.3], [6.8, 5.5], [15.8, 3.0], [15.8, 12.2]);
        circle(5, 15.2, 1.9);
        circle(14, 12.2, 1.9);
        path([6.8, 8], [15.8, 5.5]);
        break;
      case 'ring':
        curve(1.8, 11.0, 4.5, -0.7, 14.5, 3.2, 18.2, 10.4);
        curve(1.8, 11.0, 3.8, 16.1, 14.6, 21.5, 18.2, 10.4);
        curve(1.8, 11.0, 8.8, 14.9, 12.9, 4.3, 18.2, 10.4);
        break;
      case 'window':
        context.strokeRect(3.1, 3.1, 13.8, 13.8);
        path([10, 3.1], [10, 16.9]);
        path([3.1, 9.7], [16.9, 9.7]);
        circle(13.6, 13.1, 1.35);
        break;
    }
    context.restore();
  }

  function compose(context, pages, options = {}) {
    const { width, height } = zine.sheet;
    const cellW = width / 4;
    const cellH = height / 2;
    const locked = new Set();
    context.fillStyle = '#fbf9ec';
    context.fillRect(0, 0, width, height);
    for (const slot of zine.imposition) {
      const page = pages[slot.page - 1];
      const cover = slot.page === 1 || slot.page === 8;
      context.save();
      context.translate((slot.x + 0.5) * cellW, (slot.y + 0.5) * cellH);
      if (slot.rotate) context.rotate(Math.PI);
      context.translate(-cellW / 2, -cellH / 2);
      context.beginPath();
      context.rect(1, 1, cellW - 2, cellH - 2);
      context.clip();
      context.fillStyle = cover ? '#f0e9d6' : slot.page % 2 === 0 ? '#f8f4e5' : '#fbf9ec';
      context.fillRect(3, 3, cellW - 6, cellH - 6);
      context.strokeStyle = cover ? '#b18a73' : '#bbc2b3';
      context.lineWidth = 0.30;
      context.strokeRect(5.9, 6.0, cellW - 11.8, cellH - 12);
      context.textAlign = 'left';
      context.textBaseline = 'alphabetic';
      mark(context, page.icon, 8.9, 10.0, cover ? 20 : 15.5);
      context.fillStyle = cover ? red : jade;
      context.font = `${cover ? 8.6 : 6.2}px ${type}`;
      const heading = zine.rowsOf(page.title, cellW - 23, (line) => context.measureText(line).width);
      if (heading.length > 2) locked.add(slot.page);
      heading.slice(0, 2).forEach((line, i) => context.fillText(line, 10.4, (cover ? 42 : 37) + i * (cover ? 10 : 8)));
      context.fillStyle = '#31443b';
      context.font = `3.55px ${sans}`;
      const lines = zine.rowsOf(page.body, cellW - 21, (line) => context.measureText(line).width);
      const y = (cover ? 57 : 49) + (Math.min(2, heading.length) - 1) * (cover ? 9.5 : 7.7);
      const maxLines = Math.floor((90 - y) / 6) + 1;
      if (lines.length > maxLines) locked.add(slot.page);
      lines.slice(0, maxLines).forEach((line, i) => context.fillText(line, 10.4, y + i * 6));
      context.fillStyle = '#576c60';
      context.font = `3.0px ${sans}`;
      context.fillText(String(slot.page), 10.3, 94);
      context.restore();
      if (options.active === slot.page) {
        context.strokeStyle = '#67458d';
        context.lineWidth = 0.8;
        context.strokeRect(slot.x * cellW + 2.1, slot.y * cellH + 2.1, cellW - 4.2, cellH - 4.2);
      }
    }
    if (options.guides) {
      context.strokeStyle = frame;
      context.lineWidth = 0.35;
      context.setLineDash([1.4, 1.1]);
      context.beginPath();
      for (let i = 1; i < 4; i++) {
        context.moveTo(i * cellW, 4);
        context.lineTo(i * cellW, height - 4);
      }
      context.moveTo(4, cellH);
      context.lineTo(cellW, cellH);
      context.moveTo(cellW * 3, cellH);
      context.lineTo(width - 4, cellH);
      context.stroke();
      context.setLineDash([]);
      context.strokeStyle = red;
      context.lineWidth = 0.55;
      context.beginPath();
      context.moveTo(cellW, cellH);
      context.lineTo(cellW * 3, cellH);
      context.stroke();
    }
    return locked;
  }

  const drawing = { compose };
  if (typeof module === 'object' && module.exports) module.exports = drawing;
  else root.OneCutPaint = drawing;
})(globalThis);
