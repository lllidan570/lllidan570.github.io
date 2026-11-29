(function (root, build) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = build(require('../sun-sign/dial'));
  else root.DaylightSun = build(root.SunSign);
})(globalThis, function (dial) {
  'use strict';

  const rad = Math.PI / 180;
  const bound = (value, max = 1) => Math.min(max, Math.max(-max, value));
  const longitude = (value) => (((value + 180) % 360) + 360) % 360 - 180;
  const vector = (lat, lon) => {
    const f = Math.cos(lat * rad);
    return [f * Math.cos(lon * rad), f * Math.sin(lon * rad), Math.sin(lat * rad)];
  };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  function solar(day, minutes) {
    const { declination, equation } = dial.dailySun(day, minutes);
    const lat = declination / rad;
    const lon = longitude((720 - minutes - equation) / 4);
    return { lat, lon, declination, equation, direction: vector(lat, lon) };
  }

  function altitude(position, lat, lon) {
    return Math.asin(bound(dot(position.direction, vector(lat, lon)))) / rad;
  }

  function daylight(day, lat, lon) {
    const { declination, equation } = dial.dailySun(day, 720);
    const mid = 720 - 4 * lon - equation;
    const ratio = -Math.tan(lat * rad) * Math.tan(declination);
    if (ratio <= -1) return { minutes: 1440, rise: null, set: null, kind: 'polar-day' };
    if (ratio >= 1) return { minutes: 0, rise: null, set: null, kind: 'polar-night' };
    const offset = (Math.acos(ratio) / rad) * 4;
    return { minutes: 2 * offset, rise: mid - offset, set: mid + offset, kind: 'ordinary' };
  }

  function lens(lat, lon) {
    const p = lat * rad;
    const l = lon * rad;
    const front = vector(lat, lon);
    const east = [-Math.sin(l), Math.cos(l), 0];
    const north = [-Math.sin(p) * Math.cos(l), -Math.sin(p) * Math.sin(l), Math.cos(p)];
    function invert(x, y) {
      const sq = 1 - x * x - y * y;
      if (sq < 0) return null;
      const z = Math.sqrt(sq);
      return [x * east[0] + y * north[0] + z * front[0], x * east[1] + y * north[1] + z * front[1], x * east[2] + y * north[2] + z * front[2]];
    }
    function show(dir) { return { x: dot(dir, east), y: dot(dir, north), visible: dot(dir, front) >= 0 }; }
    return { invert, show };
  }

  function locate(dir) {
    return { lat: Math.asin(bound(dir[2])) / rad, lon: longitude(Math.atan2(dir[1], dir[0]) / rad) };
  }

  return { rad, longitude, vector, dot, solar, altitude, daylight, lens, locate, formatTime: dial.formatTime };
});
