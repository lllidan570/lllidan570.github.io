(function (root) {
  'use strict';

  const speed = 343;
  const walls = {
    stone: { name: '石壁', reflection: 0.89, softening: 0.12 },
    plaster: { name: '灰泥', reflection: 0.68, softening: 0.36 },
    fabric: { name: '厚布', reflection: 0.40, softening: 0.66 },
  };
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  const image = (source, tile, span) => tile * span + (tile % 2 === 0 ? source : span - source);

  function fold(value, span) {
    const p = ((value % (2 * span)) + 2 * span) % (2 * span);
    return p <= span ? p : 2 * span - p;
  }

  function crossing(from, to, span) {
    const start = Math.min(from, to);
    const end = Math.max(from, to);
    const hits = [];
    for (let n = Math.floor(start / span) + 1; n * span < end; n++) {
      const position = n * span;
      if (position <= start) continue;
      hits.push((position - from) / (to - from));
    }
    return hits;
  }

  function trace(room, source, listener, i, j) {
    const x = image(source.x, i, room.width);
    const y = image(source.y, j, room.height);
    const dx = x - listener.x;
    const dy = y - listener.y;
    const distance = Math.hypot(dx, dy);
    const hits = [...crossing(listener.x, x, room.width), ...crossing(listener.y, y, room.height)].sort((a, b) => a - b);
    const reflect = walls[room.material] ?? walls.plaster;
    const order = Math.abs(i) + Math.abs(j);
    const points = [{ ...source }];
    for (const fraction of hits.toReversed()) {
      const at = { x: fold(listener.x + fraction * dx, room.width), y: fold(listener.y + fraction * dy, room.height) };
      if (Math.hypot(at.x - points.at(-1).x, at.y - points.at(-1).y) > 1e-9) points.push(at);
    }
    points.push({ ...listener });
    const pan = distance >= 0.01 ? clamp(dx / distance * 0.62, -0.62, 0.62) : 0;
    return {
      id: `${i},${j}`, distance, arrival: distance / speed, order, pan, points,
      gain: reflect.reflection ** order * 0.94 / Math.max(0.85, distance),
      softness: reflect.softening * order,
    };
  }

  function paths(room, source, listener, reflections = 5) {
    const lines = [];
    for (let i = -reflections; i <= reflections; i++) {
      const other = reflections - Math.abs(i);
      for (let j = -other; j <= other; j++) lines.push(trace(room, source, listener, i, j));
    }
    return lines.sort((a, b) => a.arrival - b.arrival || a.order - b.order);
  }

  function impulse(lines, sampleRate = 44100) {
    const last = lines.at(-1)?.arrival ?? 0;
    const frames = Math.ceil((last + 0.09) * sampleRate);
    const left = new Float32Array(frames);
    const right = new Float32Array(frames);
    for (const line of lines) {
      const delay = line.arrival * sampleRate;
      const start = Math.floor(delay);
      const f = delay - start;
      const leftGain = line.gain * Math.sqrt((1 - line.pan) / 2);
      const rightGain = line.gain * Math.sqrt((1 + line.pan) / 2);
      const color = clamp(line.softness * 0.22, 0, 0.86);
      const trail = Math.ceil(8 + line.softness * 4);
      for (let i = 0; i < trail; i++) {
        const envelope = (1 - color) * color ** i;
        left[start + i] += leftGain * (1 - f) * envelope;
        right[start + i] += rightGain * (1 - f) * envelope;
        left[start + i + 1] += leftGain * f * envelope;
        right[start + i + 1] += rightGain * f * envelope;
      }
    }
    let peak = 0.98;
    for (let i = 0; i < left.length; i++) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
    if (peak > 0.98) {
      const scale = 0.98 / peak;
      for (let i = 0; i < left.length; i++) { left[i] *= scale; right[i] *= scale; }
    }
    return { left, right, sampleRate };
  }

  function knock(lines, isDry = false, sampleRate = 44100) {
    const length = Math.ceil(sampleRate * (0.5 + (lines.at(-1)?.arrival ?? 0)));
    const left = new Float32Array(length);
    const right = new Float32Array(length);
    const duration = Math.round(sampleRate * 0.067);
    const original = new Float32Array(duration);
    let seed = 17301703;
    for (let i = 0; i < duration; i++) {
      const t = i / sampleRate;
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      const noise = (seed >>> 0) / 2147483648 - 1;
      const tone = 0.42 * Math.sin(t * 2 * Math.PI * 403) * Math.exp(-t * 116)
        + 0.17 * Math.sin(t * 2 * Math.PI * 818) * Math.exp(-t * 239);
      original[i] = Math.min(1, t * 2400) * (noise * Math.exp(-t * 440) * 0.66 + tone);
    }
    const soundPaths = isDry ? lines.filter((line) => line.order === 0) : lines;
    const direct = soundPaths.find((line) => line.order === 0);
    const normalization = direct ? 0.67 / Math.max(0.025, direct.gain) : 1;
    for (const line of soundPaths) {
      const index = Math.round(line.arrival * sampleRate);
      const lg = line.gain * Math.sqrt((1 - line.pan) / 2);
      const rg = line.gain * Math.sqrt((1 + line.pan) / 2);
      const filter = clamp(line.softness * 0.44, 0, 0.91);
      let tone = 0;
      for (let i = 0; i < duration; i++) {
        tone = tone * filter + original[i] * (1 - filter);
        left[index + i] += tone * lg * normalization;
        right[index + i] += tone * rg * normalization;
      }
    }
    for (let i = 0; i < length; i++) {
      left[i] = Math.tanh(left[i]);
      right[i] = Math.tanh(right[i]);
    }
    return { left, right, sampleRate };
  }

  const model = { speed, walls, paths, trace, impulse, knock };
  if (typeof module === 'object' && module.exports) module.exports = model;
  else root.EchoRoom = model;
})(globalThis);
