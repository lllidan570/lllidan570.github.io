(function (root) {
  'use strict';

  const angle = Math.PI / 180;
  const DAY = 86400000;
  const TURN = 1440;
  const RADIUS = 108;
  const beijing = Object.freeze({ latitude: 39 + 54 / 60 + 22 / 3600, longitude: 116 + 23 / 60 + 28 / 3600, zone: 8 });
  const normalize = (minutes) => ((minutes % TURN) + TURN) % TURN;

  function formatTime(minutes) {
    const time = normalize(Math.round(minutes));
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(Math.floor(time / 60))}:${pad(time % 60)}`;
  }

  function dateParts(value) {
    const match = /^(20\d\d)-(\d\d)-(\d\d)$/.exec(value);
    if (!match) throw new RangeError('日期须在 2000 至 2099 年之间。');
    const [year, month, day] = match.slice(1).map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day || date.getUTCFullYear() !== year) throw new RangeError('请选择有效日期。');
    const beginning = Date.UTC(year, 0, 1);
    return { year, month, day, index: (date.valueOf() - beginning) / DAY, length: (Date.UTC(year + 1, 0, 1) - beginning) / DAY };
  }

  // NOAA's fractional-year approximation. The daily guide uses noon by default.
  function dailySun(value, minutes = 720) {
    const { index, length } = dateParts(value);
    const gamma = 2 * Math.PI * (index + (minutes - 720) / TURN) / length;
    const c1 = Math.cos(gamma), s1 = Math.sin(gamma);
    const c2 = Math.cos(2 * gamma), s2 = Math.sin(2 * gamma);
    const c3 = Math.cos(3 * gamma), s3 = Math.sin(3 * gamma);
    const declination = .006918 - .399912 * c1 + .070257 * s1 - .006758 * c2 + .000907 * s2 - .002697 * c3 + .00148 * s3;
    const equation = 229.18 * (.000075 + .001868 * c1 - .032077 * s1 - .014615 * c2 - .040849 * s2);
    return { declination, equation };
  }

  const halfHeight = (lat, radius = RADIUS) => Math.abs(radius * Math.sin(lat * angle));

  function dialPoint(lat, solarMinutes, radius = RADIUS) {
    const hour = (solarMinutes / 4 - 180) * angle;
    return { x: radius * Math.sin(hour), y: radius * Math.sin(lat * angle) * Math.cos(hour) };
  }

  const pinMark = (lat, declination, radius = RADIUS) => radius * Math.cos(lat * angle) * Math.tan(declination);
  const correction = (lon, zone, equation) => 60 * zone - 4 * lon - equation;

  function shadow({ latitude, longitude, zone }, value, clockMinutes, pinHeight, radius = RADIUS) {
    const { declination, equation } = dailySun(value);
    const difference = correction(longitude, zone, equation);
    const solarMinutes = normalize(clockMinutes - difference);
    const hour = (solarMinutes / 4 - 180) * angle;
    const phi = latitude * angle;
    const cosDeclination = Math.cos(declination);
    const sinAltitude = Math.sin(phi) * Math.sin(declination) + Math.cos(phi) * cosDeclination * Math.cos(hour);
    const altitude = Math.asin(Math.max(-1, Math.min(1, sinAltitude)));
    const base = { x: 0, y: pinMark(latitude, declination, radius) };
    const reading = dialPoint(latitude, solarMinutes, radius);
    const neededHeight = radius * Math.max(0, sinAltitude) / cosDeclination;
    const reach = altitude > 0 ? pinHeight / neededHeight : 0;
    const tip = reach ? { x: reading.x * reach, y: base.y + (reading.y - base.y) * reach } : null;
    return { base, reading, tip, reach, neededHeight, altitude, declination, difference, solarMinutes, noon: normalize(720 + difference) };
  }

  function guideRows(year, location = beijing) {
    const { latitude, longitude, zone } = location;
    return Array.from({ length: 12 }, (_, i) => [1, 11, 21].map((day) => {
      const stamp = `${year}-${String(i + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const { declination, equation } = dailySun(stamp);
      return { day, y: pinMark(latitude, declination), correction: correction(longitude, zone, equation) };
    }));
  }

  const api = { angle, RADIUS, beijing, formatTime, dateParts, dailySun, dialPoint, pinMark, halfHeight, correction, shadow, guideRows };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SunSign = api;
})(globalThis);
