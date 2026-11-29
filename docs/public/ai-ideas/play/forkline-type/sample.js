'use strict';

const get = (id) => document.getElementById(id);
const input = get('copy');
const weight = get('weight');
const slant = get('slant');
const samples = ['07:42 → B2', 'NORTH / LOOP', 'GATE 03 ←', 'FIELD 8\n60%'];

function update() {
  const content = input.value;
  get('display').textContent = content.trim() ? content : ' ';
  const w = Number(weight.value);
  const tilt = Number(slant.value);
  document.documentElement.style.setProperty('--weight', String(w));
  document.documentElement.style.setProperty('--slant', String(-tilt));
  get('plate-info').textContent = `wght ${w} / slnt ${tilt ? '−' : ''}${tilt}°`;
  get('weight-value').textContent = String(w);
  get('slant-value').textContent = `${tilt}°`;
}

for (const sample of samples) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = sample.replace('\n', ' / ');
  button.addEventListener('click', () => { input.value = sample; update(); });
  get('examples').append(button);
}

for (const symbol of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:.,!?+-=/\\()_&%→←↑↓') {
  const glyph = document.createElement('span');
  glyph.textContent = symbol;
  get('alphabet').append(glyph);
}

function theme(light) {
  document.body.classList.toggle('light', light);
  get('light').setAttribute('aria-pressed', String(light));
}

for (const control of [input, weight, slant]) control.addEventListener('input', update);
get('light').addEventListener('click', () => theme(!document.body.classList.contains('light')));
get('reset').addEventListener('click', () => {
  input.value = samples[0];
  weight.value = '620';
  slant.value = '7';
  theme(false);
  update();
});

async function loadFont() {
  try {
    const bytes = Uint8Array.from(atob(ForklineFont), (character) => character.charCodeAt(0));
    const face = new FontFace('Forkline Preview', bytes.buffer, { weight: '280 760' });
    document.fonts.add(await face.load());
  } catch {
    get('status').textContent = '当前浏览器未能加载试字字体。可下载 TTF 文件查看。';
  }
}

update();
loadFont();
