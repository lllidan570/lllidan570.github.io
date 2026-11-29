(function (root) {
  'use strict';

  function arrange(data) {
    const positions = new Map();
    const groups = Math.max(1, data.groups);
    const count = data.nodes.length;
    const rootRadius = 25 + Math.sqrt(count) * 8;
    for (const [i, note] of data.nodes.entries()) {
      const compass = note.component * Math.PI * 2 / groups;
      const centreX = groups > 1 ? Math.cos(compass) * rootRadius * 0.68 : 0;
      const centreY = groups > 1 ? Math.sin(compass) * rootRadius * 0.68 : 0;
      const azimuth = i * 2.399963229728653;
      const r = 8 + Math.sqrt(i + 0.5) * 2.1;
      positions.set(note.id, { x: centreX + Math.cos(azimuth) * r, y: centreY + Math.sin(azimuth) * r, vx: 0, vy: 0, centreX, centreY });
    }
    const points = [...positions.values()];
    for (let step = 0; step < 150; step++) {
      for (let i = 0; i < points.length; i++) {
        const a = points[i];
        for (let j = i + 1; j < points.length; j++) {
          const b = points[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const distance = Math.max(1, dx * dx + dy * dy);
          const factor = 950 / (distance * Math.sqrt(distance));
          a.vx += dx * factor;
          a.vy += dy * factor;
          b.vx -= dx * factor;
          b.vy -= dy * factor;
        }
      }
      for (const edge of data.edges) {
        const a = positions.get(edge.from);
        const b = positions.get(edge.to);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.max(0.15, Math.hypot(dx, dy));
        const factor = (distance - 29) / distance * 0.030;
        a.vx += factor * dx;
        a.vy += factor * dy;
        b.vx -= factor * dx;
        b.vy -= factor * dy;
      }
      for (const point of points) {
        point.vx = (point.vx + (point.centreX - point.x) * 0.021) * 0.72;
        point.vy = (point.vy + (point.centreY - point.y) * 0.021) * 0.72;
        point.x += point.vx;
        point.y += point.vy;
      }
    }
    return positions;
  }

  const tones = ['#a0d7c7', '#ecb883', '#b5afea', '#91b9e5', '#eaa6bc', '#cbd694'];
  const box = (width, height) => ({ x: width / 2, y: height / 2 });

  function screen(positions, width, height, camera) {
    const points = [...positions.values()];
    if (!points.length) return new Map();
    const lowX = Math.min(...points.map((point) => point.x));
    const lowY = Math.min(...points.map((point) => point.y));
    const highX = Math.max(...points.map((point) => point.x));
    const highY = Math.max(...points.map((point) => point.y));
    const center = box(width, height);
    const scale = Math.min((width - 70) / Math.max(30, highX - lowX), (height - 60) / Math.max(30, highY - lowY)) * camera.zoom;
    return new Map([...positions.entries()].map(([key, p]) => [key, {
      x: center.x + camera.x + (p.x - (lowX + highX) / 2) * scale,
      y: center.y + camera.y + (p.y - (lowY + highY) / 2) * scale,
    }]));
  }

  function draw(context, width, height, data, positions, view) {
    const mapped = screen(positions, width, height, view.camera);
    const ink = context.createRadialGradient(width / 2, height / 2, 20, width / 2, height / 2, Math.max(width, height) * 0.62);
    ink.addColorStop(0, '#233044');
    ink.addColorStop(1, '#111927');
    context.fillStyle = ink;
    context.fillRect(0, 0, width, height);
    context.fillStyle = '#9cb5d529';
    for (let y = 14; y < height; y += 23) for (let x = 15; x < width; x += 23) context.fillRect(x, y, 1, 1);
    const note = data.exact.get(view.selected);
    const neighbors = new Set(note ? [note.id, ...note.incoming.map(({ from }) => from), ...note.outgoing.map(({ to }) => to)] : []);
    for (const edge of data.edges) {
      const a = mapped.get(edge.from);
      const b = mapped.get(edge.to);
      const involved = edge.from === view.selected || edge.to === view.selected;
      context.strokeStyle = involved ? '#cee7c7bd' : '#9db0ce45';
      context.lineWidth = involved ? 1.55 : 0.94;
      context.beginPath();
      context.moveTo(a.x, a.y);
      context.lineTo(b.x, b.y);
      context.stroke();
      if (involved) {
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        const x = b.x - Math.cos(angle) * 9;
        const y = b.y - Math.sin(angle) * 9;
        context.beginPath();
        context.moveTo(x - 6 * Math.cos(angle - 0.5), y - 6 * Math.sin(angle - 0.5));
        context.lineTo(x, y);
        context.lineTo(x - 6 * Math.cos(angle + 0.5), y - 6 * Math.sin(angle + 0.5));
        context.stroke();
      }
    }
    const priority = [...data.nodes].sort((a, b) => Number(neighbors.has(a.id)) - Number(neighbors.has(b.id)));
    const labels = [];
    for (const item of priority) {
      const p = mapped.get(item.id);
      const active = item.id === view.selected;
      const matched = view.matches?.has(item.id) ?? true;
      const connected = neighbors.has(item.id);
      const radius = Math.min(8.4, 3.3 + Math.sqrt(item.incoming.length + item.outgoing.length));
      context.globalAlpha = matched ? (note && !connected ? 0.51 : 1) : 0.19;
      context.beginPath();
      context.arc(p.x, p.y, radius, 0, Math.PI * 2);
      context.fillStyle = tones[item.component % tones.length];
      context.fill();
      if (active) {
        context.beginPath();
        context.arc(p.x, p.y, radius + 5, 0, Math.PI * 2);
        context.strokeStyle = '#fff0b7';
        context.lineWidth = 1.4;
        context.stroke();
      }
      if (active || (matched && (data.nodes.length < 25 || connected || view.matches))) labels.push({ item, p, radius, active });
    }
    context.globalAlpha = 1;
    context.textBaseline = 'middle';
    context.font = '12px "Microsoft YaHei", sans-serif';
    for (const { item, p, radius, active } of labels) {
      const left = p.x > width * 0.72;
      context.textAlign = left ? 'right' : 'left';
      const x = p.x + (left ? -1 : 1) * (radius + 4);
      const label = Array.from(item.title).slice(0, 16).join('');
      context.lineWidth = 3;
      context.strokeStyle = '#172234';
      context.strokeText(label, x, p.y + 11);
      context.fillStyle = active ? '#ffecb3' : '#dfecf2';
      context.fillText(label, x, p.y + 11);
    }
    return mapped;
  }

  const library = { arrange, draw };
  if (typeof module === 'object' && module.exports) module.exports = library;
  else root.Constellation = library;
})(globalThis);
