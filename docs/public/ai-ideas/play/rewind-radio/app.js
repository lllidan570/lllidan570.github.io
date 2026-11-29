'use strict';

const game = globalThis.RewindRadio;
const byId = (id) => document.getElementById(id);
const ui = Object.fromEntries([
  'cover', 'place', 'location-time', 'scene-text', 'reply', 'actions', 'receipt-area', 'receipt',
  'loop', 'clock', 'remaining', 'timeline', 'rewind', 'map-stage', 'route-map', 'map-labels',
  'note-count', 'no-notes', 'notes', 'signal', 'history', 'restart',
].map((id) => [id, byId(id)]));
const map = ui['route-map'].getContext('2d');
const storageKey = 'rewind-radio-v1';
const markers = {};
let state = restore();
let endingArt = false;

function restore() {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey));
    if (raw && Object.hasOwn(game.places, raw.place) && Number.isInteger(raw.time) && raw.time >= 0 && raw.time <= game.DEADLINE &&
        Number.isInteger(raw.memory) && raw.memory >= 0 && raw.memory <= 15 && Number.isInteger(raw.loops) && raw.loops >= 1 &&
        (raw.end === null || Object.hasOwn(game.endings, raw.end)) && typeof raw.note === 'string' && Array.isArray(raw.log)) {
      const log = raw.log.slice(-40).filter((item) => item && Number.isInteger(item.time) && Number.isInteger(item.loop) && typeof item.line === 'string');
      return { ...raw, log };
    }
  } catch { /* The offline game also works when storage is unavailable. */ }
  return game.start();
}

function persist() {
  try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch { /* Storage is optional. */ }
}

function element(tag, text, style) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (style) node.className = style;
  return node;
}

for (const [key, place] of Object.entries(game.places)) {
  const label = element('span', place.name, 'place-label');
  label.style.left = `${place.x * 100}%`;
  label.style.top = `${place.y * 100}%`;
  ui['map-labels'].append(label);
  markers[key] = label;
}
const dots = Array.from({ length: game.DEADLINE }, (_, i) => {
  const dot = element('span');
  dot.classList.toggle('gate', i === 5 || i === 7);
  ui.timeline.append(dot);
  return dot;
});

function drawMap() {
  const canvas = ui['route-map'];
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  const ratio = Math.min(globalThis.devicePixelRatio || 1, 2);
  const width = Math.round(w * ratio);
  const height = Math.round(h * ratio);
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  map.setTransform(width / w, 0, 0, height / h, 0, 0);
  const water = state.time / game.DEADLINE;
  const shore = 0.40 - 0.035 * water;
  const other = 0.54 + 0.055 * water;
  map.fillStyle = '#2c4849';
  map.fillRect(0, 0, w, h);
  map.fillStyle = '#34483d';
  map.beginPath();
  map.moveTo(0, 0);
  map.lineTo(w * (shore + 0.06), 0);
  map.bezierCurveTo(w * (shore + 0.02), h * 0.37, w * (shore + 0.05), h * 0.52, w * (shore - 0.06), h);
  map.lineTo(0, h);
  map.fill();
  map.beginPath();
  map.moveTo(w * (other + 0.05), 0);
  map.lineTo(w, 0);
  map.lineTo(w, h);
  map.lineTo(w * (other - 0.02), h);
  map.bezierCurveTo(w * (other - 0.06), h * 0.81, w * (other + 0.07), h * 0.54, w * (other + 0.05), 0);
  map.fill();

  map.strokeStyle = '#82ada038';
  map.lineWidth = 1;
  map.beginPath();
  for (let p = 0.07; p < 1.0; p += 0.065) {
    const x = w * (0.49 + 0.027 * Math.sin(p * 6));
    const y = h * p;
    map.moveTo(x - w * 0.055, y);
    map.quadraticCurveTo(x, y - 2.5, x + w * 0.032, y);
  }
  map.stroke();

  for (const route of game.routes) {
    const a = game.places[route.from];
    const b = game.places[route.to];
    const closed = game.routeReason({ ...state, end: null }, route);
    const touches = route.from === state.place || route.to === state.place;
    map.beginPath();
    map.moveTo(a.x * w, a.y * h);
    map.lineTo(b.x * w, b.y * h);
    map.strokeStyle = closed ? '#d9a77982' : touches ? '#caf0c8' : '#a5bcaa94';
    map.lineWidth = touches ? 2.2 : 1.5;
    map.setLineDash(closed ? [4, 4] : []);
    map.stroke();
  }
  map.setLineDash([]);
  for (const [key, point] of Object.entries(game.places)) {
    const current = key === state.place;
    map.beginPath();
    map.arc(point.x * w, point.y * h, current ? 5.5 : 3.5, 0, Math.PI * 2);
    map.fillStyle = current ? '#f2c082' : '#d1dccc';
    map.fill();
    if (current) {
      map.beginPath();
      map.arc(point.x * w, point.y * h, 8.5, 0, Math.PI * 2);
      map.lineWidth = 1.5;
      map.strokeStyle = '#f2c08292';
      map.stroke();
    }
  }
}

function showScene() {
  const ending = game.endings[state.end];
  const isDelivered = state.end === 'lit' || state.end === 'delivered';
  ui.place.textContent = ending ? ending.title : game.places[state.place].name;
  ui['location-time'].textContent = game.clock(state.time);
  ui['scene-text'].textContent = ending ? ending.body : game.places[state.place].text;
  ui.reply.textContent = state.note;
  ui['receipt-area'].hidden = !isDelivered;
  if (endingArt !== isDelivered) {
    endingArt = isDelivered;
    ui.cover.src = isDelivered ? 'window.png' : 'radio.png';
    ui.cover.classList.toggle('warm', isDelivered);
    ui.cover.alt = isDelivered ? '第九盏灯朝向河面，旁边的包裹已经打开。' : '雨后的旧电台，一只包裹放在收音机旁边。';
  }
  const choices = document.createDocumentFragment();
  for (const action of game.choices(state)) {
    const kind = action.to ? '' : action.id === 'wait' ? ' wait' : ' investigate';
    const button = element('button', undefined, `action${kind}`);
    button.type = 'button';
    button.disabled = Boolean(action.reason);
    const time = `用时 ${action.time} 分钟`;
    const detail = action.note ? `${action.note} · ${time}` : time;
    button.append(element('span', action.label), element('span', action.reason || detail, 'hint'));
    button.addEventListener('click', () => perform(action.id));
    choices.append(button);
  }
  ui.actions.replaceChildren(choices);
}

function showNotebook() {
  const entries = Object.entries(game.memories).filter(([key]) => game.knows(state, key));
  const board = document.createDocumentFragment();
  for (const [, memory] of entries) board.append(element('dt', memory.title), element('dd', memory.text));
  ui['note-count'].textContent = `${entries.length} 条`;
  ui['no-notes'].hidden = entries.length > 0;
  ui.notes.replaceChildren(board);
  ui.signal.hidden = !game.knows(state, 'address');
  if (ui.signal.hidden) ui.signal.querySelector('audio').pause();
}

function showHistory() {
  const list = document.createDocumentFragment();
  for (const entry of state.log.toReversed()) {
    list.append(element('li', `第 ${entry.loop} 轮 · ${game.clock(entry.time)} · ${entry.line}`));
  }
  if (!state.log.length) list.append(element('li', '尚无行程。'));
  ui.history.replaceChildren(list);
}

function show() {
  ui.clock.textContent = game.clock(state.time);
  ui.loop.textContent = `第 ${state.loops} 轮`;
  ui.remaining.textContent = `距 07:06 还有 ${game.DEADLINE - state.time} 分钟`;
  ui.rewind.disabled = !game.canRewind(state);
  dots.forEach((dot, i) => dot.classList.toggle('past', i < state.time));
  for (const [key, marker] of Object.entries(markers)) marker.classList.toggle('current', key === state.place);
  ui['route-map'].setAttribute('aria-label', `河口示意图。当前位置：${game.places[state.place].name}。虚线代表暂封路线。`);
  showScene();
  showNotebook();
  showHistory();
  drawMap();
}

function perform(action) {
  const result = game.act(state, action);
  if (result === state) return;
  state = result;
  persist();
  show();
  ui.place.focus({ preventScroll: action !== 'rewind' });
}

ui.rewind.addEventListener('click', () => perform('rewind'));
ui.restart.addEventListener('click', () => {
  state = game.start();
  persist();
  show();
  ui.place.focus();
});
ui.receipt.addEventListener('click', () => {
  if (state.end !== 'delivered' && state.end !== 'lit') return;
  const note = game.endings[state.end];
  const names = Object.keys(game.memories).filter((id) => game.knows(state, id)).map((id) => game.memories[id].title);
  const receipt = ['伏潮城 · 回拨电台', note.title, `收件地　屋顶温室 第九盏灯`,
    `送达时刻　${game.clock(state.time)} · 第 ${state.loops} 轮`, `记下的线索　${names.join('、')}`, '', note.body, ''].join('\r\n');
  const blob = new Blob(['\uFEFF', receipt], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = element('a');
  link.href = url;
  link.download = '回拨电台-收件回执.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
new ResizeObserver(drawMap).observe(ui['map-stage']);
show();
