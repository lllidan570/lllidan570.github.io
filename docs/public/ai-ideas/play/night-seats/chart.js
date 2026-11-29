(function (root) {
  'use strict';

  const isNode = typeof module === 'object' && module.exports;
  const S = isNode ? require('./sky') : root.NightSky;
  const { stars, labels } = isNode ? require('./stars-data') : root.NightCatalogue;
  const { chinese, patterns } = isNode ? require('./patterns') : root.NightPatterns;
  const SIZE = 960;
  const MID = SIZE / 2;
  const RIM = 406;
  const FONT = '"Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
  const catalog = stars.map(([ra, dec, magnitude, bv], id) => {
    const [name, designation, parsecs] = labels[id] ?? ['', '', null];
    return { id, ra, dec, vector: S.vector(ra, dec), magnitude, bv, name, title: chinese[name] || name, designation, parsecs };
  });
  const indices = new Map(catalog.filter((s) => s.name).map((s) => [s.name, s.id]));
  const ink = {
    night: { base: '#131a2a', rim: '#182334', middle: '#283d57', edge: '#7790a2', tick: '#7891a364', text: '#f0e7d1', soft: '#b5c6d1', focus: '#ffc47c', halo: '#e6d7b42b', names: '#152134', bright: ['#d7e8ff', '#f2eee5', '#fff0bd', '#ffd3ae', '#ffaf94'] },
    card: { base: '#faf7ea', rim: '#f2eddf', middle: '#fffdf6', edge: '#55686a', tick: '#8c989895', text: '#173339', soft: '#4f646a', focus: '#963c22', halo: '#48525d20', names: '#fffcef', bright: ['#22466e', '#293549', '#39414b', '#655044', '#764635'] },
  };

  function prepare(utc, latitude, longitude) {
    const adjust = S.precession(utc);
    const look = S.horizontal(utc, latitude, longitude);
    return catalog.map((star) => {
      const horizon = look(adjust(star.vector));
      const screen = horizon[2] >= 0 ? S.project(horizon) : null;
      return { ...star, horizon, screen };
    });
  }

  const artPoint = ({ x, y }) => [MID + x * RIM, MID + y * RIM];
  const altitudeRing = (altitude) => RIM * Math.tan((90 - altitude) * S.DEG / 2);
  const findId = (key) => indices.get(key);
  const isVisible = (star, limit) => star.screen && star.magnitude <= limit;

  function disc(ctx, x, y, radius, color, stroke = false) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    if (stroke) {
      ctx.strokeStyle = color;
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.fill();
    }
  }

  function text(ctx, label, x, y, fontSize, color, align = 'center') {
    ctx.font = `${fontSize}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y);
  }

  function graticule(ctx, colors) {
    ctx.fillStyle = colors.base;
    ctx.fillRect(0, 0, SIZE, SIZE);
    const sky = ctx.createRadialGradient(MID - 60, MID - 80, 0, MID, MID, RIM);
    sky.addColorStop(0, colors.middle);
    sky.addColorStop(1, colors.rim);
    disc(ctx, MID, MID, RIM, sky);
    ctx.lineWidth = 1.1;
    ctx.setLineDash([2, 4]);
    for (const altitude of [30, 60]) {
      const r = altitudeRing(altitude);
      disc(ctx, MID, MID, r, colors.tick, true);
      text(ctx, `${altitude}°`, MID + 11, MID - r + 12, 13.5, colors.soft, 'left');
    }

    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(MID + Math.cos(a) * 7, MID + Math.sin(a) * 7);
      ctx.lineTo(MID + Math.cos(a) * RIM, MID + Math.sin(a) * RIM);
      ctx.strokeStyle = colors.tick;
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.lineWidth = 1.6;
    disc(ctx, MID, MID, RIM, colors.edge, true);

    const direction = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
    direction.forEach((word, i) => {
      const a = i * Math.PI / 4;
      const radius = RIM + (i % 2 ? 29 : 36);
      text(ctx, word, MID - Math.sin(a) * radius, MID - Math.cos(a) * radius, i % 2 ? 18 : 25, i % 2 ? colors.soft : colors.text);
    });
    ctx.lineWidth = 1.2;
    disc(ctx, MID, MID, 4, colors.edge, true);
  }

  function connections(ctx, places, overlay, theme) {
    if (overlay === 'none') return;
    for (let i = 0; i < patterns.length; i++) {
      if (overlay !== 'all' && overlay !== i) continue;
      const group = patterns[i];
      ctx.strokeStyle = theme === 'night' ? group.color : '#6b7c84';
      ctx.lineWidth = overlay === 'all' ? 1.45 : 2.6;
      ctx.globalAlpha = overlay === 'all' ? .55 : .9;
      ctx.beginPath();
      for (const path of group.paths) {
        for (let j = 1; j < path.length; j++) {
          const a = places[findId(path[j - 1])].horizon;
          const b = places[findId(path[j])].horizon;
          S.segment(a, b).forEach((coordinate, k) => {
            const [x, y] = artPoint(S.project(coordinate));
            if (k === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
        }
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function starlight(ctx, shown, colors, theme) {
    const bins = Array.from({ length: 5 }, () => Array.from({ length: 3 }, () => []));
    for (const star of shown) {
      const { magnitude, bv, screen } = star;
      const color = bv < .05 ? 0 : bv < .42 ? 1 : bv < .86 ? 2 : bv < 1.28 ? 3 : 4;
      const brightness = magnitude > 4.75 ? 0 : magnitude > 2.7 ? 1 : 2;
      bins[color][brightness].push(star);
      if (magnitude < .75) {
        const [x, y] = artPoint(screen);
        disc(ctx, x, y, 6.8 - magnitude * 1.4, colors.halo);
      }
    }
    bins.forEach((levels, color) => levels.forEach((points, brightness) => {
      ctx.beginPath();
      for (const star of points) {
        const [x, y] = artPoint(star.screen);
        const radius = Math.max(.74, 3.25 * (1.45 ** (-star.magnitude)));
        ctx.moveTo(x + radius, y);
        ctx.arc(x, y, radius, 0, 2 * Math.PI);
      }
      ctx.fillStyle = colors.bright[color];
      ctx.globalAlpha = (theme === 'night' ? [.44, .70, 1] : [.53, .76, 1])[brightness];
      ctx.fill();
    }));
    ctx.globalAlpha = 1;
  }

  function annotate(ctx, shown, target, colors, overlay, showNames) {
    const occupied = [];
    const group = Number.isInteger(overlay) ? new Set(patterns[overlay].paths.flat()) : null;
    const candidates = shown.filter((star) => star.title && (star.magnitude <= 1.32 || group?.has(star.name)) && star.id !== target?.id);
    const tags = showNames ? candidates.sort((a, b) => a.magnitude - b.magnitude) : [];
    if (target?.screen) tags.unshift(target);
    for (const star of tags) {
      const [x, y] = artPoint(star.screen);
      const focused = star.id === target?.id;
      const size = focused ? 21 : 17;
      if (focused) {
        ctx.lineWidth = 1.5;
        disc(ctx, x, y, 11, colors.focus, true);
      }
      if (!showNames) continue;
      const label = star.title || (focused ? '选中的星' : '');
      if (!label) continue;
      ctx.font = `${size}px ${FONT}`;
      const width = ctx.measureText(label).width;
      const gap = focused ? 15 : 10;
      const choices = [[x + gap, y - gap], [x - gap - width, y - gap], [x + gap, y + gap], [x - gap - width, y + gap]];
      const placed = choices.find(([left, top]) => {
        if ([left, left + width].some((side) => Math.hypot(side - MID, top - MID) > RIM - 5)) return false;
        return occupied.every((item) => left + width + 5 <= item.x || left >= item.x + item.width + 5 || Math.abs(top - item.y) > 21);
      });
      if (!placed) continue;
      const [px, py] = placed;
      occupied.push({ x: px, y: py, width });
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = colors.names;
      ctx.strokeText(label, px, py);
      ctx.fillStyle = focused ? colors.focus : colors.text;
      ctx.fillText(label, px, py);
    }
  }

  function paint(ctx, places, { limit = 5.5, theme = 'night', target, overlay = 'all', showNames = true } = {}) {
    const colors = ink[theme];
    graticule(ctx, colors);
    ctx.save();
    ctx.beginPath();
    ctx.arc(MID, MID, RIM, 0, Math.PI * 2);
    ctx.clip();
    const shown = places.filter((star) => isVisible(star, limit));
    connections(ctx, places, overlay, theme);
    starlight(ctx, shown, colors, theme);
    annotate(ctx, shown, places[target], colors, overlay, showNames);
    ctx.restore();
    return shown.length;
  }

  function track(ctx, samples, minute, altitude) {
    const { width, height } = ctx.canvas;
    const left = 42, top = 10, right = width - 17, bottom = height - 27;
    const x = (value) => left + value / 1440 * (right - left);
    const y = (value) => top + (90 - value) / 180 * (bottom - top);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#2a3b4d';
    ctx.fillRect(left, top, right - left, y(0) - top);
    for (const degree of [90, 0, -90]) {
      text(ctx, `${degree}°`, left - 7, y(degree), 13.5, '#cfdae1', 'right');
      ctx.strokeStyle = '#788c9f73';
      ctx.beginPath();
      ctx.moveTo(left, y(degree));
      ctx.lineTo(right, y(degree));
      ctx.stroke();
    }
    for (let hour = 0; hour <= 24; hour += 6) text(ctx, `${hour}`, x(hour * 60), height - 10, 14, '#b8c9d2');
    ctx.strokeStyle = '#ffc489';
    ctx.lineWidth = 2;
    ctx.beginPath();
    samples.forEach((sample, i) => {
      if (i === 0) ctx.moveTo(x(sample.minute), y(sample.altitude));
      else ctx.lineTo(x(sample.minute), y(sample.altitude));
    });
    ctx.stroke();
    disc(ctx, x(minute), y(altitude), 4, '#ffd7a3');
  }

  const CARD_WIDTH = 1008;
  const CARD_HEIGHT = 1160;

  function card(ctx, places, settings, notation) {
    const colors = ink.card;
    const margin = 45;
    const right = CARD_WIDTH - margin;
    ctx.fillStyle = colors.base;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
    text(ctx, '夜空留座', margin, 57, 52, colors.text, 'left');
    text(ctx, '圆心为天顶 · 东在左', right, 57, 18, colors.soft, 'right');
    text(ctx, notation.when, margin, 103, 20, colors.focus, 'left');
    text(ctx, notation.where, right, 103, 18, colors.text, 'right');
    ctx.save();
    ctx.translate(24, 122);
    paint(ctx, places, { ...settings, theme: 'card' });
    ctx.restore();
    ctx.strokeStyle = colors.edge;
    ctx.beginPath();
    ctx.moveTo(margin, 131);
    ctx.lineTo(right, 131);
    ctx.stroke();
    text(ctx, notation.star, margin, 1071, 21, colors.text, 'left');
    text(ctx, `显示至 ${settings.limit.toFixed(1)} 等`, right, 1071, 17, colors.soft, 'right');
    text(ctx, '星表 David Nash / Astronexus HYG v4.1，经筛选与补名 · CC BY-SA 4.0', margin, 1117, 15, colors.soft, 'left');
  }

  const api = { SIZE, MID, RIM, CARD_WIDTH, CARD_HEIGHT, catalog, patterns, findId, prepare, artPoint, isVisible, paint, track, card, text };
  if (isNode) module.exports = api;
  else root.NightChart = api;
})(globalThis);
