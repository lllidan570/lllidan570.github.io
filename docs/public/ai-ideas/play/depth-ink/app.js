'use strict';

const depthInk = globalThis.DepthInk;
const get = (id) => document.getElementById(id);
const ui = Object.fromEntries(['plate', 'reveal', 'export', 'word-box', 'words', 'scheme', 'gap', 'gap-value', 'amount', 'amount-value', 'reroll'].map((id) => [id, get(id)]));
const width = 440;
const height = 245;
const seedBook = document.createElement('canvas');
seedBook.width = width;
seedBook.height = height;
const depthContext = seedBook.getContext('2d', { willReadFrequently: true });
const sample = document.createElement('canvas');
sample.width = ui.plate.width = width;
sample.height = ui.plate.height = height + 31;
const motifs = Array.from(document.querySelectorAll('[data-motif]'));
const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
let motif = 'text';
let seed = 8701;

function markers(context, gap) {
  context.fillStyle = '#eee5cb';
  context.fillRect(0, height, width, 31);
  context.fillStyle = '#2d4337';
  for (const offset of [-gap / 2, gap / 2]) {
    context.beginPath();
    context.arc(width / 2 + offset, height + 15, 3.15, 0, Math.PI * 2);
    context.fill();
  }
}

function draw() {
  const value = ui.words.value;
  const characters = segmenter ? Array.from(segmenter.segment(value), ({ segment }) => segment) : Array.from(value);
  if (characters.length > 5) ui.words.value = characters.slice(0, 5).join('');
  const word = ui.words.value.trim() || '听雨';
  const far = Number(ui.gap.value);
  const amount = Number(ui.amount.value);
  const depth = depthInk.mask(depthContext, width, height, word, motif);
  const base = sample.getContext('2d');
  const pixels = base.createImageData(width, height);
  pixels.data.set(depthInk.pixels({ depth, width, height, far, amount, seed, scheme: ui.scheme.value }));
  base.putImageData(pixels, 0, 0);
  markers(base, far);
  const show = ui.plate.getContext('2d');
  show.drawImage(ui.reveal.checked ? seedBook : sample, 0, 0);
  if (ui.reveal.checked) markers(show, far);
  ui.plate.setAttribute('aria-label', ui.reveal.checked ? `深度图，隐藏内容为${motif === 'moon' ? '月牙' : word}。` : '随机点立体图，下方有两颗辅助对焦的圆点。');
  ui['gap-value'].value = `${far} 点`;
  ui['amount-value'].value = amount.toFixed(2);
}

for (const button of motifs) button.addEventListener('click', () => {
  motif = button.dataset.motif;
  ui['word-box'].hidden = motif !== 'text';
  motifs.forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
  draw();
});
for (const input of [ui.gap, ui.amount, ui.words]) input.addEventListener('input', (event) => { if (!event.isComposing) draw(); });
ui.words.addEventListener('compositionend', draw);
ui.scheme.addEventListener('change', draw);
ui.reveal.addEventListener('change', draw);
ui.reroll.addEventListener('click', () => { seed = Math.floor(Math.random() * 100_000_000); draw(); });
ui.export.addEventListener('click', () => {
  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = sample.width * 3;
  exportCanvas.height = sample.height * 3;
  const context = exportCanvas.getContext('2d');
  context.imageSmoothingEnabled = false;
  context.drawImage(sample, 0, 0, exportCanvas.width, exportCanvas.height);
  exportCanvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = '目光背后的纸.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
});
draw();
