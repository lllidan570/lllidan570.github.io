(function (root) {
  'use strict';

  const city = root.Fuchao;
  const { WORLD, places, roads, destinations } = city;
  const ground = city.terrainGrid();
  const terrain = document.createElement('canvas');
  terrain.width = ground.columns;
  terrain.height = ground.rows;
  const surface = terrain.getContext('2d');
  const pixels = surface.createImageData(ground.columns, ground.rows);
  const cell = WORLD.width / ground.columns;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const bands = [[0.75, 1], [1.5, 2], [2.25, 1], [3, 2], [3.75, 1], [4.5, 2], [5.25, 1]];
  const contours = bands.map(([level, weight]) => ({ level, weight, path: createContour(level) }));
  const roofs = createBlocks();
  let lastWet;
  let lastTide;

  function grain(x, y) {
    let n = Math.imul(x + 37, 374761393) + Math.imul(y - 19, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function index(x, y) {
    const i = clamp(Math.floor(x / cell), 0, ground.columns - 1);
    const j = clamp(Math.floor(y / cell), 0, ground.rows - 1);
    return j * ground.columns + i;
  }

  function createContour(level) {
    const path = new Path2D();
    const { columns, rows, heights } = ground;
    for (let y = 0; y < rows - 1; y++) {
      for (let x = 0; x < columns - 1; x++) {
        const id = y * columns + x;
        const values = [heights[id], heights[id + 1], heights[id + columns + 1], heights[id + columns]];
        if (values.every((value) => value < level) || values.every((value) => value >= level)) continue;
        const corners = [[0, 0], [1, 0], [1, 1], [0, 1]];
        const crossings = [];
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4;
          if ((values[i] >= level) === (values[j] >= level)) continue;
          const ratio = (level - values[i]) / (values[j] - values[i]);
          crossings.push(corners[i].map((value, axis) => value + ratio * (corners[j][axis] - value)));
        }
        for (let i = 0; i < crossings.length; i += 2) {
          path.moveTo((x + 0.5 + crossings[i][0]) * cell, (y + 0.5 + crossings[i][1]) * cell);
          path.lineTo((x + 0.5 + crossings[i + 1][0]) * cell, (y + 0.5 + crossings[i + 1][1]) * cell);
        }
      }
    }
    return path;
  }

  function createBlocks() {
    const neighborhoods = [
      { x: 204, y: 310, w: 285, h: 300, angle: -0.10, roofs: ['#efe5bf', '#ded2a5', '#d4a580'] },
      { x: 263, y: 497, w: 220, h: 203, angle: 0.23, roofs: ['#e8d4a0', '#dac792', '#c78c76'] },
      { x: 777, y: 325, w: 327, h: 306, angle: 0.11, roofs: ['#eae0b6', '#dad7ae', '#c99576'] },
      { x: 824, y: 477, w: 225, h: 153, angle: -0.15, roofs: ['#f1e8c3', '#d5d6ab', '#a7b896'] },
    ];
    const docks = [];
    for (const [zone, district] of neighborhoods.entries()) {
      const { x: cx, y: cy, w, h, angle } = district;
      const sin = Math.sin(angle);
      const cos = Math.cos(angle);
      for (let j = 0; j < 17; j++) {
        for (let i = 0; i < 20; i++) {
          const u = (i / 19 - 0.5) * w + (grain(i, j + 5) - 0.5) * 7;
          const v = (j / 16 - 0.5) * h + (grain(i + 6, j) - 0.5) * 7;
          const x = cx + u * cos - v * sin;
          const y = cy + u * sin + v * cos;
          if ((u / (w / 2)) ** 2 + (v / (h / 2)) ** 2 > 1.12 || grain(i + zone * 31, j) < 0.24) continue;
          if (city.elevation(x, y) < 0.45) continue;
          docks.push({ x, y, angle, w: 5 + grain(i, j + 12) * 10, h: 5 + grain(i + 17, j) * 8, fill: district.roofs[(i + j * 5) % 3] });
        }
      }
    }
    return docks;
  }

  function repaintTerrain(tide) {
    if (tide === lastTide) return;
    lastTide = tide;
    lastWet = city.flood(ground, tide);
    const { columns, heights } = ground;
    for (let i = 0; i < heights.length; i++) {
      const value = heights[i];
      const x = i % columns;
      const y = Math.floor(i / columns);
      const east = heights[x + 1 < columns ? i + 1 : i];
      const shade = (grain(x, y) - 0.5) * 7 - (east - value) * 29;
      const dry = clamp((value - 0.3) / 5.8, 0, 1);
      const depth = clamp((tide - value) / 6.1, 0, 1);
      const base = lastWet[i] ? [119 - depth * 83, 172 - depth * 78, 161 - depth * 67] : [193 + dry * 31, 183 + dry * 33, 132 + dry * 43];
      const at = i * 4;
      pixels.data[at] = base[0] + shade;
      pixels.data[at + 1] = base[1] + shade;
      pixels.data[at + 2] = base[2] + shade;
      pixels.data[at + 3] = 255;
    }
    surface.putImageData(pixels, 0, 0);
  }

  function markTerrain(ctx, tide) {
    ctx.drawImage(terrain, 0, 0, WORLD.width, WORLD.height);
    for (const { level, weight, path } of contours) {
      if (level <= tide) continue;
      ctx.strokeStyle = weight === 2 ? '#485b4454' : '#485b4430';
      ctx.lineWidth = weight === 2 ? 0.86 : 0.65;
      ctx.stroke(path);
    }
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = '#cbebdf67';
    ctx.beginPath();
    for (let y = 15; y < WORLD.height; y += 15) {
      for (let x = 18; x < WORLD.width - 20; x += 24) {
        const jitter = 9 * grain(x, y);
        if (!lastWet[index(x + jitter, y)] || !lastWet[index(x + jitter + 17, y)]) continue;
        ctx.moveTo(x + jitter, y);
        ctx.quadraticCurveTo(x + jitter + 8, y - 2, x + jitter + 16, y);
      }
    }
    ctx.stroke();

    for (const roof of roofs) {
      ctx.save();
      ctx.translate(roof.x, roof.y);
      ctx.rotate(roof.angle);
      const wet = lastWet[index(roof.x, roof.y)];
      ctx.fillStyle = wet ? '#274b4939' : '#5a523e68';
      ctx.fillRect(-roof.w / 2 + 2, -roof.h / 2 + 3, roof.w, roof.h);
      ctx.fillStyle = wet ? '#84b4a785' : roof.fill;
      ctx.fillRect(-roof.w / 2, -roof.h / 2, roof.w, roof.h);
      ctx.restore();
    }
  }

  function pathRoad(ctx, coords) {
    ctx.beginPath();
    for (const [i, point] of coords.entries()) {
      if (i) ctx.lineTo(point.x, point.y);
      else ctx.moveTo(point.x, point.y);
    }
  }

  function markRoads(ctx, tide, path) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const road of roads) {
      pathRoad(ctx, road.coords);
      const open = city.openRoad(road, tide);
      if (open) {
        ctx.strokeStyle = '#3c4b4285';
        ctx.lineWidth = road.kind === 'bridge' ? 8 : 5;
        ctx.stroke();
        ctx.strokeStyle = road.kind === 'bridge' ? '#f1e5c4' : '#dad0a7';
        ctx.lineWidth = road.kind === 'bridge' ? 4.2 : 2.6;
      } else {
        ctx.strokeStyle = '#a34e4488';
        ctx.lineWidth = 2.7;
        ctx.setLineDash([5, 5]);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (!path) return;
    for (const { road } of path.legs) {
      pathRoad(ctx, road.coords);
      ctx.strokeStyle = '#543723';
      ctx.lineWidth = 11;
      ctx.stroke();
      ctx.strokeStyle = '#ffda69';
      ctx.lineWidth = 6.2;
      ctx.stroke();
    }
  }

  function text(ctx, label, x, y, color = '#222f2a', align = 'left') {
    ctx.font = '600 12px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#f4ebd3';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3.8;
    ctx.strokeText(label, x, y);
    ctx.fillStyle = color;
    ctx.fillText(label, x, y);
  }

  function markPlaces(ctx, width, height, from, to, tide) {
    const scale = width / WORLD.width;
    for (const key of destinations) {
      const place = places[key];
      const x = place.x * scale;
      const y = place.y * scale;
      const selected = key === from || key === to;
      const available = place.deck > tide;
      ctx.beginPath();
      if (selected) ctx.arc(x, y, 8.3, 0, Math.PI * 2);
      else ctx.rect(x - 3.1, y - 3.1, 6.2, 6.2);
      ctx.lineWidth = selected ? 2 : 1;
      ctx.fillStyle = available ? '#244541' : '#9a5147';
      ctx.strokeStyle = selected ? '#ffdd77' : '#fff0ca';
      ctx.fill();
      ctx.stroke();
      if (selected) {
        ctx.font = '700 9px monospace';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff5d9';
        ctx.fillText(key === from ? 'A' : 'B', x, y + 0.4);
      }
      if (!selected && width < 540) continue;
      const right = x > width * 0.73;
      const labelY = Math.max(16, y - (selected ? 16 : 13));
      text(ctx, place.name, x + (right ? -6 : 5), labelY, '#293c33', right ? 'right' : 'left');
    }

    const compass = { x: width > 540 ? 32 : 22, y: width > 540 ? 42 : 35 };
    text(ctx, 'N', compass.x, compass.y - 18, '#2f463a', 'center');
    ctx.beginPath();
    ctx.moveTo(compass.x, compass.y - 10);
    ctx.lineTo(compass.x - 5, compass.y + 8);
    ctx.lineTo(compass.x, compass.y + 4);
    ctx.lineTo(compass.x + 5, compass.y + 8);
    ctx.closePath();
    ctx.fillStyle = '#34493e';
    ctx.fill();
    const metres = width > 600 ? 250 : 150;
    const scaleWidth = metres / WORLD.metresPerUnit * scale;
    ctx.beginPath();
    ctx.moveTo(15, height - 22);
    ctx.lineTo(15, height - 17);
    ctx.lineTo(15 + scaleWidth, height - 17);
    ctx.lineTo(15 + scaleWidth, height - 22);
    ctx.strokeStyle = '#34493e';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    text(ctx, `${metres} m`, 15, height - 30, '#2f463a');
  }

  function draw(canvas, tide, from, to, path) {
    const width = canvas.clientWidth;
    if (!width) return;
    const height = width * WORLD.height / WORLD.width;
    const density = Math.min(root.devicePixelRatio || 1, 2);
    const w = Math.round(width * density);
    const h = Math.round(height * density);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    repaintTerrain(tide);
    ctx.setTransform(w / WORLD.width, 0, 0, h / WORLD.height, 0, 0);
    markTerrain(ctx, tide);
    markRoads(ctx, tide, path);
    ctx.setTransform(w / width, 0, 0, h / height, 0, 0);
    markPlaces(ctx, width, height, from, to, tide);
  }

  root.FuchaoMap = { draw };
})(globalThis);
