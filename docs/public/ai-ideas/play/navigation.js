(function (root) {
  'use strict';

  const physics = typeof module === 'object' && module.exports ? require('./physics.js') : root.OrbitalPhysics;
  const missions = Object.freeze({
    raise: Object.freeze({ departure: 1, arrival: 1.6, budget: 7.5 }),
    lower: Object.freeze({ departure: 1, arrival: 0.65, budget: 8.3 }),
  });

  function transferPlan(departure, arrival) {
    const semimajor = (departure + arrival) / 2;
    const departureCircular = 1 / Math.sqrt(departure);
    const arrivalCircular = 1 / Math.sqrt(arrival);
    const departureTransfer = Math.sqrt(2 / departure - 1 / semimajor);
    const arrivalTransfer = Math.sqrt(2 / arrival - 1 / semimajor);
    return {
      firstBurn: (departureTransfer - departureCircular) * physics.KM_PER_SECOND,
      secondBurn: (arrivalCircular - arrivalTransfer) * physics.KM_PER_SECOND,
      days: Math.PI * semimajor ** 1.5 * physics.DAYS_PER_TIME,
    };
  }

  function evaluate(target, state, orbit, spent, hit) {
    if (hit || spent > target.budget + 1e-9) return 'retry';
    if (
      orbit.e <= 0.025 &&
      Math.abs(orbit.near - target.arrival) <= 0.045 &&
      Math.abs(orbit.far - target.arrival) <= 0.045
    ) return 'complete';
    const radialSpeed = Math.abs(state.x * state.vx + state.y * state.vy) / orbit.radius;
    if (Math.abs(orbit.radius - target.arrival) <= 0.035 && radialSpeed * physics.KM_PER_SECOND <= 0.55) return 'arrived';
    const transferApsis = target.arrival > target.departure ? orbit.far : orbit.near;
    if (Math.abs(transferApsis - target.arrival) <= 0.035 && Number.isFinite(orbit.far) && orbit.near > physics.SUN_RADIUS) return 'coast';
    return 'depart';
  }

  const navigation = { missions, transferPlan, evaluate };
  if (typeof module === 'object' && module.exports) module.exports = navigation;
  else root.OrbitalNavigation = navigation;
})(globalThis);
