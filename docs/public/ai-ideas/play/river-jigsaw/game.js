'use strict';

const R = RiverPuzzle;
const P = RiverPaint;
const levels = RiverMaps.map(R.compile);
const get = (id) => document.getElementById(id);
const canvas = get('board');
const ctx = canvas.getContext('2d');
const complete = new Set();
const keyboard = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

let index = 0;
let level;
let moves;
let undo;
let turns;
let selected;
let cursor;
let tiles;
let note;

const stages = levels.map((entry, i) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.addEventListener('click', () => open(i));
  get('stages').append(button);
  return { button, label: entry.name };
});

function open(i) {
  index = i;
  level = levels[i];
  moves = [];
  undo = [];
  turns = level.parts.map(({ turns: choices }, part) => (i + 2 + part * 5) % choices.length);
  selected = -1;
  cursor = { x: 0, y: 0 };
  note = '';
  tiles = level.parts.map(({ key }, piece) => {
    const button = document.createElement('button');
    const image = document.createElement('canvas');
    const label = document.createElement('span');
    button.type = 'button';
    image.width = 136;
    image.height = 85;
    image.setAttribute('aria-hidden', 'true');
    label.textContent = `拼片 ${key}`;
    button.append(image, label);
    button.addEventListener('click', () => {
      selected = piece === selected ? -1 : piece;
      note = '';
      render();
      canvas.focus({ preventScroll: true });
    });
    return { button, image: image.getContext('2d'), lastTurn: -1 };
  });
  get('tray').replaceChildren(...tiles.map(({ button }) => button));
  get('title').textContent = level.name;
  render();
}

function marking() {
  if (selected < 0) return null;
  const turn = turns[selected];
  const move = R.option(level, selected, turn, cursor.x, cursor.y);
  const valid = R.fits(level, R.state(level, moves).field, move);
  return { piece: selected, turn, x: cursor.x, y: cursor.y, valid, move };
}

function render() {
  const success = R.won(level, moves);
  if (success) complete.add(index);
  stages.forEach(({ button, label }, i) => {
    button.setAttribute('aria-pressed', String(i === index));
    button.textContent = complete.has(i) ? `${label} ✓` : label;
  });
  const ghost = marking();
  P.map(ctx, level, moves, ghost, success);
  if (!ghost && document.activeElement === canvas && !success) {
    const { left, top, unit } = P.layout(ctx, level);
    ctx.strokeStyle = '#f5deac';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(left + cursor.x * unit + 3, top + cursor.y * unit + 3, unit - 6, unit - 6);
    ctx.setLineDash([]);
  }
  tiles.forEach(({ button, image, lastTurn }, piece) => {
    const current = turns[piece];
    if (current !== lastTurn) { P.tile(image, level.parts[piece].turns[current], piece); tiles[piece].lastTurn = current; }
    button.disabled = moves.some((move) => move.piece === piece);
    button.setAttribute('aria-pressed', String(selected === piece));
  });
  get('count').textContent = `${moves.length} / ${level.parts.length} 块`;
  get('rotate').disabled = !ghost || level.parts[selected].turns.length < 2;
  get('place').disabled = !ghost?.valid;
  get('unselect').disabled = !ghost;
  get('hint').disabled = success;
  get('undo').disabled = !undo.length;
  get('next').hidden = !success || index >= levels.length - 1;
  const waiting = success ? '河道已经接通。' : ghost ? `拼片 ${level.parts[selected].key} · 第 ${cursor.y + 1} 行第 ${cursor.x + 1} 列${ghost.valid ? '可放' : '无法接合'}` : moves.length === level.parts.length ? '拼片齐了。还有一段水没有连通，需要调整。' : '选一块拼片，试着对上入口的蓝线。';
  get('notice').textContent = note || waiting;
  canvas.setAttribute('aria-label', `${level.name}，放下 ${moves.length} 块。当前位置第 ${cursor.y + 1} 行第 ${cursor.x + 1} 列。${waiting}`);
}

function rotate() {
  if (selected < 0) return;
  turns[selected] = (turns[selected] + 1) % level.parts[selected].turns.length;
  note = '';
  render();
}

function place() {
  const ghost = marking();
  if (!ghost?.valid) {
    note = '这里会越界、重叠，或让相邻的水道接错。';
    render();
    return;
  }
  undo.push(moves);
  moves = [...moves, ghost.move];
  selected = -1;
  note = '';
  render();
}

function remove() {
  const at = cursor.y * level.width + cursor.x;
  const next = moves.filter((move) => !move.squares.some((cell) => cell.at === at));
  if (next.length === moves.length) return;
  undo.push(moves);
  moves = next;
  note = '已取下这块拼片。';
  render();
}

function locate(event) {
  const bounds = canvas.getBoundingClientRect();
  const { unit, left, top } = P.layout(ctx, level);
  const x = Math.floor(((event.clientX - bounds.left) * canvas.width / bounds.width - left) / unit);
  const y = Math.floor(((event.clientY - bounds.top) * canvas.height / bounds.height - top) / unit);
  return x >= 0 && y >= 0 && x < level.width && y < level.height ? { x, y } : null;
}

get('rotate').addEventListener('click', rotate);
get('place').addEventListener('click', () => { place(); canvas.focus({ preventScroll: true }); });
get('unselect').addEventListener('click', () => { selected = -1; note = ''; render(); });
get('restart').addEventListener('click', () => open(index));
get('next').addEventListener('click', () => { open(index + 1); canvas.focus({ preventScroll: true }); });
get('undo').addEventListener('click', () => {
  if (!undo.length) return;
  moves = undo.pop();
  selected = -1;
  note = '已撤回一步。';
  render();
});
get('hint').addEventListener('click', () => {
  const solution = R.solve(level, moves);
  const next = solution.moves?.[moves.length];
  if (next) {
    selected = next.piece;
    turns[selected] = next.turn;
    cursor = { x: next.x, y: next.y };
    note = `可把拼片 ${level.parts[selected].key} 放进亮框。`;
    canvas.focus({ preventScroll: true });
  } else note = solution.exhausted ? '当前组合太多。可以先撤一步。' : '从这里接不通。可以取下拼片或撤回一步。';
  render();
});
canvas.addEventListener('pointermove', (event) => {
  if (selected < 0 || event.pointerType === 'touch') return;
  const p = locate(event);
  if (!p || (cursor.x === p.x && cursor.y === p.y)) return;
  cursor = p;
  note = '';
  render();
});
canvas.addEventListener('click', (event) => {
  const p = locate(event);
  if (!p) return;
  cursor = p;
  if (selected < 0) remove();
  else place();
});
canvas.addEventListener('focus', render);
canvas.addEventListener('blur', render);
canvas.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.altKey || event.metaKey) return;
  const k = event.key;
  if (Object.hasOwn(keyboard, k)) {
    event.preventDefault();
    const [dx, dy] = keyboard[k];
    cursor = { x: Math.max(0, Math.min(level.width - 1, cursor.x + dx)), y: Math.max(0, Math.min(level.height - 1, cursor.y + dy)) };
    note = '';
    render();
  } else if (k === 'Enter') { event.preventDefault(); if (selected < 0) remove(); else place(); }
  else if (k === 'r' || k === 'R') rotate();
  else if (k === 'Escape') { selected = -1; note = ''; render(); }
});
open(0);
