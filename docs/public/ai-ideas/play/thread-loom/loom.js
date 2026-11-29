(function (root) {
  'use strict';

  const size = 160;
  const margin = 3;
  const DEFAULT = Object.freeze({ pins: 160, steps: 2200, alpha: .055, diameter: 174, contrast: 1.06 });
  const clamp = (n, min = 0, max = 1) => Math.min(max, Math.max(min, n));
  const shorterGap = (a, b, count) => Math.min(Math.abs(a - b), count - Math.abs(a - b));

  function pinPosition(index, count, centerX, centerY, radius) {
    const angle = Math.PI * 2 * index / count;
    return { x: centerX + radius * Math.sin(angle), y: centerY - radius * Math.cos(angle) };
  }

  function positions(count, dimension = size) {
    if (!Number.isInteger(count) || count < 24 || count > 192) throw new RangeError('需要 24 至 192 个钉位。');
    const mid = (dimension - 1) / 2;
    return Array.from({ length: count }, (_, i) => pinPosition(i, count, mid, mid, mid - margin));
  }

  function targetFromPixels(pixels, contrast = 1, dimension = size) {
    if (pixels.length !== dimension * dimension * 4) throw new RangeError('色彩底图网格不匹配。');
    const target = new Float32Array(dimension * dimension);
    const mid = (dimension - 1) / 2;
    for (let y = 0; y < dimension; y++) {
      for (let x = 0; x < dimension; x++) {
        const i = y * dimension + x;
        if ((x - mid) ** 2 + (y - mid) ** 2 > (mid - margin - 1) ** 2) continue;
        const p = 4 * i;
        const opacity = pixels[p + 3] / 255;
        const brightness = (.2126 * pixels[p] + .7152 * pixels[p + 1] + .0722 * pixels[p + 2]) / 255;
        target[i] = clamp(((1 - brightness) * opacity) ** .91 * contrast);
      }
    }
    return target;
  }

  function rasterize(point, next, dim) {
    const swap = Math.abs(next.y - point.y) > Math.abs(next.x - point.x);
    let [start, lower, end, upper] = swap ? [point.y, point.x, next.y, next.x] : [point.x, point.y, next.x, next.y];
    if (end < start) [start, lower, end, upper] = [end, upper, start, lower];
    const slope = (upper - lower) / (end - start);
    const length = Math.floor(end) - Math.ceil(start) + 1;
    const pixels = new Uint16Array(length * 2);
    const strength = new Uint8Array(length * 2);
    let index = 0;
    for (let axis = Math.ceil(start); axis <= Math.floor(end); axis++) {
      const x = lower + (axis - start) * slope;
      const low = Math.floor(x);
      const fraction = Math.round((x - low) * 255);
      pixels[index] = swap ? axis * dim + low : low * dim + axis;
      strength[index++] = 255 - fraction;
      pixels[index] = swap ? axis * dim + low + 1 : (low + 1) * dim + axis;
      strength[index++] = fraction;
    }
    return { pixels, strength, scale: length ** -.22, uses: 0 };
  }

  function create(target, count = DEFAULT.pins, { alpha = DEFAULT.alpha, dimension = size, maxUses = 3 } = {}) {
    if (!Number.isInteger(dimension) || dimension < 28 || dimension > 256 || target.length !== dimension ** 2 || !(alpha > 0 && alpha <= .7) || !Number.isInteger(maxUses) || maxUses < 1) throw new RangeError('线画网格或参数无效。');
    const nails = positions(count, dimension);
    const arcs = Array.from({ length: count }, () => Array(count));
    const gap = Math.max(4, Math.round(count * .045));
    for (let a = 0; a < count; a++) {
      for (let b = a + 1; b < count; b++) {
        if (shorterGap(a, b, count) < gap) continue;
        arcs[a][b] = arcs[b][a] = rasterize(nails[a], nails[b], dimension);
      }
    }

    const coverage = new Float32Array(target.length);
    const toAlpha = Float32Array.from({ length: 256 }, (_, k) => alpha * k / 255);
    const trail = [0];
    let reroute = null;
    let finished = false;
    let error = target.reduce((sum, shade) => sum + shade ** 2, 0);

    function gain({ pixels, strength }) {
      let total = 0;
      for (let i = 0; i < pixels.length; i++) {
        const at = pixels[i];
        const prior = coverage[at];
        const delta = (1 - prior) * toAlpha[strength[i]];
        total += delta * (2 * (target[at] - prior) - delta);
      }
      return total;
    }

    function choice(current, previous, earlier) {
      let best;
      let quality = 0;
      for (let to = 0; to < count; to++) {
        const edge = arcs[current][to];
        if (!edge || edge.uses >= maxUses || to === previous || to === earlier) continue;
        const earned = gain(edge);
        const score = earned * edge.scale * (1 - edge.uses * .11);
        if (score > quality) { best = { to, change: earned, score }; quality = score; }
      }
      return quality >= .0005 ? best : null;
    }

    function searchRim(current) {
      let best;
      let score = 0;
      // Moving by adjacent pins uses the rim without drawing across the image.
      for (let distance = 1; distance <= count / 2; distance++) {
        for (const direction of [-1, 1]) {
          const pin = (current + count + distance * direction) % count;
          const next = choice(pin);
          if (!next) continue;
          const value = next.score / (1 + .19 * distance);
          if (value > score) { best = { pin, direction, next }; score = value; }
        }
        if (best && (distance >= 7 || best.next.score > .27)) break;
      }
      return best;
    }

    function add() {
      const current = trail.at(-1);
      let next = reroute ? null : choice(current, trail.at(-2), trail.at(-3));
      if (!next) {
        reroute ||= searchRim(current);
        if (!reroute) return false;
        if (current !== reroute.pin) {
          trail.push((current + count + reroute.direction) % count);
          return true;
        }
        next = reroute.next;
        reroute = null;
      }
      const edge = arcs[current][next.to];
      for (let i = 0; i < edge.pixels.length; i++) {
        const at = edge.pixels[i];
        coverage[at] += (1 - coverage[at]) * toAlpha[edge.strength[i]];
      }
      edge.uses++;
      trail.push(next.to);
      error -= next.change;
      return true;
    }

    function advance(steps) {
      for (let i = 0; i < steps && !finished; i++) finished = !add();
      return trail.length - 1;
    }

    return { nails, trail, coverage, advance, get finished() { return finished; }, get error() { return error; } };
  }

  const chord = (a, b, count, diameter) => diameter * Math.sin(Math.PI * shorterGap(a, b, count) / count);

  function lengthProfile(trail, pins, diameter) {
    const lengths = [0];
    for (let i = 1; i < trail.length; i++) lengths.push(lengths[i - 1] + chord(trail[i - 1], trail[i], pins, diameter));
    return lengths;
  }

  function routeCSV(trail, pins, diameter) {
    const lengths = lengthProfile(trail, pins, diameter);
    const rows = ['step,from_pin,to_pin,route,chord_mm,total_mm'];
    for (let i = 1; i < trail.length; i++) {
      const route = shorterGap(trail[i], trail[i - 1], pins) === 1 ? 'rim' : 'cross';
      rows.push([i, trail[i - 1] + 1, trail[i] + 1, route, (lengths[i] - lengths[i - 1]).toFixed(2), lengths[i].toFixed(2)].join(','));
    }
    return rows.join('\r\n') + '\r\n';
  }

  const api = { size, margin, DEFAULT, shorterGap, pinPosition, positions, targetFromPixels, create, chord, lengthProfile, routeCSV };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ThreadLoom = api;
})(globalThis);
