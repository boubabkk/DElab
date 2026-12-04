import DCLogic from '../lib/dclogic.js';
export default class Component extends DCLogic {
  constructor(props) {
    super(props);
    this.state = { c: 0, sel: {}, ran: false, pick: null, solved: {} };
    try { const d = JSON.parse(localStorage.getItem('delab-challenges') || '{}'); if (d && typeof d === 'object') this.state.solved = d; } catch (e) {}
    try {
      const m = /[?#&]ch=(\d+)/.exec(this.props.query || '');
      if (m) { const i = this.data().findIndex((x) => x.ch === +m[1]); if (i >= 0) this.state.c = i; }
    } catch (e) {}
  }
  data() {
    if (!this._d) {
      this._d = [
  { ch: 1, chName: 'Reliable, Scalable, Maintainable', title: 'The dashboard shows the wrong delays', concept: 'Percentiles · duplicates', level: 'Medium',
    story: 'The feed sends some arrivals twice after retries, and the dashboard must show the median delay per route and hour. The mart query is unfinished.',
    files: [['collector.py', 1], ['load_arrivals.sql', 1], ['mart_delays.sql', 0], ['dashboard.py', 1]], file: 'mart_delays.sql', lang: 'sql',
    sample: { name: 'stop_arrivals', cols: ['trip', 'stop', 'route', 'scheduled', 'actual', 'feed_ts'], rows: [['T1', 'S1', '24', '08:00', '08:04', '08:04:30'], ['T1', 'S1', '24', '08:00', '08:04', '08:05:00'], ['T2', 'S1', '24', '08:10', '08:12', '08:12:30'], ['T3', 'S1', '24', '08:20', '08:30', '08:30:30'], ['T4', 'S7', '139', '08:05', '08:06', '08:06:30']], hl: 1, note: 'The red row is the same arrival sent again after a retry.' },
    expected: { cols: ['route_id', 'hour', 'median_delay_min'], rows: [['24', '08:00', '4.0'], ['139', '08:00', '1.0']] },
    code: `WITH latest AS (
  SELECT *,
    ROW_NUMBER() OVER (
      PARTITION BY [[b1]]
      ORDER BY [[b2]]
    ) AS rn
  FROM stop_arrivals
)
SELECT route_id,
       DATE_TRUNC('hour', scheduled_at) AS hour,
       [[b3]] AS median_delay_min
FROM (
  SELECT *, EXTRACT(EPOCH FROM actual_at - scheduled_at) / 60 AS delay_min
  FROM latest WHERE [[b4]]
) d
GROUP BY route_id, hour;`,
    blanks: { b1: ['trip_id, stop_id', 'route_id', 'feed_ts', 'trip_id'], b2: ['feed_ts DESC', 'feed_ts ASC', 'route_id', 'actual_at ASC'], b3: ['PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY delay_min)', 'AVG(delay_min)', 'MEDIAN(delay_min)', 'MAX(delay_min)'], b4: ['rn = 1', 'rn > 1', 'rn <= 2', 'rn IS NOT NULL'] },
    tests: [['One row per real arrival', ['b1', 'b4'], 'Which columns identify one arrival? Keep only row number 1 of each group.'], ['Keeps the most recent version', ['b2'], 'Number 1 should be the latest snapshot from the feed.'], ['Route 24 median is 4.0', ['b3'], 'An average is pulled up by the 10-minute delay, and PostgreSQL has no MEDIAN(). Use the 50th-percentile aggregate.']],
    mcq: ['Without deduplication, what would AVG return for route 24?', ['5.0 min', '5.33 min', '4.0 min', '10.0 min'], 0, 'The duplicate counts the 4-minute delay twice: (4 + 4 + 2 + 10) / 4 = 5.0. Retries plus at-least-once delivery quietly inflate metrics, so the pipeline must be idempotent.'] },

  { ch: 1, chName: 'Reliable, Scalable, Maintainable', title: 'Alert on slow API responses', concept: 'p95 latency · SLO', level: 'Easy',
    story: 'The dashboard API has a service level objective: 95% of requests answer in 300 ms or less. Every minute a job reads the last 20 response times and must alert when the p95 breaks the objective.',
    files: [['api.py', 1], ['slo_check.py', 0], ['alerts.py', 1]], file: 'slo_check.py', lang: 'py',
    sample: { name: 'last 20 response times (ms)', cols: ['values'], rows: [['80 90 95 100 110 120 120 130 140 150'], ['160 170 180 190 200 210 240 280 900 1500']], note: 'Two very slow requests at the end of the sorted list.' },
    code: `import math

SLO_MS = 300

def p95(latencies):
    values = [[b1]]
    n = len(values)
    idx = [[b2]]   # nearest-rank method
    return values[idx]

def check(latencies):
    value = p95(latencies)
    if value [[b3]] SLO_MS:
        alert(f"p95 is {value} ms, objective is {SLO_MS} ms")`,
    blanks: { b1: ['sorted(latencies)', 'set(latencies)', 'latencies', 'reversed(latencies)'], b2: ['math.ceil(0.95 * n) - 1', 'int(0.95 * n)', 'n // 2', 'n - 1'], b3: ['>', '<', '==', '<='] },
    tests: [['Values sorted before picking a rank', ['b1'], 'A percentile is a position in the sorted list. set() also removes repeated values.'], ['p95 of the 20 samples is 900 ms', ['b2'], 'Nearest rank: the ceil(0.95 × 20) = 19th value, which is index 18.'], ['Alerts only when the objective is broken', ['b3'], 'Alert when p95 is above 300 ms.']],
    mcq: ['The mean of these 20 values is 258 ms. Why alert on p95 instead?', ['The mean is harder to compute', 'The mean hides the slow tail that real users feel', 'p95 is always lower than the mean', 'Percentiles need less memory'], 1, 'DDIA ch. 1: the mean says nothing about how many users had a bad experience. Tail latencies (p95, p99) show the slowest requests, often from the most active users.'] },

  { ch: 2, chName: 'Data Models and Query Languages', title: 'List the stops of route 24', concept: 'Relational joins · normalization', level: 'Easy',
    story: 'GTFS static data is loaded into normalized tables: routes, stops, and route_stops (which stop comes in which position on which route). The route page needs the ordered list of stops.',
    files: [['load_gtfs.py', 1], ['route_stops.sql', 0], ['route_page.py', 1]], file: 'route_stops.sql', lang: 'sql',
    sample: { name: 'route_stops', cols: ['route_id', 'stop_id', 'stop_sequence'], rows: [['24', 'S12', '1'], ['24', 'S40', '2'], ['24', 'S07', '3']] },
    code: `SELECT r.route_short_name,
       rs.stop_sequence,
       s.stop_name
FROM routes r
JOIN route_stops rs ON [[b1]]
JOIN stops s        ON [[b2]]
WHERE r.route_short_name = '24'
ORDER BY [[b3]];`,
    blanks: { b1: ['rs.route_id = r.route_id', 'rs.stop_id = r.route_id', 'rs.stop_sequence = r.route_id', 'rs.route_id = s.stop_id'], b2: ['s.stop_id = rs.stop_id', 's.stop_id = r.route_id', 's.stop_name = rs.stop_id', 's.stop_id = rs.route_id'], b3: ['rs.stop_sequence', 's.stop_name', 's.stop_id', 'r.route_id'] },
    tests: [['Route matched to its stop list', ['b1'], 'route_stops points to routes through route_id.'], ['Stop names found', ['b2'], 'route_stops points to stops through stop_id.'], ['Stops in travel order', ['b3'], 'Alphabetical order is not the order the bus drives.']],
    mcq: ['A stop is renamed. In a document model that copies the stop name into every route document, what must happen?', ['Nothing, documents update themselves', 'Every route document that contains that stop must be updated', 'Only the first route is updated', 'The document database refuses the change'], 1, 'Many-to-one data (many routes share one stop) is where the relational model shines: the name lives in one row, and joins look it up. Copies need many updates and can drift apart.'] },

  { ch: 2, chName: 'Data Models and Query Languages', title: 'Stations reachable in two hops', concept: 'Graph data · recursive query', level: 'Hard',
    story: 'Metro links between stations form a graph. A trip planner feature needs every station reachable from Berri-UQAM in at most 2 hops.',
    files: [['links.csv', 1], ['reachable.sql', 0]], file: 'reachable.sql', lang: 'sql',
    sample: { name: 'links', cols: ['from_station', 'to_station'], rows: [['Berri-UQAM', 'Saint-Laurent'], ['Saint-Laurent', 'Place-des-Arts'], ['Berri-UQAM', 'Sherbrooke'], ['Sherbrooke', 'Mont-Royal']] },
    code: `WITH RECURSIVE reach AS (
  SELECT 'Berri-UQAM' AS station, 0 AS hops
  [[b1]]
  SELECT l.to_station, r.hops + 1
  FROM reach r
  JOIN links l ON [[b2]]
  WHERE [[b3]]
)
SELECT DISTINCT station FROM reach;`,
    blanks: { b1: ['UNION ALL', 'JOIN', 'INTERSECT', 'EXCEPT'], b2: ['l.from_station = r.station', 'l.to_station = r.station', 'l.from_station = l.to_station', 'r.hops = 0'], b3: ['r.hops < 2', 'r.hops <= 2', 'r.hops > 0', 'l.to_station IS NULL'] },
    tests: [['Anchor and recursive step combined', ['b1'], 'A recursive CTE is: anchor query, UNION ALL, recursive query.'], ['Follows links forward', ['b2'], 'Join the links that start at the station you reached.'], ['Stops after 2 hops', ['b3'], 'The new row has hops + 1, so the current row must have hops below 2.']],
    mcq: ['Why does DDIA show graph models (property graphs, Cypher) for this kind of query?', ['SQL cannot store graphs', 'Variable-length paths are natural in graph queries, but awkward in SQL', 'Graph databases are always faster', 'Joins are forbidden in graphs'], 1, 'In Cypher, "up to 2 hops" is one pattern like -[:LINK*1..2]->. SQL can do it, but only with a recursive CTE like this one.'] },

  { ch: 3, chName: 'Storage and Retrieval', title: 'Make the route report fast', concept: 'B-tree index · sargable filters', level: 'Medium',
    story: 'The monthly route report scans 400 million arrivals and takes 3 minutes. It always filters on one route and a date range.',
    files: [['stop_arrivals', 1], ['index.sql', 0], ['route_report.sql', 0]], file: 'index.sql + route_report.sql', lang: 'sql',
    code: `CREATE INDEX ix_arrivals_route_time
  ON stop_arrivals [[b3]] ([[b1]]);

SELECT COUNT(*), AVG(delay_min)
FROM stop_arrivals
WHERE route_id = '24'
  AND [[b2]];`,
    blanks: { b1: ['route_id, scheduled_at', 'scheduled_at, route_id', 'actual_at', 'delay_min'], b2: ["scheduled_at >= '2026-11-01' AND scheduled_at < '2026-12-01'", "DATE_TRUNC('month', scheduled_at) = '2026-11-01'", "TO_CHAR(scheduled_at, 'YYYY-MM') = '2026-11'", "scheduled_at::text LIKE '2026-11%'"], b3: ['USING btree', 'USING hash', 'USING gin'] },
    tests: [['Equality column first, range column second', ['b1'], 'With route first, all of route 24 is together in the index and the date range is one contiguous slice.'], ['Filter can use the index', ['b2'], 'Wrapping the column in a function hides it from the index. Compare the raw column with a range.'], ['Index type supports ranges', ['b3'], 'A hash index only answers equality. Ranges need the sorted B-tree.']],
    mcq: ['What do indexes cost?', ['Nothing', 'Slower writes and more storage, because every insert updates each index', 'Slower reads', 'They lock the table'], 1, 'DDIA ch. 3: an index speeds up reads but every write must update it too. That is why databases do not index everything by default.'] },

  { ch: 3, chName: 'Storage and Retrieval', title: 'Write arrivals as Parquet', concept: 'Column storage · partitioning', level: 'Easy',
    story: 'Analysts compute average delays over billions of rows but read only 2 of the 30 columns. The daily export to the lake still writes CSV.',
    files: [['export_day.py', 0], ['lake/arrivals/', 1]], file: 'export_day.py', lang: 'py',
    code: `import pandas as pd

def export(df: pd.DataFrame, path: str):
    df.[[b1]](
        path,
        partition_cols=[[[b2]]],
    )

def avg_delay(path: str) -> float:
    df = pd.read_parquet(path, columns=[[b3]])
    return df.groupby("route_id")["delay_min"].mean()`,
    blanks: { b1: ['to_parquet', 'to_csv', 'to_json', 'to_pickle'], b2: ['"service_date"', '"trip_id"', '"actual_at"', '"delay_min"'], b3: ['["route_id", "delay_min"]', 'None', '["*"]', '["trip_id"]'] },
    tests: [['Columnar format', ['b1'], 'Parquet stores each column separately and compresses it.'], ['Partitions match how data is queried', ['b2'], 'trip_id or a timestamp would create millions of tiny folders. Partition by day.'], ['Reads only the needed columns', ['b3'], 'Ask for the 2 columns the calculation uses.']],
    mcq: ['Why is a column store faster for AVG(delay_min) over a billion rows?', ['It keeps rows in memory', 'It reads only the delay column, which also compresses very well', 'It sorts rows by delay', 'It skips NULL rows'], 1, 'DDIA ch. 3: analytic queries touch few columns but many rows. Reading one compressed column instead of whole rows cuts the disk reads dramatically.'] },

  { ch: 4, chName: 'Encoding and Evolution', title: 'Add occupancy to the vehicle schema', concept: 'Backward and forward compatibility', level: 'Medium',
    story: 'The STM now sends crowding levels. The producer adds an occupancy field to the Avro schema, but old consumers keep running for a few weeks, and old files must stay readable.',
    files: [['vehicle.avsc', 0], ['consumer.py', 0]], file: 'vehicle.avsc + consumer.py', lang: 'py',
    code: `# vehicle.avsc (new field)
{"name": "occupancy",
 "type": [[b1]],
 "default": [[b2]]}

# consumer.py
def handle(msg: dict):
    occupancy = [[b3]]
    save(msg["trip_id"], occupancy)`,
    blanks: { b1: ['["null", "string"]', '"string"', '"int"', '["string"]'], b2: ['null', '"FULL"', '0', 'false'], b3: ['msg.get("occupancy")', 'msg["occupancy"]', 'msg.occupancy', 'msg[3]'] },
    tests: [['New readers can read old records', ['b1', 'b2'], 'Old records have no occupancy. The reader fills it from the default, so the type must allow null and the default must be null.'], ['Code survives a missing field', ['b3'], 'Old messages do not contain the key. Indexing it raises KeyError.']],
    mcq: ['You add a field with no default. Which compatibility breaks?', ['Forward: old readers cannot read new data', 'Backward: new readers cannot read old data', 'Neither', 'Both'], 1, 'Backward compatibility means new code reads old data. Old data lacks the field and there is no default to fill it, so decoding fails.'] },

  { ch: 4, chName: 'Encoding and Evolution', title: 'Change the GTFS-realtime message safely', concept: 'Protocol Buffers field tags', level: 'Medium',
    story: 'GTFS-realtime is encoded with Protocol Buffers. The team adds a speed field and removes the unused label field (tag 5). Old and new services read each other\'s messages.',
    files: [['vehicle.proto', 0]], file: 'vehicle.proto', lang: 'proto',
    code: `message VehiclePosition {
  string trip_id   = 1;
  float  latitude  = 2;
  float  longitude = 3;
  int64  timestamp = 4;
  [[b2]]
  optional float speed = [[b1]];
}`,
    blanks: { b1: ['6', '5', '2', '1'], b2: ['reserved 5;', '// label removed, tag 5 free', 'string label = 5;', 'reserved "trip_id";']},
    tests: [['New field uses a new tag', ['b1'], 'Tags are what is written in the bytes. Reusing 5 makes old label bytes decode as speed.'], ['Removed tag can never be reused', ['b2'], 'reserved makes the compiler reject any future field with tag 5.']],
    mcq: ['Why can you rename a field but not change its tag number?', ['Names are encoded, tags are not', 'Only tag numbers are written in the encoded bytes', 'Renaming also breaks compatibility', 'Tags are sorted alphabetically'], 1, 'DDIA ch. 4: the binary encoding stores the tag, not the name. Code uses names; the bytes only know numbers.'] },

  { ch: 5, chName: 'Replication', title: 'I saved my alert but it disappeared', concept: 'Read-your-writes', level: 'Medium',
    story: 'Users save delay alerts, then the page reloads from a read replica that lags a few seconds behind. Their new alert seems missing.',
    files: [['db.py', 0], ['alerts_page.py', 1]], file: 'db.py', lang: 'py',
    code: `RECENT_WRITE_SECONDS = 60

def connection_for(user, purpose):
    if purpose == "write":
        return [[b1]]
    if seconds_since_last_write(user) < [[b3]]:
        return [[b2]]
    return replica`,
    blanks: { b1: ['primary', 'replica', 'random.choice([primary, replica])', 'cache'], b2: ['primary', 'replica', 'cache', 'None'], b3: ['RECENT_WRITE_SECONDS', '0', 'None', '-1'] },
    tests: [['Writes go to the leader', ['b1'], 'Replicas are read-only copies.'], ['Your own recent writes are visible', ['b2', 'b3'], 'For a short time after writing, read that user\'s data from the leader.']],
    mcq: ['What is this guarantee called in DDIA?', ['Monotonic reads', 'Read-after-write (read-your-writes) consistency', 'Linearizability', 'Eventual consistency'], 1, 'Read-after-write: users always see their own updates. Others may still see stale data briefly, which is fine.'] },

  { ch: 5, chName: 'Replication', title: 'Watch the replica lag', concept: 'Asynchronous replication', level: 'Medium',
    story: 'The dashboard reads from a PostgreSQL replica. The team wants an alert when the replica falls more than 30 seconds behind the primary.',
    files: [['lag_check.sql', 0], ['monitor.py', 1]], file: 'lag_check.sql (runs on the replica)', lang: 'sql',
    code: `SELECT [[b1]] AS lag,
       [[b1]] [[b2]] AS too_far_behind;`,
    blanks: { b1: ['now() - pg_last_xact_replay_timestamp()', 'pg_last_xact_replay_timestamp() - now()', 'now()', 'COUNT(*)'], b2: ["> INTERVAL '30 seconds'", "< INTERVAL '30 seconds'", '> 30', "= INTERVAL '30 seconds'"]},
    tests: [['Lag measured as a positive duration', ['b1'], 'The last replayed commit is in the past: now minus that time.'], ['Alerts above 30 seconds', ['b2'], 'Compare an interval with an interval.']],
    mcq: ['The primary crashes with asynchronous replication. What can be lost?', ['Nothing', 'Writes the primary confirmed but had not yet sent to the replica', 'Only reads', 'The whole replica'], 1, 'DDIA ch. 5: async replication confirms writes before replicas have them. If the leader dies, a promoted follower may miss the last writes.'] },

  { ch: 6, chName: 'Partitioning', title: 'Choose the Kafka message key', concept: 'Partition keys · hot spots', level: 'Medium',
    story: 'Vehicle positions go to a Kafka topic with 12 partitions. Positions of one vehicle must stay in order, and the load must spread across partitions.',
    files: [['producer.py', 0]], file: 'producer.py', lang: 'py',
    code: `for v in feed.entity:
    producer.send(
        "vehicle-positions",
        key=[[b1]],
        value=v.SerializeToString(),
    )

# consumer group size
CONSUMERS = [[b2]]`,
    blanks: { b1: ['v.vehicle.vehicle.id.encode()', 'str(date.today()).encode()', 'None', 'b"stm"'], b2: ['12', '24', '1', '100'] },
    tests: [['Order kept per vehicle, load spread', ['b1'], 'Same key → same partition → ordered. Today\'s date or a constant puts everything in one partition; no key loses per-vehicle order.'], ['Every consumer gets work', ['b2'], 'One partition goes to at most one consumer in a group, so more than 12 consumers sit idle.']],
    mcq: ['What happens if the key is today\'s date?', ['Load spreads evenly', 'All of today\'s messages go to one partition: a hot spot', 'Kafka rejects the key', 'Messages are lost'], 1, 'DDIA ch. 6: a key that concentrates current traffic (like a timestamp) creates a hot partition while the others sit idle.'] },

  { ch: 6, chName: 'Partitioning', title: 'Partition the arrivals table by month', concept: 'Range partitioning · pruning', level: 'Hard',
    story: 'stop_arrivals grows by 30 million rows a month. Queries ask for a month at a time, and data older than 2 years must be dropped quickly.',
    files: [['partitions.sql', 0]], file: 'partitions.sql', lang: 'sql',
    code: `CREATE TABLE stop_arrivals (
  trip_id text, stop_id text, route_id text,
  scheduled_at timestamp, actual_at timestamp
) PARTITION BY [[b1]] (scheduled_at);

CREATE TABLE stop_arrivals_2026_11
  PARTITION OF stop_arrivals
  FOR VALUES FROM ('2026-11-01') TO ([[b2]]);

-- delete November 2024 instantly
[[b3]];`,
    blanks: { b1: ['RANGE', 'HASH', 'LIST', 'KEY'], b2: ["'2026-12-01'", "'2026-11-30'", "'2026-11-30 23:59:59'", "'2027-01-01'"], b3: ['DROP TABLE stop_arrivals_2024_11', "DELETE FROM stop_arrivals WHERE scheduled_at < '2024-12-01'", 'TRUNCATE stop_arrivals', 'VACUUM stop_arrivals'] },
    tests: [['Time ranges map to partitions', ['b1'], 'Months are ranges of a timestamp.'], ['No gap between partitions', ['b2'], 'The upper bound is exclusive: TO the first day of the next month.'], ['Old data removed without scanning', ['b3'], 'Dropping a whole partition is instant; DELETE rewrites millions of rows.']],
    mcq: ['WHERE scheduled_at >= \'2026-11-01\' AND scheduled_at < \'2026-12-01\'. How many partitions are read?', ['All of them', 'Only November 2026, thanks to partition pruning', 'November and December', 'None, it uses an index'], 1, 'The planner compares the filter with the partition bounds and skips every other partition.'] },

  { ch: 7, chName: 'Transactions', title: 'Reload a day without a blank dashboard', concept: 'Atomicity', level: 'Easy',
    story: 'The daily job deletes yesterday\'s mart rows and inserts new ones. Once it crashed in between and the dashboard showed zero trips for a day.',
    files: [['reload_day.py', 0]], file: 'reload_day.py', lang: 'py',
    code: `def reload_day(conn, day):
    cur = conn.cursor()
    try:
        cur.execute("[[b1]]")
        cur.execute("DELETE FROM mart_delays WHERE service_date = %s", (day,))
        cur.execute("INSERT INTO mart_delays SELECT ... WHERE service_date = %s", (day,))
        [[b2]]
    except Exception:
        [[b3]]
        raise`,
    blanks: { b1: ['BEGIN', 'COMMIT', 'LOCK', 'SAVEPOINT'], b2: ['conn.commit()', 'conn.rollback()', 'pass', 'cur.close()'], b3: ['conn.rollback()', 'conn.commit()', 'pass', 'print("error")'] },
    tests: [['Delete and insert in one transaction', ['b1', 'b2'], 'Start a transaction, then commit only after both statements succeed.'], ['A failure leaves the old data', ['b3'], 'On error, undo everything since BEGIN.']],
    mcq: ['Which letter of ACID prevents the "zero trips" day?', ['A: atomicity', 'C: consistency', 'I: isolation', 'D: durability'], 0, 'Atomicity: all of the transaction happens, or none of it. The delete is undone if the insert fails.'] },

  { ch: 7, chName: 'Transactions', title: 'Two workers count late buses', concept: 'Lost updates', level: 'Medium',
    story: 'Two workers update the late-bus counter at the same time. Each reads 10 and writes 11, so one increment disappears.',
    files: [['count_late.py', 0]], file: 'count_late.py', lang: 'py',
    code: `# Option A: one atomic statement
cur.execute(
    "UPDATE route_stats SET late_count = [[b1]] WHERE route_id = %s",
    (route_id,))

# Option B: read, then write, holding a lock
cur.execute(
    "SELECT late_count FROM route_stats WHERE route_id = %s [[b2]]",
    (route_id,))`,
    blanks: { b1: ['late_count + 1', '%s', '11', 'MAX(late_count) + 1'], b2: ['FOR UPDATE', 'LIMIT 1', 'ORDER BY 1', 'NOWAIT ONLY'] },
    tests: [['Increment computed inside the database', ['b1'], 'Let the database add 1 to the current value, not to a value you read earlier.'], ['Row locked between read and write', ['b2'], 'SELECT … FOR UPDATE makes the second worker wait.']],
    mcq: ['What is this anomaly called?', ['Dirty read', 'Lost update', 'Phantom', 'Write skew'], 1, 'DDIA ch. 7: two read-modify-write cycles run at once and one overwrites the other. Fix with atomic operations, explicit locks, or compare-and-set.'] },

  { ch: 8, chName: 'The Trouble with Distributed Systems', title: 'Retry the feed politely', concept: 'Timeouts · backoff · jitter', level: 'Medium',
    story: 'The STM API sometimes hangs or returns 503. The collector must not wait forever, and 50 collectors must not retry at the same instant.',
    files: [['collector.py', 0]], file: 'collector.py', lang: 'py',
    code: `import random, time, requests

def fetch(url, attempts=5, base=1.0):
    for attempt in range(attempts):
        try:
            r = requests.get(url, [[b1]])
            r.raise_for_status()
            return r.content
        except requests.RequestException:
            delay = [[b2]]
            time.sleep(delay + [[b3]])
    raise RuntimeError("feed unavailable")`,
    blanks: { b1: ['timeout=10', 'timeout=None', 'stream=True', 'verify=False'], b2: ['base * 2 ** attempt', 'base', '0', 'base * attempt * 100'], b3: ['random.uniform(0, base)', '0', '1', 'attempt'] },
    tests: [['Never hangs forever', ['b1'], 'requests waits forever by default. A network call needs a timeout.'], ['Waits longer after each failure', ['b2'], 'Exponential backoff: 1, 2, 4, 8 seconds.'], ['Collectors do not retry in sync', ['b3'], 'Add random jitter.']],
    mcq: ['A request times out. What do you know?', ['The server never got it', 'The server processed it', 'Nothing certain: it may or may not have been processed', 'The network is down'], 2, 'DDIA ch. 8: a timeout cannot tell a lost request from a lost reply or a slow server. That is why retries must be safe to repeat.'] },

  { ch: 8, chName: 'The Trouble with Distributed Systems', title: 'Measure time with the right clock', concept: 'Monotonic vs time-of-day clocks', level: 'Medium',
    story: 'Some loads report negative durations, and delays are computed from the collector\'s clock instead of the time the vehicle reported.',
    files: [['collector.py', 0]], file: 'collector.py', lang: 'py',
    code: `start = [[b1]]
payload = fetch(FEED_URL)
elapsed = [[b1]] - start          # how long the fetch took

for e in parse(payload).entity:
    event_time = [[b2]]
    save(e.id, event_time, e.trip_update.stop_time_update[0].arrival.delay)`,
    blanks: { b1: ['time.monotonic()', 'time.time()', 'datetime.now()', 'time.localtime()'], b2: ['e.trip_update.timestamp', 'time.time()', 'datetime.now().timestamp()', 'time.monotonic()'] },
    tests: [['Durations never go negative', ['b1'], 'The time-of-day clock can jump back when NTP corrects it. The monotonic clock only moves forward.'], ['Uses the time of the event', ['b2'], 'The collector\'s clock says when you received the data, not when it happened.']],
    mcq: ['Why can time.time() go backwards?', ['Python bugs', 'NTP can step the clock back to correct drift', 'Time zones', 'Leap years'], 1, 'DDIA ch. 8: time-of-day clocks are synchronized with NTP and may jump. Use monotonic clocks for durations.'] },

  { ch: 9, chName: 'Consistency and Consensus', title: 'Run the daily job exactly once', concept: 'Uniqueness via a constraint', level: 'Medium',
    story: 'Two schedulers run for high availability, and both start the 06:00 job. The job must run only once per day.',
    files: [['claim.py', 0], ['job_runs table', 1]], file: 'claim.py', lang: 'py',
    code: `# job_runs (job text, run_date date, [[b1]])

cur.execute("""
    INSERT INTO job_runs (job, run_date)
    VALUES (%s, %s)
    [[b2]]
""", ("mart_delays", today))

if [[b3]]:
    run_job()`,
    blanks: { b1: ['PRIMARY KEY (job, run_date)', 'PRIMARY KEY (run_date)', 'INDEX (job)', 'CHECK (job <> \'\')'], b2: ['ON CONFLICT DO NOTHING', 'RETURNING *', 'ON CONFLICT DO UPDATE SET job = EXCLUDED.job', ''], b3: ['cur.rowcount == 1', 'cur.rowcount >= 0', 'True', 'today'] },
    tests: [['Database rejects a second claim', ['b1'], 'The pair (job, day) must be unique. run_date alone would block other jobs.'], ['Second claim is silent, not an error', ['b2'], 'DO UPDATE would count as a row too.'], ['Only the winner runs the job', ['b3'], 'One row inserted means this scheduler won.']],
    mcq: ['Why not "SELECT to check, then INSERT if missing"?', ['It is slower', 'Both schedulers can see no row and both insert: a race', 'SELECT locks the table', 'It works fine'], 1, 'Check-then-act is not atomic. A unique constraint is a linearizable decision made by one place, the database.'] },

  { ch: 9, chName: 'Consistency and Consensus', title: 'Stop a paused leader from writing', concept: 'Leases · fencing tokens', level: 'Hard',
    story: 'The loader holds a 30-second lease. A long garbage-collection pause makes it lose the lease; a new loader takes over, then the old one wakes up and writes stale data.',
    files: [['storage.py', 0]], file: 'storage.py (the storage service)', lang: 'py',
    code: `last_token = 0

def write(token: int, rows):
    global last_token
    if token [[b1]] last_token:
        raise StaleLeaderError(token)
    [[b2]]
    append(rows)

# the lock service gives each new lease holder
# a token that is [[b3]] than the previous one`,
    blanks: { b1: ['<', '>', '==', '!='], b2: ['last_token = token', 'last_token = 0', 'token = last_token', 'pass'], b3: ['larger', 'smaller', 'random rather', 'the same'] },
    tests: [['Rejects older tokens', ['b1'], 'A token below the last one seen belongs to a leader that was replaced.'], ['Remembers the newest token', ['b2'], 'Store the token so later checks compare against it.'], ['Tokens always increase', ['b3'], 'Monotonic tokens let storage order the leaders.']],
    mcq: ['Why can the old loader not just check its lease before writing?', ['It can', 'It can pause between the check and the write', 'Leases are encrypted', 'The clock is always exact'], 1, 'DDIA ch. 8–9: a process can be paused at any moment. Only the storage side can safely reject stale writers, using fencing tokens.'] },

  { ch: 10, chName: 'Batch Processing', title: 'Daily delay job in Spark', concept: 'Idempotent batch output', level: 'Medium',
    story: 'A PySpark job computes the median delay per route and hour for one service day. Re-running a day after a fix must not create duplicates.',
    files: [['daily_delays.py', 0]], file: 'daily_delays.py', lang: 'py',
    code: `from pyspark.sql import functions as F

spark.conf.set("spark.sql.sources.partitionOverwriteMode", "dynamic")

day = spark.read.parquet(RAW).filter(F.col("service_date") == run_date)

(day.groupBy([[b1]])
    .agg([[b2]].alias("median_delay"))
    .withColumn("service_date", F.lit(run_date))
    .write.mode([[b3]])
    .partitionBy("service_date")
    .parquet(MART))`,
    blanks: { b1: ['"route_id", "hour"', '"trip_id"', '"service_date"', '"delay_min"'], b2: ['F.percentile_approx("delay_min", 0.5)', 'F.avg("delay_min")', 'F.max("delay_min")', 'F.count("*")'], b3: ['"overwrite"', '"append"', '"ignore"', '"error"'] },
    tests: [['One row per route and hour', ['b1'], 'Group by the dimensions of the dashboard.'], ['Median, not mean', ['b2'], 'Spark\'s percentile_approx gives the 50th percentile on big data.'], ['Re-run replaces only that day', ['b3'], 'With dynamic partition overwrite, "overwrite" replaces just the partitions written.']],
    mcq: ['Why does DDIA like batch jobs whose output fully replaces a partition?', ['They are faster', 'Re-running after a bug fix gives the correct result: no duplicates, no manual cleanup', 'They use less memory', 'They avoid shuffles'], 1, 'Immutable inputs and replaceable outputs make batch jobs easy to re-run, the "human fault tolerance" of DDIA ch. 10.'] },

  { ch: 10, chName: 'Batch Processing', title: 'Join 2 billion arrivals to 200 routes', concept: 'Broadcast (map-side) join', level: 'Medium',
    story: 'Adding the route name to arrivals makes Spark shuffle 2 billion rows across the cluster. The routes table has only 200 rows.',
    files: [['enrich.py', 0]], file: 'enrich.py', lang: 'py',
    code: `from pyspark.sql import functions as F

enriched = arrivals.join(
    [[b1]],
    on=[[b2]],
    how=[[b3]],
)`,
    blanks: { b1: ['F.broadcast(routes)', 'routes.repartition(200)', 'F.broadcast(arrivals)', 'routes.collect()'], b2: ['"route_id"', '"trip_id"', '"route_name"', '"stop_id"'], b3: ['"left"', '"inner"', '"cross"', '"anti"'] },
    tests: [['Small table sent to every worker', ['b1'], 'Broadcast the small side, never the 2-billion-row side.'], ['Joined on the route key', ['b2'], 'Both tables share route_id.'], ['Arrivals kept even with an unknown route', ['b3'], 'An inner join silently drops arrivals whose route is missing.']],
    mcq: ['What does the broadcast join avoid?', ['Reading the data', 'Shuffling the large table across the network', 'Using memory', 'Sorting the small table'], 1, 'DDIA ch. 10 calls this a map-side (broadcast hash) join: each mapper keeps the small table in memory and joins locally.'] },

  { ch: 11, chName: 'Stream Processing', title: 'Delays per 5 minutes, by event time', concept: 'Windows · watermarks', level: 'Hard',
    story: 'A streaming job shows the average delay per route every 5 minutes. Some events arrive late from buses with weak signal.',
    files: [['stream_delays.py', 0]], file: 'stream_delays.py', lang: 'py',
    code: `from pyspark.sql import functions as F

delays = (events
    .withWatermark([[b1]], [[b2]])
    .groupBy(F.window([[b1]], [[b3]]), "route_id")
    .agg(F.avg("delay_min").alias("avg_delay")))`,
    blanks: { b1: ['"event_ts"', '"ingest_ts"', 'F.current_timestamp()', '"route_id"'], b2: ['"10 minutes"', '"0 seconds"', '"7 days"', '"5"'], b3: ['"5 minutes"', '"10 minutes"', '"1 hour"', '"route_id"'] },
    tests: [['Windows use the time the event happened', ['b1'], 'Arrival time at the collector depends on the network, not on the bus.'], ['Waits a reasonable time for late events', ['b2'], '0 drops every late event; 7 days keeps state for a week.'], ['5-minute tumbling windows', ['b3'], 'The window length is 5 minutes.']],
    mcq: ['An event arrives 15 minutes late with a 10-minute watermark. What happens?', ['It is added to its window', 'It is dropped: its window is already finalized', 'It goes to the current window', 'The job fails'], 1, 'DDIA ch. 11: you must decide when a window is complete. Events later than the watermark are ignored (or sent to a correction path).'] },

  { ch: 11, chName: 'Stream Processing', title: 'Commit offsets after processing', concept: 'At-least-once · idempotent sinks', level: 'Medium',
    story: 'The Kafka consumer sometimes crashes. After a restart some messages were never saved, because the offset was committed before the write.',
    files: [['consumer.py', 0]], file: 'consumer.py', lang: 'py',
    code: `consumer = KafkaConsumer("vehicle-positions",
                         enable_auto_commit=[[b1]])

for batch in poll_batches(consumer):
    [[b2]]
    [[b3]]`,
    blanks: { b1: ['False', 'True', 'None', '"always"'], b2: ['upsert(batch)  # key: vehicle_id, event_ts', 'consumer.commit()', 'insert(batch)  # plain INSERT', 'pass'], b3: ['consumer.commit()', 'upsert(batch)  # key: vehicle_id, event_ts', 'time.sleep(1)', 'consumer.close()'] },
    tests: [['You decide when offsets are committed', ['b1'], 'Auto-commit can commit before your write finishes.'], ['Write first, then commit', ['b2', 'b3'], 'Commit after the data is saved, and make the write an upsert so a replay does not duplicate rows.']],
    mcq: ['The consumer crashes after the write but before the commit. What happens on restart?', ['Messages are lost', 'The batch is processed again, which is safe because the write is an upsert', 'Kafka deletes the batch', 'The consumer skips to the end'], 1, 'At-least-once delivery + idempotent writes = effectively exactly-once results (DDIA ch. 11).'] },

  { ch: 12, chName: 'The Future of Data Systems', title: 'Alert when the data stops', concept: 'Data freshness · auditing', level: 'Easy',
    story: 'Last week the feed stopped for 3 hours and nobody noticed: the dashboard just showed old numbers. Add a freshness and volume check.',
    files: [['checks.sql', 0], ['alert.py', 1]], file: 'checks.sql', lang: 'sql',
    code: `SELECT
  now() - MAX(feed_ts) [[b1]] AS stale,
  COUNT(*) FILTER (WHERE feed_ts >= now() - INTERVAL '1 hour')
    [[b2]] (SELECT AVG(n) * 0.5 FROM hourly_counts_last_7_days) AS volume_drop
FROM [[b3]];`,
    blanks: { b1: ["> INTERVAL '5 minutes'", "< INTERVAL '5 minutes'", "> INTERVAL '5 days'", '= 0'], b2: ['<', '>', '=', '>='], b3: ['stop_arrivals', 'mart_delays', 'routes', 'job_runs'] },
    tests: [['Alerts when no new data for 5 minutes', ['b1'], 'The feed updates every 30 seconds; 5 minutes of silence is a problem.'], ['Alerts when volume halves', ['b2'], 'Fewer rows than half the usual hourly volume.'], ['Checks the raw table', ['b3'], 'The mart may be fine-looking but stale; check where data lands first.']],
    mcq: ['DDIA ch. 12 says "trust, but verify". What does it mean for pipelines?', ['Trust the source', 'Continuously check the data yourself instead of assuming every step worked', 'Use only verified vendors', 'Run tests once'], 1, 'Bugs and silent failures happen. Auditing (freshness, counts, reconciliations) catches them before users do.'] },

  { ch: 12, chName: 'The Future of Data Systems', title: 'Rebuild the mart after a bug', concept: 'Immutable raw data · derived views', level: 'Medium',
    story: 'A bug computed delays in seconds instead of minutes for two weeks. The raw feed files are kept, so the mart can be recomputed.',
    files: [['ingest.py', 0], ['dbt project', 1]], file: 'ingest.py + rebuild command', lang: 'py',
    code: `# ingest.py: raw zone
raw_df.write.mode([[b1]]).parquet("lake/raw/vehicle_positions/")

# after fixing models/mart_delays.sql
# shell: dbt run [[b2]] --select [[b3]]`,
    blanks: { b1: ['"append"', '"overwrite"', '"ignore"', '"error"'], b2: ['--full-refresh', '--fail-fast', '--dry-run', '--debug'], b3: ['mart_delays+', 'raw_vehicle_positions', 'all_tables', 'mart_delays --exclude mart_delays'] },
    tests: [['Raw data is never rewritten', ['b1'], 'The raw zone is an append-only log: the source of truth.'], ['Derived table rebuilt from scratch', ['b2'], 'An incremental model would only process new rows.'], ['Rebuild the model and everything downstream', ['b3'], 'The + after the name also selects the models that depend on it.']],
    mcq: ['Why keep raw data immutable when you already have the mart?', ['Storage is free', 'You can recompute any derived view after fixing a bug', 'Regulators require it', 'It is faster to query'], 1, 'DDIA ch. 11–12: derived data is a function of the log. With the log intact, a bug is a recompute, not a data loss.'] }
];
    }
    return this._d;
  }
  go(i) { this.setState({ c: i, ran: false, pick: null }); }
  hl(text, lang) {
    const SQL = 'SELECT FROM WHERE AND OR NOT IN IS NULL AS ON JOIN LEFT INNER GROUP BY HAVING ORDER ASC DESC LIMIT DISTINCT WITH RECURSIVE UNION ALL CASE WHEN THEN ELSE END OVER PARTITION ROWS BETWEEN INSERT INTO VALUES UPDATE SET DELETE CONFLICT DO NOTHING EXISTS INTERVAL FILTER CREATE TABLE INDEX USING OF FOR DROP WITHIN TO PRIMARY KEY';
    const PY = 'def return if else elif for in while try except raise import from as with True False None and or not pass lambda global';
    const PR = 'message optional reserved string float int64 repeated required';
    const kw = new Set((lang === 'sql' ? SQL : lang === 'proto' ? PR : PY + ' ' + SQL).split(' '));
    const com = lang === 'sql' ? '--' : lang === 'proto' ? '//' : '#';
    const C = { kw: 'color: #C792EA; font-weight: 600', fn: 'color: #82AAFF', str: 'color: #C3E88D', num: 'color: #F78C6C', com: 'color: #7F8AB8; font-style: italic', op: 'color: #89DDFF', id: 'color: #E5E7EB' };
    const re = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|'')*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)|(\s+)|(.)/g;
    const out = []; let m;
    const ci = text.indexOf(com);
    const code = ci >= 0 ? text.slice(0, ci) : text;
    re.lastIndex = 0;
    while ((m = re.exec(code)) !== null) {
      let k = 'id';
      if (m[1]) k = 'str'; else if (m[2]) k = 'num';
      else if (m[3]) k = kw.has(m[3]) || kw.has(m[3].toUpperCase()) && lang !== 'py' ? 'kw' : (/^\s*\(/.test(code.slice(re.lastIndex)) ? 'fn' : 'id');
      else if (m[5]) k = 'op';
      out.push({ t: m[0], s: C[k] });
    }
    if (ci >= 0) out.push({ t: text.slice(ci), s: C.com });
    return out;
  }
  renderVals() {
    const D = this.data();
    const { c, sel, ran, pick, solved } = this.state;
    const cur = D[c];
    const mine = sel[c] || {};
    const order = (id, n) => { let h = 0; const k = cur.title + id; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0; const o = []; for (let i = 0; i < n; i++) o.push(i); const r = h % n; return o.slice(r).concat(o.slice(0, r)); };
    const ok = {}; Object.keys(cur.blanks).forEach((id) => { ok[id] = mine[id] === '0'; });
    const ids = Object.keys(cur.blanks);
    const setB = (id) => (e) => { const st = this.state; const s2 = Object.assign({}, st.sel); s2[st.c] = Object.assign({}, st.sel[st.c] || {}, { [id]: e.target.value }); this.setState({ sel: s2, ran: false, pick: null }); };
    const blankStyle = (id) => 'font-family: inherit; font-size: 13px; min-height: 32px; max-width: 100%; padding: 2px 8px; border-radius: 6px; color: #111827; background: ' +
      (ran ? (ok[id] ? '#D1FAE5' : '#FEE2E2') : '#FEF3C7') + '; border: 2px solid ' + (ran ? (ok[id] ? '#059669' : '#DC2626') : '#F59E0B');
    let bn = 0; const seen = {};
    const lines = cur.code.split('\n').map((line) => {
      const segs = []; const parts = line.split(/\[\[(\w+)\]\]/);
      parts.forEach((p, i) => {
        if (i % 2 === 0) { if (p) segs.push({ isText: true, isBlank: false, tk: this.hl(p, cur.lang) }); return; }
        if (!seen[p]) seen[p] = ++bn;
        const opts = cur.blanks[p];
        segs.push({ isText: false, isBlank: true, label: 'Blank ' + seen[p], val: mine[p] || '', set: setB(p), style: blankStyle(p),
          opts: order(p, opts.length).map((k) => ({ v: String(k), t: opts[k] === '' ? '(leave empty)' : opts[k] })) });
      });
      return { segs };
    });
    const tests = cur.tests.map(([name, needs, hint]) => {
      const pass = needs.every((id) => ok[id]);
      return { name, pass, mark: pass ? '✓' : '✗', note: pass ? 'Passed' : hint,
        badge: 'flex: none; width: 24px; height: 24px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-weight: 700; color: #FFFFFF; background: ' + (pass ? '#059669' : '#DC2626') };
    });
    const passed = tests.filter((t) => t.pass).length;
    const allPass = ran && passed === tests.length;
    const [q, o, a, why] = cur.mcq;
    const mcq = o.map((text, i) => ({
      text, pick: () => { if (pick === null) this.setState({ pick: i }); },
      style: 'min-height: 44px; padding: 8px 12px; border-radius: 10px; text-align: left; font-size: 14px; color: #111827; background: ' +
        (pick === null ? '#FFFFFF' : (i === a ? '#ECFDF5' : (i === pick ? '#FEF2F2' : '#FFFFFF'))) + '; border: 2px solid ' +
        (pick === null ? '#D1D5DB' : (i === a ? '#059669' : (i === pick ? '#DC2626' : '#E5E7EB')))
    }));
    const chNums = []; D.forEach((x) => { if (chNums.indexOf(x.ch) < 0) chNums.push(x.ch); });
    const chapters = chNums.map((n) => {
      const idx = D.map((x, i) => (x.ch === n ? i : -1)).filter((i) => i >= 0);
      const on = cur.ch === n; const d = idx.filter((i) => solved[i]).length;
      return { n: String(n), name: D[idx[0]].chName, sel: on ? 'true' : 'false', done: d + '/' + idx.length, pick: () => this.go(idx[0]),
        style: 'flex: none; min-height: 44px; min-width: 64px; padding: 4px 12px; border-radius: 10px; font-size: 13px; font-weight: 700; border: 1px solid ' + (on ? '#4F46E5' : (d === idx.length ? '#A7F3D0' : '#E5E7EB')) + '; color: ' + (on ? '#FFFFFF' : '#111827') + '; background: ' + (on ? '#4F46E5' : (d === idx.length ? '#ECFDF5' : '#FFFFFF')) };
    });
    const inChapter = D.map((x, i) => ({ x, i })).filter((r) => r.x.ch === cur.ch).map(({ x, i }) => ({
      title: x.title, mark: solved[i] ? '✓ ' : '', sel: i === c ? 'true' : 'false', pick: () => this.go(i),
      style: 'min-height: 44px; padding: 0 14px; border: 0; background: transparent; font-size: 14px; font-weight: 600; text-align: left; color: ' + (i === c ? '#4F46E5' : '#6B7280') + '; box-shadow: ' + (i === c ? 'inset 0 -3px 0 #4F46E5' : 'none')
    }));
    const lv = { Easy: ['#D1FAE5', '#065F46'], Medium: ['#FEF3C7', '#92400E'], Hard: ['#FEE2E2', '#991B1B'] }[cur.level];
    const solvedCount = Object.keys(solved).filter((k) => solved[k]).length;
    const sm = cur.sample;
    return {
      cur, chapters, inChapter, lines, tests, ran, allPass, mcq, mq: { q, why },
      levelStyle: 'padding: 5px 10px; border-radius: 999px; background: ' + lv[0] + '; color: ' + lv[1],
      files: cur.files.map(([name, done]) => ({ name, icon: done ? '✓' : '●', note: done ? '' : 'missing pieces', iconStyle: 'color: ' + (done ? '#059669' : '#DC2626'), style: done ? '' : 'font-weight: 600' })),
      hasSample: !!sm, sample: sm ? { name: sm.name, cols: sm.cols, note: sm.note || '', rows: sm.rows.map((r, i) => ({ cells: r, style: i === sm.hl ? 'background: #FEF2F2' : '' })) } : { name: '', cols: [], rows: [], note: '' },
      hasExpected: !!cur.expected, expected: cur.expected ? { cols: cur.expected.cols, rows: cur.expected.rows.map((r) => ({ cells: r })) } : { cols: [], rows: [] },
      blankCount: String(ids.length), bookHref: 'Book.dc.html#ch=' + cur.ch,
      summary: allPass ? 'All ' + tests.length + ' tests pass.' : passed + ' of ' + tests.length + ' tests pass',
      run: () => {
        const allOk = cur.tests.every(([, needs]) => needs.every((id) => ok[id]));
        const s2 = Object.assign({}, solved); if (allOk) s2[c] = true;
        this.setState({ ran: true, solved: s2 });
        try { localStorage.setItem('delab-challenges', JSON.stringify(s2)); } catch (e) {}
      },
      reset: () => { const s2 = Object.assign({}, sel); delete s2[c]; this.setState({ sel: s2, ran: false, pick: null }); },
      mcqAnswered: pick !== null, mcqBg: pick === a ? '#ECFDF5' : '#FEF2F2', mcqVerdict: pick === a ? 'Correct.' : 'Not quite.',
      solvedCount: String(solvedCount), solvedPct: String(Math.round(solvedCount / D.length * 100)),
      prev: () => this.go((c + D.length - 1) % D.length), next: () => this.go((c + 1) % D.length), nextTitle: D[(c + 1) % D.length].title
    };
  }
}
