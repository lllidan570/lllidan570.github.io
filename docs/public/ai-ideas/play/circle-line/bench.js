'use strict';

const L = CircleLine;
const Draw = CircleLinePaint;
const get = (id) => document.getElementById(id);
const board = get('machine');
const chart = get('graph');
const ctx = board.getContext('2d');
const report = chart.getContext('2d');
const angle = get('angle');
const error = get('error');
const full = get('trace');
const play = get('play');

let path = L.trace(0);
let peak = 0;
let animation;

function mm(value, signed = false, digits = 3) {
  const display = Math.abs(value) < .5 * 10 ** -digits ? 0 : value;
  return `${signed && display > 0 ? '+' : ''}${display.toFixed(digits)} mm`;
}

function render() {
  const scene = L.pose(Number(angle.value), Number(error.value));
  get('angle-value').textContent = `${scene.degrees.toFixed(1)}°`;
  get('error-value').textContent = mm(scene.error, true, 1);
  get('x').textContent = mm(scene.Q.x);
  get('y').textContent = mm(scene.Q.y, true);
  get('drift').textContent = mm(scene.drift, true);
  get('peak').textContent = mm(peak);
  board.setAttribute('aria-label', `曲柄角度 ${scene.degrees.toFixed(1)} 度。笔尖横坐标 ${scene.Q.x.toFixed(3)} 毫米。`);
  chart.setAttribute('aria-label', `曲柄 -86 度至 86 度的横向误差。最大绝对偏差 ${mm(peak)}。`);
  Draw.paint(ctx, scene, path, full.checked);
  Draw.deviation(report, path, scene);
}

function stop() {
  cancelAnimationFrame(animation);
  animation = undefined;
  play.textContent = '扫一遍';
}

function animate() {
  if (animation) { stop(); return; }
  const start = performance.now();
  play.textContent = '暂停';
  function tick(now) {
    const fraction = Math.min(1, (now - start) / 4250);
    const share = fraction * fraction * (3 - 2 * fraction);
    angle.value = (L.sweep * (2 * share - 1)).toFixed(1);
    render();
    if (fraction < 1) animation = requestAnimationFrame(tick);
    else stop();
  }
  animation = requestAnimationFrame(tick);
}

function point(event) {
  const bounds = board.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width * board.width;
  const y = (event.clientY - bounds.top) / bounds.height * board.height;
  const anchor = Draw.mapping(board.width, board.height).project({ x: L.crank, y: 0 });
  const theta = Math.atan2(y - anchor.y, x - anchor.x) / L.rad;
  angle.value = Math.min(L.sweep, Math.max(-L.sweep, theta)).toFixed(1);
  render();
}

angle.addEventListener('input', () => { stop(); render(); });
error.addEventListener('input', () => {
  path = L.trace(Number(error.value));
  peak = Math.max(...path.map(({ drift }) => Math.abs(drift)));
  render();
});
full.addEventListener('change', render);
play.addEventListener('click', animate);
get('zero').addEventListener('click', () => { stop(); angle.value = 0; render(); });
board.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || !event.isPrimary) return;
  stop();
  board.setPointerCapture(event.pointerId);
  point(event);
});
board.addEventListener('pointermove', (event) => { if (board.hasPointerCapture(event.pointerId)) point(event); });
get('csv').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([L.csv(Number(error.value))], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = '连杆笔尖轨迹.csv';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
});
render();
