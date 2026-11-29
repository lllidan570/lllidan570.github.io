(function (root, build) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = build();
  else root.ClockRhythm = build();
})(globalThis, function () {
  'use strict';

  const hitLimit = .29;
  const maximumSeconds = 60;
  const instruments = [
    { key: 'metal', name: '铝片', color: '#ffc675', pan: -.31, duration: .64 },
    { key: 'wood', name: '木梆', color: '#91def3', pan: .26, duration: .22 },
    { key: 'drum', name: '鼓皮', color: '#ef96c1', pan: -.04, duration: .36 },
  ];

  const presets = [
    { name: '逐个迟到', tempo: 112, beats: [[2, 0, 1, 0, 0], [1, 0, 0, 2, 0, 1, 0], [2, 0, 0, 0, 1, 0, 0, 0]], levels: [.64, .72, .88] },
    { name: '桥上三种脚步', tempo: 98, beats: [[2, 0, 0, 1, 0, 0], [2, 0, 0, 0, 1, 0, 2, 0, 0, 0], [2, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 2, 0, 0]], levels: [.59, .58, .9] },
    { name: '一起准点', tempo: 121, beats: [[2, 0, 1, 0], [0, 1, 0, 2], [2, 0, 0, 0]], levels: [.51, .46, .88] },
  ];

  function fromPreset(index) {
    const source = presets[index];
    return { version: 1, tempo: source.tempo, tracks: source.beats.map((steps, i) => ({ steps: [...steps], level: source.levels[i], mute: false })) };
  }

  function validate(value) {
    if (!value || value.version !== 1 || !Number.isInteger(value.tempo) || value.tempo < 60 || value.tempo > 180 ||
      !Array.isArray(value.tracks) || value.tracks.length !== instruments.length) throw new Error('Invalid tempo or project');
    const tracks = value.tracks.map((track) => {
      if (!track || !Array.isArray(track.steps) || track.steps.length < 2 || track.steps.length > 16 ||
          track.steps.some((step) => step !== 0 && step !== 1 && step !== 2) ||
          !Number.isFinite(track.level) || track.level < 0 || track.level > 1 || typeof track.mute !== 'boolean') {
        throw new Error('Invalid rhythm track');
      }
      return { steps: [...track.steps], level: track.level, mute: track.mute };
    });
    return { version: 1, tempo: value.tempo, tracks };
  }

  function gcd(a, b) {
    while (b) [a, b] = [b, a % b];
    return a;
  }

  function cycle(pattern) {
    return pattern.tracks.reduce((lcm, { steps }) => lcm / gcd(lcm, steps.length) * steps.length, 1);
  }

  function secondsPerStep(tempo) { return 15 / tempo; }

  function hits(pattern, step) {
    const triggered = [];
    for (const [i, { steps, level, mute }] of pattern.tracks.entries()) {
      const strike = steps[step % steps.length];
      if (strike && level > 0 && !mute) {
        triggered.push({ instrument: i, strength: strike, amount: level * hitLimit * (strike === 1 ? .58 : 1) });
      }
    }
    return triggered;
  }

  function channelGains(i) {
    const polar = (instruments[i].pan + 1) * Math.PI / 4;
    return [Math.cos(polar), Math.sin(polar)];
  }

  function kit(sampleRate) {
    const tau = 2 * Math.PI;
    return instruments.map(({ key, duration }, drum) => {
      const sound = new Float32Array(Math.floor(duration * sampleRate));
      let seed = 7564 + drum * 2853;
      let slow = 0;
      for (let i = 0; i < sound.length; i++) {
        const t = i / sampleRate;
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const white = seed / 2147483648 - 1;
        slow += .079 * (white - slow);
        const flutter = white - slow;
        let wave;
        if (key === 'metal') {
          wave = .57 * Math.sin(tau * 572 * t) * Math.exp(-8.1 * t) + .21 * Math.sin(tau * 1399 * t + .25) * Math.exp(-17 * t) +
            .13 * Math.sin(tau * 1979 * t) * Math.exp(-29 * t) + .06 * flutter * Math.exp(-100 * t);
        } else if (key === 'wood') {
          wave = .59 * Math.sin(tau * 554 * t) * Math.exp(-45 * t) + .27 * Math.sin(tau * 983 * t + .19) * Math.exp(-64 * t) +
            .13 * flutter * Math.exp(-108 * t);
        } else {
          const falling = tau * (53 * t + (95 / 34) * (1 - Math.exp(-34 * t)));
          wave = .78 * Math.sin(falling) * Math.exp(-12 * t) + .12 * Math.sin(falling * 1.53) * Math.exp(-22 * t) +
            .11 * slow * Math.exp(-25 * t);
        }
        const smooth = Math.min(1, t * 460, (duration - t) * 95);
        sound[i] = wave * smooth;
      }
      return sound;
    });
  }

  function render(pattern, { sampleRate = 44100, excerpt = 0 } = {}) {
    const duration = secondsPerStep(pattern.tempo);
    const loop = !excerpt;
    const length = loop ? cycle(pattern) * duration : excerpt;
    if (length > maximumSeconds || length <= 0) throw new RangeError('Export must fit within one minute');
    const count = Math.round(length * sampleRate);
    const beats = loop ? cycle(pattern) : Math.ceil(length / duration);
    const left = new Float32Array(count);
    const right = new Float32Array(count);
    const samples = kit(sampleRate);
    const panning = instruments.map((_, i) => channelGains(i));
    for (let step = 0; step < beats; step++) {
      const first = Math.round(step * duration * sampleRate);
      for (const { instrument, amount } of hits(pattern, step)) {
        const sound = samples[instrument];
        const [panL, panR] = panning[instrument];
        for (let i = 0; i < sound.length; i++) {
          const index = first + i;
          if (!loop && index >= count) break;
          const at = index % count;
          left[at] += sound[i] * amount * panL;
          right[at] += sound[i] * amount * panR;
        }
      }
    }
    if (!loop) {
      const fade = Math.min(count, Math.round(.095 * sampleRate));
      for (let i = 0; i < fade; i++) {
        left[count - 1 - i] *= i / fade;
        right[count - 1 - i] *= i / fade;
      }
    }
    return { left, right, sampleRate, beats, length };
  }

  return { instruments, presets, maximumSeconds, fromPreset, validate, cycle, secondsPerStep, hits, channelGains, kit, render };
});
