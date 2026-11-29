'use strict';

const city = globalThis.Fuchao;
const map = globalThis.FuchaoMap;
const find = (id) => document.getElementById(id);
const canvas = find('city-map');
const tideInput = find('tide');
const origin = find('origin');
const destination = find('destination');
const presets = Array.from(document.querySelectorAll('[data-tide]'));
const play = find('tide-play');
const min = Number(tideInput.min);
const max = Number(tideInput.max);
const step = Number(tideInput.step);
let tide = Number(tideInput.value);
let lastRoute = '';
let playing = false;
let direction = 1;
let playbackStart = null;
let frame = 0;
let originTide = tide;

for (const key of city.destinations) {
  for (const select of [origin, destination]) {
    const option = document.createElement('option');
    option.value = key;
    option.textContent = city.places[key].name;
    select.append(option);
  }
}
origin.value = 'station';
destination.value = 'tower';

function update() {
  const path = city.route(origin.value, destination.value, tide);
  map.draw(canvas, tide, origin.value, destination.value, path);
  find('tide-value').value = tide.toFixed(2);
  tideInput.setAttribute('aria-valuetext', `${tide.toFixed(2)} 米`);
  for (const button of presets) button.setAttribute('aria-pressed', String(Number(button.dataset.tide) === tide));
  find('route-metrics').hidden = !path;
  find('clearance').hidden = !path || !path.legs.length;
  const start = city.places[origin.value];
  const end = city.places[destination.value];
  let description;
  if (path?.legs.length) {
    const bridge = path.legs.find(({ road }) => ['旧拱桥', '屋顶连桥', '白塔高架'].includes(road.name));
    description = bridge ? `经${bridge.road.name}通行` : '当前可步行抵达';
  } else if (path) {
    description = '起点与终点相同';
  } else if (start.deck <= tide || end.deck <= tide) {
    const closed = Array.from(new Set([start, end])).filter((place) => place.deck <= tide).map((place) => place.name);
    description = `${closed.join('和')}已被潮水封闭`;
  } else {
    description = '当前潮位下，起点与终点之间的通路已中断';
  }
  const key = `${origin.value}:${destination.value}:${description}:${path?.legs.map((leg) => leg.road.name).join('/')}`;
  if (key !== lastRoute) {
    lastRoute = key;
    const status = find('route-message');
    status.textContent = description;
    status.dataset.unavailable = String(!path);
    const list = document.createDocumentFragment();
    for (const { road } of path?.legs ?? []) {
      const item = document.createElement('li');
      item.textContent = road.name;
      list.append(item);
    }
    find('route-legs').replaceChildren(list);
    canvas.setAttribute('aria-label', `伏潮城潮汐图。${start.name}至${end.name}，${description}。`);
  }
  if (path) {
    find('minutes').textContent = String(Math.round(path.minutes));
    find('metres').textContent = String(Math.round(path.length));
    find('clearance').textContent = `路线最低处距水面 ${path.clearance.toFixed(2)} 米`;
  }
}

function setTide(value) {
  const rounded = Math.round(Math.round(value / step) * step * 100) / 100;
  tide = Math.min(max, Math.max(min, rounded));
  tideInput.value = tide.toFixed(2);
  update();
}

function setPlayback(active) {
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  playing = active;
  if (tide >= max) direction = -1;
  if (tide <= min) direction = 1;
  playbackStart = null;
  originTide = tide;
  play.textContent = playing ? '暂停潮汐' : direction === 1 ? '自动涨潮' : '自动退潮';
  if (playing) frame = requestAnimationFrame(animate);
}

function animate(now) {
  frame = 0;
  playbackStart ??= now;
  const target = originTide + direction * (now - playbackStart) * 0.00042;
  if (Math.abs(target - tide) >= step / 2) setTide(target);
  if (target >= max || target <= min) {
    setPlayback(false);
    return;
  }
  frame = requestAnimationFrame(animate);
}

play.addEventListener('click', () => setPlayback(!playing));
tideInput.addEventListener('input', () => {
  setTide(Number(tideInput.value));
  setPlayback(false);
});
for (const preset of presets) preset.addEventListener('click', () => {
  setTide(Number(preset.dataset.tide));
  setPlayback(false);
});
origin.addEventListener('change', update);
destination.addEventListener('change', update);
find('swap').addEventListener('click', () => {
  [origin.value, destination.value] = [destination.value, origin.value];
  update();
});
new ResizeObserver(update).observe(canvas);
update();
