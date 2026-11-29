(function (root) {
  'use strict';

  const colors = [
    [10, 16, 32], [28, 24, 55], [73, 38, 84], [129, 63, 90], [184, 107, 104], [232, 175, 113], [255, 239, 185],
  ];
  const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));

  function heatmap(canvas, data, floor) {
    canvas.width = data.columns;
    canvas.height = data.rows;
    const context = canvas.getContext('2d');
    const buffer = context.createImageData(data.columns, data.rows);
    for (let i = 0; i < data.decibels.length; i++) {
      const position = clamp((data.decibels[i] - floor) / (-7 - floor), 0, 1) ** 0.90 * (colors.length - 1);
      const first = Math.min(colors.length - 2, Math.floor(position));
      const fraction = position - first;
      for (let channel = 0; channel < 3; channel++) {
        buffer.data[i * 4 + channel] = colors[first][channel] + (colors[first + 1][channel] - colors[first][channel]) * fraction;
      }
      buffer.data[i * 4 + 3] = 255;
    }
    context.putImageData(buffer, 0, 0);
  }

  function bounds(width, height) {
    const left = width < 440 ? 36 : 50;
    const right = width - 14;
    const top = 15;
    const bottom = height - 77;
    return { left, right, top, bottom, waveTop: bottom + 13, waveBottom: height - 25 };
  }

  function paint(context, width, height, data, field, info) {
    const { left, right, top, bottom, waveTop, waveBottom } = bounds(width, height);
    const dx = right - left;
    const dy = bottom - top;
    const ratio = data.maximumHz / data.minimumHz;
    const center = (waveTop + waveBottom) / 2;
    context.fillStyle = '#0d1422';
    context.fillRect(0, 0, width, height);
    context.imageSmoothingQuality = 'high';
    context.drawImage(field, left, top, dx, dy);
    context.textBaseline = 'middle';
    context.textAlign = 'right';
    context.font = '10px Consolas, monospace';
    context.lineWidth = 1;
    const labels = width < 400 ? [100, 500, 1000, 4000, 10000] : [100, 200, 500, 1000, 2000, 5000, 10000];
    for (const hz of labels) {
      if (hz <= data.minimumHz || hz >= data.maximumHz) continue;
      const y = bottom - dy * Math.log(hz / data.minimumHz) / Math.log(ratio);
      context.strokeStyle = '#f6e6dc20';
      context.beginPath();
      context.moveTo(left, y);
      context.lineTo(right, y);
      context.stroke();
      context.fillStyle = '#c0cce0';
      context.fillText(hz >= 1000 ? `${hz / 1000}k` : String(hz), left - 7, y);
    }
    context.fillStyle = '#b7c3d6';
    context.fillText('Hz', left - 7, top + 1);

    context.fillStyle = '#182435';
    context.fillRect(left, waveTop, dx, waveBottom - waveTop);
    context.beginPath();
    context.moveTo(left, center);
    context.lineTo(right, center);
    context.strokeStyle = '#8193a34b';
    context.stroke();
    let peak = 0.04;
    for (const value of data.high) peak = Math.max(peak, value);
    for (const value of data.low) peak = Math.max(peak, -value);
    const gain = (waveBottom - waveTop) * 0.45 / peak;
    context.beginPath();
    for (let i = 0; i < data.columns; i++) {
      const x = left + dx * i / (data.columns - 1);
      context.moveTo(x, center - gain * data.high[i]);
      context.lineTo(x, center - gain * data.low[i]);
    }
    context.strokeStyle = '#acd7d8';
    context.lineWidth = 1;
    context.stroke();
    context.textAlign = 'center';
    context.fillStyle = '#c0cce0';
    const divisions = width < 450 ? 3 : 6;
    for (let i = 0; i <= divisions; i++) {
      const time = info.start + data.time * i / divisions;
      context.fillText(`${time.toFixed(data.time < 8 ? 2 : 1)}s`, left + i / divisions * dx, height - 12);
    }
    const xAt = (s) => left + clamp(s / data.time, 0, 1) * dx;
    if (info.selection) {
      const a = xAt(info.selection[0]);
      const b = xAt(info.selection[1]);
      context.fillStyle = '#070d1c86';
      context.fillRect(left, top, a - left, waveBottom - top);
      context.fillRect(b, top, right - b, waveBottom - top);
      context.strokeStyle = '#fbcd88';
      context.lineWidth = 1.45;
      context.beginPath();
      context.moveTo(a, top);
      context.lineTo(a, waveBottom);
      context.moveTo(b, top);
      context.lineTo(b, waveBottom);
      context.stroke();
    }
    if (info.cursor !== null && info.cursor !== undefined) {
      const x = xAt(info.cursor);
      context.strokeStyle = '#eef4d4';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(x, top);
      context.lineTo(x, waveBottom);
      context.stroke();
    }
  }

  const tool = { heatmap, paint, bounds };
  if (typeof module === 'object' && module.exports) module.exports = tool;
  else root.StampPlot = tool;
})(globalThis);
