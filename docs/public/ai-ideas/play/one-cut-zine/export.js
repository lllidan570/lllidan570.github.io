'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createCanvas, GlobalFonts } = require(process.env.ARTIFACT_CANVAS_PACKAGE ?? '@napi-rs/canvas');
const { sheet, templates, pdfImage } = require('./zine.js');
const { compose } = require('./paint.js');

if (process.env.WINDIR) {
  GlobalFonts.registerFromPath(path.join(process.env.WINDIR, 'Fonts', 'simkai.ttf'), 'KaiTi');
  GlobalFonts.registerFromPath(path.join(process.env.WINDIR, 'Fonts', 'msyh.ttc'), 'Microsoft YaHei');
}

function printAt(dpi) {
  const canvas = createCanvas(Math.round(sheet.width * dpi / 25.4), Math.round(sheet.height * dpi / 25.4));
  const surface = canvas.getContext('2d');
  surface.scale(canvas.width / sheet.width, canvas.height / sheet.height);
  const overflow = compose(surface, templates, { guides: true });
  if (overflow.size) throw new Error(`Overflow in default pages ${Array.from(overflow)}`);
  return canvas;
}

const pdfDir = path.join(__dirname, '..', 'output', 'pdf');
fs.mkdirSync(pdfDir, { recursive: true });
const final = printAt(300);
fs.writeFileSync(path.join(pdfDir, 'one-cut-zine.pdf'), pdfImage(final.toBuffer('image/jpeg', 97), final.width, final.height));
fs.writeFileSync(path.join(__dirname, 'proof.png'), printAt(103).toBuffer('image/png'));
