(function (root) {
  'use strict';

  function resample(channels, sourceRate, sampleRate, maximum) {
    if (!channels.length || !channels[0].length || !(sourceRate > 0 && sampleRate > 0 && maximum > 0) ||
        channels.some((channel) => channel.length !== channels[0].length)) throw new RangeError('音频为空或格式不受支持。');
    const ratio = sampleRate / sourceRate;
    const cutoff = Math.min(1, ratio) * .89;
    const radius = Math.ceil(Math.min(256, 9 / cutoff));
    const length = Math.min(maximum, Math.max(1, Math.round(channels[0].length * ratio)));
    const inputLength = Math.min(channels[0].length, Math.ceil(length / ratio + radius));
    const mono = new Float32Array(inputLength);
    for (const channel of channels) {
      for (let i = 0; i < mono.length; i++) mono[i] += channel[i] / channels.length;
    }
    if (sourceRate === sampleRate) return mono.subarray(0, length);

    const phases = 72;
    const kernels = Array.from({ length: phases }, (_, phase) => Float64Array.from({ length: 2 * radius + 1 }, (_, index) => {
      const t = index - radius - phase / phases;
      if (Math.abs(t) > radius) return 0;
      const limit = Math.PI * t / radius;
      const filter = Math.PI * t * cutoff;
      const sinc = filter ? Math.sin(filter) / filter : 1;
      return cutoff * sinc * (.42 + .5 * Math.cos(limit) + .08 * Math.cos(2 * limit));
    }));

    const wave = new Float32Array(length);
    for (let i = 0; i < wave.length; i++) {
      const center = i / ratio;
      const first = Math.floor(center) - radius;
      const tap = kernels[Math.floor((center - Math.floor(center)) * phases)];
      let sum = 0;
      let density = 0;
      for (let j = Math.max(0, -first); j < tap.length && first + j < mono.length; j++) {
        sum += mono[first + j] * tap[j];
        density += tap[j];
      }
      wave[i] = Math.max(-1, Math.min(1, density ? sum / density : 0));
    }
    return wave;
  }

  if (typeof module === 'object' && module.exports) module.exports = { resample };
  else root.PaperAudioBandlimit = { resample };
})(globalThis);
