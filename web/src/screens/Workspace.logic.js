import DCLogic from '../lib/dclogic.js';
export default class Component extends DCLogic {
  constructor(props) {
    super(props);
    let done = {};
    try { done = JSON.parse(localStorage.getItem('delab-workspace') || '{}') || {}; } catch (e) {}
    this.state = { li: 0, step: 0, playing: false, speed: 1, drawer: true, panX: 30, panY: 20, zoom: 0.9, drag: null, hover: null, search: false, q: '', done: done };
    this.timer = null; this.vp = null;
    this.onWheel = (e) => {
      e.preventDefault();
      const r = this.vp.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      const z0 = this.state.zoom, z1 = Math.min(2, Math.max(0.35, z0 * (e.deltaY < 0 ? 1.1 : 0.9)));
      this.setState({ zoom: z1, panX: mx - (mx - this.state.panX) * z1 / z0, panY: my - (my - this.state.panY) * z1 / z0 });
    };
    this.setVp = (el) => {
      if (this.vp === el) return;
      if (this.vp) this.vp.removeEventListener('wheel', this.onWheel);
      this.vp = el;
      if (el) el.addEventListener('wheel', this.onWheel, { passive: false });
    };
  }
  componentDidMount() { this._fitT = setTimeout(() => this.fit(), 60); }
  componentWillUnmount() { this.stop(); clearTimeout(this._fitT); if (this.vp) this.vp.removeEventListener('wheel', this.onWheel); }
  stop() { if (this.timer) { clearInterval(this.timer); this.timer = null; } }
  data() {
    if (this._d) return this._d;
    const P = { name: 'products', cols: ['product_id', 'name', 'category', 'price', 'in_stock'], w: 400, rows: [
      ['1', 'Trail backpack', 'Outdoor', '89.00', 'true'], ['2', 'Steel bottle', 'Outdoor', '24.00', 'true'], ['3', 'Desk lamp', 'Home', '39.00', 'false'], ['4', 'Notebook set', 'Office', '12.00', 'true'],
      ['5', 'Wireless mouse', 'Office', '29.00', 'true'], ['6', 'Camping stove', 'Outdoor', '64.00', 'true'], ['7', 'Ceramic mug', 'Home', '15.00', 'true'], ['8', 'Headphones', 'Audio', '120.00', 'false']] };
    const C = { name: 'customers', cols: ['customer_id', 'name', 'city'], w: 270, rows: [['1', 'Amira', 'Montréal'], ['2', 'Ben', 'Laval'], ['3', 'Chloé', 'Québec'], ['4', 'Dev', 'Montréal'], ['5', 'Elif', 'Gatineau']] };
    const O = { name: 'orders', cols: ['order_id', 'customer_id', 'amount', 'status'], w: 330, rows: [
      ['101', '1', '120.00', 'shipped'], ['102', '2', '45.50', 'pending'], ['103', '1', '30.00', 'shipped'], ['104', '3', '80.00', 'shipped'], ['105', '4', '15.00', 'cancelled'], ['106', '3', '60.00', 'shipped'], ['107', '1', '22.00', 'pending']] };
    const cust = (r) => +O.rows[r][1] - 1;
    const all = (t) => t.rows.map(() => 'idle');
    const fill = (t, f) => t.rows.map((_, i) => f(i));
    const L = [];
    // Lesson 1: how an app gets data
    {
      const pass = [1, 3, 4, 6], order = [3, 6, 1, 4];
      const res = { cols: ['name', 'price'], rows: order.map((r) => ({ cells: [P.rows[r][1], P.rows[r][3]], src: [['products', r]] })) };
      const st = (f) => ({ products: fill(P, f) });
      L.push({ id: 'app-db', ch: 0, title: 'How apps talk to databases', tables: [{ t: P, x: 40, y: 60 }], app: { x: 520, y: 40, w: 380 },
        sql: ['SELECT name, price', 'FROM products', 'WHERE in_stock AND price <= 50', 'ORDER BY price;'],
        steps: [
          { title: 'The page needs data', text: 'A shopper opens the store page "Under $50". The page has no products of its own: it must ask the database.', sql: [], rows: { products: all(P) }, app: 'empty', badges: [{ on: 'app', text: 'GET /store?max=50', tone: 'info' }] },
          { title: 'The app sends one SQL query', text: 'The web server turns the request into a SQL query and sends it to the database over a connection. The query says what it wants, not how to find it.', sql: [0, 1, 2, 3], rows: { products: all(P) }, app: 'loading', links: [{ app: true, to: ['products', -1] }], badges: [{ on: 'app', text: 'query sent', tone: 'info' }] },
          { title: 'FROM products: start with every row', text: 'The database reads the products table. All 8 rows are candidates for now.', sql: [1], rows: st(() => 'active'), app: 'loading', badges: [{ on: 'products', text: '8 rows read', tone: 'info' }] },
          { title: 'WHERE removes what the page cannot show', text: 'Out-of-stock items and items over $50 are filtered out. Only 4 rows pass both conditions.', sql: [2], rows: st((i) => (pass.includes(i) ? 'pass' : 'fail')), app: 'loading', badges: [{ on: 'products', text: '4 rows pass · 4 filtered', tone: 'good' }] },
          { title: 'ORDER BY price: cheapest first', text: 'The 4 remaining rows are sorted by price. The numbers show the order they will come back in.', sql: [3], rows: st((i) => (pass.includes(i) ? 'pass' : 'fail')), rank: { products: Object.fromEntries(order.map((r, k) => [r, k + 1])) }, app: 'loading' },
          { title: 'SELECT name, price: only what the page shows', text: 'The page needs a name and a price, nothing else. Sending fewer columns means less data over the network.', sql: [0], rows: st((i) => (pass.includes(i) ? 'pass' : 'fail')), rank: { products: Object.fromEntries(order.map((r, k) => [r, k + 1])) }, cols: { products: [1, 3] }, app: 'loading', result: res },
          { title: 'The app renders the rows', text: 'The 4 rows travel back to the app, which turns each one into a product card. Hover a result row or a card to see which table row it came from.', sql: [], rows: st((i) => (pass.includes(i) ? 'pass' : 'fail')), cols: { products: [1, 3] }, app: 'cards', links: [{ app: true, to: ['products', -1], back: true }], result: res }
        ] });
    }
    // Lesson 2: inner join
    {
      const shipped = [0, 2, 3, 5];
      const links = O.rows.map((_, r) => ({ from: ['orders', r], to: ['customers', cust(r)] }));
      const res = { cols: ['name', 'order_id', 'amount'], rows: shipped.map((r) => ({ cells: [C.rows[cust(r)][1], O.rows[r][0], O.rows[r][2]], src: [['orders', r], ['customers', cust(r)]] })) };
      L.push({ id: 'inner-join', ch: 1, title: 'INNER JOIN: match orders to customers', tables: [{ t: O, x: 40, y: 60 }, { t: C, x: 520, y: 60 }],
        sql: ['SELECT c.name, o.order_id, o.amount', 'FROM orders o', 'JOIN customers c', '  ON c.customer_id = o.customer_id', "WHERE o.status = 'shipped'", 'ORDER BY o.order_id;'],
        steps: [
          { title: 'FROM orders: start with the orders', text: 'Each order only stores a customer_id, a number pointing to the customers table (a foreign key).', sql: [1], rows: { orders: all(O).map(() => 'active'), customers: all(C) } },
          { title: 'JOIN … ON: follow each foreign key', text: 'For every order, the database finds the customer whose primary key equals the order\'s customer_id. Each line is one match.', sql: [2, 3], rows: { orders: all(O).map(() => 'active'), customers: fill(C, (i) => (i === 4 ? 'idle' : 'active')) }, links },
          { title: 'Inner join drops what has no match', text: 'Elif has no orders, so an INNER JOIN produces no row for her. (A LEFT JOIN would keep her: next lesson.)', sql: [2], rows: { orders: all(O).map(() => 'active'), customers: fill(C, (i) => (i === 4 ? 'fail' : 'active')) }, links, badges: [{ on: 'customers', text: 'Elif: no match, dropped', tone: 'bad' }] },
          { title: "WHERE status = 'shipped'", text: 'Pending and cancelled orders are removed after the join. 4 joined rows remain.', sql: [4], rows: { orders: fill(O, (i) => (shipped.includes(i) ? 'pass' : 'fail')), customers: fill(C, (i) => (i === 4 ? 'fail' : (i === 0 || i === 2 ? 'pass' : 'idle'))) }, links: links.filter((_, r) => shipped.includes(r)), badges: [{ on: 'orders', text: '4 shipped orders', tone: 'good' }] },
          { title: 'SELECT and ORDER BY: the result', text: 'Each result row combines columns from both tables. Hover a result row to see the two source rows it was built from.', sql: [0, 5], rows: { orders: fill(O, (i) => (shipped.includes(i) ? 'pass' : 'fail')), customers: fill(C, (i) => (i === 0 || i === 2 ? 'pass' : (i === 4 ? 'fail' : 'idle'))) }, links: links.filter((_, r) => shipped.includes(r)), result: res }
        ] });
    }
    // Lesson 3: left join anti-join
    {
      const links = O.rows.map((_, r) => ({ from: ['customers', cust(r)], to: ['orders', r] }));
      L.push({ id: 'left-join', ch: 1, title: 'LEFT JOIN: who never ordered?', tables: [{ t: C, x: 40, y: 60 }, { t: O, x: 440, y: 60 }],
        sql: ['SELECT c.name', 'FROM customers c', 'LEFT JOIN orders o', '  ON o.customer_id = c.customer_id', 'WHERE o.order_id IS NULL;'],
        steps: [
          { title: 'FROM customers: every customer', text: 'This time the customers table is on the left. A LEFT JOIN keeps every row of the left table, matched or not.', sql: [1], rows: { customers: all(C).map(() => 'active'), orders: all(O) } },
          { title: 'LEFT JOIN: attach each customer\'s orders', text: 'Amira matches 3 orders, Chloé 2, Ben and Dev 1 each. A customer with several orders becomes several joined rows.', sql: [2, 3], rows: { customers: all(C).map(() => 'active'), orders: all(O).map(() => 'active') }, links },
          { title: 'No match? The row stays, filled with NULL', text: 'Elif has no orders. An inner join would drop her; a LEFT JOIN keeps her row and puts NULL in every orders column.', sql: [2], rows: { customers: fill(C, (i) => (i === 4 ? 'warn' : 'active')), orders: all(O).map(() => 'active') }, links, badges: [{ on: 'customers', text: 'Elif → order_id = NULL', tone: 'warn' }] },
          { title: 'WHERE o.order_id IS NULL', text: 'Keep only the joined rows where no order was found. This pattern is called an anti-join: "customers without orders".', sql: [4], rows: { customers: fill(C, (i) => (i === 4 ? 'pass' : 'fail')), orders: all(O).map(() => 'fail') }, badges: [{ on: 'customers', text: '1 customer never ordered', tone: 'good' }], result: { cols: ['name'], rows: [{ cells: ['Elif'], src: [['customers', 4]] }] } }
        ] });
    }
    // Lesson 4: group by + having
    {
      const g = (r) => cust(r);
      const links = O.rows.map((_, r) => ({ from: ['orders', r], to: ['customers', cust(r)] }));
      const groups = [0, 1, 2, 3].map((c) => ({ c, rows: O.rows.map((_, r) => r).filter((r) => g(r) === c) }));
      const sum = (rs) => rs.reduce((a, r) => a + +O.rows[r][2], 0);
      const keep = groups.filter((x) => sum(x.rows) > 70).sort((a, b) => sum(b.rows) - sum(a.rows));
      const gb = groups.map((x) => ({ on: 'customers', row: x.c, text: x.rows.length + ' orders · $' + sum(x.rows).toFixed(2), tone: 'group' + x.c }));
      L.push({ id: 'group-by', ch: 2, title: 'GROUP BY and HAVING: spend per customer', tables: [{ t: O, x: 40, y: 60 }, { t: C, x: 520, y: 60 }],
        sql: ['SELECT c.name, COUNT(*) AS orders,', '       SUM(o.amount) AS spent', 'FROM orders o', 'JOIN customers c ON c.customer_id = o.customer_id', 'GROUP BY c.name', 'HAVING SUM(o.amount) > 70', 'ORDER BY spent DESC;'],
        steps: [
          { title: 'FROM + JOIN: every order with its customer', text: '7 joined rows, one per order. (Elif has no orders, so the inner join leaves her out.)', sql: [2, 3], rows: { orders: all(O).map(() => 'active'), customers: fill(C, (i) => (i === 4 ? 'idle' : 'active')) }, links },
          { title: 'GROUP BY c.name: one bucket per customer', text: 'Rows with the same customer go into the same group. The colors show the 4 groups.', sql: [4], rows: { orders: fill(O, (r) => 'group' + g(r)), customers: fill(C, (i) => (i < 4 ? 'group' + i : 'idle')) }, links },
          { title: 'COUNT and SUM collapse each group to one row', text: 'Each group becomes a single row: how many orders, and their total amount.', sql: [0, 1], rows: { orders: fill(O, (r) => 'group' + g(r)), customers: fill(C, (i) => (i < 4 ? 'group' + i : 'idle')) }, badges: gb },
          { title: 'HAVING filters groups, not rows', text: 'HAVING runs after grouping, so it can test SUM(). Ben ($45.50) and Dev ($15.00) are under $70 and drop out.', sql: [5], rows: { orders: fill(O, (r) => (keep.some((k) => k.c === g(r)) ? 'group' + g(r) : 'fail')), customers: fill(C, (i) => (keep.some((k) => k.c === i) ? 'group' + i : (i < 4 ? 'fail' : 'idle'))) }, badges: gb.filter((b) => keep.some((k) => k.c === b.row)) },
          { title: 'ORDER BY spent DESC: the result', text: 'The two remaining groups, biggest spender first. Hover a result row to see every order that was added up.', sql: [0, 1, 6], rows: { orders: fill(O, (r) => (keep.some((k) => k.c === g(r)) ? 'group' + g(r) : 'fail')), customers: fill(C, (i) => (keep.some((k) => k.c === i) ? 'group' + i : (i < 4 ? 'fail' : 'idle'))) },
            result: { cols: ['name', 'orders', 'spent'], rows: keep.map((k) => ({ cells: [C.rows[k.c][1], String(k.rows.length), sum(k.rows).toFixed(2)], src: [['customers', k.c]].concat(k.rows.map((r) => ['orders', r])) })) } }
        ] });
    }
    const CH = ['Apps and databases', 'Joining tables', 'Summarizing data'];
    const SOON = [[0, 'Indexes: how the database finds a row fast'], [1, 'Self-joins: employees and managers'], [2, 'Window functions: rank without collapsing'], [2, 'CTEs: name each step of a query']];
    this._d = { L, CH, SOON };
    return this._d;
  }
  go(li, step) {
    const L = this.data().L;
    const n = L[li].steps.length;
    const s = Math.max(0, Math.min(n - 1, step));
    const done = Object.assign({}, this.state.done);
    if (s === n - 1) { done[L[li].id] = true; try { localStorage.setItem('delab-workspace', JSON.stringify(done)); } catch (e) {} }
    this.setState({ li, step: s, done, hover: null });
  }
  play() {
    this.stop();
    const L = this.data().L;
    if (this.state.step >= L[this.state.li].steps.length - 1) this.go(this.state.li, 0);
    this.setState({ playing: true });
    this.timer = setInterval(() => {
      const n = L[this.state.li].steps.length;
      if (this.state.step >= n - 1) { this.stop(); this.setState({ playing: false }); return; }
      this.go(this.state.li, this.state.step + 1);
    }, 2400 / this.state.speed);
  }
  pause() { this.stop(); this.setState({ playing: false }); }
  openLesson(li) { this.pause(); this.go(li, 0); this.setState({ search: false, q: '' }); this.fit(li); }
  replay() {
    const { li, step } = this.state;
    this.setState({ step: Math.max(0, step - 1) });
    setTimeout(() => this.go(li, step), 350);
  }
  bounds(li) {
    const les = this.data().L[li];
    let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
    les.tables.forEach(({ t, x, y }) => { x1 = Math.min(x1, x); y1 = Math.min(y1, y - 34); x2 = Math.max(x2, x + t.w); y2 = Math.max(y2, y + 76 + t.rows.length * 32); });
    if (les.app) { x2 = Math.max(x2, les.app.x + les.app.w); y2 = Math.max(y2, les.app.y + 330); y1 = Math.min(y1, les.app.y - 34); }
    if (les.steps.some((st) => (st.badges || []).some((b) => b.row !== undefined))) x2 += 200;
    return { x1, y1, x2, y2 };
  }
  fit(li) {
    const b = this.bounds(li === undefined ? this.state.li : li);
    const vw = this.vp ? this.vp.clientWidth : 900, vh = this.vp ? this.vp.clientHeight : 460;
    const zoom = Math.max(0.35, Math.min(1.2, (vw - 40) / (b.x2 - b.x1), (vh - 40) / (b.y2 - b.y1)));
    this.setState({ zoom, panX: (vw - (b.x2 - b.x1) * zoom) / 2 - b.x1 * zoom, panY: (vh - (b.y2 - b.y1) * zoom) / 2 - b.y1 * zoom });
  }
  hl(code) {
    const KW = new Set('SELECT FROM WHERE AND OR NOT IN IS NULL AS ON JOIN LEFT INNER GROUP BY HAVING ORDER ASC DESC LIMIT DISTINCT COUNT SUM'.split(' '));
    const C = { kw: 'color: #C792EA; font-weight: 600', fn: 'color: #82AAFF', str: 'color: #C3E88D', num: 'color: #F78C6C', op: 'color: #89DDFF', id: 'color: #E5E7EB' };
    const re = /('(?:[^']|'')*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)|(\s+)|(.)/g;
    const out = []; let m;
    while ((m = re.exec(code)) !== null) {
      let k = 'id';
      if (m[1]) k = 'str'; else if (m[2]) k = 'num';
      else if (m[3]) k = KW.has(m[3].toUpperCase()) ? (/^\s*\(/.test(code.slice(re.lastIndex)) ? 'fn' : 'kw') : 'id';
      else if (m[5]) k = 'op';
      out.push({ t: m[0], s: C[k] });
    }
    return out;
  }
  renderVals() {
    const { L, CH, SOON } = this.data();
    const { li, step, playing, speed, drawer, panX, panY, zoom, hover, search, q, done } = this.state;
    const les = L[li], S = les.steps[step], N = les.steps.length;
    const TONE = { idle: ['#FFFFFF', '#111827', '1'], active: ['#EEF2FF', '#111827', '1'], pass: ['#ECFDF5', '#065F46', '1'], fail: ['#F3F4F6', '#9CA3AF', '0.45'], warn: ['#FFFBEB', '#92400E', '1'],
      group0: ['#E0E7FF', '#3730A3', '1'], group1: ['#FCE7F3', '#9D174D', '1'], group2: ['#DCFCE7', '#166534', '1'], group3: ['#FEF3C7', '#92400E', '1'] };
    const GC = ['#6366F1', '#EC4899', '#22C55E', '#F59E0B'];
    const isHot = (t, r) => !!hover && hover.some(([a, b]) => a === t && b === r);
    const pos = {}; les.tables.forEach((x) => { pos[x.t.name] = x; });
    const rowY = (t, r) => pos[t].y + 76 + r * 32 + 16;
    const tables = les.tables.map(({ t, x, y }) => {
      const st = (S.rows && S.rows[t.name]) || t.rows.map(() => 'idle');
      const colsOn = S.cols && S.cols[t.name];
      const rank = (S.rank && S.rank[t.name]) || {};
      return {
        name: t.name, frame: 'position: absolute; left: ' + x + 'px; top: ' + y + 'px; width: ' + t.w + 'px; background: #FFFFFF; border: 1px solid #D1D5DB; border-radius: 12px; box-shadow: 0 6px 18px rgba(17,24,39,0.08); overflow: hidden',
        grid: 'display: grid; grid-template-columns: ' + t.cols.map((c) => (c === 'name' ? '1.6fr' : '1fr')).join(' ') + '; align-items: center',
        cols: t.cols.map((c, ci) => ({ c, s: 'padding: 0 10px; height: 32px; display: flex; align-items: center; font-size: 11px; font-weight: 700; color: ' + (colsOn && !colsOn.includes(ci) ? '#D1D5DB' : '#6B7280') + '; text-transform: uppercase; letter-spacing: 0.03em; white-space: nowrap; overflow: hidden' })),
        rows: t.rows.map((cells, r) => {
          const tn = TONE[st[r]] || TONE.idle, hot = isHot(t.name, r);
          return {
            enter: () => this.setState({ hover: [[t.name, r]] }), leave: () => this.setState({ hover: null }),
            rank: rank[r] ? String(rank[r]) : '', hasRank: !!rank[r],
            s: 'position: relative; height: 32px; border-top: 1px solid #F3F4F6; background: ' + tn[0] + '; color: ' + tn[1] + '; opacity: ' + tn[2] + '; transition: background 0.35s, opacity 0.35s, transform 0.35s, box-shadow 0.2s; transform: ' + (st[r] === 'pass' ? 'translateX(4px)' : 'none') + '; box-shadow: ' + (hot ? 'inset 0 0 0 2px #4F46E5' : 'none') + '; text-decoration: ' + (st[r] === 'fail' ? 'line-through' : 'none'),
            cells: cells.map((v, ci) => ({ v, s: 'padding: 0 10px; font-family: \'JetBrains Mono\', monospace; font-size: 12.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; opacity: ' + (colsOn && !colsOn.includes(ci) ? '0.3' : '1') }))
          };
        }),
        rankStyle: 'position: absolute; right: 6px; top: 6px; width: 20px; height: 20px; border-radius: 50%; background: #4F46E5; color: #FFFFFF; font-size: 11px; font-weight: 700; display: flex; align-items: center; justify-content: center'
      };
    });
    const paths = [];
    (S.links || []).forEach((k) => {
      if (k.app) {
        const t = pos[k.to[0]]; const x1 = les.app.x, y1 = les.app.y + 60, x2 = t.x + t.t.w, y2 = t.y + 20;
        paths.push({ d: 'M' + x1 + ' ' + y1 + ' C ' + (x1 - 50) + ' ' + y1 + ', ' + (x2 + 50) + ' ' + y2 + ', ' + (x2 + 4) + ' ' + y2, stroke: '#4F46E5', dash: k.back ? '6 5' : '0', w: '2.5' });
        return;
      }
      const A = pos[k.from[0]], B = pos[k.to[0]];
      const right = B.x > A.x;
      const x1 = right ? A.x + A.t.w : A.x, x2 = right ? B.x : B.x + B.t.w;
      const y1 = rowY(k.from[0], k.from[1]), y2 = rowY(k.to[0], k.to[1]);
      const hot = isHot(k.from[0], k.from[1]) || isHot(k.to[0], k.to[1]);
      const gi = +B.t.rows[k.to[1]][0] - 1;
      const st = S.rows && S.rows[k.to[0]] && S.rows[k.to[0]][k.to[1]];
      paths.push({ d: 'M' + x1 + ' ' + y1 + ' C ' + (x1 + (right ? 60 : -60)) + ' ' + y1 + ', ' + (x2 + (right ? -60 : 60)) + ' ' + y2 + ', ' + x2 + ' ' + y2,
        stroke: hot ? '#111827' : (st && st.startsWith('group') ? GC[gi] || '#6366F1' : '#6366F1'), dash: '0', w: hot ? '3.5' : '2' });
    });
    const BT = { info: ['#EEF2FF', '#3730A3', '#C7D2FE'], good: ['#ECFDF5', '#065F46', '#A7F3D0'], bad: ['#FEF2F2', '#991B1B', '#FECACA'], warn: ['#FFFBEB', '#92400E', '#FDE68A'] };
    const badges = (S.badges || []).map((b, i) => {
      let x, y;
      if (b.on === 'app') { x = les.app.x; y = les.app.y - 30; }
      else if (b.row !== undefined) { const t = pos[b.on]; x = t.x + t.t.w + 10; y = rowY(b.on, b.row) - 13; }
      else { const t = pos[b.on]; x = t.x; y = t.y - 32; }
      const c = b.tone.startsWith('group') ? [TONE[b.tone][0], TONE[b.tone][1], GC[+b.tone.slice(5)]] : BT[b.tone];
      return { text: b.text, s: 'position: absolute; left: ' + x + 'px; top: ' + y + 'px; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; white-space: nowrap; background: ' + c[0] + '; color: ' + c[1] + '; border: 1.5px solid ' + c[2] + '; box-shadow: 0 2px 6px rgba(17,24,39,0.08); animation: wsPop 0.35s ease' };
    });
    const res = S.result;
    const appCards = (les.app && S.app === 'cards' && res) ? res.rows.map((r, i) => ({ name: r.cells[0], price: '$' + r.cells[1], enter: () => this.setState({ hover: r.src }), leave: () => this.setState({ hover: null }),
      s: 'padding: 10px; border-radius: 10px; border: 1.5px solid ' + (hover && hover.length === 1 && hover[0][0] === r.src[0][0] && hover[0][1] === r.src[0][1] ? '#4F46E5' : '#E5E7EB') + '; background: #FFFFFF; display: flex; flex-direction: column; gap: 6px; animation: wsPop 0.4s ease both; animation-delay: ' + (i * 0.08) + 's' })) : [];
    const resRows = res ? res.rows.map((r) => ({ cells: r.cells, enter: () => this.setState({ hover: r.src }), leave: () => this.setState({ hover: null }),
      s: 'cursor: default; transition: background 0.2s; background: ' + (hover && r.src.every(([a, b]) => isHot(a, b)) && hover.length === r.src.length ? '#EEF2FF' : '#FFFFFF') })) : [];
    const lines = les.sql.map((code, i) => ({ tk: this.hl(code), s: 'white-space: pre; padding: 2px 12px; border-left: 3px solid ' + (S.sql.includes(i) ? '#A5B4FC' : 'transparent') + '; background: ' + (S.sql.includes(i) ? 'rgba(129,140,248,0.18)' : 'transparent') + '; opacity: ' + (S.sql.length && !S.sql.includes(i) ? '0.45' : '1') + '; transition: all 0.3s' }));
    const chapters = CH.map((name, ci) => ({ name, n: String(ci + 1),
      lessons: L.map((x, k) => ({ x, k })).filter(({ x }) => x.ch === ci).map(({ x, k }) => ({ title: x.title, mark: done[x.id] ? '✓' : String(x.steps.length), cur: k === li ? 'page' : 'false', pick: () => this.openLesson(k),
        s: 'display: flex; justify-content: space-between; gap: 8px; align-items: center; width: 100%; min-height: 40px; padding: 6px 10px; border: 0; border-radius: 8px; text-align: left; font-size: 13px; color: ' + (k === li ? '#FFFFFF' : '#D1D5DB') + '; background: ' + (k === li ? '#4F46E5' : 'transparent') + '; font-weight: ' + (k === li ? '600' : '400') })),
      soon: SOON.filter(([c]) => c === ci).map(([, t]) => ({ t })) }));
    const ql = q.trim().toLowerCase();
    const hits = [];
    L.forEach((x, k) => {
      if (!ql || x.title.toLowerCase().includes(ql) || x.sql.join(' ').toLowerCase().includes(ql)) hits.push({ title: x.title, sub: CH[x.ch] + ' · ' + x.steps.length + ' steps', pick: () => this.openLesson(k) });
      x.steps.forEach((s, si) => { if (ql && (s.title.toLowerCase().includes(ql) || s.text.toLowerCase().includes(ql))) hits.push({ title: s.title, sub: x.title + ' · step ' + (si + 1), pick: () => { this.openLesson(k); this.go(k, si); } }); });
    });
    const key = (e) => {
      if (search) { if (e.key === 'Escape') this.setState({ search: false }); return; }
      const k = e.key;
      if (k === 'ArrowRight') { e.preventDefault(); this.pause(); this.go(li, step + 1); }
      else if (k === 'ArrowLeft') { e.preventDefault(); this.pause(); this.go(li, step - 1); }
      else if (k === 'p' || k === 'P') { playing ? this.pause() : this.play(); }
      else if (k === 'r' || k === 'R') this.replay();
      else if (k === 'f' || k === 'F') this.fit();
      else if (k === '[') this.setState({ drawer: !drawer });
      else if (k === '/' || ((e.ctrlKey || e.metaKey) && (k === 'k' || k === 'K'))) { e.preventDefault(); this.setState({ search: true, q: '' }); }
    };
    return {
      les, S, stepN: String(step + 1), N: String(N), key, drawer, notDrawer: !drawer, chapters,
      toggleDrawer: () => this.setState({ drawer: !drawer }), drawerLabel: drawer ? 'Hide lessons' : 'Show lessons',
      tables, paths, badges, hasApp: !!les.app, appCards, appEmpty: S.app === 'empty', appLoading: S.app === 'loading', appCardsOn: S.app === 'cards',
      appStyle: les.app ? 'position: absolute; left: ' + les.app.x + 'px; top: ' + les.app.y + 'px; width: ' + les.app.w + 'px; background: #FFFFFF; border: 1px solid #D1D5DB; border-radius: 14px; box-shadow: 0 10px 30px rgba(17,24,39,0.12); overflow: hidden' : '',
      world: 'position: absolute; left: 0; top: 0; width: 1px; height: 1px; transform-origin: 0 0; transform: translate(' + panX.toFixed(1) + 'px, ' + panY.toFixed(1) + 'px) scale(' + zoom.toFixed(3) + ')',
      zoomPct: Math.round(zoom * 100) + '%', setVp: this.setVp,
      zoomIn: () => this.setState({ zoom: Math.min(2, zoom * 1.15) }), zoomOut: () => this.setState({ zoom: Math.max(0.35, zoom / 1.15) }), fitView: () => this.fit(),
      down: (e) => { if (e.button !== 0 || (e.target.closest && e.target.closest('button'))) return; this.drag = { x: e.clientX, y: e.clientY, px: panX, py: panY }; if (e.currentTarget.setPointerCapture) e.currentTarget.setPointerCapture(e.pointerId); },
      move: (e) => { const d = this.drag; if (!d) return; this.setState({ panX: d.px + e.clientX - d.x, panY: d.py + e.clientY - d.y }); },
      up: () => { this.drag = null; },
      hasResult: !!res, resCols: res ? res.cols : [], resRows, resCount: res ? res.rows.length + (res.rows.length === 1 ? ' row' : ' rows') : '', noResult: !res,
      lines,
      dots: les.steps.map((s, i) => ({ label: 'Step ' + (i + 1) + ': ' + s.title, pick: () => { this.pause(); this.go(li, i); },
        s: 'flex: 1 1 0; min-width: 18px; height: 10px; border-radius: 5px; border: 0; padding: 0; cursor: pointer; background: ' + (i < step ? '#A5B4FC' : (i === step ? '#4F46E5' : '#E5E7EB')) + '; transition: background 0.3s' })),
      prev: () => { this.pause(); this.go(li, step - 1); }, next: () => { this.pause(); this.go(li, step + 1); },
      isFirst: step === 0, isLast: step === N - 1,
      togglePlay: () => (playing ? this.pause() : this.play()), playLabel: playing ? 'Pause' : (step === N - 1 ? 'Play again' : 'Autoplay'),
      replay: () => this.replay(),
      speedLabel: speed + '×', cycleSpeed: () => { const sp = speed === 1 ? 1.5 : (speed === 1.5 ? 2 : (speed === 2 ? 0.5 : 1)); this.setState({ speed: sp }); if (playing) setTimeout(() => this.play(), 0); },
      search, openSearch: () => this.setState({ search: true, q: '' }), closeSearch: () => this.setState({ search: false }), q,
      setQ: (e) => this.setState({ q: e.target.value }),
      searchKey: (e) => { if (e.key === 'Escape') this.setState({ search: false }); else if (e.key === 'Enter' && hits[0]) hits[0].pick(); },
      hits: hits.slice(0, 8), noHits: hits.length === 0,
      setSearchInput: (el) => { if (el && el !== this._si) { this._si = el; setTimeout(() => { try { el.focus(); } catch (e) {} }, 0); } }
    };
  }
}
