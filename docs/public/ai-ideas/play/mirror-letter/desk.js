'use strict';

const { sheet, target, standard, warp, preview } = MirrorLetter;
const { defaultSource, design, cylinder } = LetterPaint;
const get = (id) => document.getElementById(id);
const paper = get('paper');
const mirror = get('mirror');
const diameter = get('diameter');
const sway = get('sway');
const lift = get('lift');
const chooser = get('file');
const make = (width, height) => Object.assign(document.createElement('canvas'), { width, height });
const input = make(target.width, target.height);
const inputInk = input.getContext('2d', { willReadFrequently: true });
const folded = make(paper.width, paper.height);
const foldedInk = folded.getContext('2d');
const glass = make(target.width, target.height);
const glassInk = glass.getContext('2d');
let ready = false;
let paperImage;
let redrawSheet = true;
let reading = 0;

const settings = () => ({ ...standard, radius: Number(diameter.value) / 2 });

function remap(source, canvas, ctx, config) {
  const sheetData = ctx.createImageData(canvas.width, canvas.height);
  warp(source, sheetData, config);
  ctx.putImageData(sheetData, 0, 0);
  return sheetData;
}

function request(changed = false) {
  redrawSheet ||= changed;
  if (!ready) { ready = true; requestAnimationFrame(paint); }
}

function paint() {
  ready = false;
  const config = settings();
  if (redrawSheet) {
    const art = inputInk.getImageData(0, 0, input.width, input.height);
    paperImage = remap(art, folded, foldedInk, config);
    design(paper.getContext('2d'), folded, config);
    redrawSheet = false;
  }
  const result = glassInk.createImageData(glass.width, glass.height);
  preview(paperImage, result, config, Number(sway.value), Number(lift.value));
  glassInk.putImageData(result, 0, 0);
  cylinder(mirror.getContext('2d'), glass, 0, 0, mirror.width, mirror.height);
  get('diameter-value').textContent = `${diameter.value} mm`;
  get('sway-value').textContent = `${sway.value} mm`;
  get('lift-value').textContent = `${lift.value} mm`;
}

function fitPicture(bitmap) {
  const scale = Math.min(input.width / bitmap.width, input.height / bitmap.height);
  const w = scale * bitmap.width;
  const h = scale * bitmap.height;
  inputInk.clearRect(0, 0, input.width, input.height);
  inputInk.drawImage(bitmap, (input.width - w) / 2, (input.height - h) / 2, w, h);
  request(true);
}

function align() {
  sway.value = '0';
  lift.value = '0';
  request();
}

function restore() {
  reading++;
  diameter.value = '54';
  defaultSource(inputInk);
  align();
  request(true);
}

async function exportSheet() {
  const config = settings();
  const source = inputInk.getImageData(0, 0, input.width, input.height);
  const button = get('export');
  const status = get('status');
  button.disabled = true;
  status.textContent = '正在制作 A4 图纸。';
  try {
    const scale = 8;
    const shape = make(sheet.width * scale, sheet.height * scale);
    const report = make(shape.width, shape.height);
    remap(source, shape, shape.getContext('2d'), config);
    design(report.getContext('2d'), shape, config);
    const data = await new Promise((resolve) => report.toBlob(resolve, 'image/jpeg', .95));
    if (!data) throw new Error('Canvas encoding failed');
    const jpeg = new Uint8Array(await data.arrayBuffer());
    const bytes = OneCutZine.pdfImage(jpeg, report.width, report.height, sheet);
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `镜筒回信-A4-直径${config.radius * 2}mm.pdf`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    status.textContent = 'A4 图纸已导出。请按实际大小打印。';
  } catch {
    status.textContent = '当前图纸导出失败。';
  } finally {
    button.disabled = false;
  }
}

diameter.addEventListener('input', () => request(true));
for (const slider of [sway, lift]) slider.addEventListener('input', () => request());
get('upload').addEventListener('click', () => chooser.click());
chooser.addEventListener('change', async () => {
  const file = chooser.files[0];
  chooser.value = '';
  if (!file) return;
  const version = ++reading;
  try {
    const bitmap = await createImageBitmap(file);
    if (version === reading) {
      fitPicture(bitmap);
      align();
      get('status').textContent = '图片已放到纸上。';
    }
    bitmap.close();
  } catch {
    if (version === reading) get('status').textContent = '读不到这张图。可试试 PNG 或 JPEG。';
  }
});
get('reset').addEventListener('click', () => { restore(); get('status').textContent = ''; });
get('align').addEventListener('click', align);
get('export').addEventListener('click', exportSheet);
restore();
