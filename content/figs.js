// FIG(ch, f, up) -> figure model. f: this chapter's figure state, up(obj): merge into it.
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
module.exports = FIG;
