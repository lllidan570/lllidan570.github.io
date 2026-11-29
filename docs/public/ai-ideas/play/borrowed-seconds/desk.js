'use strict';

const { rooms, gates, clockLength, replay } = Clockwork;
const get = (id) => document.getElementById(id);
const floor = get('floor');
const moves = [...document.querySelectorAll('[data-move]')];
const plateNames = { a: '甲台', b: '乙台' };
const marks = { S: '始', E: '出', a: '甲', b: '乙', A: '甲', B: '乙', X: '合', N: '反' };
const arrow = { U: '↑', D: '↓', L: '←', R: '→', '.': '·' };
const actionNames = { U: '向上', D: '向下', L: '向左', R: '向右', '.': '等待' };
const colors = ['var(--mint)', 'var(--blue)', 'var(--amber)'];
const saveKey = 'borrowed-seconds-cleared-v1';
const cleared = new Set(readClearance());
const attempts = rooms.map(() => ({ echoes: [], current: [] }));
let roomIndex = 0;
let preview = null;
let message = '';
let audio = null;
let muted = true;
let cells = [];
let devices = [];
const traces = element('div', 'traces');
const pawns = [];

function element(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined) node.textContent = value;
  if (tag === 'button') node.type = 'button';
  return node;
}

function readClearance() {
  try {
    const value = JSON.parse(localStorage.getItem(saveKey));
    return Array.isArray(value) ? value.filter((i) => Number.isInteger(i) && i >= 0 && i < rooms.length) : [];
  } catch {
    return [];
  }
}

function saveClearance() {
  try { localStorage.setItem(saveKey, JSON.stringify([...cleared])); } catch { /* File origins may disallow storage. */ }
}

const roomButtons = rooms.map((room, i) => {
  const button = element('button', '', String(i + 1).padStart(2, '0'));
  button.addEventListener('click', () => selectRoom(i));
  get('rooms').append(button);
  return button;
});

get('timeline').append(element('span', '', '拍号'));
const beatButtons = Array.from({ length: clockLength + 1 }, (_, step) => {
  const button = element('button', '', String(step));
  button.setAttribute('aria-label', step === 0 ? '起点' : `第 ${step} 拍`);
  button.addEventListener('click', () => {
    preview = step === attempts[roomIndex].current.length ? null : step;
    render();
  });
  get('timeline').append(button);
  return button;
});

function selectRoom(index) {
  roomIndex = index;
  preview = null;
  message = '';
  const room = rooms[index];
  get('room-count').textContent = `房间 ${String(index + 1).padStart(2, '0')} / ${String(rooms.length).padStart(2, '0')}`;
  get('room-name').textContent = room.name;
  get('dispatch').textContent = room.dispatch;
  get('hint').open = false;
  get('hint-list').replaceChildren(...room.hints.map((hint) => element('li', '', hint)));
  floor.style.setProperty('--width', room.width);
  floor.style.setProperty('--height', room.height);
  cells = [...room.tiles].map((tile) => {
    const kind = { '#': 'wall', S: 'start', E: 'exit', a: 'plate', b: 'plate' }[tile] || (gates[tile] ? 'gate' : 'passage');
    const node = element('div', `cell ${kind}`);
    if (marks[tile]) node.append(element('span', '', marks[tile]));
    return node;
  });
  const deviceEntries = [...new Set(room.tiles)].filter((tile) => gates[tile] || plateNames[tile]);
  devices = deviceEntries.map((tile) => {
    const node = element('span', 'device');
    if (gates[tile]) node.title = gates[tile].rule;
    return { tile, node };
  });
  get('devices').replaceChildren(...devices.map(({ node }) => node));
  pawns.length = 0;
  floor.replaceChildren(...cells, traces);
  floor.setAttribute('aria-label', `房间地图，${room.height} 行 ${room.width} 列。出口在${coordinate(room, room.exit)}。`);
  render();
}

function coordinate(room, position) {
  return `第 ${Math.floor(position / room.width) + 1} 行第 ${position % room.width + 1} 列`;
}

function place(node, room, position, dx = 0, dy = 0) {
  node.style.setProperty('--col', position % room.width + .5 + dx);
  node.style.setProperty('--row', Math.floor(position / room.width) + .5 + dy);
}

function renderFloor(room, frames, step, echoes) {
  const { positions, active, blocked } = frames[step];
  cells.forEach((node, i) => {
    const tile = room.tiles[i];
    if (gates[tile]) node.classList.toggle('open', gates[tile].open(active));
    if (plateNames[tile]) node.classList.toggle('active', active[tile]);
  });
  for (const { tile, node } of devices) {
    const gate = gates[tile];
    const on = gate ? gate.open(active) : active[tile];
    const state = gate ? (on ? '开' : '关') : (on ? '有人' : '空');
    node.textContent = `${gate?.label ?? plateNames[tile]} · ${state}`;
    node.classList.toggle('on', on);
  }
  while (pawns.length > positions.length) pawns.pop().remove();
  const tracesHere = [];
  positions.forEach((position, i) => {
    const now = i === echoes.length;
    const tint = colors[now ? 2 : i];
    if (!pawns[i]) {
      pawns[i] = element('span', 'pawn');
      pawns[i].setAttribute('aria-hidden', 'true');
      floor.append(pawns[i]);
    }
    const pawn = pawns[i];
    pawn.textContent = now ? '你' : String(i + 1);
    pawn.classList.toggle('now', now);
    pawn.classList.toggle('blocked', blocked[i]);
    pawn.style.setProperty('--tape-color', tint);
    const same = positions.reduce((result, other, index) => other === position ? [...result, index] : result, []);
    const offset = same.length === 1 ? [0, 0] : (same.length === 2 ? [[-.18, -.18], [.18, .18]] : [[-.24, -.2], [.25, -.2], [0, .22]])[same.indexOf(i)];
    place(pawn, room, position, ...offset);

    const segment = frames.slice(0, step + 1).map((frame) => frame.positions[i]);
    for (let j = 1; j < segment.length; j++) {
      if (segment[j] === segment[j - 1]) continue;
      const dot = element('span', 'trace');
      dot.style.setProperty('--tape-color', tint);
      const dx = ((segment[j - 1] % room.width) - (segment[j] % room.width)) / 2;
      const dy = (Math.floor(segment[j - 1] / room.width) - Math.floor(segment[j] / room.width)) / 2;
      place(dot, room, segment[j], dx, dy);
      tracesHere.push(dot);
    }
  });
  traces.replaceChildren(...tracesHere);
}

function renderTapes(echoes, current, frames, step) {
  const rows = [...echoes, current].map((tape, i) => {
    const present = i === echoes.length;
    const name = present ? '这一轮' : `回放 ${i + 1}`;
    const row = element('div', 'tape');
    row.style.setProperty('--tape-color', colors[present ? 2 : i]);
    row.append(element('span', 'tape-label', name));
    for (let t = 0; t <= clockLength; t++) {
      const command = tape[t - 1];
      const wait = !present && t > 0 && !command;
      const fault = frames[t]?.blocked[i];
      const symbol = element('span', 'symbol', t === 0 ? '◆' : (wait ? '·' : (arrow[command] || '')));
      symbol.classList.toggle('chosen', step === t);
      symbol.classList.toggle('written', Boolean(command));
      symbol.classList.toggle('fault', Boolean(fault));
      symbol.title = t === 0 ? '起点' : `${name}第 ${t} 拍 ${actionNames[command] || (wait ? '等待' : '未录')}${fault ? '，被挡住' : ''}`;
      row.append(symbol);
    }
    if (present) row.append(element('span', 'clear-spacer'));
    else {
      const remove = element('button', 'clear-tape', '×');
      remove.setAttribute('aria-label', `移除${name}`);
      remove.disabled = preview !== null;
      remove.addEventListener('click', () => {
        echoes.splice(i, 1);
        message = `已移除${name}。地图和剩余行动已按其他回放重新演算。`;
        render();
        (current.length ? get('undo') : moves[0]).focus();
      });
      row.append(remove);
    }
    return row;
  });
  get('tapes').replaceChildren(...rows);
}

function render() {
  const room = rooms[roomIndex];
  const { echoes, current } = attempts[roomIndex];
  const frames = replay(room, echoes, current);
  const won = frames.at(-1).positions.at(-1) === room.exit;
  if (won && !cleared.has(roomIndex)) {
    cleared.add(roomIndex);
    saveClearance();
  }
  const step = preview ?? current.length;
  const past = preview !== null;
  const full = echoes.length >= room.slots;
  get('beat').textContent = String(step).padStart(2, '0');
  roomButtons.forEach((button, i) => {
    if (i === roomIndex) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
    button.classList.toggle('solved', cleared.has(i));
    button.setAttribute('aria-label', `${rooms[i].name}${cleared.has(i) ? '，已通过' : ''}`);
  });
  beatButtons.forEach((button, t) => {
    button.disabled = t > current.length;
    button.setAttribute('aria-pressed', String(t === step));
  });
  renderFloor(room, frames, step, echoes);
  renderTapes(echoes, current, frames, step);
  for (const button of moves) button.disabled = past || won || current.length === clockLength;
  get('seal').disabled = past || won || full || !current.length;
  get('undo').disabled = past || !current.length;
  get('restart').disabled = !past && !current.length;
  get('resume').hidden = !past;
  get('next').hidden = past || !won || roomIndex === rooms.length - 1;
  const position = coordinate(room, frames[step].positions.at(-1));
  let status = `你在${position}。已封存 ${echoes.length} / ${room.slots} 条回放。`;
  if (message) status = message;
  if (current.length === clockLength && !won && !message) status = full ? '十拍已用完。可以撤回一拍，或保留回放从头试。' : '十拍已用完。可以封存这一轮，也可以撤回一拍。';
  if (won) status = cleared.size === rooms.length ? '四个房间都已通过。你和过去的自己刚好交班。' : `已到出口。用了 ${current.length} 拍，带了 ${echoes.length} 条回放。`;
  if (past) status = `正在查看${step === 0 ? '起点' : `第 ${step} 拍`}。你在${position}。`;
  get('status').textContent = status;
}

function tone(frequency, length = .12) {
  if (muted || !audio) return;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  const now = audio.currentTime;
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(frequency, now);
  gain.gain.setValueAtTime(.001, now);
  gain.gain.exponentialRampToValueAtTime(.14, now + .02);
  gain.gain.exponentialRampToValueAtTime(.001, now + length);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(now + length);
}

function takeStep(command) {
  const room = rooms[roomIndex];
  const { echoes, current } = attempts[roomIndex];
  if (preview !== null || current.length === clockLength || replay(room, echoes, current).at(-1).positions.at(-1) === room.exit) return;
  current.push(command);
  const phase = replay(room, echoes, current).at(-1);
  const blocked = phase.blocked.at(-1);
  message = blocked ? `第 ${current.length} 拍被挡住了。撞到门或墙也会走完这一拍。` : '';
  tone(blocked ? 145 : phase.positions.at(-1) === room.exit ? 659 : 330 + current.length * 12);
  render();
}

for (const button of moves) button.addEventListener('click', () => takeStep(button.dataset.move));
get('seal').addEventListener('click', () => {
  const attempt = attempts[roomIndex];
  if (get('seal').disabled) return;
  attempt.echoes.push(attempt.current);
  attempt.current = [];
  message = `回放 ${attempt.echoes.length} 已封存。走出第一步，它就会和你一起走。`;
  tone(220, .28);
  render();
});
get('undo').addEventListener('click', () => {
  if (get('undo').disabled) return;
  attempts[roomIndex].current.pop();
  message = '';
  render();
});
get('restart').addEventListener('click', () => {
  attempts[roomIndex].current = [];
  preview = null;
  message = '这一轮回到了起点。已封存的回放仍在。';
  render();
});
get('resume').addEventListener('click', () => {
  preview = null;
  beatButtons[attempts[roomIndex].current.length].focus();
  render();
});
get('next').addEventListener('click', () => {
  selectRoom(roomIndex + 1);
  roomButtons[roomIndex].focus();
});
get('sound').addEventListener('click', async () => {
  if (muted) {
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      await audio.resume();
    } catch {
      message = '当前浏览器无法开启声音。';
      render();
      return;
    }
  }
  muted = !muted;
  get('sound').setAttribute('aria-pressed', String(!muted));
  get('sound').textContent = muted ? '声音关' : '声音开';
  tone(377);
});

const keys = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', w: 'U', a: 'L', s: 'D', d: 'R', ' ': '.' };
window.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (key === ' ' && event.target.closest?.('button, summary, a')) return;
  if (keys[key]) {
    event.preventDefault();
    if (!event.repeat) takeStep(keys[key]);
  } else if ((key === 'r' || key === 'z') && !event.repeat) {
    event.preventDefault();
    get(key === 'r' ? 'seal' : 'undo').click();
  }
});

selectRoom(0);
