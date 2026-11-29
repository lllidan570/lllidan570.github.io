'use strict';

const works = [
  { title: '第九次退潮', kind: 'interact', format: '可步行的 3D 港口', path: 'ninth-ebb/index.html', art: 'ninth-ebb/cover.png', focus: '50% 50%', text: '沿盐线进城，坐渡船、拨风管、给温室浇水。低潮会交还一条路，灯塔的盘梯通往海面上方。' },
  { title: '倒着走的底片', kind: 'interact', format: '时间采样与摄影实验', path: 'reverse-wheel/index.html', art: 'reverse-wheel/example.png', focus: '57% 51%', text: '轮子始终向前，照片里的轮却会倒转。给一根辐条刷红，再看正反方向怎样分开。' },
  { title: '桥还没落下', kind: 'interact', format: '短篇推理与三钟校时', path: 'bridge-clocks/index.html', art: 'bridge-clocks/picture.png', focus: '57% 55%', text: '旧铜铃离架时，三只钟各走各的。把它们拨回同一时间，再问谁有空从北岸经过。' },
  { title: '口袋动画台', kind: 'interact', format: '像素动画与 A4 纸上放映', path: 'lantern-frames/index.html', art: 'lantern-frames/example.png', focus: '57% 48%', text: '给蜗牛点一盏灯，沿着淡影逐帧作画。导出透明 GIF，或把动画交给纸上放映机。' },
  { title: '雨往低处走', kind: 'interact', format: '可塑地形与溢流沙盘', path: 'rain-table/index.html', art: 'rain-table/example.png', focus: '52% 48%', text: '把一个雨点落在洼地上，沿着最低溢流路径走到海边。挖个口，再看哪里留住水。' },
  { title: '镜筒回信', kind: 'object', format: '圆柱镜反射与 A4 图纸', path: 'mirror-letter/index.html', art: 'mirror-letter/example.png', focus: '55% 52%', text: '把一只圆柱镜放到标记上，纸上扭弯的字就在镜里合拢。可换自己的图。' },
  { title: '半级台阶', kind: 'media', format: '原创短篇与 EPUB', path: 'half-step/index.html', art: 'half-step/cover.png', focus: '50% 65%', text: '一块从旧楼里拆出的蓝边台阶，刚够一只脚。还有人记得，右边原来留给轮子。' },
  { title: '昼夜之间', kind: 'interact', format: '地球光照图与昼长曲线', path: 'daylight-edge/index.html', art: 'daylight-edge/example.png', focus: '38% 49%', text: '转动带真实海岸线的地球。青线正在日出，金线正在日落。可以任意选点看一天的太阳高度。' },
  { title: '黑场拾音', kind: 'interact', format: '两间立体声迷宫', path: 'blackout-theatre/index.html', art: 'blackout-theatre/cover.png', focus: '57% 48%', text: '剧场暗了。听木梆、瓷铃和铜铃的方向，把它们带到出口。也可用文字方向通关。' },
  { title: '错拍钟', kind: 'media', format: '三轨节奏与立体声 WAV', path: 'staggered-clocks/index.html', art: 'staggered-clocks/example.png', focus: '43% 50%', text: '给三只轮分别写节奏，听它们错开又合上。可导出完整循环音轨和可编辑的节奏文件。' },
  { title: '一张桌子的展览', kind: 'media', format: '8 页可编辑 PowerPoint', path: 'output/pptx/one-table-exhibit.pptx', art: 'one-table-exhibit/cover.png', focus: '60% 61%', text: '五件作品能摆上一张桌。按 15 分钟路线轮流试光、水、声音、回放和压印。' },
  { title: '岔路时标', kind: 'object', format: '可变字体与试字台', path: 'forkline-type/index.html', art: 'forkline-type/example.png', focus: '50% 44%', text: '给自己的时刻表排一行字。试试不同字重和右倾角，下载实际可用的等宽 TTF。' },
  { title: '纸上起风', kind: 'object', format: '纸张浮雕模具与 STL', path: 'paper-relief/index.html', art: 'paper-relief/example.png', focus: '50% 59%', text: '把一只燕子夹在凹凸模之间。旋转查看、切开看配合，也可导出自选图案的 STL。' },
  { title: '池底的太阳', kind: 'interact', format: '水波与折射实验', path: 'pool-light/index.html', art: 'pool-light/example.png', focus: '44% 50%', text: '点一下水面，再切到侧视图，找出哪些光束在池底交成一条亮纹。' },
  { title: '针脚', kind: 'interact', format: '双人棋与电脑对手', path: 'needle-game/index.html', art: 'needle-game/example.png', focus: '54% 49%', text: '在一块棋布上共用线轴，争抢得分环。每走一段，就给后来的人少留一条路。' },
  { title: '重力休息日', kind: 'media', format: '四格短篇与原创配乐', path: 'gravity-sunday/index.html', art: 'gravity-sunday/illustration.png', focus: '50% 50%', text: '一只蓝袜子飞出窗，一个水壶超过了阿遥。她最后用晾衣夹捉住一朵云。' },
  { title: '砂谱', kind: 'interact', format: '可听的驻波实验', path: 'standing-sand/index.html', art: 'standing-sand/example.png', focus: '50% 49%', text: '让砂粒显出方膜上的驻波节点。在同一个 550 Hz 下，用不同振型组合留下不同的纹样。' },
  { title: '口袋潮汐', kind: 'object', format: '五层纸景与 A4 图纸', path: 'pocket-tide/index.html', art: 'pocket-tide/example.png', focus: '50% 50%', text: '从拱窗看一座海口，移动视线，让近浪掩映岬角和灯塔。可打印剪折。' },
  { title: '借来的十秒', kind: 'interact', format: '四关时间谜题', path: 'borrowed-seconds/index.html', art: 'borrowed-seconds/example.png', focus: '50% 48%', text: '把十秒行动封存下来。时间退回起点，过去的你会再走一遍，和现在的你交班。' },
  { title: '断岸拼图', kind: 'interact', format: '四关河道拼图', path: 'river-jigsaw/index.html', art: 'river-jigsaw/example.png', focus: '48% 54%', text: '旋转拼片，填好河岸，也把每段水道接成一条完整的河。' },
  { title: '直线从圆里来', kind: 'object', format: '连杆实验与纸模板', path: 'circle-line/index.html', art: 'circle-line/example.png', focus: '50% 56%', text: '拖动曲柄，让七根杆带着一支笔画直线。改短一根，再看它偏了多少。' },
  { title: '折枝画谱', kind: 'interact', format: '中文绘图语言', path: 'brush-score/index.html', art: 'brush-score/example.png', focus: '51% 54%', text: '写下「走」「弧」和「镜像」，再逐笔看花印、海纹或树枝怎样长出来。' },
  { title: '线画工坊', kind: 'object', format: '绕线图与制作模板', path: 'thread-loom/index.html', art: 'thread-loom/example.png', focus: '66% 51%', text: '用一根线绕出渡鸦。可以换自己的图，逐步看钉号，导出绕线表和钉位图。' },
  { title: '把窗放回天上', kind: 'media', format: '42 秒原创短片', path: 'return-window/index.html', art: 'return-window/cover.png', focus: '50% 58%', text: '阿岑扶起一扇旧车窗，玻璃上的雨往回走。含原创音轨和可下载短片。' },
  { title: '夜班渡船', kind: 'interact', format: 'Excel 排队实验', path: 'output/xlsx/night-ferry.xlsx', art: 'ferry-lab/example.png', text: '让两种班次接同一批客人。改首班时间，观察座位相同的情况下，队伍怎样变长。' },
  { title: '纸声片', kind: 'object', format: '可打印声轨与读音器', path: 'paper-audio/index.html', art: 'paper-audio/example.png', text: '把几秒声音刻成黑带。用原图或四角校准的照片，把音读回成 WAV。' },
  { title: '夜空留座', kind: 'interact', format: '离线恒星图', path: 'night-seats/index.html', art: 'night-seats/example.png', focus: '67% 51%', text: '换一个地方和时刻，把真实星表转到眼前。找星、留座，也能导出观测卡。' },
  { title: '条带放映机', kind: 'object', format: '纸上动画与制版', path: 'strip-cinema/index.html', art: 'strip-cinema/example.png', focus: '50% 45%', text: '六帧动画印在同一张纸上。滑动遮片，让一尾鲸在舷窗里摆尾。' },
  { title: '太阳签字处', kind: 'object', format: 'A4 日晷与模拟', path: 'sun-sign/index.html', art: 'sun-sign/example.png', focus: '50% 55%', text: '按日期移动笔尖，让影子给出太阳时。附可打印的北京日晷和 2027 年校正表。' },
  { title: '时间切片台', kind: 'interact', format: '视频图像实验', path: 'time-slit/index.html', art: 'time-slit/example.png', focus: '50% 53%', text: '逐帧取出同一条细线，让视频中的时间变成一张可导出的照片。' },
  { title: '翻岸', kind: 'interact', format: '五关纸带谜题', path: 'fold-shore/index.html', art: 'fold-shore/example.png', text: '在拨钮格上翻过一条横带或竖带，找齐两面纸上的印记，走到渡口。' },
  { title: '目光背后的纸', kind: 'interact', format: '立体图工具', path: 'depth-ink/index.html', art: 'depth-ink/example.png', text: '在一张随机点图里藏进字或月牙，靠视差把图案读出来。' },
  { title: '档案星图', kind: 'interact', format: '文档工具', path: 'note-constellations/index.html', art: 'note-constellations/example-map.png', text: '装入自己的 Markdown，找相互引用的笔记和接不上的链接。' },
  { title: '回声房', kind: 'interact', format: '声学模拟', path: 'echo-room/index.html', art: 'echo-room/example-room.png', text: '用几何图看清回声怎样碰墙，再分别试听石壁、灰泥和厚布。' },
  { title: '声音邮票', kind: 'interact', format: '频谱工具', path: 'sound-stamp/index.html', art: 'sound-stamp/example-stamp.png', text: '从一整段录音中剥出几秒，同时保存 WAV 和频谱图。' },
  { title: '一刀小志', kind: 'object', format: '纸上编辑器', path: 'one-cut-zine/index.html', art: 'one-cut-zine/proof.png', focus: '68% 65%', text: '编辑八页并生成一张 A4，一条剪缝就能把平纸折成书。' },
  { title: '墨生群岛', kind: 'interact', format: '动态版画', path: 'ink-garden/index.html', art: 'ink-garden/specimens.png', text: '拖动笔尖，让一块墨迹生长成斑点、枝纹与小岛。' },
  { title: '山月折影', kind: 'object', format: '双投影模型', path: 'two-shadows/index.html', art: 'two-shadows/two-shadows.png', focus: '50% 60%', text: '一块雕塑有两道互相垂直的影子。正面是山，侧面是月。' },
  { title: '回拨电台', kind: 'interact', format: '互动短篇', path: 'rewind-radio/index.html', art: 'rewind-radio/radio.png', focus: '50% 67%', text: '重来一遍清晨，带着上一轮听见的线索，把包裹交给第九盏灯。' },
  { title: '伏潮城 · 随潮改道', kind: 'interact', format: '互动地图', path: 'fuchao-city/index.html', art: 'fuchao-city/tide-comparison.png', focus: '70% 47%', text: '潮水抬高以后，去白塔的路从拱桥升上屋顶，再转向高架。' },
  { title: '七点零六的钥匙', kind: 'media', format: '短篇与拟音', path: 'sound-archive/index.html', art: 'sound-archive/cover.png', focus: '50% 68%', text: '收到一段来自未来的声响。寄往的地址，昨天下午已经拆了。' },
  { title: '同拍 · 光路谜题', kind: 'interact', format: '四关游戏', path: 'light-beats/index.html', art: 'gallery/light-beats.png', text: '转动镜子，改变等待时间，让两束光在同一拍抵达。' },
  { title: '船灯电报', kind: 'object', format: 'A4 打印件', path: 'output/pdf/lantern-telegram.pdf', art: 'gallery/lantern-telegram.png', text: '用九扇纸窗，读出同一张方格里的四行电报。' },
  { title: '借形', kind: 'media', format: '15 秒循环', path: 'borrowed-forms/borrowed-forms.webp', art: 'borrowed-forms/plates.png', focus: '50% 48%', text: '540 个光点依次结成飞蛾、灯和帆船。' },
  { title: '字音织机', kind: 'interact', format: '声音工具', path: 'text-music/index.html', art: 'gallery/text-music.png', text: '把一句话变成旋律，逐字试听，导出 WAV 和 MIDI。' },
  { title: '拼片工坊', kind: 'interact', format: '制作图工具', path: 'tile-atelier/index.html', art: 'tile-atelier/sample-pattern.png', focus: '50% 37%', text: '把图片限制在几种颜色，改过方格以后导出用量和制作图。' },
  { title: '一侧 · 莫比乌斯环', kind: 'object', format: '3D 模型', path: 'one-sided-ring/index.html', art: 'one-sided-ring/one-sided-ring.png', focus: '75% 37%', text: '转动一件三维物件，沿金边走两圈，回到原处。' },
  { title: '星潮 · 轨道实验室', kind: 'interact', format: '物理模拟', path: 'index.html', art: 'gallery/orbital-lab.png', text: '给航行器一次点火，看看闭合轨道怎样变成逃逸航线。' },
];

const collection = document.getElementById('collection');
const count = document.getElementById('count');
const filters = Array.from(document.querySelectorAll('[data-filter]'));
const search = document.getElementById('search');
const surprise = document.getElementById('surprise');
const empty = document.getElementById('empty');
const normalize = (input) => input.normalize('NFKC').toLowerCase();
const summaries = works.map(({ title, format, text, path }) => normalize([title, format, text, path].join(' ')));
let kind = 'all';
let visible = [];
const cards = works.map((work) => {
  const article = document.createElement('article');
  article.className = 'work';
  const link = document.createElement('a');
  link.href = work.path;
  const art = document.createElement('div');
  art.className = 'art';
  const image = document.createElement('img');
  image.src = work.art;
  image.alt = '';
  image.loading = 'lazy';
  if (work.focus) image.style.setProperty('--focus', work.focus);
  art.append(image);
  const info = document.createElement('div');
  info.className = 'work-info';
  const meta = document.createElement('div');
  meta.className = 'metadata';
  const format = document.createElement('span');
  format.textContent = work.format;
  const arrow = document.createElement('span');
  arrow.textContent = '↗';
  arrow.setAttribute('aria-hidden', 'true');
  meta.append(format, arrow);
  const heading = document.createElement('h3');
  heading.textContent = work.title;
  const description = document.createElement('p');
  description.textContent = work.text;
  info.append(meta, heading, description);
  link.append(art, info);
  article.append(link);
  collection.append(article);
  return article;
});

function refresh() {
  const words = normalize(search.value.trim()).split(/\s+/u).filter(Boolean);
  filters.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.filter === kind)));
  visible = [];
  cards.forEach((card, i) => {
    card.hidden = (kind !== 'all' && works[i].kind !== kind) || words.some((word) => !summaries[i].includes(word));
    if (!card.hidden) visible.push(works[i]);
  });
  count.textContent = `${visible.length} 件`;
  empty.hidden = visible.length > 0;
  surprise.disabled = visible.length === 0;
}

for (const button of filters) button.addEventListener('click', () => { kind = button.dataset.filter; refresh(); });
search.addEventListener('input', refresh);
document.getElementById('reset').addEventListener('click', () => {
  search.value = '';
  kind = 'all';
  refresh();
  search.focus();
});
surprise.addEventListener('click', () => {
  const work = visible[Math.floor(Math.random() * visible.length)];
  if (work) location.assign(work.path);
});
refresh();
