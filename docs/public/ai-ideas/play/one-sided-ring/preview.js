'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { GlobalFonts } = require(process.env.ONE_SIDED_CANVAS ?? '@napi-rs/canvas');
const { buildMesh, bounds, coordinate, TAU, stl, glb } = require('./mesh.js');
const { createCanvas, camera, raster } = require('./raster.js');

if (process.env.WINDIR) {
  GlobalFonts.registerFromPath(path.join(process.env.WINDIR, 'Fonts', 'simkai.ttf'), 'Ring Kai');
  GlobalFonts.registerFromPath(path.join(process.env.WINDIR, 'Fonts', 'msyh.ttc'), 'Ring Hei');
}

function shadow(context, x, y, width, height) {
  context.save();
  context.translate(x, y);
  context.scale(width, height);
  const tint = context.createRadialGradient(0, 0, 0, 0, 0, 1);
  tint.addColorStop(0, '#4f645e61');
  tint.addColorStop(0.38, '#4f645e35');
  tint.addColorStop(1, '#4f645e00');
  context.fillStyle = tint;
  context.fillRect(-1, -1, 2, 2);
  context.restore();
}

function artwork(mesh) {
  const poster = createCanvas(1440, 885);
  const draw = poster.getContext('2d');
  const paper = draw.createLinearGradient(0, 0, 980, 885);
  paper.addColorStop(0, '#e9ede6');
  paper.addColorStop(1, '#ccd8ce');
  draw.fillStyle = paper;
  draw.fillRect(0, 0, poster.width, poster.height);
  draw.strokeStyle = '#55716433';
  draw.lineWidth = 1;
  draw.strokeRect(36.5, 36.5, 1367, 812);
  draw.fillStyle = '#2c4841';
  draw.font = '20px "Ring Hei", sans-serif';
  draw.fillText('物件图鉴', 70, 101);
  draw.font = '69px "Ring Kai", serif';
  draw.fillText('一侧', 64, 223);
  draw.font = '20px "Ring Hei", sans-serif';
  draw.fillText('给莫比乌斯带加一点厚度', 70, 271);
  draw.fillText('沿着金边走，一圈抵达对面，', 70, 406);
  draw.fillText('两圈回到出发点。', 70, 441);
  const { dimensions } = bounds(mesh.positions);
  draw.fillStyle = '#4e6660';
  draw.font = '16px "Ring Hei", sans-serif';
  draw.fillText(`外包尺寸  ${dimensions.map((v) => v.toFixed(1)).join(' × ')} mm`, 70, 550);

  shadow(draw, 857, 655, 430, 97);
  const angle = camera(1010, 700, 0.84, -0.69, 7.33);
  const actual = raster(mesh, 1010, 700, angle);
  draw.drawImage(actual, 362, 24);

  const start = coordinate(0, 1, 0);
  const pass = coordinate(TAU, 1, 0);
  const end = coordinate(TAU * 2, 1, 0);
  draw.beginPath();
  draw.moveTo(70, 755);
  draw.lineTo(1371, 755);
  draw.lineWidth = 1;
  draw.strokeStyle = '#52706563';
  draw.stroke();
  const guide = [[70, '出发', start], [572, '一圈', pass], [1074, '两圈', end]];
  for (const [x, label, position] of guide) {
    draw.fillStyle = '#9b5b2b';
    draw.fillRect(x, 752, 7, 7);
    draw.fillStyle = '#25473f';
    draw.font = '17px "Ring Hei", sans-serif';
    draw.fillText(label, x, 791);
    draw.font = '14px Consolas, monospace';
    draw.fillText(`X ${position[0].toFixed(1)} mm`, x + 64, 790);
  }
  return poster.toBuffer('image/png');
}

const mesh = buildMesh();
const folder = process.argv[2] ?? __dirname;
fs.mkdirSync(folder, { recursive: true });
fs.writeFileSync(path.join(folder, 'one-sided-ring.stl'), stl(mesh));
fs.writeFileSync(path.join(folder, 'one-sided-ring.glb'), glb(mesh));
fs.writeFileSync(path.join(folder, 'one-sided-ring.png'), artwork(mesh));
