'use strict';

const { recipes, makeSurface, makeMap, sun } = PoolOptics;
const { floorPixels, crossSection } = PoolRender;
const get = (id) => document.getElementById(id);
const canvas = get('water');
const ctx = canvas.getContext('2d');
const preset = get('surface');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const density = 208;
const traceLight = makeMap(density, 215);
const picture = document.createElement('canvas');
picture.width = density;
picture.height = density;
const ink = picture.getContext('2d');
let still = reduced.matches;
let mode = 'bottom';
let phase = 1.85;
let previous = null;
let frame = null;
let rings = [];

recipes.forEach(({ name }, i) => {
  const entry = document.createElement('option');
  entry.value = String(i);
  entry.textContent = name;
  preset.append(entry);
});

function updateSettings() {
  get('depth-value').textContent = `${Number(get('depth').value).toFixed(2)} m`;
  get('angle-value').textContent = `${get('angle').value}°`;
  get('height-value').textContent = `${Number(get('height').value).toFixed(2)} 倍`;
  get('still').textContent = still ? '继续移动' : '暂停';
  get('still').setAttribute('aria-label', still ? '继续水波动画' : '暂停水波动画');
}

function paint() {
  const size = canvas.width;
  const recipe = recipes[Number(preset.value) || 0];
  const strength = Number(get('height').value);
  const depth = Number(get('depth').value);
  const sunlight = sun(Number(get('angle').value));
  const water = makeSurface(recipe.waves, strength, phase, rings);
  if (mode === 'cross') {
    crossSection(ctx, { x: 0, y: 0, width: size, height: size }, water, sunlight, depth);
  } else {
    const intensity = traceLight(water, sunlight, depth);
    floorPixels(ink, intensity, density, get('tile').checked);
    ctx.drawImage(picture, 0, 0, size, size);
  }
}

function queue() {
  if (frame === null) frame = requestAnimationFrame(drawFrame);
}

function drawFrame(now) {
  frame = null;
  if (!still && previous !== null && now - previous < 32) { queue(); return; }
  if (!still && previous !== null) phase += Math.min(.085, (now - previous) / 1000);
  previous = still ? null : now;
  rings = rings.filter(({ at }) => phase - at < 3);
  paint();
  if (!still) queue();
}

function toView(view) {
  mode = view;
  get('bottom').setAttribute('aria-pressed', String(view === 'bottom'));
  get('cross').setAttribute('aria-pressed', String(view === 'cross'));
  get('mode-label').textContent = view === 'cross' ? '侧视 · 光路' : '池底 · 光强';
  canvas.classList.toggle('cut', view === 'cross');
  canvas.setAttribute('aria-label', view === 'cross' ? '从入射到落点的一束束折射光' : '浅水折射形成的池底亮纹');
  queue();
}

function drop(x, y) {
  rings.push({ x, y, at: phase - (still ? .29 : 0) });
  if (rings.length > 4) rings.shift();
  get('status').textContent = still ? '水滴已落下。可以继续水波动画。' : '水滴已落下。';
  queue();
}

function saveFrame() {
  canvas.toBlob((blob) => {
    if (!blob) {
      get('status').textContent = '当前画面保存失败。';
      return;
    }
    const link = document.createElement('a');
    link.download = `池底的太阳-${mode === 'cross' ? '侧视光路' : '池底光纹'}.png`;
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1500);
    get('status').textContent = '这一帧已导出为 PNG。';
  });
}

for (const id of ['depth', 'angle', 'height']) get(id).addEventListener('input', () => { updateSettings(); queue(); });
get('tile').addEventListener('change', queue);
get('still').addEventListener('click', () => { still = !still; previous = null; updateSettings(); queue(); });
get('surface').addEventListener('change', () => { rings = []; get('status').textContent = ''; queue(); });
get('bottom').addEventListener('click', () => toView('bottom'));
get('cross').addEventListener('click', () => toView('cross'));
get('drop').addEventListener('click', () => drop(0, 0));
get('save').addEventListener('click', saveFrame);
canvas.addEventListener('click', (event) => {
  if (mode !== 'bottom') return;
  const area = canvas.getBoundingClientRect();
  drop((event.clientX - area.left) / area.width - .5, (event.clientY - area.top) / area.height - .5);
});
updateSettings();
queue();
