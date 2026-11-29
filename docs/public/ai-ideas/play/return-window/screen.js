'use strict';

const { duration, shots, captions, activeAt, captionAt, clamp } = ReturnWindow;
const get = (id) => document.getElementById(id);
const screen = get('screen');
const sound = get('sound');
const ctx = screen.getContext('2d');
const scrub = get('scrub');
const play = get('play');
const mute = get('mute');
const subtitles = get('captions');
const moving = !matchMedia('(prefers-reduced-motion: reduce)').matches;
const buttons = [...document.querySelectorAll('[data-shot]')];

let images = null;
let position = 0;
let bound = 0;
let running = false;
let noAudio = false;
let show = true;
let raf;
let playVersion = 0;
let lastCaption;
let lastShot = -1;

const stamp = (value) => `00:${String(Math.floor(value)).padStart(2, '0')}`;

for (const { lines } of captions) {
  const paragraph = document.createElement('p');
  paragraph.textContent = lines.join('');
  get('transcript').append(paragraph);
}

function draw(second) {
  if (!images) return;
  position = clamp(second, 0, duration);
  ReturnWindowFilm.render(ctx, images, position, { captions: show, motion: moving });
  scrub.value = position.toFixed(2);
  get('time').textContent = `${stamp(position)} / 00:42`;
  scrub.setAttribute('aria-valuetext', `${position.toFixed(1)} 秒`);
  const chapter = activeAt(position);
  if (chapter !== lastShot) {
    lastShot = chapter;
    buttons.forEach((button, i) => button.setAttribute('aria-current', String(i === chapter)));
  }
  const cue = show ? captionAt(position) : undefined;
  if (cue !== lastCaption) {
    lastCaption = cue;
    get('spoken').textContent = cue ? cue.lines.join('') : '';
  }
}

function setAudioPosition() {
  if (!noAudio && sound.readyState > 0 && Math.abs(sound.currentTime - position) > .006) sound.currentTime = position;
}

function seek(seconds) {
  draw(seconds);
  bound = performance.now() - position * 1000;
  setAudioPosition();
  if (position === duration) stop();
}

function stop() {
  playVersion++;
  running = false;
  cancelAnimationFrame(raf);
  if (!sound.paused) sound.pause();
  play.textContent = position === duration ? '重播' : '播放';
}

function tick(now) {
  if (!running) return;
  const next = noAudio ? (now - bound) / 1000 : sound.currentTime;
  draw(next);
  if (position >= duration || sound.ended) stop();
  else raf = requestAnimationFrame(tick);
}

async function toggle() {
  if (!images) return;
  if (running) { stop(); return; }
  if (position >= duration) seek(0);
  const attempt = ++playVersion;
  running = true;
  play.textContent = '暂停';
  bound = performance.now() - position * 1000;
  if (!noAudio) {
    try {
      setAudioPosition();
      await sound.play();
    } catch {
      if (attempt !== playVersion) return;
      passSilently();
    }
  }
  if (attempt === playVersion) raf = requestAnimationFrame(tick);
}

function passSilently() {
  noAudio = true;
  mute.disabled = true;
  bound = performance.now() - position * 1000;
  get('status').textContent = '原声无法载入。画面可继续播放，原声也可单独保存。';
}

play.addEventListener('click', toggle);
scrub.addEventListener('input', () => seek(Number(scrub.value)));
sound.addEventListener('loadedmetadata', setAudioPosition);
sound.addEventListener('error', passSilently);
sound.addEventListener('ended', () => { draw(duration); stop(); });
mute.addEventListener('click', () => {
  sound.muted = !sound.muted;
  mute.textContent = sound.muted ? '开启声音' : '静音';
  mute.setAttribute('aria-pressed', String(sound.muted));
});
subtitles.addEventListener('click', () => {
  show = !show;
  subtitles.setAttribute('aria-pressed', String(show));
  draw(position);
});
get('stage').addEventListener('keydown', (event) => {
  if (!images || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === ' ') { event.preventDefault(); if (!event.repeat) toggle(); }
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    seek(position + (event.key === 'ArrowLeft' ? -5 : 5));
  }
});
buttons.forEach((button, i) => button.addEventListener('click', () => seek(shots[i].at + (i > 0 ? .84 : 0))));

Promise.all(shots.map(({ file }) => {
  const image = new Image();
  image.src = file;
  return image.decode().then(() => image);
})).then((loaded) => {
  images = loaded;
  screen.hidden = false;
  get('poster').hidden = true;
  buttons.forEach((button) => { button.disabled = false; });
  play.disabled = false;
  scrub.disabled = false;
  if (!noAudio) get('status').textContent = '';
  draw(0);
}).catch(() => { get('status').textContent = '放映画面无法载入。可以打开下方的 AVI 文件观看。'; });
