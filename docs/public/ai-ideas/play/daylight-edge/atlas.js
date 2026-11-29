'use strict';

const { solar, altitude, daylight, longitude, formatTime } = DaylightSun;
const { screen, makeTexture, clickPoint, curve } = DaylightPaint;
const get = (id) => document.getElementById(id);
const canvas = get('world');
const ctx = canvas.getContext('2d');
const plot = get('curve');
const ink = plot.getContext('2d');
const dateField = get('date');
const timeField = get('minute');
const menu = get('location');
const players = [
  { name: '北京', lat: SunSign.beijing.latitude, lon: SunSign.beijing.longitude },
  { name: '特罗姆瑟', lat: 69.65, lon: 18.96 },
  { name: '基多', lat: -.22, lon: -78.51 },
  { name: '乌斯怀亚', lat: -54.8, lon: -68.3 },
  { name: '赤道与本初子午线交点', lat: 0, lon: 0 },
];

function bitmap(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

const surface = makeTexture(bitmap(1440, 720), DaylightLand);
const rasters = { globe: bitmap(476, 476), map: bitmap(850, 425) };
const observer = (lat, lon) => ({ name: '地图选点', lat, lon });
let selectedObserver = players[0];
let camera = { lat: 24, lon: 93 };
let date = dateField.value;
let minute = Number(timeField.value);
let mode = 'globe';
let viewingBox;
let shown;
let playing = false;
let began = 0;
let lastFrame = -Infinity;
let handle = null;
let gesture = null;

for (const [i, item] of [...players, { name: '地图选点' }].entries()) {
  const option = document.createElement('option');
  option.textContent = item.name;
  option.value = String(i);
  option.disabled = i === players.length;
  menu.append(option);
}

function clockTime(value) {
  const mark = Math.round(value);
  const day = Math.floor(mark / 1440);
  return `${formatTime(mark)}${day ? (day < 0 ? ' 前一天' : ' 后一天') : ''}`;
}

function coords({ lat, lon }) {
  const latWord = lat < 0 ? '南纬' : '北纬';
  const lonWord = lon < 0 ? '西经' : '东经';
  return `${latWord} ${Math.abs(lat).toFixed(2)}° · ${lonWord} ${Math.abs(lon).toFixed(2)}°`;
}

function readings(sun) {
  get('clock').textContent = formatTime(minute);
  get('coordinates').textContent = coords(selectedObserver);
  const elev = altitude(sun, selectedObserver.lat, selectedObserver.lon);
  get('altitude').textContent = `${elev >= 0 ? '+' : '−'}${Math.abs(elev).toFixed(1)}°`;
  const day = daylight(date, selectedObserver.lat, selectedObserver.lon);
  const minutes = Math.round(day.minutes);
  get('duration').textContent = day.kind === 'polar-day' ? '24 小时 · 极昼' : day.kind === 'polar-night' ? '0 小时 · 极夜' : `${Math.floor(minutes / 60)} 小时 ${minutes % 60} 分`;
  get('rise').textContent = day.rise === null ? '—' : clockTime(day.rise);
  get('set').textContent = day.set === null ? '—' : clockTime(day.set);
  get('track-copy').textContent = `${selectedObserver.name} · ${date} · UTC。蓝点对应当前时刻，金线越过 0° 时，太阳中心穿过地平线。`;
  canvas.setAttribute('aria-label', `${date} ${formatTime(minute)} UTC。太阳正照向${coords(sun)}，${selectedObserver.name}的太阳高度 ${elev.toFixed(1)}°。`);
}

function paint() {
  const sun = solar(date, minute);
  viewingBox = screen(ctx, canvas.width, canvas.height, rasters[mode], surface, mode, sun, camera, selectedObserver);
  curve(ink, plot.width, plot.height, date, minute, selectedObserver);
  readings(sun);
  shown = { date, minute: formatTime(minute), place: selectedObserver.name };
}

function request() {
  if (handle === null) handle = requestAnimationFrame(draw);
}

function draw(now) {
  handle = null;
  if (playing) {
    if (now - lastFrame < 68) { request(); return; }
    lastFrame = now;
    minute = Math.min(1439, Math.floor((now - began) * .06));
    timeField.value = String(minute);
    if (minute === 1439) playState(false);
  }
  paint();
  if (playing) request();
}

function playState(value) {
  playing = value;
  get('play').textContent = value ? 'Ⅱ 暂停' : '▷ 播放';
  get('play').setAttribute('aria-pressed', String(value));
}

function setTime() {
  playState(false);
  minute = Number(timeField.value);
  request();
}

function setDay(value) {
  try { SunSign.dateParts(value); }
  catch { get('status').textContent = '请输入 2000 至 2099 年间的有效日期。'; return; }
  date = value;
  dateField.value = value;
  get('status').textContent = '';
  request();
}

function changeMode(next) {
  mode = next;
  get('globe').setAttribute('aria-pressed', String(next === 'globe'));
  get('flat').setAttribute('aria-pressed', String(next !== 'globe'));
  get('pan').hidden = next !== 'globe';
  get('on-site').hidden = next !== 'globe';
  canvas.classList.toggle('flat', next !== 'globe');
  get('canvas-hint').textContent = (next === 'globe' ? '拖动转地球，点一下选择观测点。' : '点地图选择观测点。') + '金色圆点是太阳直射点。';
  request();
}

function aim(next) {
  camera = { lat: Math.max(-89, Math.min(89, next.lat)), lon: longitude(next.lon) };
  request();
}

function localPosition(event) {
  const view = canvas.getBoundingClientRect();
  return { x: (event.clientX - view.left) * canvas.width / view.width, y: (event.clientY - view.top) * canvas.height / view.height };
}

canvas.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.button !== 0 || !viewingBox) return;
  const local = localPosition(event);
  if (!clickPoint(viewingBox, mode, camera, local.x, local.y)) return;
  gesture = { id: event.pointerId, start: local, original: camera, turning: false };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerId !== gesture?.id || mode !== 'globe') return;
  const now = localPosition(event);
  const dx = now.x - gesture.start.x;
  const dy = now.y - gesture.start.y;
  if (Math.hypot(dx, dy) < 8 && !gesture.turning) return;
  gesture.turning = true;
  canvas.classList.add('drag');
  const nudge = 174 / viewingBox.width;
  aim({ lat: gesture.original.lat + dy * nudge, lon: gesture.original.lon - dx * nudge });
});

function release(event, pick) {
  if (event.pointerId !== gesture?.id) return;
  if (!gesture.turning && pick) {
    const local = localPosition(event);
    const point = clickPoint(viewingBox, mode, camera, local.x, local.y);
    if (point) {
      selectedObserver = observer(point.lat, point.lon);
      menu.value = String(players.length);
      get('status').textContent = '已选地图上的观测点。';
      request();
    }
  }
  canvas.classList.remove('drag');
  gesture = null;
}

canvas.addEventListener('pointerup', (event) => release(event, true));
canvas.addEventListener('pointercancel', (event) => release(event, false));
canvas.addEventListener('lostpointercapture', (event) => release(event, false));
timeField.addEventListener('input', setTime);
dateField.addEventListener('change', () => setDay(dateField.value));
get('june').addEventListener('click', () => setDay(`${date.slice(0, 4)}-06-21`));
get('dec').addEventListener('click', () => setDay(`${date.slice(0, 4)}-12-21`));
get('play').addEventListener('click', () => {
  if (playing) playState(false);
  else {
    const start = minute === 1439 ? 0 : minute;
    began = performance.now() - start / .06;
    lastFrame = -Infinity;
    playState(true);
  }
  request();
});
get('globe').addEventListener('click', () => changeMode('globe'));
get('flat').addEventListener('click', () => changeMode('map'));
get('west').addEventListener('click', () => aim({ ...camera, lon: camera.lon - 27 }));
get('east').addEventListener('click', () => aim({ ...camera, lon: camera.lon + 27 }));
get('on-site').addEventListener('click', () => aim(selectedObserver));
get('under').addEventListener('click', () => aim(solar(date, minute)));
menu.addEventListener('change', () => {
  selectedObserver = players[Number(menu.value)] || selectedObserver;
  get('status').textContent = '';
  if (mode === 'globe') aim(selectedObserver);
  else request();
});

get('save').addEventListener('click', () => {
  if (!shown) return;
  const snapshot = shown;
  const page = bitmap(canvas.width, canvas.height + 58);
  const pencil = page.getContext('2d');
  pencil.drawImage(canvas, 0, 0);
  pencil.fillStyle = '#1c3045';
  pencil.fillRect(0, canvas.height, page.width, 58);
  pencil.fillStyle = '#efe0b8';
  pencil.font = '22px "Microsoft YaHei", sans-serif';
  pencil.fillText(`昼夜之间  ·  ${snapshot.date} ${snapshot.minute} UTC  ·  ${snapshot.place}`, 28, canvas.height + 35, page.width - 56);
  page.toBlob((blob) => {
    if (!blob) { get('status').textContent = '当前画面无法保存。'; return; }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `昼夜之间-${snapshot.date}-${snapshot.minute.replace(':', '')}Z.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
    get('status').textContent = '已保存带 UTC 时刻的 PNG。';
  });
});
request();
