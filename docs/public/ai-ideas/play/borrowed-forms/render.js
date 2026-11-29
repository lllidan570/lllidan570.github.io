'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createCanvas, GlobalFonts } = require(process.env.BORROWED_FORMS_CANVAS ?? '@napi-rs/canvas');
const { PERIOD, clamp, hash, makeCycle, moment } = require('./geometry.js');

if (process.env.WINDIR) {
  const fonts = path.join(process.env.WINDIR, 'Fonts');
  GlobalFonts.registerFromPath(path.join(fonts, 'simkai.ttf'), 'Borrowed Kai');
  GlobalFonts.registerFromPath(path.join(fonts, 'msyh.ttc'), 'Borrowed Hei');
}

const width = 880;
const height = 550;
const fps = 20;
const cycle = makeCycle();

function buildBackground() {
  const scene = createCanvas(width, height);
  const paint = scene.getContext('2d');
  const image = paint.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const distance = ((x / width - 0.52) / 0.69) ** 2 + ((y / height - 0.47) / 0.70) ** 2;
      const wash = Math.max(0, 1 - distance) ** 1.6;
      const paper = (hash(i, 1) - 0.5) * 4.5;
      image.data[i * 4] = 6 + wash * 11 + paper;
      image.data[i * 4 + 1] = 13 + wash * 19 + paper;
      image.data[i * 4 + 2] = 20 + wash * 27 + paper;
      image.data[i * 4 + 3] = 255;
    }
  }
  paint.putImageData(image, 0, 0);
  paint.beginPath();
  paint.ellipse(width * 0.5, height * 0.49, width * 0.36, height * 0.365, 0, 0, Math.PI * 2);
  paint.strokeStyle = '#81acb31a';
  paint.lineWidth = 1;
  paint.setLineDash([3, 7]);
  paint.stroke();
  paint.setLineDash([]);
  for (let i = 0; i < 930; i++) {
    const x = 24 + (width - 48) * hash(i, 12);
    const y = 25 + (height - 50) * hash(i, 13);
    const level = hash(i, 15);
    paint.fillStyle = `rgba(172,216,220,${0.02 + level ** 4 * 0.16})`;
    paint.fillRect(x, y, 0.45 + level ** 5 * 1.4, 0.45 + level ** 5 * 1.4);
  }
  paint.strokeStyle = '#8eb6bb54';
  for (const [x, y, dx, dy] of [[19, 19, 1, 1], [width - 19, 19, -1, 1], [19, height - 19, 1, -1], [width - 19, height - 19, -1, -1]]) {
    paint.beginPath();
    paint.moveTo(x + dx * 19, y);
    paint.lineTo(x, y);
    paint.lineTo(x, y + dy * 19);
    paint.stroke();
  }
  return scene;
}

const background = buildBackground();
const canvas = createCanvas(width, height);
const ctx = canvas.getContext('2d');
const centerX = width / 2;
const centerY = height * 0.47;
const scale = height * 0.50;
const x = (unit) => centerX + unit * scale;
const y = (unit) => centerY + unit * scale;

function draw(seconds, labels = true) {
  ctx.drawImage(background, 0, 0);
  const state = moment(cycle, seconds);
  const [r, g, b] = state.color;
  const halo = ctx.createRadialGradient(centerX, centerY, 13, centerX, centerY, scale * 1.0);
  halo.addColorStop(0, `rgba(${r},${g},${b},${0.055 + state.interaction * 0.024})`);
  halo.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = halo;
  ctx.fillRect(centerX - scale, centerY - scale, 2 * scale, 2 * scale);

  if (state.interaction > 0.043) {
    const previous = moment(cycle, seconds - 0.071);
    ctx.beginPath();
    for (let i = 0; i < state.points.length; i++) {
      const here = state.points[i];
      const before = previous.points[i];
      ctx.moveTo(x(before.x), y(before.y));
      ctx.lineTo(x(here.x), y(here.y));
    }
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = `rgba(${r},${g},${b},${state.interaction * 0.18})`;
    ctx.stroke();
  }

  for (const particle of state.points) {
    const px = x(particle.x);
    const py = y(particle.y);
    const glint = 0.88 + 0.12 * Math.sin(state.clock * Math.PI * 8 / PERIOD + particle.x * 11 + particle.y * 14);
    const power = clamp(particle.intensity * glint, 0, 1);
    ctx.fillStyle = `rgba(${r},${g},${b},${0.034 + 0.105 * power})`;
    ctx.beginPath();
    ctx.arc(px, py, particle.size * 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(${r},${g},${b},${0.29 + 0.67 * power})`;
    ctx.beginPath();
    ctx.arc(px, py, particle.size * 1.12, 0, Math.PI * 2);
    ctx.fill();
    if (power > 0.69) {
      ctx.fillStyle = '#fff5ddbb';
      ctx.fillRect(px - 0.38, py - 0.38, 0.76, 0.76);
    }
  }

  if (labels) {
    const label = state.progress === 0 ? state.from : state.progress === 1 ? state.to : `${state.from} → ${state.to}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e2dfcb';
    ctx.font = '31px "Borrowed Kai", serif';
    ctx.fillText('借形', 35, 52);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.font = '15px "Borrowed Hei", sans-serif';
    ctx.fillText(label, 35, height - 42);
  }
  return canvas;
}

function proof(file) {
  const size = 390;
  const story = createCanvas(size * 3 + 64, 322);
  const paint = story.getContext('2d');
  paint.fillStyle = '#14232a';
  paint.fillRect(0, 0, story.width, story.height);
  paint.fillStyle = '#dadac6';
  paint.font = '24px "Borrowed Kai", serif';
  paint.fillText('借形 · 三个停格', 16, 34);
  const names = ['飞蛾', '灯', '船'];
  for (const [i, seconds] of [0.25, 5.25, 10.25].entries()) {
    const frame = draw(seconds, false);
    const left = 16 + (size + 16) * i;
    paint.drawImage(frame, left, 52, size, size * height / width);
    paint.fillStyle = '#b4c6bf';
    paint.font = '12px "Borrowed Hei", sans-serif';
    paint.fillText(names[i], left + 3, 313);
  }
  fs.writeFileSync(file, story.toBuffer('image/png'));
}

if (process.argv[2] === '--proof') proof(process.argv[3]);
else if (process.argv[2] === '--frames') {
  const target = process.argv[3];
  fs.mkdirSync(target, { recursive: true });
  for (let i = 0; i < PERIOD * fps; i++) {
    draw(i / fps);
    fs.writeFileSync(path.join(target, 'frame-' + String(i).padStart(3, '0') + '.png'), canvas.toBuffer('image/png'));
  }
} else {
  throw new Error('Use --proof image.png or --frames output-directory');
}
