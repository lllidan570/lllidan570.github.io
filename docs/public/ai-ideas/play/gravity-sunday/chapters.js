(function (root, build) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = build();
  else root.GravityChapters = build();
})(globalThis, function () {
  'use strict';

  return [
    {
      time: '07:40', place: '晾衣房', title: '一只袜子先走了', cue: 0,
      copy: ['重力请了一天假。', '碗和毛巾刚离开桌面，一只蓝袜子已经从窗户出去了。'],
      alt: '晾衣房里，阿遥仰头看着浮起来的白毛巾和碗。一只蓝条纹袜子已经飘向打开的窗。',
    },
    {
      time: '07:47', place: '外墙', title: '水壶比她快', cue: 7,
      copy: ['阿遥把几条长毛巾打成结，顺着它们上了楼。', '她原想去捞袜子。爬到一半，一只烧水壶无声地超过了她。'],
      alt: '阿遥抓着毛巾结成的绳梯爬过红色外墙，身后漂着杯子、烧水壶和那只袜子。',
    },
    {
      time: '08:03', place: '屋顶', title: '晾衣绳还有空位', cue: 14,
      copy: ['袜子已经过了两条街。', '阿遥用最后一个夹子，夹住了一朵正好经过的云。'],
      alt: '阿遥用一个红木夹把小小的白云夹在屋顶的晾衣绳上，衣绳两端还有旧布。',
    },
    {
      time: '18:12', place: '屋顶', title: '三滴雨', cue: 21,
      copy: ['碗咚地一声，回了原位。', '云还在绳上。阿遥把花盆往底下一推。第一滴打在叶子上，后面两滴都落得很准。'],
      alt: '日落时，夹在晾衣绳上的小云往一盆新芽里滴雨。阿遥已经转身往楼下走。',
    },
  ];
});
