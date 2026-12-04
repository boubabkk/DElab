import DCLogic from '../lib/dclogic.js';
export default class Component extends DCLogic {
  constructor(props) { super(props); this.state = { ch: 0, sec: 0, tab: 0, figs: {}, seen: {} }; try { const m = /[?#&]ch=(\d+)/.exec(this.props.query || ''); if (m && +m[1] >= 1 && +m[1] <= 12) this.state.ch = +m[1] - 1; } catch (e) {} }
  hl(text, lang) {
    const SQL = 'SELECT FROM WHERE AND OR NOT IN IS NULL AS ON JOIN LEFT INNER GROUP BY HAVING ORDER ASC DESC LIMIT DISTINCT WITH CASE WHEN THEN ELSE END OVER PARTITION INSERT INTO VALUES UPDATE SET BEGIN COMMIT FOR WITHIN';
    const PY = 'def return if else elif for in while try except raise import from as with True False None and or not pass lambda';
    const kw = new Set((lang === 'sql' ? SQL : PY).split(' '));
    const com = lang === 'sql' ? '--' : '#';
    const C = { kw: 'color: #C792EA; font-weight: 600', fn: 'color: #82AAFF', str: 'color: #C3E88D', num: 'color: #F78C6C', com: 'color: #7F8AB8; font-style: italic', op: 'color: #89DDFF', id: 'color: #E5E7EB' };
    return text.split('\n').map((t) => {
      const re = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|'')*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)|(\s+)|(.)/g;
      let ci = -1; let inS = null;
      for (let i = 0; i < t.length; i++) { const ch = t[i]; if (inS) { if (ch === inS) inS = null; } else if (ch === '"' || ch === "'") inS = ch; else if (t.startsWith(com, i)) { ci = i; break; } }
      const code = ci >= 0 ? t.slice(0, ci) : t; const out = []; let m;
      while ((m = re.exec(code)) !== null) {
        let k = 'id';
        if (m[1]) k = 'str'; else if (m[2]) k = 'num';
        else if (m[3]) k = (kw.has(m[3]) || (lang === 'sql' && kw.has(m[3].toUpperCase()))) ? 'kw' : (/^\s*\(/.test(code.slice(re.lastIndex)) ? 'fn' : 'id');
        else if (m[5]) k = 'op';
        out.push({ t: m[0], s: C[k] });
      }
      if (ci >= 0) out.push({ t: t.slice(ci), s: C.com });
      return { tk: out };
    });
  }
  renderVals() {
    const FIG = (ch, f, up) => {
  const T = { good: 'background: #ECFDF5; color: #065F46; border: 1px solid #A7F3D0', bad: 'background: #FEF2F2; color: #991B1B; border: 1px solid #FECACA', warn: 'background: #FFFBEB; color: #92400E; border: 1px solid #FDE68A', info: 'background: #EEF2FF; color: #3730A3; border: 1px solid #C7D2FE', plain: 'background: #FFFFFF; color: #111827; border: 1px solid #E5E7EB' };
  const btn = (label, onClick, on) => ({ label, onClick, style: 'min-height: 40px; padding: 0 14px; border-radius: 10px; font-size: 13px; font-weight: 600; border: 1px solid ' + (on ? '#4F46E5' : '#D1D5DB') + '; background: ' + (on ? '#4F46E5' : '#FFFFFF') + '; color: ' + (on ? '#FFFFFF' : '#111827') });
  const ro = (label, value, tone) => ({ label, value: String(value), style: T[tone || 'plain'] });
  const bar = (label, v, max, color, text, sub) => ({ label, sub: sub || '', text: text === undefined ? String(v) : text, w: String(Math.max(1, Math.min(100, Math.round(v / (max || 1) * 100)))), color });
  const line = (t, tone) => ({ t, s: tone ? T[tone] : 'background: transparent; color: #374151; border: 1px solid transparent' });
  const node = (title, sub, lines, tone) => ({ title, sub, lines, style: T[tone || 'plain'] });
  const ev = (who, text, tone) => ({ who, text, style: T[tone || 'plain'] });
  const g = (k, d) => (f[k] === undefined ? d : f[k]);
  const base = { ranges: [], groups: [], readouts: [], bars: [], nodes: [], timeline: [], strip: null, code: '', lang: 'sql', codeName: '' };

  if (ch === 0) {
    const slow = g('slow', 3), N = g('n', 10);
    const vals = [];
    for (let i = 0; i < 100; i++) { const r = ((i * 7919) % 101) / 101; vals.push(Math.round(60 + r * 120)); }
    for (let i = 0; i < slow; i++) vals[i * 5 % 100] = 900 + ((i * 337) % 900);
    const s = vals.slice().sort((a, b) => a - b);
    const pct = (p) => s[Math.ceil(p * s.length) - 1];
    const mean = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
    const p50 = pct(0.5), p95 = pct(0.95), p99 = pct(0.99), mx = Math.max(2000, p99);
    const hit = 1 - Math.pow(0.99, N);
    return Object.assign(base, {
      title: 'Latency percentiles explorer', ref: 'Describing Performance, p. 13–17',
      caption: '100 API requests to your delay dashboard. Add slow requests and watch which number moves.',
      ranges: [{ label: 'Slow requests (out of 100)', val: String(slow), min: '0', max: '20', step: '1', show: String(slow), set: (e) => up({ slow: +e.target.value }) },
               { label: 'Backend calls per page load', val: String(N), min: '1', max: '100', step: '1', show: String(N), set: (e) => up({ n: +e.target.value }) }],
      strip: {
        title: 'All 100 requests, sorted from fastest to slowest',
        cols: s.map((v, i) => ({ style: 'flex: 1 1 0; min-width: 0; height: ' + Math.max(4, Math.round(Math.min(v, 1000) / 1000 * 100)) + '%; background: ' + (i === 49 ? '#059669' : i === 94 ? '#D97706' : i === 98 ? '#DC2626' : (v > 500 ? '#FCA5A5' : '#C7D2FE')) + '; border-radius: 2px 2px 0 0' })),
        marks: [['p50 = request #50', 49, '#059669'], ['p95 = #95', 94, '#D97706'], ['p99 = #99', 98, '#DC2626']].map(([t, i, c], k) => ({ t: t + ': ' + s[i] + ' ms', style: 'position: absolute; top: ' + (k * 21) + 'px; left: ' + (i + 0.5) + '%; transform: translateX(-' + (i > 90 ? 100 : 50) + '%); white-space: nowrap; font-size: 12px; font-weight: 700; color: ' + c + '; border-left: 2px solid ' + c + '; padding-left: 4px' })),
        note: 'Each bar is one request (taller = slower; bars above 1 s are cut). Count from the left: the 50th bar is the median, the 95th is p95, the 99th is p99.'
      },
      bars: [bar('Average (mean)', mean, mx, '#9CA3AF', mean + ' ms', 'All times added up ÷ 100. Slow requests drag it up, so it matches no real user.'),
             bar('Median (p50)', p50, mx, '#059669', p50 + ' ms', 'Half the requests were faster than this: the typical user.'),
             bar('p95', p95, mx, '#D97706', p95 + ' ms', '95 of 100 requests were faster. Only the slowest 5 took longer.'),
             bar('p99', p99, mx, '#DC2626', p99 + ' ms', '99 of 100 requests were faster: the slowest 1 in 100, the "tail".')],
      readouts: [ro('Typical user (p50)', p50 + ' ms', 'good'), ro('Slowest 1% (p99)', p99 + ' ms', p99 > 500 ? 'bad' : 'good'), ro('Page loads that hit a p99-slow call', Math.round(hit * 100) + '%', hit > 0.3 ? 'bad' : 'warn')],
      insight: slow === 0 ? 'No slow requests: mean, median and p95 are close together.' : 'With ' + slow + ' slow requests, the median barely moves (' + p50 + ' ms) while p' + (slow >= 5 ? '95' : '99') + ' jumps. A page that makes ' + N + ' backend calls is slow ' + Math.round(hit * 100) + '% of the time even though each call is slow only 1% of the time: tail latency amplification.',
      job: 'Define pipeline SLAs as percentiles ("p95 freshness under 10 min"). Report median and p95 delay per bus line, never only the average.',
      codeName: 'percentiles.sql', lang: 'sql',
      code: "SELECT route_id,\n       PERCENTILE_CONT(0.5)  WITHIN GROUP (ORDER BY delay_min) AS p50,\n       PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY delay_min) AS p95,\n       AVG(delay_min) AS mean   -- hides the tail\nFROM stop_delays\nGROUP BY route_id;"
    });
  }

  if (ch === 1) {
    const view = g('view', 'rel'), renamed = g('ren', false);
    const nm = renamed ? 'Sherbrooke (Cherrier)' : 'Sherbrooke';
    const routes = [['24', ['Atwater', nm, 'Papineau']], ['55', [nm, 'Saint-Laurent']], ['144', ['Viau', nm]]];
    const nodes = view === 'rel' ? [
      node('stops', '1 row per stop', [line('S1  Atwater'), line('S2  ' + nm, renamed ? 'good' : ''), line('S3  Papineau'), line('S4  Saint-Laurent'), line('S5  Viau')]),
      node('route_stops', 'route → stop ids', [line('24 → S1, S2, S3'), line('55 → S2, S4'), line('144 → S5, S2')]),
      node('routes', '1 row per route', [line('24  Sherbrooke est'), line('55  Saint-Laurent'), line('144  Avenue des Pins')])
    ] : routes.map(([r, st]) => node('route ' + r, 'one JSON document', [line('{ "route": "' + r + '",'), line('  "stops": [')].concat(st.map((x) => line('    "' + x + '"', x === nm && renamed ? 'good' : (x.indexOf('Sherbrooke') === 0 && !renamed ? 'warn' : '')))).concat([line('] }')])));
    return Object.assign(base, {
      title: 'Same data, two models', ref: 'Relational Model Versus Document Model, p. 28–42',
      caption: 'Three bus routes share the stop "Sherbrooke". Switch models, then rename the stop.',
      groups: [{ label: 'Model', buttons: [btn('Relational tables', () => up({ view: 'rel' }), view === 'rel'), btn('Documents (JSON)', () => up({ view: 'doc' }), view === 'doc')] },
               { label: 'Change', buttons: [btn(renamed ? 'Undo rename' : 'Rename the stop', () => up({ ren: !renamed }), renamed)] }],
      nodes,
      readouts: [ro('Places to update', view === 'rel' ? '1 row' : '3 documents', view === 'rel' ? 'good' : 'bad'), ro('Read route 24 with its stops', view === 'rel' ? '2 joins' : '1 document read', view === 'rel' ? 'warn' : 'good')],
      insight: view === 'rel' ? 'Normalized: the stop name lives in one row, so a rename is one UPDATE. The price is joins at read time.' : 'Documents are great for reading one route at once (locality), but the stop name is copied into every route: a rename touches 3 documents, and a missed one leaves inconsistent data.',
      job: 'Warehouses denormalize on purpose (star schemas, wide tables) for fast reads, and keep normalized sources upstream. Know which one you are building and why.',
      codeName: 'route_24.sql', lang: 'sql',
      code: "SELECT r.route_id, s.stop_name\nFROM routes r\nJOIN route_stops rs ON rs.route_id = r.route_id\nJOIN stops s       ON s.stop_id   = rs.stop_id\nWHERE r.route_id = '24';"
    });
  }

  if (ch === 2) {
    const log = g('log', [['bus:24', 'late'], ['bus:55', 'on time'], ['bus:24', 'on time']]);
    const W = [['bus:24', 'late'], ['bus:55', 'late'], ['bus:144', 'on time'], ['bus:24', 'on time'], ['bus:55', 'on time'], ['bus:24', 'late']];
    const idx = {}; log.forEach(([k], i) => { idx[k] = i; });
    const live = Object.keys(idx).length, q = g('q', 'bus:24');
    return Object.assign(base, {
      title: 'Build a log-structured key-value store', ref: 'Hash Indexes, p. 72–76 · SSTables and LSM-Trees, p. 76–79',
      caption: 'Every write is appended to the end of a log file. An in-memory hash map remembers the offset of the latest value for each key.',
      groups: [{ label: 'Write', buttons: [btn('Append next write', () => up({ log: log.concat([W[log.length % W.length]]) })), btn('Compact', () => up({ log: Object.keys(idx).sort((a, b) => idx[a] - idx[b]).map((k) => log[idx[k]]) })), btn('Reset', () => up({ log: undefined }))] },
               { label: 'Read', buttons: ['bus:24', 'bus:55', 'bus:144'].map((k) => btn('get ' + k, () => up({ q: k }), q === k)) }],
      nodes: [node('data.log (on disk)', log.length + ' entries, append-only', log.map(([k, v], i) => line(i + ': ' + k + ' = ' + v, idx[k] === i ? (k === q ? 'info' : 'good') : 'warn'))),
              node('hash index (in memory)', 'key → offset of latest value', Object.keys(idx).map((k) => line(k + ' → ' + idx[k], k === q ? 'info' : '')))],
      readouts: [ro('get ' + q, idx[q] === undefined ? 'not found' : log[idx[q]][1] + ' (1 seek, offset ' + idx[q] + ')', idx[q] === undefined ? 'bad' : 'info'), ro('Outdated entries', log.length - live, log.length - live > 2 ? 'warn' : 'good'), ro('Live keys', live)],
      insight: 'Writes are fast because they only append. Old values (yellow) waste space until compaction keeps the latest value per key. LSM-trees (Cassandra, RocksDB) refine this with sorted segments; B-trees (PostgreSQL, SQL Server) update pages in place instead.',
      job: 'This is why Kafka, Delta Lake and Iceberg are append-only logs with compaction, and why "OPTIMIZE / VACUUM" jobs exist in a lakehouse.',
      codeName: 'tiny_kv.py', lang: 'py',
      code: "index = {}\n\ndef db_set(key, value):\n    with open('data.log', 'a') as f:\n        index[key] = f.tell()          # remember the offset\n        f.write(f'{key},{value}\\n')     # append only\n\ndef db_get(key):\n    with open('data.log') as f:\n        f.seek(index[key])             # one disk seek\n        return f.readline().split(',', 1)[1].strip()"
    });
  }

  if (ch === 3) {
    const on = g('on', { trip_id: true, latitude: true, longitude: true, timestamp: true, occupancy: true });
    const rec = { trip_id: '24-1207-0815', latitude: 45.5152, longitude: -73.5617, timestamp: 1764950400, occupancy: 'FEW_SEATS' };
    const keys = Object.keys(rec).filter((k) => on[k]);
    const obj = {}; keys.forEach((k) => { obj[k] = rec[k]; });
    const vlen = (n) => { let b = 1; while (n >= 128) { n = Math.floor(n / 128); b++; } return b; };
    const isStr = (k) => typeof rec[k] === 'string', isF = (k) => k === 'latitude' || k === 'longitude';
    const json = JSON.stringify(obj).length;
    const mp = 1 + keys.reduce((a, k) => a + 1 + k.length + (isStr(k) ? 1 + rec[k].length : isF(k) ? 9 : 5), 0);
    const pb = keys.reduce((a, k) => a + 1 + (isStr(k) ? vlen(rec[k].length) + rec[k].length : isF(k) ? 4 : vlen(rec[k])), 0);
    const av = keys.reduce((a, k) => a + (isStr(k) ? vlen(rec[k].length * 2) + rec[k].length : isF(k) ? 4 : vlen(rec[k] * 2)), 0);
    const chg = g('chg', 0);
    const C = [['Add a field with a default', 'yes', 'yes'], ['Add a field without a default', 'no', 'yes'], ['Remove a field that had a default', 'yes', 'yes'], ['Remove a field without a default', 'yes', 'no'], ['Rename a field (Avro, no alias)', 'no', 'no'], ['Reuse a Protobuf tag number', 'no', 'no']];
    const [cn, bw, fw] = C[chg];
    return Object.assign(base, {
      title: 'Encoding size and schema evolution', ref: 'Formats for Encoding Data, p. 112–127',
      caption: 'One GTFS-realtime vehicle record. Turn fields on and off and compare encoded sizes; then pick a schema change.',
      groups: [{ label: 'Fields in the record', buttons: Object.keys(rec).map((k) => btn(k, () => up({ on: Object.assign({}, on, { [k]: !on[k] }) }), on[k])) },
               { label: 'Schema change', buttons: C.map((c, i) => btn(c[0], () => up({ chg: i }), chg === i)) }],
      bars: [bar('JSON', json, json, '#9CA3AF', json + ' bytes'), bar('MessagePack', mp, json, '#6366F1', mp + ' bytes'), bar('Protocol Buffers', pb, json, '#059669', pb + ' bytes'), bar('Avro', av, json, '#0EA5E9', av + ' bytes')],
      readouts: [ro('Backward (new code reads old data)', bw, bw === 'yes' ? 'good' : 'bad'), ro('Forward (old code reads new data)', fw, fw === 'yes' ? 'good' : 'bad')],
      insight: 'JSON repeats every field name in every record. Protobuf writes a 1-byte tag instead; Avro writes no tags at all and relies on the schema. Sizes here are computed for this record. Change: "' + cn + '".',
      job: 'Data lakes store Avro/Parquet with a schema registry; streaming jobs break when someone ships an incompatible schema. Expect "how do you evolve a schema safely?" in interviews.',
      codeName: 'record.json', lang: 'py',
      code: JSON.stringify(obj, null, 2)
    });
  }

  if (ch === 4) {
    const lag = g('lag', 3), t = g('t', 0), wt = g('wt', null), ryw = g('ryw', false), reads = g('reads', []);
    const has = (d) => wt !== null && t >= wt + d;
    const val = (d) => (has(d) ? 'alert: route 24' : '(no alert)');
    const read = (who, d) => () => {
      const fresh = has(d) || (wt === null);
      const prevFresh = reads.length ? reads[reads.length - 1].fresh : false;
      const r = { who, t, v: val(d), fresh, mono: prevFresh && !fresh && wt !== null };
      up({ reads: reads.concat([r]).slice(-6) });
    };
    const fA = ryw ? 0 : lag, fB = ryw ? 0 : lag * 2;
    return Object.assign(base, {
      title: 'Replication lag simulator', ref: 'Problems with Replication Lag, p. 161–167',
      caption: 'You save an alert on the leader. Two asynchronous followers apply it later. Read it back from different replicas.',
      ranges: [{ label: 'Follower lag (seconds)', val: String(lag), min: '0', max: '10', step: '1', show: lag + ' s', set: (e) => up({ lag: +e.target.value }) }],
      groups: [{ label: 'Actions', buttons: [btn('Save alert (write) at t = ' + t, () => up({ wt: t, reads: [] }), wt !== null), btn('Wait 1 s', () => up({ t: t + 1 })), btn('Reset', () => up({ t: 0, wt: null, reads: [] }))] },
               { label: 'Read', buttons: [btn('Read from follower A', read('Follower A', fA)), btn('Read from follower B', read('Follower B', fB)), btn(ryw ? 'Read-your-writes: ON' : 'Read-your-writes: OFF', () => up({ ryw: !ryw }), ryw)] }],
      nodes: [node('Leader', 'applies at t = ' + (wt === null ? '—' : wt), [line(val(0), has(0) ? 'good' : '')], 'plain'),
              node('Follower A', 'lag ' + lag + ' s', [line(val(lag), has(lag) ? 'good' : (wt !== null ? 'warn' : ''))]),
              node('Follower B', 'lag ' + lag * 2 + ' s', [line(val(lag * 2), has(lag * 2) ? 'good' : (wt !== null ? 'warn' : ''))])],
      timeline: reads.map((r) => ev('t = ' + r.t + ' · ' + r.who, r.v + (r.fresh ? ' · up to date' : ' · STALE') + (r.mono ? ' · went back in time (monotonic reads broken)' : ''), r.fresh ? 'good' : 'bad')),
      readouts: [ro('Clock', 't = ' + t + ' s', 'info'), ro('Guarantee', ryw ? 'your own reads go to the leader' : 'eventual consistency only', ryw ? 'good' : 'warn')],
      insight: 'Save, then read from B right away: your alert is missing. Read A then B: you see it, then it disappears (monotonic reads broken). Turn on read-your-writes to route your own reads to the leader.',
      job: 'Dashboards and BI tools often read from replicas or lagging copies. "Why do numbers differ between two screens?" is usually replication or pipeline lag.',
      codeName: 'lag_check.sql', lang: 'sql',
      code: "-- on a PostgreSQL replica\nSELECT now() - pg_last_xact_replay_timestamp() AS replica_lag;"
    });
  }

  if (ch === 5) {
    const scheme = g('scheme', 'hash'), key = g('key', 'vehicle'), N = g('n', 4), reb = g('reb', 'mod');
    const keys = []; for (let i = 0; i < 600; i++) keys.push(key === 'vehicle' ? 1000 + (i * 37) % 600 : 480 + (i % 60));
    const hash = (k) => { let h = k * 2654435761 >>> 0; h ^= h >>> 13; return h >>> 0; };
    const P = 60;
    const owner = (k, n) => {
      if (scheme === 'range') { const lo = key === 'vehicle' ? 1000 : 0, hi = key === 'vehicle' ? 1600 : 540; return Math.min(n - 1, Math.floor((k - lo) / ((hi - lo) / n))); }
      return reb === 'mod' ? hash(k) % n : (hash(k) % P) % n;
    };
    const load = Array(N).fill(0); keys.forEach((k) => { load[owner(k, N)]++; });
    let moved = 0;
    if (scheme === 'hash') {
      if (reb === 'mod') keys.forEach((k) => { if (owner(k, N) !== owner(k, N + 1)) moved++; });
      else { const pOwner = (p, n) => p % n; const steal = (p) => (p % (N + 1) === N ? N : pOwner(p, N)); keys.forEach((k) => { const p = hash(k) % P; if (steal(p) !== pOwner(p, N)) moved++; }); }
    }
    const mx = Math.max.apply(null, load);
    return Object.assign(base, {
      title: 'Partitioning: spread, hot spots and rebalancing', ref: 'Partitioning of Key-Value Data, p. 201–208 · Rebalancing, p. 209–212',
      caption: '600 vehicle-position events go to ' + N + ' nodes. Choose the key, the scheme, and what happens when you add a node.',
      ranges: [{ label: 'Nodes', val: String(N), min: '2', max: '8', step: '1', show: String(N), set: (e) => up({ n: +e.target.value }) }],
      groups: [{ label: 'Partition key', buttons: [btn('vehicle_id', () => up({ key: 'vehicle' }), key === 'vehicle'), btn('event minute (now)', () => up({ key: 'time' }), key === 'time')] },
               { label: 'Scheme', buttons: [btn('Hash of key', () => up({ scheme: 'hash' }), scheme === 'hash'), btn('Key range', () => up({ scheme: 'range' }), scheme === 'range')] },
               { label: 'Rebalancing', buttons: [btn('hash mod N', () => up({ reb: 'mod' }), reb === 'mod'), btn('60 fixed partitions', () => up({ reb: 'fixed' }), reb === 'fixed')] }],
      bars: load.map((v, i) => bar('node ' + (i + 1), v, mx, v > 2 * 600 / N ? '#DC2626' : '#4F46E5', v + ' events')),
      readouts: [ro('Busiest node', Math.round(mx / 600 * 100) + '% of writes', mx > 2 * 600 / N ? 'bad' : 'good'),
                 ro('Events that move when adding node ' + (N + 1), scheme === 'hash' ? Math.round(moved / 6) + '%' : 'split a range', scheme === 'hash' && moved / 600 > 0.5 ? 'bad' : 'good')],
      insight: (scheme === 'range' && key === 'time') ? 'Key range on time: every current write lands on the same node, a hot spot. The other nodes sit idle.' : (scheme === 'hash' ? (reb === 'mod' ? 'hash mod N spreads load evenly, but adding one node moves most keys: a huge, slow rebalance.' : 'Fixed partitions: nodes take whole partitions, so adding a node moves only about 1/(N+1) of the data.') : 'Key ranges keep nearby keys together (good for range scans), but only stay balanced if the keys are spread out.'),
      job: 'Same idea as Kafka partition keys, Spark repartition / partitionBy, and lake folder layouts. Skewed keys cause the one slow task that delays the whole Spark job.',
      codeName: 'repartition.py', lang: 'py',
      code: "# spread work by vehicle, keep each vehicle's events together\ndf.repartition(48, \"vehicle_id\")\n\n# lake layout: one folder per day, good for pruning\ndf.write.partitionBy(\"service_date\").parquet(path)"
    });
  }

  if (ch === 6) {
    const mode = g('mode', 'rmw'), step = g('step', 0);
    const S = {
      rmw: [['T1', 'BEGIN; SELECT late_count → 10'], ['T2', 'BEGIN; SELECT late_count → 10'], ['T1', 'UPDATE late_count = 11; COMMIT'], ['T2', 'UPDATE late_count = 11; COMMIT'], ['Result', 'late_count = 11: one increment lost']],
      atomic: [['T1', 'UPDATE SET late_count = late_count + 1 → 11'], ['T2', 'UPDATE SET late_count = late_count + 1 (waits for T1)'], ['T1', 'COMMIT'], ['T2', '… reads 11 → 12; COMMIT'], ['Result', 'late_count = 12: correct']],
      lock: [['T1', 'BEGIN; SELECT … FOR UPDATE → 10 (row locked)'], ['T2', 'BEGIN; SELECT … FOR UPDATE (blocked)'], ['T1', 'UPDATE late_count = 11; COMMIT'], ['T2', 'unblocked → reads 11; UPDATE 12; COMMIT'], ['Result', 'late_count = 12: correct']]
    }[mode];
    const shown = S.slice(0, step);
    const done = step >= S.length;
    return Object.assign(base, {
      title: 'Two transactions, one counter', ref: 'Preventing Lost Updates, p. 242–246',
      caption: 'Two workers count a late bus at the same moment. Step through and compare the three ways of writing it.',
      groups: [{ label: 'How the update is written', buttons: [btn('Read, then write', () => up({ mode: 'rmw', step: 0 }), mode === 'rmw'), btn('Atomic UPDATE', () => up({ mode: 'atomic', step: 0 }), mode === 'atomic'), btn('SELECT … FOR UPDATE', () => up({ mode: 'lock', step: 0 }), mode === 'lock')] },
               { label: 'Play', buttons: [btn(done ? 'Done' : 'Next step (' + step + '/' + S.length + ')', () => up({ step: Math.min(S.length, step + 1) }), !done), btn('Restart', () => up({ step: 0 }))] }],
      timeline: shown.map(([w, t]) => ev(w, t, w === 'Result' ? (mode === 'rmw' ? 'bad' : 'good') : (w === 'T1' ? 'info' : 'plain'))),
      readouts: [ro('Start value', '10'), ro('Expected after 2 increments', '12', 'info'), ro('Actual', done ? (mode === 'rmw' ? '11' : '12') : '…', done ? (mode === 'rmw' ? 'bad' : 'good') : 'plain')],
      insight: mode === 'rmw' ? 'Under the default READ COMMITTED level both transactions read 10 and both write 11. No error, just a wrong number: a lost update.' : 'The database serializes the two writes, so the second one sees the first one\'s result.',
      job: 'Pipelines hit this with counters, "last processed id" bookmarks and MERGE jobs running twice. Use atomic statements, locks, or make jobs idempotent.',
      codeName: 'count_late.sql', lang: 'sql',
      code: mode === 'rmw' ? "SELECT late_count FROM route_stats WHERE route_id = '24';\n-- app adds 1, then:\nUPDATE route_stats SET late_count = 11 WHERE route_id = '24';" : (mode === 'atomic' ? "UPDATE route_stats\nSET late_count = late_count + 1\nWHERE route_id = '24';" : "BEGIN;\nSELECT late_count FROM route_stats\nWHERE route_id = '24' FOR UPDATE;\nUPDATE route_stats SET late_count = 11 WHERE route_id = '24';\nCOMMIT;")
    });
  }

  if (ch === 7) {
    const sc = g('sc', 0), skew = g('skew', 0);
    const S = [['Request lost', [['collector → API', 'request sent', 'plain'], ['network', 'packet dropped', 'bad'], ['API', 'never saw it', 'plain']], 'no'],
               ['Server slow', [['collector → API', 'request sent', 'plain'], ['API', 'busy, GC pause 15 s', 'warn'], ['API', 'processes it after the timeout', 'plain']], 'yes, late'],
               ['Response lost', [['collector → API', 'request sent', 'plain'], ['API', 'processed it, sends 200 OK', 'good'], ['network', 'response dropped', 'bad']], 'yes'],
               ['Server crashed', [['collector → API', 'request sent', 'plain'], ['API', 'crashed mid-request', 'bad'], ['API', 'restarted, state unknown', 'warn']], 'maybe']];
    const [, steps, applied] = S[sc];
    const wA = 1000, wB = 1050;
    const tsB = wB + skew * -1;
    const winner = tsB > wA ? 'B (written later, correct)' : 'A: the later write B is silently dropped';
    return Object.assign(base, {
      title: 'What a timeout cannot tell you', ref: 'Unreliable Networks, p. 277–283 · Unreliable Clocks, p. 287–295',
      caption: 'The collector sends a request and waits 10 seconds. Pick what really happened; the client sees the same thing every time.',
      groups: [{ label: 'What really happened', buttons: S.map((s, i) => btn(s[0], () => up({ sc: i }), sc === i)) }],
      timeline: steps.map(([w, t, tone]) => ev(w, t, tone)).concat([ev('collector', 'no reply after 10 s → TIMEOUT', 'warn')]),
      ranges: [{ label: 'Clock skew of node B (ms behind)', val: String(skew), min: '0', max: '200', step: '10', show: skew + ' ms', set: (e) => up({ skew: +e.target.value }) }],
      readouts: [ro('Did the server apply it?', applied, applied === 'no' ? 'bad' : 'warn'), ro('What the client knows', 'only "timeout"', 'info'),
                 ro('Last-write-wins keeps', winner, tsB > wA ? 'good' : 'bad')],
      insight: 'All four cases look identical to the client, so a retry might apply the write twice: make writes idempotent. Below: node A writes at 1000 ms and node B at 1050 ms real time; if B\'s clock is more than 50 ms behind, last-write-wins keeps A and loses B.',
      job: 'Every API extract, Kafka producer and database load needs timeouts, retries with backoff, and idempotent writes. Never order events by machine clocks across servers without care.',
      codeName: 'fetch.py', lang: 'py',
      code: "r = requests.get(FEED_URL, timeout=10)   # never wait forever\n# on timeout: retry with backoff + jitter,\n# and make the write idempotent (upsert on a key)"
    });
  }

  if (ch === 8) {
    const down = g('down', []), part = g('part', false), term = g('term', 1);
    const ids = [1, 2, 3, 4, 5];
    const up2 = ids.filter((i) => down.indexOf(i) < 0);
    const sides = part ? [up2.filter((i) => i <= 2), up2.filter((i) => i > 2)] : [up2];
    const quorum = sides.find((s) => s.length >= 3);
    const leader = quorum ? quorum[quorum.length - 1] : null;
    return Object.assign(base, {
      title: 'Majority quorum and leader election', ref: 'Fault-Tolerant Consensus, p. 364–368',
      caption: '5 coordinator nodes (like ZooKeeper or the KRaft controllers in Kafka). Crash nodes or split the network; a leader needs 3 votes.',
      groups: [{ label: 'Crash or restart a node', buttons: ids.map((i) => btn('Node ' + i + (down.indexOf(i) >= 0 ? ' (down)' : ''), () => up({ down: down.indexOf(i) >= 0 ? down.filter((x) => x !== i) : down.concat([i]), term: term + 1 }), down.indexOf(i) < 0)) },
               { label: 'Network', buttons: [btn(part ? 'Heal the network' : 'Split: {1,2} | {3,4,5}', () => up({ part: !part, term: term + 1 }), part)] }],
      nodes: ids.map((i) => node('Node ' + i, down.indexOf(i) >= 0 ? 'crashed' : (part ? (i <= 2 ? 'side A' : 'side B') : 'connected'), [line(down.indexOf(i) >= 0 ? '—' : (i === leader ? 'LEADER (term ' + term + ')' : (quorum && quorum.indexOf(i) >= 0 ? 'follower' : 'no quorum: read-only')), i === leader ? 'good' : (down.indexOf(i) >= 0 ? 'bad' : ''))], down.indexOf(i) >= 0 ? 'bad' : (i === leader ? 'good' : 'plain'))),
      readouts: [ro('Nodes up', up2.length + ' / 5', up2.length >= 3 ? 'good' : 'bad'), ro('Leader', leader ? 'node ' + leader : 'none: writes stop', leader ? 'good' : 'bad'), ro('Fencing token', leader ? String(term) : '—', 'info')],
      insight: 'A majority (3 of 5) can elect a leader, so the cluster survives 2 crashes. In a split, only the side with 3 nodes continues; the 2-node side cannot, which prevents two leaders (split brain). Each election raises the term, used as a fencing token.',
      job: 'You will not build consensus, but you will run Kafka, ZooKeeper, etcd or Airflow schedulers that depend on it. Know why clusters have 3 or 5 nodes.',
      codeName: 'quorum.py', lang: 'py',
      code: "def has_quorum(votes, cluster_size):\n    return votes > cluster_size // 2   # 3 of 5, 2 of 3"
    });
  }

  if (ch === 9) {
    const step = g('step', 0);
    const recs = [['24', 4], ['55', 1], ['24', 2], ['144', 6], ['55', 3], ['24', 10], ['144', 2], ['55', 1]];
    const splits = [recs.slice(0, 4), recs.slice(4)];
    const red = (k) => (k === '55' ? 0 : 1);
    const groups = {}; recs.forEach(([k, v]) => { (groups[k] = groups[k] || []).push(v); });
    const med = (a) => { const s = a.slice().sort((x, y) => x - y); const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
    const names = ['Input splits', 'Map: emit (route, delay)', 'Shuffle: same key → same reducer, sorted', 'Reduce: median per route'];
    let nodes;
    if (step === 0) nodes = splits.map((s, i) => node('split ' + (i + 1), 'raw arrivals file', s.map(([k, v]) => line('route=' + k + ', delay=' + v + ' min'))));
    else if (step === 1) nodes = splits.map((s, i) => node('mapper ' + (i + 1), 'emits key/value pairs', s.map(([k, v]) => line('(' + k + ', ' + v + ')', 'info'))));
    else if (step === 2) nodes = [0, 1].map((r) => node('reducer ' + (r + 1), 'receives keys ' + Object.keys(groups).filter((k) => red(k) === r).join(', '), Object.keys(groups).filter((k) => red(k) === r).sort().map((k) => line(k + ' → [' + groups[k].slice().sort((a, b) => a - b).join(', ') + ']', 'warn'))));
    else nodes = [0, 1].map((r) => node('reducer ' + (r + 1), 'output', Object.keys(groups).filter((k) => red(k) === r).sort().map((k) => line('route ' + k + ': median ' + med(groups[k]) + ' min', 'good'))));
    return Object.assign(base, {
      title: 'MapReduce, step by step', ref: 'MapReduce Job Execution, p. 399–403',
      caption: 'Median delay per route over 8 arrivals, spread over 2 files. This is exactly what a Spark groupBy does under the hood.',
      groups: [{ label: 'Stage', buttons: names.map((n, i) => btn((i + 1) + '. ' + n.split(':')[0], () => up({ step: i }), step === i)).concat([btn('Next →', () => up({ step: (step + 1) % 4 }))]) }],
      nodes,
      readouts: [ro('Stage', names[step], 'info'), ro('Network transfer', step === 2 ? '8 records shuffled' : (step > 2 ? 'done' : 'none yet'), step === 2 ? 'warn' : 'plain')],
      insight: step === 2 ? 'The shuffle moves every record across the network so all values of a key meet in one reducer. It is the expensive part of a batch job, and where skew (one huge key) hurts.' : 'Mappers work on their own file in parallel, with no coordination. Inputs are never modified, so a failed task can simply be re-run.',
      job: 'Spark UI shows these as stages split by "Exchange" (shuffle). Reading a Spark plan and spotting shuffles and skew is a standard data engineering interview topic.',
      codeName: 'median_delay.py', lang: 'py',
      code: "(arrivals\n  .groupBy(\"route_id\")                                   # shuffle\n  .agg(F.percentile_approx(\"delay_min\", 0.5).alias(\"p50\")))"
    });
  }

  if (ch === 10) {
    const wm = g('wm', 5), clock = g('clock', 'event');
    const E = [['A', 1, 1], ['B', 3, 4], ['C', 4, 12], ['D', 6, 7], ['E', 8, 9], ['F', 9, 21], ['G', 11, 12], ['H', 13, 14]];
    const win = (m) => Math.floor(m / 5);
    const W = [0, 1, 2].map((w) => ({ w, items: [] }));
    E.forEach(([id, et, at]) => {
      const t = clock === 'event' ? et : at;
      const w = win(t);
      if (w > 2) return;
      const late = clock === 'event' && at > (w + 1) * 5 + wm;
      W[w].items.push([id, et, at, late, clock === 'event' ? false : win(et) !== w]);
    });
    const dropped = W.reduce((a, x) => a + x.items.filter((i) => i[3]).length, 0);
    const wrong = W.reduce((a, x) => a + x.items.filter((i) => i[4]).length, 0);
    return Object.assign(base, {
      title: 'Event time, processing time and watermarks', ref: 'Reasoning About Time, p. 468–472',
      caption: 'Arrival events from buses. "happened" is when the bus reached the stop; "arrived" is when the event reached your stream job. 5-minute tumbling windows.',
      groups: [{ label: 'Window by', buttons: [btn('Event time', () => up({ clock: 'event' }), clock === 'event'), btn('Processing time', () => up({ clock: 'proc' }), clock === 'proc')] }],
      ranges: [{ label: 'Watermark: wait for late events (minutes)', val: String(wm), min: '0', max: '15', step: '1', show: wm + ' min', set: (e) => up({ wm: +e.target.value }) }],
      nodes: W.map((x) => node('window ' + String(x.w * 5).padStart(2, '0') + '–' + String(x.w * 5 + 5).padStart(2, '0') + ' min', clock === 'event' ? 'closes at minute ' + (x.w * 5 + 5 + wm) : 'closes at minute ' + (x.w * 5 + 5), x.items.length ? x.items.map(([id, et, at, late, bad]) => line(id + ': happened ' + et + ', arrived ' + at + (late ? ' · DROPPED (late)' : '') + (bad ? ' · wrong window' : ''), late || bad ? 'bad' : 'good')) : [line('(empty)')])),
      readouts: [ro('Events dropped as late', dropped, dropped ? 'bad' : 'good'), ro('Events in the wrong window', wrong, wrong ? 'bad' : 'good'), ro('Result delay', clock === 'event' ? '+' + wm + ' min per window' : 'none', clock === 'event' && wm > 8 ? 'warn' : 'info')],
      insight: clock === 'proc' ? 'Processing-time windows are simple but put late events in the wrong 5 minutes: event C happened at minute 4 but is counted at minute 12.' : (wm < 8 ? 'A short watermark gives fast results but drops events that arrive late (weak signal, reconnects).' : 'A long watermark catches late events, but every window is published later and the job keeps more state.'),
      job: 'Spark Structured Streaming, Flink and Kafka Streams all make you choose event time and a watermark. Late data handling is a frequent interview question.',
      codeName: 'stream.py', lang: 'py',
      code: "(events\n  .withWatermark(\"event_ts\", \"" + wm + " minutes\")\n  .groupBy(F.window(\"event_ts\", \"5 minutes\"), \"route_id\")\n  .count())"
    });
  }

  const bug = g('bug', true), keep = g('keep', true), rebuilt = g('rebuilt', false);
  const raw = [['24', 240], ['24', 120], ['55', 60], ['144', 300]];
  const ok = !bug || rebuilt;
  const mart = raw.reduce((a, [r, s]) => { (a[r] = a[r] || []).push(ok ? s / 60 : s); return a; }, {});
  return Object.assign(base, {
    title: 'Derived data from an immutable log', ref: 'Designing Around Dataflow, p. 504–509 · Unbundling Databases, p. 499',
    caption: 'Raw delay events (in seconds) are the source of truth. The mart is derived from them. A bug computed minutes wrong for two weeks.',
    groups: [{ label: 'Code', buttons: [btn(bug ? 'Bug: forgot to divide by 60' : 'Code fixed', () => up({ bug: !bug, rebuilt: false }), !bug)] },
             { label: 'Raw zone', buttons: [btn(keep ? 'Raw log kept (append-only)' : 'Raw data overwritten daily', () => up({ keep: !keep, rebuilt: false }), keep)] },
             { label: 'Action', buttons: [btn('Recompute the mart from raw', () => up({ rebuilt: keep && !bug }), rebuilt)] }],
    nodes: [node('raw events (immutable)', keep ? 'all history' : 'only today', (keep ? raw : raw.slice(3)).map(([r, s]) => line('route ' + r + ': delay ' + s + ' s'))),
            node('mart_delays (derived)', rebuilt ? 'rebuilt from the log' : (bug ? 'built by buggy code' : 'old values still wrong'), Object.keys(mart).map((r) => line('route ' + r + ': avg ' + (mart[r].reduce((a, b) => a + b, 0) / mart[r].length) + (ok ? ' min' : ' "min"'), ok ? 'good' : 'bad')))],
    readouts: [ro('Mart correct?', ok ? 'yes' : 'no', ok ? 'good' : 'bad'), ro('Can you repair history?', keep ? 'yes: recompute' : 'no: data is gone', keep ? 'good' : 'bad')],
    insight: !keep ? 'Without the raw history, fixing the code only fixes new data. The two bad weeks can never be repaired.' : (bug ? 'Fix the code first, then recompute.' : (rebuilt ? 'Derived data is a function of the log: fix the code, rerun, done.' : 'The code is fixed, but the mart still holds the wrong values. Recompute it from the log.')),
    job: 'This is the bronze/silver/gold (medallion) layout: keep raw data immutable, rebuild downstream tables with dbt --full-refresh or a backfill.',
    codeName: 'rebuild.sh', lang: 'py',
    code: "# fix models/mart_delays.sql, then rebuild it and everything downstream\ndbt run --full-refresh --select mart_delays+"
  });
};
    const figCh = this.state.ch;
    const upFig = (o) => { const st = this.state; const figs = Object.assign({}, st.figs); figs[st.ch] = Object.assign({}, figs[st.ch] || {}, o); this.setState({ figs }); };
    const fig = FIG(figCh, (this.state.figs || {})[figCh] || {}, upFig);
    const P1 = 'Part I · Foundations of Data Systems', P2 = 'Part II · Distributed Data', P3 = 'Part III · Derived Data';
    const C = [
      ['Reliable, Scalable, and Maintainable Applications', P1, 'Core', 'The vocabulary every design review and interview uses: faults, load, latency percentiles, operability.', [['Reliability', 6], ['Hardware, software and human errors', 7], ['Describing Performance', 13], ['Approaches for Coping with Load', 17], ['Operability', 19], ['Evolvability', 21]]],
      ['Data Models and Query Languages', P1, 'Working', 'Relational vs document models, and why the choice shapes every query you write later.', [['Relational Model Versus Document Model', 28], ['The Object-Relational Mismatch', 29], ['Many-to-One and Many-to-Many', 33], ['Query Languages for Data', 42], ['MapReduce Querying', 46], ['Graph-Like Data Models', 49]]],
      ['Storage and Retrieval', P1, 'Core', 'How databases lay data on disk, and why warehouses store columns instead of rows.', [['Hash Indexes', 72], ['SSTables and LSM-Trees', 76], ['B-Trees', 79], ['Transaction Processing or Analytics?', 90], ['Stars and Snowflakes', 93], ['Column-Oriented Storage', 95]]],
      ['Encoding and Evolution', P1, 'Core', 'Formats like JSON, Avro and Protobuf, and how to change a schema without breaking readers.', [['JSON, XML, and Binary Variants', 114], ['Thrift and Protocol Buffers', 117], ['Avro', 122], ['The Merits of Schemas', 127], ['Dataflow Through Databases', 129], ['Message-Passing Dataflow', 136]]],
      ['Replication', P2, 'Working', 'Copies of data on several machines, and the stale reads that follow.', [['Leaders and Followers', 152], ['Synchronous Versus Asynchronous', 153], ['Implementation of Replication Logs', 158], ['Problems with Replication Lag', 161], ['Multi-Leader Replication', 168], ['Leaderless Replication', 177]]],
      ['Partitioning', P2, 'Core', 'Splitting data across machines: the idea behind Spark partitions and lake folder layouts.', [['Partitioning by Key Range', 202], ['Partitioning by Hash of Key', 203], ['Skewed Workloads and Hot Spots', 205], ['Secondary Indexes', 206], ['Rebalancing Partitions', 209], ['Parallel Query Execution', 216]]],
      ['Transactions', P2, 'Core', 'ACID, isolation levels and the anomalies behind duplicate and lost data.', [['The Meaning of ACID', 223], ['Read Committed', 234], ['Snapshot Isolation', 237], ['Preventing Lost Updates', 242], ['Write Skew and Phantoms', 246], ['Serializability', 251]]],
      ['The Trouble with Distributed Systems', P2, 'Awareness', 'Networks, clocks and pauses: what goes wrong when machines talk.', [['Faults and Partial Failures', 274], ['Unreliable Networks', 277], ['Timeouts and Unbounded Delays', 281], ['Unreliable Clocks', 287], ['Process Pauses', 295], ['Byzantine Faults', 304]]],
      ['Consistency and Consensus', P2, 'Awareness', 'What guarantees a system can make, and what they cost.', [['Linearizability', 324], ['Ordering and Causality', 339], ['Total Order Broadcast', 348], ['Two-Phase Commit', 354], ['Fault-Tolerant Consensus', 364], ['Coordination Services', 370]]],
      ['Batch Processing', P3, 'Core', 'The model behind Spark jobs, dbt runs and every backfill.', [['The Unix Philosophy', 394], ['MapReduce Job Execution', 399], ['Reduce-Side Joins', 403], ['Map-Side Joins', 408], ['The Output of Batch Workflows', 411], ['Materialization of Intermediate State', 419]]],
      ['Stream Processing', P3, 'Core', 'Event logs, change data capture, time windows and exactly-once results.', [['Partitioned Logs', 446], ['Change Data Capture', 454], ['Event Sourcing', 457], ['Reasoning About Time', 468], ['Stream Joins', 472], ['Fault Tolerance', 476]]],
      ['The Future of Data Systems', P3, 'Core', 'Putting it together: derived data, lakehouses and verifying correctness end to end.', [['Data Integration', 490], ['Batch and Stream Processing', 494], ['Unbundling Databases', 499], ['Designing Around Dataflow', 504], ['Aiming for Correctness', 515], ['Trust, but Verify', 528]]]
    ];
    const { ch, sec, tab } = this.state;
    const tagColor = { Core: ['#EEF2FF', '#3730A3'], Working: ['#ECFDF5', '#065F46'], Awareness: ['#F3F4F6', '#374151'] };
    const chapters = C.map((c, i) => ({
      n: String(i + 1), title: c[0], tag: c[2],
      pick: () => this.setState({ ch: i, sec: 0, tab: 0 }),
      style: 'display: flex; align-items: center; gap: 8px; width: 100%; min-height: 44px; padding: 8px 10px; border-radius: 10px; border: 0; font-size: 13px; color: #111827; background: ' + (i === ch ? '#EEF2FF' : 'transparent') + (i === ch ? '; box-shadow: inset 3px 0 0 #4F46E5' : ''),
      tagStyle: 'flex: none; font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 4px; background: ' + tagColor[c[2]][0] + '; color: ' + tagColor[c[2]][1]
    }));
    const cur = C[ch];
    const sections = cur[4].map(([name, page], i) => ({
      name, page: String(page), meta: i === sec ? 'open' : ((this.state.seen || {})[ch + '.' + i] ? 'read' : 'not started'),
      pick: () => { const seen = Object.assign({}, this.state.seen || {}); seen[ch + '.' + this.state.sec] = true; this.setState({ sec: i, tab: 0, seen }); },
      style: 'display: flex; flex-direction: column; gap: 4px; align-items: flex-start; text-align: left; min-height: 64px; padding: 12px 14px; border-radius: 12px; color: #111827; background: #FFFFFF; border: ' + (i === sec ? '2px solid #4F46E5' : '1px solid #E5E7EB')
    }));
    const BL = [
[ // 1
['A system is reliable when it keeps doing the right thing even when something goes wrong. A fault is one part misbehaving (a disk, a bug, a bad input); a failure is the whole system no longer delivering the service.\nThe goal is fault tolerance: design so faults do not turn into failures. Netflix\'s Chaos Monkey deliberately kills machines to prove this works.',
 'Data that is silently wrong is worse than a job that crashes: people make decisions on it. Reliability includes correctness, not just uptime.\nMost outages come from faults nobody planned for, so you plan for faults on purpose.',
 'Retries with backoff on API extracts, dead-letter queues for bad records, idempotent loads you can re-run, and data tests (dbt tests, Great Expectations) that fail loudly.\nFor the transit project: if the STM feed is down for 10 minutes, the pipeline catches up afterwards without duplicates or gaps.',
 'Q: "How do you make a pipeline reliable?"\nStrong answer: separate faults from failures, then name concrete mechanisms: retries + idempotent writes, checkpoints, data quality checks, alerting on freshness and volume, and a tested backfill procedure.'],
['Hardware faults (disks die, machines reboot) are mostly random and independent, so redundancy handles them: replicas, RAID, multiple availability zones.\nSoftware faults are correlated: the same bug hits every node at once (a leap second, a bad config, a runaway process).\nHuman errors, especially configuration changes, are the leading cause of outages.',
 'You cannot fix software bugs and human mistakes with more hardware. You need testing, gradual rollouts, quick rollback, and monitoring.\nThe book\'s advice: make the right thing easy, separate places where people experiment from places that serve production, and keep detailed telemetry.',
 'Run new dbt models in a dev schema first, use CI to run tests on every pull request, deploy Airflow DAG changes with code review, and keep raw data so a bad transformation can be recomputed.\nInfrastructure as code (Terraform) makes environment changes reviewable and repeatable.',
 'Q: "Tell me about a production incident."\nStructure it: what failed, how you detected it, the root cause (often a human or config change), the fix, and what you added so it cannot recur (a test, an alert, a guard).'],
['Response time is a distribution, not one number. Sort the measurements: the median (p50) is the typical request; p95, p99 and p999 are the slow tail.\nThe mean is pulled around by outliers and hides how many users had a bad experience.\nWhen a page makes many backend calls, the slowest call sets the pace, so the tail gets amplified.',
 'SLAs and SLOs are written in percentiles, for example "p99 under 1 s". Users who make the most requests are the most likely to hit the tail, and they are often your best customers.\nAveraging percentiles across machines is mathematically wrong; you must merge the distributions (histograms) instead.',
 'Report median and p95 bus delay per line, not the average. Monitor pipeline health the same way: p95 job duration, p95 consumer lag, p95 data freshness.\nPostgreSQL: PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY delay_min). Spark: percentile_approx.',
 'Q: "How would you define an SLA for this pipeline?"\nStrong answer: a percentile + a window + a measurement, e.g. "p95 freshness under 10 minutes over 30 days, measured from event time to availability in the warehouse". Explain why the average is misleading.'],
['First describe load with load parameters: requests per second, reads vs writes, rows per day, number of concurrent users, fan-out.\nScaling up means a bigger machine; scaling out means more machines sharing the work. Stateless services scale out easily; stateful systems (databases) are much harder.\nThere is no generic scalable architecture: it depends on which operations are frequent.',
 'The book\'s Twitter example: computing timelines at read time vs precomputing them at write time (fan-out). The right choice depended on the ratio of reads to writes and on celebrities with millions of followers.\nKnow your load before choosing tools.',
 'Batch vs streaming, partitioning by date, incremental models instead of full rebuilds, precomputed aggregates (marts) instead of scanning raw data for every dashboard query.\nThe transit platform: ~1 feed snapshot every 30 s × thousands of vehicles: small for streaming, large over years of history.',
 'Q: "Your daily job now takes 6 hours. What do you do?"\nMeasure first (which stage, how much data, skew), then options: process incrementally, partition and prune, scale out (more executors), precompute aggregates, fix skew. Show you reason from load parameters.'],
['Operability: make life easy for the people running the system. Good monitoring, automation, documentation, predictable behavior, and sensible defaults with the option to override.\nSimplicity: remove accidental complexity with good abstractions.\nEvolvability: make change easy, because requirements always change.',
 'Most of the cost of software is maintenance, not the first version. A pipeline nobody understands becomes the one nobody dares to touch.',
 'Clear DAG names and owners, run books, alerts that say what to do, lineage (dbt docs), logs with job ids, and configuration kept in code.\nSmall, single-purpose models in dbt instead of one 900-line SQL script.',
 'Q: "What makes a pipeline maintainable?"\nTalk about observability (metrics, logs, lineage), tests, modularity, documentation, and the ability to backfill safely. Give one example where you simplified something.'],
],
[ // 2
['The relational model stores data in tables of rows and joins them by keys. The document model stores self-contained records (JSON) that hold nested data together.\nDocuments give schema flexibility and locality (one read gets the whole record). Relational gives better support for joins and many-to-one / many-to-many relationships.',
 'The data model shapes how you think about the problem and which queries are easy. Modern databases blur the line: PostgreSQL has JSONB, and document stores added joins.',
 'APIs (like GTFS-realtime or most REST APIs) return nested documents; the warehouse wants tables. A large part of data engineering is flattening documents into relational models: explode arrays, extract fields, choose keys.',
 'Q: "When would you choose a document database over PostgreSQL?"\nStrong answer: when records are mostly loaded as a whole, the structure varies, and there are few relationships between records. Mention that PostgreSQL JSONB covers many such cases.'],
['Application code uses objects with nested structures; relational databases use flat tables. Translating between them (the impedance mismatch) is what ORMs do, often awkwardly.\nThe book\'s résumé example: one profile has many positions and schools. As JSON it is one tree; relationally it is several tables joined by user_id.',
 'Understanding the mismatch explains why nested JSON is convenient to produce and painful to analyze, and why ORMs can generate inefficient queries.',
 'Ingesting nested JSON: arrays of stop_time_updates inside each trip update become a child table keyed by (trip_id, stop_sequence). In Spark: explode(); in SQL Server: OPENJSON; in PostgreSQL: jsonb_array_elements.',
 'Q: "How do you load nested JSON into a warehouse?"\nAnswer: keep the raw JSON (bronze), then flatten into parent and child tables with clear keys (silver), and handle schema drift (new or missing fields).'],
['Many-to-one: many records refer to one shared thing (many routes share one stop). Store an ID and look up the name, instead of copying the text.\nMany-to-many: e.g. routes and stops through route_stops. Documents handle one-to-many well (a tree) but struggle with these, because you must join in application code or duplicate data.',
 'Normalization (IDs instead of copies) avoids inconsistent duplicates and makes updates cheap. Denormalization makes reads fast but makes writes and consistency harder.',
 'OLTP sources are normalized; warehouses deliberately denormalize into wide tables or star schemas for fast analytics. dbt models rebuild those denormalized tables from normalized sources, so copies stay consistent.',
 'Q: "Normalize or denormalize?"\nAnswer: normalize where data is written (sources, OLTP), denormalize where data is read at scale (marts), and rebuild denormalized data automatically from the normalized source of truth.'],
['SQL is declarative: you say what result you want, not how to get it. The query optimizer chooses indexes, join order and parallelism.\nImperative code says step by step how to loop and filter. Declarative queries are shorter and let the database improve execution without changing your code.',
 'Declarative languages are why SQL survives every technology wave: Spark SQL, dbt, BigQuery, Snowflake, Databricks all speak SQL. Its optimizer can parallelize work you never wrote in parallel.',
 'Prefer SQL or DataFrame operations over Python loops over rows. In Spark, DataFrame/SQL code goes through the Catalyst optimizer; Python UDFs are black boxes and run much slower.',
 'Q: "Why is a Python UDF slower than a built-in Spark function?"\nAnswer: the optimizer cannot see inside it, rows must be serialized between the JVM and Python, and vectorization is lost. Use built-in functions or pandas UDFs.'],
['MapReduce querying: some databases (e.g. older MongoDB) let you write map and reduce functions in code to aggregate documents. It sits between declarative and imperative: you write two small functions, the system runs them in parallel.\nMongoDB later added a declarative aggregation pipeline because it is easier to optimize.',
 'It shows the trend: low-level programming models get replaced by declarative ones once they mature (MapReduce → Hive/Spark SQL).',
 'The same map → group → reduce idea underlies a Spark groupBy().agg(). Knowing the model helps you read Spark plans and spot expensive shuffles.',
 'Q: "Explain map and reduce with an example."\nAnswer with delay per route: map emits (route_id, delay); the framework groups by key; reduce computes the average or median for each route.'],
],
[ // 3
['The simplest storage engine is an append-only log: every write goes to the end of a file. To read fast, keep an in-memory hash map from each key to its byte offset in the file (as Bitcask does).\nOld values pile up, so segments are periodically compacted: keep only the latest value per key and merge segments.',
 'Appending is fast because sequential disk writes are cheap, and crash recovery is simple. The limits: all keys must fit in memory, and range queries are inefficient.',
 'The append-only log idea is everywhere in data engineering: Kafka topics, the Delta Lake / Iceberg transaction log, write-ahead logs used for CDC. Compaction jobs (OPTIMIZE, VACUUM, Kafka log compaction) are part of running them.',
 'Q: "Why are logs append-only?"\nAnswer: sequential writes are fast, concurrency and crash recovery are simpler (no half-overwritten values), and history is kept until compaction. Mention Kafka and the Delta log.'],
['An SSTable is a segment file sorted by key. Writes go to an in-memory sorted tree (memtable); when it gets big it is flushed to disk as a new SSTable. Reads check the memtable, then the newest segments.\nBackground compaction merges segments like a merge sort. This design is an LSM-tree (Cassandra, RocksDB, HBase). Bloom filters skip segments that cannot contain a key.',
 'LSM-trees sustain very high write throughput and compress well. Reads can be slower and compaction competes for disk bandwidth.',
 'Write-heavy event stores (vehicle positions, clickstreams) often sit on LSM-based systems. Kafka Streams state stores use RocksDB. Understanding compaction explains sudden latency spikes on such systems.',
 'Q: "LSM-tree vs B-tree?"\nAnswer: LSM = append and merge later, faster writes, better compression, background compaction cost. B-tree = update in place, predictable fast reads, the default in relational databases.'],
['A B-tree splits data into fixed-size pages (e.g. 8 KB) arranged as a tree: each page holds keys and pointers to child pages covering key ranges. Finding a key takes a few page reads (depth 3–4 even for billions of rows).\nWrites update pages in place, protected by a write-ahead log (WAL) for crash recovery.',
 'B-trees are the index of PostgreSQL, SQL Server, MySQL and Oracle. Almost every query you tune depends on them.',
 'Composite index order matters: (route_id, scheduled_at) serves "route = X AND time between". Functions on indexed columns (YEAR(col), DATE_TRUNC) prevent index use: write range filters instead. Clustered index in SQL Server = the table itself is the B-tree.',
 'Q: "Why is this query not using the index?"\nCheck: function on the column, wrong column order in a composite index, implicit type conversion, low selectivity, or stale statistics. You already know this from SQL Server; say it with the B-tree reason.'],
['OLTP (transaction processing): many small reads and writes by key, from users or applications. OLAP (analytics): few queries that scan millions of rows and aggregate a few columns.\nBecause the patterns differ, companies copy data from OLTP databases into a separate data warehouse through ETL. Warehouses use column-oriented storage: each column is stored and compressed separately, so a query reads only the columns it needs.',
 'This split is the reason data engineering exists as a job: moving data from operational systems into analytical ones, reliably and on time.',
 'Parquet and ORC files, Snowflake, BigQuery, Redshift, Databricks Delta and Synapse are column stores. Select only needed columns, partition by date, and keep files large enough (100 MB–1 GB) for efficient scans.',
 'Q: "Why not run analytics directly on the production database?"\nAnswer: heavy scans slow down the app, row storage is inefficient for aggregates, history is not kept, and data from many sources must be combined.'],
['Warehouses often use a star schema: a central fact table of events (one row per bus arrival) with foreign keys to dimension tables (route, stop, date, vehicle) describing the who/what/where/when.\nA snowflake schema further normalizes dimensions into sub-dimensions. Facts are often very wide and very long.',
 'Dimensional modeling (Kimball) is the most common modeling approach in BI and a core data engineering skill.',
 'Transit: fact_arrival(date_key, route_key, stop_key, scheduled_ts, actual_ts, delay_min) with dim_route, dim_stop, dim_date. Slowly changing dimensions (SCD type 2) track a stop renamed over time. dbt snapshots implement SCD2.',
 'Q: "Design a data model for bus delays."\nAnswer: name the grain first (one row per vehicle arrival at a stop), then facts and dimensions, then how you handle late data and renamed stops (SCD2).'],
],
[ // 4
['Data in memory (objects) must be encoded into bytes to be stored or sent. Language-specific formats (Java serialization, pickle) are tied to one language and unsafe.\nJSON, XML and CSV are readable and widespread, but ambiguous about numbers (large integers, precision), have no binary strings, and have weak or optional schemas. Binary JSON variants (MessagePack) save a little space but still repeat field names.',
 'Most data you ingest arrives as JSON or CSV. Their quirks (types, encodings, missing headers, commas in fields) cause many pipeline bugs.',
 'Always define types when reading CSV/JSON instead of inferring them; validate schemas at ingestion; never use pickle for data exchange. Convert to Parquet or Avro early in the pipeline.',
 'Q: "What problems have you seen with CSV or JSON data?"\nExamples: type inference (IDs losing leading zeros), dates in mixed formats, encoding (UTF-8 vs Latin-1, e.g. "Montréal"), large integers losing precision, schema drift.'],
['Thrift and Protocol Buffers encode records with a schema. Each field has a numeric tag; the bytes contain tags and values, not field names, which makes them compact.\nYou can add fields with new tags (old code ignores unknown tags) and rename fields freely. You must never reuse or change a tag, and new fields cannot be required.',
 'Protobuf is used for gRPC services and many real-time feeds, including GTFS-realtime, the format of your STM data.',
 'Your collector decodes GTFS-realtime Protobuf messages with the gtfs-realtime-bindings library, then writes them to Parquet or JSON. Schema changes from the STM are handled automatically if they follow the tag rules.',
 'Q: "How does Protobuf stay backward compatible?"\nAnswer: field tags, optional new fields, ignoring unknown tags, and reserving tags of deleted fields.'],
['Avro also uses a schema, but encodes no tags at all, just values in schema order, so it is very compact. The reader needs the writer\'s schema: Avro resolves the writer\'s schema against the reader\'s schema, matching fields by name and filling defaults.\nIt fits big files (the schema is stored once in the file header) and Kafka with a schema registry.',
 'Avro is the common format for Kafka topics and for data lake ingestion, because schemas can evolve without breaking consumers when rules are followed.',
 'Kafka + Confluent Schema Registry: producers register Avro schemas; the registry rejects incompatible changes. Rule of thumb: only add or remove fields that have default values.',
 'Q: "Avro vs Parquet?"\nAnswer: Avro is row-oriented, good for writing records one by one and for streaming. Parquet is columnar, good for analytics. Typical pipeline: Avro in Kafka, Parquet in the lake.'],
['A schema documents the data, lets tools check compatibility before deployment, enables compact binary encoding, and lets statically typed languages generate code.\nBackward compatibility: new code reads old data. Forward compatibility: old code reads new data. Both are needed during rolling deployments, when old and new versions run at the same time.',
 'Schema-on-read (just dump JSON) is flexible but pushes all problems to the consumer. Schema-on-write catches errors early.',
 'Data contracts between producer teams and data teams; schema registry compatibility modes; dbt model contracts; tests that fail when a column disappears or changes type.',
 'Q: "A source team renamed a column and your pipeline broke. How do you prevent it?"\nAnswer: data contracts, schema registry or schema checks at ingestion, alerts on schema drift, and agreement that changes are additive with deprecation periods.'],
['Data outlives code. A database may contain rows written by many versions of an application; a newer version writes a field, an older version reads and rewrites the record and must not drop that field.\nData also flows through services (REST, RPC) and message brokers, each with its own compatibility concerns.',
 'In a warehouse, years of history were written under different schemas. Any transformation must handle old and new shapes.',
 'Lake tables with schema evolution (Delta mergeSchema, Iceberg schema evolution); queries that tolerate NULL in new columns for old partitions; backfills when a new column must be populated historically.',
 'Q: "How do you add a column to a table with 5 years of data?"\nAnswer: add it as nullable (metadata-only in Delta/Iceberg), backfill if needed in batches, update downstream models, and document from which date it is populated.'],
],
[ // 5
['Replication keeps copies of the same data on several machines. With leader-based replication, all writes go to one leader; it sends a stream of changes to followers (read replicas), which apply them in the same order. Reads can go to any replica.\nUsed by PostgreSQL, SQL Server Always On, MySQL, MongoDB and Kafka partitions.',
 'Replication gives high availability (a follower can take over), read scaling, and lower latency for users far away.',
 'Data teams usually extract from a read replica so analytics queries do not slow down production. Remember that a replica can be behind the leader when you read from it.',
 'Q: "Where would you extract data from: the primary or a replica?"\nAnswer: a replica, to protect production, while handling the lag (use watermarks with a safety margin, or CDC from the log).'],
['Synchronous replication: the leader waits for a follower to confirm before telling the client "OK". The data is on two machines, but if that follower is slow, every write is blocked.\nAsynchronous: the leader confirms immediately and followers catch up later. Fast, but if the leader dies, recent writes can be lost. Many systems use semi-synchronous: one synchronous follower, the rest async.',
 'This trade-off between durability and latency shows up everywhere, including Kafka (acks=all vs acks=1).',
 'Kafka producers: acks=all with min.insync.replicas=2 for data you cannot lose. Cloud databases: understand your RPO (how much data you can lose) and RTO (how long recovery takes).',
 'Q: "What does acks=all mean in Kafka?"\nAnswer: the write is confirmed only once all in-sync replicas have it, so a single broker failure loses no acknowledged data, at the cost of higher latency.'],
['Followers can replicate by: re-executing SQL statements (breaks with now() or random()), shipping the write-ahead log (low-level, tied to the storage engine version), or a logical (row-based) log describing the inserted, updated and deleted rows.\nThe logical log is also readable by other systems.',
 'The logical replication log is the foundation of change data capture (CDC): reading database changes as a stream.',
 'Debezium reads the PostgreSQL WAL (logical decoding) or the MySQL binlog; SQL Server has built-in CDC and Change Tracking. CDC feeds Kafka or the lake with every insert, update and delete, with no heavy queries on the source.',
 'Q: "How would you load only changed rows from a source database?"\nAnswer: options ranked: CDC from the log (complete, captures deletes), an updated_at timestamp column (misses deletes, needs reliable timestamps), or full snapshots with diffing (expensive).'],
['With asynchronous followers, a read can return stale data. The book names the guarantees that fix the visible problems:\nread-your-writes (you always see your own updates), monotonic reads (you never see data go back in time when reading twice), and consistent prefix reads (you see events in an order that makes sense, e.g. no answer before its question).',
 'Eventual consistency is the default for replicas, and "eventually" has no upper bound. Users notice.',
 'Two dashboards showing different numbers, or a report that ran before the replica caught up. Mitigations: read from the leader for critical checks, wait for replication to catch up before a nightly extract, or extract from the log.',
 'Q: "Users see their change disappear after a refresh. Why?"\nAnswer: their read went to a lagging replica. Fix with read-your-writes: route a user\'s reads to the leader for a short time after they write, or track the replication position they need.'],
['Multi-leader replication: several nodes accept writes (e.g. one leader per data center, or offline clients like calendar apps). Writes to the same record at different leaders can conflict.\nConflicts must be resolved: last-write-wins (loses data), merging values, custom code, or CRDTs. Leaderless systems (Dynamo-style: Cassandra) write to several nodes and use quorums.',
 'Conflict resolution is subtle and usually best avoided by routing all writes for one record to one leader.',
 'Rare in a typical data team, but you meet it when syncing data between regions or between systems that both accept edits (e.g. CRM and ERP), which needs explicit conflict rules.',
 'Q: "Two systems both edit customer records. How do you merge them?"\nAnswer: define a system of record per field, add update timestamps or version numbers, and avoid blind last-write-wins on important data.'],
],
[ // 6
['Partitioning (sharding) splits a large dataset so each node holds part of it. Key-range partitioning assigns contiguous key ranges to partitions, like volumes of an encyclopedia. Keys inside a partition stay sorted, so range scans are efficient.\nRisk: if all current writes have adjacent keys (timestamps), one partition gets all the load.',
 'Range partitioning is ideal when queries ask for ranges, such as one month of data.',
 'Lake folders by date (service_date=2026-12-03/), PostgreSQL PARTITION BY RANGE (scheduled_at), SQL Server partition functions. Queries filtered on the partition column read only matching partitions (pruning).',
 'Q: "How would you partition a 10-billion-row events table?"\nAnswer: by the column most queries filter on, usually event date; check partition sizes (not too many tiny ones); combine with clustering or Z-ordering on a second column like route_id.'],
['Hash partitioning applies a hash function to the key and assigns ranges of hash values to partitions. Data spreads evenly even when keys are skewed, but range queries on the key must hit every partition.\nCompromise: compound keys, hashing the first part (e.g. user_id) and sorting by the second (timestamp) inside the partition, as Cassandra does.',
 'Even load is what makes a cluster scale. Hash partitioning is the default in Kafka, Spark shuffles and many distributed databases.',
 'Kafka: messages with the same key go to the same partition (hash of key), keeping their order. Spark: repartition("vehicle_id") hash-partitions rows so each task processes whole vehicles.',
 'Q: "How does Kafka choose a partition?"\nAnswer: hash of the message key modulo the number of partitions; no key = spread across partitions. Order is only guaranteed within one partition, so key by what needs ordering.'],
['Even with hashing, one key can be extremely hot (a celebrity, a popular product, a default value like NULL or "unknown"). All its records go to one partition.\nMitigations: split the hot key by adding a random suffix (salting) and combine results later, or handle it separately.',
 'Skew is one of the most common causes of slow Spark jobs: 199 tasks finish in a minute and one task runs for an hour.',
 'Look for skew in the Spark UI (task duration and shuffle read size per task). Fixes: Adaptive Query Execution skew join handling, salting the join key, filtering NULL keys before joins, broadcasting the small side.',
 'Q: "One Spark task is much slower than the others. What do you check?"\nAnswer: data skew on the join or groupBy key (often NULLs), then AQE, salting, or broadcast join. Mention reading the Spark UI stage details.'],
['A secondary index (e.g. by color, when partitions are by id) is hard to partition. Local (document-partitioned) indexes: each partition indexes its own data, so queries must ask every partition (scatter/gather).\nGlobal (term-partitioned) indexes: the index itself is partitioned by the indexed value; reads are efficient but writes touch several partitions and the index is usually updated asynchronously.',
 'Explains why some queries on distributed databases are fast and others fan out to every node.',
 'In lakes, "secondary indexes" become file statistics and data layout: min/max stats per file, Z-ordering or liquid clustering on frequently filtered columns, bloom filter indexes.',
 'Q: "Queries filter on route_id but the table is partitioned by date. How do you speed them up?"\nAnswer: cluster or Z-order by route_id within date partitions so file statistics let the engine skip files; avoid partitioning by a high-cardinality column.'],
['Rebalancing moves data when nodes are added or removed. Hash mod N is a bad scheme: changing N moves almost every key.\nBetter: many more fixed partitions than nodes, and nodes take whole partitions (Kafka, Elasticsearch, Riak); dynamic splitting of ranges that grow too big (HBase); or a number of partitions proportional to nodes.',
 'Rebalancing is expensive network traffic. Automatic rebalancing at the wrong time can overload a cluster already struggling.',
 'Kafka: you choose the partition count up front because increasing it changes which partition a key maps to. Consumer group rebalances happen when consumers join or leave; they pause consumption briefly.',
 'Q: "Why is the number of Kafka partitions important?"\nAnswer: it caps consumer parallelism, and changing it later breaks key-to-partition mapping (ordering). Size it for expected throughput and consumers.'],
],
[ // 7
['A transaction groups reads and writes into one unit. ACID:\nAtomicity: all or nothing; on error everything is undone.\nConsistency: the application\'s invariants hold (mostly the application\'s job).\nIsolation: concurrent transactions do not interfere as if they ran one after another (to some level).\nDurability: committed data survives crashes.',
 'Without atomicity, a failed job leaves half-written data. Without isolation, concurrent jobs corrupt each other\'s results.',
 'Wrap delete + insert (or MERGE) of a partition in one transaction. Lakehouse formats (Delta, Iceberg) bring ACID commits to files, so readers never see half-written data.',
 'Q: "What does ACID mean, concretely, for a nightly load?"\nAnswer: atomic swap of the new data (no half-loaded table), constraints checked, concurrent reads see old or new data, never a mix, and the commit survives a crash.'],
['Read committed is the default level in PostgreSQL and SQL Server. It guarantees no dirty reads (you only see committed data) and no dirty writes (you only overwrite committed data).\nIt does not prevent a value changing between two reads inside your transaction, or lost updates.',
 'Most applications and pipelines run at this level without realizing what it does not protect against.',
 'A long report that reads a table twice can see different totals if a load commits in between. SQL Server\'s default read committed uses locks unless READ_COMMITTED_SNAPSHOT is on; PostgreSQL uses snapshots per statement.',
 'Q: "What is a dirty read?"\nAnswer: reading data another transaction wrote but has not committed, which may still be rolled back. NOLOCK in SQL Server allows it; mention why that is risky for reports.'],
['Snapshot isolation: each transaction reads from a consistent snapshot of the database as of its start, even while others write. Implemented with multi-version concurrency control (MVCC): the database keeps several versions of rows.\nReaders never block writers and writers never block readers. PostgreSQL calls it repeatable read; SQL Server has SNAPSHOT isolation.',
 'Long-running analytical queries and backups need a consistent view of the data while writes continue.',
 'Lakehouse time travel is the same idea: SELECT … VERSION AS OF reads a table snapshot. Delta, Iceberg and Snowflake keep old versions for a retention period.',
 'Q: "How can a backup run while users keep writing?"\nAnswer: snapshot isolation / MVCC: the backup reads one consistent version while new writes create new versions.'],
['Lost update: two transactions read a value, modify it, and write it back; one overwrite wins and the other change disappears.\nFixes: atomic operations (UPDATE x = x + 1), explicit locks (SELECT … FOR UPDATE), automatic detection (PostgreSQL repeatable read aborts one transaction), or compare-and-set (UPDATE … WHERE version = 7).',
 'Lost updates produce wrong numbers with no error message.',
 'Watermark tables ("last processed timestamp") updated by two concurrent runs; counters; MERGE jobs started twice. Prevent concurrent runs (Airflow max_active_runs=1) and use atomic statements.',
 'Q: "Two runs of the same job overlap. What can go wrong?"\nAnswer: lost updates on bookmarks, duplicated or missing data. Prevent overlap, use locks or atomic updates, and design idempotent jobs.'],
['Write skew: two transactions read the same data, each makes a decision based on it, then each writes to different rows; together they break a rule. The book\'s example: two doctors both go off call because each saw the other was still on call.\nA phantom is a write that changes the result of another transaction\'s search query. Only serializable isolation prevents these in general.',
 'These bugs appear only under concurrency, so they pass tests and fail in production.',
 'Booking-style constraints across rows (e.g. at most one active pipeline config per source). Use serializable isolation, unique constraints, or explicit locks on the rows read.',
 'Q: "What is serializable isolation and why not always use it?"\nAnswer: results as if transactions ran one at a time. Costs: more aborts and retries (SSI in PostgreSQL) or more blocking (two-phase locking).'],
],
[ // 8
['On one computer, things either work or they do not. In a distributed system, partial failures happen: some parts work while others are broken, and you often cannot tell which.\nSupercomputers stop the whole job on a fault; cloud systems must keep serving, so software must tolerate partial failure.',
 'Every pipeline that calls an API, writes to cloud storage, or reads from Kafka is a distributed system.',
 'A Spark job where one executor dies; a load where the warehouse accepted half the files; an API that answers for some pages but times out for others. Design for these: retries, checkpoints, idempotent writes.',
 'Q: "What is a partial failure? Give an example from a pipeline."\nExample: a multi-file upload where 8 of 10 files succeeded. The fix is atomic commits (write to a temp location, then commit a manifest) and retry-safe steps.'],
['Networks are asynchronous and unreliable: a request can be lost, queued, delayed, or the reply can be lost, and the sender cannot tell which.\nThe only practical tool is a timeout, and a timeout does not tell you whether the operation happened.',
 'Any retry may therefore apply an operation twice. This is the root reason for idempotency in data engineering.',
 'Use idempotency keys for API writes, upserts keyed on business keys, and exactly-once sinks. Treat "timeout" as "unknown", never as "failed".',
 'Q: "Your POST to an API timed out. Do you retry?"\nAnswer: only if the operation is idempotent or the API supports idempotency keys; otherwise check the state first. Explain the three possible causes of a timeout.'],
['How long should a timeout be? Too short: you declare a slow node dead and cause unnecessary failovers and duplicated work. Too long: users wait.\nNetwork delays are unbounded because of queueing (switches, OS buffers, CPU contention, TCP retransmissions). Good systems measure the delay distribution and adapt timeouts.',
 'Timeouts, retries and backoff settings are part of every production pipeline configuration.',
 'requests.get(url, timeout=10); exponential backoff with jitter; circuit breakers; Airflow task retries and retry_delay; execution_timeout on long tasks so a hung task does not block the schedule.',
 'Q: "How do you set retries for an extract task?"\nAnswer: a few retries with exponential backoff and jitter, a timeout per attempt, alerting after the last failure, and safe re-runs. Mention respecting the API\'s rate limits.'],
['Time-of-day clocks (wall clocks) are synchronized with NTP and can jump forward or backward. Monotonic clocks only move forward and are meant for measuring durations.\nClocks on different machines drift and disagree by milliseconds or more, so ordering events from different machines by timestamp is unreliable. Last-write-wins based on timestamps can silently drop writes.',
 'Event timestamps from different sources (buses, servers, phones) disagree. Your pipeline must decide which time to trust.',
 'Use event time from the source for business logic, ingestion time for pipeline monitoring, store both, store in UTC, and use monotonic clocks to measure durations.',
 'Q: "Event time vs ingestion time?"\nAnswer: event time = when it happened (for analytics, windows), ingestion time = when it arrived (for freshness and debugging). Store both in UTC.'],
['A process can be paused at any moment for a long time: garbage collection, virtual machine suspension, swapping, a laptop lid closed. It does not notice; when it resumes, it may act on outdated information, like a lock or lease it no longer holds.\nThe fix is fencing tokens: the storage rejects writes carrying an older token.',
 'A "zombie" worker writing after another worker took over can corrupt data.',
 'Spark speculative execution and retried tasks can write the same output twice; output committers must make only one attempt\'s output visible. Kafka uses producer epochs (a fencing mechanism) for transactional producers.',
 'Q: "How can two workers both believe they own a task?"\nAnswer: lease expiry during a pause. Prevent damage with fencing tokens or epochs checked by the storage, and idempotent outputs.'],
],
[ // 9
['Linearizability makes a replicated system behave as if there were a single copy of the data: once a write completes, every later read sees it (a recency guarantee).\nIt is needed for locks, leader election and uniqueness constraints. It costs latency and availability, especially across data centers.',
 'Explains why some systems offer "strong consistency" options at a performance cost.',
 'Coordination services (ZooKeeper, etcd) and database unique constraints provide linearizable operations used to run exactly one scheduler or one job instance.',
 'Q: "What is the difference between linearizability and serializability?"\nAnswer: serializability is about transactions as a group (as if run one at a time); linearizability is about the recency of reads and writes on single objects.'],
['Causality: some events depend on others (an answer comes after its question). Causal consistency keeps this order without requiring a single total order of everything.\nLamport timestamps (counter + node id) give a total order consistent with causality, but you only know the final order after the fact.',
 'Many data bugs are ordering bugs: an update processed before the insert, a delete applied before the create.',
 'In streams, ordering is only guaranteed per partition; CDC events for one row must stay in one partition (key by primary key). Use sequence numbers or log positions (LSN) from the source, not wall-clock timestamps.',
 'Q: "How do you make sure updates to the same record are applied in order?"\nAnswer: partition by the record key so they stay in one ordered partition, and use the source\'s log sequence number to discard older versions.'],
['Total order broadcast delivers messages to all nodes reliably and in the same order. It is equivalent to consensus.\nA replicated log is exactly this: every replica applies the same sequence of writes. It can build linearizable storage, locks and fencing tokens (the log position is a natural monotonic token).',
 'This is the theoretical foundation of Kafka and of database replication.',
 'A Kafka partition is a totally ordered log; consumers replaying it rebuild the same state. Event-driven pipelines rely on this order to keep derived tables consistent.',
 'Q: "What guarantees does Kafka give about order?"\nAnswer: total order within a partition, none across partitions. Designing keys is designing your ordering guarantees.'],
['Two-phase commit (2PC) makes a transaction atomic across several systems. The coordinator asks every participant to prepare (promise it can commit), then tells all of them to commit.\nIf the coordinator crashes after prepare, participants are stuck holding locks until it recovers. That is why 2PC is slow and fragile; XA transactions across heterogeneous systems are often avoided.',
 'Writing atomically to a database and a message queue is a classic problem; 2PC is one answer, rarely the preferred one.',
 'Common alternative: the transactional outbox pattern (write the event into a table in the same database transaction, then publish it via CDC), plus idempotent consumers.',
 'Q: "How do you update a database and publish an event without losing either?"\nAnswer: the outbox pattern with CDC, or idempotent retries. Explain why distributed transactions (2PC) are avoided.'],
['Consensus: several nodes agree on one value (e.g. who is the leader) even if some crash. Algorithms: Paxos, Raft, Zab. They need a majority (quorum) of nodes alive: 3 nodes tolerate 1 failure, 5 tolerate 2.\nEach new leader gets a higher epoch/term number, so old leaders can be detected and fenced.',
 'Consensus is the core of every coordination service and of controllers in Kafka (KRaft), etcd for Kubernetes, and others.',
 'You run systems built on consensus: Kafka clusters, Kubernetes, schedulers with high availability. Sizing (3 or 5 nodes) and understanding split brain is part of operating them.',
 'Q: "Why do clusters have an odd number of nodes?"\nAnswer: a majority is needed; 4 nodes tolerate only 1 failure like 3 nodes do, so the extra node adds cost without extra fault tolerance.'],
],
[ // 10
['The Unix philosophy: small programs that do one thing well, connected by a uniform interface (text streams through pipes), with inputs left unchanged.\nThe book shows a log analysis as a pipeline: cat | awk | sort | uniq -c | sort -r | head. sort handles data larger than memory by spilling to disk.',
 'The same principles describe good pipelines: composable steps, immutable inputs, uniform interfaces (files, tables), easy to inspect.',
 'dbt models are small composable SQL steps; Airflow tasks should do one thing; lake zones (bronze/silver/gold) keep inputs immutable so any step can be re-run.',
 'Q: "How do you design a maintainable pipeline?"\nAnswer: small single-purpose steps, immutable inputs, standardized formats between steps, and each step testable and re-runnable on its own.'],
['A MapReduce job reads input files split into blocks; mappers run near the data and emit key/value pairs; the framework partitions, sorts and copies them to reducers (the shuffle); reducers process all values of one key.\nWorkflows chain many jobs; failed tasks are re-run because inputs are immutable and outputs are only committed on success.',
 'Spark generalizes this model: transformations within a stage run like mappers; wide transformations (groupBy, join) need a shuffle, which starts a new stage.',
 'Reading Spark plans: "Exchange" = shuffle. Reducing shuffle volume (filter early, select fewer columns, pre-aggregate) is the main lever for faster jobs.',
 'Q: "What is a shuffle in Spark and why is it expensive?"\nAnswer: redistributing data across executors by key over the network, with disk spills and serialization. Name transformations that cause it.'],
['Reduce-side (sort-merge) join: both datasets are partitioned and sorted by the join key so matching records meet at the same reducer. Works for any size, but requires shuffling both sides.\nHot keys cause skew; skewed join algorithms spread a hot key over several reducers.',
 'This is Spark\'s default join for two large tables (SortMergeJoin).',
 'Join arrivals to trips on trip_id: both large, so a sort-merge join with a shuffle. Check skew on the key, filter NULL keys first, and make sure join key types match.',
 'Q: "How does Spark join two large tables?"\nAnswer: sort-merge join: shuffle both by key, sort, merge. Mention skew handling and when a broadcast join is used instead.'],
['Map-side joins avoid the shuffle. Broadcast hash join: when one side is small, copy it to every mapper and join in memory. Partitioned hash join: both sides already partitioned the same way by the key.\nThey need assumptions about the size or layout of the inputs.',
 'Choosing broadcast vs sort-merge is one of the biggest performance decisions in Spark.',
 'arrivals.join(F.broadcast(routes), "route_id"): routes has 200 rows, so no shuffle of billions of arrivals. Spark broadcasts automatically below spark.sql.autoBroadcastJoinThreshold (10 MB by default).',
 'Q: "When would you force a broadcast join?"\nAnswer: when one side is small enough to fit in executor memory and statistics are wrong. Warn about broadcasting something too large (out-of-memory).'],
['Batch jobs usually produce new datasets, not update a database row by row: search indexes, machine learning features, aggregated tables. Writing the full output to new files and swapping atomically keeps failures safe.\nImmutable inputs + replaceable outputs = human fault tolerance: if code had a bug, fix it and rerun.',
 'Re-runnable, idempotent jobs are the single most important property of a production batch pipeline.',
 'Write each day to its own partition and overwrite that partition on reruns (dynamic partition overwrite, INSERT OVERWRITE, dbt incremental with a unique key). Backfills then become just "rerun for these dates".',
 'Q: "How do you backfill three months of data?"\nAnswer: idempotent partitioned jobs, run per date range (Airflow backfill or parameters), in batches to control load, validate counts per partition, then swap.'],
],
[ // 11
['A log-based message broker (Kafka, Kinesis, Event Hubs) appends messages to partitioned logs on disk. Consumers read sequentially and track their position (offset); messages are not deleted when read, only when retention expires.\nOrdering is per partition; parallelism comes from the number of partitions. Consumers can rewind and replay.',
 'Replay makes logs ideal for data pipelines: reprocess after a bug, add a new consumer that reads history.',
 'Kafka topics for vehicle positions, consumer groups for parallel processing, retention set long enough to replay, monitoring consumer lag. Azure Event Hubs exposes a Kafka-compatible API.',
 'Q: "Kafka vs a traditional queue like RabbitMQ?"\nAnswer: Kafka keeps messages (replayable, ordered per partition, many independent consumers); queues delete messages once acknowledged and distribute them individually.'],
['Change data capture (CDC): observe every change written to a database and stream it to other systems, in the same order. Derived systems (warehouse, search index, cache) stay in sync without querying the source.\nAn initial snapshot is needed, then the stream of changes. Log compaction keeps the latest value per key so a new consumer can rebuild state.',
 'CDC is the standard modern way to replicate operational databases into the lakehouse with low latency and low load on the source.',
 'Debezium → Kafka → Spark or Flink → Delta tables via MERGE; or SQL Server CDC tables read by Azure Data Factory. Handle deletes (tombstones), schema changes and ordering per key.',
 'Q: "How would you replicate a SQL Server database into a data lake?"\nAnswer: initial snapshot, then CDC (built-in CDC or Debezium), apply with MERGE keyed by primary key in order of LSN, handle deletes, monitor lag. You can draw on your SQL Server experience here.'],
['Event sourcing stores every change as an immutable event (e.g. "bus arrived", "trip cancelled") instead of overwriting current state. Current state is derived by replaying events.\nCommands are validated before they become events; once written, events are facts and never change. Corrections are new events.',
 'Keeping history makes auditing, debugging and building new views possible later.',
 'The raw zone of a lake behaves like an event log: append-only facts from which silver and gold tables are derived. Never update raw data; append corrections.',
 'Q: "Why keep raw events instead of just the latest state?"\nAnswer: you can rebuild any view after a bug, answer new questions with history, audit what happened, and replay into new systems.'],
['Event time: when the event happened. Processing time: when the stream processor sees it. They differ because of network delays, offline devices and backlogs.\nWindows (tumbling, hopping, sliding, session) should use event time. Since late events can always arrive, you need a rule for when a window is complete: a watermark, plus a policy for stragglers (drop, or emit corrections).',
 'Using processing time silently puts events in the wrong window and makes results depend on load.',
 'Spark Structured Streaming: withWatermark("event_ts", "10 minutes") + window(...). Bus events arriving late after a tunnel or a reconnect are a realistic case for your transit project.',
 'Q: "How do you handle late-arriving data?"\nAnswer: event-time windows + watermark, decide the allowed lateness from data (measure delay distribution), route very late events to a correction path or batch reconciliation.'],
['Stream-stream join: match events from two streams within a time window (e.g. trip start and trip end). Stream-table join: enrich events with a table, kept up to date via CDC (e.g. add route name). Table-table join: maintain a materialized join of two changelogs.\nJoins need state and time bounds; the result can depend on event order.',
 'Enrichment is one of the most common streaming tasks.',
 'Enrich vehicle positions with static GTFS data (routes, stops) via a broadcast or a CDC-maintained table; join predicted and actual arrivals within a time window.',
 'Q: "How would you enrich a stream with reference data that changes?"\nAnswer: a stream-table join where the table is updated from a changelog/CDC; discuss time-dependence (which version of the reference row applies) and state size.'],
],
[ // 12
['No single tool fits every need, so organizations combine databases, search indexes, caches and warehouses. Keeping them consistent is data integration.\nThe book argues for a clear system of record and derived data updated from a log of changes in a defined order, rather than applications writing to every system (dual writes).',
 'Dual writes lead to inconsistencies when one write fails or writes arrive in different orders.',
 'One source of truth (e.g. raw events or the OLTP database via CDC), with warehouse, search and caches derived from it. Lineage tools document which data comes from where.',
 'Q: "What is wrong with writing to the database and the search index from the application?"\nAnswer: no atomicity across the two, possible different order of writes, and drift. Prefer deriving the index from the database changelog.'],
['Batch and stream processing are converging. The lambda architecture ran both in parallel (batch for correctness, stream for speed) but meant writing the logic twice.\nThe kappa idea: a single stream processing system that can also reprocess history by replaying the log. Modern engines (Spark, Flink, Beam) run the same code in batch or streaming mode.',
 'You design one pipeline that serves real-time dashboards and historical reports.',
 'Spark Structured Streaming with Delta tables; the same transformation code used for the live stream and for backfills; Databricks or Azure Fabric unify both.',
 'Q: "Lambda vs kappa architecture?"\nAnswer: lambda = separate batch and speed layers (duplicate logic); kappa = one streaming pipeline with replay. Say what you would choose and why for the transit project.'],
['"Unbundling the database": a database internally has indexes, materialized views and replication logs. Across an organization, the same functions are provided by separate tools connected by logs: Kafka as the log, stream processors maintaining derived views, warehouses and indexes as materialized views.',
 'This view explains the modern data stack as one big distributed database.',
 'Kafka + Spark/Flink + Delta/Iceberg + dbt + warehouse: each piece plays the role of a component inside a database (log, index maintenance, materialized views).',
 'Q: "Explain the modern data stack in terms of database concepts."\nAnswer: ingestion log = replication log; transformations = materialized views; warehouse = storage engine for analytics; orchestration = scheduler.'],
['Design applications around dataflow: derived state is a function of inputs, updated when inputs change, like a spreadsheet recalculating. Reads can also be treated as events.\nPrecompute what is read often (write-time work) and compute rarely used things on demand (read-time work).',
 'Clear dataflow makes systems easier to reason about, test and rebuild.',
 'Model pipelines as DAGs of pure transformations (dbt, Spark) from raw to marts; decide which aggregates to materialize vs compute on query, based on how often they are read.',
 'Q: "When do you materialize a table vs use a view?"\nAnswer: materialize when it is read often or expensive to compute; use a view when it is cheap, rarely read, or must always reflect the latest data.'],
['Correctness end to end: each component may claim exactly-once, but duplicates can still appear between them. Use end-to-end idempotency (request ids carried from the source to the final write) and enforce constraints where data lands.\nTrust, but verify: continuously audit data (counts, checksums, reconciliations) because hardware, software and humans make mistakes.',
 'Data quality is the part of data engineering that builds or destroys trust in the team.',
 'Unique keys and MERGE on business keys, dbt tests (unique, not_null, relationships), reconciliation of row counts between source and warehouse, freshness checks, anomaly alerts on volumes.',
 'Q: "How do you know your pipeline\'s data is correct?"\nAnswer: tests at each layer, reconciliation with the source, idempotent keys to prevent duplicates, monitoring freshness/volume/distribution, and clear ownership of alerts.'],
]];
    const EX6 = [
['Evolvability (also called extensibility or plasticity): how easily you can change the system when requirements change. Agile practices like refactoring and TDD help at code level; the book applies the idea to whole data systems.\nSimple, well-abstracted systems are easier to change than tangled ones.',
 'Requirements always change: new data sources, new metrics, new regulations. A pipeline that is hard to change slows down the whole data team.',
 'Version-controlled SQL and DAGs, modular dbt models, configuration-driven ingestion (add a source with a config file instead of new code), schema evolution in lake tables.',
 'Q: "A stakeholder wants a new metric added to an existing mart. How do you do it safely?"\nAnswer: add it in a separate model or column, test it, backfill history, document it, and avoid breaking existing consumers (additive change).'],
['Graph models represent data as vertices (things) and edges (relationships): social networks, road or metro networks, fraud rings. Property graphs (Neo4j, queried with Cypher) and triple stores (RDF, SPARQL) are the two main styles.\nGraph queries make variable-length paths natural ("everything reachable within 3 hops"), which in SQL requires recursive CTEs.',
 'When most of your queries follow relationships of unknown depth, a graph model is simpler than many joins.',
 'Transit networks are graphs: stations and connections. In a warehouse you can still query them with WITH RECURSIVE; data lineage tools also store pipelines as graphs.',
 'Q: "When would you use a graph database?"\nAnswer: highly connected data with many-to-many relationships and path queries (recommendations, fraud, networks). Otherwise relational + recursive CTEs is usually enough.'],
['Column-oriented storage keeps all values of one column together instead of all values of one row. A query that needs 3 of 100 columns reads only those 3.\nColumns compress very well (similar values, run-length and bitmap encoding), and sorting rows by a common filter column improves both compression and data skipping. Vectorized execution processes batches of column values efficiently.',
 'This is why analytic engines can scan billions of rows in seconds, and why SELECT * is costly in a warehouse.',
 'Parquet in the lake; Snowflake, BigQuery, Redshift, Synapse and Databricks are columnar. Select only needed columns, sort or cluster by frequent filters (date, route_id), avoid many tiny files.',
 'Q: "Why is Parquet better than CSV for analytics?"\nAnswer: columnar reads, compression, types stored in the file, statistics for skipping row groups, and splittable files for parallel reading.'],
['Message-passing dataflow: data flows between processes through RPC/REST calls or through message brokers. REST and RPC are request/response; a broker decouples sender and receiver: it buffers messages, redelivers after crashes, and lets one message go to many consumers.\nBoth directions need compatible encodings, because senders and receivers are deployed separately.',
 'Most data you ingest arrives through APIs or message brokers, so their behavior (rate limits, retries, redelivery) shapes your pipeline.',
 'Pull from REST APIs with pagination and rate limiting; consume from Kafka or Event Hubs with consumer groups; handle redelivered (duplicate) messages idempotently.',
 'Q: "Why put a message broker between a producer and your pipeline?"\nAnswer: buffering when the consumer is slow or down, replay, several independent consumers, and decoupled deployments.'],
['Leaderless replication (Dynamo-style: Cassandra, Riak, original DynamoDB): the client writes to several replicas and reads from several. With n replicas, w write confirmations and r read responses, w + r > n ensures a read overlaps the latest write (quorum).\nStale replicas are repaired on read (read repair) or in the background (anti-entropy).',
 'Very high availability for writes, at the cost of weaker consistency and more complex conflict handling.',
 'You may extract from Cassandra or DynamoDB tables; expect eventual consistency, use the right read consistency level, and design keys for your access pattern.',
 'Q: "What does w + r > n mean?"\nAnswer: the set of nodes that acknowledged the write and the set you read from must overlap, so at least one read response has the latest value.'],
['Parallel query execution: analytic engines (MPP warehouses, Spark) split one big query into stages and tasks that run on many nodes at once, each over a partition of the data, then combine results.\nPartitioning determines how much data each task reads and how much must be shuffled between stages.',
 'This is how warehouses and Spark answer queries over terabytes in seconds or minutes.',
 'Spark: number of shuffle partitions (spark.sql.shuffle.partitions, AQE coalescing), file sizes, and partition pruning decide parallelism. Synapse dedicated pools and Redshift use distribution keys for the same purpose.',
 'Q: "Your Spark job has 2,000 tiny tasks. What is wrong?"\nAnswer: too many small files or too many shuffle partitions; compact files, tune or let AQE coalesce partitions.'],
['Serializability is the strongest isolation: the result is as if transactions ran one at a time. Three implementations:\nactual serial execution (one thread, short transactions, e.g. VoltDB, Redis);\ntwo-phase locking (readers and writers block each other; classic, slower);\nserializable snapshot isolation (SSI, PostgreSQL SERIALIZABLE): optimistic, aborts transactions that would conflict.',
 'It prevents all race conditions (lost updates, write skew, phantoms) at the cost of performance and retries.',
 'Rarely needed for bulk loads, but useful for control tables (job registry, watermarks) and small critical updates. Application code must retry aborted transactions.',
 'Q: "Optimistic vs pessimistic concurrency control?"\nAnswer: pessimistic locks first (2PL, blocks), optimistic lets transactions run and aborts on conflict (SSI). Optimistic wins when conflicts are rare.'],
['Byzantine faults: nodes that lie, send corrupted or malicious messages. Byzantine fault-tolerant protocols exist (used in blockchains, aerospace), but are expensive. Most data systems assume nodes are honest but may crash or be slow.\nStill, basic protections against accidental corruption help: checksums, input validation, sanity checks.',
 'You will not implement Byzantine protocols, but you will receive wrong data from systems that "lie" by accident.',
 'Validate inputs: schema checks, value ranges (a bus delay of 9 hours is suspicious), checksums on file transfers, rejecting malformed records into a quarantine table.',
 'Q: "How do you protect your pipeline from bad source data?"\nAnswer: validation at ingestion, quarantine of bad records, alerts on rule violations, and never letting unvalidated data reach the marts.'],
['Coordination services (ZooKeeper, etcd, Consul) implement consensus and offer small, highly reliable building blocks: linearizable key-value storage, locks with leases, fencing tokens (zxid), membership and change notifications.\nApplications use them for leader election, service discovery and assigning partitions to workers.',
 'They are the reason many distributed systems can safely have exactly one active leader.',
 'Older Kafka used ZooKeeper (now KRaft), Kubernetes uses etcd, HBase and many Hadoop tools use ZooKeeper. In your own pipelines, a database unique constraint or a managed lock often plays the same role.',
 'Q: "How would you make sure only one instance of a job runs at a time?"\nAnswer: a lock with a lease from a coordination service or a database (unique row, advisory lock), plus fencing or idempotent writes in case of pauses.'],
['MapReduce writes every intermediate result to the distributed file system between jobs (materialization). This makes failure recovery simple but slow.\nDataflow engines (Spark, Flink, Tez) treat a whole workflow as one graph of operators, keep intermediate data in memory or local disk, and recompute lost partitions from lineage.',
 'This is why Spark replaced MapReduce: much faster multi-step jobs.',
 'In Spark, cache() or persist() a DataFrame reused several times; checkpoint long lineages; write intermediate results to tables only when other jobs or debugging need them.',
 'Q: "When do you cache a DataFrame?"\nAnswer: when it is reused by several actions and is expensive to recompute; unpersist afterwards. Caching everything wastes memory.'],
['Stream processors must recover from crashes without losing or duplicating results. Techniques: microbatching (Spark Streaming), checkpointing state and input positions (Flink, Spark), atomic commits of output + offsets (Kafka transactions), and idempotent writes.\nThe goal is "exactly-once" effect: every input affects the result exactly once, even if processed twice.',
 'Without it, a restart after a crash produces duplicates or gaps in real-time tables.',
 'Spark Structured Streaming: checkpointLocation on durable storage, an idempotent or transactional sink (Delta), never deleting the checkpoint casually. Kafka: enable.idempotence and transactions.',
 'Q: "What does exactly-once mean in streaming?"\nAnswer: not that a message is delivered once, but that its effect on the output happens once: checkpoints + replay + idempotent or transactional sinks.'],
['Trust, but verify: assume that bugs, hardware faults and human errors will corrupt some data, and build continuous checks rather than trusting each component\'s claims.\nAuditing means checking integrity end to end: recomputing from the source, comparing totals, verifying checksums, and keeping immutable history so problems can be investigated.',
 'Teams that detect data problems before their users do are the teams that get trusted.',
 'Reconciliation jobs (row counts and sums source vs warehouse), dbt tests and source freshness, anomaly detection on daily volumes, data observability tools (Monte Carlo, Elementary), and alert runbooks.',
 'Q: "A dashboard number looks wrong. How do you investigate?"\nAnswer: check freshness and job status, compare with the source, trace lineage upstream layer by layer, check recent code or schema changes, then fix, backfill and add a test that would have caught it.']
];
    const lesson = sec === 5 ? EX6[ch] : BL[ch][sec];
    const labels = ['Explain', 'Why it matters', 'In a pipeline', 'Interview angle'];
    const tabs = labels.map((label, i) => ({
      label, pick: () => this.setState({ tab: i }),
      style: 'min-height: 44px; padding: 0 14px; border: 0; background: transparent; font-size: 14px; font-weight: 600; color: ' + (i === tab ? '#4F46E5' : '#6B7280') + '; box-shadow: ' + (i === tab ? 'inset 0 -2px 0 #4F46E5' : 'none')
    }));
    const hasLesson = !!lesson;
    return {
      chHref: 'Challenge.dc.html#ch=' + (this.state.ch + 1),
      applyLabel: 'Apply it: chapter ' + (this.state.ch + 1) + ' challenges →',
      fig, figCode: this.hl(fig.code, fig.lang),
      hasBars: fig.bars.length > 0, hasStrip: !!fig.strip, strip: fig.strip || { title: '', cols: [], marks: [], note: '' }, hasNodes: fig.nodes.length > 0, hasTimeline: fig.timeline.length > 0,
      chapters, sections, tabs,
      ch: { n: String(ch + 1), title: cur[0], part: cur[1], why: cur[3] },
      concept: { name: cur[4][sec][0] },
      hasLesson, noLesson: !hasLesson, tabText: lesson ? lesson[tab] : ''
    };
  }
}
