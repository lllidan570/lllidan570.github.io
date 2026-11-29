'use strict';

const gravity = globalThis.OrbitalPhysics;
const navigation = globalThis.OrbitalNavigation;
const byId = (id) => document.getElementById(id);
const ui = Object.fromEntries([
  'scene', 'orbit-canvas', 'status', 'status-dot', 'elapsed', 'radius', 'velocity',
  'periapsis', 'periapsis-unit', 'apoapsis', 'apoapsis-unit', 'orbit-type', 'play',
  'play-icon', 'play-label', 'reset', 'zoom-in', 'zoom-out', 'zoom-reset', 'follow', 'scale-line',
  'scale-label', 'impulse', 'impulse-value', 'preview', 'preview-key', 'burn', 'announcement',
  'coast', 'coast-label', 'coast-time', 'mission-toggle', 'mission-key', 'mission-panel',
  'mission-steps', 'mission-fuel', 'mission-solution', 'mission-guidance',
  'mission-choice', 'mission-description',
  'flight-count', 'flight-empty', 'flight-content', 'flight-rows', 'flight-undo', 'flight-export',
].map((id) => [id, byId(id)]));

const canvas = ui['orbit-canvas'];
const ctx = canvas.getContext('2d');
const sky = document.createElement('canvas');
const sunTexture = makeSun();
const orbitNames = {
  circular: '圆形轨道', elliptic: '椭圆轨道', hyperbolic: '双曲线逃逸', parabolic: '抛物线逃逸', radial: '径向运动',
};
const apsisNames = { near: '近日点', far: '远日点' };
const MAX_RECORDS = 60;
const camera = { x: -0.22, y: 0.03, zoom: 1 };
const view = { width: 0, height: 0, pixelRatio: 1, scale: 1 };
let preset = 'elliptic';
let craft = gravity.initialState(preset);
let orbit = gravity.elements(craft);
let previewOrbit;
let trail = [craft];
let lastTrailDay = 0;
let days = 0;
let rate = 1;
let direction = 1;
let running = false;
let hit = false;
let frame = 0;
let lastFrame = null;
let lastUpdate = -Infinity;
let drag = null;
let mission = null;
let missionPhase = '';
let burns = [];
let displayedApsisKind = null;
let following = false;

function hash(x, y) {
  let n = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801);
  n = Math.imul(n ^ (n >>> 15), 2246822519);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
}

function noise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const a = x - ix;
  const b = y - iy;
  const u = a * a * (3 - 2 * a);
  const v = b * b * (3 - 2 * b);
  const top = hash(ix, iy) * (1 - u) + hash(ix + 1, iy) * u;
  const bottom = hash(ix, iy + 1) * (1 - u) + hash(ix + 1, iy + 1) * u;
  return top * (1 - v) + bottom * v;
}

function makeSun() {
  const texture = document.createElement('canvas');
  const size = 152;
  texture.width = size;
  texture.height = size;
  const surface = texture.getContext('2d');
  const pixels = surface.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = (x + 0.5) / (size / 2) - 1;
      const py = (y + 0.5) / (size / 2) - 1;
      const r = Math.hypot(px, py);
      if (r >= 1) continue;
      const facing = Math.sqrt(1 - r * r);
      const mottling = 0.48 * noise(x / 18 + 9, y / 18) + 0.34 * noise(x / 5, y / 5) + 0.18 * hash(x, y);
      const light = 0.53 * facing - 0.16 * (px + py) + 0.38 * mottling;
      const i = (y * size + x) * 4;
      pixels.data[i] = 255;
      pixels.data[i + 1] = 105 + 165 * light;
      pixels.data[i + 2] = 38 + 200 * light;
      pixels.data[i + 3] = Math.min(255, (1 - r) * size * 180);
    }
  }
  surface.putImageData(pixels, 0, 0);
  return texture;
}

function resize() {
  const { width, height } = ui.scene.getBoundingClientRect();
  if (!width || !height) return;
  view.width = width;
  view.height = height;
  view.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = sky.width = Math.round(width * view.pixelRatio);
  canvas.height = sky.height = Math.round(height * view.pixelRatio);
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  drawSky();
  updateScale();
  schedule();
}

function drawSky() {
  const bg = sky.getContext('2d');
  const { width, height } = view;
  bg.setTransform(sky.width / width, 0, 0, sky.height / height, 0, 0);
  const wash = bg.createRadialGradient(width * 0.56, height * 0.48, 0, width * 0.51, height * 0.53, width * 0.73);
  wash.addColorStop(0, '#13243b');
  wash.addColorStop(0.46, '#0d1628');
  wash.addColorStop(1, '#090e1c');
  bg.fillStyle = wash;
  bg.fillRect(0, 0, width, height);
  for (let i = 0; i < Math.ceil(width * height / 1900); i++) {
    const x = hash(i + 1, 17) * width;
    const y = hash(i + 1, 21) * height;
    const brightness = hash(i + 1, 39);
    bg.fillStyle = `rgba(${i % 7 === 0 ? '240, 190, 135' : '168, 195, 241'}, ${0.12 + 0.5 * brightness ** 3})`;
    bg.beginPath();
    bg.arc(x, y, 0.42 + brightness ** 4 * 0.9, 0, Math.PI * 2);
    bg.fill();
  }
}

function screen(x, y) {
  return { x: view.width * 0.5 + (x - camera.x) * view.scale, y: view.height * 0.5 - (y - camera.y) * view.scale };
}

function updateScale() {
  view.scale = Math.min(view.width / 2.98, view.height / 2.1) * camera.zoom;
  const reference = 75 / view.scale;
  const magnitude = 10 ** Math.floor(Math.log10(reference));
  const length = [1, 2, 5, 10].map((value) => value * magnitude).find((value) => value >= reference * 0.74);
  ui['scale-label'].textContent = `${Number(length.toPrecision(2))} AU`;
  ui['scale-line'].style.width = `${Math.round(length * view.scale)}px`;
  ui['zoom-out'].disabled = camera.zoom <= 0.24;
  ui['zoom-in'].disabled = camera.zoom >= 4;
}

function drawGrid(sun) {
  const step = view.scale * 0.5;
  const spacing = step < 38 ? step * Math.ceil(38 / step) : step;
  const modulo = (value) => ((value % spacing) + spacing) % spacing;
  ctx.beginPath();
  for (let x = modulo(sun.x); x < view.width; x += spacing) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, view.height);
  }
  for (let y = modulo(sun.y); y < view.height; y += spacing) {
    ctx.moveTo(0, y);
    ctx.lineTo(view.width, y);
  }
  ctx.strokeStyle = '#91b6ed13';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, sun.y);
  ctx.lineTo(view.width, sun.y);
  ctx.moveTo(sun.x, 0);
  ctx.lineTo(sun.x, view.height);
  ctx.strokeStyle = '#91b6ed24';
  ctx.setLineDash([3, 7]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function line(points) {
  let started = false;
  ctx.beginPath();
  for (const point of points) {
    if (!point) {
      started = false;
      continue;
    }
    const { x, y } = screen(point.x, point.y);
    if (started) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
    started = true;
  }
}

function drawTrack(state, elements, candidate, extent) {
  line(gravity.orbitPoints(state, elements, extent));
  ctx.lineJoin = 'round';
  if (candidate) {
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = '#ffd194cf';
    ctx.lineWidth = 1.35;
    ctx.stroke();
    ctx.setLineDash([]);
    return;
  }
  ctx.strokeStyle = '#389ad21b';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = '#79dbfbab';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawTrail() {
  for (let i = 0; i < 6; i++) {
    const start = Math.floor(i * (trail.length - 1) / 6);
    const end = Math.floor((i + 1) * (trail.length - 1) / 6);
    if (start === end) continue;
    line(trail.slice(start, end + 1));
    ctx.lineWidth = 2.3;
    ctx.strokeStyle = `rgba(154, 237, 255, ${0.14 + i * 0.12})`;
    ctx.stroke();
  }
}

function drawSun({ x, y }) {
  const radius = Math.min(27, Math.max(12, 17 * camera.zoom + view.width / 270));
  const halo = ctx.createRadialGradient(x, y, radius * 0.5, x, y, radius * 4.2);
  halo.addColorStop(0, '#ffbf64b0');
  halo.addColorStop(0.19, '#f99e4e50');
  halo.addColorStop(0.5, '#fb97511a');
  halo.addColorStop(1, '#fb975100');
  ctx.fillStyle = halo;
  ctx.fillRect(x - radius * 4.2, y - radius * 4.2, radius * 8.4, radius * 8.4);
  ctx.drawImage(sunTexture, x - radius, y - radius, radius * 2, radius * 2);
  label('太阳', x, y + radius + 17, '#ffd7a5', 'center');
}

function label(value, x, y, color, align = 'left') {
  ctx.font = '12px "Microsoft YaHei UI", "PingFang SC", sans-serif';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = '#0b1223';
  ctx.lineWidth = 3.5;
  ctx.strokeText(value, x, y);
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

function drawApses() {
  if (orbit.type === 'circular' || orbit.type === 'radial') return;
  const cos = Math.cos(orbit.angle);
  const sin = Math.sin(orbit.angle);
  const ship = screen(craft.x, craft.y);
  const sun = screen(0, 0);
  for (const [distance, name] of [[orbit.near, '近日点'], [-orbit.far, '远日点']]) {
    if (!Number.isFinite(distance)) continue;
    const { x, y } = screen(cos * distance, sin * distance);
    if (x < 36 || x > view.width - 36 || y < 58 || y > view.height - 51) continue;
    if (Math.hypot(x - ship.x, y - ship.y) < 48 || Math.hypot(x - sun.x, y - sun.y) < 40) continue;
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, 2 * Math.PI);
    ctx.fillStyle = '#152740';
    ctx.fill();
    ctx.strokeStyle = '#90c4df';
    ctx.lineWidth = 1;
    ctx.stroke();
    label(name, x, y + 15, '#a8bddb', 'center');
  }
}

function drawCraft() {
  let { x, y } = screen(craft.x, craft.y);
  let angle = Math.atan2(-craft.vy, craft.vx);
  const { width, height } = view;
  const outside = x < 17 || x > width - 17 || y < 16 || y > height - 16;
  if (outside) {
    const dx = x - width / 2;
    const dy = y - height / 2;
    const factor = Math.min((width / 2 - 22) / Math.abs(dx), (height / 2 - 52) / Math.abs(dy));
    x = width / 2 + dx * factor;
    y = height / 2 + dy * factor;
    angle = Math.atan2(dy, dx);
  }
  const color = hit ? '#ffc47c' : '#a3edff';
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-6, -6);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
  const name = outside ? '航行器 · 视野外' : '航行器';
  const align = x > width - 117 ? 'right' : 'left';
  label(name, x + (align === 'right' ? -13 : 13), y - 14, color, align);
}

function draw() {
  if (!view.width) return;
  if (following) {
    camera.x = craft.x;
    camera.y = craft.y;
  }
  const sun = screen(0, 0);
  const extent = Math.hypot(view.width / 2, view.height / 2) / view.scale + Math.hypot(camera.x, camera.y);
  ctx.drawImage(sky, 0, 0, view.width, view.height);
  drawGrid(sun);
  if (mission) {
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, mission.target.arrival * view.scale, 0, 2 * Math.PI);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#c2a9fab0';
    ctx.setLineDash([2, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  drawTrack(craft, orbit, false, extent);
  if (previewOrbit) drawTrack(previewOrbit.state, previewOrbit.elements, true, extent);
  drawTrail();
  drawSun(sun);
  drawApses();
  drawCraft();
}

function formatDistance(value) {
  if (!Number.isFinite(value)) return '—';
  if (value >= 100) return value.toExponential(1);
  return value > 0 && value < 0.01 ? value.toFixed(4) : value.toFixed(2);
}

function refresh() {
  orbit = gravity.elements(craft);
  ui.radius.textContent = formatDistance(orbit.radius);
  ui.velocity.textContent = (orbit.speed * gravity.KM_PER_SECOND).toFixed(2);
  ui.periapsis.textContent = formatDistance(orbit.near);
  ui.apoapsis.textContent = formatDistance(orbit.far);
  ui['apoapsis-unit'].hidden = !Number.isFinite(orbit.far);
  ui.elapsed.textContent = days.toFixed(1);
  ui['orbit-type'].textContent = hit ? '撞击太阳' : orbitNames[orbit.type];
  ui['orbit-type'].classList.toggle('escape', hit || !Number.isFinite(orbit.far));
  const delta = Number(ui.impulse.value);
  ui['impulse-value'].value = delta.toFixed(1);
  previewOrbit = null;
  if (ui.preview.checked && !hit) {
    const state = gravity.impulse(craft, delta * direction);
    previewOrbit = { state, elements: gravity.elements(state) };
  }
  ui['preview-key'].hidden = !previewOrbit;

  const apsis = hit ? null : gravity.nextApsis(craft, orbit);
  displayedApsisKind = apsis?.kind ?? null;
  ui.coast.disabled = !apsis;
  ui['coast-label'].textContent = apsis ? `滑行到${apsisNames[apsis.kind]}` : '暂无可滑行的拱点';
  ui['coast-time'].textContent = apsis ? `${formatDuration(apsis.days)} 天 →` : '';
  if (mission) refreshMission();
  globalThis.OrbitalProfile.update(craft, orbit, hit);
}

function formatDuration(duration) {
  if (duration > 9999) return duration.toExponential(1);
  if (duration >= 100) return duration.toFixed(0);
  if (duration >= 0.1) return duration.toFixed(1);
  return '< 0.1';
}

function refreshMission() {
  const { target, guidance, spent, completed } = mission;
  const phase = completed ? 'complete' : navigation.evaluate(target, craft, orbit, spent, hit);
  ui['mission-fuel'].value = `${spent.toFixed(1)} / ${target.budget.toFixed(1)} km/s`;
  if (phase === missionPhase) return;
  missionPhase = phase;
  const index = ['depart', 'coast', 'arrived', 'complete'].indexOf(phase);
  mission.completed = phase === 'complete';
  ui['mission-guidance'].textContent = phase === 'retry'
    ? `${hit ? '航行器已撞击太阳。' : '推进剂用量已超过预算。'}重置当前场景可以重试。`
    : guidance[phase];
  Array.from(ui['mission-steps'].children).forEach((step, position) => {
    step.classList.toggle('completed', position < index);
    if (position === index) step.setAttribute('aria-current', 'step');
    else step.removeAttribute('aria-current');
  });
}

function updateStatus() {
  ui.status.textContent = hit ? '航行结束' : running ? '模拟运行中' : days ? '模拟已暂停' : '模拟待机';
  ui['status-dot'].className = hit ? 'ended' : running ? 'running' : '';
  ui['play-icon'].textContent = running ? 'Ⅱ' : '▶';
  ui['play-label'].textContent = running ? '暂停' : days ? '继续' : '开始';
  ui.play.disabled = hit;
  ui.burn.disabled = hit;
  ui.preview.disabled = hit;
}

function tick(now) {
  frame = 0;
  if (running && lastFrame !== null) {
    const realSeconds = Math.min(0.05, (now - lastFrame) / 1000);
    const next = gravity.advance(craft, realSeconds * 18 * rate);
    days += next.days;
    craft = next.state;
    if (days - lastTrailDay >= 0.85 || next.hit) {
      trail.push(craft);
      if (trail.length > 420) trail.shift();
      lastTrailDay = days;
    }
    if (next.hit) {
      running = false;
      hit = true;
      updateStatus();
      ui.announcement.textContent = '航行器已撞击太阳。可以重置场景再次实验。';
    }
    if (now - lastUpdate > 100 || hit) {
      refresh();
      lastUpdate = now;
    }
  }
  draw();
  lastFrame = running ? now : null;
  if (running) schedule();
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(tick);
}

function defaultView() {
  setFollowing(false);
  camera.x = preset === 'elliptic' ? -0.22 : 0;
  camera.y = 0.03;
  camera.zoom = mission?.target.arrival > 1 ? 0.85 : 1;
  updateScale();
  schedule();
}

function setFollowing(next) {
  following = next;
  ui.follow.setAttribute('aria-pressed', String(following));
  schedule();
}

function reset() {
  running = false;
  hit = false;
  lastFrame = null;
  lastUpdate = -Infinity;
  days = lastTrailDay = 0;
  craft = gravity.initialState(preset);
  trail = [craft];
  burns = [];
  if (mission) mission = { ...mission, spent: 0, completed: false };
  missionPhase = '';
  ui.announcement.textContent = '场景已重置。';
  refreshFlightLog();
  updateStatus();
  refresh();
  defaultView();
}

function togglePlay() {
  if (hit) return;
  running = !running;
  lastFrame = null;
  updateStatus();
  refresh();
  schedule();
}

function updatePreview() {
  refresh();
  schedule();
}

function zoom(factor) {
  camera.zoom = Math.min(4, Math.max(0.24, camera.zoom * factor));
  updateScale();
  schedule();
}

function coastToApsis() {
  if (hit) return;
  const actualOrbit = gravity.elements(craft);
  const apsis = gravity.nextApsis(craft, actualOrbit);
  if (!apsis || apsis.kind !== displayedApsisKind) {
    updatePreview();
    ui.announcement.textContent = '航行器已越过选定的拱点。';
    return;
  }
  const points = gravity.coastPath(actualOrbit, apsis);
  trail = [...trail, craft, ...points].slice(-420);
  craft = apsis.state;
  days += apsis.days;
  lastTrailDay = days;
  running = false;
  lastFrame = null;
  updateStatus();
  updatePreview();
  ui.announcement.textContent = `已滑行 ${formatDuration(apsis.days)} 天，抵达${apsisNames[apsis.kind]}。`;
}

function showMission(active) {
  ui['mission-panel'].hidden = !active;
  ui['mission-key'].hidden = !active;
  ui['mission-toggle'].textContent = active ? '退出任务' : '开始任务';
  ui['mission-toggle'].setAttribute('aria-expanded', String(active));
  ui['mission-choice'].disabled = active;
}

function selectedMission() {
  return navigation.missions[ui['mission-choice'].value] ?? navigation.missions.raise;
}

function updateMissionDescription() {
  const { departure, arrival } = selectedMission();
  ui['mission-description'].textContent = `从 ${departure.toFixed(2)} AU 的圆轨道出发，用两次点火进入 ${arrival.toFixed(2)} AU 的近圆轨道。`;
}

function toggleMission() {
  if (mission) {
    mission = null;
    showMission(false);
    schedule();
    return;
  }
  const target = selectedMission();
  const { departure, arrival } = target;
  const plan = navigation.transferPlan(departure, arrival);
  const raising = arrival > departure;
  const maneuver = raising ? '顺行加速' : '逆行减速';
  const apsis = raising ? '远日点' : '近日点';
  const otherApsis = raising ? '近日点' : '远日点';
  const adjust = raising ? '抬升' : '降低';
  const targetRadius = `${arrival.toFixed(2)} AU`;
  const guidance = {
    depart: `${maneuver}，直到${apsis}接近 ${targetRadius}。可以先打开变轨预览。`,
    coast: `转移轨道已就绪。使用拱点滑行或运行模拟，前往${apsis}。`,
    arrived: `已抵达目标距离。再次${maneuver}，把${otherApsis}${adjust}到 ${targetRadius}。`,
    complete: '转移完成。航行器已进入目标附近的近圆轨道。',
  };
  ui['mission-solution'].textContent = `在 ${departure.toFixed(2)} AU 处${maneuver} ${Math.abs(plan.firstBurn).toFixed(1)} km/s。约 ${Math.round(plan.days)} 天后在${apsis}再次${maneuver} ${Math.abs(plan.secondBurn).toFixed(1)} km/s。`;
  const [departStep, coastStep, arrivalStep] = ui['mission-steps'].children;
  departStep.textContent = `${adjust}${apsis}`;
  coastStep.textContent = `滑行到${apsis}`;
  arrivalStep.textContent = `再次${maneuver}以圆化轨道`;
  mission = { target, guidance, spent: 0, completed: false };
  preset = 'circular';
  document.querySelector('input[name="preset"][value="circular"]').checked = true;
  direction = Math.sign(plan.firstBurn);
  document.querySelector(`input[name="direction"][value="${direction}"]`).checked = true;
  showMission(true);
  reset();
}

function refreshFlightLog() {
  ui['flight-count'].textContent = `${burns.length === MAX_RECORDS ? '最近 ' : ''}${burns.length} 次点火`;
  ui['flight-empty'].hidden = burns.length > 0;
  ui['flight-content'].hidden = burns.length === 0;
  const rows = document.createDocumentFragment();
  for (let i = burns.length - 1; i >= 0; i--) {
    const { before, after, delta, checkpoint } = burns[i];
    const row = document.createElement('tr');
    const speed = (value) => (value * gravity.KM_PER_SECOND).toFixed(2);
    const cells = [
      checkpoint.days.toFixed(1),
      `${delta > 0 ? '+' : '−'}${Math.abs(delta).toFixed(1)} km/s`,
      `${speed(before.speed)} → ${speed(after.speed)}`,
      `${formatDistance(before.near)} → ${formatDistance(after.near)}`,
      `${formatDistance(before.far)} → ${formatDistance(after.far)}`,
    ];
    for (const text of cells) {
      const cell = document.createElement('td');
      cell.textContent = text;
      row.append(cell);
    }
    rows.append(row);
  }
  ui['flight-rows'].replaceChildren(rows);
}

function applyBurn() {
  if (hit) return;
  const delta = Number(ui.impulse.value) * direction;
  const checkpoint = { craft, days, trail: trail.slice(), lastTrailDay, mission: mission && { ...mission } };
  const before = gravity.elements(craft);
  trail.push(craft);
  if (trail.length > 420) trail.shift();
  lastTrailDay = days;
  craft = gravity.impulse(craft, delta);
  if (mission && !mission.completed) mission.spent += Math.abs(delta);
  updatePreview();
  burns.push({ checkpoint, before, after: orbit, delta });
  if (burns.length > MAX_RECORDS) burns.shift();
  refreshFlightLog();
  ui.announcement.textContent = `已${delta > 0 ? '顺行' : '逆行'}施加 ${Math.abs(delta).toFixed(1)} km/s 的速度变化。当前为${orbitNames[orbit.type]}。`;
}

function undoBurn() {
  const last = burns.pop();
  if (!last) return;
  const checkpoint = last.checkpoint;
  ({ craft, days, trail, lastTrailDay } = checkpoint);
  if (mission && checkpoint.mission) mission = checkpoint.mission;
  running = false;
  hit = false;
  lastFrame = null;
  updateStatus();
  updatePreview();
  refreshFlightLog();
  ui.announcement.textContent = `已回到第 ${days.toFixed(1)} 天的点火前状态。`;
}

function exportFlight() {
  if (!burns.length) return;
  const header = 'day,delta_v_km_s,speed_before_km_s,speed_after_km_s,perihelion_before_au,perihelion_after_au,aphelion_before_au,aphelion_after_au';
  const number = (value) => Number.isFinite(value) ? value.toFixed(8) : '';
  const rows = burns.map(({ before, after, delta, checkpoint }) => [
    checkpoint.days, delta, before.speed * gravity.KM_PER_SECOND, after.speed * gravity.KM_PER_SECOND,
    before.near, after.near, before.far, after.far,
  ].map(number).join(','));
  const file = new Blob(['\uFEFF', [header, ...rows].join('\r\n'), '\r\n'], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'orbital-flight-log.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

ui.play.addEventListener('click', togglePlay);
ui.reset.addEventListener('click', reset);
ui['zoom-in'].addEventListener('click', () => zoom(1.3));
ui['zoom-out'].addEventListener('click', () => zoom(1 / 1.3));
ui['zoom-reset'].addEventListener('click', defaultView);
ui.follow.addEventListener('click', () => setFollowing(!following));
ui.coast.addEventListener('click', coastToApsis);
ui['mission-toggle'].addEventListener('click', toggleMission);
ui['mission-choice'].addEventListener('change', updateMissionDescription);
ui['flight-undo'].addEventListener('click', undoBurn);
ui['flight-export'].addEventListener('click', exportFlight);
ui.preview.addEventListener('change', updatePreview);
ui.impulse.addEventListener('input', updatePreview);
ui.burn.addEventListener('click', applyBurn);

document.querySelectorAll('input[name="rate"], input[name="preset"], input[name="direction"]').forEach((input) => {
  input.addEventListener('change', () => {
    if (input.name === 'rate') rate = Number(input.value);
    if (input.name === 'preset') {
      preset = input.value;
      mission = null;
      showMission(false);
      reset();
    }
    if (input.name === 'direction') {
      direction = Number(input.value);
      updatePreview();
    }
  });
});

canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || drag) return;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
  canvas.classList.add('dragging');
});
canvas.addEventListener('pointermove', (event) => {
  if (drag?.id !== event.pointerId) return;
  if (drag.x === event.clientX && drag.y === event.clientY) return;
  if (following) setFollowing(false);
  camera.x -= (event.clientX - drag.x) / view.scale;
  camera.y += (event.clientY - drag.y) / view.scale;
  drag.x = event.clientX;
  drag.y = event.clientY;
  schedule();
});
canvas.addEventListener('lostpointercapture', () => {
  drag = null;
  canvas.classList.remove('dragging');
});
document.addEventListener('keydown', (event) => {
  if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.code === 'Space' && !event.target?.closest('button, input, select, summary, a, [tabindex]')) {
    event.preventDefault();
    togglePlay();
  }
  if (event.target?.closest('select, input:not([type="radio"])')) return;
  if (event.key.toLowerCase() === 'r') reset();
  if (event.key.toLowerCase() === 'f') setFollowing(!following);
});
document.addEventListener('visibilitychange', () => { lastFrame = null; });

new ResizeObserver(resize).observe(ui.scene);
refresh();
resize();
