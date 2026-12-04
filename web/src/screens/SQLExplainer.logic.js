import DCLogic from '../lib/dclogic.js';
export default class Component extends DCLogic {
  constructor(props) {
    super(props);
    this.state = { c: props.start || 'inner', step: 0, playing: false, speed: 1, dark: true, compact: false };
    this.timer = null;
    this.cache = {};
  }
  componentDidMount() {
    if (window.matchMedia) {
      this.mq = window.matchMedia('(max-width: 640px)');
      this.onMq = () => this.setState({ compact: this.mq.matches });
      this.onMq();
      if (this.mq.addEventListener) this.mq.addEventListener('change', this.onMq);
    }
  }
  componentWillUnmount() { this.stop(); if (this.mq && this.mq.removeEventListener) this.mq.removeEventListener('change', this.onMq); }
  stop() { if (this.timer) { clearInterval(this.timer); this.timer = null; } }
  play() {
    this.stop();
    const n = this.frames(this.state.c).length;
    if (this.state.step >= n - 1) this.setState({ step: 0 });
    this.setState({ playing: true });
    this.timer = setInterval(() => {
      const total = this.frames(this.state.c).length;
      if (this.state.step >= total - 1) { this.stop(); this.setState({ playing: false }); }
      else this.setState({ step: this.state.step + 1 });
    }, 1800 / this.state.speed);
  }
  defs() {
    return {
      inner: { name: 'INNER JOIN', tag: 'INNER JOIN', file: 'joins.sql', kind: 'join', lesson: 'Rows without a match are dropped.',
        code: ['SELECT u.name, o.item', 'FROM orders AS o', 'INNER JOIN users AS u', '  ON u.id = o.user_id', 'ORDER BY o.item;'],
        L: { name: 'orders', cols: ['user_id', 'item'], rows: [[1, 'book'], [4, 'cap'], [1, 'mug'], [3, 'pen']] },
        R: { name: 'users', cols: ['id', 'name'], rows: [[1, 'Ana'], [2, 'Ben'], [3, 'Cy']] },
        resCols: ['name', 'item'], outer: false, res: (l, r) => [r[1], l[1]], sortIdx: 1, onLine: 3, orderLine: 4,
        what: (l) => 'order for user ' + l[0] + ': find id ' + l[0] + ' in users' },
      left: { name: 'LEFT JOIN', tag: 'LEFT JOIN', file: 'left_join.sql', kind: 'join', lesson: 'Every left row stays; no match gives NULL.',
        code: ['SELECT u.name, o.item', 'FROM users AS u', 'LEFT JOIN orders AS o', '  ON o.user_id = u.id', 'ORDER BY u.name;'],
        L: { name: 'users', cols: ['id', 'name'], rows: [[1, 'Ana'], [2, 'Ben'], [3, 'Cy']] },
        R: { name: 'orders', cols: ['user_id', 'item'], rows: [[1, 'book'], [4, 'cap'], [1, 'mug'], [3, 'pen']] },
        resCols: ['name', 'item'], outer: true, res: (l, r) => [l[1], r ? r[1] : 'NULL'], sortIdx: 0, onLine: 3, orderLine: 4,
        what: (l) => l[1] + ' (id ' + l[0] + '): find orders with user_id ' + l[0] },
      where: { name: 'WHERE + ORDER BY', tag: 'WHERE', file: 'where.sql', kind: 'where', lesson: 'WHERE filters rows first; ORDER BY sorts what is left.',
        code: ['SELECT name, price', 'FROM products', 'WHERE price < 30', 'ORDER BY price DESC;'],
        L: { name: 'products', cols: ['name', 'price'], rows: [['Jazz Live', 19.99], ['Galaxy Quest', 69.99], ['Puzzle Box', 29.99], ['Piano Hours', 14.99], ['SQL Recipes', 49.99], ['Cloud Atlas', 24.99]] },
        resCols: ['name', 'price'], test: (r) => r[1] < 30, testText: (r) => r[1] + (r[1] < 30 ? ' < 30: keep' : ' is not < 30: drop') },
      group: { name: 'GROUP BY + SUM', tag: 'GROUP BY', file: 'group_by.sql', kind: 'group', lesson: 'One output row per group; SUM adds up its rows.',
        code: ['SELECT city, SUM(qty) AS total', 'FROM orders', 'GROUP BY city', 'ORDER BY city;'],
        L: { name: 'orders', cols: ['city', 'qty'], rows: [['Rome', 3], ['Oslo', 1], ['Rome', 2], ['Paris', 4], ['Oslo', 2], ['Rome', 1]] },
        resCols: ['city', 'total'], having: null },
      having: { name: 'HAVING', tag: 'HAVING', file: 'having.sql', kind: 'group', lesson: 'WHERE filters rows; HAVING filters groups.',
        code: ['SELECT city, SUM(qty) AS total', 'FROM orders', 'GROUP BY city', 'HAVING SUM(qty) > 3', 'ORDER BY city;'],
        L: { name: 'orders', cols: ['city', 'qty'], rows: [['Rome', 3], ['Oslo', 1], ['Rome', 2], ['Paris', 4], ['Oslo', 2], ['Rome', 1]] },
        resCols: ['city', 'total'], having: 3 },
      rownum: { name: 'ROW_NUMBER (top 1 per group)', tag: 'WINDOW FUNCTION', file: 'latest_tweet.sql', kind: 'rownum', lesson: 'Number rows inside each partition, then keep rn = 1.',
        code: ['WITH ranked AS (', '  SELECT user_id, tweet_id, tweet_date,', '    ROW_NUMBER() OVER (', '      PARTITION BY user_id', '      ORDER BY tweet_date DESC', '    ) AS rn', '  FROM tweets', ')', 'SELECT user_id, tweet_id, tweet_date', 'FROM ranked', 'WHERE rn = 1;'],
        L: { name: 'tweets', cols: ['user_id', 'tweet_id', 'tweet_date'], rows: [[111, 214252, '2021-12-30'], [254, 241425, '2022-03-01'], [111, 739252, '2022-01-01'], [148, 231574, '2022-03-23'], [111, 846402, '2022-02-14'], [148, 231580, '2022-04-02']] },
        resCols: ['user_id', 'tweet_id', 'tweet_date'] }
    };
  }
  frames(key) {
    if (this.cache[key]) return this.cache[key];
    const D = this.defs()[key];
    const F = [];
    const clone = (x) => JSON.parse(JSON.stringify(x));
    if (D.kind === 'join') {
      const L = D.L.rows, R = D.R.rows;
      const ls = L.map(() => 'idle'), rs = R.map(() => 'idle');
      let links = [], res = [];
      const push = (line, cap) => F.push({ line, cap, ls: clone(ls), rs: clone(rs), links: clone(links), res: clone(res) });
      push([1, 2], 'Start from ' + D.L.name + '. Each row is checked against ' + D.R.name + '.');
      L.forEach((l, i) => {
        ls[i] = 'active'; links = links.map((k) => ({ ...k, st: 'old' })); res = res.map((r) => ({ ...r, st: 'idle' }));
        for (let j = 0; j < rs.length; j++) rs[j] = 'idle';
        push([D.onLine], D.what(l));
        const m = R.map((r, j) => (r[0] === l[0] ? j : -1)).filter((j) => j >= 0);
        if (m.length) {
          m.forEach((j) => { rs[j] = 'match'; links.push({ a: i, b: j, st: 'new' }); res.push({ cells: D.res(l, R[j]), st: 'new' }); });
          push([D.onLine], 'Match found: ' + m.length + ' row' + (m.length > 1 ? 's' : '') + ' added to the result.');
          ls[i] = 'done';
        } else if (D.outer) {
          res.push({ cells: D.res(l, null), st: 'new' });
          push([D.onLine], 'No match. LEFT JOIN keeps the row anyway, with NULL for the ' + D.R.name + ' columns.');
          ls[i] = 'done';
        } else {
          ls[i] = 'fail';
          push([D.onLine], 'No match for ' + l[0] + ': INNER JOIN drops this row.');
        }
      });
      for (let j = 0; j < rs.length; j++) rs[j] = 'idle';
      links = links.map((k) => ({ ...k, st: 'old' }));
      res = res.map((r) => ({ ...r, st: 'idle' })).sort((a, b) => String(a.cells[D.sortIdx]).localeCompare(String(b.cells[D.sortIdx])));
      push([D.orderLine], 'ORDER BY runs last: the result rows are sorted. Done.');
    } else if (D.kind === 'where') {
      const L = D.L.rows; const ls = L.map(() => 'idle'); let res = [];
      const push = (line, cap) => F.push({ line, cap, ls: clone(ls), res: clone(res) });
      push([1], 'FROM ' + D.L.name + ': read every row.');
      L.forEach((r, i) => {
        res = res.map((x) => ({ ...x, st: 'idle' }));
        ls[i] = 'active'; push([2], 'Check ' + r[0] + ': ' + D.testText(r));
        if (D.test(r)) { ls[i] = 'pass'; res.push({ cells: r, st: 'new' }); push([2], r[0] + ' passes, so it goes to the result.'); }
        else { ls[i] = 'fail'; push([2], r[0] + ' fails, so it is filtered out.'); }
      });
      res = res.map((x) => ({ ...x, st: 'idle' })).sort((a, b) => b.cells[1] - a.cells[1]);
      push([3], 'ORDER BY price DESC sorts the rows that passed, highest first. Done.');
    } else if (D.kind === 'group') {
      const L = D.L.rows; const ls = L.map(() => 'idle'); let groups = []; let res = [];
      const push = (line, cap) => F.push({ line, cap, ls: clone(ls), groups: clone(groups), res: clone(res) });
      push([1], 'FROM orders: read the rows one by one.');
      L.forEach((r, i) => {
        L.forEach((_, k) => { if (ls[k] === 'active') ls[k] = 'done'; });
        groups = groups.map((g) => ({ ...g, st: 'idle' }));
        ls[i] = 'active';
        let g = groups.find((x) => x.key === r[0]);
        const isNew = !g;
        if (!g) { g = { key: r[0], chips: [], total: 0, st: 'idle' }; groups.push(g); }
        g.chips.push(r[1]); g.total += r[1]; g.st = 'active';
        push([2], r[0] + ' row: into the ' + r[0] + ' group' + (isNew ? ' (new group)' : '') + '. SUM(qty) is now ' + g.total + '.');
      });
      L.forEach((_, k) => { ls[k] = 'done'; });
      groups = groups.map((g) => ({ ...g, st: 'idle' }));
      let lineOrder = 3;
      if (D.having !== null) {
        groups = groups.map((g) => ({ ...g, st: g.total > D.having ? 'pass' : 'fail' }));
        const kept = groups.filter((g) => g.st === 'pass').map((g) => g.key).join(', ');
        push([3], 'HAVING SUM(qty) > ' + D.having + ' checks each group, not each row. Kept: ' + kept + '.');
        lineOrder = 4;
      }
      res = groups.filter((g) => g.st !== 'fail').map((g) => ({ cells: [g.key, g.total], st: 'new' })).sort((a, b) => a.cells[0].localeCompare(b.cells[0]));
      push([0, lineOrder], 'Each remaining group becomes one result row, sorted by city. Done.');
    } else if (D.kind === 'rownum') {
      const base = D.L.rows.map((r, i) => ({ r, i, rn: '', st: 'idle', part: -1 }));
      const users = []; base.forEach((x) => { if (!users.includes(x.r[0])) users.push(x.r[0]); });
      let rows = clone(base); let res = [];
      const push = (line, cap) => F.push({ line, cap, rows: clone(rows), res: clone(res) });
      push([6], 'FROM tweets: rows arrive in no particular order.');
      rows = rows.map((x) => ({ ...x, part: users.indexOf(x.r[0]) }));
      push([3], 'PARTITION BY user_id: rows are split into one group per user (colours).');
      rows = rows.slice().sort((a, b) => a.part - b.part || b.r[2].localeCompare(a.r[2]));
      push([4], 'ORDER BY tweet_date DESC: inside each user, newest tweet first.');
      const counter = {};
      rows.forEach((x, k) => {
        rows.forEach((y) => { if (y.st === 'active') y.st = 'idle'; });
        counter[x.r[0]] = (counter[x.r[0]] || 0) + 1;
        rows[k].rn = String(counter[x.r[0]]); rows[k].st = 'active';
        push([2, 3, 4, 5], 'User ' + x.r[0] + ': rn = ' + counter[x.r[0]] + (counter[x.r[0]] === 1 ? ' (newest tweet, the numbering restarts for each user)' : ''));
      });
      rows.forEach((y) => { y.st = y.rn === '1' ? 'pass' : 'fail'; });
      res = rows.filter((y) => y.rn === '1').map((y) => ({ cells: y.r, st: 'new' }));
      push([10], 'WHERE rn = 1 keeps only each user’s newest tweet. Done.');
    }
    this.cache[key] = F;
    return F;
  }
  renderVals() {
    const { c, step, playing, speed, dark, compact } = this.state;
    const D = this.defs()[c];
    const F = this.frames(c);
    const f = F[Math.min(step, F.length - 1)];
    const th = dark
      ? { bg: '#0B0F14', border: '#1F2733', text: '#E6EDF3', muted: '#8B949E', caption: '#C9D1D9', accent: '#D9F99D', kw: '#FF7B72', fn: '#79C0FF', num: '#F2CC60', str: '#A5D6FF', lineHl: '#263021', cell: '#111821', cellBorder: '#30363D',
          active: '#D9F99D', activeBg: '#283318', match: '#3FB950', matchBg: '#0F2A1A', fail: '#6E7681', link: '#3FB950', linkOld: '#2EA04366', badge: '#F0883E', badgeBg: '#3D2A14', toggleBg: '#161B22', btnBg: '#161B22', btnText: '#E6EDF3',
          parts: ['#1F3A5F', '#4A2A55', '#2D4A2B', '#5A3A1A'], chip: '#D9F99D', chipBg: '#283318', barOn: '#D9F99D', barOff: '#30363D' }
      : { bg: '#FFFFFF', border: '#E5E7EB', text: '#111827', muted: '#6B7280', caption: '#1F2937', accent: '#4F46E5', kw: '#7C3AED', fn: '#2563EB', num: '#B45309', str: '#047857', lineHl: '#EEF2FF', cell: '#FFFFFF', cellBorder: '#D1D5DB',
          active: '#4F46E5', activeBg: '#EEF2FF', match: '#059669', matchBg: '#ECFDF5', fail: '#9CA3AF', link: '#10B981', linkOld: '#10B98155', badge: '#B45309', badgeBg: '#FEF3C7', toggleBg: '#F3F4F6', btnBg: '#F3F4F6', btnText: '#111827',
          parts: ['#DBEAFE', '#F3E8FF', '#DCFCE7', '#FFEDD5'], chip: '#4F46E5', chipBg: '#EEF2FF', barOn: '#4F46E5', barOff: '#E5E7EB' };
    const cell = (st, w, partBg) => {
      let border = th.cellBorder, bg = partBg || th.cell, color = th.text, op = 1, bw = 1.5;
      if (st === 'active' || st === 'new') { border = th.active; bg = th.activeBg; bw = 2.5; }
      else if (st === 'match' || st === 'pass') { border = th.match; bg = th.matchBg; bw = 2; }
      else if (st === 'fail') { op = 0.3; color = th.fail; }
      else if (st === 'done') { op = 0.8; }
      return 'box-sizing: border-box; width: ' + w + 'px; height: ' + (compact ? 34 : 40) + 'px; display: inline-flex; align-items: center; justify-content: center; padding: 0 6px; border-radius: 7px; font-family: \'JetBrains Mono\', monospace; font-size: ' + (compact ? 12 : 14) + 'px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; transition: all 0.35s ease; border: ' + bw + 'px solid ' + border + '; background: ' + bg + '; color: ' + color + '; opacity: ' + op;
    };
    const KW = /^(SELECT|FROM|WHERE|INNER|LEFT|JOIN|ON|AS|ORDER|BY|GROUP|HAVING|WITH|OVER|PARTITION|DESC|ASC|AND|OR)$/;
    const hl = (Array.isArray(f.line) ? f.line : [f.line]);
    const code = D.code.map((text, i) => {
      const parts = text.match(/\s+|'[^']*'|\d+(\.\d+)?|[A-Za-z_]+|[^\sA-Za-z_\d]/g) || [];
      const toks = parts.map((t, k) => {
        let col = th.text;
        if (KW.test(t)) col = th.kw;
        else if (/^[A-Z_]+$/.test(t) && parts[k + 1] === '(') col = th.fn;
        else if (/^\d/.test(t)) col = th.num;
        else if (t[0] === "'") col = th.str;
        return { t, s: 'color: ' + col + '; white-space: pre' };
      });
      const on = hl.includes(i);
      return { n: String(i + 1), toks, style: 'padding: 3px 16px 3px 10px; white-space: pre; transition: background 0.3s; background: ' + (on ? th.lineHl : 'transparent') + '; box-shadow: ' + (on ? 'inset 3px 0 0 ' + th.active : 'none') };
    });
    const CW = compact ? 64 : 92, TOP = 50, STEP = compact ? 40 : 46, ROWH = compact ? 34 : 40;
    const TW = CW * 2 + 6, GAPX = compact ? 46 : 110;
    const geo = { cw: String(CW), tw: String(TW), rx: String(TW + GAPX), w: String(TW * 2 + GAPX), gg: String(compact ? 14 : 40), gw: String(compact ? 150 : 260) };
    let tl = { name: '', cols: [], rows: [], colsW: [], rowsW: [] }, tr = { name: '', cols: [], rows: [] }, links = [], groups = [], vizH = 0;
    if (D.kind === 'join') {
      tl = { name: D.L.name, cols: D.L.cols, rows: D.L.rows.map((r, i) => ({ cells: r.map(String), s: cell(f.ls[i], CW) })) };
      tr = { name: D.R.name, cols: D.R.cols, rows: D.R.rows.map((r, j) => ({ cells: r.map(String), s: cell(f.rs[j], CW) })) };
      links = f.links.map((k) => ({ y1: TOP + k.a * STEP + ROWH / 2, y2: TOP + k.b * STEP + ROWH / 2, s: 'stroke: ' + (k.st === 'new' ? th.active : th.link) + '; stroke-width: ' + (k.st === 'new' ? 2.5 : 1.5) + 'px; opacity: ' + (k.st === 'new' ? 1 : 0.55) + '; transition: all 0.35s' }));
      vizH = TOP + Math.max(D.L.rows.length, D.R.rows.length) * STEP;
    } else if (D.kind === 'group' || D.kind === 'where') {
      tl = { name: D.L.name, cols: D.L.cols, rows: D.L.rows.map((r, i) => ({ cells: r.map(String), s: cell(f.ls[i], CW) })) };
      if (D.kind === 'where') {
        const W = compact ? [118, 70] : [150, 92];
        tl.colsW = D.L.cols.map((t, k) => ({ t, s: 'width: ' + W[k] + 'px; text-align: center; font-size: 12px; color: ' + th.muted }));
        tl.rowsW = D.L.rows.map((r, i) => ({ cells: r.map((v, k) => ({ t: String(v), s: cell(f.ls[i], W[k]) })) }));
      }
      if (D.kind === 'group') {
        groups = f.groups.map((g) => {
          const on = g.st === 'active', pass = g.st === 'pass', fail = g.st === 'fail';
          return {
            key: g.key, chips: g.chips.map(String), total: String(g.total),
            s: 'box-sizing: border-box; display: flex; align-items: center; gap: 10px; min-height: ' + (compact ? 46 : 56) + 'px; padding: ' + (compact ? '6px 8px' : '8px 12px') + '; border-radius: 10px; color: ' + (fail ? th.fail : th.text) + '; opacity: ' + (fail ? 0.35 : 1) + '; transition: all 0.35s; border: ' + (on ? '2.5px solid ' + th.active : (pass ? '2px solid ' + th.match : '1.5px solid ' + th.cellBorder)) + '; background: ' + (on ? th.activeBg : (pass ? th.matchBg : th.cell)),
            chipS: 'font-family: \'JetBrains Mono\', monospace; font-size: 12px; padding: 2px 7px; border-radius: 5px; border: 1.5px solid ' + th.chip + '; background: ' + th.chipBg + '; color: ' + th.text
          };
        });
      }
    } else if (D.kind === 'rownum') {
      const W = compact ? [50, 70, 96, 34] : [92, 100, 120, 56];
      tl.name = D.L.name;
      tl.colsW = D.L.cols.concat(['rn']).map((t, k) => ({ t, s: 'width: ' + W[k] + 'px; text-align: center; font-size: 12px; color: ' + (k === 3 ? th.accent : th.muted) + '; font-weight: ' + (k === 3 ? 700 : 400) }));
      tl.rowsW = f.rows.map((x) => ({ cells: x.r.concat([x.rn]).map((v, k) => ({ t: String(v), s: cell(x.st, W[k], x.part >= 0 && x.st !== 'fail' ? th.parts[x.part % th.parts.length] : null) })) }));
    }
    const RW = D.kind === 'rownum' ? (compact ? [50, 70, 96] : [92, 100, 120]) : (D.kind === 'where' ? (compact ? [118, 70] : [150, 92]) : [CW, CW]);
    const resCols = D.resCols.map((t, k) => ({ t, s: 'width: ' + RW[k] + 'px; text-align: center; font-size: 12px; color: ' + th.muted }));
    const res = (f.res || []).map((r) => ({ cells: r.cells.map((v, k) => ({ t: String(v), s: cell(r.st, RW[k]) })) }));
    const go = (patch) => { this.stop(); this.setState({ playing: false, ...patch }); };
    const keys = ['inner', 'left', 'where', 'group', 'having', 'rownum'];
    const defs = this.defs();
    const concepts = keys.map((k) => ({
      name: defs[k].name, pick: () => go({ c: k, step: 0 }),
      style: 'min-height: 38px; padding: 0 14px; border-radius: 999px; font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.2s; color: ' + (k === c ? (dark ? '#0B0F14' : '#FFFFFF') : th.text) + '; background: ' + (k === c ? th.active : 'transparent') + '; border: 1.5px solid ' + (k === c ? th.active : th.cellBorder)
    }));
    const themes = [['Dark', true], ['Light', false]].map(([name, val]) => ({
      name, pressed: String(dark === val), pick: () => this.setState({ dark: val }),
      style: 'min-height: 32px; padding: 0 12px; border: 0; border-radius: 8px; font-size: 12px; font-weight: 600; cursor: pointer; color: ' + (dark === val ? (dark ? '#0B0F14' : '#FFFFFF') : th.muted) + '; background: ' + (dark === val ? th.active : 'transparent')
    }));
    const btn = 'width: 44px; height: 44px; display: inline-flex; align-items: center; justify-content: center; border-radius: 12px; border: 1px solid ' + th.border + '; background: ' + th.btnBg + '; color: ' + th.btnText + '; cursor: pointer';
    const bar = F.map((_, i) => ({ go: () => go({ step: i }), s: 'flex: 1; height: 6px; border-radius: 3px; cursor: pointer; transition: background 0.3s; background: ' + (i <= step ? th.barOn : th.barOff) }));
    return {
      th, ex: { file: D.file, tag: D.tag, lesson: D.lesson }, concepts, themes, code,
      rootStyle: 'border-radius: 16px; overflow: hidden; font-family: Inter, system-ui, sans-serif; transition: background 0.3s; background: ' + th.bg + '; color: ' + th.text + '; border: 1px solid ' + th.border,
      isJoin: D.kind === 'join', isGroup: D.kind === 'group', isSingle: D.kind === 'where' || D.kind === 'rownum',
      tl, tr, links, groups, geo, vizH: String(vizH), aggLabel: 'total',
      resCols, res, resEmpty: res.length === 0,
      caption: f.cap, stepN: String(step + 1), stepTotal: String(F.length), bar,
      btn, playBtn: btn + '; width: 52px; height: 52px; border-radius: 50%; background: ' + th.active + '; color: ' + (dark ? '#0B0F14' : '#FFFFFF') + '; border: 0',
      playing, paused: !playing, playLabel: playing ? 'Pause' : 'Play',
      toggle: () => { if (this.state.playing) { this.stop(); this.setState({ playing: false }); } else this.play(); },
      next: () => go({ step: Math.min(step + 1, F.length - 1) }),
      prev: () => go({ step: Math.max(step - 1, 0) }),
      restart: () => go({ step: 0 }),
      speedToggle: () => { const s = speed === 1 ? 2 : (speed === 2 ? 0.5 : 1); this.setState({ speed: s }); if (this.state.playing) setTimeout(() => this.play(), 0); },
      speedLabel: (speed === 0.5 ? '0.5' : String(speed)) + '×'
    };
  }
}
