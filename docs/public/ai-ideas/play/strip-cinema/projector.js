'use strict';

const { WIDTH, HEIGHT, SLIT, COUNT, MM_PER_PIXEL, encode, maskSpans, frameAt, mod } = StripCinema;
const get = (id) => document.getElementById(id);
const stage = get('stage');
const screen = stage.getContext('2d');
const position = get('phase');
const play = get('play');
const tempo = get('tempo');
const status = get('status');
const files = get('files');
const project = get('project');
const views = [...document.querySelectorAll('[data-view]')];
const ordered = new Intl.Collator('zh-CN', { numeric: true });

function canvas(width = WIDTH, height = HEIGHT) {
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  return element;
}

const capture = canvas();
const camera = capture.getContext('2d', { willReadFrequently: true });
const film = canvas();
const composite = film.getContext('2d');

let name = '鲸过舷窗';
let frames = [];
let frameButtons = [];
let view = 'mask';
let phase = 0;
let animation = 0;
let request = 0;

function drawMask(ctx, phaseOffset, paint, width = WIDTH) {
  ctx.fillStyle = paint;
  for (const [left, size] of maskSpans(width, SLIT, frames.length, phaseOffset)) ctx.fillRect(left, 0, size, HEIGHT);
}

function render() {
  const index = frameAt(phase, frames.length);
  if (view === 'frame') screen.putImageData(frames[index], 0, 0);
  else {
    screen.drawImage(film, 0, 0);
    if (view === 'mask') drawMask(screen, phase, '#0a191c');
  }
  position.value = phase;
  const distance = `${(phase * MM_PER_PIXEL).toFixed(1)} mm`;
  position.setAttribute('aria-valuetext', `${distance}，第 ${index + 1} 帧`);
  get('distance').textContent = distance;
  get('frame-count').textContent = view === 'mixed' ? `${frames.length} 帧交错在底图上` : `${index + 1} / ${frames.length} 帧`;
  stage.setAttribute('aria-label', view === 'mixed' ? `${name}，未加遮片的交错底图` : `${name}，${view === 'mask' ? '遮片显示' : '单帧原画'}第 ${index + 1} 帧`);
  frameButtons.forEach((item, i) => item.setAttribute('aria-pressed', String(i === index && view !== 'mixed')));
}

function stop() {
  cancelAnimationFrame(animation);
  animation = 0;
  play.textContent = '播放';
}

function selectView(next) {
  view = next;
  views.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.view === view)));
  const mixed = view === 'mixed';
  if (mixed) stop();
  for (const control of [position, play, tempo]) control.disabled = mixed;
  render();
}

function apply(nextFrames, title, labels) {
  stop();
  name = title;
  frames = nextFrames;
  phase = 0;
  const pixels = encode(frames.map((image) => image.data), WIDTH, HEIGHT);
  composite.putImageData(new ImageData(pixels, WIDTH, HEIGHT), 0, 0);
  position.max = SLIT * frames.length - .05;
  get('scene-title').textContent = name;
  const list = get('frames');
  list.style.setProperty('--count', frames.length);
  frameButtons = frames.map((image, i) => {
    camera.putImageData(image, 0, 0);
    const thumb = canvas(160, 75);
    thumb.setAttribute('aria-hidden', 'true');
    thumb.getContext('2d').drawImage(capture, 0, 0, thumb.width, thumb.height);
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', `第 ${i + 1} 帧${labels ? `，${labels[i]}` : ''}`);
    if (labels) button.title = labels[i];
    const caption = document.createElement('span');
    caption.textContent = `第 ${i + 1} 帧`;
    button.append(thumb, caption);
    button.addEventListener('click', () => {
      stop();
      phase = i * SLIT;
      if (view === 'mixed') selectView('mask');
      else render();
    });
    return button;
  });
  list.replaceChildren(...frameButtons);
  selectView('mask');
}

function restore() {
  request++;
  status.textContent = '';
  const poses = Array.from({ length: COUNT }, (_, i) => {
    CinemaWhale.draw(camera, WIDTH, HEIGHT, i, COUNT);
    return camera.getImageData(0, 0, WIDTH, HEIGHT);
  });
  apply(poses, '鲸过舷窗');
}

function showPocket(pixels, title) {
  const chosen = CinemaPocket.frameIndices(pixels.length);
  const rasters = chosen.map((index) => {
    CinemaPocket.draw(camera, WIDTH, HEIGHT, pixels[index], LanternFrames);
    return camera.getImageData(0, 0, WIDTH, HEIGHT);
  });
  apply(rasters, title, chosen.map((index) => `原工程第 ${index + 1} 帧`));
  status.textContent = chosen.length === pixels.length ? `已打开 ${chosen.length} 帧。` : `已从 ${pixels.length} 帧均匀取出 ${chosen.length} 帧制版。`;
}

function showSnail() {
  request++;
  showPocket(LanternFrames.preset('snail'), '蜗牛灯');
}

async function importProject(file) {
  const current = ++request;
  try {
    if (file.size > 25000) throw new Error('工程文件过大。');
    const source = await file.text();
    if (current !== request) return;
    const { frames: pixels } = LanternFrames.readProject(source);
    if (pixels.length < 2) { status.textContent = '放映需要至少两帧。'; return; }
    showPocket(pixels, '我的像素动画');
  } catch {
    if (current === request) status.textContent = '无法打开。请选择口袋动画台保存的 JSON 工程。';
  }
}

async function importFrames(input) {
  const selection = [...input].sort((left, right) => ordered.compare(left.name, right.name));
  const current = ++request;
  stop();
  if (selection.length < 2 || selection.length > 8) { status.textContent = '请一次选 2 至 8 张图片。'; return; }
  status.textContent = '正在读入图片…';
  try {
    const rasters = [];
    for (const file of selection) {
      if (file.size > 30 * 1024 ** 2) throw new Error('单张图片需小于 30 MB。');
      const bitmap = await createImageBitmap(file);
      try {
        if (current !== request) return;
        const scale = Math.max(WIDTH / bitmap.width, HEIGHT / bitmap.height);
        const width = scale * bitmap.width;
        const height = scale * bitmap.height;
        camera.fillStyle = '#f3e6cd';
        camera.fillRect(0, 0, WIDTH, HEIGHT);
        camera.drawImage(bitmap, (WIDTH - width) / 2, (HEIGHT - height) / 2, width, height);
        rasters.push(camera.getImageData(0, 0, WIDTH, HEIGHT));
      } finally {
        bitmap.close();
      }
    }
    apply(rasters, '我的条带电影', selection.map((file) => file.name));
    status.textContent = `已按文件名排列 ${rasters.length} 帧。`;
  } catch (error) {
    if (current !== request) return;
    status.textContent = error.message === '单张图片需小于 30 MB。' ? error.message : '图片无法打开，请检查文件后重试。';
  }
}

function toggle() {
  if (animation) { stop(); return; }
  let previous = performance.now();
  play.textContent = '暂停';
  function next(now) {
    phase = mod(phase + (now - previous) * .001 * Number(tempo.value) * SLIT, SLIT * frames.length);
    previous = now;
    render();
    animation = requestAnimationFrame(next);
  }
  animation = requestAnimationFrame(next);
}

function download(which) {
  const guard = frames.length * SLIT;
  const output = canvas(WIDTH + 2 * guard);
  const ctx = output.getContext('2d');
  if (which === '遮片') drawMask(ctx, 0, '#000', output.width);
  else {
    ctx.fillStyle = '#f3e6cd';
    ctx.fillRect(0, 0, output.width, output.height);
    ctx.drawImage(film, guard, 0);
  }
  const filename = `${name}·${which}.png`;
  output.toBlob((blob) => {
    if (!blob) { status.textContent = 'PNG 导出失败。'; return; }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }, 'image/png');
}

views.forEach((button) => button.addEventListener('click', () => selectView(button.dataset.view)));
position.addEventListener('input', () => { stop(); phase = Number(position.value); render(); });
play.addEventListener('click', toggle);
get('choose').addEventListener('click', () => files.click());
files.addEventListener('change', () => {
  const selected = [...files.files];
  files.value = '';
  if (selected.length) importFrames(selected);
});
get('restore').addEventListener('click', restore);
get('snail').addEventListener('click', showSnail);
get('choose-project').addEventListener('click', () => project.click());
project.addEventListener('change', () => {
  const selected = project.files[0];
  project.value = '';
  if (selected) importProject(selected);
});
get('export-mix').addEventListener('click', () => download('底图'));
get('export-mask').addEventListener('click', () => download('遮片'));
if (new URLSearchParams(location.search).get('scene') === 'snail') showSnail();
else restore();
