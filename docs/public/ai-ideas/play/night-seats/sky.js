(function (root) {
  'use strict';

  const DEG = Math.PI / 180;
  const DAY = 86400000;
  const MINUTE = 60000;
  const wrap = (value, cycle) => ((value % cycle) + cycle) % cycle;
  const degrees = (radians) => radians / DEG;
  const julian = (utc) => utc / DAY + 2440587.5;

  function atLocalTime(date, minute, offset) {
    const parts = /^(20\d{2})-(\d{2})-(\d{2})$/u.exec(date)?.slice(1).map(Number);
    if (!parts) throw new RangeError('请选择 2000 至 2099 年间的日期。');
    const [year, month, day] = parts;
    const instant = Date.UTC(year, month - 1, day);
    const validation = new Date(instant);
    if (validation.getUTCMonth() !== month - 1 || validation.getUTCDate() !== day) throw new RangeError('日期无效。');
    return instant + (minute - offset * 60) * MINUTE;
  }

  function timeLabel(minutes) {
    const at = wrap(Math.round(minutes), 1440);
    return `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`;
  }

  // Greenwich mean sidereal time, using the USNO linear-in-days approximation.
  const greenwich = (utc) => wrap(18.697375 + 24.065709824279 * (julian(utc) - 2451545), 24) * 15;

  function vector(ra, dec) {
    const a = ra * DEG;
    const b = dec * DEG;
    return [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)];
  }

  function precession(utc) {
    const t = (julian(utc) - 2451545) / 36525;
    // IAU 1976 equatorial precession, with the starting epoch fixed at J2000.
    const zeta = (2306.2181 + (.30188 + .017998 * t) * t) * t * DEG / 3600;
    const z = (2306.2181 + (1.09468 + .018203 * t) * t) * t * DEG / 3600;
    const theta = (2004.3109 - (.42665 + .041833 * t) * t) * t * DEG / 3600;
    const cZeta = Math.cos(zeta), sZeta = Math.sin(zeta);
    const cZ = Math.cos(z), sZ = Math.sin(z);
    const cTheta = Math.cos(theta), sTheta = Math.sin(theta);
    return ([x, y, v]) => {
      const first = x * cZeta - y * sZeta;
      const second = x * sZeta + y * cZeta;
      const tilted = first * cTheta - v * sTheta;
      return [tilted * cZ - second * sZ, tilted * sZ + second * cZ, first * sTheta + v * cTheta];
    };
  }

  function horizontal(utc, latitude, longitude) {
    const sidereal = (greenwich(utc) + longitude) * DEG;
    const phi = latitude * DEG;
    const a = Math.cos(sidereal), b = Math.sin(sidereal);
    const cosPhi = Math.cos(phi), sinPhi = Math.sin(phi);
    return ([x, y, z]) => {
      const along = a * x + b * y;
      return [a * y - b * x, cosPhi * z - sinPhi * along, sinPhi * z + cosPhi * along];
    };
  }

  function direction([east, north, up]) {
    return { azimuth: wrap(degrees(Math.atan2(east, north)), 360), altitude: degrees(Math.asin(Math.max(-1, Math.min(1, up)))) };
  }

  function project([east, north, up]) {
    const stride = 1 + up;
    return { x: -east / stride, y: -north / stride };
  }

  function segment(a, b) {
    const points = [];
    for (let i = 0; i <= 12; i++) {
      const s = i / 12;
      const point = [a[0] + s * (b[0] - a[0]), a[1] + s * (b[1] - a[1]), a[2] + s * (b[2] - a[2])];
      if (point[2] < 0) continue;
      const length = Math.hypot(...point);
      if (length > 1e-10) points.push([point[0] / length, point[1] / length, point[2] / length]);
    }
    if ((a[2] < 0) !== (b[2] < 0)) {
      const s = -a[2] / (b[2] - a[2]);
      const east = a[0] + s * (b[0] - a[0]);
      const north = a[1] + s * (b[1] - a[1]);
      const length = Math.hypot(east, north);
      if (length > 1e-10) {
        if (a[2] < 0) points.unshift([east / length, north / length, 0]);
        else points.push([east / length, north / length, 0]);
      }
    }
    return points;
  }

  function dayTrack(entry, midnight, latitude, longitude) {
    const raised = precession(midnight + DAY / 2)(entry);
    return Array.from({ length: 97 }, (_, index) => {
      const minute = index * 15;
      const coords = horizontal(midnight + minute * MINUTE, latitude, longitude)(raised);
      return { minute, ...direction(coords) };
    });
  }

  const api = { DEG, DAY, MINUTE, degrees, atLocalTime, timeLabel, greenwich, vector, precession, horizontal, direction, project, segment, dayTrack };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NightSky = api;
})(globalThis);
