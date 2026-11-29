(function (root) {
  'use strict';

  const title = '把窗放回天上';
  const duration = 42;
  const shots = [
    { at: 0, end: 14.2, file: 'depot.png', name: '扶起车窗', subject: [.63, .49], zoom: [.045, .145] },
    { at: 14.2, end: 28.1, file: 'tag.png', name: '窗角纸签', subject: [.69, .47], zoom: [.05, .123] },
    { at: 28.1, end: 42, file: 'courtyard.png', name: '玻璃朝天', subject: [.65, .53], zoom: [.095, .01] },
  ];
  const captions = [
    { at: 3.05, end: 8.05, lines: ['凌晨四点，阿岑扶起一扇', '退回来的旧车窗。'] },
    { at: 8.2, end: 13.8, lines: ['窗外刚停雨。', '玻璃上的雨却一滴滴往上走。'] },
    { at: 14.8, end: 19.7, lines: ['她翻到窗角的纸签。'] },
    { at: 19.9, end: 27.5, lines: ['「请把窗放回有云的一面。」', '她一直当它是安装说明。'] },
    { at: 28.7, end: 34.6, lines: ['她把车窗抬到院里，', '玻璃朝天。'] },
    { at: 34.8, end: 41.1, lines: ['云接住最后一滴。', '窗里那场雨，这才下完。'] },
  ];

  const clamp = (x, min = 0, max = 1) => Math.min(max, Math.max(min, x));
  const smooth = (x) => {
    const t = clamp(x);
    return t * t * (3 - 2 * t);
  };
  const activeAt = (second) => {
    let i = shots.length - 1;
    while (i > 0 && second < shots[i].at) i--;
    return i;
  };
  const captionAt = (second) => captions.find(({ at, end }) => second >= at && second < end);

  const api = { title, duration, shots, captions, clamp, smooth, activeAt, captionAt };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ReturnWindow = api;
})(globalThis);
