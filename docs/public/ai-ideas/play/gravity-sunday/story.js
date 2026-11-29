'use strict';

const chapters = GravityChapters;
const get = (id) => document.getElementById(id);
const score = get('score');
let page = 0;
let hasStarted = false;

function element(tag, copy) {
  const node = document.createElement(tag);
  if (copy !== undefined) node.textContent = copy;
  return node;
}

function setFrame(node, index) {
  node.style.setProperty('--panel-x', index % 2 ? '-100%' : '0%');
  node.style.setProperty('--panel-y', index > 1 ? '-100%' : '0%');
}

const markers = chapters.map((chapter, i) => {
  const button = element('button');
  button.type = 'button';
  button.setAttribute('aria-label', `${chapter.time} ${chapter.place}，${chapter.title}`);
  const thumb = element('span');
  thumb.className = 'thumb';
  const img = element('img');
  img.alt = '';
  img.src = 'illustration.png';
  setFrame(thumb, i);
  thumb.append(img);
  const title = element('span', chapter.time);
  title.className = 'thumb-time';
  button.append(thumb, title);
  button.addEventListener('click', () => jump(i));
  get('chapters').append(button);

  const section = element('section');
  section.append(element('h3', `${chapter.time} · ${chapter.title}`), ...chapter.copy.map((line) => element('p', line)));
  get('text-version').append(section);
  return button;
});

function render(index) {
  page = index;
  const chapter = chapters[index];
  setFrame(get('frame'), page);
  get('frame-art').alt = chapter.alt;
  get('panel-time').textContent = `${chapter.time}  ·  ${chapter.place}`;
  get('panel-title').textContent = chapter.title;
  get('panel-copy').replaceChildren(...chapter.copy.map((line) => element('p', line)));
  get('prev').disabled = index === 0;
  get('next').disabled = index === chapters.length - 1;
  markers.forEach((button, i) => {
    if (i === index) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  });
}

function jump(index) {
  if (index < 0 || index >= chapters.length) return;
  if (hasStarted) score.currentTime = chapters[index].cue;
  render(index);
  get('status').textContent = '';
}

function refreshSound(playing) {
  get('sound').setAttribute('aria-pressed', String(playing));
  get('sound-label').textContent = playing ? '暂停配乐' : (hasStarted && !score.ended ? '继续配乐' : '听配乐翻页');
  get('sound-icon').textContent = playing ? 'Ⅱ' : '▷';
}

get('prev').addEventListener('click', () => jump(page - 1));
get('next').addEventListener('click', () => jump(page + 1));
function keyboardTurn(event) {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    const target = page + (event.key === 'ArrowLeft' ? -1 : 1);
    if (target >= 0 && target < chapters.length) {
      jump(target);
      markers[target].focus();
    }
  }
}
get('reader').addEventListener('keydown', keyboardTurn);
get('chapters').addEventListener('keydown', keyboardTurn);
get('sound').addEventListener('click', async () => {
  if (!score.paused) { score.pause(); return; }
  get('status').textContent = '';
  if (score.ended) {
    score.currentTime = 0;
    render(0);
  } else if (!hasStarted) {
    score.currentTime = chapters[page].cue;
  }
  try {
    await score.play();
    hasStarted = true;
    refreshSound(true);
  } catch {
    get('status').textContent = '配乐播放失败，可用 WAV 下载链接打开。';
    refreshSound(false);
  }
});
score.addEventListener('timeupdate', () => {
  if (score.paused) return;
  const index = chapters.findLastIndex(({ cue }) => cue <= score.currentTime);
  if (index >= 0 && index !== page) render(index);
});
score.addEventListener('pause', () => refreshSound(false));
score.addEventListener('ended', () => { render(chapters.length - 1); refreshSound(false); });
render(0);
