'use strict';

const { beijing, angle, dateParts, formatTime, shadow } = SunSign;
const get = (id) => document.getElementById(id);
const canvas = get('dial');
const ctx = canvas.getContext('2d');
const clock = get('clock');
const date = get('date');
const height = get('height');
const lat = get('lat');
const lon = get('lon');
const zone = get('zone');
const jump = get('jump');
let noon = 720;

function localDay() {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function readLocation() {
  const latitude = lat.valueAsNumber;
  const longitude = lon.valueAsNumber;
  const hours = zone.valueAsNumber;
  if (!lat.validity.valid || Math.abs(latitude) < 25) throw new RangeError('纬度请填南北纬 25° 至 65°。');
  if (!lon.validity.valid) throw new RangeError('经度请填 -180° 至 180°。');
  if (!zone.validity.valid) throw new RangeError('UTC 偏移请填 -12 至 +14 小时。');
  dateParts(date.value);
  return { latitude, longitude, zone: hours };
}

function useBeijing() {
  lat.value = beijing.latitude.toFixed(6);
  lon.value = beijing.longitude.toFixed(6);
  zone.value = beijing.zone;
  render();
}

function render() {
  const minutes = Number(clock.value);
  const pinHeight = Number(height.value);
  get('civil').textContent = formatTime(minutes);
  clock.setAttribute('aria-valuetext', formatTime(minutes));
  get('height-value').textContent = `${pinHeight} mm`;
  let place;
  try {
    place = readLocation();
  } catch (error) {
    ctx.fillStyle = '#fbf8ee';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    canvas.setAttribute('aria-label', '请先填入日期和有效的地点');
    get('status').textContent = error.message;
    get('plate-location').textContent = '等待输入';
    for (const field of ['solar', 'base', 'delta', 'altitude', 'noon']) get(field).textContent = '—';
    jump.disabled = true;
    return;
  }
  const { latitude, longitude } = place;
  const view = shadow(place, date.value, minutes, pinHeight);
  SunSignPaint.draw(ctx, latitude, view);
  noon = view.noon;
  jump.disabled = false;
  const compass = `${latitude < 0 ? '南纬' : '北纬'} ${Math.abs(latitude).toFixed(2)}° / ${longitude < 0 ? '西经' : '东经'} ${Math.abs(longitude).toFixed(2)}°`;
  const read = view.tip ? formatTime(view.solarMinutes) : '—';
  const y = view.base.y;
  const rounded = Math.round(view.difference);
  const base = Math.abs(y) < .05 ? '原点' : `${y < 0 ? '向南' : '向北'} ${Math.abs(y).toFixed(1)} mm`;
  const message = view.tip ? (view.reach >= 1 ? '沿笔影在椭圆上读到橙圈。' : `笔影偏短，虚线示意延长方向。约需 ${Math.ceil(view.neededHeight)} mm 高。`) : '太阳在地平线以下，此时没有日晷读数。';
  get('solar').textContent = read;
  get('base').textContent = base;
  get('delta').textContent = `${rounded > 0 ? '+' : ''}${rounded} 分`;
  get('altitude').textContent = `${(view.altitude / angle).toFixed(1)}°`;
  get('noon').textContent = formatTime(noon);
  get('plate-location').textContent = compass;
  if (get('status').textContent !== message) get('status').textContent = message;
  canvas.setAttribute('aria-label', `${compass}，笔尖位置${base}。${view.tip ? `太阳时 ${read}。` : message}`);
}

for (const item of [clock, date, height, lat, lon, zone]) item.addEventListener('input', render);
get('beijing').addEventListener('click', useBeijing);
jump.addEventListener('click', () => { clock.value = Math.round(noon) % 1440; render(); });
date.value = localDay();
useBeijing();
