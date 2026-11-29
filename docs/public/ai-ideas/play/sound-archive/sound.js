'use strict';

const { writeFileSync } = require('node:fs');
const { join } = require('node:path');

const sampleRate = 44100;
const duration = 10.4;
const frames = Math.round(sampleRate * duration);
const keyTime = 6.06;

function createNoise(seed) {
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 2147483648 - 1;
  };
}

function renderSound() {
  const left = new Float32Array(frames);
  const right = new Float32Array(frames);
  const noise = createNoise(19369445);
  const tau = Math.PI * 2;

  function add(time, end, pan, sample) {
    const start = Math.round(time * sampleRate);
    const length = Math.min(frames - start, Math.round(end * sampleRate));
    const l = Math.sqrt((1 - pan) / 2);
    const r = Math.sqrt((1 + pan) / 2);
    for (let i = 0; i < length; i++) {
      const value = sample(i / sampleRate);
      left[start + i] += value * l;
      right[start + i] += value * r;
    }
  }

  // The window rain is quieter and more diffuse than every foreground sound.
  for (const pan of [-0.42, 0.78]) {
    let slow = 0;
    let gentle = 0;
    add(0, duration, pan, (t) => {
      const raw = noise();
      slow += (raw - slow) * 0.009;
      gentle += (raw - gentle) * 0.10;
      const gust = 0.68 + 0.2 * Math.sin(tau * (t * 0.43 + pan));
      return (gentle - slow * 0.62) * gust * 0.030;
    });
  }
  for (let i = 0; i < 76; i++) {
    const t0 = 0.17 + (noise() + 1) / 2 * (duration - 0.35);
    const pitch = 960 + (noise() + 1) * 1080;
    const level = 0.0032 + (noise() + 1) * 0.0042;
    add(t0, 0.072, 0.55 + noise() * 0.35, (t) =>
      level * Math.sin(tau * pitch * t) * Math.exp(-t * 80));
  }

  let friction = 0;
  add(2.52, 0.67, -0.3, (t) => {
    friction += (noise() - friction) * 0.061;
    const shape = Math.sin(Math.PI * t / 0.67) ** 1.4;
    return shape * (friction * 0.055 + Math.sin(tau * (105 * t + 13 * t * t)) * 0.006);
  });
  add(3.18, 0.17, -0.25, (t) => Math.sin(tau * 133 * t) * Math.exp(-t * 50) * 0.047);

  const brass = [[721, 0.52, 25], [1329, 0.29, 16], [2081, 0.31, 19], [3386, 0.15, 26], [4597, 0.07, 32]];
  const thin = [[1000, 0.35, 34], [1924, 0.45, 22], [3093, 0.30, 19], [4728, 0.15, 38], [6326, 0.07, 46]];

  function strike(time, level, tuning, pan, modes) {
    for (const [delay, gain, side] of [[0, 1, pan], [0.013, 0.12, -0.45], [0.035, 0.09, 0.53]]) {
      add(time + delay, 0.42, side, (t) => {
        const onset = Math.min(1, t * 2100);
        const tone = modes.reduce((sum, [f, strength, damp]) =>
          sum + Math.sin(tau * f * tuning * t) * strength * Math.exp(-t * damp), 0);
        return level * gain * onset * (tone + noise() * Math.exp(-t * 360) * 0.48);
      });
    }
  }

  strike(keyTime, 0.44, 1, -0.16, brass);
  add(keyTime, 0.32, -0.16, (t) => Math.sin(tau * 278 * t) * Math.exp(-t * 39) * 0.09);
  strike(keyTime + 0.13, 0.27, 1.14, -0.04, thin);
  strike(keyTime + 0.24, 0.22, 0.96, 0.07, thin);
  strike(keyTime + 0.43, 0.11, 0.81, 0.16, brass);

  const file = Buffer.alloc(44 + frames * 4);
  file.write('RIFF', 0);
  file.writeUInt32LE(file.length - 8, 4);
  file.write('WAVEfmt ', 8);
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20);
  file.writeUInt16LE(2, 22);
  file.writeUInt32LE(sampleRate, 24);
  file.writeUInt32LE(sampleRate * 4, 28);
  file.writeUInt16LE(4, 32);
  file.writeUInt16LE(16, 34);
  file.write('data', 36);
  file.writeUInt32LE(frames * 4, 40);
  for (let i = 0; i < frames; i++) {
    const t = i / sampleRate;
    const edge = Math.min(1, t / 0.32, (duration - t) / 0.7);
    file.writeInt16LE(Math.round(Math.tanh(left[i] * 1.22) * edge * 32760), 44 + 4 * i);
    file.writeInt16LE(Math.round(Math.tanh(right[i] * 1.22) * edge * 32760), 46 + 4 * i);
  }
  return file;
}

if (require.main === module) writeFileSync(join(__dirname, 'drawer-706.wav'), renderSound());
module.exports = { renderSound, sampleRate, duration, keyTime };
