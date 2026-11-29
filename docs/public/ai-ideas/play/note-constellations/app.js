'use strict';

const library = globalThis.NoteGraph;
const artwork = globalThis.Constellation;
const find = (id) => document.getElementById(id);
const ui = Object.fromEntries([
  'files', 'folder', 'example', 'summary', 'message', 'smaller', 'home', 'larger', 'graph', 'group-reading',
  'query', 'notes', 'note-body', 'note-title', 'note-path', 'note-tags', 'related', 'excerpt-title', 'excerpt',
  'problem-count', 'csv', 'more', 'problem-rows', 'no-problems',
].map((id) => [id, find(id)]));
const chart = ui.graph.getContext('2d');
const camera = { x: 0, y: 0, zoom: 1 };
const states = { duplicate: '重复路径', ambiguous: '有多个候选项', missing: '未找到目标' };
let graph;
let positions;
let selection;
let matches;
let screen;
let drag = null;
let fallback = 0;

function element(tag, value) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  return node;
}

function draw() {
  if (!positions) return;
  const { clientWidth: width, clientHeight: height } = ui.graph;
  if (width < 80 || height < 75) return;
  const density = Math.min(globalThis.devicePixelRatio || 1, 2);
  const w = Math.round(width * density);
  const h = Math.round(height * density);
  if (ui.graph.width !== w || ui.graph.height !== h) { ui.graph.width = w; ui.graph.height = h; }
  chart.setTransform(w / width, 0, 0, h / height, 0, 0);
  screen = artwork.draw(chart, width, height, graph, positions, { camera, selected: selection, matches });
}

function home() {
  camera.x = camera.y = 0;
  camera.zoom = 1;
  draw();
}

function load(files) {
  graph = library.graph(files);
  positions = artwork.arrange(graph);
  selection = graph.nodes.find((item) => item.incoming.length || item.outgoing.length)?.id ?? graph.nodes[0]?.id ?? null;
  ui.query.value = '';
  const isolated = graph.nodes.filter(({ incoming, outgoing }) => !incoming.length && !outgoing.length).length;
  const unread = graph.nodes.filter(({ incoming }) => !incoming.length).length;
  ui.summary.textContent = `${graph.nodes.length} 篇 · ${graph.edges.length} 组引用 · ${graph.issues.length} 项待核对`;
  ui['group-reading'].textContent = `${graph.groups} 个连通群 · ${isolated} 篇完全独立 · ${unread} 篇尚无入链`;
  ui.graph.setAttribute('aria-label', `${graph.nodes.length} 篇笔记的引用图。有 ${graph.groups} 个连通群。可通过右侧的笔记选择框切换。`);
  updateSearch();
  showNote();
  showIssues();
  home();
}

function updateSearch() {
  const query = ui.query.value.trim().normalize('NFC').toLowerCase();
  const list = graph.nodes.filter((item) => !query || [item.title, item.path, ...item.tags]
    .some((piece) => piece.normalize('NFC').toLowerCase().includes(query)));
  matches = query ? new Set(list.map((item) => item.id)) : null;
  const options = document.createDocumentFragment();
  if (!list.length) {
    const empty = element('option', '没有匹配笔记');
    empty.value = '';
    options.append(empty);
  } else {
    const blank = element('option', `选择笔记 · ${list.length} 篇`);
    blank.value = '';
    options.append(blank);
    for (const item of list) {
      const option = element('option', `${item.title} · ${item.path}`);
      option.value = item.id;
      options.append(option);
    }
  }
  ui.notes.replaceChildren(options);
  ui.notes.value = list.some((item) => item.id === selection) ? selection : '';
  ui.notes.disabled = list.length === 0;
  draw();
}

function choose(id) {
  if (!graph.exact.has(id)) return;
  selection = id;
  if (matches && !matches.has(id)) { ui.query.value = ''; updateSearch(); }
  ui.notes.value = id;
  showNote();
  draw();
}

function showNote() {
  const item = graph.exact.get(selection);
  ui['note-body'].hidden = !item;
  if (!item) return;
  ui['note-title'].textContent = item.title;
  ui['note-path'].textContent = item.path;
  ui['note-tags'].textContent = item.tags.length ? item.tags.map((tag) => `#${tag}`).join('  ') : '';
  const relation = document.createDocumentFragment();
  const links = [
    ...item.outgoing.map((edge) => [edge.to, '↗', '引往']),
    ...item.incoming.map((edge) => [edge.from, '↙', '来自']),
  ];
  for (const [id, arrow, direction] of links) {
    const item = graph.exact.get(id);
    const button = element('button', `${arrow} ${item.title}`);
    button.type = 'button';
    button.setAttribute('aria-label', `${direction}${item.title}，${item.path}`);
    button.addEventListener('click', () => choose(id));
    relation.append(button);
  }
  ui.related.replaceChildren(relation);
  const excerpt = Array.from(item.text).slice(0, 2000).join('');
  ui['excerpt-title'].textContent = excerpt.length < item.text.length ? '原文开头' : '原文预览';
  ui.excerpt.textContent = excerpt;
}

function showIssues() {
  const table = document.createDocumentFragment();
  const amount = graph.issues.length;
  ui['problem-count'].textContent = `${amount} 项`;
  ui['no-problems'].hidden = !!amount;
  ui.csv.disabled = !amount;
  ui.more.textContent = amount > 80 ? '显示前 80 项，CSV 保留全部。' : '';
  for (const issue of graph.issues.slice(0, 80)) {
    const row = element('tr');
    const rule = [states[issue.kind], issue.count > 1 ? `${issue.count} 次` : '', issue.matches.join('、')].filter(Boolean).join(' · ');
    row.append(element('td', issue.from), element('td', issue.target), element('td', rule));
    table.append(row);
  }
  ui['problem-rows'].replaceChildren(table);
}

async function addFiles(input) {
  const notes = Array.from(input).filter((file) => library.extension.test(file.name));
  const ticket = ++fallback;
  if (!notes.length) { ui.message.textContent = '没有读取到 Markdown 笔记。'; return; }
  if (notes.length > 160 || notes.some((file) => file.size > 256 * 1024) || notes.reduce((sum, file) => sum + file.size, 0) > 8 * 1024 * 1024) {
    ui.message.textContent = '一次最多打开 160 篇，单篇不超过 256 KB，总计不超过 8 MB。';
    return;
  }
  ui.message.textContent = '正在读取笔记。';
  const folder = notes[0].webkitRelativePath?.split('/')[0];
  const removeRoot = folder && notes.every((file) => file.webkitRelativePath?.startsWith(`${folder}/`));
  try {
    const files = await Promise.all(notes.map(async (file) => ({
      path: removeRoot ? file.webkitRelativePath.slice(folder.length + 1) : (file.webkitRelativePath || file.name),
      text: await file.text(),
    })));
    if (ticket !== fallback) return;
    load(files);
    ui.message.textContent = '';
  } catch {
    if (ticket === fallback) ui.message.textContent = '读取失败。请重新选择文件。';
  }
}

function zoom(scale) {
  camera.zoom = Math.max(0.4, Math.min(4.5, camera.zoom * scale));
  draw();
}

ui.graph.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || drag) return;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, panning: false };
  ui.graph.setPointerCapture(event.pointerId);
});
ui.graph.addEventListener('pointermove', (event) => {
  if (drag?.id !== event.pointerId) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  if (!drag.panning && Math.hypot(dx, dy) < 4) return;
  drag.panning = true;
  ui.graph.classList.add('dragging');
  camera.x += dx;
  camera.y += dy;
  drag.x = event.clientX;
  drag.y = event.clientY;
  draw();
});
ui.graph.addEventListener('pointerup', (event) => {
  if (drag?.id !== event.pointerId || drag.panning || !screen) return;
  const { top, left } = ui.graph.getBoundingClientRect();
  let hit = null;
  let maximum = 15;
  for (const [id, point] of screen.entries()) {
    const distance = Math.hypot(event.clientX - left - point.x, event.clientY - top - point.y);
    if (distance < maximum) { maximum = distance; hit = id; }
  }
  if (hit) choose(hit);
});
ui.graph.addEventListener('lostpointercapture', () => { drag = null; ui.graph.classList.remove('dragging'); });
ui.query.addEventListener('input', updateSearch);
ui.notes.addEventListener('change', () => choose(ui.notes.value));
ui.home.addEventListener('click', home);
ui.smaller.addEventListener('click', () => zoom(1 / 1.27));
ui.larger.addEventListener('click', () => zoom(1.27));
ui.example.addEventListener('click', () => { fallback++; ui.message.textContent = ''; load(globalThis.ConstellationSample); });
for (const input of [ui.files, ui.folder]) input.addEventListener('change', () => { void addFiles(input.files); input.value = ''; });
ui.csv.addEventListener('click', () => {
  const blob = new Blob([library.csv(graph.issues)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = element('a');
  link.download = '档案星图-引用核对.csv';
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1250);
});
new ResizeObserver(draw).observe(ui.graph);
load(globalThis.ConstellationSample);
