(function (root) {
  'use strict';

  const DEADLINE = 16;
  const START = 6 * 60 + 50;

  const places = {
    archive: { name: '旧电台', x: 0.17, y: 0.46, text: '雨停在六点五十。值班桌上多了一个没有发件人地址的包裹，纸签写着「交给第九盏灯」。回拨柄卡在最后一个刻度上。' },
    station: { name: '钟楼站', x: 0.25, y: 0.29, text: '钟楼还没对外报时。通往屋脊的铁门有一块磨掉几个字的提示牌，右侧是往白塔的坡道。' },
    pier: { name: '浮钟码头', x: 0.34, y: 0.71, text: '码头维修台还在播音。守船人把耳罩递给你，说夜班最后一条要把杂音听完。' },
    market: { name: '盐仓摊巷', x: 0.63, y: 0.74, text: '手推车开始往高处走。卖布的摊主用一张撕下来的货单垫住摇晃的桌脚。' },
    roof: { name: '屋脊连桥', x: 0.54, y: 0.39, text: '河面下面的护栏只剩几处铆钉还露在外面。桥上的交班灯按着自己的节奏发亮。' },
    tower: { name: '白塔观测台', x: 0.79, y: 0.17, text: '这里的风又把雨吹回来了。白塔的高线仍能过人，栏杆上挂着一串空铃铛。' },
    greenhouse: { name: '屋顶温室', x: 0.80, y: 0.53, text: '玻璃屋沿墙排了九盏灯，前八盏的玻璃上都贴着水汽。第九盏外有一只小小的听筒。' },
  };

  const memories = {
    address: { bit: 1, title: '第九盏灯', text: '码头维修台说，包裹交给屋顶温室的夜班守灯人。联络时敲三短一长。' },
    latch: { bit: 2, title: '屋脊门闩', text: '钟楼站的铁门要提起门闩，再向内推。' },
    eaves: { bit: 4, title: '旧货单', text: '旧盐仓雨棚已经拆除。摊主把那片铁皮屋檐下的雨声寄去温室。' },
    witness: { bit: 8, title: '交班灯', text: '夜班守灯人接到包裹会把第九盏灯转向河面，桥上的人也能看见。' },
  };

  const routes = [
    { from: 'archive', to: 'station', time: 2, name: '钟楼街' },
    { from: 'archive', to: 'pier', time: 3, close: 6, name: '低栈道' },
    { from: 'pier', to: 'market', time: 3, close: 8, name: '旧拱桥' },
    { from: 'market', to: 'station', time: 5, name: '盐仓坡道' },
    { from: 'station', to: 'roof', time: 3, gate: 'latch', name: '上屋脊的铁门' },
    { from: 'roof', to: 'greenhouse', time: 3, name: '屋脊步道' },
    { from: 'station', to: 'tower', time: 6, name: '白塔高线' },
    { from: 'tower', to: 'roof', time: 2, name: '观测台连廊' },
    { from: 'market', to: 'greenhouse', time: 7, name: '温室石阶' },
  ];

  const explorations = {
    station: { id: 'latch', label: '读铁门上的提示牌', time: 1, line: '磨掉的是「推」字。牌子上的示意图还在，门闩要先向上提。' },
    pier: { id: 'address', label: '戴耳罩听完维修台录音', time: 4, line: '录音最后挤出一句话。「第九盏灯在屋顶温室，敲三短一长。」你摘下耳罩时，潮水已经漫过了低栈道。' },
    market: { id: 'eaves', label: '捡起摊桌下的旧货单', time: 1, line: '货单背面写着「旧盐仓，铁皮屋檐，雨声一份」。摊主瞥了一眼纸盒，点点头。' },
    roof: { id: 'witness', label: '看交班灯换向', time: 2, open: 6, close: 12, line: '有人在桥另一边喊，温室接到包裹以后会把最边上一盏灯转向河面。河上的船也能看见。' },
  };

  const endings = {
    delivered: {
      title: '退件送达',
      body: '守灯人用玻璃串压住纸签。她把盒盖掀开一条缝，铁皮屋檐下的雨就落了几秒钟。你离开时，她还站在窗边听。',
    },
    lit: {
      title: '亮给河面的一盏灯',
      body: '守灯人掀开盒盖，旧盐仓檐下的雨在温室里落了几秒。她把第九盏灯转向河面。桥上的人看到了，也把手中那盏提得高了一点。',
    },
    late: {
      title: '末班呼叫已经结束',
      body: '六点的频段灭了。晨班电台开始读出当天潮汐，盒子还在你手里。你可以带着听到的线索回拨。',
    },
  };

  function clock(time) {
    const minutes = START + time;
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  }

  function start() {
    return { place: 'archive', time: 0, memory: 0, loops: 1, end: null, note: '', log: [] };
  }

  const knows = (state, name) => !!(state.memory & memories[name].bit);
  const canRewind = (state) => state.time > 0 && (state.end === null || state.end === 'late');

  function routeReason(state, route) {
    if (state.end) return '这一轮已经结束';
    if (route.gate && !knows(state, route.gate)) return '铁门关着';
    if (route.close !== undefined && state.time + route.time > route.close) return '抵达前会涨潮封路';
    if (state.time + route.time > DEADLINE) return '会错过 07:06';
    return '';
  }

  function choices(state) {
    if (state.end) return [];
    const walk = routes.flatMap((route) => {
      const to = route.from === state.place ? route.to : route.to === state.place ? route.from : null;
      if (!to) return [];
      return [{ id: `go:${to}`, to, route, label: `去${places[to].name}`, note: route.name, time: route.time, reason: routeReason(state, route) }];
    });
    const here = explorations[state.place];
    const other = [];
    if (here) {
      let reason = '';
      if (knows(state, here.id)) reason = '笔记里已经记下';
      else if (state.time < (here.open ?? 0)) reason = `${clock(here.open)} 开始`;
      else if (state.time + here.time > (here.close ?? DEADLINE)) reason = '来不及听完';
      other.push({ id: `listen:${here.id}`, label: here.label, description: here, time: here.time, reason });
    }
    if (state.place === 'greenhouse') {
      const knowsAddress = knows(state, 'address');
      for (const [suffix, label] of [['right', '三短一长'], ['even', '四下等长'], ['wrong', '两长一短']]) {
        const time = suffix === 'right' ? 2 : 1;
        const reason = !knowsAddress ? '还未确认收件暗号' : state.time + time >= DEADLINE ? '会错过接收时刻' : '';
        other.push({ id: `knock:${suffix}`, label: `叩响听筒 · ${label}`, time, reason });
      }
    }
    const wait = [{ id: 'wait', label: '等一分钟', time: 1, reason: '' }];
    return [...other, ...walk, ...wait];
  }

  function rewind(state) {
    if (!canRewind(state)) return state;
    return {
      ...start(), memory: state.memory, loops: state.loops + 1,
      note: `回拨柄回到 06:50。包裹还没离开桌面，你记得前一轮听到的事。`,
      log: [...state.log, { time: state.time, loop: state.loops, line: '回拨到 06:50' }].slice(-40),
    };
  }

  function act(state, id) {
    if (id === 'rewind') return rewind(state);
    const action = choices(state).find((choice) => choice.id === id);
    if (!action || action.reason) return state;
    const next = { ...state, time: state.time + action.time };
    let note;
    if (action.to) {
      next.place = action.to;
      note = `走过${action.route.name}，抵达${places[action.to].name}。`;
    } else if (action.description) {
      next.memory |= memories[action.description.id].bit;
      note = action.description.line;
    } else if (id === 'knock:right') {
      next.end = knows(state, 'witness') && knows(state, 'eaves') ? 'lit' : 'delivered';
      note = '听筒响了一下，玻璃门开了。';
    } else if (id.startsWith('knock:')) {
      note = '听筒里只有风，灯仍朝着室内。';
    } else {
      note = '一分钟过去，河水又贴近了一道台阶。';
    }
    if (!next.end && next.time >= DEADLINE) next.end = 'late';
    next.note = note;
    next.log = [...state.log, { time: next.time, loop: next.loops, line: action.label }].slice(-40);
    return next;
  }

  const library = { DEADLINE, places, memories, routes, endings, start, clock, knows, canRewind, routeReason, choices, act };
  if (typeof module === 'object' && module.exports) module.exports = library;
  else root.RewindRadio = library;
})(globalThis);
