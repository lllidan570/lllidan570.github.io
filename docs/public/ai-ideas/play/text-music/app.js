'use strict';

const music = globalThis.TextMusic;
const find = (id) => document.getElementById(id);
const ui = Object.fromEntries([
  'words', 'count', 'scale', 'instrument', 'bpm', 'bpm-value', 'play', 'clip-length', 'roll',
  'roll-summary', 'status', 'midi', 'wav', 'selection', 'glyphs',
].map((id) => [id, find(id)]));
const drawing = ui.roll.getContext('2d');
const noteNames = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
let score;
let glyphNodes = [];
let context;
let source;
let generation = 0;
let running = null;
let cursor = null;
let frame = 0;
let highlighted = -1;
let mix;

const bpm = () => Number(ui.bpm.value);
const noteName = (pitch) => `${noteNames[pitch % 12]}${Math.floor(pitch / 12) - 1}`;

function getMix() {
  mix ??= music.synthesize(score, bpm(), ui.instrument.value);
  return mix;
}

function redraw() {
  const { clientWidth: width, clientHeight: height } = ui.roll;
  if (!score || width < 100 || height < 50) return;
  const density = Math.min(globalThis.devicePixelRatio || 1, 2);
  const w = Math.round(width * density);
  const h = Math.round(height * density);
  if (ui.roll.width !== w || ui.roll.height !== h) {
    ui.roll.width = w;
    ui.roll.height = h;
  }
  drawing.setTransform(w / width, 0, 0, h / height, 0, 0);
  drawing.clearRect(0, 0, width, height);
  const left = 39;
  const right = width - 14;
  const top = 13;
  const bottom = height - 24;
  const maxBeat = Math.max(score.beat, 4);
  const lowest = Math.min(score.root - 12, ...score.notes.map((note) => note.pitch)) - 1;
  const highest = Math.max(score.root + 13, ...score.notes.map((note) => note.pitch)) + 1;
  const x = (beat) => left + beat / maxBeat * (right - left);
  const y = (pitch) => bottom - (pitch - lowest) / (highest - lowest) * (bottom - top);

  drawing.font = '10px Consolas, monospace';
  drawing.textBaseline = 'middle';
  drawing.textAlign = 'right';
  for (let pitch = lowest; pitch <= highest; pitch++) {
    const py = y(pitch);
    const major = pitch % 12 === 0;
    drawing.beginPath();
    drawing.moveTo(left, py);
    drawing.lineTo(right, py);
    drawing.strokeStyle = major ? '#aa8d6855' : '#aa8d6826';
    drawing.lineWidth = 1;
    drawing.stroke();
    if (major) {
      drawing.fillStyle = '#746652';
      drawing.fillText(noteName(pitch), left - 7, py);
    }
  }
  drawing.textAlign = 'center';
  const gap = (right - left) / maxBeat;
  const interval = gap >= 33 ? 1 : gap >= 15 ? 2 : gap >= 7.5 ? 4 : 8;
  for (let beat = 0; beat <= maxBeat; beat += interval) {
    const px = x(beat);
    drawing.beginPath();
    drawing.moveTo(px, top);
    drawing.lineTo(px, bottom);
    drawing.strokeStyle = '#7c654633';
    drawing.stroke();
    drawing.fillStyle = '#746652';
    drawing.fillText(String(beat + 1), px, bottom + 11);
  }

  const noteHeight = Math.min(10, (bottom - top) / (highest - lowest) * 0.92);
  for (const note of score.notes) {
    drawing.fillStyle = note.voice ? '#4b675b' : '#af4738';
    const noteWidth = Math.max(1.2, x(note.beat + note.duration * 0.96) - x(note.beat));
    drawing.fillRect(x(note.beat), y(note.pitch) - noteHeight / 2, noteWidth, Math.max(2, noteHeight));
  }
  if (cursor !== null) {
    const px = x(Math.min(cursor, maxBeat));
    drawing.beginPath();
    drawing.moveTo(px, top);
    drawing.lineTo(px, bottom);
    drawing.strokeStyle = '#493531';
    drawing.lineWidth = 1.65;
    drawing.stroke();
  }
}

function highlight(index) {
  if (index === highlighted) return;
  glyphNodes[highlighted]?.classList.remove('hot');
  highlighted = index;
  glyphNodes[index]?.classList.add('hot');
}

function stop() {
  generation++;
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  if (source) {
    source.onended = null;
    source.stop();
    source.disconnect();
    source = null;
  }
  running = cursor = null;
  ui.play.textContent = '▶ 播放';
  highlight(-1);
  redraw();
}

function followAudio() {
  frame = 0;
  if (!running) return;
  cursor = Math.max(0, context.currentTime - running.started) * bpm() / 60;
  const index = score.tokens.findIndex((token) => token.beat <= cursor && token.beat + token.duration > cursor);
  highlight(index);
  redraw();
  frame = requestAnimationFrame(followAudio);
}

async function audition(index = null) {
  stop();
  const stamp = generation;
  const token = index === null ? null : score.tokens[index];
  const kind = token ? 'solo' : 'all';
  running = { kind };
  ui.play.textContent = '■ 停止';
  ui.status.textContent = '';
  if (token) {
    highlight(index);
    ui.selection.textContent = `“${token.char}” · ${noteName(token.pitch)}`;
  }
  try {
    const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Audio) throw new Error('AudioContext unavailable');
    context ??= new Audio();
    if (context.state === 'suspended') await context.resume();
    if (stamp !== generation) return;
    const partial = token ? { notes: [{ ...token, beat: 0, duration: 0.54 }], beat: 0.58 } : null;
    const { left, right, sampleRate } = partial ? music.synthesize(partial, bpm(), ui.instrument.value) : getMix();
    const buffer = context.createBuffer(2, left.length, sampleRate);
    buffer.copyToChannel(left, 0);
    buffer.copyToChannel(right, 1);
    const node = context.createBufferSource();
    node.buffer = buffer;
    node.connect(context.destination);
    node.onended = () => { if (source === node) stop(); };
    running.started = context.currentTime + 0.02;
    node.start(running.started);
    source = node;
    if (kind === 'all') frame = requestAnimationFrame(followAudio);
  } catch {
    if (stamp !== generation) return;
    stop();
    ui.status.textContent = '浏览器未能播放声音。仍可导出 WAV 收听。';
  }
}

function recompose() {
  stop();
  const characters = music.graphemes(ui.words.value);
  if (characters.length > music.MAX_TEXT) ui.words.value = characters.slice(0, music.MAX_TEXT).join('');
  score = music.compose(ui.words.value, ui.scale.value);
  mix = undefined;
  const count = score.tokens.filter((token) => token.pitch !== null).length;
  ui.count.textContent = `${Math.min(characters.length, music.MAX_TEXT)} / ${music.MAX_TEXT}`;
  ui['roll-summary'].textContent = `${count} 音 · ${score.beat.toFixed(1)} 拍`;
  ui.play.disabled = ui.midi.disabled = ui.wav.disabled = count === 0;
  ui.status.textContent = '';
  ui.selection.textContent = count ? '点一个字单独听' : '输入文字后可试听';
  const group = document.createDocumentFragment();
  glyphNodes = score.tokens.map((token, i) => {
    const playable = token.pitch !== null;
    const tile = document.createElement(playable ? 'button' : 'span');
    tile.className = playable ? 'glyph' : 'glyph rest';
    if (playable) {
      tile.type = 'button';
      tile.textContent = token.char;
      tile.setAttribute('aria-label', `试听 “${token.char}”，${noteName(token.pitch)}`);
      tile.addEventListener('click', () => { void audition(i); });
    } else {
      tile.textContent = token.char.trim() || '·';
      tile.setAttribute('aria-label', `停顿 ${token.duration} 拍`);
    }
    group.append(tile);
    return tile;
  });
  ui.glyphs.replaceChildren(group);
  updateTiming();
  redraw();
}

function updateTiming() {
  const pace = bpm();
  ui['bpm-value'].value = String(pace);
  ui['clip-length'].textContent = score.notes.length ? `约 ${(score.beat * 60 / pace + 0.4).toFixed(1)} 秒` : '';
}

function download(payload, type, name) {
  const blob = new Blob([payload], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1250);
}

ui.words.addEventListener('input', (event) => { if (!event.isComposing) recompose(); });
ui.words.addEventListener('compositionend', recompose);
ui.scale.addEventListener('change', recompose);
ui.instrument.addEventListener('change', () => { stop(); mix = undefined; });
ui.bpm.addEventListener('input', () => { stop(); mix = undefined; updateTiming(); });
ui.play.addEventListener('click', () => { if (running) stop(); else void audition(); });
ui.midi.addEventListener('click', () => download(music.midiFile(score, bpm(), ui.instrument.value), 'audio/midi', '字音织机.mid'));
ui.wav.addEventListener('click', () => download(music.waveFile(getMix()), 'audio/wav', '字音织机.wav'));
new ResizeObserver(redraw).observe(ui.roll);
recompose();
