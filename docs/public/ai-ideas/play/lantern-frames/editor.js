'use strict';

const art = LanternFrames;
const byId = (id) => document.getElementById(id);
const paper = byId('paper');
const preview = byId('preview');
const timeline = byId('frames');
const paperContext = paper.getContext('2d');
const cell = paper.width / art.size;
const swatchNames = ['透明橡皮', '墨黑', '深蓝', '深苔', '苔绿', '浅绿', '赭红', '陶红', '杏橙', '烛黄', '淡黄', '蜜橙', '青蓝', '浅青', '雾紫', '贝白'];
let frames = art.preset('snail');
let selected = 0;
let color = 9;
let fps = 8;
let timer = null;
let playingFrame = 0;
let stroke = null;
let cursor = [0, 0];
const history = [];

function renderPixels(context, frame, scale = 1, offset = 0) {
  for (let y = 0; y < art.size; y++) {
    for (let x = 0; x < art.size; x++) {
      const fill = art.palette[frame[y * art.size + x]];
      if (!fill) continue;
      context.fillStyle = fill;
      context.fillRect(offset + x * scale, y * scale, scale, scale);
    }
  }
}

function drawPaper() {
  paperContext.clearRect(0, 0, paper.width, paper.height);
  if (byId('onion').checked && frames.length > 1) {
    paperContext.globalAlpha = 0.24;
    const previous = (selected + frames.length - 1) % frames.length;
    renderPixels(paperContext, frames[previous], cell);
    paperContext.globalAlpha = 1;
  }
  renderPixels(paperContext, frames[selected], cell);
  paperContext.strokeStyle = '#2735401f';
  paperContext.beginPath();
  for (let i = 1; i < art.size; i++) {
    paperContext.moveTo(i * cell + 0.5, 0);
    paperContext.lineTo(i * cell + 0.5, paper.height);
    paperContext.moveTo(0, i * cell + 0.5);
    paperContext.lineTo(paper.width, i * cell + 0.5);
  }
  paperContext.stroke();
  if (document.activeElement === paper) {
    const [x, y] = cursor;
    paperContext.strokeStyle = '#fff9ef';
    paperContext.strokeRect(x * cell + 1.5, y * cell + 1.5, cell - 3, cell - 3);
    paperContext.strokeStyle = '#263746';
    paperContext.strokeRect(x * cell + 2.5, y * cell + 2.5, cell - 5, cell - 5);
  }
}

function redrawFrame(canvas, frame) {
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, art.size, art.size);
  renderPixels(context, frame);
}

function drawPreview() {
  redrawFrame(preview, frames[timer === null ? selected : playingFrame]);
  for (const [index, button] of Array.from(timeline.children).entries()) {
    button.classList.toggle('playing', timer !== null && index === playingFrame);
  }
}

function refreshPicture() {
  drawPaper();
  redrawFrame(timeline.children[selected].firstElementChild, frames[selected]);
  if (timer === null) drawPreview();
  byId('undo').disabled = !history.length;
}

function drawTimeline() {
  timeline.replaceChildren();
  for (const [index, frame] of frames.entries()) {
    const button = document.createElement('button');
    const thumb = document.createElement('canvas');
    thumb.width = thumb.height = art.size;
    thumb.className = 'checker';
    redrawFrame(thumb, frame);
    button.className = 'frame';
    button.type = 'button';
    button.setAttribute('aria-label', `第 ${index + 1} 帧`);
    button.setAttribute('aria-current', String(index === selected));
    button.append(thumb, String(index + 1).padStart(2, '0'));
    button.addEventListener('click', () => {
      finishStroke();
      stop();
      selected = index;
      synchronize();
      timeline.children[index].focus({ preventScroll: true });
    });
    timeline.append(button);
  }
}

function synchronize() {
  byId('count').value = `${frames.length} / ${art.maxFrames} 帧`;
  byId('current').textContent = `第 ${selected + 1} 帧`;
  byId('undo').disabled = !history.length;
  byId('remove').disabled = frames.length === 1;
  byId('add').disabled = byId('duplicate').disabled = frames.length === art.maxFrames;
  byId('fps').value = fps;
  byId('fps-value').value = `${fps} 帧/秒`;
  drawTimeline();
  drawPaper();
  drawPreview();
}

function pushHistory(state) {
  history.push(state);
  if (history.length > 60) history.shift();
}

function saveHistory() {
  pushHistory({ frames: frames.map((frame) => frame.slice()), selected, fps });
}

function finishStroke() {
  if (!stroke) return;
  if (stroke.changed) {
    const before = frames.slice();
    before[selected] = stroke.before;
    pushHistory({ frames: before.map((frame) => frame.slice()), selected, fps });
  }
  stroke = null;
  byId('undo').disabled = !history.length;
}

function stop() {
  if (timer !== null) clearInterval(timer);
  timer = null;
  byId('play').textContent = '播放';
  drawPreview();
}

function play() {
  playingFrame = selected;
  byId('play').textContent = '暂停';
  timer = setInterval(() => {
    playingFrame = (playingFrame + 1) % frames.length;
    drawPreview();
  }, art.duration(fps));
  drawPreview();
}

function undo() {
  finishStroke();
  if (!history.length) return;
  stop();
  ({ frames, selected, fps } = history.pop());
  synchronize();
}

const swatches = art.palette.map((swatch, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.title = swatchNames[index];
  button.setAttribute('aria-label', swatchNames[index]);
  button.setAttribute('aria-pressed', String(index === color));
  if (swatch) button.style.setProperty('--swatch', swatch);
  else button.className = 'checker';
  button.addEventListener('click', () => {
    swatches[color].setAttribute('aria-pressed', 'false');
    color = index;
    button.setAttribute('aria-pressed', 'true');
  });
  byId('palette').append(button);
  return button;
});

const clamp = (index) => Math.max(0, Math.min(art.size - 1, index));
function hit(event) {
  const rect = paper.getBoundingClientRect();
  return [clamp(Math.floor((event.clientX - rect.left) * art.size / rect.width)),
    clamp(Math.floor((event.clientY - rect.top) * art.size / rect.height))];
}

function moveCursor(point) {
  cursor = point;
  byId('cursor').value = `列 ${point[0] + 1} · 行 ${point[1] + 1}`;
}

function continueStroke(point) {
  moveCursor(point);
  const changed = art.paintLine(frames[selected], stroke.last, point, stroke.color);
  stroke.changed ||= changed;
  stroke.last = point;
  refreshPicture();
}

paper.addEventListener('pointerdown', (event) => {
  if (stroke || (event.button !== 0 && event.button !== 2)) return;
  event.preventDefault();
  paper.focus({ preventScroll: true });
  paper.setPointerCapture(event.pointerId);
  const point = hit(event);
  stroke = { id: event.pointerId, last: point, before: frames[selected].slice(), color: event.button === 2 ? 0 : color, changed: false };
  continueStroke(point);
});
paper.addEventListener('pointermove', (event) => {
  if (stroke?.id === event.pointerId) continueStroke(hit(event));
});
paper.addEventListener('pointerup', (event) => {
  if (stroke?.id !== event.pointerId) return;
  continueStroke(hit(event));
  finishStroke();
});
for (const name of ['pointercancel', 'lostpointercapture']) {
  paper.addEventListener(name, (event) => { if (stroke?.id === event.pointerId) finishStroke(); });
}
paper.addEventListener('contextmenu', (event) => event.preventDefault());
paper.addEventListener('focus', () => { moveCursor(cursor); drawPaper(); });
paper.addEventListener('blur', () => { byId('cursor').value = ''; drawPaper(); });
paper.addEventListener('keydown', (event) => {
  const moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const delta = moves[event.key];
  if (delta) {
    event.preventDefault();
    moveCursor(cursor.map((position, axis) => clamp(position + delta[axis])));
    drawPaper();
  } else if (event.key === ' ' || event.key === 'Delete') {
    event.preventDefault();
    finishStroke();
    const nextColor = event.key === 'Delete' ? 0 : color;
    if (frames[selected][cursor[1] * art.size + cursor[0]] === nextColor) return;
    saveHistory();
    art.paintLine(frames[selected], cursor, cursor, nextColor);
    refreshPicture();
  }
});

function editFrames(change) {
  finishStroke();
  stop();
  saveHistory();
  change();
  synchronize();
  timeline.children[selected].scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

byId('onion').addEventListener('change', drawPaper);
byId('undo').addEventListener('click', undo);
byId('play').addEventListener('click', () => { if (timer === null) play(); else stop(); });
byId('fps').addEventListener('input', (event) => {
  fps = Number(event.target.value);
  byId('fps-value').value = `${fps} 帧/秒`;
  if (timer !== null) { stop(); play(); }
});
byId('add').addEventListener('click', () => editFrames(() => {
  frames.splice(++selected, 0, art.preset('blank')[0]);
}));
byId('duplicate').addEventListener('click', () => editFrames(() => {
  const copy = frames[selected].slice();
  frames.splice(++selected, 0, copy);
}));
byId('remove').addEventListener('click', () => editFrames(() => {
  frames.splice(selected, 1);
  selected = Math.min(selected, frames.length - 1);
}));

document.addEventListener('keydown', (event) => {
  if (event.key.toLowerCase() !== 'z' || event.altKey || event.shiftKey || event.target.tagName === 'INPUT') return;
  event.preventDefault();
  undo();
});

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

byId('gif').addEventListener('click', () => download(new Blob([art.gif(frames, fps)], { type: 'image/gif' }), 'pocket-frames.gif'));
byId('png').addEventListener('click', () => {
  const strip = document.createElement('canvas');
  strip.width = art.size * frames.length;
  strip.height = art.size;
  const context = strip.getContext('2d');
  frames.forEach((frame, index) => renderPixels(context, frame, 1, index * art.size));
  strip.toBlob((blob) => { if (blob) download(blob, 'pocket-frames.png'); });
});
byId('save').addEventListener('click', () => download(new Blob([art.writeProject(frames, fps)], { type: 'application/json' }), 'pocket-frames.json'));
byId('open').addEventListener('click', () => byId('project').click());
byId('new').addEventListener('click', () => {
  editFrames(() => { frames = art.preset('blank'); selected = 0; });
  byId('status').textContent = '已新建空白动画。可撤销此操作。';
});
byId('project').addEventListener('change', async (event) => {
  const input = event.target;
  const file = input.files[0];
  input.value = '';
  if (!file) return;
  try {
    if (file.size > 25000) throw new Error('文件过大');
    const saved = art.readProject(await file.text());
    editFrames(() => { ({ frames, fps } = saved); selected = 0; });
    byId('status').textContent = `已打开 ${frames.length} 帧。`;
  } catch {
    byId('status').textContent = '无法打开。请选择动画台保存的 JSON 工程。';
  }
});

synchronize();
