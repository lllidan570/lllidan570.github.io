'use strict';

const { boards, start, legalMoves, play, createJudge } = NeedleGame;
const { draw, point } = NeedleCloth;
const get = (id) => document.getElementById(id);
const canvas = get('canvas');
const ink = canvas.getContext('2d');
const boardSelect = get('board-select');
const mode = get('mode');
const names = ['赭线', '蓝线'];
const scoreCards = ['red', 'blue'];
let board = boards[0];
let judge;
let history = [];
let nodeButtons = [];
let moves = [];
let preview = null;
let timer = null;
let computer = null;

const at = () => history.at(-1);
const computerTurn = () => computer === at().turn;
const coordinate = (id) => `${String.fromCharCode(65 + board.nodes[id].x)}${board.nodes[id].y + 1}`;

function element(tag, value) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (tag === 'button') node.type = 'button';
  return node;
}

boards.forEach((item, i) => {
  const option = element('option', item.name);
  option.value = String(i);
  boardSelect.append(option);
});

function paint() {
  const choices = computerTurn() ? [] : moves;
  draw(ink, canvas.width, board, history, choices, preview);
}

function hover(id) {
  if (preview === id) return;
  preview = moves.some((move) => move.to === id) && !computerTurn() ? id : null;
  paint();
}

function buildBoard() {
  nodeButtons = board.nodes.map((node) => {
    if (!node) return null;
    const button = element('button');
    const [x, y] = point(board, node.id);
    button.style.setProperty('--x', `${x * 100}%`);
    button.style.setProperty('--y', `${y * 100}%`);
    button.addEventListener('pointerenter', () => hover(node.id));
    button.addEventListener('pointerleave', () => hover(null));
    button.addEventListener('focus', () => hover(node.id));
    button.addEventListener('blur', () => hover(null));
    button.addEventListener('click', () => take(node.id));
    return button;
  });
  get('nodes').replaceChildren(...nodeButtons.filter(Boolean));
}

function stopComputer() {
  if (timer !== null) clearTimeout(timer);
  timer = null;
}

function begin() {
  stopComputer();
  board = boards[Number(boardSelect.value) || 0];
  computer = { red: 1, blue: 0, local: null }[mode.value];
  history = [start(board)];
  judge = createJudge(board);
  preview = null;
  get('description').textContent = board.description;
  buildBoard();
  render();
}

function take(id, byComputer = false) {
  if (computerTurn() !== byComputer) return;
  const next = play(board, at(), id);
  if (!next) return;
  history.push(next);
  preview = null;
  render();
}

function targetForUndo() {
  for (let i = history.length - 2; i >= 0; i--) {
    if (history[i].turn !== computer) return i;
  }
  return -1;
}

function undo() {
  const index = targetForUndo();
  if (index < 0) return;
  stopComputer();
  history.length = index + 1;
  preview = null;
  render();
}

function describeTurn(state) {
  if (moves.length) {
    const turn = computerTurn() ? `${names[state.turn]}电脑正在想。` : `轮到${names[state.turn]}。`;
    return state.last?.gain ? `${names[state.last.player]}刚得 ${state.last.gain} 分。${turn}` : turn;
  }
  const [red, blue] = state.scores;
  return red === blue ? '线轴走到了尽头。双方握手。' : `线轴走到了尽头。${names[red > blue ? 0 : 1]}赢 ${Math.abs(red - blue)} 分。`;
}

function renderAnalysis() {
  const details = get('coaching');
  const holder = get('ranking');
  if (!details.open || computerTurn() || !moves.length) {
    const text = details.open ? element('p', moves.length ? '等电脑落针后可查看。' : '本局已经结算。') : null;
    holder.replaceChildren(...(text ? [text] : []));
    return;
  }
  const buttons = judge(at()).map((option) => {
    const button = element('button');
    const summary = option.margin === 0 ? '平局' : `${option.margin > 0 ? '胜' : '负'} ${Math.abs(option.margin)} 分`;
    button.append(element('span', `${coordinate(option.to)} · ${option.long ? '长针' : '一步'} · 本手 +${option.gain}`), element('strong', summary));
    button.addEventListener('pointerenter', () => hover(option.to));
    button.addEventListener('pointerleave', () => hover(null));
    button.addEventListener('focus', () => hover(option.to));
    button.addEventListener('blur', () => hover(null));
    button.addEventListener('click', () => {
      take(option.to);
      details.querySelector('summary').focus();
    });
    return button;
  });
  holder.replaceChildren(...buttons);
}

function renderRecord() {
  const entries = history.slice(1).map(({ last }, i) => {
    const route = [last.from, ...last.through].map(coordinate).join(' → ');
    const score = last.gain ? `，得 ${last.gain} 分` : '';
    return element('li', `${names[last.player]}  ${route}${last.long ? ' （长针）' : ''}${score}。累计 ${history[i + 1].scores.join(' 比 ')}。`);
  });
  if (!entries.length) entries.push(element('li', '还没落针。'));
  get('stitches').replaceChildren(...entries);
}

function render() {
  const state = at();
  moves = legalMoves(board, state);
  const selectable = new Map((computerTurn() ? [] : moves).map((move) => [move.to, move]));
  nodeButtons.forEach((button, i) => {
    if (!button) return;
    const node = board.nodes[i];
    const move = selectable.get(i);
    const points = node.value > 0 ? `，${node.value} 分环${state.visited & node.flag ? '已用' : ''}` : '';
    const locate = i === state.at ? '，线轴在此' : '';
    const command = move ? `，${move.long ? '长针' : '一步'}，本手得 ${move.gain} 分` : '';
    button.setAttribute('aria-label', `${coordinate(i)}${points}${locate}${command}`);
    button.setAttribute('aria-disabled', String(!move));
    button.tabIndex = move ? 0 : -1;
  });
  scoreCards.forEach((color, player) => {
    get(color).classList.toggle('active', state.turn === player && moves.length > 0);
    get(`${color}-score`).textContent = state.scores[player];
    get(`${color}-long`).textContent = state.tokens & (1 << player) ? '长针可用' : '长针已用';
  });
  get('turn').textContent = describeTurn(state);
  get('undo').disabled = targetForUndo() < 0;
  renderAnalysis();
  renderRecord();
  paint();

  if (moves.length && computerTurn() && timer === null) {
    timer = setTimeout(() => {
      timer = null;
      const best = judge(at())[0];
      if (best) take(best.to, true);
    }, 310);
  }
}

get('coaching').addEventListener('toggle', renderAnalysis);
get('undo').addEventListener('click', undo);
get('reset').addEventListener('click', begin);
boardSelect.addEventListener('change', begin);
mode.addEventListener('change', begin);
get('show-rules').addEventListener('click', () => { get('rules').open = true; });
begin();
