'use strict';

const { directions, compile, start, face, walkable, won, act, solve } = FoldShore;
const levels = FoldShoreLevels.map(compile);
const get = (id) => document.getElementById(id);
const board = get('board');
const pad = [...document.querySelectorAll('[data-move]')];
const names = { north: '上', east: '右', south: '下', west: '左' };
const keyMoves = { ArrowUp: 'north', ArrowRight: 'east', ArrowDown: 'south', ArrowLeft: 'west', w: 'north', d: 'east', s: 'south', a: 'west', ' ': 'flip' };
const bestRuns = loadBest();
const labelKey = (key) => `第 ${key.label} ${key.axis === 'row' ? '条横带' : '条竖带'}`;

let index = 0;
let level;
let state;
let history;
let tiles;
let preview;
let message;

const stageButtons = levels.map((entry, i) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'stage';
  button.append(`${i + 1} ${entry.name}`);
  const mark = document.createElement('b');
  mark.setAttribute('aria-hidden', 'true');
  button.append(mark);
  button.addEventListener('click', () => openLevel(i));
  get('stages').append(button);
  return { button, mark };
});

function loadBest() {
  try {
    const saved = JSON.parse(localStorage.getItem('fold-shore-best-v1'));
    return levels.map((_, i) => Number.isInteger(saved?.[i]) && saved[i] > 0 ? saved[i] : null);
  } catch {
    return levels.map(() => null);
  }
}

function saveBest() {
  if (bestRuns[index] !== null && bestRuns[index] <= history.length) return;
  bestRuns[index] = history.length;
  try { localStorage.setItem('fold-shore-best-v1', JSON.stringify(bestRuns)); } catch { /* The current session still tracks records. */ }
}

function openLevel(i) {
  index = i;
  level = levels[index];
  state = start(level);
  history = [];
  preview = false;
  message = '';
  get('chapter').textContent = level.name;
  get('rule').textContent = level.rule;
  board.style.setProperty('--columns', level.width);
  tiles = Array.from({ length: level.width * level.height }, (_, at) => {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'tile';
    tile.tabIndex = -1;
    tile.addEventListener('click', () => {
      const choice = neighbor(at);
      if (choice) move(choice);
      else if (at === state.at && level.keys.has(at)) move('flip');
      board.focus({ preventScroll: true });
    });
    return tile;
  });
  board.replaceChildren(...tiles);
  render();
}

function neighbor(at) {
  const dx = (at % level.width) - (state.at % level.width);
  const dy = Math.floor(at / level.width) - Math.floor(state.at / level.width);
  return Object.keys(directions).find((dir) => directions[dir][0] === dx && directions[dir][1] === dy);
}

function addSymbol(tile, char, kind = '') {
  const icon = document.createElement('span');
  icon.className = `symbol ${kind}`;
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = char;
  tile.append(icon);
}

function renderTile(tile, at, currentKey, stops) {
  const x = at % level.width;
  const y = Math.floor(at / level.width);
  const atPlayer = at === state.at;
  const side = face(level, state, at) ^ Number(preview);
  const sealed = level.seals.get(at);
  const handle = level.keys.get(at);
  const wall = !walkable(level, state, at, preview);
  const highlighted = currentKey && currentKey.label === (currentKey.axis === 'row' ? y + 1 : x + 1);
  const labels = [`第 ${y + 1} 行第 ${x + 1} 列`, side ? '反面' : '正面', wall ? '阻隔' : '可走'];
  tile.replaceChildren();
  tile.dataset.side = side;
  tile.dataset.wall = wall;
  tile.dataset.strip = Boolean(highlighted);
  tile.dataset.step = !stops && (atPlayer ? handle : neighbor(at) && !wall) ? 'yes' : '';

  if (at === level.start || at === level.exit) {
    const exit = at === level.exit;
    labels.push(exit ? '渡口' : '起点');
    addSymbol(tile, exit ? '◉' : '⌂');
  }
  if (handle) {
    labels.push(`${labelKey(handle)}拨钮`);
    addSymbol(tile, handle.axis === 'row' ? '↔' : '↕');
  }
  if (sealed && !(state.collected & sealed.bit)) {
    const onFace = sealed.face === side;
    labels.push(onFace ? '印记' : '印记在另一面');
    addSymbol(tile, onFace ? '✦' : '◇', onFace ? 'stamp' : 'ghost');
  }
  if (atPlayer) {
    labels.push('当前位置');
    const marker = document.createElement('span');
    marker.className = preview ? 'walker preview' : 'walker';
    marker.setAttribute('aria-hidden', 'true');
    tile.append(marker);
  }
  tile.setAttribute('aria-label', labels.join('，'));
}

function render() {
  const key = level.keys.get(state.at);
  const success = won(level, state);
  const stops = preview || success;
  const hasNext = success && index < levels.length - 1;
  tiles.forEach((tile, at) => renderTile(tile, at, key, stops));
  stageButtons.forEach(({ button, mark }, i) => {
    button.setAttribute('aria-pressed', String(i === index));
    button.setAttribute('aria-label', `${i + 1} ${levels[i].name}${bestRuns[i] ? '，已完成' : ''}`);
    mark.textContent = bestRuns[i] ? '✓' : '';
  });
  const picked = [...level.seals.values()].filter(({ bit }) => state.collected & bit).length;
  get('steps').textContent = history.length;
  get('count').textContent = `${picked}/${level.seals.size}`;
  get('best').textContent = bestRuns[index] ?? '—';
  get('mat-label').textContent = preview ? '另一面预览 · 行走已暂停' : '当前纸面';
  get('meter').textContent = `行 ${Math.floor(state.at / level.width) + 1}　列 ${state.at % level.width + 1}`;
  get('preview').textContent = preview ? '回到当前面' : '看另一面';
  get('preview').setAttribute('aria-pressed', String(preview));
  get('flip').textContent = key ? `翻${labelKey(key)}` : '翻纸带';
  get('flip').disabled = stops || !key;
  get('flip').hidden = hasNext;
  get('next').hidden = !hasNext;
  get('hint').disabled = stops;
  get('undo').disabled = !history.length;
  pad.forEach((button) => { button.disabled = stops || !act(level, state, button.dataset.move); });

  const idle = preview ? '每个方格都在预览另一面。' : key ? `脚下的拨钮控制${labelKey(key)}。` : '沿浅色纸格行走，来到拨钮处就能翻带。';
  const done = index < levels.length - 1 ? '印记收齐，抵达渡口。' : '印记收齐，抵达最后一处渡口。';
  get('notice').textContent = message || (success ? done : idle);
}

function move(choice) {
  if (preview || won(level, state)) return;
  const next = act(level, state, choice);
  if (!next) {
    message = choice === 'flip' ? '要站在拨钮格上才能翻纸带。' : '这一步遇到了纸的边缘或阻隔。';
    render();
    return;
  }
  const foundSeal = next.collected !== state.collected;
  history.push(state);
  state = next;
  message = foundSeal ? '收下一枚印记。' : '';
  if (state.at === level.exit && !won(level, state)) message = '到了渡口，还需要收齐印记。';
  if (won(level, state)) {
    message = '';
    saveBest();
  }
  render();
}

pad.forEach((button) => button.addEventListener('click', () => {
  move(button.dataset.move);
  if (button.disabled) board.focus({ preventScroll: true });
}));
get('flip').addEventListener('click', () => move('flip'));
get('next').addEventListener('click', () => { openLevel(index + 1); board.focus({ preventScroll: true }); });
get('reset').addEventListener('click', () => openLevel(index));
get('undo').addEventListener('click', () => {
  if (!history.length) return;
  state = history.pop();
  preview = false;
  message = '已撤回一步。';
  render();
  if (!history.length) board.focus({ preventScroll: true });
});
get('preview').addEventListener('click', () => { preview = !preview; message = ''; render(); });
get('hint').addEventListener('click', () => {
  const solution = solve(level, state);
  if (!solution) message = '从这里已经走不到渡口。可以撤回或重开。';
  else {
    const next = solution[0];
    const choice = next === 'flip' ? `翻${labelKey(level.keys.get(state.at))}` : `向${names[next]}走`;
    message = `最短路线还有 ${solution.length} 步。下一步${choice}。`;
  }
  render();
});
board.addEventListener('keydown', (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (event.altKey || event.ctrlKey || event.metaKey || !Object.hasOwn(keyMoves, key)) return;
  event.preventDefault();
  if (!event.repeat || keyMoves[key] !== 'flip') move(keyMoves[key]);
});

openLevel(0);
