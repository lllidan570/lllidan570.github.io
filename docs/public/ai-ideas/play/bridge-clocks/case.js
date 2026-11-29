'use strict';

(function expose() {
  const clocks = [
    { id: 'tower', name: '塔亭', color: '#c57c46' },
    { id: 'lock', name: '闸房', color: '#4c9caa' },
    { id: 'platform', name: '北站台', color: '#a27cbb' },
  ];
  const signals = [
    { name: '整分校时铃', readings: [['official', 18], ['tower', 21]] },
    { name: '空车碰响路槛', readings: [['tower', 26], ['lock', 21]] },
    { name: '桥灯转黄', readings: [['lock', 29], ['platform', 35]] },
  ];
  const alarm = { clock: 'platform', minute: 30 };
  const people = [
    { id: 'lin', name: '林回', job: '桥务员', text: '塔亭的双人通话全程有记录。她一直坐在固定话机前。', records: [
      { clock: 'tower', start: 27, end: 30, note: '塔亭通话开始到结束' },
    ] },
    { id: 'fang', name: '方栎', job: '装卸工', text: '他在南票窗亲手签收，窗边的时间取自闸房钟。从北岸经旁边的人行桥走到南岸至少要四分钟。', records: [
      { clock: 'lock', start: 25, note: '本人在南票窗签收' },
    ] },
    { id: 'meng', name: '孟棠', job: '检修员', text: '他唯一的一把齿轮间钥匙交给了值班室。签回之前，他进不了门。', records: [
      { clock: 'lock', start: 20, end: 26, note: '钥匙寄存，到点签回' },
    ] },
    { id: 'su', name: '苏禾', job: '摆渡员', text: '她先送来一支船桨，之后到塔亭领走油布。北岸两个地点彼此步行一分钟，二者各离齿轮间一分钟。', records: [
      { clock: 'platform', start: 28, note: '北站台交付船桨' },
      { clock: 'tower', start: 31, note: '塔亭领取油布' },
    ] },
  ];

  function corrected(clock, minute, offsets) {
    return minute - (offsets[clock] ?? 0);
  }

  function aligned(signal, offsets) {
    const [first, second] = signal.readings;
    return corrected(...first, offsets) === corrected(...second, offsets);
  }

  function canEnter(id, offsets) {
    const time = corrected(alarm.clock, alarm.minute, offsets);
    const records = people.find((person) => person.id === id)?.records;
    if (!records) return false;
    const start = (record) => corrected(record.clock, record.start, offsets);
    const end = (record) => corrected(record.clock, record.end, offsets);
    const [first, second] = records;
    switch (id) {
      case 'lin': return time < start(first) || time > end(first);
      case 'fang': return Math.abs(time - start(first)) >= 4;
      case 'meng': return time < start(first) || time >= end(first);
      case 'su': return time - start(first) >= 1 && start(second) - time >= 1;
    }
    return false;
  }

  const api = { clocks, signals, alarm, people, corrected, aligned, canEnter };
  if (typeof module !== 'undefined') module.exports = api;
  else globalThis.BridgeCase = api;
})();
