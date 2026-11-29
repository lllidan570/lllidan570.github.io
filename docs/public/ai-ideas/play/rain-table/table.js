'use strict';

const { columns, rows, scale, westBowl, eastBowl, landscape, flood, trail, stamp, openWestCut } = RainBasin;
const { prepare, map, profile } = RainDraw;
const get = (id) => document.getElementById(id);
const canvas = get('map');
const ink = canvas.getContext('2d');
const profileCanvas = get('profile');
const profileInk = profileCanvas.getContext('2d');
const raster = Object.assign(document.createElement('canvas'), { width: 648, height: 432 });
const brushes = [...document.querySelectorAll('[data-tool]')];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const centerIndex = (point) => point.y * columns + point.x;
const initial = landscape();
const base = flood(initial, columns, rows);
const history = [];
const formatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });
let terrain = initial.slice();
let source = centerIndex(westBowl);
let cursor = { ...westBowl };
let solved = base;
let route = [];
let tool = 'route';
let drawing = null;
let keyCursor = false;
let requestId = null;
let dirty = true;
let recolor = true;
let tracing = null;

function showTool(next) {
  tool = next;
  for (const button of brushes) button.setAttribute('aria-pressed', String(button.dataset.tool === next));
  get('tool-note').textContent = { route: '点地图，查看这一格的出水路线。', raise: '点住或拖动，把沙堆高。', lower: '点住或拖动，在沙盘上挖出沟。' }[tool];
  canvas.classList.toggle('editing', next !== 'route');
}

function dirtyGround() { dirty = true; recolor = true; tracing = null; queue(); }

function note(copy) { get('status').textContent = copy; }

function checkpoint() {
  history.push(terrain.slice());
  if (history.length > 22) history.shift();
}

function pointText(at) { return `第 ${Math.floor(at / columns) + 1} 行第 ${at % columns + 1} 列`; }

function readout() {
  const height = solved.head[source];
  get('height').textContent = `${terrain[source].toFixed(2)} m`;
  get('spill').textContent = `${height.toFixed(2)} m`;
  get('depth').textContent = `${solved.depth[source].toFixed(2)} m`;
  get('volume').textContent = `${formatter.format(solved.volume)} m³`;
  const delta = (solved.volume - base.volume) / base.volume * 100;
  get('delta').textContent = Math.abs(delta) < .01 ? '' : `比起初始沙盘，容量${delta < 0 ? '减少' : '增加'} ${Math.abs(delta).toFixed(1)}%。`;
  get('undo').disabled = !history.length;
  get('trace').disabled = route.length < 2;
  profileInk.canvas.setAttribute('aria-label', `${pointText(source)}的溢流高程为 ${height.toFixed(1)} 米。路线到${pointText(route.at(-1))}结束。`);
  profile(profileInk, profileCanvas.width, profileCanvas.height, terrain, solved, route);
}

function queue() {
  if (requestId === null) requestId = requestAnimationFrame(paint);
}

function paint(now) {
  requestId = null;
  if (dirty) {
    solved = flood(terrain, columns, rows);
    route = [];
    dirty = false;
  }
  if (recolor) {
    prepare(raster.getContext('2d'), terrain, solved, get('water').checked);
    recolor = false;
  }
  if (route[0] !== source) {
    route = trail(solved.drains, source);
    readout();
  }
  const phase = tracing === null ? -1 : Math.min(1, (now - tracing) / 4100);
  map(ink, { x: 0, y: 0, width: canvas.width, height: canvas.height }, raster, route, phase);
  if (keyCursor) {
    const x = (cursor.x + .5) * canvas.width / columns;
    const y = (cursor.y + .5) * canvas.height / rows;
    ink.strokeStyle = '#fff3c8';
    ink.lineWidth = 1.4;
    ink.beginPath(); ink.arc(x, y, 14, 0, 2 * Math.PI); ink.stroke();
  }
  if (phase >= 0 && phase < 1 && !reduced.matches) queue();
  else if (phase >= 0) tracing = null;
}

function choose(point, withNote = true) {
  source = centerIndex(point);
  cursor = { ...point };
  tracing = null;
  if (withNote) note(`雨水落在${pointText(source)}。`);
  queue();
}

function cellAt(event) {
  const bounds = canvas.getBoundingClientRect();
  const x = Math.min(columns - 1, Math.max(0, Math.floor((event.clientX - bounds.left) * columns / bounds.width)));
  const y = Math.min(rows - 1, Math.max(0, Math.floor((event.clientY - bounds.top) * rows / bounds.height)));
  return { x, y };
}

function brush(at, sign) { stamp(terrain, columns, rows, at.x, at.y, 3.7, sign * 3.7); }

function edit(point) {
  checkpoint();
  brush(point, tool === 'raise' ? 1 : -1);
  note(tool === 'raise' ? '这一格附近堆高了。' : '这一格附近挖低了。');
  dirtyGround();
}

canvas.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  keyCursor = false;
  const point = cellAt(event);
  if (tool === 'route') { choose(point); return; }
  checkpoint();
  drawing = { id: event.pointerId, last: point, touched: new Set([centerIndex(point)]), sign: tool === 'raise' ? 1 : -1 };
  canvas.setPointerCapture(event.pointerId);
  brush(point, drawing.sign);
  note('正在改动地形。');
  dirtyGround();
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerId !== drawing?.id) return;
  const next = cellAt(event);
  const from = drawing.last;
  const count = Math.max(Math.abs(next.x - from.x), Math.abs(next.y - from.y));
  if (!count) return;
  for (let i = 1; i <= count; i++) {
    const at = { x: Math.round(from.x + (next.x - from.x) * i / count), y: Math.round(from.y + (next.y - from.y) * i / count) };
    const index = centerIndex(at);
    if (drawing.touched.has(index)) continue;
    drawing.touched.add(index);
    brush(at, drawing.sign);
  }
  drawing.last = next;
  dirtyGround();
});
function lift(event) {
  if (event.pointerId !== drawing?.id) return;
  drawing = null;
  note('地形已更新。');
}
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(event, lift);
const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
canvas.addEventListener('keydown', (event) => {
  const offset = directions[event.key];
  if (offset) {
    event.preventDefault();
    keyCursor = true;
    cursor.x = Math.max(0, Math.min(columns - 1, cursor.x + offset[0]));
    cursor.y = Math.max(0, Math.min(rows - 1, cursor.y + offset[1]));
    note(`光标在${pointText(centerIndex(cursor))}。`);
    queue();
  } else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    if (tool === 'route') choose(cursor);
    else edit(cursor);
  }
});
canvas.addEventListener('blur', () => { keyCursor = false; queue(); });
brushes.forEach((button) => button.addEventListener('click', () => showTool(button.dataset.tool)));
get('water').addEventListener('change', () => { recolor = true; queue(); });
get('notch').addEventListener('click', () => {
  checkpoint();
  terrain = openWestCut(terrain);
  choose(westBowl, false);
  note('西洼到海边挖出一条沟。');
  dirtyGround();
});
get('reset').addEventListener('click', () => {
  checkpoint(); terrain = initial.slice(); choose(westBowl, false); note('沙盘已复原。'); dirtyGround();
});
get('undo').addEventListener('click', () => {
  if (!history.length) return;
  terrain = history.pop(); note('已撤回上一次地形修改。'); dirtyGround();
});
get('west').addEventListener('click', () => choose(westBowl));
get('east').addEventListener('click', () => choose(eastBowl));
get('trace').addEventListener('click', () => {
  if (reduced.matches) { note('金线从圆点出发，沿最低溢流路径走到边缘。'); return; }
  tracing = performance.now();
  queue();
});
get('download').addEventListener('click', () => {
  const values = dirty ? flood(terrain, columns, rows) : solved;
  const lines = ['row,column,elevation_m,spill_m,depth_m,downstream_row,downstream_column'];
  for (let i = 0; i < terrain.length; i++) {
    const next = values.drains[i];
    lines.push([Math.floor(i / columns) + 1, i % columns + 1, terrain[i].toFixed(3), values.head[i].toFixed(3),
      values.depth[i].toFixed(3), next < 0 ? '' : Math.floor(next / columns) + 1, next < 0 ? '' : next % columns + 1].join(','));
  }
  const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.download = `雨往低处走-${scale}米网格.csv`;
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1250);
  note(`已导出 ${terrain.length} 格地形与水路。`);
});
queue();
