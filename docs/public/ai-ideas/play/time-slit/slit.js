'use strict';

const { dimensions, sampling, instant, frameIndex, linePosition, slice } = TimeSlit;
const find = (id) => document.getElementById(id);
const source = find('source');
const target = find('target');
const status = find('clip-status');
const sourcePicture = find('source-picture');
const targetPicture = find('target-picture');
const play = find('play');
const time = find('time');
const positionInput = find('position');
const driftInput = find('drift');
const progress = find('progress');
const cancel = find('cancel');
const save = find('save');
const studies = [...document.querySelectorAll('[data-study]')];
const onScreen = source.getContext('2d');
const exposure = target.getContext('2d');

let volume = null;
let axis = 'vertical';
let frame = 0;
let currentImage = null;
let animation = 0;
let job;

const yieldPaint = () => new Promise((resolve) => requestAnimationFrame(resolve));
const position = () => Number(positionInput.value) / 100;
const drift = () => Number(driftInput.value) / 100;
const formatTime = (value) => value.toFixed(2);

function guide(id, state, fraction) {
  const line = find(id);
  line.hidden = false;
  line.dataset.axis = state;
  line.style.setProperty('--offset', `${fraction * 100}%`);
}

function renderFrame() {
  if (!volume) return;
  const { width, height, duration, frames } = volume;
  currentImage.data.set(frames[frame]);
  onScreen.putImageData(currentImage, 0, 0);
  const vertical = axis === 'vertical';
  const extent = vertical ? width : height;
  const pixel = linePosition(frame, frames.length, extent, position(), drift());
  guide('slit-line', axis, (pixel + .5) / extent);
  guide('time-line', axis, (frame + .5) / frames.length);
  const positionText = `第 ${pixel + 1} ${vertical ? '列' : '行'}`;
  find('slit-pixel').textContent = `扫描线 · ${positionText}`;
  const seconds = formatTime(instant(frame, frames.length, duration));
  find('source-clock').textContent = `影格 ${frame + 1}/${frames.length}`;
  find('transport-clock').textContent = `${seconds} / ${formatTime(duration)} 秒`;
  time.value = frame;
  time.setAttribute('aria-valuetext', `${seconds} 秒，影格 ${frame + 1}`);
}

function expose() {
  find('position-value').textContent = `${Number(positionInput.value).toFixed(1).replace(/\.0$/, '')}%`;
  find('drift-value').textContent = `${drift() > 0 ? '+' : ''}${driftInput.value}%`;
  find('axis-text').textContent = axis === 'vertical' ? '时间 →' : '时间 ↓';
  if (!volume) return;
  const output = slice(volume, axis, position(), drift());
  target.width = output.width;
  target.height = output.height;
  targetPicture.style.setProperty('--ratio', output.width / output.height);
  exposure.putImageData(new ImageData(output.pixels, output.width, output.height), 0, 0);
  find('exposure-size').textContent = `${output.width} × ${output.height} px`;
  renderFrame();
}

function load(clip) {
  stopPlayback();
  volume = clip;
  frame = 0;
  source.width = clip.width;
  source.height = clip.height;
  currentImage = onScreen.createImageData(clip.width, clip.height);
  sourcePicture.style.setProperty('--ratio', clip.width / clip.height);
  find('source-size').textContent = `${clip.width} × ${clip.height} px`;
  time.max = clip.frames.length - 1;
  time.disabled = false;
  play.disabled = false;
  save.disabled = false;
  studies.forEach((button) => button.setAttribute('aria-pressed', String(clip.study === button.dataset.study)));
  expose();
}

function stopPlayback() {
  cancelAnimationFrame(animation);
  animation = 0;
  play.textContent = '播放';
}

function togglePlayback() {
  if (!volume) return;
  if (animation) { stopPlayback(); return; }
  const count = volume.frames.length;
  const from = frame / count;
  const start = performance.now();
  play.textContent = '暂停';
  function advance(now) {
    const phase = (from + (now - start) / (volume.duration * 1000)) % 1;
    const next = frameIndex(phase, count);
    if (next !== frame) {
      frame = next;
      renderFrame();
    }
    animation = requestAnimationFrame(advance);
  }
  animation = requestAnimationFrame(advance);
}

function captureCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d', { willReadFrequently: true });
}

async function buildStudy(key, signal, report) {
  const { name, duration, width, height, draw } = TimeSlitStudies[key];
  const ctx = captureCanvas(width, height);
  const count = 144;
  const frames = [];
  for (let i = 0; i < count; i++) {
    signal.throwIfAborted();
    draw(ctx, width, height, (i + .5) / count);
    frames.push(ctx.getImageData(0, 0, width, height).data);
    if (i % 5 === 4) {
      report((i + 1) / count);
      await yieldPaint();
    }
  }
  return { name, duration, width, height, frames, study: key };
}

function until(video, event, action, signal) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const timer = setTimeout(() => finish(new Error('等待解码超时')), 10000);
    const ready = () => finish();
    const fail = () => finish(new Error('无法解码这段视频'));
    const abort = () => finish(signal.reason);
    function finish(error) {
      clearTimeout(timer);
      video.removeEventListener(event, ready);
      video.removeEventListener('error', fail);
      signal.removeEventListener('abort', abort);
      if (error) reject(error);
      else resolve();
    }
    video.addEventListener(event, ready);
    video.addEventListener('error', fail);
    signal.addEventListener('abort', abort);
    try { action(); } catch (error) { finish(error); }
  });
}

async function readVideo(file, signal, report) {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  const url = URL.createObjectURL(file);
  try {
    await until(video, 'loadedmetadata', () => { video.src = url; video.load(); }, signal);
    const { duration } = video;
    if (!Number.isFinite(duration) || duration <= 0) throw new Error('无法确定视频时长');
    if (!video.videoWidth || !video.videoHeight) throw new Error('文件里没有可读的画面');
    const { width, height } = dimensions(video.videoWidth, video.videoHeight);
    const count = sampling(duration, width, height);
    const capture = captureCanvas(width, height);
    const frames = [];
    for (let i = 0; i < count; i++) {
      signal.throwIfAborted();
      const second = instant(i, count, duration);
      await until(video, 'seeked', () => { video.currentTime = second; }, signal);
      capture.drawImage(video, 0, 0, width, height);
      frames.push(capture.getImageData(0, 0, width, height).data);
      report((i + 1) / count);
    }
    const name = file.name.replace(/\.[^.]+$/u, '') || '视频';
    return { name, duration, width, height, frames };
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

const summary = (clip) => clip ? `${clip.name} · ${clip.frames.length} 帧` : '选择片源';

async function ingest(label, read) {
  job?.abort();
  const controller = new AbortController();
  job = controller;
  stopPlayback();
  status.textContent = label;
  progress.value = 0;
  progress.hidden = false;
  cancel.hidden = false;
  try {
    const clip = await read(controller.signal, (value) => { if (job === controller) progress.value = value; });
    if (job !== controller) return;
    controller.signal.throwIfAborted();
    load(clip);
    status.textContent = summary(clip);
  } catch (error) {
    if (job !== controller) return;
    status.textContent = controller.signal.aborted ? `已取消 · ${summary(volume)}` : `${error.message} · ${summary(volume)}`;
  } finally {
    if (job === controller) {
      job = undefined;
      progress.hidden = true;
      cancel.hidden = true;
    }
  }
}

function pointerPicture(picture, change) {
  function handle(event) {
    if (!volume) return;
    const bounds = picture.getBoundingClientRect();
    const vertical = axis === 'vertical';
    const fraction = vertical ? (event.clientX - bounds.left) / bounds.width : (event.clientY - bounds.top) / bounds.height;
    change(Math.max(0, Math.min(1, fraction)));
  }
  picture.addEventListener('pointerdown', (event) => {
    if (!volume || event.button !== 0 || !event.isPrimary) return;
    picture.setPointerCapture(event.pointerId);
    stopPlayback();
    handle(event);
  });
  picture.addEventListener('pointermove', (event) => { if (picture.hasPointerCapture(event.pointerId)) handle(event); });
}

pointerPicture(sourcePicture, (fraction) => {
  const relative = frame / (volume.frames.length - 1) - .5;
  positionInput.value = Math.max(0, Math.min(100, 100 * (fraction - relative * drift()))).toFixed(1);
  expose();
});
pointerPicture(targetPicture, (fraction) => { frame = frameIndex(fraction, volume.frames.length); renderFrame(); });
time.addEventListener('input', () => { stopPlayback(); frame = Number(time.value); renderFrame(); });
play.addEventListener('click', togglePlayback);
positionInput.addEventListener('input', expose);
driftInput.addEventListener('input', expose);
document.querySelectorAll('input[name="axis"]').forEach((control) => control.addEventListener('change', () => {
  axis = control.value;
  expose();
}));
studies.forEach((button) => button.addEventListener('click', () => {
  const { study } = button.dataset;
  ingest(`生成${TimeSlitStudies[study].name}`, (signal, report) => buildStudy(study, signal, report));
}));
const fileInput = find('file');
find('choose').addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => {
  const file = fileInput.files[0];
  fileInput.value = '';
  if (file) ingest('从视频取样', (signal, report) => readVideo(file, signal, report));
});
cancel.addEventListener('click', () => job?.abort());
save.addEventListener('click', () => {
  if (!volume) return;
  const name = `${volume.name}·${axis === 'vertical' ? '竖' : '横'}切片.png`;
  target.toBlob((blob) => {
    if (!blob) { status.textContent = '导出失败，请重试。'; return; }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }, 'image/png');
});

ingest('生成旋灯', (signal, report) => buildStudy('orbiter', signal, report));
