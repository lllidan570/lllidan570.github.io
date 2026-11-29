(function (root, build) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = build(require('./rhythm'));
  else root.ClockTransport = build(root.ClockRhythm);
})(globalThis, function (rhythm) {
  'use strict';

  function create(context, readPattern) {
    const samples = rhythm.kit(context.sampleRate).map((sound, instrument) => {
      const track = context.createBuffer(2, sound.length, context.sampleRate);
      rhythm.channelGains(instrument).forEach((pan, side) => {
        const channel = track.getChannelData(side);
        for (let i = 0; i < channel.length; i++) channel[i] = sound[i] * pan;
      });
      return track;
    });
    const active = new Set();
    let channel;
    let anchor = 0;
    let cell = 0;
    let next = 0;
    let timer = null;
    let playing = false;

    function strike(hit, when) {
      const voice = context.createBufferSource();
      const gain = context.createGain();
      const entry = { voice, when, channel };
      voice.buffer = samples[hit.instrument];
      gain.gain.value = hit.amount;
      voice.connect(gain);
      gain.connect(channel);
      voice.onended = () => { active.delete(entry); voice.disconnect(); gain.disconnect(); };
      active.add(entry);
      voice.start(when);
    }

    function pump() {
      if (!playing) return;
      const now = context.currentTime;
      if (anchor + next * cell < now - .024) next = Math.max(next, Math.ceil((now - .001 - anchor) / cell));
      while (anchor + next * cell < now + .103) {
        const when = Math.max(now, anchor + next * cell);
        for (const event of rhythm.hits(readPattern(), next)) strike(event, when);
        next++;
      }
    }

    function start() {
      if (playing) return;
      playing = true;
      channel = context.createGain();
      channel.connect(context.destination);
      cell = rhythm.secondsPerStep(readPattern().tempo);
      anchor = context.currentTime + .058;
      next = 0;
      pump();
      timer = setInterval(pump, 25);
    }

    function position() { return playing ? Math.max(0, (context.currentTime - anchor) / cell) : 0; }

    function stop() {
      if (!playing) return;
      playing = false;
      clearInterval(timer);
      timer = null;
      const now = context.currentTime;
      const former = channel;
      former.gain.setTargetAtTime(0, now, .006);
      for (const { voice, channel: connected } of active) if (connected === former) voice.stop(now + .029);
      setTimeout(() => former.disconnect(), 60);
    }

    function retime() {
      if (!playing) return;
      const now = context.currentTime;
      const at = (now - anchor) / cell;
      const duration = rhythm.secondsPerStep(readPattern().tempo);
      if (duration === cell) return;
      for (const { voice, when, channel: connected } of active) if (connected === channel && when > now + .001) voice.stop(now);
      cell = duration;
      if (at >= 0) anchor = now - at * cell;
      next = Math.max(0, Math.floor(at) + 1);
      pump();
    }

    return { start, stop, position, retime, get playing() { return playing; } };
  }

  return { create };
});
