(function (root) {
  'use strict';

  const extension = /\.(?:md|markdown)$/i;
  const key = (path) => path.normalize('NFC').toLowerCase();
  const stem = (path) => path.split('/').at(-1).replace(extension, '');

  function clean(path) {
    const result = [];
    for (const entry of path.trim().replaceAll('\\', '/').split('/')) {
      if (!entry || entry === '.') continue;
      if (entry === '..') {
        if (!result.length) return null;
        result.pop();
      } else result.push(entry);
    }
    return result.join('/');
  }

  function textLines(text) {
    const lines = String(text).replace(/^\uFEFF/u, '').split(/\r?\n/);
    const body = [];
    let fence;
    let metadata = null;
    let offset = 0;
    if (lines[0].trim() === '---') {
      const end = lines.slice(1).findIndex((line) => /^(?:---|\.\.\.)\s*$/u.test(line));
      if (end >= 0) {
        metadata = lines.slice(1, end + 1);
        offset = end + 2;
      }
    }
    for (const line of lines.slice(offset)) {
      const delimiter = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/u);
      if (delimiter) {
        if (!fence) fence = delimiter[1];
        else if (delimiter[1][0] === fence[0] && delimiter[1].length >= fence.length && !delimiter[2].trim()) fence = null;
        continue;
      }
      if (fence || /^(?: {4}|\t)/u.test(line)) continue;
      body.push(line.replace(/(`+)(.*?)\1/gu, '').replace(/<!--.*?-->/gu, ''));
    }
    return { body, metadata };
  }

  function references(text) {
    const { body, metadata } = textLines(text);
    const found = [];
    const tags = new Set();
    const titleLine = body.find((line) => /^ {0,3}#\s+/.test(line));
    const title = titleLine?.replace(/^\s*#\s+/, '').replace(/\s+#+\s*$/, '').trim() ?? '';
    for (const line of metadata ?? []) {
      const slot = line.match(/^tags:\s*\[?([^\]]*)\]?\s*$/iu);
      if (!slot) continue;
      for (const token of slot[1].split(',')) {
        const tag = token.trim().replace(/^[#'"]+|['"]+$/gu, '');
        if (tag) tags.add(tag);
      }
    }
    for (const line of body) {
      for (const [, inside] of line.matchAll(/\[\[([^\]\n]+)\]\]/gu)) {
        const target = inside.split('|')[0].split('#')[0].trim();
        if (target) found.push({ target, wiki: true });
      }
      for (const [, prefix, inside] of line.matchAll(/(!?)\[[^\]\n]*\]\(\s*(<[^>\n]*>|[^\s)]+)(?:\s+['"][^\n]*?['"])?\s*\)/gu)) {
        if (prefix) continue;
        const raw = inside.replace(/^<|>$/gu, '');
        if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/iu.test(raw)) continue;
        const local = raw.split(/[?#]/u)[0];
        let target;
        try { target = decodeURIComponent(local); } catch { target = local; }
        if (extension.test(target)) found.push({ target, wiki: false });
      }
      for (const [, tag] of line.matchAll(/(?:^|[\s（(])#([\p{Letter}\p{Number}_-]+)/gu)) tags.add(tag);
    }
    return { title, tags: [...tags], found };
  }

  function graph(files) {
    const nodes = [];
    const issues = [];
    const exact = new Map();
    const names = new Map();
    const edgeMap = new Map();
    function alias(hint, node) {
      const code = key(hint);
      if (!names.has(code)) names.set(code, new Set());
      names.get(code).add(node);
    }
    for (const file of files) {
      const path = clean(file.path);
      if (!path || !extension.test(path)) continue;
      const id = key(path);
      if (exact.has(id)) {
        issues.push({ kind: 'duplicate', from: path, target: exact.get(id).path, matches: [], count: 1 });
        continue;
      }
      const parsed = references(file.text);
      const note = { id, path, title: parsed.title || stem(path), tags: parsed.tags, references: parsed.found, text: String(file.text), incoming: [], outgoing: [] };
      exact.set(id, note);
      alias(stem(path), note);
      alias(note.title, note);
      nodes.push(note);
    }
    const issuesByKey = new Map();
    for (const from of nodes) {
      for (const ref of from.references) {
        const tests = new Set();
        const relative = from.path.includes('/') ? from.path.slice(0, from.path.lastIndexOf('/') + 1) : '';
        function possible(value) {
          const probe = clean(value);
          if (!probe) return;
          if (extension.test(probe)) tests.add(key(probe));
          else for (const suffix of ['.md', '.markdown']) tests.add(key(probe + suffix));
        }
        if (ref.target.startsWith('/')) possible(ref.target);
        else {
          possible(relative + ref.target);
          if (ref.wiki) possible(ref.target);
        }
        let to;
        for (const test of tests) {
          if (exact.has(test)) { to = exact.get(test); break; }
        }
        const candidates = !to && ref.wiki && !/[\\/]/.test(ref.target) ? [...(names.get(key(stem(ref.target))) ?? [])] : [];
        if (!to && candidates.length === 1) to = candidates[0];
        if (!to) {
          const signature = JSON.stringify([from.id, ref.target]);
          const existing = issuesByKey.get(signature);
          if (existing) existing.count++;
          else {
            const issue = { kind: candidates.length ? 'ambiguous' : 'missing', from: from.path, target: ref.target, matches: candidates.map((item) => item.path), count: 1 };
            issues.push(issue);
            issuesByKey.set(signature, issue);
          }
          continue;
        }
        if (to === from) continue;
        const signature = JSON.stringify([from.id, to.id]);
        const old = edgeMap.get(signature);
        if (old) old.count++;
        else {
          const line = { from: from.id, to: to.id, count: 1 };
          edgeMap.set(signature, line);
          from.outgoing.push(line);
          to.incoming.push(line);
        }
      }
    }
    const unseen = new Set(nodes.map((node) => node.id));
    let groups = 0;
    while (unseen.size) {
      const id = unseen.values().next().value;
      const connected = [id];
      unseen.delete(id);
      for (const entry of connected) {
        const note = exact.get(entry);
        note.component = groups;
        for (const other of [...note.incoming.map((line) => line.from), ...note.outgoing.map((line) => line.to)]) {
          if (unseen.delete(other)) connected.push(other);
        }
      }
      groups++;
    }
    return { nodes, edges: [...edgeMap.values()], issues, exact, groups };
  }

  function csv(issues) {
    const printable = (value) => {
      const string = String(value);
      const safe = /^\s*[=+\-@\t\r\n]/u.test(string) ? `'${string}` : string;
      return `"${safe.replaceAll('"', '""')}"`;
    };
    const types = { duplicate: '重名路径', ambiguous: '有多个候选项', missing: '未找到目标' };
    return '\uFEFF' + ['来源,目标,原因,次数,候选项', ...issues.map(({ from, target, kind, count, matches }) =>
      [from, target, types[kind], count, matches.join(' | ')].map(printable).join(','))].join('\r\n');
  }

  const library = { extension, clean, references, graph, csv };
  if (typeof module === 'object' && module.exports) module.exports = library;
  else root.NoteGraph = library;
})(globalThis);
