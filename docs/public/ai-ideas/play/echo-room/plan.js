(function (root) {
  'use strict';

  const ink = { gold: '#ffc77e', source: '#f3a67b', listener: '#a6e3ce', sub: '#b7d4ce', paper: '#243b41' };

  function geometry(width, height, room) {
    const scale = Math.min((width - 55) / room.width, (height - 55) / room.height);
    return { scale, left: (width - room.width * scale) / 2, top: (height - room.height * scale) / 2 };
  }

  function plan(context, width, height, room, source, listener, paths, chosen, focus) {
    context.fillStyle = ink.paper;
    context.fillRect(0, 0, width, height);
    const { scale, left, top } = geometry(width, height, room);
    const w = room.width * scale;
    const h = room.height * scale;
    context.fillStyle = '#1d3035';
    context.fillRect(left, top, w, h);
    context.strokeStyle = '#a8ccbe1c';
    context.lineWidth = 1;
    context.beginPath();
    for (let x = 1; x < room.width; x++) {
      context.moveTo(left + x * scale, top);
      context.lineTo(left + x * scale, top + h);
    }
    for (let y = 1; y < room.height; y++) {
      context.moveTo(left, top + y * scale);
      context.lineTo(left + w, top + y * scale);
    }
    context.stroke();
    context.lineWidth = 1.55;
    context.strokeStyle = '#9eb9aa';
    context.strokeRect(left, top, w, h);

    function beam(path) {
      context.beginPath();
      path.points.forEach(({ x, y }, i) => {
        if (i) context.lineTo(left + x * scale, top + y * scale);
        else context.moveTo(left + x * scale, top + y * scale);
      });
    }
    for (const ray of paths.slice(0, 5)) {
      if (ray.id === chosen.id) continue;
      beam(ray);
      context.lineWidth = 1.25;
      context.strokeStyle = '#93b5b080';
      context.setLineDash(ray.order ? [5, 5] : []);
      context.stroke();
    }
    context.setLineDash([]);
    beam(chosen);
    context.lineWidth = 6;
    context.strokeStyle = '#efa76930';
    context.stroke();
    context.lineWidth = 2;
    context.strokeStyle = ink.gold;
    context.stroke();
    for (const point of chosen.points.slice(1, -1)) {
      context.beginPath();
      context.arc(left + point.x * scale, top + point.y * scale, 3.7, 0, Math.PI * 2);
      context.fillStyle = ink.gold;
      context.fill();
    }

    function pin(point, color, name, id) {
      const x = left + point.x * scale;
      const y = top + point.y * scale;
      context.beginPath();
      context.arc(x, y, 7, 0, Math.PI * 2);
      context.fillStyle = color;
      context.fill();
      context.lineWidth = 1.5;
      context.strokeStyle = '#1c3033';
      context.stroke();
      if (focus === id) {
        context.beginPath();
        context.arc(x, y, 11, 0, Math.PI * 2);
        context.strokeStyle = `${color}aa`;
        context.stroke();
      }
      context.font = '12px "Microsoft YaHei", sans-serif';
      context.textBaseline = 'middle';
      context.textAlign = point.x > room.width / 2 ? 'right' : 'left';
      const px = x + (point.x > room.width / 2 ? -13 : 13);
      const py = y + (point.y > 0.78 * room.height ? -13 : 13);
      context.lineWidth = 3;
      context.strokeStyle = '#213035';
      context.strokeText(name, px, py);
      context.fillStyle = color;
      context.fillText(name, px, py);
    }
    pin(source, ink.source, '声源', 'source');
    pin(listener, ink.listener, '听者', 'listener');
    return { scale, left, top };
  }

  function timeline(context, width, height, paths, chosen) {
    const left = 29;
    const right = width - 16;
    const top = 14;
    const floor = height - 24;
    const span = Math.ceil(Math.max(0.04, paths.at(-1).arrival) * 20) / 20;
    const x = (time) => left + (right - left) * time / span;
    const peak = Math.max(...paths.map(({ gain }) => gain), 1e-6);
    context.fillStyle = '#24363d';
    context.fillRect(0, 0, width, height);
    context.font = '11px Consolas, monospace';
    context.textBaseline = 'middle';
    context.textAlign = 'center';
    context.lineWidth = 1;
    const grid = width < 580 ? 4 : 6;
    for (let i = 0; i <= grid; i++) {
      const time = span * i / grid;
      const px = x(time);
      context.beginPath();
      context.moveTo(px, top);
      context.lineTo(px, floor);
      context.strokeStyle = '#a2bdba2a';
      context.stroke();
      context.fillStyle = ink.sub;
      context.fillText(String(Math.round(time * 1000)), px, height - 11);
    }
    for (const path of paths) {
      const px = x(path.arrival);
      const stem = (floor - top) * Math.sqrt(path.gain / peak);
      context.beginPath();
      context.moveTo(px, floor);
      context.lineTo(px, floor - stem);
      context.strokeStyle = path.id === chosen.id ? ink.gold : path.order === 0 ? ink.listener : '#7ea5a17b';
      context.lineWidth = path.id === chosen.id ? 2.6 : 1.2;
      context.stroke();
    }
    context.fillStyle = ink.sub;
    context.textAlign = 'left';
    context.fillText('ms', 5, height - 11);
    return { span, left, right };
  }

  const drawing = { geometry, plan, timeline };
  if (typeof module === 'object' && module.exports) module.exports = drawing;
  else root.EchoPlan = drawing;
})(globalThis);
