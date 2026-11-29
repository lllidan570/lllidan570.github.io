'use strict';

(function expose() {
  const tau = Math.PI * 2;
  const presets = { reverse: 72, still: 90, forward: 24 };

  function readings(rpm, fps, spokes, marked) {
    const repeats = marked ? 1 : spokes;
    const pitch = 360 / repeats;
    const advance = rpm * 6 / fps;
    let folded = advance - pitch * Math.floor(advance / pitch + 0.5);
    if (Math.abs(folded) < 1e-9) folded = 0;
    const ambiguous = Math.abs(Math.abs(folded) - pitch / 2) < 1e-9;
    return { advance, pitch, folded, ambiguous, apparent: folded * fps / 6 };
  }

  function dial(context, x, y, radius, turns, spokes, marked) {
    context.save();
    context.translate(x, y);
    context.rotate((turns % 1) * tau);
    context.beginPath();
    context.arc(0, 0, radius, 0, tau);
    context.fillStyle = '#f3e6cc';
    context.fill();
    context.lineWidth = radius * 0.082;
    context.strokeStyle = '#1e4250';
    context.stroke();
    context.strokeStyle = '#759796';
    context.lineWidth = radius * 0.035;
    context.beginPath();
    context.arc(0, 0, radius * 0.835, 0, tau);
    context.stroke();

    for (let spoke = 0; spoke < spokes; spoke++) {
      const angle = tau * spoke / spokes - Math.PI / 2;
      const dx = Math.cos(angle) * radius;
      const dy = Math.sin(angle) * radius;
      const tracking = marked && spoke === 0;
      const ink = tracking ? '#ad4038' : '#285766';
      context.beginPath();
      context.moveTo(dx * 0.2, dy * 0.2);
      context.quadraticCurveTo(dx * 0.41 - dy * 0.18, dy * 0.41 + dx * 0.18, dx * 0.77, dy * 0.77);
      context.strokeStyle = ink;
      context.lineWidth = radius * 0.078;
      context.lineCap = 'round';
      context.stroke();
      context.beginPath();
      context.arc(dx * 0.94, dy * 0.94, radius * 0.035, 0, tau);
      context.fillStyle = tracking ? '#fa6955' : '#1e4250';
      context.fill();
    }

    context.fillStyle = '#1e4250';
    context.beginPath();
    context.arc(0, 0, radius * 0.22, 0, tau);
    context.fill();
    context.fillStyle = '#f3e6cc';
    context.beginPath();
    context.arc(0, 0, radius * 0.073, 0, tau);
    context.fill();
    context.restore();
  }

  function contactSheet(context, start, rpm, fps, spokes, marked) {
    const width = 980;
    context.fillStyle = '#17343f';
    context.fillRect(0, 0, width, 222);
    for (let frame = 0; frame < 6; frame++) {
      const x = 18 + frame * 159;
      const index = start + frame;
      context.fillStyle = '#e1d9c5';
      context.fillRect(x, 30, 150, 160);
      dial(context, x + 75, 102, 52, index * rpm / 60 / fps, spokes, marked);
      context.fillStyle = '#17343f';
      context.font = '14px monospace';
      context.fillText(`${String(index).padStart(2, '0')}  ${(index / fps).toFixed(3)}s`, x + 13, 170);
      context.fillStyle = '#948777';
      context.fillRect(x + 61, 12, 29, 7);
      context.fillRect(x + 61, 203, 29, 7);
    }
  }

  const api = { presets, readings, dial, contactSheet };
  if (typeof module !== 'undefined') module.exports = api;
  else globalThis.ReverseWheel = api;
})();
