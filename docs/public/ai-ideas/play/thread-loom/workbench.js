'use strict';

const L = ThreadLoom;
const Paint = ThreadPaint;
const get = (id) => document.getElementById(id);
const canvas = get('panel');
const view = canvas.getContext('2d');
const stepInput = get('step');
const tone = get('tone');
const pinsInput = get('pins');
const budgetInput = get('budget');
const diameterInput = get('width');
const solve = get('solve');
const cancel = get('cancel');
const progress = get('progress');
const fileInput = get('file');
const status = get('status');
const nextPaint = () => new Promise((resolve) => requestAnimationFrame(resolve));

let revision = 0;
let picture = null;
let pictureName = '渡鸦';
let current = null;
let step = 0;
let source = false;

function makeCanvas(width, height) {
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  return element;
}

function state() {
  return { pins: Number(pinsInput.value), budget: budgetInput.valueAsNumber, contrast: Number(tone.value) / 100 };
}

function diameter() {
  return diameterInput.validity.valid ? diameterInput.valueAsNumber : null;
}

function render() {
  if (!current) return;
  const { trail, pins, cropped, lengths } = current;
  const limit = trail.length - 1;
  const from = trail[step];
  const to = step < limit ? trail[step + 1] : undefined;
  const gauge = diameter();
  const rim = to !== undefined && L.shorterGap(from, to, pins) === 1;
  get('art').setAttribute('aria-pressed', String(!source));
  get('sample').setAttribute('aria-pressed', String(source));
  const control = !source && limit > 0;
  stepInput.disabled = !control;
  stepInput.max = limit;
  stepInput.value = step;
  stepInput.setAttribute('aria-valuetext', `已绕 ${step} 段，共 ${limit} 段`);
  get('prev').disabled = !control || step === 0;
  get('next').disabled = !control || step === limit;
  get('start').disabled = !control || step === 0;
  get('save-route').disabled = !gauge || !limit;
  get('save-template').disabled = !gauge;
  get('save-art').disabled = !limit;
  const estimated = gauge ? (lengths[limit] * gauge / 1000).toFixed(1) : '';
  const soFar = gauge ? (lengths[step] * gauge / 1000).toFixed(1) : '';
  get('subject').textContent = current.title;
  get('readout').textContent = `${pins} 个钉位 · ${limit.toLocaleString('zh-CN')} 段`;
  get('from').textContent = from + 1;
  get('to').textContent = to === undefined ? '—' : to + 1;
  get('via').textContent = to === undefined ? '已到末段' : rim ? '沿框到' : '下一钉';
  get('stitches').textContent = `${step} / ${limit}`;
  get('spend').textContent = gauge ? `已用约 ${soFar} 米 / 全程约 ${estimated} 米。按钉位间的直线距离估算。` : '请输入 90 至 180 mm 的圆框直径，才可估算用线。';
  Paint.panel(view, cropped, trail, pins, step, L.DEFAULT.alpha, { source, marker: !source && step < limit });
  canvas.setAttribute('aria-label', source ? `${current.title}的灰度目标图` : `${current.title}的绕线图。现在在 ${from + 1} 号钉，已绕 ${step} 段。`);
}

function busy(working) {
  for (const input of [pinsInput, budgetInput, tone, solve]) input.disabled = working;
  cancel.hidden = !working;
  progress.hidden = !working;
}

async function make(job = ++revision) {
  if (job !== revision || !picture || !budgetInput.validity.valid) return;
  const { pins, budget, contrast } = state();
  const title = pictureName;
  const cropped = makeCanvas(L.size, L.size);
  const context = cropped.getContext('2d', { willReadFrequently: true });
  const pixels = Paint.sample(context, picture);
  const target = L.targetFromPixels(pixels, contrast);
  const visual = context.createImageData(L.size, L.size);
  for (let i = 0; i < target.length; i++) {
    const light = Math.round(255 * (1 - target[i]));
    visual.data[i * 4] = visual.data[i * 4 + 1] = visual.data[i * 4 + 2] = light;
    visual.data[i * 4 + 3] = 255;
  }
  context.putImageData(visual, 0, 0);
  status.textContent = '正在从 1 号钉开始排线…';
  progress.value = 0;
  busy(true);
  await nextPaint();
  if (job !== revision) return;
  const loom = L.create(target, pins);
  let added = 0;
  while (added < budget && !loom.finished) {
    added = loom.advance(Math.min(budget - added, 55));
    progress.value = added / budget;
    await nextPaint();
    if (job !== revision) return;
  }
  current = { trail: loom.trail, lengths: L.lengthProfile(loom.trail, pins, 1), cropped, pins, title };
  step = added;
  source = false;
  status.textContent = added ? `已排 ${added.toLocaleString('zh-CN')} 段。拖动下方滑杆看成形过程。` : '这张底图的对比度太低，当前没有能改善画面的线段。';
  busy(false);
  render();
}

async function load(creator, title) {
  const job = ++revision;
  busy(false);
  status.textContent = '正在打开底图…';
  try {
    const image = await creator();
    if (job !== revision) { image.close?.(); return; }
    picture?.close?.();
    picture = image;
    pictureName = title;
    if (budgetInput.validity.valid) await make(job);
    else status.textContent = '底图已打开。先填入有效的线段上限，再排线。';
  } catch {
    if (job !== revision) return;
    busy(false);
    status.textContent = '没有读到底图。请选择 PNG、JPEG 或 WebP 图片。';
  }
}

function raven() {
  load(async () => {
    const image = new Image();
    image.src = 'raven.png';
    await image.decode();
    return image;
  }, '渡鸦');
}

function changeStep(desired) {
  if (!current) return;
  step = Math.min(current.trail.length - 1, Math.max(0, desired));
  render();
}

function download(blob, file) {
  if (!blob) { status.textContent = '导出失败，请重试。'; return; }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = file;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function edited() {
  get('tone-value').textContent = `${tone.value}%`;
  solve.disabled = !budgetInput.validity.valid;
  if (current) status.textContent = '参数已更改。点「排线」应用。';
}

get('choose').addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => {
  const file = fileInput.files[0];
  fileInput.value = '';
  if (file) load(() => createImageBitmap(file), file.name.replace(/\.[^.]+$/u, '').slice(0, 110) || '我的线画');
});
get('raven').addEventListener('click', raven);
solve.addEventListener('click', () => make());
cancel.addEventListener('click', () => { revision++; busy(false); status.textContent = '已取消本次排线。'; });
for (const input of [tone, pinsInput, budgetInput]) input.addEventListener('input', edited);
diameterInput.addEventListener('input', render);
get('art').addEventListener('click', () => { source = false; render(); });
get('sample').addEventListener('click', () => { source = true; render(); });
stepInput.addEventListener('input', () => changeStep(Number(stepInput.value)));
get('prev').addEventListener('click', () => changeStep(step - 1));
get('next').addEventListener('click', () => changeStep(step + 1));
get('start').addEventListener('click', () => changeStep(0));
get('save-route').addEventListener('click', () => {
  if (!current || diameter() === null) return;
  download(new Blob([L.routeCSV(current.trail, current.pins, diameter())], { type: 'text/csv;charset=utf-8' }), `${current.title}-绕线.csv`);
});
get('save-template').addEventListener('click', () => {
  const gauge = diameter();
  if (!current || gauge === null) return;
  const { pins } = current;
  const page = makeCanvas(Paint.WIDTH, Paint.HEIGHT);
  Paint.template(page.getContext('2d'), pins, gauge);
  page.toBlob(async (blob) => {
    try {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const pdf = OneCutZine.pdfImage(bytes, Paint.WIDTH, Paint.HEIGHT, Paint.paper);
      download(new Blob([pdf], { type: 'application/pdf' }), `钉位-${pins}钉-${gauge}mm.pdf`);
    } catch { status.textContent = '没有生成钉位 PDF，请重试。'; }
  }, 'image/jpeg', .97);
});
get('save-art').addEventListener('click', () => {
  if (!current) return;
  const { trail, pins, cropped, title } = current;
  const final = makeCanvas(1100, 1100);
  Paint.panel(final.getContext('2d'), cropped, trail, pins, trail.length - 1, L.DEFAULT.alpha);
  final.toBlob((blob) => download(blob, `${title}-线画.png`), 'image/png');
});
raven();
