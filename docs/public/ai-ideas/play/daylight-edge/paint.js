(function (root, build) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = build(require('./sunlight'));
  else root.DaylightPaint = build(root.DaylightSun);
})(globalThis, function (sun) {
  'use strict';

  const { rad, dot, vector, lens, locate, altitude, solar } = sun;
  const sat = (value) => Math.min(1, Math.max(0, value));

  function makeTexture(canvas, polygons) {
    const { width, height } = canvas;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    for (const polygon of polygons) {
      ctx.beginPath();
      for (const ring of polygon) {
        for (let i = 0; i < ring.length; i += 2) {
          const x = (ring[i] + 180) / 360 * width;
          const y = (90 - ring[i + 1]) / 180 * height;
          if (!i) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
      }
      ctx.fill('evenodd');
    }
    const pixels = ctx.getImageData(0, 0, width, height).data;
    return (lat, lon) => {
      const x = Math.min(width - 1, Math.max(0, Math.floor((lon + 180) * width / 360)));
      const y = Math.min(height - 1, Math.max(0, Math.floor((90 - lat) * height / 180)));
      return pixels[(y * width + x) * 4 + 3] / 255;
    };
  }

  function pixel(rgba, at, brightness, land, shade, grid, x, y, rising) {
    const t = sat(.46 + brightness * 2.36);
    const n = sat(brightness);
    const seam = .87 * sat(1 - Math.abs(brightness) * 63);
    const grain = (Math.imul(x + 191, 8419) ^ Math.imul(y + 841, 15013)) & 15;
    const red = (10 + 36 * land + t * (40 + 95 * land) + 48 * n + grid) * shade;
    const green = (25 + 25 * land + t * (95 + 27 * land) + 37 * n + grid) * shade;
    const blue = (48 + 8 * land + t * (81 - 38 * land) + 21 * n + grid) * shade;
    rgba[at] = red * (1 - seam) + seam * (rising ? 147 : 255) + grain * .22;
    rgba[at + 1] = green * (1 - seam) + seam * (rising ? 239 : 208) + grain * .28;
    rgba[at + 2] = blue * (1 - seam) + seam * (rising ? 230 : 119) + grain * .3;
    rgba[at + 3] = 255;
  }

  function gridLine(lat, lon, scale) {
    const dl = Math.abs(lat - Math.round(lat / 30) * 30);
    const dw = Math.abs(lon - Math.round(lon / 30) * 30) * Math.max(.12, Math.cos(lat * rad));
    return sat(1 - Math.min(dl, dw) * scale) * 18;
  }

  function rasterGlobe(canvas, surface, light, camera) {
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    const rotation = lens(camera.lat, camera.lon);
    const sunEast = vector(0, light.lon + 90);
    const output = ctx.createImageData(size, size);
    for (let i = 0; i < size; i++) {
      const py = 1 - (i + .5) / size * 2;
      for (let j = 0; j < size; j++) {
        const px = (j + .5) / size * 2 - 1;
        const world = rotation.invert(px, py);
        if (!world) continue;
        const { lat, lon } = locate(world);
        const value = dot(world, light.direction);
        const shade = .76 + .24 * Math.sqrt(1 - px * px - py * py);
        pixel(output.data, 4 * (i * size + j), value, surface(lat, lon), shade, gridLine(lat, lon, 1.6), j, i, dot(world, sunEast) < 0);
      }
    }
    ctx.putImageData(output, 0, 0);
  }

  function rasterMap(canvas, surface, light) {
    const { width, height } = canvas;
    const ctx = canvas.getContext('2d');
    const output = ctx.createImageData(width, height);
    const columns = Array.from({ length: width }, (_, i) => {
      const lon = (i + .5) * 360 / width - 180;
      return { lon, first: Math.cos(lon * rad), second: Math.sin(lon * rad), rising: Math.sin((lon - light.lon) * rad) < 0 };
    });
    for (let i = 0; i < height; i++) {
      const lat = 90 - (i + .5) * 180 / height;
      const s = Math.sin(lat * rad);
      const c = Math.cos(lat * rad);
      for (let j = 0; j < width; j++) {
        const { lon, first, second, rising } = columns[j];
        const value = c * first * light.direction[0] + c * second * light.direction[1] + s * light.direction[2];
        pixel(output.data, 4 * (i * width + j), value, surface(lat, lon), 1, gridLine(lat, lon, 1.35), j, i, rising);
      }
    }
    ctx.putImageData(output, 0, 0);
  }

  function field(ctx, width, height) {
    const space = ctx.createRadialGradient(width * .4, height * .44, height * .05, width * .55, height * .43, width * .81);
    space.addColorStop(0, '#2b465a');
    space.addColorStop(.67, '#182b41');
    space.addColorStop(1, '#0d1f34');
    ctx.fillStyle = space;
    ctx.fillRect(0, 0, width, height);
    let salt = 73;
    const random = () => ((salt = (Math.imul(salt, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 144; i++) {
      const x = random() * width;
      const y = random() * height;
      const highlight = random();
      ctx.fillStyle = highlight > .8 ? '#adbed45f' : '#b6d1da30';
      ctx.fillRect(x, y, 1 + highlight, 1 + highlight);
    }
  }

  function chartBox(width, height, style) {
    if (style === 'globe') {
      const size = Math.min(width * .89, height * .91);
      return { x: (width - size) / 2, y: (height - size) / 2, width: size, height: size };
    }
    const w = Math.min(width * .918, height * 1.82);
    return { x: (width - w) / 2, y: (height - w / 2) / 2, width: w, height: w / 2 };
  }

  function texturePoint(box, style, camera, lat, lon) {
    if (style === 'globe') {
      const p = lens(camera.lat, camera.lon).show(vector(lat, lon));
      if (!p.visible) return null;
      return [box.x + box.width * (1 + p.x) / 2, box.y + box.height * (1 - p.y) / 2];
    }
    return [box.x + (lon + 180) / 360 * box.width, box.y + (90 - lat) / 180 * box.height];
  }

  function clickPoint(box, style, camera, x, y) {
    const u = (x - box.x) / box.width;
    const v = (y - box.y) / box.height;
    if (u < 0 || u > 1 || v < 0 || v > 1) return null;
    if (style === 'globe') {
      const w = lens(camera.lat, camera.lon).invert(2 * u - 1, 1 - 2 * v);
      return w ? locate(w) : null;
    }
    return { lat: 90 - 180 * v, lon: sun.longitude(360 * u - 180) };
  }

  function pin(ctx, position, color, size, halo = false) {
    if (!position) return;
    const [x, y] = position;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, size * 1.8, 0, 2 * Math.PI);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, size * .73, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    if (halo) { ctx.shadowColor = color; ctx.shadowBlur = 12; }
    ctx.fill();
    ctx.restore();
  }

  function screen(ctx, width, height, raster, surface, mode, light, camera, point) {
    field(ctx, width, height);
    const box = chartBox(width, height, mode);
    const globe = mode === 'globe';
    if (globe) rasterGlobe(raster, surface, light, camera);
    else rasterMap(raster, surface, light);
    ctx.save();
    ctx.shadowColor = '#9ccddc49';
    ctx.shadowBlur = 12;
    ctx.drawImage(raster, box.x, box.y, box.width, box.height);
    ctx.restore();
    ctx.strokeStyle = '#a3bfcc79';
    ctx.lineWidth = 1;
    if (globe) {
      ctx.beginPath(); ctx.arc(box.x + box.width / 2, box.y + box.height / 2, box.width / 2, 0, 2 * Math.PI); ctx.stroke();
    } else ctx.strokeRect(box.x, box.y, box.width, box.height);
    pin(ctx, texturePoint(box, mode, camera, light.lat, light.lon), '#ffebae', Math.max(3, height * .011), true);
    pin(ctx, texturePoint(box, mode, camera, point.lat, point.lon), '#a3e6ee', Math.max(3, height * .008));
    return box;
  }

  function curve(ctx, width, height, day, minute, point) {
    const padding = { left: 32, right: 19, top: 11, bottom: 28 };
    const span = width - padding.left - padding.right;
    const tall = height - padding.top - padding.bottom;
    const yFor = (a) => padding.top + (.5 - a / 180) * tall;
    const xFor = (at) => padding.left + at / 1440 * span;
    const baseline = yFor(0);
    ctx.fillStyle = '#22354b';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#4b625c4e';
    ctx.fillRect(padding.left, padding.top, span, tall / 2);
    ctx.strokeStyle = '#8193a9';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(padding.left, baseline); ctx.lineTo(width - padding.right, baseline); ctx.stroke();
    ctx.strokeStyle = '#f0ca87';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 1440; i += 8) {
      const x = xFor(i);
      const y = yFor(altitude(solar(day, i), point.lat, point.lon));
      if (!i) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    const dotX = xFor(minute);
    const dotY = yFor(altitude(solar(day, minute), point.lat, point.lon));
    ctx.strokeStyle = '#95d2dc99';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(dotX, padding.top); ctx.lineTo(dotX, height - padding.bottom); ctx.stroke();
    pin(ctx, [dotX, dotY], '#a3e6ee', 3.3);
    ctx.fillStyle = '#a7bacf';
    ctx.font = '13px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i <= 4; i++) ctx.fillText(String(i * 6).padStart(2, '0'), xFor(i * 360), height - 12);
    ctx.fillText('0°', 15, baseline);
  }

  return { makeTexture, screen, clickPoint, curve };
});
