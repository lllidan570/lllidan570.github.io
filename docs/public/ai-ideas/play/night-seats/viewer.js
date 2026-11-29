'use strict';

const Sky = NightSky;
const Chart = NightChart;
const byId = (id) => document.getElementById(id);
const canvas = byId('chart');
const ctx = canvas.getContext('2d');
const chartTrack = byId('track');
const altitudeContext = chartTrack.getContext('2d');
const date = byId('date');
const time = byId('time');
const lat = byId('lat');
const lon = byId('lon');
const zone = byId('zone');
const limit = byId('magnitude');
const namesInput = byId('names');
const search = byId('search');
const play = byId('play');
const print = byId('export');
const remember = byId('remember');
const storeKey = 'night-seats-observations-v1';
const records = savedObservations();
const label = (star) => star.title || star.name || '未标名恒星';
const simplify = (text) => text.toLocaleLowerCase().normalize('NFKD').replace(/\p{M}|\s/gu, '');
const named = Chart.catalog.filter((star) => star.name).map((star) => ({ ...star, searchable: [star.name, star.title, star.designation].map(simplify) }));
const quick = ['Sirius', 'Vega', 'Polaris', 'Betelgeuse', 'Canopus'].map((name) => Chart.catalog[Chart.findId(name)]);

let target = Chart.findId('Sirius');
let overlay = 'all';
let timer = 0;
let snapshot = null;
let activity = null;

const statValues = ['高度', '方位（自北顺时针）', '视星等', '估计距离'].map((title) => {
  const row = document.createElement('div');
  const key = document.createElement('dt');
  const value = document.createElement('dd');
  key.textContent = title;
  row.append(key, value);
  byId('numbers').append(row);
  return value;
});

const overlayButtons = [['all', '全部连线'], ['none', '只看星点'], ...Chart.patterns.map(({ name }, id) => [id, name])].map(([id, title]) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = title;
  button.addEventListener('click', () => { overlay = id; markLines(); render(); });
  byId('lines').append(button);
  return [id, button];
});

function markLines() {
  for (const [id, button] of overlayButtons) button.setAttribute('aria-pressed', String(id === overlay));
}

function dayLabel(y, m, d) {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function configuration() {
  const civil = { date: date.value, minute: Number(time.value), latitude: lat.valueAsNumber, longitude: lon.valueAsNumber, zone: zone.valueAsNumber };
  if (![lat, lon, zone].every((element) => element.validity.valid)) throw new RangeError('请检查经纬度和 UTC 偏移。');
  const midnight = Sky.atLocalTime(civil.date, 0, civil.zone);
  return { ...civil, utc: midnight + civil.minute * Sky.MINUTE, midnight, limit: Number(limit.value), target, overlay, showNames: namesInput.checked };
}

function where({ latitude, longitude }) {
  return `${latitude < 0 ? '南纬' : '北纬'} ${Math.abs(latitude).toFixed(2)}° · ${longitude < 0 ? '西经' : '东经'} ${Math.abs(longitude).toFixed(2)}°`;
}

function when(current) {
  const hours = Math.floor(Math.abs(current.zone));
  const minutes = Math.round((Math.abs(current.zone) - hours) * 60);
  const offset = (hours * 60 + minutes) % 1440;
  return `${current.date}  ${Sky.timeLabel(current.minute)}  UTC${current.zone < 0 ? '−' : '+'}${Sky.timeLabel(offset)}`;
}

function renderStar(settings, star) {
  const { altitude, azimuth } = Sky.direction(star.horizon);
  const altitudeLabel = `${altitude.toFixed(1)}°${altitude < 0 ? '（地平线下）' : ''}`;
  const direction = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'][Math.round(azimuth / 45) % 8];
  const brightness = star.magnitude.toFixed(2);
  const lightYears = star.parsecs ? `${(star.parsecs * 3.26156).toFixed(star.parsecs < 3.1 ? 1 : 0)} 光年` : '—';
  const title = label(star);
  byId('star-name').textContent = title;
  const coordinates = `J2000 · ${star.ra.toFixed(2)}°, ${star.dec.toFixed(2)}°`;
  byId('star-subtitle').textContent = [star.name !== title ? star.name : '', star.designation, coordinates].filter(Boolean).join(' / ');
  const values = [altitudeLabel, `${direction} ${azimuth.toFixed(0) % 360}°`, brightness, lightYears];
  statValues.forEach((element, i) => { element.textContent = values[i]; });
  const key = `${settings.midnight}/${settings.latitude}/${settings.longitude}/${star.id}`;
  if (activity?.key !== key) activity = { key, samples: Sky.dayTrack(star.vector, settings.midnight, settings.latitude, settings.longitude) };
  Chart.track(altitudeContext, activity.samples, settings.minute, altitude);
  chartTrack.setAttribute('aria-label', `${title}一整天的几何高度。当前 ${altitudeLabel}。`);
  return { altitudeLabel, direction, title };
}

function render() {
  let settings;
  try { settings = configuration(); }
  catch (error) {
    stop();
    snapshot = null;
    byId('settings-status').textContent = error.message;
    byId('visible').textContent = '等待地点或时间';
    byId('local-readout').textContent = '';
    ctx.clearRect(0, 0, Chart.SIZE, Chart.SIZE);
    byId('info').hidden = true;
    print.disabled = true;
    play.disabled = true;
    return;
  }
  byId('settings-status').textContent = '';
  byId('info').hidden = false;
  play.disabled = false;
  print.disabled = false;
  byId('time-label').textContent = Sky.timeLabel(settings.minute);
  time.setAttribute('aria-valuetext', Sky.timeLabel(settings.minute));
  byId('magnitude-label').textContent = settings.limit.toFixed(1);
  const places = Chart.prepare(settings.utc, settings.latitude, settings.longitude);
  const visible = Chart.paint(ctx, places, settings);
  byId('visible').textContent = `${visible.toLocaleString('zh-CN')} 颗 · ≤ ${settings.limit.toFixed(1)} 等`;
  const stamp = when(settings);
  const coordinate = where(settings);
  byId('local-readout').textContent = `${stamp} / ${coordinate}`;
  const result = renderStar(settings, places[target]);
  canvas.setAttribute('aria-label', `${stamp}，${coordinate}，地平线上方 ${visible} 颗恒星。东在左。所选${result.title}，高度 ${result.altitudeLabel}。`);
  snapshot = { settings, places, notation: { when: stamp, where: coordinate, star: `${result.title} · ${result.direction} · 高度 ${result.altitudeLabel}` } };
}

function choose(id) {
  stop();
  target = id;
  render();
  renderSearch();
}

function renderSearch() {
  const query = simplify(search.value.trim());
  const container = byId('search-results');
  const found = query ? named.filter((star) => star.searchable.some((item) => item.includes(query))) : quick;
  if (found.length === 0) {
    const empty = document.createElement('p');
    empty.textContent = '星名没有对上。也可以直接点图上的星。';
    container.replaceChildren(empty);
    return;
  }
  const buttons = found.slice(0, 9).map((star) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label(star);
    button.setAttribute('aria-pressed', String(star.id === target));
    button.addEventListener('click', () => {
      choose(star.id);
      container.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
    });
    return button;
  });
  container.replaceChildren(...buttons);
}

function stop() {
  cancelAnimationFrame(timer);
  timer = 0;
  play.textContent = '转动一天';
}

function advanceDay() {
  if (timer) { stop(); return; }
  const start = performance.now();
  const beginning = Number(time.value);
  let last = start;
  play.textContent = '暂停';
  function step(now) {
    if (now - last >= 32) {
      time.value = Math.floor(beginning + (now - start) * .072) % 1440;
      last = now;
      render();
    }
    timer = requestAnimationFrame(step);
  }
  timer = requestAnimationFrame(step);
}

function savedObservations() {
  try {
    const entries = JSON.parse(localStorage.getItem(storeKey));
    if (!Array.isArray(entries)) return [];
    return entries.filter((item) => {
      if (!item || !Number.isInteger(item.target) || !Chart.catalog[item.target]) return false;
      const { latitude, longitude, zone: offset, minute, date: day } = item;
      if (![latitude, longitude, offset, minute].every(Number.isFinite) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180 || offset < -12 || offset > 14 || minute < 0 || minute > 1439) return false;
      try { Sky.atLocalTime(day, minute, offset); return true; } catch { return false; }
    }).slice(0, 12);
  } catch { return []; }
}

function keepRecords() {
  try { localStorage.setItem(storeKey, JSON.stringify(records)); return true; }
  catch { return false; }
}

function apply(place) {
  stop();
  lat.value = place.latitude;
  lon.value = place.longitude;
  zone.value = place.zone;
  date.value = place.date;
  time.value = place.minute;
  if (Number.isInteger(place.target)) target = place.target;
  render();
  renderSearch();
}

function renderSaved() {
  const list = byId('saved-list');
  list.replaceChildren();
  if (!records.length) {
    const item = document.createElement('li');
    item.textContent = '选一颗星，点「留座」保存这晚的地点和时间。';
    list.append(item);
    return;
  }
  records.forEach((record, index) => {
    const item = document.createElement('li');
    const open = document.createElement('button');
    const remove = document.createElement('button');
    const star = label(Chart.catalog[record.target]);
    open.type = remove.type = 'button';
    open.textContent = `${star} · ${record.date} ${Sky.timeLabel(record.minute)}`;
    open.title = where(record);
    remove.textContent = '移除';
    remove.setAttribute('aria-label', `移除 ${star} ${record.date} 的记录`);
    open.addEventListener('click', () => apply(record));
    remove.addEventListener('click', () => {
      records.splice(index, 1);
      keepRecords();
      renderSaved();
      byId('saved-status').textContent = '已移除这一晚。';
      (list.querySelector('button') || remember).focus();
    });
    item.append(open, remove);
    list.append(item);
  });
}

function saveObservation() {
  if (!snapshot) return;
  const { target, latitude, longitude, zone, date, minute } = snapshot.settings;
  const record = { target, latitude, longitude, zone, date, minute };
  const duplicate = records.findIndex((item) => Object.keys(record).every((key) => item[key] === record[key]));
  const status = byId('saved-status');
  if (duplicate !== -1) { status.textContent = '已经留下这一晚。'; return; }
  if (records.length >= 12) { status.textContent = '已留满 12 晚。移除一晚后即可再添加。'; return; }
  records.unshift(record);
  status.textContent = keepRecords() ? '已在这个浏览器里留下这一晚。' : '已在本次打开期间留下这一晚。';
  renderSaved();
}

function exportCard() {
  if (!snapshot) return;
  const { places, settings, notation } = snapshot;
  const output = document.createElement('canvas');
  output.width = Chart.CARD_WIDTH;
  output.height = Chart.CARD_HEIGHT;
  Chart.card(output.getContext('2d'), places, settings, notation);
  output.toBlob((blob) => {
    if (!blob) { byId('settings-status').textContent = '观测卡导出失败。'; return; }
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `夜空留座-${settings.date}-${Sky.timeLabel(settings.minute).replace(':', '')}.png`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }, 'image/png');
}

canvas.addEventListener('click', (event) => {
  if (!snapshot) return;
  const box = canvas.getBoundingClientRect();
  const x = (event.clientX - box.left) * Chart.SIZE / box.width;
  const y = (event.clientY - box.top) * Chart.SIZE / box.height;
  let nearest;
  let distance = Math.max(11, 7 * Chart.SIZE / box.width);
  for (const star of snapshot.places) {
    if (!Chart.isVisible(star, snapshot.settings.limit)) continue;
    const [sx, sy] = Chart.artPoint(star.screen);
    const gap = Math.hypot(sx - x, sy - y);
    if (gap < distance) { distance = gap; nearest = star; }
  }
  if (nearest) choose(nearest.id);
});
chartTrack.addEventListener('click', (event) => {
  const bounds = chartTrack.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width * chartTrack.width;
  const fraction = (x - 42) / (chartTrack.width - 59);
  stop();
  time.value = Math.max(0, Math.min(1439, Math.round(fraction * 1440)));
  render();
});
for (const input of [lat, lon, zone, date, time, limit, namesInput]) input.addEventListener('input', () => { stop(); render(); });
play.addEventListener('click', advanceDay);
search.addEventListener('input', renderSearch);
print.addEventListener('click', exportCard);
remember.addEventListener('click', saveObservation);
byId('example').addEventListener('click', () => apply({ latitude: 39.906111, longitude: 116.391111, zone: 8, date: '2027-01-18', minute: 1300, target: Chart.findId('Sirius') }));
byId('now').addEventListener('click', () => {
  if (!zone.validity.valid) { render(); return; }
  const local = new Date(Date.now() + zone.valueAsNumber * 3600000);
  date.value = dayLabel(local.getUTCFullYear(), local.getUTCMonth() + 1, local.getUTCDate());
  time.value = local.getUTCHours() * 60 + local.getUTCMinutes();
  stop();
  render();
});
markLines();
renderSearch();
renderSaved();
render();
