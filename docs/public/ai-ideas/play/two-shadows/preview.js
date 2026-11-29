'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { GlobalFonts } = require(process.env.ARTIFACT_CANVAS_PACKAGE ?? '@napi-rs/canvas');
const { camera, raster, createCanvas } = require('../one-sided-ring/raster.js');
const { stl, glb, bounds } = require('../one-sided-ring/mesh.js');
const shape = require('./model.js');

if (process.env.WINDIR) {
  GlobalFonts.registerFromPath(path.join(process.env.WINDIR, 'Fonts', 'simkai.ttf'), 'Shadow Kai');
  GlobalFonts.registerFromPath(path.join(process.env.WINDIR, 'Fonts', 'msyh.ttc'), 'Shadow Hei');
}

function projection(paint, signal, columns, x, y, color) {
  const side = 5.95;
  paint.fillStyle = '#f2e9cd';
  paint.fillRect(x, y, 256, 200);
  const left = x + (256 - columns * side) / 2;
  const top = y + (200 - shape.height * side) / 2;
  paint.fillStyle = color;
  for (let z = 0; z < shape.height; z++) {
    for (let column = 0; column < columns; column++) {
      if (signal[z * columns + column]) paint.fillRect(left + column * side, top + (shape.height - 1 - z) * side, side + 0.3, side + 0.3);
    }
  }
}

function render(mesh, stable) {
  const board = createCanvas(1260, 778);
  const drawing = board.getContext('2d');
  const background = drawing.createLinearGradient(0, 0, 0, 778);
  background.addColorStop(0, '#172b32');
  background.addColorStop(1, '#243b40');
  drawing.fillStyle = background;
  drawing.fillRect(0, 0, 1260, 778);
  drawing.strokeStyle = '#89aa9f4d';
  drawing.strokeRect(27.5, 27.5, 1205, 723);
  drawing.fillStyle = '#f3e9d0';
  drawing.font = '58px "Shadow Kai", serif';
  drawing.fillText('山月折影', 57, 113);
  drawing.fillStyle = '#b4cfc3';
  drawing.font = '18px "Shadow Hei", sans-serif';
  drawing.fillText('同一块雕塑，从两个垂直方向投出两道轮廓。', 62, 159);

  const centered = { ...mesh, positions: mesh.positions.map(([x, y, z]) => [x, y, z - shape.height * shape.cell / 2]) };
  const object = raster(centered, 750, 500, camera(750, 500, -1.04, -0.64, 4.6));
  drawing.drawImage(object, 14, 176);
  drawing.beginPath();
  drawing.moveTo(683, 180);
  drawing.lineTo(683, 628);
  drawing.stroke();
  projection(drawing, stable.front, shape.width, 755, 182, '#3d5d58');
  projection(drawing, stable.side, shape.depth, 929, 421, '#b56e43');
  drawing.fillStyle = '#f3e9d0';
  drawing.font = '19px "Shadow Hei", sans-serif';
  drawing.fillText('正面投影 · 山', 755, 407);
  drawing.fillText('侧面投影 · 月', 929, 647);
  const { dimensions } = bounds(mesh.positions);
  drawing.fillStyle = '#a6bfb3';
  drawing.font = '15px "Shadow Hei", sans-serif';
  drawing.fillText(`模型范围  ${dimensions.join(' × ')} mm`, 63, 709);
  drawing.fillText('投影采用平行光线', 1034, 709);
  return board.toBuffer('image/png');
}

const voxels = shape.buildVolume();
const mesh = shape.meshFrom(voxels);
const dir = process.argv[2] ?? __dirname;
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'two-shadows.stl'), stl(mesh, 'TWO SHADOWS | millimetres | mountain and crescent'));
fs.writeFileSync(path.join(dir, 'two-shadows.glb'), glb(mesh, { title: '山月折影', material: 'Glazed marine ceramic', generator: 'Two Shadows' }));
fs.writeFileSync(path.join(dir, 'two-shadows.png'), render(mesh, shape.cast(voxels)));
