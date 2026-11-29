'use strict';

const growth = globalThis.InkGrowth;
const inkPrint = globalThis.InkPrint;
const byId = (id) => document.getElementById(id);
const ui = Object.fromEntries([
  'texture', 'iteration', 'paper', 'play', 'step', 'export', 'profiles', 'feed', 'feed-reading',
  'drain', 'drain-reading', 'radius', 'radius-reading', 'ink', 'seed', 'reseed', 'randomize', 'message',
].map((id) => [id, byId(id)]));
const width = 152;
const height = 134;
const context = ui.paper.getContext('2d');
const plate = document.createElement('canvas');
plate.width = width;
plate.height = height;
const onPlate = plate.getContext('2d');
const pixels = onPlate.createImageData(width, height);
ui.paper.width = width * 6;
ui.paper.height = height * 6;
let profile = 'reef';
let brush = 'ink';
let state;
let running = false;
let frame = 0;
let last = null;
let elapsed = 0;
let drag = null;
let keyboardCell = { x: width / 2, y: height / 2 };

const profiles = Object.entries(growth.presets).map(([id, choice]) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = choice.title;
  button.addEventListener('click', () => {
    profile = id;
    ui.feed.value = choice.feed;
    ui.drain.value = choice.drain;
    prepare();
  });
  ui.profiles.append(button);
  return { id, button };
});
const brushes = Array.from(document.querySelectorAll('[data-brush]'));

function rates() {
  return [Number(ui.feed.value), Number(ui.drain.value)];
}

function title(feed, drain) {
  const selection = growth.presets[profile];
  const adjusted = Math.abs(feed - selection.feed) > 1e-7 || Math.abs(drain - selection.drain) > 1e-7;
  return adjusted ? `${selection.title} · 自定义` : selection.title;
}

function readings() {
  const [feed, drain] = rates();
  ui['feed-reading'].value = feed.toFixed(4);
  ui['drain-reading'].value = drain.toFixed(4);
  ui['radius-reading'].value = ui.radius.value;
  ui.texture.textContent = title(feed, drain);
  profiles.forEach(({ id, button }) => button.setAttribute('aria-pressed', String(id === profile)));
}

function draw() {
  inkPrint.paint(state, ui.ink.value, pixels.data);
  onPlate.putImageData(pixels, 0, 0);
  context.imageSmoothingQuality = 'high';
  context.drawImage(plate, 0, 0, ui.paper.width, ui.paper.height);
  if (document.activeElement === ui.paper && !drag) {
    context.beginPath();
    context.arc(keyboardCell.x * 6 + 3, keyboardCell.y * 6 + 3, Number(ui.radius.value) * 6, 0, 2 * Math.PI);
    context.strokeStyle = '#fff5d4';
    context.lineWidth = 3;
    context.stroke();
    context.strokeStyle = '#203a37';
    context.lineWidth = 1.5;
    context.stroke();
  }
  ui.iteration.textContent = `第 ${state.iteration.toLocaleString('zh-CN')} 步`;
}

function prepare() {
  setRunning(false);
  const pointer = drag?.id;
  drag = null;
  if (pointer !== undefined && ui.paper.hasPointerCapture(pointer)) ui.paper.releasePointerCapture(pointer);
  const raw = Number(ui.seed.value);
  const seed = Number.isFinite(raw) ? Math.max(1, Math.min(4294967295, Math.round(raw))) : 9174;
  ui.seed.value = String(seed);
  state = growth.build(width, height, seed, growth.presets[profile]);
  growth.advance(state, ...rates(), growth.presets[profile].warmup);
  ui.message.textContent = '';
  readings();
  draw();
}

function setRunning(next) {
  running = next;
  last = null;
  elapsed = 0;
  if (frame) cancelAnimationFrame(frame);
  frame = running ? requestAnimationFrame(tick) : 0;
  ui.play.textContent = running ? 'Ⅱ 暂停' : '▶ 生长';
}

function tick(now) {
  frame = 0;
  if (!running) return;
  elapsed += last === null ? 0 : Math.min(50, now - last) * 0.29;
  last = now;
  const steps = Math.floor(elapsed);
  if (steps) {
    growth.advance(state, ...rates(), steps);
    elapsed -= steps;
    draw();
  }
  frame = requestAnimationFrame(tick);
}

function at(event) {
  const layout = ui.paper.getBoundingClientRect();
  const x = (event.clientX - layout.left) * width / layout.width;
  const y = (event.clientY - layout.top) * height / layout.height;
  return x >= 0 && x < width && y >= 0 && y < height ? { x, y } : null;
}

function brushStroke(previous, next) {
  const size = Number(ui.radius.value);
  const dx = next.x - previous.x;
  const dy = next.y - previous.y;
  const hops = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (size * 0.45)));
  for (let n = 1; n <= hops; n++) growth.stamp(state, previous.x + dx * n / hops, previous.y + dy * n / hops, size, brush);
  keyboardCell = { x: Math.floor(next.x), y: Math.floor(next.y) };
  draw();
}

function exportPrint() {
  const filename = `墨生群岛-${state.seed}-${state.iteration}.png`;
  const destination = document.createElement('canvas');
  destination.width = 1000;
  destination.height = 1020;
  const canvas = destination.getContext('2d');
  canvas.fillStyle = '#f7efdb';
  canvas.fillRect(0, 0, 1000, 1020);
  canvas.fillStyle = '#294341';
  canvas.font = '48px KaiTi, "Microsoft YaHei", serif';
  canvas.fillText('墨生群岛', 31, 71);
  const [f, k] = rates();
  canvas.font = '17px "Microsoft YaHei", sans-serif';
  canvas.fillText(`${title(f, k)} · ${inkPrint.inks[ui.ink.value].title}`, 34, 105);
  canvas.imageSmoothingQuality = 'high';
  canvas.drawImage(plate, 32, 130, 936, 936 * height / width);
  canvas.fillStyle = '#49615a';
  canvas.font = '14px "Microsoft YaHei", sans-serif';
  canvas.fillText(`起点 ${state.seed}  ·  第 ${state.iteration} 步  ·  补充 ${f.toFixed(4)}  ·  消减 ${k.toFixed(4)}`, 34, 985);
  destination.toBlob((blob) => {
    if (!blob) { ui.message.textContent = '导出失败。'; return; }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1100);
  }, 'image/png');
}

ui.paper.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || drag) return;
  const position = at(event);
  if (!position) return;
  drag = { id: event.pointerId, position };
  ui.paper.setPointerCapture(event.pointerId);
  brushStroke(position, position);
});
ui.paper.addEventListener('pointermove', (event) => {
  if (drag?.id !== event.pointerId) return;
  const current = at(event);
  if (current) brushStroke(drag.position ?? current, current);
  drag.position = current;
});
ui.paper.addEventListener('lostpointercapture', () => { drag = null; draw(); });
ui.paper.addEventListener('focus', draw);
ui.paper.addEventListener('blur', draw);
ui.paper.addEventListener('keydown', (event) => {
  const deltas = { ArrowUp: [0, -2], ArrowDown: [0, 2], ArrowLeft: [-2, 0], ArrowRight: [2, 0] };
  if (Object.hasOwn(deltas, event.key)) {
    const [x, y] = deltas[event.key];
    keyboardCell = { x: Math.max(0, Math.min(width - 1, keyboardCell.x + x)), y: Math.max(0, Math.min(height - 1, keyboardCell.y + y)) };
    draw();
  } else if (event.code === 'Space') brushStroke(keyboardCell, keyboardCell);
  else return;
  event.preventDefault();
});

for (const button of brushes) button.addEventListener('click', () => {
  brush = button.dataset.brush;
  brushes.forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
});
for (const control of [ui.feed, ui.drain, ui.radius]) control.addEventListener('input', readings);
ui.ink.addEventListener('change', draw);
ui.play.addEventListener('click', () => setRunning(!running));
ui.step.addEventListener('click', () => { setRunning(false); growth.advance(state, ...rates(), 50); draw(); });
ui.reseed.addEventListener('click', prepare);
ui.randomize.addEventListener('click', () => {
  const next = Math.floor(Math.random() * 4294967295) + 1;
  ui.seed.value = String(next);
  prepare();
});
ui.export.addEventListener('click', exportPrint);
prepare();
