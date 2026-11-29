(function (root) {
  'use strict';

  const sampleRate = 24000;
  const duration = 6.4;
  const tau = 2 * Math.PI;
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

  function demo() {
    const wave = new Float32Array(duration * sampleRate);
    let seed = 16777;
    const noise = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2 ** 31 - 1;
    };

    function add(start, length, voice) {
      const first = Math.round(start * sampleRate);
      const count = Math.min(wave.length - first, Math.floor(length * sampleRate));
      for (let i = 0; i < count; i++) wave[first + i] += voice(i / sampleRate);
    }

    const melody = [[.18, 62, .78], [.49, 69, .64], [.94, 74, .84], [1.40, 76, .62], [1.75, 77, .83], [2.36, 72, .70], [2.91, 69, .53], [3.25, 65, .70], [3.75, 67, .57], [4.16, 71, .68], [4.63, 76, .76], [5.10, 74, .88]];
    for (const [at, note, volume] of melody) {
      const f = hz(note);
      add(at, 1.15, (t) => {
        const onset = Math.min(1, t * 180);
        const root = Math.sin(tau * f * t) * Math.exp(-t * 4.7);
        const second = .28 * Math.sin(tau * f * 2.014 * t) * Math.exp(-t * 9.8);
        const metal = .115 * Math.sin(tau * (f * 3.68) * t) * Math.exp(-t * 39);
        return volume * .54 * onset * (root + second + metal);
      });
      add(at + .122, .54, (t) => .056 * volume * Math.min(1, 70 * t) * Math.sin(tau * f * t) * Math.exp(-t * 6.5));
    }
    const bass = [[.00, 38], [.87, 45], [1.69, 41], [2.54, 43], [3.43, 36], [4.26, 43], [5.08, 38]];
    for (const [at, note] of bass) {
      const f = hz(note);
      add(at, 1.25, (t) => .19 * Math.min(1, t * 36) * Math.exp(-3.9 * t) * (Math.sin(tau * f * t) + .25 * Math.sin(tau * (f * 2) * t)));
      let shaded = 0;
      add(at + .021, .105, (t) => {
        shaded = .78 * shaded + .22 * noise();
        return .16 * shaded * Math.exp(-48 * t) * Math.min(1, 450 * t);
      });
    }
    for (let i = 0; i < wave.length; i++) {
      const t = i / sampleRate;
      wave[i] = Math.tanh(wave[i] * 1.23) * Math.max(0, Math.min(1, t * 90, (duration - t) * 4.8));
    }
    return { wave, sampleRate, name: '拎灯上楼' };
  }

  if (typeof module === 'object' && module.exports) module.exports = { demo };
  else root.PaperScore = { demo };
})(globalThis);
