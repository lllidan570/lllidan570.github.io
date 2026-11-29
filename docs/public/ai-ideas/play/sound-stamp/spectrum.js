(function (root) {
  'use strict';

  const columns = 315;
  const rows = 142;
  const maxSeconds = 24;
  const clamp = (n, min, max) => Math.max(min, Math.min(n, max));

  function transform(size) {
    if (!Number.isInteger(size) || size < 2 || (size & (size - 1))) throw new Error('FFT length must be a power of two');
    const reverse = new Uint32Array(size);
    for (let i = 1; i < size; i++) reverse[i] = (reverse[i >>> 1] >>> 1) | ((i & 1) * (size >>> 1));
    const cosine = Float64Array.from({ length: size / 2 }, (_, k) => Math.cos(-2 * Math.PI * k / size));
    const sine = Float64Array.from({ length: size / 2 }, (_, k) => Math.sin(-2 * Math.PI * k / size));
    return function fft(real, imaginary) {
      for (let i = 0; i < size; i++) {
        const other = reverse[i];
        if (other <= i) continue;
        [real[i], real[other]] = [real[other], real[i]];
        [imaginary[i], imaginary[other]] = [imaginary[other], imaginary[i]];
      }
      for (let span = 2; span <= size; span *= 2) {
        const half = span / 2;
        const stride = size / span;
        for (let from = 0; from < size; from += span) {
          for (let j = 0; j < half; j++) {
            const a = from + j;
            const b = a + half;
            const w = j * stride;
            const re = cosine[w] * real[b] - sine[w] * imaginary[b];
            const im = sine[w] * real[b] + cosine[w] * imaginary[b];
            real[b] = real[a] - re;
            imaginary[b] = imaginary[a] - im;
            real[a] += re;
            imaginary[a] += im;
          }
        }
      }
    };
  }

  function readWindow(audio, start = 0, maximum = maxSeconds) {
    const rate = audio.sampleRate;
    const begin = clamp(Math.round(start * rate), 0, Math.max(0, audio.left.length - 1));
    const end = Math.min(audio.left.length, begin + Math.max(1, Math.round(maximum * rate)));
    const left = audio.left.subarray(begin, end);
    return { left, right: audio.right === audio.left ? left : audio.right.subarray(begin, end), sampleRate: rate, start: begin / rate };
  }

  function analyze(audio) {
    const rate = audio.sampleRate;
    const length = audio.left.length;
    if (!length || length !== audio.right.length || rate < 800) throw new Error('Expected nonempty matching audio channels');
    const time = length / rate;
    const bins = 2 ** clamp(Math.ceil(Math.log2(rate / 23)), 8, 12);
    const fft = transform(bins);
    const mono = audio.left === audio.right;
    const real = new Float64Array(bins);
    const imag = new Float64Array(bins);
    const secondReal = mono ? null : real.slice();
    const secondImag = mono ? null : imag.slice();
    const window = Float64Array.from({ length: bins }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (bins - 1)));
    const energy = 2 / window.reduce((sum, weight) => sum + weight, 0);
    const minimumHz = Math.max(80, rate / bins * 2);
    const maximumHz = Math.min(12000, rate / 2);
    const hzAt = (i) => minimumHz * (maximumHz / minimumHz) ** (i / rows);
    const levels = Array.from({ length: rows }, (_, i) => {
      const lo = Math.max(1, Math.round(hzAt(i) * bins / rate));
      const hi = Math.min(bins / 2, Math.max(lo, Math.round(hzAt(i + 1) * bins / rate) - 1));
      return { lo, hi };
    });
    const decibels = new Float32Array(columns * rows);
    const low = new Float32Array(columns);
    const high = low.slice();

    for (let x = 0; x < columns; x++) {
      const first = Math.min(length - 1, Math.floor(x / columns * length));
      const last = Math.max(first + 1, Math.floor((x + 1) / columns * length));
      let minSample = 1;
      let maxSample = -1;
      for (let i = first; i < last; i++) {
        minSample = Math.min(minSample, audio.left[i], audio.right[i]);
        maxSample = Math.max(maxSample, audio.left[i], audio.right[i]);
      }
      low[x] = minSample;
      high[x] = maxSample;
      const anchor = Math.round(x / (columns - 1) * (length - 1)) - bins / 2;
      imag.fill(0);
      secondImag?.fill(0);
      for (let i = 0; i < bins; i++) {
        real[i] = (audio.left[anchor + i] ?? 0) * window[i];
        if (secondReal) secondReal[i] = (audio.right[anchor + i] ?? 0) * window[i];
      }
      fft(real, imag);
      if (secondReal) fft(secondReal, secondImag);
      for (let row = 0; row < rows; row++) {
        const { lo, hi } = levels[row];
        let brightest = 0;
        for (let k = lo; k <= hi; k++) {
          const a = real[k] ** 2 + imag[k] ** 2;
          const amplitude = secondReal ? (a + secondReal[k] ** 2 + secondImag[k] ** 2) * 0.5 : a;
          brightest = Math.max(brightest, amplitude);
        }
        decibels[(rows - 1 - row) * columns + x] = 20 * Math.log10(Math.max(1e-6, Math.sqrt(brightest) * energy));
      }
    }
    return { columns, rows, time, minimumHz, maximumHz, decibels, low, high, hzAt };
  }

  const library = { transform, readWindow, analyze, maxSeconds };
  if (typeof module === 'object' && module.exports) module.exports = library;
  else root.SoundStamp = library;
})(globalThis);
