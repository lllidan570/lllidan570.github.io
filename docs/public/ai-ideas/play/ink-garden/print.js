(function (root) {
  'use strict';

  const inks = {
    blue: { title: '矿青', stops: [[0, 245, 238, 210], [0.19, 217, 216, 182], [0.40, 125, 161, 146], [0.68, 49, 107, 107], [1, 22, 58, 65]] },
    red: { title: '赭石', stops: [[0, 248, 231, 197], [0.18, 232, 202, 156], [0.43, 198, 138, 100], [0.70, 144, 76, 65], [1, 78, 53, 55]] },
    dusk: { title: '薄暮', stops: [[0, 238, 233, 225], [0.23, 209, 199, 202], [0.49, 156, 140, 164], [0.75, 98, 82, 125], [1, 48, 47, 77]] },
  };

  function lookup(stops) {
    const table = [];
    let i = 1;
    for (let shade = 0; shade <= 255; shade++) {
      const threshold = shade / 255;
      while (threshold > stops[i][0]) i++;
      const [a, ...light] = stops[i - 1];
      const [b, ...dark] = stops[i];
      const f = (threshold - a) / (b - a);
      table.push(light.map((component, ch) => Math.round(component + (dark[ch] - component) * f)));
    }
    return table;
  }

  const tables = Object.fromEntries(Object.entries(inks).map(([key, ink]) => [key, lookup(ink.stops)]));

  function paint(field, name, into) {
    const { v, u, seed } = field;
    const rgba = into ?? new Uint8ClampedArray(v.length * 4);
    const table = tables[name] ?? tables.blue;
    for (let i = 0; i < v.length; i++) {
      const tone = Math.max(0, Math.min(255, Math.round((v[i] * 2.38 + (1 - u[i]) * 0.46 - 0.035) * 255)));
      const [r, g, b] = table[tone];
      let salt = Math.imul(i + seed, 374761393);
      salt = Math.imul(salt ^ (salt >>> 13), 1274126177);
      const grain = ((salt >>> 22) & 15) - 7;
      const at = i * 4;
      rgba[at] = r + grain;
      rgba[at + 1] = g + grain;
      rgba[at + 2] = b + grain;
      rgba[at + 3] = 255;
    }
    return rgba;
  }

  const api = { inks, paint };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.InkPrint = api;
})(globalThis);
