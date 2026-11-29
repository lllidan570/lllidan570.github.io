(function (root) {
  'use strict';

  const paper = '#f8f1e3';

  function create(ctx, { box, marks }, { clear = paper, margin = .075 } = {}) {
    const { width, height } = ctx.canvas;
    let plotted = -1;

    function reset() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.globalAlpha = 1;
      if (clear) {
        ctx.fillStyle = clear;
        ctx.fillRect(0, 0, width, height);
      }
      plotted = 0;
    }

    function show(count) {
      if (count < plotted || plotted === -1) reset();
      if (!box) return;
      const spanX = Math.max(.01, box.right - box.left);
      const spanY = Math.max(.01, box.bottom - box.top);
      const scale = (1 - margin * 2) * Math.min(width / spanX, height / spanY);
      const x = (width - spanX * scale) / 2 - box.left * scale;
      const y = (height - spanY * scale) / 2 - box.top * scale;
      const finish = Math.min(count, marks.length);
      ctx.save();
      ctx.setTransform(scale, 0, 0, scale, x, y);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = plotted; i < finish; i++) {
        const mark = marks[i];
        ctx.beginPath();
        ctx.globalAlpha = mark.alpha;
        if (mark.kind === 'dot') {
          ctx.arc(mark.x, mark.y, mark.r, 0, 2 * Math.PI);
          ctx.fillStyle = mark.color;
          ctx.fill();
        } else {
          if (mark.kind === 'arc') ctx.arc(mark.cx, mark.cy, mark.r, mark.first, mark.last, mark.last < mark.first);
          else { ctx.moveTo(mark.x, mark.y); ctx.lineTo(mark.x2, mark.y2); }
          ctx.strokeStyle = mark.color;
          ctx.lineWidth = mark.width;
          ctx.stroke();
        }
      }
      ctx.restore();
      plotted = finish;
    }
    return { show };
  }

  const api = { create, paper };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BrushPaint = api;
})(globalThis);
