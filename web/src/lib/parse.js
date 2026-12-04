// A small, tolerant HTML parser for screen templates. Unlike the browser's
// parser it never moves elements around (for example <sc-for> inside <tbody>).
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style']);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rarr: '→', larr: '←', middot: '·', mdash: '—', ndash: '–', hellip: '…', times: '×', check: '✓' };

export function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return ENT[e.toLowerCase()] !== undefined ? ENT[e.toLowerCase()] : m;
  });
}

export function parse(html) {
  const root = { tag: '#root', attrs: {}, children: [] };
  const stack = [root];
  let i = 0;
  const top = () => stack[stack.length - 1];
  while (i < html.length) {
    if (html.startsWith('<!--', i)) { const e = html.indexOf('-->', i); i = e < 0 ? html.length : e + 3; continue; }
    if (html[i] === '<' && html[i + 1] === '/') {
      const e = html.indexOf('>', i); const name = html.slice(i + 2, e).trim().toLowerCase();
      for (let k = stack.length - 1; k > 0; k--) { if (stack[k].tag === name) { stack.length = k; break; } }
      i = e + 1; continue;
    }
    if (html[i] === '<' && /[a-zA-Z!]/.test(html[i + 1] || '')) {
      if (html[i + 1] === '!') { const e = html.indexOf('>', i); i = e + 1; continue; }
      let j = i + 1; while (j < html.length && /[^\s/>]/.test(html[j])) j++;
      const tag = html.slice(i + 1, j); const lower = tag.toLowerCase();
      const attrs = {}; let selfClose = false;
      while (j < html.length) {
        while (/\s/.test(html[j])) j++;
        if (html[j] === '>') { j++; break; }
        if (html[j] === '/' && html[j + 1] === '>') { selfClose = true; j += 2; break; }
        let k = j; while (k < html.length && /[^\s=/>]/.test(html[k])) k++;
        const name = html.slice(j, k); j = k;
        while (/\s/.test(html[j])) j++;
        if (html[j] === '=') {
          j++; while (/\s/.test(html[j])) j++;
          const q = html[j];
          if (q === '"' || q === "'") { const e = html.indexOf(q, j + 1); attrs[name] = decode(html.slice(j + 1, e)); j = e + 1; }
          else { let e = j; while (e < html.length && /[^\s>]/.test(html[e])) e++; attrs[name] = decode(html.slice(j, e)); j = e; }
        } else if (name) attrs[name] = '';
        if (!name) j++;
      }
      const node = { tag: lower === 'svg' || stack.some((n) => n.tag === 'svg') ? tag : lower, attrs, children: [] };
      top().children.push(node);
      if (RAW.has(lower)) {
        const e = html.toLowerCase().indexOf('</' + lower, j);
        node.children.push({ text: html.slice(j, e < 0 ? html.length : e), raw: true });
        i = e < 0 ? html.length : html.indexOf('>', e) + 1; continue;
      }
      if (!selfClose && !VOID.has(lower)) stack.push(node);
      i = j; continue;
    }
    const e = html.indexOf('<', i + 1); const end = e < 0 ? html.length : e;
    top().children.push({ text: decode(html.slice(i, end)) });
    i = end;
  }
  return root;
}
