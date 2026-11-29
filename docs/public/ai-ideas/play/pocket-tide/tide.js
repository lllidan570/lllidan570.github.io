'use strict';

const { layers, gap } = PocketTide;
const { assembled, specimen } = TidePaint;
const get = (id) => document.getElementById(id);
const bay = get('bay');
const ctx = bay.getContext('2d');
const pan = get('pan');
const tilt = get('tilt');
const parts = get('parts');
let scheduled = false;
let madeParts = false;
let drag = null;

function redraw() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    const rect = bay.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const pixelRatio = Math.min(devicePixelRatio || 1, 2);
    const width = Math.round(rect.width * pixelRatio);
    const height = Math.round(rect.height * pixelRatio);
    if (bay.width !== width) bay.width = width;
    if (bay.height !== height) bay.height = height;
    const table = ctx.createRadialGradient(width * .48, height * .45, height * .07, width * .55, height * .5, width * .58);
    table.addColorStop(0, '#607875');
    table.addColorStop(1, '#213f4a');
    ctx.fillStyle = table;
    ctx.fillRect(0, 0, width, height);
    assembled(ctx, { x: 0, y: 0, width, height }, Number(pan.value), Number(tilt.value), .048 * Math.min(width, height));
  });
}

function populateParts() {
  if (madeParts) return;
  for (const [i, layer] of layers.entries()) {
    const article = document.createElement('article');
    const picture = document.createElement('canvas');
    picture.width = 540;
    picture.height = 386;
    picture.setAttribute('aria-hidden', 'true');
    const preview = picture.getContext('2d');
    preview.fillStyle = '#345763';
    preview.fillRect(0, 0, picture.width, picture.height);
    specimen(preview, { x: 0, y: 0, width: picture.width, height: picture.height }, i, 36);
    const caption = document.createElement('div');
    caption.className = 'part-copy';
    const heading = document.createElement('h3');
    heading.textContent = layer.label;
    const depth = document.createElement('span');
    depth.textContent = `${i * gap} mm`;
    heading.append(depth);
    const copy = document.createElement('p');
    copy.textContent = layer.info;
    caption.append(heading, copy);
    article.append(picture, caption);
    parts.append(article);
  }
  madeParts = true;
}

function selectMode(showParts) {
  parts.hidden = !showParts;
  get('stage').hidden = showParts;
  get('separate').setAttribute('aria-pressed', String(showParts));
  get('joined').setAttribute('aria-pressed', String(!showParts));
  if (showParts) populateParts();
  else redraw();
}

pan.addEventListener('input', redraw);
tilt.addEventListener('input', redraw);
get('center').addEventListener('click', () => { pan.value = '0'; tilt.value = '0'; redraw(); });
get('joined').addEventListener('click', () => selectMode(false));
get('separate').addEventListener('click', () => selectMode(true));
bay.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, pan: Number(pan.value), tilt: Number(tilt.value) };
  bay.setPointerCapture(event.pointerId);
  bay.classList.add('dragging');
});
bay.addEventListener('pointermove', (event) => {
  if (event.pointerId !== drag?.id) return;
  const rect = bay.getBoundingClientRect();
  pan.value = String(Math.round(drag.pan + (event.clientX - drag.x) * 96 / rect.width));
  tilt.value = String(Math.round(drag.tilt + (event.clientY - drag.y) * 51 / rect.height));
  redraw();
});
function release(event) {
  if (event.pointerId !== drag?.id) return;
  drag = null;
  bay.classList.remove('dragging');
}
bay.addEventListener('pointerup', release);
bay.addEventListener('pointercancel', release);
bay.addEventListener('lostpointercapture', release);
new ResizeObserver(redraw).observe(bay);
redraw();
