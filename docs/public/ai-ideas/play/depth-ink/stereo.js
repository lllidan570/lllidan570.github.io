(function (root) {
  'use strict';

  const palettes = {
    lagoon: { name: '深海', values: [[19, 55, 63], [49, 88, 98], [103, 135, 142], [187, 175, 124], [237, 224, 177]] },
    plum: { name: '紫灰', values: [[42, 38, 65], [82, 70, 107], [125, 103, 141], [191, 159, 164], [239, 209, 181]] },
    clay: { name: '陶片', values: [[66, 43, 35], [118, 70, 54], [165, 104, 73], [212, 152, 99], [249, 223, 164]] },
  };

  function separation(level, far, amount) {
    return Math.round((1 - amount * level) * (far * 2) / (2 - amount * level));
  }

  function visible(row, at, depth, far, amount) {
    const change = (2 - amount * depth) / (amount * far);
    for (let distance = 1; depth + distance * change < 1; distance++) {
      const compare = depth + distance * change;
      if ((row[at - distance] ?? 0) >= compare || (row[at + distance] ?? 0) >= compare) return false;
    }
    return true;
  }

  function noise(value) {
    let n = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
    return (n ^ (n >>> 16)) >>> 0;
  }

  function pixels({ depth, width, height, far = 66, amount = 0.31, seed = 8701, scheme = 'lagoon' }) {
    if (depth.length !== width * height || width < 2 || height < 1 || far < 4 || far * 2 >= width || amount <= 0 || amount >= 0.6) throw new Error('Invalid stereogram dimensions or depth');
    const rgba = new Uint8ClampedArray(depth.length * 4);
    const parent = new Uint32Array(width);
    const rgb = (palettes[scheme] ?? palettes.lagoon).values;
    function represent(x) {
      let key = x;
      while (parent[key] !== key) key = parent[key];
      while (parent[x] !== key) { const next = parent[x]; parent[x] = key; x = next; }
      return key;
    }
    for (let y = 0; y < height; y++) {
      const row = depth.subarray(y * width, (y + 1) * width);
      for (let x = 0; x < width; x++) parent[x] = x;
      for (let x = 0; x < width; x++) {
        const z = row[x];
        const gap = separation(z, far, amount);
        const left = x - Math.floor((gap + (gap & y & 1)) / 2);
        const right = left + gap;
        if (left < 0 || right >= width || !visible(row, x, z, far, amount)) continue;
        const a = represent(left);
        const b = represent(right);
        if (a !== b) parent[Math.min(a, b)] = Math.max(a, b);
      }
      for (let x = 0; x < width; x++) {
        const random = noise(represent(x) + width * y + seed * 257);
        const main = rgb[random % rgb.length];
        const texture = (random >>> 18) % 15 - 7;
        const i = (y * width + x) * 4;
        for (let channel = 0; channel < 3; channel++) rgba[i + channel] = main[channel] + texture;
        rgba[i + 3] = 255;
      }
    }
    return rgba;
  }

  function mask(context, width, height, words, motif = 'text') {
    context.clearRect(0, 0, width, height);
    context.fillStyle = '#000';
    context.fillRect(0, 0, width, height);
    context.fillStyle = '#fff';
    if (motif === 'moon') {
      context.beginPath();
      context.arc(width / 2 - 11, height / 2, 70, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#000';
      context.beginPath();
      context.arc(width / 2 + 27, height / 2 - 12, 64, 0, Math.PI * 2);
      context.fill();
    } else {
      let size = 134;
      const face = '"Microsoft YaHei", "PingFang SC", sans-serif';
      context.font = `750 ${size}px ${face}`;
      const measured = Math.max(1, context.measureText(words).width);
      size = Math.min(size, size * (width - 124) / measured);
      context.font = `750 ${size}px ${face}`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(words, width / 2, height / 2 + 1);
    }
    const source = context.getImageData(0, 0, width, height).data;
    return Float32Array.from({ length: width * height }, (_, i) => source[i * 4] / 255);
  }

  const library = { palettes, separation, visible, pixels, mask };
  if (typeof module === 'object' && module.exports) module.exports = library;
  else root.DepthInk = library;
})(globalThis);
