module.exports = [
 { name: 'Gaps and islands', ref: 'Cookbook 10.1, 10.3', qs: [
  { title: 'Gap since the previous event', tables: 'logins', q: 'For each distinct login day, the number of days since that user’s previous login day (NULL for the first).', hint: 'Remove duplicate days first, then look one row back.',
    ways: [
      { name: 'LAG', pg: `WITH d AS (SELECT DISTINCT user_id, login_date FROM logins)
SELECT user_id, login_date,
       login_date - LAG(login_date) OVER (PARTITION BY user_id ORDER BY login_date) AS days_since_prev
FROM d;`, ss: `WITH d AS (SELECT DISTINCT user_id, login_date FROM logins)
SELECT user_id, login_date,
       DATEDIFF(day, LAG(login_date) OVER (PARTITION BY user_id ORDER BY login_date), login_date) AS days_since_prev
FROM d;`, note: 'The building block for every gaps question.',
        check: { goal: 'Use LAG on the deduplicated days.', pg: /\bLAG\s*\(/i } },
      { name: 'Correlated MAX', pg: `WITH d AS (SELECT DISTINCT user_id, login_date FROM logins)
SELECT d.user_id, d.login_date,
       d.login_date - (SELECT MAX(p.login_date) FROM d p
                       WHERE p.user_id = d.user_id AND p.login_date < d.login_date) AS days_since_prev
FROM d;`, ss: `WITH d AS (SELECT DISTINCT user_id, login_date FROM logins)
SELECT d.user_id, d.login_date,
       DATEDIFF(day, (SELECT MAX(p.login_date) FROM d p
                      WHERE p.user_id = d.user_id AND p.login_date < d.login_date), d.login_date) AS days_since_prev
FROM d;`, note: 'The previous day is the latest earlier day.',
        check: { goal: 'Previous day = MAX of earlier days, in a subquery.', pg: /\(\s*SELECT\s+MAX\b/i, not: /\bOVER\s*\(/i, notText: 'a window function' } }
    ] },
  { title: 'Find big gaps', tables: 'logins', q: 'Return each gap of 3 or more days between two consecutive logins of the same user: user_id, gap_start (the earlier login) and gap_end (the later login).', hint: 'Pair each login with the next one and keep the pairs that are far apart.',
    ways: [
      { name: 'LEAD', pg: `WITH d AS (SELECT DISTINCT user_id, login_date FROM logins),
pairs AS (
  SELECT user_id, login_date AS gap_start,
         LEAD(login_date) OVER (PARTITION BY user_id ORDER BY login_date) AS gap_end
  FROM d
)
SELECT user_id, gap_start, gap_end
FROM pairs
WHERE gap_end - gap_start >= 3;`, ss: `WITH d AS (SELECT DISTINCT user_id, login_date FROM logins),
pairs AS (
  SELECT user_id, login_date AS gap_start,
         LEAD(login_date) OVER (PARTITION BY user_id ORDER BY login_date) AS gap_end
  FROM d
)
SELECT user_id, gap_start, gap_end
FROM pairs
WHERE DATEDIFF(day, gap_start, gap_end) >= 3;`, note: 'LEAD pairs each day with the next one.',
        check: { goal: 'Pair consecutive days with LEAD or LAG.', pg: /\b(LEAD|LAG)\s*\(/i } },
      { name: 'Self-join to the next day', pg: `WITH d AS (SELECT DISTINCT user_id, login_date FROM logins)
SELECT a.user_id, a.login_date AS gap_start, MIN(b.login_date) AS gap_end
FROM d a
JOIN d b ON b.user_id = a.user_id AND b.login_date > a.login_date
GROUP BY a.user_id, a.login_date
HAVING MIN(b.login_date) - a.login_date >= 3;`, ss: `WITH d AS (SELECT DISTINCT user_id, login_date FROM logins)
SELECT a.user_id, a.login_date AS gap_start, MIN(b.login_date) AS gap_end
FROM d a
JOIN d b ON b.user_id = a.user_id AND b.login_date > a.login_date
GROUP BY a.user_id, a.login_date
HAVING DATEDIFF(day, a.login_date, MIN(b.login_date)) >= 3;`, note: 'The next day is the MIN of the later days. Same idea as LEAD, written as a join.',
        check: { goal: 'Self-join to later days and take MIN. No window function.', pg: /\bJOIN\s+d\b[\s\S]*\bMIN\s*\(/i, not: /\bOVER\s*\(/i, notText: 'a window function' } }
    ] },
  { title: 'Three days in a row', tables: 'logins', q: 'Find the users who logged in on 3 consecutive days at least once.', hint: 'Remove duplicate days first.',
    ways: [
      { name: 'LAG by 2', pg: `WITH d AS (SELECT DISTINCT user_id, login_date FROM logins),
x AS (
  SELECT user_id, login_date,
         LAG(login_date, 2) OVER (PARTITION BY user_id ORDER BY login_date) AS two_before
  FROM d
)
SELECT DISTINCT user_id FROM x
WHERE login_date - two_before = 2;`, ss: `WITH d AS (SELECT DISTINCT user_id, login_date FROM logins),
x AS (
  SELECT user_id, login_date,
         LAG(login_date, 2) OVER (PARTITION BY user_id ORDER BY login_date) AS two_before
  FROM d
)
SELECT DISTINCT user_id FROM x
WHERE DATEDIFF(day, two_before, login_date) = 2;`, note: 'If the login 2 rows back was exactly 2 days earlier, the day in between is present too.',
        check: { goal: 'Use LAG(login_date, 2).', pg: /\bLAG\s*\(\s*login_date\s*,\s*2\s*\)/i } },
      { name: 'Self-join day + 1, day + 2', pg: `WITH d AS (SELECT DISTINCT user_id, login_date FROM logins)
SELECT DISTINCT a.user_id
FROM d a
JOIN d b ON b.user_id = a.user_id AND b.login_date = a.login_date + 1
JOIN d c ON c.user_id = a.user_id AND c.login_date = a.login_date + 2;`, ss: `WITH d AS (SELECT DISTINCT user_id, login_date FROM logins)
SELECT DISTINCT a.user_id
FROM d a
JOIN d b ON b.user_id = a.user_id AND b.login_date = DATEADD(day, 1, a.login_date)
JOIN d c ON c.user_id = a.user_id AND c.login_date = DATEADD(day, 2, a.login_date);`, note: 'Very readable for a fixed length. For 7 days in a row it becomes 7 joins: then use way 3.',
        check: { goal: 'Join the days to day + 1 and day + 2. No window function.', pg: /\bJOIN\b[\s\S]*\bJOIN\b/i, not: /\bOVER\s*\(/i, notText: 'a window function' } },
      { name: 'Islands of length 3+', pg: `WITH d AS (SELECT DISTINCT user_id, login_date FROM logins),
g AS (
  SELECT user_id, login_date - CAST(ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY login_date) AS int) AS grp
  FROM d
)
SELECT DISTINCT user_id
FROM g
GROUP BY user_id, grp
HAVING COUNT(*) >= 3;`, ss: `WITH d AS (SELECT DISTINCT user_id, login_date FROM logins),
g AS (
  SELECT user_id,
         DATEADD(day, -CAST(ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY login_date) AS int), login_date) AS grp
  FROM d
)
SELECT DISTINCT user_id
FROM g
GROUP BY user_id, grp
HAVING COUNT(*) >= 3;`, note: 'The general method: works for any streak length (see the next questions).',
        check: { goal: 'Group days into islands with date − ROW_NUMBER, then HAVING COUNT(*) >= 3.', pg: /\bROW_NUMBER\b[\s\S]*\bHAVING\s+COUNT\b/i, not: /\bLAG\b/i, notText: 'LAG' } }
    ] },
  { title: 'Longest streak', tables: 'logins', q: 'Each user’s longest streak of consecutive login days.', hint: 'Within a streak, date minus row number stays constant.',
    ways: [
      { name: 'Date − ROW_NUMBER', pg: `WITH d AS (SELECT DISTINCT user_id, login_date FROM logins),
g AS (
  SELECT user_id, login_date - CAST(ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY login_date) AS int) AS grp
  FROM d
),
streaks AS (SELECT user_id, grp, COUNT(*) AS streak FROM g GROUP BY user_id, grp)
SELECT user_id, MAX(streak) AS longest_streak
FROM streaks
GROUP BY user_id;`, ss: `WITH d AS (SELECT DISTINCT user_id, login_date FROM logins),
g AS (
  SELECT user_id,
         DATEADD(day, -CAST(ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY login_date) AS int), login_date) AS grp
  FROM d
),
streaks AS (SELECT user_id, grp, COUNT(*) AS streak FROM g GROUP BY user_id, grp)
SELECT user_id, MAX(streak) AS longest_streak
FROM streaks
GROUP BY user_id;`, note: 'Nov 10, 11, 12 minus row numbers 1, 2, 3 all give Nov 9: one island.',
        check: { goal: 'Island id = date − ROW_NUMBER.', pg: /\bROW_NUMBER\s*\(/i, not: /\bLAG\b|\bLEAD\b/i, notText: 'LAG or LEAD' } },
      { name: 'Start flags + running SUM', pg: `WITH d AS (SELECT DISTINCT user_id, login_date FROM logins),
flags AS (
  SELECT user_id, login_date,
         CASE WHEN login_date - LAG(login_date) OVER (PARTITION BY user_id ORDER BY login_date) = 1
              THEN 0 ELSE 1 END AS is_start
  FROM d
),
g AS (
  SELECT user_id, SUM(is_start) OVER (PARTITION BY user_id ORDER BY login_date) AS grp
  FROM flags
)
SELECT user_id, MAX(cnt) AS longest_streak
FROM (SELECT user_id, grp, COUNT(*) AS cnt FROM g GROUP BY user_id, grp) s
GROUP BY user_id;`, ss: `WITH d AS (SELECT DISTINCT user_id, login_date FROM logins),
flags AS (
  SELECT user_id, login_date,
         CASE WHEN DATEDIFF(day, LAG(login_date) OVER (PARTITION BY user_id ORDER BY login_date), login_date) = 1
              THEN 0 ELSE 1 END AS is_start
  FROM d
),
g AS (
  SELECT user_id, SUM(is_start) OVER (PARTITION BY user_id ORDER BY login_date) AS grp
  FROM flags
)
SELECT user_id, MAX(cnt) AS longest_streak
FROM (SELECT user_id, grp, COUNT(*) AS cnt FROM g GROUP BY user_id, grp) s
GROUP BY user_id;`, note: 'Flag where a new streak starts, then a running sum of the flags numbers the streaks. Works when "consecutive" is not a simple +1 (for example a 2-day tolerance).',
        check: { goal: 'Flag streak starts with LAG, then number streaks with a running SUM.', pg: /\bLAG\s*\([\s\S]*\bSUM\s*\(\s*is_start\s*\)|\bLAG\s*\([\s\S]*\bSUM\s*\([\s\S]*\bOVER\b/i } }
    ] },
  { title: 'Start and end of each streak', ordered: true, tables: 'logins', q: 'List every streak: user_id, streak_start, streak_end and length in days. Sort by user_id, then streak_start.', hint: 'Group by the island id and take MIN and MAX.',
    ways: [
      { name: 'Islands + MIN/MAX', pg: `WITH d AS (SELECT DISTINCT user_id, login_date FROM logins),
g AS (
  SELECT user_id, login_date,
         login_date - CAST(ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY login_date) AS int) AS grp
  FROM d
)
SELECT user_id, MIN(login_date) AS streak_start, MAX(login_date) AS streak_end, COUNT(*) AS length
FROM g
GROUP BY user_id, grp
ORDER BY user_id, streak_start;`, ss: `WITH d AS (SELECT DISTINCT user_id, login_date FROM logins),
g AS (
  SELECT user_id, login_date,
         DATEADD(day, -CAST(ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY login_date) AS int), login_date) AS grp
  FROM d
)
SELECT user_id, MIN(login_date) AS streak_start, MAX(login_date) AS streak_end, COUNT(*) AS length
FROM g
GROUP BY user_id, grp
ORDER BY user_id, streak_start;`, note: 'The standard islands answer (Cookbook 10.3).',
        check: { goal: 'Island id with ROW_NUMBER, then MIN and MAX per island.', pg: /\bROW_NUMBER\b[\s\S]*\bMIN\s*\(/i, not: /\bLEAD\b/i, notText: 'LEAD' } },
      { name: 'Starts and ends matched', pg: `WITH d AS (SELECT DISTINCT user_id, login_date FROM logins),
edges AS (
  SELECT user_id, login_date,
         LAG(login_date)  OVER (PARTITION BY user_id ORDER BY login_date) AS prev_day,
         LEAD(login_date) OVER (PARTITION BY user_id ORDER BY login_date) AS next_day
  FROM d
),
starts AS (SELECT user_id, login_date AS s, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY login_date) AS n
           FROM edges WHERE prev_day IS NULL OR login_date - prev_day > 1),
ends   AS (SELECT user_id, login_date AS e, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY login_date) AS n
           FROM edges WHERE next_day IS NULL OR next_day - login_date > 1)
SELECT s.user_id, s.s AS streak_start, e.e AS streak_end, e.e - s.s + 1 AS length
FROM starts s JOIN ends e ON e.user_id = s.user_id AND e.n = s.n
ORDER BY s.user_id, streak_start;`, ss: `WITH d AS (SELECT DISTINCT user_id, login_date FROM logins),
edges AS (
  SELECT user_id, login_date,
         LAG(login_date)  OVER (PARTITION BY user_id ORDER BY login_date) AS prev_day,
         LEAD(login_date) OVER (PARTITION BY user_id ORDER BY login_date) AS next_day
  FROM d
),
starts AS (SELECT user_id, login_date AS s, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY login_date) AS n
           FROM edges WHERE prev_day IS NULL OR DATEDIFF(day, prev_day, login_date) > 1),
ends   AS (SELECT user_id, login_date AS e, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY login_date) AS n
           FROM edges WHERE next_day IS NULL OR DATEDIFF(day, login_date, next_day) > 1)
SELECT s.user_id, s.s AS streak_start, e.e AS streak_end, DATEDIFF(day, s.s, e.e) + 1 AS length
FROM starts s JOIN ends e ON e.user_id = s.user_id AND e.n = s.n
ORDER BY s.user_id, streak_start;`, note: 'A streak starts where the previous day is missing and ends where the next day is missing. The n-th start matches the n-th end.',
        check: { goal: 'Find start days and end days with LAG and LEAD, then match them by position.', pg: /\bLEAD\s*\([\s\S]*\bJOIN\b/i } }
    ] },
  { title: 'Fill the gaps', ordered: true, tables: 'logins', q: 'For user 1, list every day from their first to their last login with a column logged_in (true/false, or 1/0 in SQL Server). Sort by day.', hint: 'Generate the full range of days, then mark the ones that exist.',
    ways: [
      { name: 'Series + LEFT JOIN', pg: `WITH d AS (SELECT DISTINCT login_date FROM logins WHERE user_id = 1)
SELECT g::date AS day, d.login_date IS NOT NULL AS logged_in
FROM generate_series((SELECT MIN(login_date) FROM d), (SELECT MAX(login_date) FROM d), INTERVAL '1 day') AS g
LEFT JOIN d ON d.login_date = g::date
ORDER BY day;`, ss: `WITH d AS (SELECT DISTINCT login_date FROM logins WHERE user_id = 1),
days AS (
  SELECT MIN(login_date) AS day, MAX(login_date) AS last_day FROM d
  UNION ALL
  SELECT DATEADD(day, 1, day), last_day FROM days WHERE day < last_day
)
SELECT days.day, CASE WHEN d.login_date IS NULL THEN 0 ELSE 1 END AS logged_in
FROM days LEFT JOIN d ON d.login_date = days.day
ORDER BY days.day;`, note: 'Generate first, then LEFT JOIN: the general "fill missing values" pattern (Cookbook 10.4).',
        check: { goal: 'Generate all days and LEFT JOIN the logins.', pg: /\bLEFT\s+(OUTER\s+)?JOIN\b/i, not: /\bEXISTS\b/i, notText: 'EXISTS' } },
      { name: 'Series + EXISTS', pg: `SELECT g::date AS day,
       EXISTS (SELECT 1 FROM logins l WHERE l.user_id = 1 AND l.login_date = g::date) AS logged_in
FROM generate_series((SELECT MIN(login_date) FROM logins WHERE user_id = 1),
                     (SELECT MAX(login_date) FROM logins WHERE user_id = 1),
                     INTERVAL '1 day') AS g
ORDER BY day;`, ss: `WITH days AS (
  SELECT MIN(login_date) AS day, MAX(login_date) AS last_day FROM logins WHERE user_id = 1
  UNION ALL
  SELECT DATEADD(day, 1, day), last_day FROM days WHERE day < last_day
)
SELECT day,
       CASE WHEN EXISTS (SELECT 1 FROM logins l WHERE l.user_id = 1 AND l.login_date = days.day)
            THEN 1 ELSE 0 END AS logged_in
FROM days
ORDER BY day;`, note: 'EXISTS returns a boolean directly in PostgreSQL. No duplicate risk from the join.',
        check: { goal: 'Generate all days and test each one with EXISTS.', pg: /\bEXISTS\s*\(/i, not: /\bLEFT\s+(OUTER\s+)?JOIN\b/i, notText: 'LEFT JOIN' } }
    ] },
  { title: 'Islands on a value, not a date', ordered: true, tables: 'orders', q: 'Order all orders by order_date. Group consecutive orders that have the same status into runs. Return status, run_start (first order_date), run_end (last order_date) and the number of orders in the run, sorted by run_start.', hint: 'An island is a run of rows with the same value. Two row numbers, one global and one per status, differ by a constant inside a run.',
    ways: [
      { name: 'Difference of row numbers', pg: `WITH x AS (
  SELECT order_id, order_date, status,
         ROW_NUMBER() OVER (ORDER BY order_date, order_id)
       - ROW_NUMBER() OVER (PARTITION BY status ORDER BY order_date, order_id) AS grp
  FROM orders
)
SELECT status, MIN(order_date) AS run_start, MAX(order_date) AS run_end, COUNT(*) AS orders
FROM x
GROUP BY status, grp
ORDER BY run_start;`, note: 'The famous "Tabibitosan" trick: inside a run both counters go up together, so their difference is constant.',
        check: { goal: 'Subtract two ROW_NUMBERs (global and per status).', pg: /\bROW_NUMBER\b[\s\S]*-\s*ROW_NUMBER\b/i, not: /\bLAG\b/i, notText: 'LAG' } },
      { name: 'Change flags + running SUM', pg: `WITH flags AS (
  SELECT order_id, order_date, status,
         CASE WHEN status = LAG(status) OVER (ORDER BY order_date, order_id) THEN 0 ELSE 1 END AS new_run
  FROM orders
), runs AS (
  SELECT f.*, SUM(new_run) OVER (ORDER BY order_date, order_id) AS run_id
  FROM flags f
)
SELECT status, MIN(order_date) AS run_start, MAX(order_date) AS run_end, COUNT(*) AS orders
FROM runs
GROUP BY run_id, status
ORDER BY run_start;`, note: 'Flag each row where the status changes, then a running sum numbers the runs. Easier to adapt to more complex "new run" rules.',
        check: { goal: 'Flag status changes with LAG, then number runs with a running SUM.', pg: /\bLAG\s*\(\s*status\b[\s\S]*\bSUM\s*\(/i } }
    ] }
 ] }
];
