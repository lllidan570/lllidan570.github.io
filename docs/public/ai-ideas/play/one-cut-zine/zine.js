(function (root) {
  'use strict';

  const sheet = { width: 297, height: 210, columns: 4, rows: 2 };
  const imposition = [5, 4, 3, 2, 6, 7, 8, 1].map((page, i) => ({ page, x: i % 4, y: Math.floor(i / 4), rotate: i < 4 }));
  const templates = [
    { title: '回来时，\n灯还亮着', body: '七则关于早晨、河岸和回来的事。', icon: 'lamp' },
    { title: '钟楼还没醒', body: '拿起包裹的时候，秒针静在最短的一格里。窗外有人把雨伞倒过来晾。', icon: 'clock' },
    { title: '河有两张地图', body: '退潮让水底的路露出一会儿。涨潮沿着屋顶又画了一条。画图的人迟到了，还带着两张。', icon: 'river' },
    { title: '纸盒里装着雨', body: '收音机里有一阵铁皮声。抬头去看屋檐，那里早已经拆了。', icon: 'dial' },
    { title: '从侧边看', body: '山把身子转过去，把正面的石头都留在了另一张影子里。现在，只剩一弯月。', icon: 'moon' },
    { title: '逗号以后', body: '把没寄出去的话弹一遍。听见逗号的时候，给它留两拍，让风进去。', icon: 'notes' },
    { title: '第二圈', body: '沿着同一条边往前走。回来的人交还一把钥匙，说自己途中走过了两面。', icon: 'ring' },
    { title: '灯仍然\n朝着河', body: '在岸边等船的人也等到了半扇窗里的光。\n\n把这张纸送给下一位回来的人。', icon: 'window' },
  ];
  const icons = { lamp: '提灯', clock: '钟面', river: '水纹', dial: '电台', moon: '月亮', notes: '音符', ring: '环', window: '窗户', blank: '空白' };
  const encoder = new TextEncoder();
  const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
  const closing = /^[，。！？；：、）】》」』”’…]/u;
  const opening = /^[（【《「『“‘]/u;

  function pdfImage(jpeg, pixelsWide, pixelsHigh, paper = sheet) {
    if (!pixelsWide || !pixelsHigh || jpeg[0] !== 0xff || jpeg[1] !== 0xd8) throw new Error('Expected a JPEG image');
    if (![paper.width, paper.height].every((value) => Number.isFinite(value) && value > 0)) throw new RangeError('Invalid paper dimensions');
    const pageW = (paper.width * 72 / 25.4).toFixed(4);
    const pageH = (paper.height * 72 / 25.4).toFixed(4);
    const items = [];
    let size = 0;
    const offsets = [0];
    function emit(data) {
      const bytes = typeof data === 'string' ? encoder.encode(data) : data;
      items.push(bytes);
      size += bytes.byteLength;
    }
    function object(number, ...content) {
      offsets[number] = size;
      emit(`${number} 0 obj\n`);
      content.forEach(emit);
      emit('\nendobj\n');
    }
    emit('%PDF-1.4\n');
    emit(Uint8Array.from([37, 180, 215, 212, 216, 10]));
    object(1, '<< /Type /Catalog /Pages 2 0 R >>');
    object(2, '<< /Type /Pages /Count 1 /Kids [3 0 R] >>');
    object(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Sheet 4 0 R >> >> /Contents 5 0 R >>`);
    object(4, `<< /Type /XObject /Subtype /Image /Width ${pixelsWide} /Height ${pixelsHigh} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.byteLength} >>\nstream\n`, jpeg, '\nendstream');
    const operations = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Sheet Do\nQ\n`;
    object(5, `<< /Length ${encoder.encode(operations).length} >>\nstream\n`, operations, 'endstream');
    const crossReference = size;
    emit('xref\n0 6\n0000000000 65535 f \n');
    offsets.slice(1).forEach((offset) => emit(`${String(offset).padStart(10, '0')} 00000 n \n`));
    emit(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${crossReference}\n%%EOF\n`);
    const result = new Uint8Array(size);
    let cursor = 0;
    for (const item of items) { result.set(item, cursor); cursor += item.length; }
    return result;
  }

  function rowsOf(text, maxWidth, measure) {
    const rows = [];
    for (const line of String(text).split('\n')) {
      const characters = segmenter ? Array.from(segmenter.segment(line), ({ segment }) => segment) : Array.from(line);
      const units = [];
      let pending = '';
      for (const char of characters) {
        if (opening.test(char)) pending += char;
        else if (!pending && units.length && closing.test(char)) units[units.length - 1] += char;
        else { units.push(pending + char); pending = ''; }
      }
      if (pending) units.push(pending);
      let row = '';
      for (const unit of units) {
        if (row && measure(row + unit) > maxWidth) { rows.push(row); row = ''; }
        row += unit;
      }
      rows.push(row);
    }
    return rows;
  }

  const library = { sheet, imposition, templates, icons, rowsOf, pdfImage };
  if (typeof module === 'object' && module.exports) module.exports = library;
  else root.OneCutZine = library;
})(globalThis);
