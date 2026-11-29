'use strict';

(function expose() {
  function frameIndices(frameCount) {
    const limit = Math.min(frameCount, 8);
    return Array.from({ length: limit }, (_, index) => Math.floor(index * frameCount / limit));
  }

  function draw(context, width, height, pixels, art) {
    const scale = Math.floor(height * 0.88 / art.size);
    const left = Math.round((width - art.size * scale) / 2);
    const top = Math.round((height - art.size * scale) / 2);
    context.fillStyle = '#f8ebd1';
    context.fillRect(0, 0, width, height);
    context.fillStyle = '#e5d6b8';
    context.fillRect(width * 0.14, top + scale * 22, width * 0.72, 2);
    for (let index = 0; index < pixels.length; index++) {
      if (!pixels[index]) continue;
      context.fillStyle = art.palette[pixels[index]];
      context.fillRect(left + index % art.size * scale, top + Math.floor(index / art.size) * scale, scale, scale);
    }
  }

  const api = { frameIndices, draw };
  if (typeof module !== 'undefined') module.exports = api;
  else globalThis.CinemaPocket = api;
})();
