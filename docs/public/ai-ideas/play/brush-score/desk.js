'use strict';

const get = (id) => document.getElementById(id);
const editor = get('score');
const page = get('page');
const ctx = page.getContext('2d');
const cursor = get('cursor');
const replay = get('replay');
const locate = get('locate');
const status = get('status');
const files = get('file');

let picture;
let painter;
let count = 0;
let animation = 0;
let diagnostic;
let revision = 0;

const examples = Object.values(BrushExamples).map(({ title, words }) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = title;
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', () => load(words));
  get('examples').append(button);
  return { button, words };
});

function note(message, error = false) {
  status.textContent = message;
  status.classList.toggle('error', error);
}

function matching() {
  for (const { button, words } of examples) button.setAttribute('aria-pressed', String(words === editor.value));
}

function stop() {
  cancelAnimationFrame(animation);
  animation = 0;
  replay.textContent = '逐笔回放';
}

function show(value) {
  if (!picture) return;
  count = Math.min(picture.marks.length, Math.max(0, value));
  painter.show(count);
  cursor.value = count;
  cursor.setAttribute('aria-valuetext', `已画 ${count} 笔，共 ${picture.marks.length} 笔`);
  get('current').textContent = `${count} / ${picture.marks.length}`;
}

function run() {
  stop();
  try {
    const result = BrushScore.draw(editor.value);
    diagnostic = undefined;
    locate.hidden = true;
    editor.removeAttribute('aria-invalid');
    picture = result;
    painter = BrushPaint.create(ctx, result);
    cursor.max = Math.max(1, result.marks.length);
    for (const control of [cursor, replay, get('save-art')]) control.disabled = result.marks.length === 0;
    get('stats').textContent = `${result.marks.length.toLocaleString('zh-CN')} 笔 · ${result.steps.toLocaleString('zh-CN')} 步`;
    show(result.marks.length);
    note(result.marks.length ? '已画好。可逐笔回放。' : '这份画谱没有留下笔划。');
    page.setAttribute('aria-label', `当前画纸。共绘出了 ${result.marks.length} 笔。`);
  } catch (error) {
    diagnostic = error instanceof BrushScore.ScoreError ? error : undefined;
    locate.hidden = !diagnostic;
    editor.setAttribute('aria-invalid', 'true');
    const where = diagnostic ? `第 ${error.line} 行，第 ${error.column} 列。` : '';
    note(`${where}${error.message}${picture ? ' 已保留上一次成功的画纸。' : ''}`, true);
  }
  matching();
}

function load(words) {
  revision++;
  editor.value = words;
  editor.scrollTop = 0;
  run();
}

function play() {
  if (!picture || !picture.marks.length) return;
  if (animation) { stop(); return; }
  const length = picture.marks.length;
  const start = performance.now();
  const span = Math.max(1300, Math.min(7400, length * 17));
  const beginning = count < length ? count : 0;
  show(beginning);
  replay.textContent = '暂停';
  function step(now) {
    const next = Math.min(length, beginning + Math.floor((now - start) / span * length));
    if (next !== count) show(next);
    if (next >= length) stop();
    else animation = requestAnimationFrame(step);
  }
  animation = requestAnimationFrame(step);
}

function save(blob, file) {
  if (!blob) { note('导出失败。', true); return; }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = file;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

get('run').addEventListener('click', run);
locate.addEventListener('click', () => {
  if (!diagnostic) return;
  editor.focus();
  editor.setSelectionRange(diagnostic.start, diagnostic.end);
});
editor.addEventListener('input', () => {
  revision++;
  diagnostic = undefined;
  locate.hidden = true;
  editor.removeAttribute('aria-invalid');
  matching();
  note('画谱已修改。点「运行」更新画纸。');
});
editor.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); run(); }
});
cursor.addEventListener('input', () => { stop(); show(Number(cursor.value)); });
replay.addEventListener('click', play);
get('open').addEventListener('click', () => files.click());
files.addEventListener('change', async () => {
  const input = files.files[0];
  files.value = '';
  if (!input) return;
  const ticket = ++revision;
  if (input.size > 120000) { note('文本文件太大。画谱最多容纳 30,000 字符。', true); return; }
  try {
    const text = await input.text();
    if (ticket === revision) load(text);
  } catch { if (ticket === revision) note('无法读取这份文本。', true); }
});
get('save-score').addEventListener('click', () => save(new Blob([editor.value], { type: 'text/plain;charset=utf-8' }), '折枝画谱.txt'));
get('save-art').addEventListener('click', () => {
  if (!picture || !picture.marks.length) return;
  const output = document.createElement('canvas');
  output.width = 1800;
  output.height = 1580;
  const clear = get('transparent').checked ? null : BrushPaint.paper;
  const renderer = BrushPaint.create(output.getContext('2d'), picture, { clear });
  renderer.show(picture.marks.length);
  output.toBlob((blob) => save(blob, '折枝画谱.png'), 'image/png');
});
load(BrushExamples.seal.words);
