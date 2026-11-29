'use strict';

const COUNT = 540;
const PERIOD = 15;
const TAU = Math.PI * 2;
const clamp = (x, lower, upper) => Math.min(upper, Math.max(lower, x));
const mix = (a, b, amount) => a + (b - a) * amount;

function path(start, ...segments) {
  const points = [start];
  for (const segment of segments) {
    const [x, y] = points.at(-1);
    if (segment.length === 2) {
      points.push(segment);
      continue;
    }
    const [a, b, c, d, u, v] = segment;
    for (let n = 1; n <= 36; n++) {
      const t = n / 36;
      const p = 1 - t;
      points.push([
        x * p ** 3 + 3 * a * p ** 2 * t + 3 * c * p * t ** 2 + u * t ** 3,
        y * p ** 3 + 3 * b * p ** 2 * t + 3 * d * p * t ** 2 + v * t ** 3,
      ]);
    }
  }
  return points;
}

function oval(x, y, width, height, start = 0, end = TAU) {
  return Array.from({ length: 81 }, (_, i) => {
    const angle = mix(start, end, i / 80);
    return [x + width * Math.cos(angle), y + height * Math.sin(angle)];
  });
}

const strand = (weight, coords) => ({ weight, coords });

const wing = [
  strand(5.1, path([-.035, -.13], [-.34, -.44, -.69, -.70, -.98, -.61], [-1.00, -.51, -.88, -.28, -.77, -.17],
    [-.71, -.09, -.64, -.057, -.56, -.025], [-.35, .049, -.165, .045, -.035, -.13])),
  strand(3.6, path([-.041, -.045], [-.24, .063, -.43, -.02, -.63, -.018], [-.62, .235, -.51, .39, -.32, .44],
    [-.15, .43, -.07, .27, -.041, -.045])),
  strand(1.7, path([-.064, -.094], [-.29, -.20, -.53, -.38, -.89, -.53])),
  strand(1.4, path([-.21, -.19], [-.39, -.13, -.51, -.122, -.75, -.18])),
  strand(1.15, path([-.37, -.28], [-.48, -.31, -.55, -.39, -.64, -.51])),
  strand(1.18, path([-.16, .061], [-.33, .11, -.40, .18, -.44, .34])),
  strand(0.96, path([-.11, .093], [-.17, .21, -.195, .26, -.26, .38])),
  strand(0.94, path([-.037, -.245], [-.08, -.36, -.15, -.45, -.27, -.48])),
  strand(0.82, oval(-.65, -.305, .063, .034, .18, TAU - .46)),
];

const moth = [
  ...wing,
  ...wing.map(({ weight, coords }) => strand(weight, coords.map(([x, y]) => [-x, y]))),
  strand(2.8, path([0, -.28], [-.061, -.21, -.083, -.08, -.054, .044], [-.031, .16, -.042, .25, 0, .36],
    [.037, .238, .036, .156, .055, .045], [.075, -.09, .061, -.22, 0, -.28])),
  strand(1, oval(0, -.255, .039, .047)),
  strand(1.05, path([0, -.18], [0, .32])),
];

const lamp = [
  strand(4.6, path([-.36, -.43], [.36, -.43], [.45, .50], [-.45, .50], [-.36, -.43])),
  strand(3.5, path([-.36, -.43], [-.22, -.63], [.22, -.63], [.36, -.43])),
  strand(2.8, path([-.45, .50], [-.37, .62], [.37, .62], [.45, .50])),
  strand(1.53, path([-.29, -.39], [-.33, .46])),
  strand(1.53, path([.29, -.39], [.33, .46])),
  strand(1.33, path([-.358, -.25], [.358, -.25])),
  strand(1.0, path([-.396, .35], [.396, .35])),
  strand(2.8, oval(0, -.665, .123, .091, Math.PI, 2 * Math.PI)),
  strand(1.9, path([-.083, .29], [-.155, .16, -.1, .047, -.02, -.031], [.019, -.072, .035, -.204, .023, -.24],
    [.111, -.118, .119, .012, .139, .106], [.161, .245, .087, .296, -.083, .29])),
  strand(1.23, path([-.036, .31], [-.085, .22, -.04, .172, .015, .079], [.06, .176, .095, .223, .048, .31])),
  strand(1.1, path([-.22, .45], [-.15, .40], [.17, .40], [.25, .45])),
  strand(0.8, path([-.67, -.20], [-.74, -.24, -.77, -.32, -.9, -.30])),
  strand(0.8, path([.67, -.20], [.74, -.24, .77, -.32, .9, -.30])),
  strand(0.8, path([-.62, .15], [-.75, .18, -.74, .23, -.88, .25])),
  strand(0.8, path([.62, .15], [.75, .18, .74, .23, .88, .25])),
];

const ship = [
  strand(5.5, path([-.91, .28], [-.52, .30, .35, .33, .91, .233], [.78, .40, .65, .52, .32, .53],
    [.02, .55, -.32, .50, -.52, .481], [-.72, .46, -.83, .39, -.91, .28])),
  strand(2.35, path([-.02, .302], [-.03, -.72])),
  strand(4.52, path([-.052, -.62], [-.2, -.26, -.432, -.073, -.69, .185], [-.46, .157, -.231, .19, -.057, .23], [-.052, -.62])),
  strand(3.46, path([.01, -.48], [.14, -.36, .36, -.24, .55, .17], [.26, .145, .12, .17, .02, .245], [.01, -.48])),
  strand(1.65, path([-.17, -.31], [-.23, -.113, -.39, .037, -.50, .14])),
  strand(1.05, path([.11, -.31], [.19, -.145, .35, -.003, .429, .13])),
  strand(1, path([-.032, -.71], [.24, -.65], [.106, -.605], [.22, -.537], [-.025, -.583])),
  strand(2.15, path([-1.0, .61], [-.67, .59, -.60, .65, -.31, .608], [.02, .565, .11, .65, .41, .624],
    [.64, .596, .76, .65, .995, .618])),
  strand(1.27, path([-.82, .70], [-.47, .724, -.47, .68, -.228, .715], [.047, .754, .245, .7, .515, .715])),
  strand(.82, path([.606, .733], [.77, .696, .92, .734, .988, .725])),
];

function hash(i, seed) {
  let n = Math.imul(i + (seed + 11) * 113, 0x7feb352d);
  n = Math.imul(n ^ (n >>> 14), 0x846ca68b);
  return (n >>> 0) / 4294967295;
}

function sample(lines, total) {
  const weight = lines.reduce((sum, line) => sum + line.weight, 0);
  let serial = 0;
  let accumulated = 0;
  return lines.flatMap((line, index) => {
    accumulated += line.weight;
    const cutoff = index === lines.length - 1 ? total : Math.round(total * accumulated / weight);
    const count = cutoff - serial;
    const coords = line.coords;
    const distance = coords.map(() => 0);
    for (let i = 1; i < coords.length; i++) {
      const [px, py] = coords[i - 1];
      const [x, y] = coords[i];
      distance[i] = distance[i - 1] + Math.hypot(x - px, y - py);
    }
    const maximum = distance.at(-1);
    let j = 1;
    const points = [];
    for (let i = 0; i < count; i++, serial++) {
      const target = maximum * (i + 0.14 + 0.72 * hash(serial, 2)) / count;
      while (j < distance.length - 1 && distance[j] < target) j++;
      const t = (target - distance[j - 1]) / (distance[j] - distance[j - 1]);
      const x = mix(coords[j - 1][0], coords[j][0], t);
      const y = mix(coords[j - 1][1], coords[j][1], t);
      const scatter = hash(serial, 3) ** 3 * 0.029;
      const angle = TAU * hash(serial, 4);
      points.push({
        x: x + Math.cos(angle) * scatter,
        y: y + Math.sin(angle) * scatter,
        intensity: 0.35 + 0.65 * hash(serial, 6),
        size: 0.60 + hash(serial, 9) ** 2 * 1.45,
      });
    }
    return points;
  });
}

// Hungarian assignment minimizes the sum of squared travel distances.
function assign(from, to) {
  const n = from.length;
  if (!n || to.length !== n) throw new Error('Match two nonempty equal-length point sets');
  const u = new Float64Array(n + 1);
  const v = new Float64Array(n + 1);
  const matching = new Int32Array(n + 1);
  const previous = new Int32Array(n + 1);
  const cost = from.map(({ x, y }) => Float64Array.from(to, (point) => (x - point.x) ** 2 + (y - point.y) ** 2));
  for (let i = 1; i <= n; i++) {
    matching[0] = i;
    const best = new Float64Array(n + 1).fill(Infinity);
    const explored = new Uint8Array(n + 1);
    let column = 0;
    do {
      explored[column] = 1;
      const row = matching[column];
      const edge = cost[row - 1];
      let delta = Infinity;
      let next = 0;
      for (let j = 1; j <= n; j++) {
        if (explored[j]) continue;
        const price = edge[j - 1] - u[row] - v[j];
        if (price < best[j]) {
          best[j] = price;
          previous[j] = column;
        }
        if (best[j] < delta) {
          delta = best[j];
          next = j;
        }
      }
      for (let j = 0; j <= n; j++) {
        if (explored[j]) {
          u[matching[j]] += delta;
          v[j] -= delta;
        } else best[j] -= delta;
      }
      column = next;
    } while (matching[column]);
    do {
      const back = previous[column];
      matching[column] = matching[back];
      column = back;
    } while (column);
  }
  const permutation = [];
  for (let j = 1; j <= n; j++) permutation[matching[j] - 1] = j - 1;
  return permutation;
}

function makeCycle() {
  const states = [
    { name: '飞蛾', color: [132, 209, 200], points: sample(moth, COUNT) },
    { name: '灯', color: [250, 178, 111], points: sample(lamp, COUNT) },
    { name: '船', color: [171, 204, 239], points: sample(ship, COUNT) },
  ];
  return states.map((from, index) => {
    const to = states[(index + 1) % states.length];
    const assignment = assign(from.points, to.points);
    return { from, to, pairs: assignment.map((j, i) => [from.points[i], to.points[j]]) };
  });
}

function moment(cycle, seconds) {
  const clock = ((seconds % PERIOD) + PERIOD) % PERIOD;
  const phase = clock / 5;
  const stage = Math.floor(phase);
  const progress = clamp((clock - stage * 5 - 0.96) / 3.42, 0, 1);
  const eased = progress ** 3 * (10 + progress * (-15 + 6 * progress));
  const material = cycle[stage];
  const interaction = Math.sin(Math.PI * progress) ** 2;
  const points = material.pairs.map(([from, to]) => {
    const x = mix(from.x, to.x, eased);
    const y = mix(from.y, to.y, eased);
    const drift = Math.sin(from.x * 9 + from.y * 6 + to.y * 7) * interaction * 0.16;
    return {
      x: x - drift * (to.y - from.y), y: y + drift * (to.x - from.x),
      size: mix(from.size, to.size, eased), intensity: mix(from.intensity, to.intensity, eased),
    };
  });
  const color = material.from.color.map((value, i) => Math.round(mix(value, material.to.color[i], eased)));
  return { points, color, interaction, progress, from: material.from.name, to: material.to.name, clock };
}

module.exports = { COUNT, PERIOD, clamp, mix, hash, assign, makeCycle, moment };
