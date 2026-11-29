(function (root) {
  'use strict';

  const isNode = typeof module === 'object' && module.exports;
  const { width, height, rowTop, rowPitch, rows } = isNode ? require('./plate') : root.PaperAudio;

  function inscription(ctx, text, x, y, options = {}) {
    const { font = '"Microsoft YaHei", sans-serif', size = 20, color = '#333534', align = 'left' } = options;
    ctx.font = `${size}px ${font}`;
    ctx.fillStyle = color;
    ctx.textBaseline = 'middle';
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
  }

  function fit(ctx, text, maximum) {
    if (ctx.measureText(text).width < maximum) return text;
    const parts = Array.from(text);
    while (parts.length > 1 && ctx.measureText(parts.join('') + '…').width > maximum) parts.pop();
    return parts.join('') + '…';
  }

  function compose(ctx, gray, { name, sampleRate, duration, screen }) {
    const image = ctx.createImageData(width, height);
    for (let i = 0; i < gray.length; i++) {
      const byte = gray[i];
      const start = 4 * i;
      image.data[start] = image.data[start + 1] = image.data[start + 2] = byte;
      image.data[start + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    inscription(ctx, '纸声片', 96, 42, { size: 44, font: '"KaiTi", serif', color: '#161819' });
    ctx.font = '25px "Microsoft YaHei", sans-serif';
    inscription(ctx, fit(ctx, name, 870), 292, 43, { size: 25 });
    inscription(ctx, `${screen ? '屏幕版' : '纸张版'} / ${sampleRate.toLocaleString('zh-CN')} Hz / ${duration.toFixed(2)} 秒`, 1819, 43, { size: 22, align: 'right' });
    ctx.fillStyle = '#7d807b';
    ctx.fillRect(96, 66, 1728, 1);
    ctx.fillRect(96, 143, 1728, 1);
    for (let row = 0; row < rows; row += 4) {
      const y = rowTop + row * rowPitch;
      ctx.fillRect(84, y + 1, 7, 1);
      ctx.fillRect(1827, y + 1, 7, 1);
    }
    inscription(ctx, '从左往右读每一行，自上而下。黑带宽度随原声振幅变化。', 96, 1277, { size: 20 });
    inscription(ctx, '定位点为四角同心方块', 1822, 1277, { size: 20, align: 'right' });
  }

  const api = { compose, inscription };
  if (isNode) module.exports = api;
  else root.PaperAudioPrint = api;
})(globalThis);
