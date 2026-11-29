(function (root) {
  'use strict';

  const MAX_TEXT = 96;
  const scales = {
    pentatonic: { root: 55, intervals: [0, 2, 4, 7, 9] },
    dorian: { root: 53, intervals: [0, 2, 3, 5, 7, 9, 10] },
    minor: { root: 55, intervals: [0, 2, 3, 5, 7, 8, 10] },
  };
  const instruments = { felt: 0, glass: 9, wind: 73 };
  const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
  const sampleRate = 32000;

  function graphemes(text) {
    const normalized = String(text).normalize('NFC');
    return segmenter ? Array.from(segmenter.segment(normalized), ({ segment }) => segment) : Array.from(normalized);
  }

  function hash(char) {
    let value = 2166136261;
    for (const point of char) value = Math.imul(value ^ point.codePointAt(0), 16777619);
    return (value ^ (value >>> 15)) >>> 0;
  }

  function timing(char) {
    if (/[。！？.!?\r\n]/u.test(char)) return { rest: 1.5, complete: true };
    if (/[，、；：,;:—…]/u.test(char)) return { rest: 0.75, complete: false };
    if (/^\s+$/u.test(char)) return { rest: 0.25, complete: false };
    if (/^\p{P}+$/u.test(char)) return { rest: 0.25, complete: false };
    return null;
  }

  function compose(text, mode = 'pentatonic') {
    const { root, intervals } = scales[mode] ?? scales.pentatonic;
    const source = graphemes(text).slice(0, MAX_TEXT);
    const tokens = [];
    const notes = [];
    let beat = 0;
    let phraseIndex = 0;
    let lastPitch = root + 12;
    let lastWasSpace = false;
    for (const [index, char] of source.entries()) {
      const pause = timing(char);
      if (pause) {
        const space = /^\s+$/u.test(char) && !pause.complete;
        if (!space || !lastWasSpace) tokens.push({ char: space ? ' ' : char, beat, duration: pause.rest, pitch: null });
        if (!space || !lastWasSpace) beat += pause.rest;
        if (pause.complete) {
          phraseIndex = 0;
          lastPitch = root + 12;
        }
        lastWasSpace = space;
        continue;
      }
      lastWasSpace = false;
      const seed = hash(char);
      const step = intervals[seed % intervals.length];
      const choices = [root + step, root + 12 + step, root + 24 + step];
      // Prefer a singable leap and a slightly higher register on the first note.
      const pitch = choices.reduce((a, b) => Math.abs(a - lastPitch) <= Math.abs(b - lastPitch) ? a : b);
      const endsPhrase = index === source.length - 1 || !!timing(source[index + 1])?.complete;
      const duration = endsPhrase ? 1.25 : phraseIndex % 4 === 0 ? 0.75 : 0.5;
      const note = { char, pitch, beat, duration, strength: phraseIndex % 4 === 0 ? 0.92 : 0.76, voice: 0 };
      notes.push(note);
      tokens.push(note);
      beat += duration;
      lastPitch = pitch;
      phraseIndex++;
    }
    if (!notes.length) return { tokens, notes, beat, root };
    const accompaniment = notes.filter((entry, i) => !i || entry.beat - notes[i - 1].beat >= 1.2 || i % 5 === 0);
    for (const [index, entry] of accompaniment.entries()) {
      const degree = [0, Math.min(2, intervals.length - 1), Math.min(3, intervals.length - 1), 0][index % 4];
      const limit = accompaniment[index + 1]?.beat ?? beat;
      notes.push({ beat: entry.beat, duration: Math.min(2, limit - entry.beat), pitch: root - 12 + intervals[degree], strength: 0.36, voice: 1 });
    }
    return { tokens, notes, beat, root };
  }

  function synthesize(score, bpm, instrument) {
    const secondsPerBeat = 60 / bpm;
    const length = Math.max(1, Math.ceil((score.beat * secondsPerBeat + 0.4) * sampleRate));
    const left = new Float32Array(length);
    const right = new Float32Array(length);
    const tau = Math.PI * 2;
    for (const note of score.notes) {
      const frequency = 440 * 2 ** ((note.pitch - 69) / 12);
      const start = Math.round(note.beat * secondsPerBeat * sampleRate);
      const sustain = note.duration * secondsPerBeat;
      const stop = Math.min(length, start + Math.ceil((sustain + 0.34) * sampleRate));
      const type = note.voice === 1 ? 'bass' : instrument;
      const azimuth = note.voice ? -0.24 : ((note.pitch % 7) - 3) * 0.105;
      const gainLeft = Math.sqrt((1 - azimuth) * 0.5) * note.strength * 0.28;
      const gainRight = Math.sqrt((1 + azimuth) * 0.5) * note.strength * 0.28;
      for (let i = start; i < stop; i++) {
        const t = (i - start) / sampleRate;
        const wave = t * tau * frequency;
        let body;
        switch (type) {
          case 'glass':
            body = Math.sin(wave) * Math.exp(-t * 2.0) + 0.30 * Math.sin(wave * 2.01) * Math.exp(-t * 4.4)
              + 0.20 * Math.sin(wave * 3.79) * Math.exp(-t * 11.0);
            break;
          case 'wind':
            body = Math.sin(wave + Math.sin(tau * 4.5 * t) * 0.09) + 0.19 * Math.sin(wave * 3) + 0.052 * Math.sin(wave * 5);
            break;
          case 'bass':
            body = Math.sin(wave) + 0.24 * Math.sin(wave * 2) * Math.exp(-t * 2);
            break;
          default:
            body = Math.sin(wave) * Math.exp(-t * 2.3) + 0.43 * Math.sin(wave * 2) * Math.exp(-t * 5)
              + 0.14 * Math.sin(wave * 3.01) * Math.exp(-t * 8.2);
        }
        const attack = type === 'wind' || type === 'bass' ? 0.035 : 0.006;
        const envelope = Math.min(1, t / attack) * Math.exp(-Math.max(0, t - sustain * 0.85) * 18);
        left[i] += body * envelope * gainLeft;
        right[i] += body * envelope * gainRight;
      }
    }
    for (let i = 0; i < length; i++) {
      left[i] = Math.tanh(left[i]);
      right[i] = Math.tanh(right[i]);
    }
    return { left, right, sampleRate };
  }

  function waveFile({ left, right, sampleRate }) {
    const channels = right ? 2 : 1;
    const stride = channels * 2;
    const file = new ArrayBuffer(44 + left.length * stride);
    const bytes = new DataView(file);
    const word = (index, text) => Array.from(text).forEach((char, i) => bytes.setUint8(index + i, char.charCodeAt(0)));
    word(0, 'RIFF');
    bytes.setUint32(4, file.byteLength - 8, true);
    word(8, 'WAVEfmt ');
    bytes.setUint32(16, 16, true);
    bytes.setUint16(20, 1, true);
    bytes.setUint16(22, channels, true);
    bytes.setUint32(24, sampleRate, true);
    bytes.setUint32(28, sampleRate * stride, true);
    bytes.setUint16(32, stride, true);
    bytes.setUint16(34, 16, true);
    word(36, 'data');
    bytes.setUint32(40, left.length * stride, true);
    for (let i = 0; i < left.length; i++) {
      const base = 44 + i * stride;
      bytes.setInt16(base, Math.round(left[i] * 32760), true);
      if (right) bytes.setInt16(base + 2, Math.round(right[i] * 32760), true);
    }
    return file;
  }

  function dynamicInt(value) {
    const bytes = [value & 127];
    while ((value >>>= 7) > 0) bytes.unshift((value & 127) | 128);
    return bytes;
  }

  function midiFile(score, bpm, instrument) {
    const tempo = Math.round(60_000_000 / bpm);
    const ticksPerBeat = 480;
    const message = [0, 0xff, 0x51, 3, tempo >>> 16, (tempo >>> 8) & 255, tempo & 255,
      0, 0xc0, instruments[instrument] ?? 0, 0, 0xc1, 32];
    const events = [];
    for (const note of score.notes) {
      const tick = Math.round(note.beat * ticksPerBeat);
      events.push({ tick, status: 0x90, note, level: Math.round(note.strength * 96) });
      events.push({ tick: tick + Math.round(note.duration * ticksPerBeat * 0.91), status: 0x80, note, level: 0 });
    }
    events.sort((a, b) => a.tick - b.tick || a.status - b.status);
    let prior = 0;
    for (const { tick, status, note, level } of events) {
      message.push(...dynamicInt(tick - prior), status + note.voice, note.pitch, level);
      prior = tick;
    }
    message.push(...dynamicInt(Math.max(0, Math.round(score.beat * ticksPerBeat) - prior)), 0xff, 0x2f, 0);
    const size = message.length;
    return Uint8Array.from([77, 84, 104, 100, 0, 0, 0, 6, 0, 0, 0, 1, ticksPerBeat >>> 8, ticksPerBeat & 255,
      77, 84, 114, 107, size >>> 24, (size >>> 16) & 255, (size >>> 8) & 255, size & 255, ...message]);
  }

  const library = { MAX_TEXT, graphemes, compose, synthesize, waveFile, midiFile };
  if (typeof module === 'object' && module.exports) module.exports = library;
  else root.TextMusic = library;
})(globalThis);
