'use strict';

const model = globalThis.SoundStamp;
const plot = globalThis.StampPlot;
const find = (id) => document.getElementById(id);
const ui = Object.fromEntries([
  'plot', 'source', 'play', 'full', 'stamp', 'wav', 'input', 'sample', 'offset-area', 'offset', 'offset-output',
  'status', 'length', 'start', 'start-output', 'end', 'end-output', 'floor', 'floor-output',
].map((id) => [id, find(id)]));
const graph = ui.plot.getContext('2d');
const heat = document.createElement('canvas');
let master;
let visible;
let spectrum;
let limits;
let cursor = null;
let player;
let node;
let frame = 0;
let later = 0;
let pending = false;
let playback = 0;
let decoder = 0;
let dragging = null;

const bounded = (value, low, high) => Math.max(low, Math.min(high, value));
const seconds = (value) => `${value.toFixed(2)} s`;

function refresh() {
  if (!spectrum) return;
  const { clientWidth: width, clientHeight: height } = ui.plot;
  if (!width || !height) return;
  const density = Math.min(globalThis.devicePixelRatio || 1, 2);
  const w = Math.round(width * density);
  const h = Math.round(height * density);
  if (ui.plot.width !== w || ui.plot.height !== h) { ui.plot.width = w; ui.plot.height = h; }
  graph.setTransform(w / width, 0, 0, h / height, 0, 0);
  const coversWindow = limits[0] === 0 && limits[1] === spectrum.time;
  plot.paint(graph, width, height, spectrum, heat, { start: visible.start, selection: coversWindow ? null : limits, cursor });
}

function renderContrast() {
  const threshold = Number(ui.floor.value);
  plot.heatmap(heat, spectrum, threshold);
  ui['floor-output'].value = `−${Math.abs(threshold)} dBFS`;
  refresh();
}

function select(a, b) {
  a = bounded(a, 0, spectrum.time);
  b = bounded(b, a, spectrum.time);
  const minimum = Math.min(spectrum.time, 0.035);
  if (b - a < minimum) {
    a = bounded(a - minimum / 2, 0, spectrum.time - minimum);
    b = a + minimum;
  }
  limits = [a, b];
  ui.start.value = String(a);
  ui.end.value = String(b);
  ui['start-output'].value = seconds(a + visible.start);
  ui['end-output'].value = seconds(b + visible.start);
  ui.length.textContent = seconds(b - a);
  ui.plot.setAttribute('aria-label', `频谱和波形。选段从 ${seconds(a + visible.start)} 到 ${seconds(b + visible.start)}。`);
  refresh();
}

function changeWindow(start) {
  endPlayback();
  visible = model.readWindow(master, start);
  spectrum = model.analyze(visible);
  ui['offset-output'].value = seconds(visible.start);
  ui.start.max = ui.end.max = String(spectrum.time);
  plot.heatmap(heat, spectrum, Number(ui.floor.value));
  select(0, spectrum.time);
}

function load(audio, label) {
  if (later) cancelAnimationFrame(later);
  later = 0;
  const pointer = dragging?.id;
  dragging = null;
  if (pointer !== undefined && ui.plot.hasPointerCapture(pointer)) ui.plot.releasePointerCapture(pointer);
  master = { ...audio, label };
  ui.source.textContent = `${label} · ${seconds(audio.left.length / audio.sampleRate)} · ${audio.sampleRate} Hz`;
  ui.source.setAttribute('title', label);
  const offset = audio.left.length / audio.sampleRate - model.maxSeconds;
  ui['offset-area'].hidden = offset <= 0;
  ui.offset.max = String(Math.max(0, offset));
  ui.offset.value = '0';
  ui.status.textContent = offset > 0 ? '每次显示 24 秒，可以移动窗口查看后段。' : '';
  changeWindow(0);
}

function getPlayer() {
  if (player) return player;
  const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Audio) throw new Error('AudioContext unavailable');
  player = new Audio();
  return player;
}

async function openFile(file) {
  if (!file) return;
  const ticket = ++decoder;
  if (file.size > 24 * 1024 * 1024) { ui.status.textContent = '请选择小于 24 MB 的音频。'; return; }
  ui.status.textContent = '正在解码音频。';
  try {
    const audio = await getPlayer().decodeAudioData(await file.arrayBuffer());
    if (ticket !== decoder) return;
    if (!audio.numberOfChannels || !audio.length) throw new Error('No audio samples');
    const left = audio.getChannelData(0);
    const right = audio.numberOfChannels > 1 ? audio.getChannelData(1) : left;
    load({ left, right, sampleRate: audio.sampleRate }, file.name);
    if (audio.numberOfChannels > 2) ui.status.textContent += ' 此文件以头两个声道绘图和导出。';
  } catch {
    if (ticket === decoder) ui.status.textContent = '浏览器无法解码该文件。可以换一个 WAV、MP3 或其他受支持的音频。';
  }
}

function endPlayback() {
  playback++;
  pending = false;
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  if (node) {
    node.onended = null;
    node.stop();
    node.disconnect();
    node = null;
  }
  cursor = null;
  ui.play.textContent = '▶ 听选段';
  refresh();
}

function excerpt() {
  const { sampleRate, left, right } = visible;
  const a = Math.min(left.length - 1, Math.round(limits[0] * sampleRate));
  const b = Math.min(left.length, Math.max(a + 1, Math.round(limits[1] * sampleRate)));
  const channel = left.subarray(a, b);
  return { left: channel, right: left === right ? channel : right.subarray(a, b), sampleRate, start: visible.start + a / sampleRate };
}

async function listen() {
  if (pending || node) { endPlayback(); return; }
  pending = true;
  const ticket = ++playback;
  const part = excerpt();
  ui.play.textContent = '■ 停止';
  try {
    const audio = getPlayer();
    if (audio.state === 'suspended') await audio.resume();
    if (ticket !== playback) return;
    const samples = audio.createBuffer(2, part.left.length, part.sampleRate);
    samples.copyToChannel(part.left, 0);
    samples.copyToChannel(part.right, 1);
    const source = audio.createBufferSource();
    source.buffer = samples;
    source.connect(audio.destination);
    source.onended = () => { if (node === source) endPlayback(); };
    const began = audio.currentTime + 0.015;
    source.start(began);
    node = source;
    pending = false;
    const base = part.start - visible.start;
    function tick() {
      frame = 0;
      if (node !== source) return;
      cursor = base + Math.max(0, audio.currentTime - began);
      refresh();
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  } catch {
    if (ticket !== playback) return;
    endPlayback();
    ui.status.textContent = '浏览器无法播放。可保存选段 WAV 后收听。';
  }
}

function save(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function stamp() {
  const part = excerpt();
  const selected = model.analyze(part);
  const patch = document.createElement('canvas');
  plot.heatmap(patch, selected, Number(ui.floor.value));
  const card = document.createElement('canvas');
  card.width = 1130;
  card.height = 600;
  const surface = card.getContext('2d');
  surface.fillStyle = '#131c2a';
  surface.fillRect(0, 0, card.width, card.height);
  surface.font = '44px KaiTi, "Microsoft YaHei", serif';
  surface.fillStyle = '#ffdf9f';
  surface.fillText('声音邮票', 25, 58);
  surface.font = '16px "Microsoft YaHei", sans-serif';
  surface.fillStyle = '#bcc8da';
  surface.fillText(`${Array.from(master.label).slice(0, 38).join('')} · ${seconds(part.start)} 至 ${seconds(part.start + selected.time)}`, 29, 85);
  surface.save();
  surface.translate(16, 104);
  plot.paint(surface, 1098, 480, selected, patch, { start: part.start });
  surface.restore();
  card.toBlob((blob) => {
    if (blob) save(blob, '声音邮票.png');
    else ui.status.textContent = '未能保存邮票，请重试。';
  }, 'image/png');
}

function graphTime(event) {
  const hit = ui.plot.getBoundingClientRect();
  const { left, right } = plot.bounds(hit.width, hit.height);
  return bounded((event.clientX - hit.left - left) / (right - left), 0, 1) * spectrum.time;
}

ui.plot.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || dragging) return;
  endPlayback();
  const time = graphTime(event);
  dragging = { time, id: event.pointerId };
  ui.plot.setPointerCapture(event.pointerId);
  select(time, time);
});
ui.plot.addEventListener('pointermove', (event) => {
  if (dragging?.id !== event.pointerId) return;
  const point = graphTime(event);
  select(Math.min(dragging.time, point), Math.max(dragging.time, point));
});
ui.plot.addEventListener('lostpointercapture', () => { dragging = null; });
ui.input.addEventListener('change', () => { void openFile(ui.input.files[0]); ui.input.value = ''; });
ui.sample.addEventListener('click', () => { decoder++; load(globalThis.FuchaoSignal.sound(), '码头录下的四下敲击'); });
ui.offset.addEventListener('input', () => {
  if (later) cancelAnimationFrame(later);
  later = requestAnimationFrame(() => { later = 0; changeWindow(Number(ui.offset.value)); });
});
ui.start.addEventListener('input', () => {
  endPlayback();
  select(Math.min(Number(ui.start.value), limits[1] - Math.min(spectrum.time, 0.035)), limits[1]);
});
ui.end.addEventListener('input', () => {
  endPlayback();
  select(limits[0], Math.max(Number(ui.end.value), limits[0] + Math.min(spectrum.time, 0.035)));
});
ui.floor.addEventListener('input', renderContrast);
ui.play.addEventListener('click', () => { void listen(); });
ui.full.addEventListener('click', () => { endPlayback(); select(0, spectrum.time); });
ui.stamp.addEventListener('click', stamp);
ui.wav.addEventListener('click', () => {
  save(new Blob([globalThis.TextMusic.waveFile(excerpt())], { type: 'audio/wav' }), '声音邮票-选段.wav');
});
new ResizeObserver(refresh).observe(ui.plot);
load(globalThis.FuchaoSignal.sound(), '码头录下的四下敲击');
