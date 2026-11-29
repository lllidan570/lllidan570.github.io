(function (root) {
  'use strict';

  // AU and the sidereal year divided by 2π give a solar gravitational parameter of 1.
  const DAYS_PER_TIME = 365.256 / (2 * Math.PI);
  const KM_PER_SECOND = 29.7847;
  const SUN_RADIUS = 0.00465047;
  const TAU = Math.PI * 2;

  function fromEllipse(near, far, anomaly, rotation) {
    const eccentricity = (far - near) / (far + near);
    const p = near * (1 + eccentricity);
    const r = p / (1 + eccentricity * Math.cos(anomaly));
    const angle = rotation + anomaly;
    return {
      x: r * Math.cos(angle), y: r * Math.sin(angle),
      vx: (-Math.sin(angle) - eccentricity * Math.sin(rotation)) / Math.sqrt(p),
      vy: (Math.cos(angle) + eccentricity * Math.cos(rotation)) / Math.sqrt(p),
    };
  }

  function initialState(preset) {
    if (preset === 'circular') return fromEllipse(1, 1, 0.68, 0);
    if (preset === 'escape') return { x: 0.75, y: -0.29, vx: 0.72, vy: 1.53 };
    return fromEllipse(0.68, 1.76, 1.03, -0.36);
  }

  function acceleration(x, y) {
    const r = Math.hypot(x, y);
    const multiplier = -1 / (r * r * r);
    return { x: multiplier * x, y: multiplier * y };
  }

  function rk4(state, dt) {
    const { x, y, vx, vy } = state;
    const half = dt / 2;
    const a = acceleration(x, y);
    const b = acceleration(x + half * vx, y + half * vy);
    const c = acceleration(x + half * (vx + half * a.x), y + half * (vy + half * a.y));
    const d = acceleration(x + dt * (vx + half * b.x), y + dt * (vy + half * b.y));
    return {
      x: x + dt * (vx + dt * (a.x + b.x + c.x) / 6),
      y: y + dt * (vy + dt * (a.y + b.y + c.y) / 6),
      vx: vx + dt * (a.x + 2 * b.x + 2 * c.x + d.x) / 6,
      vy: vy + dt * (a.y + 2 * b.y + 2 * c.y + d.y) / 6,
    };
  }

  function firstTime(state, high, matches) {
    let low = 0;
    for (let i = 0; i < 24; i++) {
      const middle = (low + high) / 2;
      if (matches(rk4(state, middle))) high = middle;
      else low = middle;
    }
    return high;
  }

  const insideSun = ({ x, y }) => Math.hypot(x, y) <= SUN_RADIUS;
  const movingOutward = ({ x, y, vx, vy }) => x * vx + y * vy >= 0;

  function advance(state, days) {
    let remaining = days / DAYS_PER_TIME;
    let elapsed = 0;
    while (remaining > 1e-12) {
      const radius = Math.hypot(state.x, state.y);
      if (radius <= SUN_RADIUS) return { state, days: elapsed * DAYS_PER_TIME, hit: true };
      const speed = Math.hypot(state.vx, state.vy);
      const step = Math.min(remaining, 0.005, 0.015 * radius ** 1.5, 0.025 * radius / speed);
      const next = rk4(state, step);
      let closestTime = step;
      let closest = next;
      if (radius < SUN_RADIUS * 1.05 && !movingOutward(state) && movingOutward(next)) {
        closestTime = firstTime(state, step, movingOutward);
        closest = rk4(state, closestTime);
      }
      if (insideSun(closest)) {
        const contact = firstTime(state, closestTime, insideSun);
        return { state: rk4(state, contact), days: (elapsed + contact) * DAYS_PER_TIME, hit: true };
      }
      state = next;
      remaining -= step;
      elapsed += step;
    }
    return { state, days, hit: false };
  }

  function elements({ x, y, vx, vy }) {
    const radius = Math.hypot(x, y);
    const speed = Math.hypot(vx, vy);
    const h = x * vy - y * vx;
    const p = h * h;
    const ex = vy * h - x / radius;
    const ey = -vx * h - y / radius;
    const e = Math.hypot(ex, ey);
    const energy = speed * speed / 2 - 1 / radius;
    const radial = Math.abs(h) < 1e-7;
    let type = 'elliptic';
    if (radial) type = 'radial';
    else if (e < 1e-4) type = 'circular';
    else if (Math.abs(energy) <= 1e-10) type = 'parabolic';
    else if (energy > 0) type = 'hyperbolic';
    return {
      radius, speed, energy, h, p, e, type,
      angle: type === 'circular' && e < 1e-10 ? 0 : Math.atan2(ey, ex),
      near: p / (1 + e),
      far: energy < -1e-10 ? -(1 + e) / (2 * energy) : Infinity,
    };
  }

  function impulse(state, delta) {
    const { x, y, vx, vy } = state;
    const speed = Math.hypot(vx, vy);
    const r = Math.hypot(x, y);
    const direction = speed > 1e-10 ? { x: vx / speed, y: vy / speed } : { x: -y / r, y: x / r };
    return { x, y, vx: vx + direction.x * delta / KM_PER_SECOND, vy: vy + direction.y * delta / KM_PER_SECOND };
  }

  function eccentricAnomaly(state, orbit, semimajor) {
    if (orbit.e < 1e-10) return Math.atan2(state.y, state.x) * Math.sign(orbit.h);
    return Math.atan2(
      (state.x * state.vx + state.y * state.vy) / Math.sqrt(semimajor),
      1 - orbit.radius / semimajor,
    );
  }

  function nextApsis(state, orbit = elements(state)) {
    if (orbit.type !== 'elliptic') return null;
    const { near, far, e, h, angle } = orbit;
    const semimajor = (near + far) / 2;
    const eccentric = eccentricAnomaly(state, orbit, semimajor);
    const mean = eccentric - e * Math.sin(eccentric);
    const toFar = mean >= -1e-12 && mean < Math.PI - 1e-12;
    const end = toFar ? Math.PI : mean < -1e-12 ? 0 : TAU;
    const target = toFar ? far : near;
    if (target <= SUN_RADIUS) return null;

    const axis = (toFar ? -1 : 1);
    const ux = axis * Math.cos(angle);
    const uy = axis * Math.sin(angle);
    const speed = h / target;
    return {
      kind: toFar ? 'far' : 'near',
      days: (end - mean) * semimajor ** 1.5 * DAYS_PER_TIME,
      state: { x: ux * target, y: uy * target, vx: -uy * speed, vy: ux * speed },
      eccentric, end, semimajor,
    };
  }

  function coastPath(orbit, transfer) {
    const { e, h, angle, p } = orbit;
    const { eccentric, end, semimajor } = transfer;
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    const minor = Math.sqrt(semimajor * p) * Math.sign(h);
    const count = Math.ceil((end - eccentric) * 26);
    return Array.from({ length: count }, (_, i) => {
      const anomaly = eccentric + (end - eccentric) * (i + 1) / count;
      const u = semimajor * (Math.cos(anomaly) - e);
      const v = minor * Math.sin(anomaly);
      return { x: u * cos - v * sin, y: u * sin + v * cos };
    });
  }

  function periodDays({ near, far }) {
    if (near <= SUN_RADIUS || !Number.isFinite(far)) return null;
    return ((near + far) / 2) ** 1.5 * DAYS_PER_TIME * TAU;
  }

  function periodProfile(state, orbit = elements(state)) {
    const period = periodDays(orbit);
    if (period === null) return null;
    const { e, near, far } = orbit;
    const semimajor = (near + far) / 2;
    const dayFactor = period / TAU;
    const anomaly = eccentricAnomaly(state, orbit, semimajor);
    const mean = anomaly - e * Math.sin(anomaly);
    const samples = Array.from({ length: 181 }, (_, i) => {
      const angle = i / 180 * TAU;
      const scaled = e * Math.cos(angle);
      return {
        days: (angle - e * Math.sin(angle)) * dayFactor,
        radius: semimajor * (1 - scaled),
        speed: KM_PER_SECOND * Math.sqrt((1 + scaled) / ((1 - scaled) * semimajor)),
      };
    });
    return {
      period,
      phase: (mean < 0 ? mean + TAU : mean) * dayFactor,
      samples,
    };
  }

  function orbitPoints(state, orbit, extent) {
    const { radius, p, e, angle, near, far, type } = orbit;
    const limit = Math.max(extent, radius * 1.15);
    if (type === 'radial') {
      const reach = Math.min(limit, far);
      return [
        { x: state.x * SUN_RADIUS / radius, y: state.y * SUN_RADIUS / radius },
        { x: state.x * reach / radius, y: state.y * reach / radius },
      ];
    }
    const start = near < SUN_RADIUS ? Math.acos(Math.min(1, (p / SUN_RADIUS - 1) / e)) : 0;
    const end = far > limit ? Math.acos(Math.max(-1, Math.min(1, (p / limit - 1) / e))) : Math.PI;
    const points = [];
    for (const sign of [-1, 1]) {
      for (let i = 0; i <= 240; i++) {
        // Oversample the open ends where conics approach their asymptotes.
        const t = (sign < 0 ? 240 - i : i) / 240;
        const theta = sign * (start + (end - start) * (1 - (1 - t) ** 2));
        const r = p / (1 + e * Math.cos(theta));
        points.push({ x: r * Math.cos(theta + angle), y: r * Math.sin(theta + angle) });
      }
      if (start > 0 && sign < 0) points.push(null);
    }
    return points;
  }

  const physics = { initialState, advance, elements, impulse, nextApsis, coastPath, periodDays, periodProfile, orbitPoints, DAYS_PER_TIME, KM_PER_SECOND, SUN_RADIUS };
  if (typeof module === 'object' && module.exports) module.exports = physics;
  else root.OrbitalPhysics = physics;
})(globalThis);
