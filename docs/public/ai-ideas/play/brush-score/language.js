(function (root) {
  'use strict';

  const tau = 2 * Math.PI;
  const rad = Math.PI / 180;
  const maxSteps = 18000;
  const colors = Object.freeze({ 黛墨: '#2b3130', 朱砂: '#a14032', 竹青: '#44756b', 海青: '#285b77', 秋金: '#b67a31', 胭脂: '#934965', 米白: '#f7eacd' });
  const signatures = Object.freeze({ 走: 'n', 转: 'n', 弧: 'nn', 移: 'nn', 点: 'n', 宽: 'n', 淡: 'n', 缩: 'n', 墨: 's', 提: '', 落: '', 画: 's', 留: 'b', 镜像: 'b', 重复: 'nb' });

  class ScoreError extends Error {
    constructor(message, token) {
      super(message);
      this.name = 'ScoreError';
      this.line = token.line;
      this.column = token.column;
      this.start = token.start;
      this.end = token.end;
    }
  }

  function tokenize(source) {
    if (source.length > 30000) throw new ScoreError('画谱最多容纳 30,000 个字符。', { line: 1, column: 1, start: 0, end: 0 });
    const scan = /(?:[\s\uFEFF]+|#[^\r\n]*|[{}｛｝]|[+\-]?(?:\d+(?:\.\d*)?|\.\d+)|[\p{L}_][\p{L}\p{N}_]*)/uy;
    const tokens = [];
    let offset = 0, line = 1, column = 1;
    while (offset < source.length) {
      scan.lastIndex = offset;
      const match = scan.exec(source);
      if (!match) throw new ScoreError('画谱里有一个无法识别的字符。', { line, column, start: offset, end: offset + 1 });
      const raw = match[0];
      const start = offset;
      offset += raw.length;
      if (!/^[#\s]/u.test(raw)) {
        const value = raw === '｛' ? '{' : raw === '｝' ? '}' : raw;
        const kind = value === '{' || value === '}' ? value : /^[+\-\d.]/u.test(value) ? 'number' : 'word';
        tokens.push({ kind, value, line, column, start, end: offset });
      }
      const rows = raw.split(/\r\n|\n|\r/u);
      if (rows.length === 1) column += raw.length;
      else { line += rows.length - 1; column = rows.at(-1).length + 1; }
    }
    return [...tokens, { kind: 'eof', value: '', line, column, start: offset, end: offset }];
  }

  function parse(source) {
    const tokens = tokenize(source);
    const templates = new Map();
    let index = 0;
    const peek = () => tokens[index];
    function read(kind, message) {
      const token = peek();
      if (token.kind !== kind) throw new ScoreError(message, token);
      index++;
      return token;
    }

    function block(depth) {
      const open = read('{', '这里需要用 { 打开一段画谱。');
      if (depth > 28) throw new ScoreError('花括号嵌套超过 28 层。', open);
      const body = [];
      while (peek().kind !== '}') {
        if (peek().kind === 'eof') throw new ScoreError('这段画谱缺少对应的 }。', open);
        body.push(statement(depth));
      }
      index++;
      return body;
    }

    function statement(depth) {
      const token = read('word', '这里需要一条指令。');
      const name = token.value;
      if (name === '图样') {
        if (depth !== 0) throw new ScoreError('图样只在最外层定义。', token);
        const label = read('word', '图样需要一个名字。');
        if (templates.has(label.value)) throw new ScoreError(`图样「${label.value}」已经定义过。`, label);
        templates.set(label.value, block(depth + 1));
        return null;
      }
      if (!Object.hasOwn(signatures, name)) throw new ScoreError(`没有「${name}」这条指令。`, token);
      const args = [...signatures[name]].map((type) => {
        if (type === 'n') return Number(read('number', `「${name}」需要一个数字。`).value);
        if (type === 's') return read('word', `「${name}」需要一个名字。`).value;
        return block(depth + 1);
      });
      return { name, token, args };
    }

    const statements = [];
    while (peek().kind !== 'eof') {
      const command = statement(0);
      if (command) statements.push(command);
    }
    return { statements, templates };
  }

  const wrapped = (value) => ((value % tau) + tau) % tau;

  function execute({ statements, templates }) {
    const marks = [];
    let state = { x: 0, y: 0, angle: 0, pen: true, width: 1.5, scale: 1, hand: 1, color: colors.黛墨, alpha: 1 };
    const open = new Set();
    let count = 0;
    let box = null;

    function encompass(x, y, padding) {
      if (!box) box = { left: x - padding, right: x + padding, top: y - padding, bottom: y + padding };
      else {
        box.left = Math.min(box.left, x - padding);
        box.right = Math.max(box.right, x + padding);
        box.top = Math.min(box.top, y - padding);
        box.bottom = Math.max(box.bottom, y + padding);
      }
    }

    function length(node, value, min, max, message) {
      if (!Number.isFinite(value) || value < min || value > max) throw new ScoreError(message, node.token);
      return value;
    }

    function check(worldX, worldY, node) {
      if (!Number.isFinite(worldX) || !Number.isFinite(worldY) || Math.max(Math.abs(worldX), Math.abs(worldY)) > 500000) {
        throw new ScoreError('笔走出了画布允许的坐标范围。', node.token);
      }
    }

    function tick(node) {
      count++;
      if (count > maxSteps) throw new ScoreError('画谱运行量超过 18,000 步，请缩小重复次数。', node.token);
    }

    function style() { return { width: state.width * state.scale, color: state.color, alpha: state.alpha }; }

    function move(forward, side, draw, node) {
      const a = state.angle;
      const x = state.x + state.scale * (forward * Math.cos(a) - side * state.hand * Math.sin(a));
      const y = state.y + state.scale * (forward * Math.sin(a) + side * state.hand * Math.cos(a));
      check(x, y, node);
      if (draw && state.alpha && (forward || side)) {
        const spec = style();
        marks.push({ kind: 'line', x: state.x, y: state.y, x2: x, y2: y, ...spec });
        encompass(state.x, state.y, spec.width / 2);
        encompass(x, y, spec.width / 2);
      }
      state.x = x;
      state.y = y;
    }

    function arc(radius, sweep, node) {
      if (!sweep) return;
      const amount = sweep * state.hand * rad;
      const direction = Math.sign(amount);
      const r = radius * state.scale;
      const first = state.angle - direction * Math.PI / 2;
      const last = first + amount;
      const cx = state.x - r * Math.cos(first);
      const cy = state.y - r * Math.sin(first);
      const x = cx + r * Math.cos(last), y = cy + r * Math.sin(last);
      check(cx, cy, node);
      check(x, y, node);
      if (state.pen && state.alpha) {
        const spec = style();
        marks.push({ kind: 'arc', cx, cy, r, first, last, ...spec });
        const reach = Math.abs(amount);
        const extrema = [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2].filter((a) => wrapped((a - first) * direction) <= reach + 1e-10);
        for (const a of [first, last, ...extrema]) encompass(cx + r * Math.cos(a), cy + r * Math.sin(a), spec.width / 2);
      }
      state.x = x;
      state.y = y;
      state.angle = wrapped(state.angle + amount);
    }

    function restoreAround(body, mirror = false) {
      const saved = { ...state };
      interpret(body);
      if (mirror) {
        state = { ...saved, hand: -saved.hand };
        interpret(body);
      }
      state = saved;
    }

    const distance = (node, n) => length(node, n, -3000, 3000, '距离须在 -3000 至 3000 之间。');
    function interpret(body) {
      for (const node of body) {
        tick(node);
        const [a, b] = node.args;
        switch (node.name) {
          case '走': move(distance(node, a), 0, state.pen, node); break;
          case '移': move(distance(node, a), distance(node, b), false, node); break;
          case '转': state.angle = wrapped(state.angle + state.hand * length(node, a, -3600, 3600, '转角须在 -3600° 至 3600° 之间。') * rad); break;
          case '弧': arc(length(node, a, .05, 1500, '弧半径须在 0.05 至 1500 之间。'), length(node, b, -360, 360, '弧的转角须在 -360° 至 360° 之间。'), node); break;
          case '宽': state.width = length(node, a, .05, 40, '笔宽须在 0.05 至 40 之间。'); break;
          case '淡': state.alpha = length(node, a, 0, 1, '浓淡须在 0 至 1 之间。'); break;
          case '缩': state.scale = length(node, state.scale * a, .01, 40, '累计缩放须在 0.01 至 40 之间。'); break;
          case '提': state.pen = false; break;
          case '落': state.pen = true; break;
          case '墨':
            if (!Object.hasOwn(colors, a)) throw new ScoreError(`没有「${a}」这种墨色。`, node.token);
            state.color = colors[a];
            break;
          case '点': {
            const r = length(node, a, .05, 1500, '点半径须在 0.05 至 1500 之间。') * state.scale;
            if (state.alpha) {
              marks.push({ kind: 'dot', x: state.x, y: state.y, r, ...style() });
              encompass(state.x, state.y, r);
            }
            break;
          }
          case '留': restoreAround(a); break;
          case '镜像': restoreAround(a, true); break;
          case '重复':
            if (!Number.isInteger(a) || a < 0 || a > 1200) throw new ScoreError('重复次数须为 0 至 1,200 的整数。', node.token);
            for (let i = 0; i < a; i++) { tick(node); interpret(b); }
            break;
          case '画':
            if (!templates.has(a)) throw new ScoreError(`找不到图样「${a}」。`, node.token);
            if (open.has(a) || open.size >= 28) throw new ScoreError(`图样「${a}」存在循环或调用太深。`, node.token);
            open.add(a);
            interpret(templates.get(a));
            open.delete(a);
            break;
        }
      }
    }

    interpret(statements);
    return { marks, box, steps: count };
  }

  const draw = (source) => execute(parse(source));
  const api = { ScoreError, colors, tokenize, parse, execute, draw };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BrushScore = api;
})(globalThis);
