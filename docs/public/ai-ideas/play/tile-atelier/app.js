'use strict';

const library = globalThis.TileAtelier;
const find = (id) => document.getElementById(id);
const ui = Object.fromEntries([
  'pattern', 'stage', 'dimensions', 'labels', 'cell-reading', 'undo', 'export-png', 'export-csv',
  'drop-zone', 'source-preview', 'source-name', 'image-file', 'original', 'edge', 'edge-value',
  'colors', 'colors-value', 'dither', 'split', 'status', 'swatches',
].map((id) => [id, find(id)]));
const viewport = ui.pattern;
const drawing = viewport.getContext('2d');
const sampling = document.createElement('canvas');
const sampleContext = sampling.getContext('2d', { willReadFrequently: true });
const example = sampleArt();
let original = example;
let paletteNodes = [];
let countNodes = [];
let pattern;
let brushColor = null;
let current = 0;
let streak = null;
let undo = [];
let fileGeneration = 0;

function sampleArt() {
  const canvas = document.createElement('canvas');
  canvas.width = 562;
  canvas.height = 420;
  const c = canvas.getContext('2d');
  const sky = c.createLinearGradient(0, 0, 0, 280);
  sky.addColorStop(0, '#352f64');
  sky.addColorStop(0.55, '#7975a5');
  sky.addColorStop(1, '#f4c193');
  c.fillStyle = sky;
  c.fillRect(0, 0, 562, 420);
  c.fillStyle = '#fae19d';
  c.beginPath();
  c.arc(375, 135, 67, 0, 2 * Math.PI);
  c.fill();

  function skyline(color, coordinates) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(...coordinates[0]);
    for (const point of coordinates.slice(1)) c.lineTo(...point);
    c.lineTo(562, 420);
    c.lineTo(0, 420);
    c.fill();
  }
  skyline('#9c89a8', [[0, 172], [63, 168], [109, 190], [165, 166], [207, 140], [265, 178],
    [314, 193], [395, 185], [435, 208], [513, 181], [562, 188]]);
  skyline('#625f8d', [[0, 219], [53, 202], [97, 170], [164, 195], [214, 243], [284, 227],
    [366, 250], [426, 221], [486, 210], [562, 226]]);
  skyline('#3a6073', [[0, 275], [146, 273], [271, 260], [369, 284], [450, 276], [562, 291]]);
  const water = c.createLinearGradient(0, 275, 0, 420);
  water.addColorStop(0, '#6d9b9e');
  water.addColorStop(1, '#234d63');
  skyline(water, [[0, 290], [92, 282], [220, 292], [335, 288], [445, 299], [562, 296]]);
  skyline('#264756', [[0, 358], [42, 350], [86, 369], [169, 388], [221, 420], [473, 420],
    [500, 386], [540, 371], [562, 365]]);
  c.strokeStyle = '#b1c4b3';
  for (let i = 0; i < 20; i++) {
    const x = 168 + (i * 131 % 315);
    const y = 303 + (i * 77 % 86);
    const size = 10 + i * 29 % 80;
    c.lineWidth = 2 + i % 4;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + size, y - 1);
    c.stroke();
  }
  c.fillStyle = '#262940';
  c.fillRect(119, 258, 42, 27);
  c.beginPath();
  c.moveTo(112, 263);
  c.lineTo(137, 241);
  c.lineTo(171, 263);
  c.fill();
  c.fillRect(117, 283, 4, 18);
  c.fillRect(155, 283, 4, 18);
  c.fillStyle = '#fad6a0';
  c.fillRect(129, 266, 10, 8);
  c.fillRect(145, 266, 8, 8);
  return canvas;
}

function status(message, error = false) {
  ui.status.textContent = message;
  ui.status.classList.toggle('error', error);
}

function foreground(entry) {
  return entry.lightness < 53 ? '#fff' : '#171529';
}

function drawGrid(context, startX, startY, size, symbols, print = false) {
  const { width, height, cells, palette } = pattern;
  const actualW = width * size;
  const actualH = height * size;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = `${Math.max(8, Math.floor(size * 0.61))}px Consolas, monospace`;
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const index = cells[row * width + col];
      const entry = palette[index];
      const x = startX + col * size;
      const y = startY + row * size;
      context.fillStyle = entry?.code ?? ((row + col) % 2 === 0 ? '#efedf6' : '#f8f7fc');
      context.fillRect(x, y, size + 0.23, size + 0.23);
      if (entry && symbols) {
        context.fillStyle = foreground(entry);
        context.fillText(entry.symbol, x + size / 2, y + size / 2 + 0.35);
      }
    }
  }
  if (!print && size < 7) return;
  for (const major of [false, true]) {
    context.beginPath();
    for (let column = 0; column <= width; column++) {
      if ((column % 5 === 0 || column === width) !== major) continue;
      const x = startX + column * size;
      context.moveTo(x, startY);
      context.lineTo(x, startY + actualH);
    }
    for (let row = 0; row <= height; row++) {
      if ((row % 5 === 0 || row === height) !== major) continue;
      const y = startY + row * size;
      context.moveTo(startX, y);
      context.lineTo(startX + actualW, y);
    }
    context.lineWidth = major ? (print ? 1.65 : 1.1) : 0.65;
    context.strokeStyle = major ? '#24263f94' : '#22233c3b';
    context.stroke();
  }
}

function draw() {
  if (!pattern) return;
  const { width, height } = pattern;
  const inner = ui.stage.clientWidth - 20;
  if (inner < 24) return;
  const tileSize = Math.min(inner / width, 565 / height);
  const w = width * tileSize;
  const h = height * tileSize;
  const density = Math.min(globalThis.devicePixelRatio || 1, 2);
  const dw = Math.round(w * density);
  const dh = Math.round(h * density);
  viewport.style.width = `${w}px`;
  viewport.style.height = `${h}px`;
  if (viewport.width !== dw || viewport.height !== dh) { viewport.width = dw; viewport.height = dh; }
  drawing.setTransform(dw / w, 0, 0, dh / h, 0, 0);
  drawGrid(drawing, 0, 0, tileSize, ui.labels.checked && tileSize >= 10);
  if (document.activeElement === viewport) {
    const x = (current % width) * tileSize + 1;
    const y = Math.floor(current / width) * tileSize + 1;
    const side = Math.max(1, tileSize - 2);
    drawing.strokeStyle = '#fff';
    drawing.lineWidth = 3;
    drawing.strokeRect(x, y, side, side);
    drawing.strokeStyle = '#29213e';
    drawing.lineWidth = 1;
    drawing.strokeRect(x, y, side, side);
  }
}

function refreshCounts() {
  const counts = library.tally(pattern);
  countNodes.forEach((node, i) => { node.textContent = counts[i].toLocaleString('zh-CN'); });
  ui.undo.disabled = undo.length === 0;
}

function select(color) {
  brushColor = color === brushColor ? null : color;
  viewport.classList.toggle('painting', brushColor !== null);
  paletteNodes.forEach((node, i) => node.setAttribute('aria-pressed', String(i - 1 === brushColor)));
  describe(current);
}

function showPalette() {
  ui.swatches.replaceChildren();
  paletteNodes = [];
  countNodes = [];
  for (const [i, item] of [null, ...pattern.palette].entries()) {
    const button = document.createElement('button');
    button.className = `swatch${item ? '' : ' eraser'}`;
    button.type = 'button';
    const mark = document.createElement('span');
    mark.className = 'mark';
    mark.textContent = item?.symbol ?? '×';
    button.setAttribute('aria-pressed', 'false');
    const reading = document.createElement('span');
    reading.textContent = item?.code ?? '擦为空白';
    button.append(mark, reading);
    if (item) {
      button.style.setProperty('--tile', item.code);
      button.style.setProperty('--tint', foreground(item));
      const count = document.createElement('span');
      count.className = 'amount';
      button.append(count);
      countNodes.push(count);
    }
    button.addEventListener('click', () => select(i - 1));
    ui.swatches.append(button);
    paletteNodes.push(button);
  }
  refreshCounts();
}

function split() {
  const priorPointer = streak?.id;
  streak = null;
  if (priorPointer !== undefined && viewport.hasPointerCapture(priorPointer)) viewport.releasePointerCapture(priorPointer);
  const w = original.naturalWidth ?? original.width;
  const h = original.naturalHeight ?? original.height;
  const edge = Number(ui.edge.value);
  const factor = edge / Math.max(w, h);
  const columns = Math.max(1, Math.round(w * factor));
  const rows = Math.max(1, Math.round(h * factor));
  sampling.width = columns;
  sampling.height = rows;
  sampleContext.imageSmoothingQuality = 'high';
  sampleContext.drawImage(original, 0, 0, columns, rows);
  const pixels = sampleContext.getImageData(0, 0, columns, rows).data;
  pattern = library.quantize(pixels, columns, rows, Number(ui.colors.value), ui.dither.checked);
  current = 0;
  undo = [];
  brushColor = null;
  viewport.classList.remove('painting');
  ui.dimensions.textContent = `${columns} × ${rows} 格 · ${pattern.palette.length} 色`;
  ui['cell-reading'].textContent = '选一种颜色后可涂改方格';
  ui['export-png'].disabled = ui['export-csv'].disabled = pattern.palette.length === 0;
  status(pattern.palette.length ? '' : '这张图没有足够不透明的像素。');
  showPalette();
  draw();
}

function showSource(name) {
  const thumbnail = ui['source-preview'];
  thumbnail.width = 140;
  thumbnail.height = 108;
  const context = thumbnail.getContext('2d');
  const w = original.naturalWidth ?? original.width;
  const h = original.naturalHeight ?? original.height;
  const size = Math.min(140 / w, 108 / h);
  context.drawImage(original, (140 - w * size) / 2, (108 - h * size) / 2, w * size, h * size);
  ui['source-name'].textContent = name;
  split();
}

function load(file) {
  if (!file) return;
  const ticket = ++fileGeneration;
  if (!/\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(file.name) && !/^image\/(png|jpeg|webp|gif|bmp|avif)$/i.test(file.type)) {
    status('请选择 PNG、JPEG、WebP、GIF、BMP 或 AVIF。', true);
    return;
  }
  if (file.size > 24 * 1024 * 1024) { status('请选择小于 24 MB 的图片。', true); return; }
  status('正在打开图片。');
  const reader = new FileReader();
  reader.onerror = () => { if (ticket === fileGeneration) status('读取图片失败。', true); };
  reader.onload = () => {
    if (ticket !== fileGeneration) return;
    const image = new Image();
    image.onerror = () => { if (ticket === fileGeneration) status('无法解码这张图片。', true); };
    image.onload = () => {
      if (ticket !== fileGeneration) return;
      original = image;
      showSource(file.name);
    };
    image.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function describe(position) {
  const row = Math.floor(position / pattern.width);
  const col = position % pattern.width;
  const tile = pattern.palette[pattern.cells[position]];
  const color = brushColor === null ? '' : ` · 画笔 ${pattern.palette[brushColor]?.symbol ?? '擦除'}`;
  ui['cell-reading'].textContent = `第 ${row + 1} 行 ${col + 1} 列 · ${tile?.symbol ?? '空白'}${color}`;
}

function at(event) {
  const box = viewport.getBoundingClientRect();
  const x = Math.floor((event.clientX - box.left) / box.width * pattern.width);
  const y = Math.floor((event.clientY - box.top) / box.height * pattern.height);
  return x >= 0 && x < pattern.width && y >= 0 && y < pattern.height ? y * pattern.width + x : null;
}

function paintCell(index, change) {
  if (pattern.cells[index] === brushColor) return;
  if (!change.has(index)) change.set(index, pattern.cells[index]);
  pattern.cells[index] = brushColor;
}

function finishStroke(change) {
  if (change.size) {
    undo.push(change);
    if (undo.length > 80) undo.shift();
  }
  refreshCounts();
}

function exportImage() {
  const c = document.createElement('canvas');
  const cell = Math.min(25, Math.max(14, Math.floor(1460 / pattern.width)));
  const areaW = pattern.width * cell;
  const areaH = pattern.height * cell;
  const count = library.tally(pattern);
  c.width = Math.max(710, areaW + 76);
  c.height = 160 + areaH + Math.ceil(count.length / 3) * 39;
  const context = c.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, c.width, c.height);
  const gridX = Math.round((c.width - areaW) / 2);
  const gridY = 80;
  context.fillStyle = '#24233c';
  context.font = 'bold 25px "Microsoft YaHei", sans-serif';
  context.fillText('拼片样板', 29, 39);
  context.textAlign = 'right';
  context.font = '15px "Microsoft YaHei", sans-serif';
  context.fillText(`${pattern.width} × ${pattern.height} · ${count.length} 色`, c.width - 29, 38);
  drawGrid(context, gridX, gridY, cell, true, true);
  context.fillStyle = '#474461';
  context.font = '12px Consolas, monospace';
  for (let col = 0; col < pattern.width; col += 5) context.fillText(String(col + 1), gridX + (col + 0.5) * cell, gridY - 11);
  context.textAlign = 'right';
  for (let row = 0; row < pattern.height; row += 5) context.fillText(String(row + 1), gridX - 7, gridY + (row + 0.5) * cell);
  context.textAlign = 'left';
  const span = (c.width - 56) / 3;
  pattern.palette.forEach((entry, i) => {
    const x = 29 + (i % 3) * span;
    const y = gridY + areaH + 31 + Math.floor(i / 3) * 39;
    context.fillStyle = entry.code;
    context.fillRect(x, y, 25, 25);
    context.fillStyle = foreground(entry);
    context.font = '16px Consolas, monospace';
    context.textAlign = 'center';
    context.fillText(entry.symbol, x + 12.5, y + 13);
    context.fillStyle = '#353249';
    context.font = '14px "Microsoft YaHei", sans-serif';
    context.textAlign = 'left';
    context.fillText(`${entry.code}  ·  ${count[i]} 格`, x + 34, y + 13);
  });
  c.toBlob((blob) => { if (blob) download(blob, '拼片样板.png'); else status('未能导出图片。', true); }, 'image/png');
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

viewport.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || streak) return;
  const index = at(event);
  if (index === null) return;
  current = index;
  if (brushColor !== null) {
    streak = { id: event.pointerId, last: index, change: new Map() };
    viewport.setPointerCapture(event.pointerId);
    paintCell(index, streak.change);
  }
  describe(index);
  draw();
});
viewport.addEventListener('pointermove', (event) => {
  const index = at(event);
  if (streak?.id !== event.pointerId) { if (index !== null) describe(index); return; }
  if (index === streak.last) return;
  if (index !== null) {
    const sequence = library.brush(streak.last ?? index, index, pattern.width);
    sequence.forEach((position) => paintCell(position, streak.change));
    current = index;
    describe(index);
    draw();
  }
  streak.last = index;
});
viewport.addEventListener('lostpointercapture', () => {
  if (!streak) return;
  finishStroke(streak.change);
  streak = null;
});
viewport.addEventListener('focus', () => { describe(current); draw(); });
viewport.addEventListener('blur', draw);
viewport.addEventListener('keydown', (event) => {
  const { width, height } = pattern;
  const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (Object.hasOwn(directions, event.key)) {
    const [dx, dy] = directions[event.key];
    const x = Math.max(0, Math.min(width - 1, current % width + dx));
    const y = Math.max(0, Math.min(height - 1, Math.floor(current / width) + dy));
    current = y * width + x;
  } else if (event.code === 'Space' && brushColor !== null) {
    const change = new Map();
    paintCell(current, change);
    finishStroke(change);
  } else return;
  event.preventDefault();
  describe(current);
  draw();
});

ui.undo.addEventListener('click', () => {
  const last = undo.pop();
  if (!last) return;
  last.forEach((value, index) => { pattern.cells[index] = value; });
  refreshCounts();
  describe(current);
  draw();
});
ui['image-file'].addEventListener('change', () => { load(ui['image-file'].files[0]); ui['image-file'].value = ''; });
ui.original.addEventListener('click', () => { fileGeneration++; original = example; showSource('山海样图'); });
ui['drop-zone'].addEventListener('dragover', (event) => { event.preventDefault(); ui['drop-zone'].classList.add('drag-over'); });
ui['drop-zone'].addEventListener('dragleave', () => ui['drop-zone'].classList.remove('drag-over'));
ui['drop-zone'].addEventListener('drop', (event) => {
  event.preventDefault();
  ui['drop-zone'].classList.remove('drag-over');
  load(event.dataTransfer.files[0]);
});
ui.edge.addEventListener('input', () => { ui['edge-value'].value = ui.edge.value; });
ui.colors.addEventListener('input', () => { ui['colors-value'].value = ui.colors.value; });
ui.labels.addEventListener('change', draw);
ui.split.addEventListener('click', split);
ui['export-png'].addEventListener('click', exportImage);
ui['export-csv'].addEventListener('click', () => {
  const count = library.tally(pattern);
  const rows = pattern.palette.map(({ symbol, code }, i) => `${symbol},${code},${count[i]}`);
  const data = ['色号,颜色值,格数', ...rows].join('\r\n');
  download(new Blob(['\uFEFF', data], { type: 'text/csv;charset=utf-8' }), '拼片配色.csv');
});
new ResizeObserver(draw).observe(ui.stage);
showSource('山海样图');
