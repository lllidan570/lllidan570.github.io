(function (root) {
  'use strict';

  const long = 79;
  const short = 40;
  const crank = 55;
  const sweep = 86;
  const tolerance = 2;
  const inverse = long ** 2 - short ** 2;
  const guide = inverse / (2 * crank);
  const rad = Math.PI / 180;
  const O = Object.freeze({ x: 0, y: 0 });
  const C = Object.freeze({ x: crank, y: 0 });
  const members = [['O', 'U', 'arm'], ['O', 'V', 'arm'], ['U', 'P', 'side'], ['V', 'P', 'side'], ['U', 'Q', 'side'], ['V', 'Q', 'variable'], ['C', 'P', 'driver']];

  function pose(degrees, error = 0) {
    if (!Number.isFinite(degrees) || Math.abs(degrees) > sweep || !Number.isFinite(error) || Math.abs(error) > tolerance) throw new RangeError('角度或单杆长度偏差超出展示范围。');
    const angle = degrees * rad;
    const P = { x: crank + crank * Math.cos(angle), y: crank * Math.sin(angle) };
    const distance = Math.hypot(P.x, P.y);
    const ex = P.x / distance;
    const ey = P.y / distance;
    const axial = (long ** 2 + distance ** 2 - short ** 2) / (2 * distance);
    const half = Math.sqrt(long ** 2 - axial ** 2);
    const U = { x: ex * axial - ey * half, y: ey * axial + ex * half };
    const V = { x: ex * axial + ey * half, y: ey * axial - ex * half };
    const separation = 2 * half;
    const along = (short ** 2 - (short + error) ** 2 + separation ** 2) / (2 * separation);
    const offset = half - along;
    const radial = axial - Math.sqrt(short ** 2 - along ** 2);
    const Q = { x: ex * radial - ey * offset, y: ey * radial + ex * offset };
    return { O, C, P, Q, U, V, degrees, error, drift: Q.x - guide };
  }

  function trace(error, samples = 345) {
    return Array.from({ length: samples }, (_, i) => pose(-sweep + (2 * sweep * i) / (samples - 1), error));
  }

  function csv(error) {
    const table = ['angle_deg,input_x_mm,input_y_mm,pen_x_mm,pen_y_mm,pen_x_minus_ideal_mm'];
    for (const a of trace(error)) table.push([a.degrees, a.P.x, a.P.y, a.Q.x, a.Q.y, a.drift].map((value) => (Math.abs(value) < 1e-9 ? 0 : value).toFixed(5)).join(','));
    return table.join('\r\n') + '\r\n';
  }

  const api = { long, short, crank, sweep, tolerance, inverse, guide, rad, members, pose, trace, csv };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CircleLine = api;
})(globalThis);
