(function (root) {
  'use strict';

  const chinese = {
    Sirius: '天狼星', Canopus: '老人星', Arcturus: '大角星', Vega: '织女一', Capella: '五车二',
    Rigel: '参宿七', Procyon: '南河三', Betelgeuse: '参宿四', Altair: '河鼓二', Aldebaran: '毕宿五',
    Antares: '心宿二', Spica: '角宿一', Pollux: '北河三', Castor: '北河二', Deneb: '天津四',
    Regulus: '轩辕十四', Polaris: '北极星', Dubhe: '天枢', Merak: '天璇', Phecda: '天玑',
    Megrez: '天权', Alioth: '玉衡', Mizar: '开阳', Alkaid: '摇光', Acrux: '十字架二',
    Mimosa: '十字架三', Gacrux: '十字架一', Imai: '十字架四', Mintaka: '参宿三', Alnilam: '参宿二',
    Alnitak: '参宿一', Fomalhaut: '北落师门', Achernar: '水委一', 'Rigil Kentaurus': '南门二',
  };
  const patterns = [
    { name: '北斗七星', color: '#8ec9b9', paths: [['Dubhe', 'Merak', 'Phecda', 'Megrez', 'Dubhe'], ['Megrez', 'Alioth', 'Mizar', 'Alkaid']] },
    { name: '夏季大三角', color: '#ffd389', paths: [['Vega', 'Altair', 'Deneb', 'Vega']] },
    { name: '冬季六边形', color: '#9bd7fe', paths: [['Capella', 'Aldebaran', 'Rigel', 'Sirius', 'Procyon', 'Pollux', 'Capella']] },
    { name: '猎户座主星', color: '#ef9e80', paths: [['Betelgeuse', 'Bellatrix', 'Mintaka', 'Alnilam', 'Alnitak', 'Betelgeuse'], ['Mintaka', 'Rigel', 'Saiph', 'Alnitak']] },
    { name: '秋季四边形', color: '#c9adff', paths: [['Alpheratz', 'Scheat', 'Markab', 'Algenib', 'Alpheratz']] },
    { name: '南十字', color: '#edb2db', paths: [['Gacrux', 'Acrux'], ['Imai', 'Mimosa']] },
  ];
  const api = { chinese, patterns };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NightPatterns = api;
})(globalThis);
