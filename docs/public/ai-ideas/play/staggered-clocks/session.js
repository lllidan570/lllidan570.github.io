'use strict';

const { instruments, presets, maximumSeconds, fromPreset, validate, cycle, secondsPerStep, render } = ClockRhythm;
const get = (id) => document.getElementById(id);
const canvas = get('wheels');
const picture = canvas.getContext('2d');
const tempo = get('tempo');
const preset = get('preset');
const chooser = get('project');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const actionNames = ['静音', '轻击', '重击'];
let pattern = fromPreset(0);
let context;
let player;
let frameId = null;
let lastStep = -1;
let tracks = [];
let loadVersion = 0;

function element(tag, content) {
  const node = document.createElement(tag);
  if (content !== undefined) node.textContent = content;
  if (tag === 'button') node.type = 'button';
  return node;
}

for (const [i, sketch] of presets.entries()) {
  const choice = element('option', sketch.name);
  choice.value = String(i);
  preset.append(choice);
}
const custom = element('option', '自编节奏');
custom.value = 'custom';
custom.disabled = true;
preset.append(custom);

function stepInfo(button, i, j) {
  const level = pattern.tracks[i].steps[j];
  button.dataset.level = String(level);
  button.setAttribute('aria-label', `${instruments[i].name}第 ${j + 1} 格，${actionNames[level]}`);
}

function setCustom() {
  preset.value = 'custom';
  get('status').textContent = '';
  updateMeasures();
  queue();
}

function buildTrack(track, i) {
  const unit = instruments[i];
  const container = element('section');
  container.className = 'track';
  container.style.setProperty('--tint', unit.color);
  const controls = element('div');
  controls.className = 'track-info';
  const labelLength = element('label', '格数');
  const length = element('select');
  length.setAttribute('aria-label', `${unit.name}格数`);
  for (let n = 2; n <= 16; n++) {
    const option = element('option', n);
    option.value = String(n);
    length.append(option);
  }
  length.value = String(track.steps.length);
  length.addEventListener('change', () => {
    const depth = Number(length.value);
    track.steps = Array.from({ length: depth }, (_, j) => track.steps[j] ?? 0);
    rebuild();
    tracks[i].length.focus();
    setCustom();
  });
  labelLength.append(length);
  const labelGain = element('label', '响度');
  const volume = element('input');
  volume.type = 'range';
  volume.min = '0';
  volume.max = '100';
  volume.value = String(Math.round(track.level * 100));
  volume.setAttribute('aria-label', `${unit.name}响度`);
  volume.addEventListener('input', () => { track.level = Number(volume.value) / 100; setCustom(); });
  labelGain.append(volume);
  const mute = element('button', track.mute ? '已静音' : '静音');
  mute.setAttribute('aria-label', `${unit.name}静音`);
  mute.setAttribute('aria-pressed', String(track.mute));
  mute.addEventListener('click', () => {
    track.mute = !track.mute;
    mute.textContent = track.mute ? '已静音' : '静音';
    mute.setAttribute('aria-pressed', String(track.mute));
    setCustom();
  });
  controls.append(element('h3', unit.name), labelLength, labelGain, mute);
  const row = element('div');
  row.className = 'steps';
  const buttons = track.steps.map((_, j) => {
    const button = element('button', String(j + 1));
    button.className = 'step';
    stepInfo(button, i, j);
    button.addEventListener('click', () => {
      track.steps[j] = (track.steps[j] + 1) % 3;
      stepInfo(button, i, j);
      setCustom();
    });
    row.append(button);
    return button;
  });
  container.append(controls, row);
  return { container, buttons, length };
}

function rebuild() {
  tracks = pattern.tracks.map(buildTrack);
  get('tracks').replaceChildren(...tracks.map(({ container }) => container));
  lastStep = -1;
}

function updateMeasures() {
  tempo.value = String(pattern.tempo);
  get('tempo-value').textContent = `${pattern.tempo} BPM`;
  const count = cycle(pattern);
  const time = count * secondsPerStep(pattern.tempo);
  get('cycle').textContent = `${count} 格`;
  get('cycle-time').textContent = `${time.toFixed(2)} 秒`;
  const full = get('loop-save');
  full.disabled = time > maximumSeconds;
  full.title = full.disabled ? '完整循环超过 60 秒。可以导出前 16 秒。' : '首尾保留相接的余音，适合循环播放。';
  full.textContent = full.disabled ? '循环超过 60 秒' : '导出完整循环 WAV';
}

function apply(project, factory = 'custom') {
  pattern = project;
  preset.value = String(factory);
  player?.retime();
  updateMeasures();
  rebuild();
  queue();
}

function queue() {
  if (frameId === null) frameId = requestAnimationFrame(paint);
}

function paint() {
  frameId = null;
  const isPlaying = player?.playing || false;
  const now = player?.position() || 0;
  const tick = Math.floor(now);
  ClockWheels.draw(picture, 0, 0, canvas.width, pattern, reduced.matches ? tick : now, isPlaying);
  if (tick !== lastStep) {
    tracks.forEach(({ buttons }) => buttons.forEach((button, j) => button.classList.toggle('current', isPlaying && j === tick % buttons.length)));
    lastStep = tick;
  }
  if (isPlaying) queue();
}

function playLabel(playing) {
  const control = get('play');
  control.setAttribute('aria-pressed', String(playing));
  control.textContent = playing ? '■ 停止播放' : '▷ 开始播放';
  lastStep = -1;
  queue();
}

async function togglePlay() {
  const control = get('play');
  if (control.disabled) return;
  if (player?.playing) {
    player.stop();
    playLabel(false);
    return;
  }
  control.disabled = true;
  try {
    context ||= new (window.AudioContext || window.webkitAudioContext)();
    await context.resume();
    player ||= ClockTransport.create(context, () => pattern);
    player.start();
    playLabel(true);
    get('status').textContent = '';
  } catch {
    get('status').textContent = '当前浏览器无法开启播放。可导出 WAV 后试听。';
  } finally {
    control.disabled = false;
  }
}

function download(bytes, type, name) {
  const blob = new Blob([bytes], { type });
  const address = URL.createObjectURL(blob);
  const link = element('a');
  link.href = address;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(address), 1250);
}

function wav(excerpt = 0) {
  const status = get('status');
  try {
    const output = render(pattern, { excerpt });
    download(TextMusic.waveFile(output), 'audio/wav', `错拍钟-${excerpt ? `${excerpt}秒` : `${output.beats}格循环`}.wav`);
    status.textContent = `已导出 ${output.length.toFixed(2)} 秒立体声音轨。`;
  } catch (error) {
    status.textContent = error instanceof RangeError ? '完整循环超过 60 秒。可以导出前 16 秒。' : 'WAV 导出失败。';
  }
}

tempo.addEventListener('input', () => { pattern.tempo = Number(tempo.value); player?.retime(); setCustom(); });
preset.addEventListener('change', () => {
  if (preset.value === 'custom') return;
  const index = Number(preset.value);
  get('status').textContent = '';
  apply(fromPreset(index), index);
});
get('play').addEventListener('click', togglePlay);
get('loop-save').addEventListener('click', () => wav());
get('excerpt').addEventListener('click', () => wav(16));
get('project-save').addEventListener('click', () => {
  download(JSON.stringify(pattern, null, 2), 'application/json', '错拍钟-节奏.json');
  get('status').textContent = '已保存节奏设置。';
});
get('open').addEventListener('click', () => chooser.click());
chooser.addEventListener('change', async () => {
  const file = chooser.files[0];
  chooser.value = '';
  if (!file) return;
  const version = ++loadVersion;
  try {
    if (file.size > 25000) throw new Error('Project too large');
    const project = validate(JSON.parse(await file.text()));
    if (version === loadVersion) {
      apply(project);
      get('status').textContent = '已载入三只轮的节奏。';
    }
  } catch {
    if (version === loadVersion) get('status').textContent = '无法载入。请选择错拍钟导出的节奏 JSON。';
  }
});
window.addEventListener('keydown', (event) => {
  if (event.key !== ' ' || event.altKey || event.ctrlKey || event.metaKey || event.repeat || event.isComposing ||
      event.target.closest?.('button, input, select, textarea, a')) return;
  event.preventDefault();
  togglePlay();
});
apply(pattern, 0);
