'use strict';

const { rooms, props, compass, initial, turn, walk, wallEchoes, cue, won, coordinate } = DarkRooms;
const get = (id) => document.getElementById(id);
const floor = get('floor');
const target = get('target');
const relativeNames = ['前方', '右侧', '后方', '左侧'];
const progress = rooms.map(makeAttempt);
const pathButtons = ['left', 'forward', 'right', 'back', 'listen', 'echo'];
let stage = 0;
let cells = [];
let marker;
let signal = null;
let message = '';
let context;
let audio;
let invitation = 0;

function makeAttempt(room) { return { state: initial(room), traced: new Set([room.start]), visited: new Set([room.start]), glints: new Set() }; }
function attempt() { return progress[stage]; }
function room() { return rooms[stage]; }

function element(tag, value) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (tag === 'button') node.type = 'button';
  return node;
}

const tabs = rooms.map((scene, index) => {
  const button = element('button', String(index + 1).padStart(2, '0'));
  button.setAttribute('aria-label', scene.title);
  button.addEventListener('click', () => selectRoom(index));
  get('rooms').append(button);
  return button;
});

function cancelAudio() {
  invitation++;
  audio?.stop();
}

function selectRoom(index) {
  cancelAudio();
  stage = index;
  signal = null;
  message = '';
  target.value = 'auto';
  const scene = room();
  get('room-title').textContent = scene.title;
  get('dispatch').textContent = scene.note;
  floor.style.setProperty('--cols', scene.width);
  cells = Array.from(scene.tiles, () => element('div'));
  marker = element('div');
  marker.className = 'marker';
  marker.append(element('span', '↑'));
  floor.replaceChildren(...cells, marker);
  tabs.forEach((tab, i) => {
    if (i === index) tab.setAttribute('aria-current', 'step');
    else tab.removeAttribute('aria-current');
  });
  render();
}

function renderMap() {
  const scene = room();
  const { state, traced, visited, glints } = attempt();
  for (const [i, tile] of [...scene.tiles].entries()) {
    const box = cells[i];
    if (!traced.has(i)) {
      box.className = 'cell unknown';
      box.replaceChildren();
      continue;
    }
    const wall = tile === '#';
    const door = tile === 'D';
    const open = state.bag.length === scene.items.length;
    box.className = ['cell', 'tile', wall ? 'wall' : '', door ? 'door' : '', door && open ? 'open' : '',
      visited.has(i) ? 'seen' : '', glints.has(i) ? 'echoed' : ''].filter(Boolean).join(' ');
    const prop = props[tile];
    const lost = prop && state.bag.includes(tile);
    if (prop || door || tile === 'S') {
      const tag = element('span', lost ? '·' : (prop?.icon || (door ? (open ? '开' : '门') : '始')));
      tag.className = lost ? 'taken' : 'found';
      if (prop) tag.style.setProperty('--object', prop.color);
      box.replaceChildren(tag);
    } else box.replaceChildren();
  }
  const [x, y] = coordinate(scene, state.at);
  marker.style.setProperty('--left', `${(x - .5) * 100 / scene.width}%`);
  marker.style.setProperty('--top', `${(y - .5) * 100 / scene.height}%`);
  marker.style.setProperty('--heading', `${state.facing * 90}deg`);
  floor.setAttribute('aria-label', `${scene.title}，你在第 ${y} 行第 ${x} 列，面向${compass[state.facing]}。探明 ${traced.size} 格。`);
}

function renderTargets() {
  const { state } = attempt();
  const previous = target.value;
  const lost = room().items.filter((id) => !state.bag.includes(id));
  const remaining = lost.length ? lost : ['E'];
  const keys = ['auto', ...remaining];
  const items = keys.map((key) => {
    const option = element('option', key === 'auto' ? '自动选择最近目标' : props[key].name);
    option.value = key;
    return option;
  });
  target.replaceChildren(...items);
  target.value = keys.includes(previous) ? previous : 'auto';
}

function renderSignal() {
  const read = get('signal');
  if (!signal) { read.textContent = ''; return; }
  const caption = get('caption').checked;
  if (signal.kind === 'object') {
    const { id, relative, distance } = signal.path;
    read.textContent = caption ? `${props[id].name}的路线先走${relativeNames[relative]}。离目标 ${distance} 步。` : `正在听${props[id].name}。`;
  } else {
    read.textContent = caption ? signal.rays.map(({ relative, distance }) => `${relativeNames[relative]}回声 ${distance} 格`).join('，') + '。' : '四个方向发出了短促的回声。';
  }
}

function render() {
  const { state } = attempt();
  const scene = room();
  const [x, y] = coordinate(scene, state.at);
  get('facing').textContent = `面向${compass[state.facing]}`;
  get('compass').style.setProperty('--heading', `${state.facing * 90}deg`);
  get('position').textContent = `第 ${y} 行第 ${x} 列 · 走了 ${state.steps} 步`;
  get('bag').replaceChildren(...scene.items.map((key) => {
    const packed = state.bag.includes(key);
    const tag = element('span', `${props[key].name}${packed ? ' · 已收' : ''}`);
    if (packed) tag.className = 'filled';
    return tag;
  }));
  const done = won(scene, state);
  for (const id of pathButtons) get(id).disabled = done;
  get('next').hidden = !done || stage === rooms.length - 1;
  get('message').textContent = done ? `道具都带到了出口。共走 ${state.steps} 步。` : message;
  renderTargets();
  renderMap();
  renderSignal();
}

function look(direction) {
  if (won(room(), attempt().state)) return;
  cancelAudio();
  const roomState = attempt();
  roomState.state = turn(roomState.state, direction);
  signal = null;
  message = `已经转向${compass[roomState.state.facing]}。`;
  render();
}

function move(stride) {
  const roomState = attempt();
  const scene = room();
  if (won(scene, roomState.state)) return;
  cancelAudio();
  signal = null;
  const result = walk(scene, roomState.state, stride);
  roomState.state = result.state;
  roomState.glints.clear();
  if (result.moved) {
    roomState.traced.add(result.state.at);
    roomState.visited.add(result.state.at);
    message = result.taken ? `拿到了${props[result.taken].name}。` : '';
    if (result.taken && result.state.bag.length === scene.items.length) message += '道具齐了，可以听出口。';
    if (result.state.at === scene.exit && !won(scene, result.state)) message = '这是出口。还有道具留在剧场里。';
  } else {
    if (result.struck >= 0) roomState.traced.add(result.struck);
    message = scene.tiles[result.struck] === 'D' ? '仓库门锁着，三件道具齐了才会开。' : '碰到墙了。可以转个方向。';
  }
  render();
}

async function playProbe(play) {
  cancelAudio();
  if (get('silent').checked) return;
  const ticket = invitation;
  try {
    context ||= new (window.AudioContext || window.webkitAudioContext)();
    await context.resume();
    if (ticket !== invitation) return;
    audio ||= TheatreSounds.create(context);
    play(audio);
  } catch {
    if (ticket !== invitation) return;
    get('caption').checked = true;
    get('silent').checked = true;
    message = '音频无法开启。文字方向已打开。';
    render();
  }
}

function listen() {
  const path = cue(room(), attempt().state, target.value);
  if (!path) { message = '这边听不到目标。试着换一条走廊。'; render(); return; }
  signal = { kind: 'object', path };
  message = '';
  render();
  playProbe((speaker) => speaker.target(path, props[path.id].family));
}

function echo() {
  const data = attempt();
  const rays = wallEchoes(room(), data.state).sort((a, b) => a.relative - b.relative);
  data.glints = new Set(rays.flatMap((ray) => ray.cells));
  for (const cell of data.glints) data.traced.add(cell);
  signal = { kind: 'walls', rays };
  message = '附近走廊已记入地图。';
  render();
  playProbe((speaker) => speaker.echoes(rays));
}

get('left').addEventListener('click', () => look(-1));
get('right').addEventListener('click', () => look(1));
get('forward').addEventListener('click', () => move(1));
get('back').addEventListener('click', () => move(-1));
get('listen').addEventListener('click', listen);
get('echo').addEventListener('click', echo);
get('reset').addEventListener('click', () => { progress[stage] = makeAttempt(room()); selectRoom(stage); });
get('next').addEventListener('click', () => { selectRoom(stage + 1); tabs[stage].focus(); });
get('instructions').addEventListener('click', () => { get('listening').open = true; });
get('caption').addEventListener('change', renderSignal);
get('hide-map').addEventListener('change', (event) => { floor.hidden = event.target.checked; get('legend').hidden = event.target.checked; });
get('silent').addEventListener('change', () => {
  cancelAudio();
  if (get('silent').checked) get('caption').checked = true;
  renderSignal();
});
target.addEventListener('change', () => { cancelAudio(); signal = null; renderSignal(); });

const shortcuts = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'forward', ArrowDown: 'back', a: 'left', d: 'right', w: 'forward', s: 'back', ' ': 'listen', e: 'echo' };
window.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.repeat || event.isComposing || event.target.closest?.('input, select, textarea')) return;
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (key === ' ' && event.target.closest?.('button, a, summary')) return;
  const command = shortcuts[key];
  if (!command) return;
  event.preventDefault();
  get(command).click();
});
selectRoom(0);
