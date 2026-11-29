(function (root) {
  'use strict';

  const maps = [
    { name: '第一道河湾', land: ['AABB', 'ACCB', 'DCCB'], river: { from: [0, 1], into: 'W', turns: 'ESEE', out: 'E' } },
    { name: '绕过水塔', land: ['AABBB', 'ACBBB', 'DCEEF', 'DDEFF'], river: { from: [0, 2], into: 'W', turns: 'EENNEE', out: 'E' } },
    { name: '双层堤', land: ['AAABBB', 'ACCCBD', 'ECCFDD', 'EEFFGD', 'HHFGGG'], river: { from: [0, 3], into: 'W', turns: 'EENENEESS', out: 'E' } },
    { name: '缺角河口', land: ['AAABBB.', 'ACCBBDD', 'ECCFDDD', 'EEFFGGI', '.HHHGII'], river: { from: [0, 2], into: 'W', turns: 'EENEESEESS', out: 'E' } },
  ];

  if (typeof module === 'object' && module.exports) module.exports = maps;
  else root.RiverMaps = maps;
})(globalThis);
