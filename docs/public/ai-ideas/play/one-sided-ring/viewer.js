(function () {
  'use strict';

  const model = globalThis.OneSidedRing;
  const get = (id) => document.getElementById(id);
  const view = get('ring');
  const laps = get('laps');
  const play = get('play');
  const initial = { tilt: 0.84, turn: -0.69 };
  let camera = { ...initial };
  let distance = 0;
  let phaseStart = null;
  let timer = 0;
  let pointer = null;
  let render;

  function createRenderer() {
    const gl = view.getContext('webgl', { antialias: true, alpha: true });
    if (!gl) return null;
    function shader(type, code) {
      const stage = gl.createShader(type);
      gl.shaderSource(stage, code);
      gl.compileShader(stage);
      if (!gl.getShaderParameter(stage, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(stage));
      return stage;
    }
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, `
      attribute vec3 aPosition;
      attribute vec3 aNormal;
      attribute vec3 aColor;
      uniform mat3 uCamera;
      uniform vec2 uAspect;
      uniform float uBeadSize;
      varying vec3 vNormal;
      varying vec3 vColor;
      void main() {
        vec3 position = uCamera * aPosition;
        vNormal = uCamera * aNormal;
        vColor = aColor;
        gl_Position = vec4(position.xy * uAspect * 1.0, -0.55 * position.z, 1.0 - position.z * 0.22);
        gl_PointSize = uBeadSize;
      }
    `));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `
      precision mediump float;
      uniform bool uMarker;
      varying vec3 vNormal;
      varying vec3 vColor;
      void main() {
        if (uMarker) {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          vec3 color = mix(vec3(0.99, 0.96, 0.73), vec3(0.53, 0.21, 0.09), smoothstep(0.30, 0.50, d));
          gl_FragColor = vec4(color, 1.0);
        } else {
          vec3 n = normalize(vNormal);
          vec3 light = normalize(vec3(-0.63, 0.58, 0.80));
          vec3 bounce = normalize(vec3(0.35, -0.50, 0.18));
          vec3 h = normalize(light + vec3(0.0, 0.0, 1.0));
          float lightness = 0.44 + max(0.0, dot(n, light)) * 0.64 + max(0.0, dot(n, bounce)) * 0.18;
          float specular = pow(max(0.0, dot(n, h)), 10.0) * 0.30;
          gl_FragColor = vec4(vColor * lightness + vec3(0.90, 0.87, 0.75) * specular, 1.0);
        }
      }
    `));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    const mesh = model.buildMesh(192, 32);
    const uniforms = Object.fromEntries(['uCamera', 'uAspect', 'uBeadSize', 'uMarker'].map((name) => [name, gl.getUniformLocation(program, name)]));
    const attributes = [
      ['aPosition', mesh.positions.flatMap((p) => p.map((v) => v / 65))],
      ['aNormal', mesh.normals.flat()],
      ['aColor', mesh.colors.flatMap((p) => p.map((v) => v / 255))],
    ].map(([name, order]) => {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(order), gl.STATIC_DRAW);
      return { location: gl.getAttribLocation(program, name), buffer };
    });
    const indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(mesh.faces.flat()), gl.STATIC_DRAW);
    return function draw() {
      const width = view.clientWidth;
      const height = view.clientHeight;
      if (!width || !height) return;
      const density = Math.min(globalThis.devicePixelRatio || 1, 2);
      const w = Math.round(width * density);
      const h = Math.round(height * density);
      if (view.width !== w || view.height !== h) { view.width = w; view.height = h; }
      gl.viewport(0, 0, w, h);
      const x = Math.cos(camera.turn);
      const y = Math.sin(camera.turn);
      const a = Math.cos(camera.tilt);
      const b = Math.sin(camera.tilt);
      gl.uniformMatrix3fv(uniforms.uCamera, false, [x, y * a, y * b, -y, x * a, x * b, 0, -b, a]);
      gl.uniform2f(uniforms.uAspect, Math.min(1, height / width), Math.min(1, width / height));
      gl.uniform1f(uniforms.uBeadSize, 14 * density);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      for (const { location, buffer } of attributes) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(location);
      }
      gl.uniform1i(uniforms.uMarker, 0);
      gl.drawElements(gl.TRIANGLES, mesh.faces.length * 3, gl.UNSIGNED_SHORT, 0);
      attributes.forEach(({ location }) => gl.disableVertexAttribArray(location));
      const bead = model.coordinate(distance * model.TAU, 1.026, 0).map((coordinate) => coordinate / 65);
      gl.vertexAttrib3f(attributes[0].location, ...bead);
      gl.uniform1i(uniforms.uMarker, 1);
      gl.drawArrays(gl.POINTS, 0, 1);
    };
  }

  function stop() {
    if (timer) cancelAnimationFrame(timer);
    timer = 0;
    phaseStart = null;
    play.textContent = '走两圈';
  }

  function fallback() {
    stop();
    render = null;
    view.hidden = get('controls').hidden = true;
    get('fallback').hidden = false;
    get('viewer-status').textContent = '此设备当前无法预览 WebGL，已显示静态图。';
  }

  function setDistance(steps) {
    distance = steps;
    laps.value = steps.toFixed(2);
    get('laps-value').value = `${steps.toFixed(2)} 圈`;
    const coordinates = model.coordinate(distance * model.TAU, 1, 0);
    get('position').value = coordinates.map((position, i) => `${'XYZ'[i]} ${Math.abs(position) < 0.05 ? '0.0' : position.toFixed(1)}`).join(' · ') + ' mm';
    render?.();
  }

  function animate(now) {
    timer = 0;
    phaseStart ??= now;
    setDistance(Math.min(2, (now - phaseStart) / 2850));
    if (distance < 2) timer = requestAnimationFrame(animate);
    else stop();
  }

  try { render = createRenderer(); } catch { render = null; }
  if (!render) { fallback(); return; }
  view.addEventListener('webglcontextlost', fallback);
  laps.addEventListener('input', () => { stop(); setDistance(Number(laps.value)); });
  play.addEventListener('click', () => {
    if (timer) { stop(); return; }
    if (globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches) { setDistance(2); return; }
    setDistance(0);
    play.textContent = '暂停';
    timer = requestAnimationFrame(animate);
  });
  get('view-reset').addEventListener('click', () => { camera = { ...initial }; render?.(); });
  view.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || pointer) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    view.classList.add('dragging');
    view.setPointerCapture(event.pointerId);
  });
  view.addEventListener('pointermove', (event) => {
    if (pointer?.id !== event.pointerId) return;
    camera.turn += (event.clientX - pointer.x) * 0.009;
    camera.tilt += (event.clientY - pointer.y) * 0.009;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    render?.();
  });
  view.addEventListener('lostpointercapture', () => { pointer = null; view.classList.remove('dragging'); });
  view.addEventListener('keydown', (event) => {
    const turns = { ArrowLeft: [-0.16, 0], ArrowRight: [0.16, 0], ArrowUp: [0, -0.16], ArrowDown: [0, 0.16] };
    if (!Object.hasOwn(turns, event.key)) return;
    event.preventDefault();
    const [turn, tilt] = turns[event.key];
    camera.turn += turn;
    camera.tilt += tilt;
    render?.();
  });
  new ResizeObserver(() => render?.()).observe(get('stage'));
  setDistance(0);
})();
