'use strict';

const { motifs, register, solid, stl } = PaperDies;
const { shade, displayPiece, ground, section } = ReliefView;
const get = (id) => document.getElementById(id);
const viewer = get('model');
const ink = viewer.getContext('2d');
const motif = get('motif');
const yaw = get('yaw');
const tilt = get('tilt');
const buttons = [...document.querySelectorAll('[data-view]')];
let renderMode = 'pair';
let previousSettings = '';
let meshes = {};
let drag = null;
let requested = false;

const getConfig = () => ({ motif: Number(motif.value), height: Number(get('height').value), slack: Number(get('slack').value) });

motifs.forEach((art, i) => {
  const option = document.createElement('option');
  option.value = String(i);
  option.textContent = art.name;
  motif.append(option);
});

function canvasTitle(value, x, y) {
  ink.font = '20px "Microsoft YaHei", sans-serif';
  ink.textAlign = 'center';
  ink.fillStyle = '#355c51';
  ink.fillText(value, x, y);
}

function paint() {
  requested = false;
  const config = getConfig();
  const width = viewer.width;
  const height = viewer.height;
  if (renderMode === 'cut') {
    section(ink, width, height, config, get('slice').value === 'pin' ? register[0].y : 0);
    return;
  }
  const key = `${config.motif}/${config.height}/${config.slack}`;
  if (key !== previousSettings) {
    meshes = {};
    previousSettings = key;
  }
  const sample = (part) => (meshes[part] ??= shade(solid(config, part, 66), part));
  const front = Number(yaw.value);
  const elevation = Number(tilt.value);
  ground(ink, width, height);
  if (renderMode === 'pair') {
    const half = width / 2;
    const area = { x: 0, y: 14, width: half, height: height - 105 };
    displayPiece(ink, area, sample('male'), front, elevation);
    displayPiece(ink, { ...area, x: half }, sample('female'), front, elevation);
    canvasTitle('凸模', half * .5, height * .91);
    canvasTitle('凹模 · 打印面朝上', half * 1.5, height * .91);
  } else {
    displayPiece(ink, { x: 48, y: 0, width: width - 96, height: height - 76 }, sample(renderMode), front, elevation);
    canvasTitle(renderMode === 'male' ? '凸模' : '凹模 · 打印面朝上', width / 2, height * .93);
  }
}

function queue() {
  if (requested) return;
  requested = true;
  requestAnimationFrame(paint);
}

function updateSettings() {
  const config = getConfig();
  get('height-value').textContent = `${config.height.toFixed(2)} mm`;
  get('slack-value').textContent = `${config.slack.toFixed(2)} mm`;
  const view = { pair: '凸模与凹模', male: '凸模', female: '凹模', cut: '对合剖面' }[renderMode];
  viewer.setAttribute('aria-label', `${motifs[config.motif].name}的${view}`);
  queue();
}

function switchTo(mode) {
  renderMode = mode;
  const cut = mode === 'cut';
  get('slice-row').hidden = !cut;
  get('orientation').hidden = cut;
  get('hint').textContent = cut ? '切换剖切位置，查看凹槽或定位销。' : '拖动画面，转动模具。';
  viewer.classList.toggle('cut', cut);
  for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.view === mode));
  updateSettings();
}

function exportPart(kind) {
  const config = getConfig();
  const title = kind === 'male' ? '凸模' : '凹模';
  const design = motifs[config.motif];
  const status = get('status');
  const button = get(kind);
  status.textContent = `正在生成${title}。`;
  button.disabled = true;
  setTimeout(() => {
    try {
      const variant = `${design.id}-${config.height.toFixed(2)}-${config.slack.toFixed(2)}`;
      const mesh = solid(config, kind);
      const bytes = stl(mesh, `${variant} ${kind}`);
      const address = URL.createObjectURL(new Blob([bytes], { type: 'model/stl' }));
      const link = document.createElement('a');
      link.href = address;
      link.download = `${variant}-${kind}.stl`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(address), 1500);
      status.textContent = `已导出「${design.name}」${title}。`;
    } catch {
      status.textContent = `${title}导出失败。`;
    } finally {
      button.disabled = false;
    }
  }, 35);
}

viewer.addEventListener('pointerdown', (event) => {
  if (renderMode === 'cut' || event.button !== 0 || !event.isPrimary) return;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw: Number(yaw.value), tilt: Number(tilt.value) };
  viewer.setPointerCapture(event.pointerId);
  viewer.classList.add('drag');
});
viewer.addEventListener('pointermove', (event) => {
  if (event.pointerId !== drag?.id) return;
  const angle = drag.yaw + (event.clientX - drag.x) * .62;
  yaw.value = String(Math.round(((angle + 180) % 360 + 360) % 360 - 180));
  tilt.value = String(Math.round(drag.tilt - (event.clientY - drag.y) * .35));
  queue();
});
function release(event) {
  if (event.pointerId !== drag?.id) return;
  drag = null;
  viewer.classList.remove('drag');
}
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) viewer.addEventListener(name, release);
for (const id of ['height', 'slack']) get(id).addEventListener('input', updateSettings);
for (const id of ['motif', 'slice']) get(id).addEventListener('change', updateSettings);
for (const slider of [yaw, tilt]) slider.addEventListener('input', queue);
for (const button of buttons) button.addEventListener('click', () => switchTo(button.dataset.view));
for (const kind of ['male', 'female']) get(kind).addEventListener('click', () => exportPart(kind));
get('reset-view').addEventListener('click', () => { yaw.value = '-24'; tilt.value = '58'; queue(); });
updateSettings();
