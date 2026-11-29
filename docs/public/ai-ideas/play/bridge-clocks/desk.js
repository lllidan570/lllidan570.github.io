'use strict';

const bridge = BridgeCase;
const byId = (id) => document.getElementById(id);
const clockNames = Object.fromEntries([['official', '标准钟'], ...bridge.clocks.map((clock) => [clock.id, clock.name])]);
const offsets = Object.fromEntries(bridge.clocks.map((clock) => [clock.id, 0]));
const feedback = byId('feedback');
const ending = byId('ending');

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

const time = (minute) => `22:${String(minute).padStart(2, '0')}`;
const corrected = (clock, minute) => time(bridge.corrected(clock, minute, offsets));

for (const clock of bridge.clocks) {
  const label = element('label', `${clock.name}（分钟）`, 'dial');
  label.style.setProperty('--clock', clock.color);
  const select = element('select');
  for (let amount = -8; amount <= 8; amount++) {
    const option = element('option', amount > 0 ? `+${amount}` : String(amount));
    option.value = amount;
    select.append(option);
  }
  select.value = 0;
  select.addEventListener('change', () => {
    offsets[clock.id] = Number(select.value);
    clearResult();
    draw();
  });
  label.append(select);
  byId('dials').append(label);
}

const signals = bridge.signals.map((signal) => {
  const row = element('tr');
  const title = element('th', signal.name);
  title.scope = 'row';
  row.append(title);
  for (const [clock, minute] of signal.readings) {
    row.append(element('td', `${clockNames[clock]} ${time(minute)}`, 'raw'));
  }
  const result = element('td');
  row.append(result);
  byId('signals').append(row);
  return result;
});

const evidence = bridge.people.map((person) => {
  const label = element('label', undefined, 'person');
  const input = element('input');
  input.type = 'radio';
  input.name = 'person';
  input.value = person.id;
  input.required = true;
  input.addEventListener('change', clearResult);
  const identity = element('strong', person.name);
  identity.append(element('span', person.job, 'job'));
  const records = element('ul');
  label.append(input, identity, element('p', person.text), records);
  byId('people').append(label);
  return records;
});

const ruler = byId('ruler');
const position = (minute) => `${100 * (minute - 18) / 24}%`;
for (const minute of [20, 25, 30, 35, 40]) {
  const label = element('span', time(minute), 'ruler-label');
  label.style.left = position(minute);
  ruler.append(label);
}
const marker = element('span', undefined, 'alarm-mark');
ruler.append(marker);

function clearResult() {
  feedback.textContent = '';
  ending.hidden = true;
}

function draw() {
  for (const [i, signal] of bridge.signals.entries()) {
    const [first, second] = signal.readings.map(([clock, minute]) => corrected(clock, minute));
    signals[i].textContent = first === second ? `${first} · 对齐` : `${first} ≠ ${second}`;
    signals[i].className = first === second ? 'yes' : 'no';
  }
  const { clock, minute } = bridge.alarm;
  byId('alarm').textContent = `铃架信号 ${clockNames[clock]} ${time(minute)} → ${corrected(clock, minute)}`;
  marker.style.left = position(bridge.corrected(clock, minute, offsets));
  for (const [index, person] of bridge.people.entries()) {
    const entries = person.records.map((record) => {
      const start = time(record.start);
      const actualStart = corrected(record.clock, record.start);
      const rawRange = record.end === undefined ? start : `${start}–${time(record.end)}`;
      const actualRange = record.end === undefined ? actualStart : `${actualStart}–${corrected(record.clock, record.end)}`;
      return element('li', `${record.note} · ${clockNames[record.clock]} ${rawRange} → ${actualRange}`);
    });
    evidence[index].replaceChildren(...entries);
  }
}

const form = byId('decide');
form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!bridge.signals.every((signal) => bridge.aligned(signal, offsets))) {
    feedback.textContent = '还有记录指向不同时间。先从标准钟的那一行开始。';
    return;
  }
  const person = new FormData(form).get('person');
  if (!bridge.canEnter(person, offsets)) {
    const blockers = { lin: '铃架信号出现时，林回的通话还在继续。', fang: '方栎在一分钟后就到了南票窗。过人行桥至少需要四分钟。', meng: '铃架信号出现时，孟棠的钥匙仍在值班室。' };
    feedback.textContent = blockers[person] || '请先选择一位当事人。';
    return;
  }
  feedback.textContent = '苏禾两次签到之间有四分钟，够她绕经齿轮间。';
  ending.hidden = false;
  ending.focus();
});

draw();
