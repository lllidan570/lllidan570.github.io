'use strict';

const wheel = ReverseWheel;
const byId = (id) => document.getElementById(id);
const live = byId('real').getContext('2d');
const recorded = byId('recorded').getContext('2d');
const contact = byId('contact').getContext('2d');
const seek = byId('seek');
const speed = 0.35;
const finalFrame = Number(seek.max);
const settings = { rpm: 72, fps: 12, spokes: 8, marked: false };
let time = 0;
let request = null;
let last = 0;
let sheetKey = '';

function drawWheel(context, seconds) {
  context.clearRect(0, 0, 310, 275);
  wheel.dial(context, 155, 136, 111, seconds * settings.rpm / 60, settings.spokes, settings.marked);
}

function draw() {
  const { fps, rpm, spokes, marked } = settings;
  const frame = Math.min(finalFrame, Math.floor(time * fps + 1e-9));
  drawWheel(live, time);
  drawWheel(recorded, frame / fps);
  const first = Math.floor(frame / 6) * 6;
  const key = `${frame},${fps},${rpm},${spokes},${marked}`;
  if (sheetKey !== key) {
    sheetKey = key;
    wheel.contactSheet(contact, first, rpm, fps, spokes, marked);
    contact.lineWidth = 4;
    contact.strokeStyle = '#ee7551';
    contact.strokeRect(18 + (frame - first) * 159 - 2, 28, 154, 164);
    seek.value = frame;
    byId('frame-out').value = String(frame);
    byId('prev').disabled = frame === 0;
    byId('next').disabled = frame === finalFrame;
  }
}

const number = (value) => String(Number(value.toFixed(2)));
function showReadings() {
  const { rpm, fps, spokes, marked } = settings;
  const metric = wheel.readings(rpm, fps, spokes, marked);
  byId('rpm-out').value = `${rpm} 转/分`;
  byId('fps-out').value = `${fps} 帧/秒`;
  byId('spokes-out').value = `${spokes} 根`;
  byId('actual').textContent = rpm ? `向前 ${rpm} 转/分` : '静止';
  let impression = '看似静止';
  if (metric.ambiguous) impression = '正反两种转法都吻合';
  else if (metric.apparent) {
    const direction = metric.apparent < 0 ? '向后' : '向前';
    impression = `看似${direction} ${number(Math.abs(metric.apparent))} 转/分`;
  }
  byId('apparent').textContent = impression;
  const pitch = marked ? '红辐条每转 360° 才重复' : `轮面每转 ${number(metric.pitch)}° 就会重复`;
  const gap = metric.ambiguous ? `±${number(Math.abs(metric.folded))}` : number(metric.folded);
  byId('explain').textContent = `每格实际前进 ${number(metric.advance)}°。${pitch}，所以相邻底片也吻合 ${gap}° 的转动。`;
}

function stop() {
  if (request !== null) cancelAnimationFrame(request);
  request = null;
  byId('play').textContent = '播放';
}

function step(now) {
  if (last) time += Math.max(0, (now - last) / 1000) * speed;
  last = now;
  const end = finalFrame / settings.fps;
  if (time >= end) {
    time = end;
    stop();
  } else request = requestAnimationFrame(step);
  draw();
}

function go(frame) {
  stop();
  time = Math.max(0, Math.min(finalFrame, frame)) / settings.fps;
  draw();
}

byId('play').addEventListener('click', () => {
  if (request !== null) { stop(); return; }
  if (time >= finalFrame / settings.fps) time = 0;
  last = 0;
  byId('play').textContent = '暂停';
  request = requestAnimationFrame(step);
});
byId('prev').addEventListener('click', () => go(Number(seek.value) - 1));
byId('next').addEventListener('click', () => go(Number(seek.value) + 1));
seek.addEventListener('input', () => go(Number(seek.value)));

for (const field of ['rpm', 'fps', 'spokes']) {
  byId(field).addEventListener('input', (event) => {
    settings[field] = Number(event.target.value);
    time = Math.min(time, finalFrame / settings.fps);
    showReadings();
    draw();
  });
}
byId('mark').addEventListener('change', (event) => {
  settings.marked = event.target.checked;
  showReadings();
  draw();
});
for (const button of document.querySelectorAll('[data-preset]')) {
  button.addEventListener('click', () => {
    Object.assign(settings, { rpm: wheel.presets[button.dataset.preset], fps: 12, spokes: 8, marked: false });
    for (const field of ['rpm', 'fps', 'spokes']) byId(field).value = settings[field];
    byId('mark').checked = settings.marked;
    showReadings();
    go(0);
  });
}
byId('save').addEventListener('click', () => {
  const start = Math.floor(Number(seek.value) / 6) * 6;
  const sheet = document.createElement('canvas');
  sheet.width = 980;
  sheet.height = 222;
  wheel.contactSheet(sheet.getContext('2d'), start, settings.rpm, settings.fps, settings.spokes, settings.marked);
  const anchor = document.createElement('a');
  anchor.href = sheet.toDataURL('image/png');
  anchor.download = `reverse-wheel-${start}-${start + 5}.png`;
  anchor.click();
});

showReadings();
draw();
