'use strict';

const TheatreSounds = (() => {
  const types = {
    wood: { duration: .35, partials: [[397, .65, 36], [633, .25, 47], [1058, .13, 58]] },
    china: { duration: .58, partials: [[958, .58, 10], [1607, .28, 19], [2964, .1, 25]] },
    brass: { duration: .65, partials: [[506, .62, 6], [872, .24, 11], [1603, .15, 18]] },
    exit: { duration: .43, partials: [[761, .51, 14], [983, .24, 18], [1482, .13, 22]] },
    wall: { duration: .19, partials: [[190, .52, 35], [271, .24, 45], [483, .2, 68]] },
  };

  function create(ctx) {
    const buffers = new Map(Object.entries(types).map(([name, { duration, partials }]) => {
      const buffer = ctx.createBuffer(1, Math.floor(duration * ctx.sampleRate), ctx.sampleRate);
      const points = buffer.getChannelData(0);
      for (let i = 0; i < points.length; i++) {
        const at = i / ctx.sampleRate;
        const tap = Math.min(1, at * 640, (duration - at) * 75);
        points[i] = tap * partials.reduce((wave, [frequency, strength, decay]) => wave + strength * Math.sin(2 * Math.PI * frequency * at) * Math.exp(-decay * at), 0);
      }
      return [name, buffer];
    }));
    const queue = new Set();
    const panFor = [0, .79, 0, -.79];

    function play(name, at, strength, side) {
      const voice = ctx.createBufferSource();
      const gain = ctx.createGain();
      voice.buffer = buffers.get(name);
      gain.gain.value = strength;
      voice.connect(gain);
      const pan = ctx.createStereoPanner?.();
      if (pan) {
        gain.connect(pan);
        pan.pan.value = panFor[side];
        pan.connect(ctx.destination);
      } else gain.connect(ctx.destination);
      queue.add(voice);
      voice.onended = () => { queue.delete(voice); voice.disconnect(); gain.disconnect(); pan?.disconnect(); };
      voice.start(at);
    }

    function stop() {
      for (const voice of queue) voice.stop(ctx.currentTime + .008);
      queue.clear();
    }

    function target(cue, family) {
      const at = ctx.currentTime + .096 + Math.min(12, cue.distance) * .043;
      const strength = .17 / (1 + cue.distance * .105);
      const pattern = cue.relative === 0 ? [0, .215] : cue.relative === 2 ? [0, .126, .252] : [0];
      for (const offset of pattern) play(family, at + offset, strength, cue.relative);
    }

    function echoes(rays) {
      const now = ctx.currentTime;
      for (const { relative, distance } of rays) {
        if (!distance) continue;
        const delay = .12 + Math.min(distance, 12) * .067;
        play('wall', now + delay + relative * .047, .105 / (1 + distance * .24), relative);
      }
    }

    return { stop, target, echoes };
  }

  return { create };
})();
