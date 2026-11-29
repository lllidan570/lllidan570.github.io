'use strict';

const game = globalThis.LightBeats;
const el = (id) => document.getElementById(id);
const ui = Object.fromEntries([
  'board', 'beams', 'stage-picker', 'stage-name', 'stage-goal', 'status', 'completion',
  'telemetry', 'next', 'undo', 'restart', 'pulse', 'hint', 'hint-text',
].map((id) => [id, el(id)]));
const colors = { amber: '#ffcd7a', mint: '#83ebcb' };
const signalNames = { amber: '琥珀光', mint: '薄荷光' };
const finished = new Set();
const context = ui.beams.getContext('2d');
let stageIndex = -1;
let level;
let lookup;
let settings = [];
let history = [];
let active;
let boardControls;
let receiverTiles;
let suggested = null;
let frame = 0;
let epoch = null;
let phase = null;

const stageButtons = game.levels.map((stage, i) => {
  const button = document.createElement('button');
  button.type = 'button';
  const number = document.createElement('span');
  number.className = 'level-number';
  number.textContent = String(i + 1);
  const name = document.createElement('span');
  name.textContent = stage.name;
  const mark = document.createElement('span');
  mark.className = 'finished';
  mark.textContent = '✓';
  mark.setAttribute('aria-label', '已通关');
  button.append(number, name, mark);
  button.addEventListener('click', () => { if (i !== stageIndex) load(i); });
  ui['stage-picker'].append(button);
  return { button, mark };
});

function makeTile(x, y) {
  const tile = lookup.get(game.tileKey(x, y, level.width));
  const isControl = tile?.kind === 'mirror' || tile?.kind === 'delay';
  const node = document.createElement(isControl ? 'button' : 'div');
  node.className = `tile ${tile?.kind ?? ''}${tile?.id ? ` ${tile.id}` : ''}`;
  if (!tile || tile.kind === 'wall') return node;
  const glyph = document.createElement('span');
  glyph.className = 'glyph';
  glyph.setAttribute('aria-hidden', 'true');
  node.append(glyph);
  if (tile.kind === 'emitter') {
    node.style.setProperty('--quarter', `${tile.direction * 90}deg`);
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', `${signalNames[tile.id]}发射口，第 ${y + 1} 行第 ${x + 1} 列`);
  } else if (tile.kind === 'receiver') {
    receiverTiles.set(tile.id, node);
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', `${signalNames[tile.id]}接收口，第 ${y + 1} 行第 ${x + 1} 列`);
  } else {
    const { index } = tile;
    node.type = 'button';
    node.addEventListener('click', () => change(index));
    boardControls[index] = { node, glyph, tile };
  }
  return node;
}

function load(index) {
  stopPulse();
  stageIndex = index;
  level = game.levels[index];
  lookup = game.compile(level);
  settings = level.controls.map((entry) => entry.initial);
  active = null;
  history = [];
  suggested = null;
  boardControls = [];
  receiverTiles = new Map();
  ui.board.style.setProperty('--columns', level.width);
  ui.board.style.setProperty('--rows', level.height);
  const tiles = document.createDocumentFragment();
  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) tiles.append(makeTile(x, y));
  }
  ui.board.replaceChildren(tiles, ui.beams);
  ui['stage-name'].textContent = level.name;
  ui['stage-goal'].textContent = level.goal;
  ui['hint-text'].textContent = '';
  refresh();
}

function change(index) {
  history.push(settings.slice());
  if (history.length > 128) history.shift();
  settings[index] = (settings[index] + 1) % level.controls[index].options;
  clearHint();
  refresh();
}

function clearHint() {
  suggested = null;
  ui['hint-text'].textContent = '';
}

function refresh() {
  stopPulse();
  active = game.simulate(level, settings, lookup);
  const priorStatus = ui.status.textContent;
  for (const [index, { node, glyph, tile }] of boardControls.entries()) {
    const value = settings[index];
    const mirror = tile.kind === 'mirror';
    const position = `第 ${tile.y + 1} 行第 ${tile.x + 1} 列`;
    if (mirror) node.style.setProperty('--tilt', value ? '45deg' : '-45deg');
    else glyph.textContent = String(value);
    node.setAttribute('aria-label', mirror
      ? `${position}，镜面 ${value ? '反斜' : '正斜'}，点击旋转`
      : `${position}，延时 ${value} 拍，点击循环增加`);
    node.classList.toggle('suggested', index === suggested);
  }

  const telemetry = document.createDocumentFragment();
  for (const beam of active.beams) {
    const tile = receiverTiles.get(beam.id);
    tile.classList.toggle('arrived', beam.arrival !== null);
    const cell = document.createElement('div');
    cell.className = `signal ${beam.id}`;
    const label = document.createElement('span');
    label.textContent = signalNames[beam.id];
    const reading = document.createElement('span');
    reading.textContent = beam.arrival !== null ? `${beam.arrival} 拍` : '未抵达';
    cell.append(label, reading);
    telemetry.append(cell);
  }
  ui.telemetry.replaceChildren(telemetry);
  let message = '先接通对应颜色的发射口和接收口。';
  if (active.synchronized) {
    finished.add(stageIndex);
    message = active.beams.length === 1 ? '接收成功。' : `两路在第 ${active.beams[0].arrival} 拍同时抵达。`;
    if (finished.size === game.levels.length) message += ' 全部通关。';
  } else if (active.connected) {
    const ticks = active.beams.map((beam) => beam.arrival);
    message = `两路已接通，到达相差 ${Math.max(...ticks) - Math.min(...ticks)} 拍。`;
  }
  if (message !== priorStatus) ui.status.textContent = message;
  ui.status.dataset.result = active.synchronized ? 'matched' : active.connected ? 'mismatch' : 'waiting';
  ui.next.hidden = !active.synchronized || stageIndex === game.levels.length - 1;
  ui.hint.disabled = active.synchronized;
  ui.undo.disabled = !history.length;
  ui.completion.textContent = `${finished.size} / ${game.levels.length}`;
  for (const [i, { button, mark }] of stageButtons.entries()) {
    button.setAttribute('aria-pressed', String(i === stageIndex));
    mark.hidden = !finished.has(i);
  }
  draw();
}

function draw() {
  if (!active) return;
  const { clientWidth: width, clientHeight: height } = ui.beams;
  if (!width || !height) return;
  const density = Math.min(globalThis.devicePixelRatio || 1, 2);
  const bufferWidth = Math.round(width * density);
  const bufferHeight = Math.round(height * density);
  if (ui.beams.width !== bufferWidth || ui.beams.height !== bufferHeight) {
    ui.beams.width = bufferWidth;
    ui.beams.height = bufferHeight;
  }
  context.setTransform(bufferWidth / width, 0, 0, bufferHeight / height, 0, 0);
  context.clearRect(0, 0, width, height);
  const x = (column) => (column + 0.5) * width / level.width;
  const y = (row) => (row + 0.5) * height / level.height;
  const thickness = width < 470 ? 2.2 : 3;
  context.lineJoin = 'round';
  context.lineCap = 'round';
  for (const beam of active.beams) {
    context.beginPath();
    const [start, ...rest] = beam.steps;
    context.moveTo(x(start.x), y(start.y));
    for (const point of rest) context.lineTo(x(point.x), y(point.y));
    context.lineWidth = thickness * 3.3;
    context.strokeStyle = `${colors[beam.id]}28`;
    context.stroke();
    context.lineWidth = thickness;
    context.strokeStyle = `${colors[beam.id]}${phase === null ? 'ee' : '80'}`;
    context.stroke();
    if (phase === null) continue;
    const point = pointAt(beam.steps, phase);
    if (!point) continue;
    context.beginPath();
    context.arc(x(point.x), y(point.y), thickness * 2.3, 0, 2 * Math.PI);
    context.shadowBlur = 14;
    context.shadowColor = colors[beam.id];
    context.fillStyle = colors[beam.id];
    context.fill();
    context.shadowBlur = 0;
  }
}

function pointAt(steps, t) {
  for (let i = 0; i < steps.length; i++) {
    const point = steps[i];
    if (t <= point.leave) return point;
    const next = steps[i + 1];
    if (!next) return t < point.leave + 0.65 ? point : null;
    if (t < next.tick) {
      const fraction = (t - point.leave) / (next.tick - point.leave);
      return { x: point.x + (next.x - point.x) * fraction, y: point.y + (next.y - point.y) * fraction };
    }
  }
  return null;
}

function pulse(now) {
  frame = 0;
  epoch ??= now;
  phase = (now - epoch) / 188;
  if (phase > Math.max(...active.beams.map((beam) => beam.steps.at(-1).leave)) + 0.65) {
    stopPulse();
    draw();
  } else {
    draw();
    frame = requestAnimationFrame(pulse);
  }
}

function stopPulse() {
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  epoch = phase = null;
  ui.pulse.disabled = false;
}

ui.pulse.addEventListener('click', () => {
  if (globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  ui.pulse.disabled = true;
  frame = requestAnimationFrame(pulse);
});
ui.restart.addEventListener('click', () => load(stageIndex));
ui.next.addEventListener('click', () => {
  load(stageIndex + 1);
  stageButtons[stageIndex].button.focus();
});
ui.undo.addEventListener('click', () => {
  if (!history.length) return;
  settings = history.pop();
  clearHint();
  refresh();
});
ui.hint.addEventListener('click', () => {
  const answer = game.solve(level, settings, lookup);
  if (!answer) return;
  suggested = answer.findIndex((value, i) => value !== settings[i]);
  if (suggested < 0) return;
  const { tile, node } = boardControls[suggested];
  const value = answer[suggested];
  refresh();
  ui['hint-text'].textContent = `第 ${tile.y + 1} 行第 ${tile.x + 1} 列，${tile.kind === 'mirror' ? `将镜面旋成 ${value ? '\\' : '/'}` : `设为延迟 ${value} 拍`}。`;
  node.focus();
});
new ResizeObserver(draw).observe(ui.board);
load(0);
