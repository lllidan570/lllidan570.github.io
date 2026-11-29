'use strict';

const binder = globalThis.OneCutZine;
const painter = globalThis.OneCutPaint;
const find = (id) => document.getElementById(id);
const ui = Object.fromEntries(['sheet', 'guides', 'pdf', 'warning', 'pages', 'title', 'body', 'icon', 'reset'].map((id) => [id, find(id)]));
const preview = ui.sheet.getContext('2d');
const storageKey = 'one-cut-zine-v1';
const starter = () => binder.templates.map((entry) => ({ ...entry }));
let book = restore();
let current = 0;
let invalid = new Set();
let exporting = false;
const dpi = 300;

function restore() {
  try {
    const pages = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(pages) && pages.length === 8 && pages.every((page) => page && typeof page.title === 'string' &&
        page.title.length <= 44 && typeof page.body === 'string' && page.body.length <= 140 && Object.hasOwn(binder.icons, page.icon))) return pages;
  } catch { /* Browser storage is optional. */ }
  return starter();
}

function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(book)); } catch { /* Browser storage is optional. */ }
}

for (const [value, name] of Object.entries(binder.icons)) {
  const option = document.createElement('option');
  option.value = value;
  option.textContent = name;
  ui.icon.append(option);
}

const buttons = book.map((_, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = index === 0 ? '封面' : index === 7 ? '封底' : `第 ${index + 1} 页`;
  button.addEventListener('click', () => { current = index; fields(); draw(); });
  ui.pages.append(button);
  return button;
});

function fields() {
  ui.title.value = book[current].title;
  ui.body.value = book[current].body;
  ui.icon.value = book[current].icon;
  buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === current)));
}

function draw() {
  ui.sheet.width = binder.sheet.width * 4;
  ui.sheet.height = binder.sheet.height * 4;
  preview.setTransform(4, 0, 0, 4, 0, 0);
  invalid = painter.compose(preview, book, { guides: ui.guides.checked, active: current + 1 });
  const overflow = [...invalid].sort((a, b) => a - b);
  ui.warning.textContent = overflow.length ? `第 ${overflow.join('、')} 页内容过长。删减文字后可以导出。` : '';
  ui.pdf.disabled = exporting || Boolean(invalid.size);
}

function edit() {
  book[current] = { title: ui.title.value, body: ui.body.value, icon: ui.icon.value };
  save();
  draw();
}

function download(bytes, name) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1250);
}

function exportPdf() {
  if (invalid.size || exporting) return;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(binder.sheet.width * dpi / 25.4);
  canvas.height = Math.round(binder.sheet.height * dpi / 25.4);
  const paper = canvas.getContext('2d');
  paper.scale(canvas.width / binder.sheet.width, canvas.height / binder.sheet.height);
  if (painter.compose(paper, book, { guides: ui.guides.checked }).size) {
    ui.warning.textContent = '印刷版有文字超出版心，请缩短后再导出。';
    return;
  }
  const cleaned = book[0].title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '').trim() || '未命名';
  exporting = ui.pdf.disabled = true;
  canvas.toBlob(async (blob) => {
    try {
      if (!blob) throw new Error('JPEG export failed');
      const sheet = binder.pdfImage(new Uint8Array(await blob.arrayBuffer()), canvas.width, canvas.height);
      download(sheet, `一刀小志-${cleaned}.pdf`);
    } catch {
      ui.warning.textContent = '未能导出 PDF，请再试一次。';
    } finally {
      exporting = false;
      ui.pdf.disabled = Boolean(invalid.size);
    }
  }, 'image/jpeg', 0.97);
}

ui.pdf.addEventListener('click', exportPdf);
ui.guides.addEventListener('change', draw);
for (const field of [ui.title, ui.body]) {
  field.addEventListener('input', (event) => { if (!event.isComposing) edit(); });
  field.addEventListener('compositionend', edit);
}
ui.icon.addEventListener('change', edit);
ui.reset.addEventListener('click', () => { book = starter(); current = 0; save(); fields(); draw(); });
fields();
draw();
