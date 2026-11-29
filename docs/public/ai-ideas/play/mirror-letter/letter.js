(function (root, build) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = build(require('./rays'));
  else root.LetterPaint = build(root.MirrorLetter);
})(globalThis, function (rays) {
  'use strict';

  const { sheet, target } = rays;
  const navy = '#264853';
  const gold = '#e6a675';
  const gray = '#526765';
  const font = () => globalThis.MIRROR_FONT || '"Microsoft YaHei", sans-serif';

  function label(ctx, copy, x, y, size, color, align = 'left') {
    ctx.fillStyle = color;
    ctx.font = `${size}px ${font()}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(copy, x, y);
  }

  function line(ctx, x1, y1, x2, y2, color, weight, dash = []) {
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.setLineDash([]);
  }

  function defaultSource(ctx) {
    const { width, height } = target;
    ctx.clearRect(0, 0, width, height);
    ctx.beginPath(); ctx.roundRect(3, 3, width - 6, height - 6, 34);
    ctx.fillStyle = navy;
    ctx.fill();
    ctx.beginPath(); ctx.roundRect(12, 12, width - 24, height - 24, 30);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#b0c7b3';
    ctx.stroke();
    const half = width / 2;
    ctx.fillStyle = gold;
    ctx.beginPath(); ctx.arc(half, 49, 10.5, 0, 2 * Math.PI); ctx.fill();
    label(ctx, '见', half, 161, 123, '#fff2d1', 'center');
    line(ctx, half - 59, 230, half + 59, 230, '#b0c7b3', 2.5);
    label(ctx, '字', half, 305, 123, '#fff2d1', 'center');
    ctx.beginPath(); ctx.moveTo(half - 8, 397); ctx.lineTo(half, 389); ctx.lineTo(half + 8, 397); ctx.lineTo(half, 405); ctx.closePath();
    ctx.fillStyle = gold;
    ctx.fill();
  }

  function design(ctx, warped, config) {
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    ctx.save();
    ctx.scale(w / sheet.width, h / sheet.height);
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, sheet.width, sheet.height);
    ctx.drawImage(warped, 0, 0, sheet.width, sheet.height);
    label(ctx, '镜筒回信', 14, 18.5, 9.4, navy);
    label(ctx, 'A4   直径 ' + Math.round(config.radius * 2) + ' mm', 196, 19.5, 4.05, gray, 'right');
    line(ctx, 14, 26, 196, 26, '#8d9f97', .23);
    ctx.setLineDash([1.1, 1.4]);
    ctx.lineWidth = .35;
    ctx.strokeStyle = '#627b76';
    ctx.beginPath(); ctx.arc(sheet.cx, sheet.cy, config.radius, 0, 2 * Math.PI); ctx.stroke();
    ctx.setLineDash([]);
    line(ctx, sheet.cx - 3.5, sheet.cy, sheet.cx + 3.5, sheet.cy, '#5c746a', .27);
    line(ctx, sheet.cx, sheet.cy - 3.5, sheet.cx, sheet.cy + 3.5, '#5c746a', .27);
    label(ctx, '镜筒底部贴齐虚线', 14, 55, 3.8, navy);
    label(ctx, `高至少 ${config.cylinder} mm`, 14, 62, 3.6, gray);
    label(ctx, '沿中线往下找观察点', 196, 55, 3.8, navy, 'right');
    label(ctx, '纸面保持水平', 196, 62, 3.6, gray, 'right');
    line(ctx, sheet.cx, 214, sheet.cx, 219.5, '#66817a', .28, [.85, .9]);
    label(ctx, '从这一侧看', sheet.cx, 226, 3.7, gray, 'center');

    line(ctx, 14, 233, 196, 233, '#8d9f97', .23);
    label(ctx, '照镜子的距离', 14, 241, 5.1, navy);
    label(ctx, `眼睛在中线上，距圆心水平 ${config.horizontal} mm，离纸面高 ${config.height} mm。`, 14, 251, 3.7, gray);
    label(ctx, '把图纸打印成 100%，再量下方校准线。', 14, 260, 3.7, gray);
    label(ctx, '镜面保持平顺。沿中线稍微前后挪动，会看见字逐渐聚合。', 14, 269, 3.55, gray);

    line(ctx, 14, 277, 196, 277, '#8d9f97', .23);
    line(ctx, 144, 286, 194, 286, '#27444a', .36);
    line(ctx, 144, 284.6, 144, 287.4, '#27444a', .28);
    line(ctx, 194, 284.6, 194, 287.4, '#27444a', .28);
    label(ctx, '50 mm', 140, 286, 3.45, '#27444a', 'right');
    ctx.restore();
  }

  function cylinder(ctx, crop, x, y, width, height) {
    ctx.save();
    const back = ctx.createRadialGradient(x + width / 2, y + height * .58, height * .02,
      x + width / 2, y + height * .52, Math.max(width, height) * .72);
    back.addColorStop(0, '#839793');
    back.addColorStop(1, '#3f5d66');
    ctx.fillStyle = back;
    ctx.fillRect(x, y, width, height);
    const tubeW = width * .46;
    const tubeH = height * .70;
    const left = x + (width - tubeW) / 2;
    const top = y + height * .13;
    const edge = tubeW * .13;
    const rx = left + tubeW / 2;
    ctx.save();
    ctx.shadowColor = '#152c34a0';
    ctx.shadowBlur = width * .055;
    ctx.fillStyle = '#294a51';
    ctx.beginPath(); ctx.ellipse(rx + tubeW * .05, top + tubeH + edge * .58, tubeW * .68, edge * .98, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    const polished = ctx.createLinearGradient(left, 0, left + tubeW, 0);
    polished.addColorStop(0, '#344951');
    polished.addColorStop(.14, '#a0b5ad');
    polished.addColorStop(.31, '#dce2c9');
    polished.addColorStop(.69, '#acbeb4');
    polished.addColorStop(.84, '#a2aaa3');
    polished.addColorStop(1, '#485e66');
    ctx.fillStyle = polished;
    ctx.fillRect(left, top, tubeW, tubeH);
    ctx.beginPath(); ctx.ellipse(rx, top + tubeH, tubeW / 2, edge, 0, 0, Math.PI); ctx.fill();
    const artH = tubeH * .78;
    const artW = artH * target.width / target.height;
    ctx.drawImage(crop, rx - artW / 2, top + (tubeH - artH) * .60, artW, artH);
    ctx.beginPath(); ctx.ellipse(rx, top, tubeW / 2, edge, 0, 0, 2 * Math.PI);
    ctx.fillStyle = '#3d565a'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(rx, top, tubeW * .451, edge * .75, 0, 0, 2 * Math.PI);
    ctx.fillStyle = '#82938d'; ctx.fill();
    ctx.restore();
  }

  return { defaultSource, design, cylinder };
});
