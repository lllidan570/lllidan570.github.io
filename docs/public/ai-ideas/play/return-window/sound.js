'use strict';

const { duration, clamp, smooth } = require('./story');
const sampleRate = 24000;
const tau = 2 * Math.PI;
const frames = duration * sampleRate;
const pitch = (key) => 440 * 2 ** ((key - 69) / 12);

function render() {
  const left = new Float32Array(frames);
  const right = new Float32Array(frames);
  let rng = 774839;
  const random = () => {
    rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
    return rng / 2 ** 32;
  };

  function add(start, length, balance, source) {
    const a = Math.max(0, Math.round(start * sampleRate));
    const b = Math.min(frames, Math.round((start + length) * sampleRate));
    const l = Math.sqrt((1 - balance) * .5);
    const r = Math.sqrt((1 + balance) * .5);
    for (let i = a; i < b; i++) {
      const x = source(i / sampleRate - start);
      left[i] += x * l;
      right[i] += x * r;
    }
  }

  let closeL = 0, closeR = 0, deep = 0;
  for (let i = 0; i < frames; i++) {
    const t = i / sampleRate;
    closeL += .23 * (2 * random() - 1 - closeL);
    closeR += .19 * (2 * random() - 1 - closeR);
    deep += .004 * (closeR + closeL - deep);
    const shower = .173 * (1 - smooth((t - 5) / 5.9));
    const wind = .057 * smooth((t - 26.8) / 2.5) * (1 - .37 * smooth((t - 38) / 4));
    const hum = (Math.sin(tau * 48.6 * t) * .019 + .012 * Math.sin(tau * 97.2 * t + .15 * Math.sin(tau * .13 * t))) * (1 - smooth((t - 26) / 4));
    left[i] += shower * closeL + deep * (.13 + wind * 10) + hum;
    right[i] += shower * closeR + deep * (.13 + wind * 10) + hum * .88;
  }

  function droplet(at, length, hz, strength, pan, reversed) {
    let dust = 0;
    add(at, length, pan, (time) => {
      const t = reversed ? length - time : time;
      dust += .3 * (2 * random() - 1 - dust);
      const wet = Math.sin(tau * (hz * t + 55 * (1 - Math.exp(-t * 32)) / 32));
      const glass = .39 * Math.sin(tau * hz * 1.746 * t) * Math.exp(-t * 22);
      const envelope = clamp(t * 650) * Math.exp(-t * (reversed ? 20 : 14));
      return strength * envelope * (wet + glass + dust * .32 * Math.exp(-t * 68));
    });
  }

  for (let i = 0; i < 56; i++) droplet(.25 + random() * 7.8, .11 + random() * .09, 610 + random() * 1290, .013 + random() * .052, random() * 1.7 - .85, false);
  for (const [time, frequency, pan] of [[7.75, 970, .38], [9.01, 1016, .54], [10.53, 1124, .41], [12.02, 1082, .68], [15.75, 1210, .36], [17.36, 1330, .55], [19.28, 1460, .65], [21.45, 1260, .53], [24.11, 1430, .37], [26.21, 1570, .4]]) droplet(time, .48, frequency, .155, pan, true);
  droplet(36.9, 1.05, 1260, .22, .27, true);
  droplet(37.94, .65, 671, .134, .14, false);

  for (const [time, frequency, strength, pan] of [[1.38, 129, .23, .36], [2.12, 213, .18, .22], [16.1, 341, .084, .37], [27.18, 114, .19, .13], [28.4, 188, .14, -.14]]) {
    let grit = 0;
    add(time, .36, pan, (t) => {
      grit += .46 * (2 * random() - 1 - grit);
      const scrape = grit * .63 * Math.exp(-t * 16) + .78 * Math.sin(tau * frequency * t) * Math.exp(-t * 37);
      return strength * scrape * clamp(t * 580);
    });
  }

  for (const [start, key, span, gain, pan] of [[5.45, 50, 4.1, .093, -.32], [8.55, 57, 4.0, .072, .13], [11.84, 60, 3.1, .052, .2], [15.78, 53, 4.7, .066, -.2], [20.45, 55, 4.3, .057, .14], [23.21, 62, 4.0, .071, -.3], [28.4, 50, 6.6, .084, -.28], [29.9, 57, 5.1, .069, .33], [31.15, 62, 5.2, .104, -.14], [33.45, 66, 3.9, .059, .28], [36.2, 69, 5.8, .081, -.14], [38.1, 62, 3.6, .068, .08]]) {
    const f = pitch(key);
    add(start, span, pan, (t) => {
      const swell = smooth(t / .44) * smooth((span - t) / 1.25) * Math.exp(-.29 * t);
      const bend = .11 * Math.sin(tau * .48 * t);
      return gain * swell * (Math.sin(tau * f * t + bend) + .26 * Math.sin(tau * f * 2.001 * t) + .075 * Math.sin(tau * f * 3.02 * t));
    });
  }

  for (const [time, start, bend, pan] of [[31.2, 1430, 570, -.56], [31.61, 1610, 380, -.39], [34.0, 1670, 466, .8], [34.32, 1490, 330, .7]]) {
    add(time, .245, pan, (t) => {
      const envelope = Math.sin(Math.PI * t / .245) ** 2;
      return .035 * envelope * Math.sin(tau * (start * t + bend * t * t + .25 * Math.sin(tau * 14 * t)));
    });
  }

  const lDry = left.slice();
  const rDry = right.slice();
  const taps = [[.042, .14], [.076, .10], [.129, .078], [.169, .064], [.242, .033]].map(([time, gain]) => [Math.floor(time * sampleRate), gain]);
  for (let i = 0; i < frames; i++) {
    const t = i / sampleRate;
    const air = 1 - smooth((t - 27.9) / 3.7) * .67;
    let lEcho = 0, rEcho = 0;
    for (const [delay, strength] of taps) {
      if (i < delay) continue;
      lEcho += rDry[i - delay] * strength;
      rEcho += lDry[i - delay] * strength * .88;
    }
    const edge = smooth(t / .4) * smooth((duration - t) / 1.3);
    left[i] = Math.tanh((left[i] + air * lEcho) * 1.7) * edge;
    right[i] = Math.tanh((right[i] + air * rEcho) * 1.7) * edge;
  }
  return { left, right, sampleRate };
}

module.exports = { render, sampleRate };
