'use strict';

const sampleRate = 32000;
const duration = 3.65;
const notes = [[0.77, 0.12], [1.13, 0.12], [1.49, 0.12], [1.85, 0.59]];

function sound() {
  let seed = 81720711;
  let filter = 0;
  let slow = 0;
  const length = Math.round(duration * sampleRate);
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    const noise = (seed >>> 0) / 2147483648 - 1;
    filter += (noise - filter) * 0.17;
    slow += (noise - slow) * 0.04;
    const click = (filter - slow) * 0.065 * (0.70 + 0.3 * Math.sin(t * Math.PI * 4));
    const tone = notes.find(([start, length]) => t >= start && t <= start + length);
    let tapped = 0;
    if (tone) {
      const time = t - tone[0];
      const window = Math.max(0, Math.min(1, time / 0.012, (tone[1] - time) / 0.028));
      tapped = (Math.sin(2 * Math.PI * 698 * time) + 0.23 * Math.sin(2 * Math.PI * 1407 * time)) * window * 0.17;
    }
    const fade = Math.min(1, t / 0.12, (duration - t) / 0.32);
    left[i] = (click + tapped) * fade;
    right[i] = (click * 0.91 + tapped * 0.94) * fade;
  }
  return { left, right, sampleRate };
}

if (typeof module === 'object' && module.exports) {
  if (require.main === module) {
    const { writeFileSync } = require('node:fs');
    const { join } = require('node:path');
    const { waveFile } = require('../text-music/score.js');
    writeFileSync(join(__dirname, 'call.wav'), Buffer.from(waveFile(sound())));
  }
  module.exports = { sound, notes, duration };
} else {
  globalThis.FuchaoSignal = { sound };
}
