'use strict';

const { groups, order, samples, frequency, grid, grainBed, settle } = SandModes;
const { draw } = SandPlate;
const get = (id) => document.getElementById(id);
const canvas = get('plate');
const ctx = canvas.getContext('2d');
const select = get('sums');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let total = samples[0].sum;
let weights = [...samples[0].weights];
let selected = 0;
let field;
let refreshField = true;
let seed = 416;
let grains;
let mode = 'sand';
let settling = 0;
let scheduled = false;
let audio;
let note;

function element(tag, value) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  return node;
}

for (const sum of order) {
  const count = groups.get(sum).length;
  const option = element('option', `${frequency(sum).toFixed(1)} Hz · ${count} 种振型`);
  option.value = String(sum);
  select.append(option);
}

function makeSample(sample, i) {
  const button = element('button');
  button.type = 'button';
  button.setAttribute('aria-pressed', String(i === selected));
  const thumbnail = element('canvas');
  thumbnail.width = 226;
  thumbnail.height = 226;
  thumbnail.setAttribute('aria-hidden', 'true');
  const picture = grid(sample.sum, sample.weights, 96);
  const miniature = grainBed(6800, 1138 + i);
  settle(miniature, picture, 88);
  draw(thumbnail.getContext('2d'), { x: 0, y: 0, edge: thumbnail.width }, picture, miniature);
  button.append(thumbnail, element('strong', sample.name), element('small', `${frequency(sample.sum).toFixed(1)} Hz`));
  button.addEventListener('click', () => applyGroup(sample.sum, sample.weights, i));
  get('samples').append(button);
  return button;
}

function updateSampleButtons() {
  sampleButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === selected)));
}

function rebuildWeights() {
  const holder = get('weights');
  const sliders = groups.get(total).map(({ m, n }, i) => {
    const label = element('label');
    label.className = 'weight';
    const name = element('span', `(${m},${n})`);
    const slider = element('input');
    slider.type = 'range';
    slider.min = '-1';
    slider.max = '1';
    slider.step = '.01';
    slider.value = String(weights[i]);
    slider.setAttribute('aria-label', `振型 ${m}, ${n} 的比重`);
    const value = element('output', weights[i].toFixed(2));
    slider.addEventListener('input', () => {
      weights[i] = Number(slider.value);
      value.textContent = weights[i].toFixed(2);
      selected = -1;
      updateSampleButtons();
      get('message').textContent = '';
      refreshField = true;
      settling = 93;
      render();
    });
    label.append(name, slider, value);
    return label;
  });
  holder.replaceChildren(...sliders);
}

function applyGroup(sum, combination, sampleIndex = -1) {
  total = sum;
  weights = [...combination];
  selected = sampleIndex;
  select.value = String(total);
  const hz = frequency(total).toFixed(1);
  get('frequency').textContent = hz;
  get('message').textContent = sampleIndex === -1 ? '' : `已选「${samples[sampleIndex].name}」，${hz} Hz。`;
  updateSampleButtons();
  rebuildWeights();
  refreshField = true;
  reseed();
}

function fieldNow() {
  if (refreshField) {
    field = grid(total, weights);
    refreshField = false;
    if (!field.peak) get('message').textContent = '所有振型比重均为零。调高或调低任一滑杆，纹样就会回来。';
  }
  return field;
}

function render() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    const shape = fieldNow();
    if (mode === 'sand' && settling > 0 && shape.peak) {
      const turns = Math.min(settling, reduceMotion.matches ? settling : 2);
      settle(grains, shape, turns);
      settling -= turns;
    }
    draw(ctx, { x: 0, y: 0, edge: canvas.width }, shape, grains, mode);
    if (mode === 'sand' && settling > 0 && shape.peak) render();
  });
}

function reseed() {
  grains = grainBed(7100, ++seed);
  settling = 93;
  render();
}

function selectView(next) {
  mode = next;
  get('sand-view').setAttribute('aria-pressed', String(mode === 'sand'));
  get('amplitude-view').setAttribute('aria-pressed', String(mode !== 'sand'));
  canvas.setAttribute('aria-label', mode === 'sand' ? '砂粒在方膜上聚拢成驻波节点纹样' : '方膜振幅以暖、冷两色显示，深色处为节点');
  render();
}

async function listen() {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    await audio.resume();
  } catch {
    get('message').textContent = '当前浏览器无法播放纯音。';
    return;
  }
  const at = audio.currentTime;
  if (note && note.end > at) {
    note.gain.gain.cancelScheduledValues(at);
    note.gain.gain.setTargetAtTime(.0001, at, .019);
  }
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(frequency(total), at);
  gain.gain.setValueAtTime(.0001, at);
  gain.gain.exponentialRampToValueAtTime(.112, at + .075);
  gain.gain.setValueAtTime(.112, at + .38);
  gain.gain.exponentialRampToValueAtTime(.0001, at + 1.08);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(at);
  oscillator.stop(at + 1.1);
  note = { gain, end: at + 1.1 };
  get('message').textContent = `正在试听 ${frequency(total).toFixed(1)} Hz 纯音。`;
}

function exportPattern() {
  const poster = element('canvas');
  poster.width = 1260;
  poster.height = 1400;
  const ink = poster.getContext('2d');
  ink.fillStyle = '#eee8d8';
  ink.fillRect(0, 0, poster.width, poster.height);
  ink.fillStyle = '#1d3942';
  ink.font = '58px "Microsoft YaHei", sans-serif';
  ink.fillText('砂谱', 67, 105);
  ink.font = '25px Consolas, monospace';
  ink.textAlign = 'right';
  ink.fillText(`${frequency(total).toFixed(2)} Hz`, 1193, 101);
  const shape = fieldNow();
  const proof = grains.slice();
  settle(proof, shape, settling);
  draw(ink, { x: 67, y: 130, edge: 1126 }, shape, proof, mode);
  ink.textAlign = 'left';
  ink.fillStyle = '#436064';
  ink.font = '26px "Microsoft YaHei", sans-serif';
  ink.fillText(mode === 'sand' ? '固定边界方膜 · 节点砂图' : '固定边界方膜 · 正负振幅', 67, 1313);
  const formula = groups.get(total).map(({ m, n }, i) => `(${m}, ${n})  ${weights[i].toFixed(2)}`).join('   ·   ');
  ink.font = '23px Consolas, monospace';
  ink.fillText(formula, 67, 1354, 1126);
  const filename = `砂谱-${frequency(total).toFixed(1)}Hz-${mode === 'sand' ? '砂图' : '振幅'}.png`;
  poster.toBlob((blob) => {
    if (!blob) {
      get('message').textContent = '图样保存失败。';
      return;
    }
    const address = URL.createObjectURL(blob);
    const link = element('a');
    link.href = address;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(address), 1000);
    get('message').textContent = '图样已导出为 PNG。';
  });
}

const sampleButtons = samples.map(makeSample);
select.addEventListener('change', () => {
  const amount = Number(select.value);
  applyGroup(amount, groups.get(amount).map((_, i) => i === 0 ? 1 : 0));
});
get('listen').addEventListener('click', listen);
get('pour').addEventListener('click', () => { selectView('sand'); reseed(); });
get('export').addEventListener('click', exportPattern);
get('sand-view').addEventListener('click', () => selectView('sand'));
get('amplitude-view').addEventListener('click', () => selectView('field'));
applyGroup(total, weights, selected);
