'use strict';

const P = PaperAudio;
const { resample } = PaperAudioBandlimit;
const get = (id) => document.getElementById(id);
const canvas = get('plate');
const context = canvas.getContext('2d');
const photo = get('photo');
const photoContext = photo.getContext('2d', { willReadFrequently: true });
const marksNames = ['左上', '右上', '右下', '左下'];
const offsetInput = get('offset');
const cue = get('cue');
const modes = [...document.querySelectorAll('input[name="mode"]')];

let audio;
let started;
let frame = 0;
let playback = 0;
let ticket = 0;
let source = null;
let original = null;
let plate = null;
let manual = null;
let style = 'paper';

function audioEngine() {
  const AudioSession = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AudioSession) throw new Error('当前浏览器没有可用的音频播放和解码接口。');
  return audio ??= new AudioSession();
}

function cleanName(name) {
  return name.replace(/\.[^.]+$/u, '').trim().slice(0, 125) || '我的声片';
}

function displayProgress(seconds, mark) {
  const length = plate ? plate.wave.length / plate.sampleRate : 0;
  get('progress').value = length ? seconds / length : 0;
  get('elapsed').textContent = `${seconds.toFixed(2)} / ${length.toFixed(2)} 秒`;
  cue.hidden = !mark || seconds >= length;
  if (!cue.hidden) {
    const columns = P.samplesAcross / P.modes[style].repeat;
    const sample = Math.min(plate.wave.length - 1, Math.floor(seconds * plate.sampleRate));
    const x = P.sampleX + ((sample % columns) + .5) * P.modes[style].repeat;
    const y = P.rowTop + Math.floor(sample / columns) * P.rowPitch;
    cue.style.setProperty('--x', `${x / P.width * 100}%`);
    cue.style.setProperty('--y', `${y / P.height * 100}%`);
  }
}

function stop() {
  playback++;
  cancelAnimationFrame(frame);
  if (started) {
    started.onended = null;
    started.stop();
    started.disconnect();
    started = undefined;
  }
  get('stop').disabled = true;
  get('original').setAttribute('aria-pressed', 'false');
  get('decoded').setAttribute('aria-pressed', 'false');
  displayProgress(0, false);
}

async function play(clip, kind, from = 0) {
  if (!clip || from >= clip.wave.length / clip.sampleRate) return;
  stop();
  const attempt = playback;
  try {
    const session = audioEngine();
    await session.resume();
    if (attempt !== playback) return;
    const playRate = Math.max(8000, Math.min(48000, clip.sampleRate));
    const samples = playRate === clip.sampleRate ? clip.wave : resample([clip.wave], clip.sampleRate, playRate, Math.ceil(clip.wave.length * playRate / clip.sampleRate));
    const track = session.createBuffer(1, samples.length, playRate);
    track.copyToChannel(samples, 0);
    const node = session.createBufferSource();
    node.buffer = track;
    node.connect(session.destination);
    node.onended = () => { if (node === started) { started = undefined; stop(); } node.disconnect(); };
    node.start(0, from);
    started = node;
    const beganAt = session.currentTime;
    get(kind).setAttribute('aria-pressed', 'true');
    get('stop').disabled = false;
    function paint() {
      if (node !== started) return;
      displayProgress(from + session.currentTime - beganAt, true);
      frame = requestAnimationFrame(paint);
    }
    frame = requestAnimationFrame(paint);
  } catch (error) {
    if (attempt === playback) get('status').textContent = `播放失败。${error.message}`;
  }
}

function redraw(waveform, name, image) {
  plate = waveform;
  style = waveform.style;
  const duration = waveform.wave.length / waveform.sampleRate;
  PaperAudioPrint.compose(context, image, { name, sampleRate: waveform.sampleRate, duration, screen: style === 'screen' });
  get('label').textContent = name;
  const paperStyle = style === 'paper' ? '纸张版' : '屏幕版';
  get('sheet-info').textContent = `${paperStyle} · ${waveform.sampleRate} Hz · ${duration.toFixed(2)} 秒`;
  canvas.setAttribute('aria-label', `${name}，${paperStyle}，${duration.toFixed(2)} 秒。黑带从上到下排列。`);
  modes.forEach((option) => { option.checked = option.value === style; option.disabled = !source; });
  get('original').disabled = !original;
  displayProgress(0, false);
}

function cut() {
  if (!source) return;
  stop();
  const mode = P.modes[style];
  const rate = source.sampleRate;
  const first = Math.min(source.channels[0].length - 1, Math.round(Number(offsetInput.value) * rate));
  const span = Math.floor(mode.capacity / mode.rate * rate);
  const section = source.channels.map((channel) => channel.subarray(first, first + span));
  const engrave = resample(section, rate, mode.rate, mode.capacity);
  const image = P.engrave(engrave, style);
  const previewRate = Math.min(48000, Math.max(8000, rate));
  original = { wave: resample(section, rate, previewRate, Math.ceil(span * previewRate / rate)), sampleRate: previewRate };
  const waveform = P.read(P.rectified(image, P.width, P.height));
  redraw(waveform, source.name, image);
  const maximum = Number(offsetInput.max);
  get('status').textContent = maximum > 0 ? '用滑杆选择原声里的一段，再刻成这一页。' : '';
}

function acceptAudio(clip) {
  source = clip;
  const seconds = clip.channels[0].length / clip.sampleRate;
  const capacity = P.modes[style].capacity / P.modes[style].rate;
  offsetInput.max = Math.floor(Math.max(0, seconds - capacity) * 100) / 100;
  offsetInput.value = 0;
  get('offset-label').textContent = '0.00';
  get('clip-area').hidden = Number(offsetInput.max) === 0;
  cut();
}

function acceptImage(waveform, name) {
  stop();
  source = null;
  original = null;
  get('clip-area').hidden = true;
  hidePhoto();
  const image = P.engrave(waveform.wave, waveform.style);
  redraw(waveform, name, image);
  get('status').textContent = '已从图片读出声音。左边是按读回的波形重新刻出的声片。';
}

function useDemo() {
  ticket++;
  hidePhoto();
  style = 'paper';
  const sample = PaperScore.demo();
  acceptAudio({ channels: [sample.wave], sampleRate: sample.sampleRate, name: sample.name });
}

function hidePhoto() {
  manual = null;
  photo.width = 0;
  photo.height = 0;
  get('align').hidden = true;
}

function calibrate(message = '') {
  if (!manual) return;
  const { pixels, corners } = manual;
  photoContext.putImageData(pixels, 0, 0);
  const radius = Math.max(8, Math.min(pixels.width, pixels.height) * .010);
  photoContext.lineWidth = radius * .19;
  photoContext.strokeStyle = '#bc2942';
  photoContext.fillStyle = '#c02e47';
  photoContext.font = `${radius * 1.2}px sans-serif`;
  corners.forEach(([x, y], i) => {
    photoContext.beginPath();
    photoContext.arc(x, y, radius, 0, Math.PI * 2);
    photoContext.stroke();
    photoContext.fillText(i + 1, x + radius * 1.1, y - radius * .5);
  });
  get('align-undo').disabled = !corners.length;
  get('align-reset').disabled = !corners.length;
  get('alignment').textContent = message || `请点${marksNames[corners.length]}的同心方块中央（${corners.length + 1}/4）。以文字朝上的方向为准。`;
}

async function openSound(file) {
  const job = ++ticket;
  stop();
  hidePhoto();
  get('status').textContent = '正在读入音频…';
  try {
    if (file.size > 27 * 1024 ** 2) throw new Error('请选小于 27 MB 的音频。');
    const session = audioEngine();
    const data = await session.decodeAudioData(await file.arrayBuffer());
    if (job !== ticket) return;
    const channels = Array.from({ length: data.numberOfChannels }, (_, i) => data.getChannelData(i));
    acceptAudio({ name: cleanName(file.name), sampleRate: data.sampleRate, channels });
  } catch (error) {
    if (job === ticket) get('status').textContent = error.message || '当前浏览器无法解码这段音频。';
  }
}

async function openPhoto(file) {
  const job = ++ticket;
  stop();
  hidePhoto();
  get('status').textContent = '正在查看图片上的条纹…';
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    if (job !== ticket) return;
    const scale = Math.min(1, 4200 / Math.max(bitmap.width, bitmap.height));
    photo.width = Math.max(1, Math.round(bitmap.width * scale));
    photo.height = Math.max(1, Math.round(bitmap.height * scale));
    photoContext.drawImage(bitmap, 0, 0, photo.width, photo.height);
    const pixels = photoContext.getImageData(0, 0, photo.width, photo.height);
    const name = cleanName(file.name);
    const ratio = pixels.width / pixels.height / (P.width / P.height);
    if (Math.abs(ratio - 1) < .015) {
      let direct;
      try { direct = P.read(P.rectified(pixels.data, pixels.width, pixels.height)); } catch { /* A photograph can be aligned manually. */ }
      if (direct) { acceptImage(direct, name); return; }
    }
    manual = { pixels, corners: [], name };
    get('align').hidden = false;
    get('status').textContent = '';
    calibrate();
  } catch {
    if (job === ticket) {
      hidePhoto();
      get('status').textContent = '图片无法打开。请选择这件作品制成的声片图或照片。';
    }
  } finally { bitmap?.close(); }
}

function download(blob, extension) {
  if (!blob) { get('status').textContent = '导出失败，请重试。'; return; }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `纸声片-${get('label').textContent}.${extension}`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

for (const [button, id, ingest] of [['open-sound', 'sound-file', openSound], ['open-image', 'image-file', openPhoto]]) {
  const input = get(id);
  get(button).addEventListener('click', () => input.click());
  input.addEventListener('change', () => {
    const file = input.files[0];
    input.value = '';
    if (file) ingest(file);
  });
}
get('demo').addEventListener('click', useDemo);
get('align-close').addEventListener('click', hidePhoto);
get('align-undo').addEventListener('click', () => { manual?.corners.pop(); calibrate(); });
get('align-reset').addEventListener('click', () => { if (manual) { manual.corners.length = 0; calibrate(); } });
photo.addEventListener('click', (event) => {
  if (!manual || manual.corners.length === 4) return;
  const bounds = photo.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width * photo.width;
  const y = (event.clientY - bounds.top) / bounds.height * photo.height;
  manual.corners.push([x, y]);
  if (manual.corners.length < 4) { calibrate(); return; }
  try {
    const { pixels, name } = manual;
    const corners = P.refine(pixels.data, pixels.width, pixels.height, manual.corners);
    const waveform = P.read(P.rectified(pixels.data, pixels.width, pixels.height, corners));
    acceptImage(waveform, name);
  } catch (error) {
    calibrate(error.message);
  }
});
for (const control of modes) control.addEventListener('change', () => { style = control.value; cut(); });
offsetInput.addEventListener('input', () => { get('offset-label').textContent = Number(offsetInput.value).toFixed(2); });
offsetInput.addEventListener('change', cut);
get('stop').addEventListener('click', stop);
get('original').addEventListener('click', () => play(original, 'original'));
get('decoded').addEventListener('click', () => play(plate, 'decoded'));
get('save-png').addEventListener('click', () => canvas.toBlob((blob) => download(blob, 'png'), 'image/png'));
get('save-wav').addEventListener('click', () => download(new Blob([TextMusic.waveFile({ left: plate.wave, sampleRate: plate.sampleRate })], { type: 'audio/wav' }), 'wav'));
canvas.addEventListener('click', (event) => {
  if (!plate) return;
  const { left, top, width, height } = canvas.getBoundingClientRect();
  const x = (event.clientX - left) / width * P.width;
  const y = (event.clientY - top) / height * P.height;
  const row = Math.floor((y - P.rowTop) / P.rowPitch);
  if (row < 0 || row >= P.rows || x < P.sampleX || x >= P.sampleX + P.samplesAcross) return;
  const { repeat } = P.modes[style];
  const index = row * P.samplesAcross / repeat + Math.floor((x - P.sampleX) / repeat);
  play(plate, 'decoded', index / plate.sampleRate);
});
useDemo();
