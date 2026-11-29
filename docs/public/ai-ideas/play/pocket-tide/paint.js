(function (root, build) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = build(require('./scene'));
  else root.TidePaint = build(root.PocketTide);
})(globalThis, function (model) {
  'use strict';

  const { width, height, layers, projection } = model;
  const textures = [];

  function path(ctx, commands) {
    for (const [op, ...args] of commands) {
      if (op === 'M') ctx.moveTo(...args);
      else if (op === 'L') ctx.lineTo(...args);
      else if (op === 'C') ctx.bezierCurveTo(...args);
      else ctx.closePath();
    }
  }

  function outline(ctx, cut) {
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    if (cut) path(ctx, cut);
  }

  function paper(ctx, index, shadow = false) {
    const layer = layers[index];
    outline(ctx, layer.cut);
    if (shadow) {
      ctx.save();
      ctx.shadowColor = '#111a2190';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 5;
      ctx.fillStyle = '#b5a281';
      ctx.fill('evenodd');
      ctx.restore();
    }
    ctx.save();
    ctx.clip('evenodd');
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    for (const [stop, tone] of layer.tones) gradient.addColorStop(stop, tone);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    let entropy = 999 + index * 833;
    const random = () => ((entropy = (Math.imul(entropy, 1664525) + 1013904223) >>> 0) / 4294967296);
    ctx.fillStyle = '#fff6d8';
    ctx.globalAlpha = index ? .12 : .22;
    for (let i = 0; i < 5300; i++) {
      ctx.fillRect(random() * width, random() * height, .03 + random() * .17, .05 + random() * .12);
    }
    ctx.globalAlpha = 1;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const decoration of layer.paths) {
      ctx.beginPath();
      path(ctx, decoration.d);
      if (decoration.color) { ctx.fillStyle = decoration.color; ctx.fill(); }
      if (decoration.stroke) { ctx.strokeStyle = decoration.stroke; ctx.lineWidth = decoration.weight; ctx.stroke(); }
    }
    for (const circle of layer.disks || []) {
      ctx.beginPath();
      ctx.arc(circle.x, circle.y, circle.r, 0, 2 * Math.PI);
      if (circle.color) { ctx.fillStyle = circle.color; ctx.fill(); }
      if (circle.rim) { ctx.strokeStyle = circle.rim; ctx.lineWidth = circle.weight; ctx.stroke(); }
    }
    for (const caption of layer.captions || []) {
      ctx.font = `${caption.size}px ${globalThis.TIDE_FONT || '"Microsoft YaHei", sans-serif'}`;
      ctx.fillStyle = caption.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(caption.text, caption.x, caption.y);
    }
    ctx.restore();
    if (layer.cut) {
      ctx.beginPath();
      path(ctx, layer.cut);
      ctx.strokeStyle = index ? '#1b3540c0' : '#9a7e58';
      ctx.lineWidth = .3;
      ctx.stroke();
    }
  }

  function stand(ctx, rear) {
    const { left, top, scale } = rear;
    ctx.fillStyle = '#485359';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(left, top);
    ctx.lineTo(left, top + height * scale);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#384b53';
    ctx.beginPath();
    ctx.moveTo(width, 0);
    ctx.lineTo(left + width * scale, top);
    ctx.lineTo(left + width * scale, top + height * scale);
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  }

  function fitted(ctx, area, padding, draw) {
    const fit = Math.min((area.width - padding * 2) / width, (area.height - padding * 2) / height);
    ctx.save();
    ctx.translate(area.x + (area.width - width * fit) / 2, area.y + (area.height - height * fit) / 2);
    ctx.scale(fit, fit);
    draw();
    ctx.restore();
  }

  function shadowedPaper(ctx, index) {
    if (typeof document === 'undefined') {
      paper(ctx, index, index < layers.length - 1);
      return;
    }
    if (!textures[index]) {
      const texture = document.createElement('canvas');
      const density = 10;
      texture.width = width * density;
      texture.height = height * density;
      const ink = texture.getContext('2d');
      ink.scale(density, density);
      paper(ink, index);
      textures[index] = texture;
    }
    if (index < layers.length - 1) {
      ctx.shadowColor = '#111a2190';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 5;
    }
    ctx.drawImage(textures[index], 0, 0, width, height);
  }

  function assembled(ctx, area, eyeX, eyeY, padding) {
    fitted(ctx, area, padding, () => {
      ctx.save();
      ctx.fillStyle = '#4e5f5d';
      ctx.shadowColor = '#101c2d8c';
      ctx.shadowBlur = 33;
      ctx.shadowOffsetX = 16;
      ctx.shadowOffsetY = 13;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
      const rear = projection(layers.length - 1, eyeX, eyeY);
      ctx.fillStyle = '#243840';
      ctx.fillRect(0, 0, width, height);
      stand(ctx, rear);
      for (let i = layers.length - 1; i >= 0; i--) {
        const { left, top, scale } = projection(i, eyeX, eyeY);
        ctx.save();
        ctx.translate(left, top);
        ctx.scale(scale, scale);
        shadowedPaper(ctx, i);
        ctx.restore();
      }
    });
  }

  function specimen(ctx, area, layerIndex, padding) {
    fitted(ctx, area, padding, () => paper(ctx, layerIndex, true));
  }

  return { assembled, specimen };
});
