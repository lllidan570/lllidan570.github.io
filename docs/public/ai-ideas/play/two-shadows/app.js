'use strict';

const geometry = globalThis.TwoShadows;
const byId = (id) => document.getElementById(id);
const volume = geometry.buildVolume();
const shadows = geometry.cast(volume);
const control = byId('level');
const canvasWidth = 420;
const canvasHeight = 380;
const grid = 12;

function board(canvas, rows, columns, value, front = null) {
  if (canvas.width !== canvasWidth || canvas.height !== canvasHeight) {
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;
  }
  const context = canvas.getContext('2d');
  context.fillStyle = '#eae7cf';
  context.fillRect(0, 0, canvasWidth, canvasHeight);
  const x = (canvasWidth - columns * grid) / 2;
  const y = (canvasHeight - rows * grid) / 2;
  for (let row = 0; row < rows; row++) {
    const selected = row === front;
    for (let col = 0; col < columns; col++) {
      const x0 = x + col * grid;
      const y0 = y + row * grid;
      const occupied = value(col, row);
      if (front === null) context.fillStyle = occupied ? '#b86c41' : '#dcdcc6';
      else if (selected) context.fillStyle = occupied ? '#b86c41' : '#eac89c';
      else context.fillStyle = occupied ? '#3a6260' : '#dfdfca';
      context.fillRect(x0, y0, grid - 0.4, grid - 0.4);
    }
  }
}

function redraw() {
  const layer = Number(control.value) - 1;
  const { width, depth, height } = geometry;
  const row = height - 1 - layer;
  const xCells = shadows.front.subarray(layer * width, (layer + 1) * width).reduce((a, b) => a + b, 0);
  const yCells = shadows.side.subarray(layer * depth, (layer + 1) * depth).reduce((a, b) => a + b, 0);
  board(byId('front'), height, width, (x, y) => shadows.front[(height - 1 - y) * width + x], row);
  board(byId('side'), height, depth, (x, y) => shadows.side[(height - 1 - y) * depth + x], row);
  board(byId('slice'), depth, width, (x, y) => volume[geometry.index(x, y, layer)]);
  byId('level-value').value = `第 ${layer + 1} / ${height} 层`;
  byId('summary').textContent = `这一层的山占 ${xCells} 列，月占 ${yCells} 列，相交得到 ${xCells * yCells} 个实体方格。`;
  byId('front').setAttribute('aria-label', `正面山影。选中第 ${layer + 1} 层，${xCells} 列为实。`);
  byId('side').setAttribute('aria-label', `侧面月影。选中第 ${layer + 1} 层，${yCells} 列为实。`);
  byId('slice').setAttribute('aria-label', `横切第 ${layer + 1} 层，包含 ${xCells * yCells} 个实体方格。`);
}

control.addEventListener('input', redraw);
redraw();
