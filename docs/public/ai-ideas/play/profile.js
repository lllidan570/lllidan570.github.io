(function () {
  'use strict';

  const physics = globalThis.OrbitalPhysics;
  const panel = document.getElementById('period-profile');
  const canvas = document.getElementById('profile-canvas');
  const scene = document.getElementById('profile-scene');
  const periodLabel = document.getElementById('profile-period');
  const origin = document.getElementById('profile-origin');
  const marker = document.getElementById('profile-marker');
  const empty = document.getElementById('profile-empty');
  const content = document.getElementById('profile-content');
  const stats = document.getElementById('profile-stats');
  const chart = canvas.getContext('2d');
  const colors = { radius: '#8fe8ff', speed: '#ffd194' };
  let snapshot;
  let metric = 'radius';

  function metricValue(value) {
    if (value >= 1e4) return value.toExponential(1);
    if (value >= 1000) return value.toFixed(0);
    return value.toFixed(value < 0.1 ? 3 : 2);
  }

  function dayValue(value) {
    if (value >= 1e5 || (value > 0 && value < 0.01)) return value.toExponential(1);
    return String(Number(value.toPrecision(4)));
  }

  function draw(profile, current, min, max, units) {
    const { width, height } = scene.getBoundingClientRect();
    if (width < 160 || height < 90) return;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const bufferWidth = Math.round(width * pixelRatio);
    const bufferHeight = Math.round(height * pixelRatio);
    if (canvas.width !== bufferWidth) canvas.width = bufferWidth;
    if (canvas.height !== bufferHeight) canvas.height = bufferHeight;
    chart.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    chart.clearRect(0, 0, width, height);

    const left = 55;
    const right = width - 29;
    const top = 22;
    const bottom = height - 28;
    const margin = Math.max((max - min) * 0.13, min * 0.016);
    const lower = Math.max(0, min - margin);
    const upper = max + margin;
    const x = (days) => left + days / profile.period * (right - left);
    const y = (value) => bottom - (value - lower) / (upper - lower) * (bottom - top);

    chart.font = '10px Consolas, monospace';
    chart.textBaseline = 'middle';
    chart.fillStyle = '#a4b6d1';
    chart.textAlign = 'left';
    chart.fillText(units, left, 12);
    chart.textAlign = 'right';
    chart.strokeStyle = '#253247';
    chart.lineWidth = 1;
    chart.beginPath();
    for (let i = 0; i <= 4; i++) {
      const value = lower + i / 4 * (upper - lower);
      const position = y(value);
      chart.moveTo(left, position);
      chart.lineTo(right, position);
      chart.fillText(metricValue(value), left - 7, position);
    }
    chart.textAlign = 'center';
    const columns = width < 435 ? 2 : 4;
    for (let i = 0; i <= columns; i++) {
      const days = i / columns * profile.period;
      const position = x(days);
      chart.moveTo(position, top);
      chart.lineTo(position, bottom);
      chart.fillText(dayValue(days), position, bottom + 14);
    }
    chart.stroke();

    const color = colors[metric];
    const fill = chart.createLinearGradient(0, top, 0, bottom);
    fill.addColorStop(0, `${color}32`);
    fill.addColorStop(1, `${color}04`);
    chart.beginPath();
    chart.moveTo(left, bottom);
    for (const sample of profile.samples) chart.lineTo(x(sample.days), y(sample[metric]));
    chart.lineTo(right, bottom);
    chart.closePath();
    chart.fillStyle = fill;
    chart.fill();
    chart.beginPath();
    chart.moveTo(left, y(profile.samples[0][metric]));
    for (const sample of profile.samples.slice(1)) chart.lineTo(x(sample.days), y(sample[metric]));
    chart.strokeStyle = color;
    chart.lineWidth = 1.8;
    chart.stroke();

    const px = x(profile.phase);
    chart.beginPath();
    chart.moveTo(px, top);
    chart.lineTo(px, bottom);
    chart.strokeStyle = '#9badc88a';
    chart.lineWidth = 1;
    chart.setLineDash([3, 4]);
    chart.stroke();
    chart.setLineDash([]);
    chart.beginPath();
    chart.arc(px, y(current), 4.2, 0, 2 * Math.PI);
    chart.fillStyle = color;
    chart.fill();
  }

  function render() {
    if (!snapshot || !panel.open) return;
    const { state, orbit, period } = snapshot;
    empty.hidden = period !== null;
    content.hidden = period === null;
    if (period === null) return;
    const profile = physics.periodProfile(state, orbit);
    const isRadius = metric === 'radius';
    const units = isRadius ? 'AU' : 'km/s';
    const current = isRadius ? orbit.radius : orbit.speed * physics.KM_PER_SECOND;
    const extrema = [profile.samples[0][metric], profile.samples[90][metric]];
    const min = Math.min(...extrema);
    const max = Math.max(...extrema);
    const phase = dayValue(profile.phase);
    stats.textContent = `当前 ${metricValue(current)} ${units} · 周期第 ${phase} 天`;
    marker.style.backgroundColor = colors[metric];
    origin.textContent = orbit.e < 1e-10 ? '横轴从参考方向起算（天）' : '横轴从近日点起算（天）';
    canvas.setAttribute('aria-label', `轨道${isRadius ? '距离' : '速度'}剖面。范围 ${metricValue(min)} 至 ${metricValue(max)} ${units}，${stats.textContent}。`);
    draw(profile, current, min, max, units);
  }

  function update(state, orbit, hit) {
    const period = hit ? null : physics.periodDays(orbit);
    snapshot = { state, orbit, period };
    periodLabel.textContent = period === null ? '' : `周期 ${dayValue(period)} 天`;
    render();
  }

  const metrics = document.querySelectorAll('input[name="profile-metric"]');
  metrics.forEach((input) => input.addEventListener('change', () => {
    metric = input.value;
    render();
  }));
  panel.addEventListener('toggle', render);
  new ResizeObserver(render).observe(scene);
  globalThis.OrbitalProfile = { update };
})();
