'use strict';

const acoustics = globalThis.EchoRoom;
const art = globalThis.EchoPlan;
const find = (id) => document.getElementById(id);
const ui = Object.fromEntries([
  'plan', 'plan-size', 'impulses', 'source', 'listener', 'reset', 'width', 'width-out', 'height',
  'height-out', 'material', 'wet', 'dry', 'audio-status', 'export', 'paths', 'path-detail',
].map((id) => [id, find(id)]));
const plan = ui.plan.getContext('2d');
const timePlot = ui.impulses.getContext('2d');
const defaults = { source: { x: 0.26, y: 0.67 }, listener: { x: 0.77, y: 0.29 } };
const origin = { source: { ...defaults.source }, listener: { ...defaults.listener } };
let editing = 'source';
let choice = null;
let room;
let lines;
let points;
let timeline;
let drag = null;
let audio;
let playing = null;
let playingNode;
let turn = 0;

const range = (amount) => Math.max(0.025, Math.min(0.975, amount));
const firstButtons = Array.from({ length: 6 }, (_, i) => {
  const button = document.createElement('button');
  button.type = 'button';
  const label = document.createElement('span');
  const value = document.createElement('span');
  button.append(label, value);
  button.addEventListener('click', () => { choice = lines[i].id; show(); });
  ui.paths.append(button);
  return { button, label, value };
});

function pixels(canvas, context) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return null;
  const density = Math.min(globalThis.devicePixelRatio || 1, 2);
  const w = Math.round(width * density);
  const h = Math.round(height * density);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  context.setTransform(w / width, 0, 0, h / height, 0, 0);
  return { width, height };
}

function selected() {
  return lines.find((line) => line.id === choice) ?? lines[1];
}

function render() {
  if (!lines) return;
  const roomPixels = pixels(ui.plan, plan);
  const chartPixels = pixels(ui.impulses, timePlot);
  const line = selected();
  if (roomPixels) art.plan(plan, roomPixels.width, roomPixels.height, room, points.source, points.listener, lines, line, editing);
  if (chartPixels) timeline = art.timeline(timePlot, chartPixels.width, chartPixels.height, lines, line);
}

function show() {
  ui['width-out'].value = `${room.width.toFixed(1)} m`;
  ui['height-out'].value = `${room.height.toFixed(1)} m`;
  ui['plan-size'].textContent = `${room.width} × ${room.height} m`;
  ui.source.setAttribute('aria-pressed', String(editing === 'source'));
  ui.listener.setAttribute('aria-pressed', String(editing === 'listener'));
  for (const [i, { button, label, value }] of firstButtons.entries()) {
    const line = lines[i];
    label.textContent = line.order ? `${line.order} 次反射` : '直达';
    value.textContent = (line.arrival * 1000).toFixed(1);
    button.setAttribute('aria-pressed', String(line.id === selected().id));
  }
  const line = selected();
  const difference = 20 * Math.log10(line.gain / lines[0].gain);
  const db = Math.abs(difference) < 0.05 ? '0.0' : difference.toFixed(1);
  const length = `${line.distance.toFixed(2)} m · ${(line.arrival * 1000).toFixed(1)} ms`;
  ui['path-detail'].textContent = `${length} · 相对直达声 ${db} dB`;
  ui.plan.setAttribute('aria-label', `房间声路图。方向键移动${editing === 'source' ? '声源' : '听者'}。当前路线长 ${line.distance.toFixed(2)} 米。`);
  render();
}

function calculate() {
  if (playing) stop();
  room = { width: Number(ui.width.value), height: Number(ui.height.value), material: ui.material.value };
  const physical = (point) => ({ x: point.x * room.width, y: point.y * room.height });
  points = { source: physical(origin.source), listener: physical(origin.listener) };
  lines = acoustics.paths(room, points.source, points.listener);
  if (choice === null) choice = lines[1].id;
  show();
}

function pointer(event) {
  const area = ui.plan.getBoundingClientRect();
  const { scale, left, top } = art.geometry(area.width, area.height, room);
  return { x: (event.clientX - area.left - left) / (room.width * scale), y: (event.clientY - area.top - top) / (room.height * scale) };
}

function place(point) {
  origin[editing] = { x: range(point.x), y: range(point.y) };
  calculate();
}

function stop() {
  turn++;
  playing = null;
  if (playingNode) {
    playingNode.onended = null;
    playingNode.stop();
    playingNode.disconnect();
    playingNode = null;
  }
  ui.wet.textContent = '▶ 听房间';
  ui.dry.textContent = '只听直达声';
}

async function sound(mode) {
  const prior = playing;
  stop();
  if (prior === mode) return;
  playing = mode;
  ui[mode].textContent = '■ 停止';
  ui['audio-status'].textContent = '';
  const action = turn;
  try {
    const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Context) throw new Error('AudioContext unavailable');
    audio ??= new Context();
    if (audio.state === 'suspended') await audio.resume();
    if (turn !== action) return;
    const { left, right, sampleRate } = acoustics.knock(lines, mode === 'dry');
    const clip = audio.createBuffer(2, left.length, sampleRate);
    clip.copyToChannel(left, 0);
    clip.copyToChannel(right, 1);
    const source = audio.createBufferSource();
    source.buffer = clip;
    source.connect(audio.destination);
    source.onended = () => { if (source === playingNode) stop(); };
    source.start();
    playingNode = source;
  } catch {
    if (turn !== action) return;
    stop();
    ui['audio-status'].textContent = '浏览器未能播放声音。';
  }
}

ui.plan.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || drag !== null) return;
  const position = pointer(event);
  if (position.x < 0 || position.y < 0 || position.x > 1 || position.y > 1) return;
  const dist = (key) => Math.hypot(position.x - origin[key].x, position.y - origin[key].y);
  const target = dist('source') < dist('listener') ? 'source' : 'listener';
  if (dist(target) < 0.075) editing = target;
  drag = event.pointerId;
  ui.plan.setPointerCapture(drag);
  place(position);
});
ui.plan.addEventListener('pointermove', (event) => { if (drag === event.pointerId) place(pointer(event)); });
ui.plan.addEventListener('lostpointercapture', () => { drag = null; });
ui.plan.addEventListener('keydown', (event) => {
  const keys = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (!Object.hasOwn(keys, event.key)) return;
  event.preventDefault();
  const current = origin[editing];
  const [x, y] = keys[event.key];
  const delta = event.shiftKey ? 0.05 : 0.016;
  place({ x: current.x + x * delta, y: current.y + y * delta });
});
ui.impulses.addEventListener('click', (event) => {
  if (!timeline) return;
  const { left } = ui.impulses.getBoundingClientRect();
  const t = (event.clientX - left - timeline.left) / (timeline.right - timeline.left) * timeline.span;
  choice = lines.reduce((best, line) => Math.abs(best.arrival - t) <= Math.abs(line.arrival - t) ? best : line).id;
  show();
});

for (const control of [ui.width, ui.height, ui.material]) control.addEventListener('input', calculate);
ui.source.addEventListener('click', () => { editing = 'source'; show(); });
ui.listener.addEventListener('click', () => { editing = 'listener'; show(); });
ui.reset.addEventListener('click', () => { origin.source = { ...defaults.source }; origin.listener = { ...defaults.listener }; calculate(); });
ui.wet.addEventListener('click', () => { void sound('wet'); });
ui.dry.addEventListener('click', () => { void sound('dry'); });
ui.export.addEventListener('click', () => {
  const bytes = globalThis.TextMusic.waveFile(acoustics.impulse(lines));
  const url = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = '回声房-脉冲响应.wav';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
const observer = new ResizeObserver(render);
observer.observe(ui.plan);
observer.observe(ui.impulses);
calculate();
