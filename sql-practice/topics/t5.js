module.exports = [
 { name: 'CASE and pivoting', ref: 'Cookbook 12.1–12.10, 12.15', qs: [
  { title: 'Label rows', tables: 'orders', q: 'Label each order small (under 20), medium (under 100) or large. Return order_id, amount and size.', hint: 'CASE checks conditions in order and stops at the first true one.',
    ways: [ { name: 'Searched CASE', pg: `SELECT order_id, amount,
       CASE WHEN amount < 20  THEN 'small'
            WHEN amount < 100 THEN 'medium'
            ELSE 'large'
       END AS size
FROM orders;`, note: 'Order the conditions from most to least specific.' } ] },
  { title: 'Count per label', tables: 'orders', q: 'Count the orders in each size label (small under 20, medium under 100, large otherwise).', hint: 'Group by the CASE expression, or label first and group second.',
    ways: [
      { name: 'GROUP BY the CASE', pg: `SELECT CASE WHEN amount < 20 THEN 'small'
            WHEN amount < 100 THEN 'medium'
            ELSE 'large' END AS size,
       COUNT(*) AS orders
FROM orders
GROUP BY CASE WHEN amount < 20 THEN 'small'
              WHEN amount < 100 THEN 'medium'
              ELSE 'large' END;`, note: 'The expression is repeated in GROUP BY. PostgreSQL also accepts GROUP BY 1 or GROUP BY size; SQL Server does not.',
        check: { goal: 'GROUP BY the CASE expression directly.', pg: /\bGROUP\s+BY\s+(CASE\b|1\b|size\b)/i, not: /\bWITH\b|\bFROM\s*\(/i, notText: 'a CTE or subquery' } },
      { name: 'Label in a CTE', pg: `WITH labeled AS (
  SELECT CASE WHEN amount < 20 THEN 'small'
              WHEN amount < 100 THEN 'medium'
              ELSE 'large' END AS size
  FROM orders
)
SELECT size, COUNT(*) AS orders
FROM labeled
GROUP BY size;`, note: 'Write the rule once. Easier to change and reuse.',
        check: { goal: 'Label the rows in a CTE or subquery, then GROUP BY the label.', pg: /\bWITH\b|\bFROM\s*\(\s*SELECT\b/i } }
    ] },
  { title: 'Rows to columns', tables: 'orders, customers', q: 'One row per city with the number of shipped, pending and cancelled orders as three columns.', hint: 'Count conditionally inside one GROUP BY.',
    ways: [
      { name: 'SUM(CASE ...)', pg: `SELECT c.city,
       SUM(CASE WHEN o.status = 'shipped'   THEN 1 ELSE 0 END) AS shipped,
       SUM(CASE WHEN o.status = 'pending'   THEN 1 ELSE 0 END) AS pending,
       SUM(CASE WHEN o.status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id
GROUP BY c.city;`, note: 'Works on every database. The core pivot technique (Cookbook 12.1).',
        check: { goal: 'SUM of CASE ... THEN 1 ELSE 0.', pg: /\bSUM\s*\(\s*CASE\b/i, not: /\bFILTER\b|\bPIVOT\b/i, notText: 'FILTER or PIVOT' } },
      { name: 'COUNT(CASE ...)', pg: `SELECT c.city,
       COUNT(CASE WHEN o.status = 'shipped'   THEN 1 END) AS shipped,
       COUNT(CASE WHEN o.status = 'pending'   THEN 1 END) AS pending,
       COUNT(CASE WHEN o.status = 'cancelled' THEN 1 END) AS cancelled
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id
GROUP BY c.city;`, note: 'No ELSE, so non-matching rows give NULL, and COUNT skips NULLs.',
        check: { goal: 'COUNT of CASE with no ELSE.', pg: /\bCOUNT\s*\(\s*CASE\b/i, not: /\bSUM\s*\(\s*CASE\b|\bFILTER\b|\bPIVOT\b/i, notText: 'SUM(CASE), FILTER or PIVOT' } },
      { name: 'FILTER / PIVOT', pg: `SELECT c.city,
       COUNT(*) FILTER (WHERE o.status = 'shipped')   AS shipped,
       COUNT(*) FILTER (WHERE o.status = 'pending')   AS pending,
       COUNT(*) FILTER (WHERE o.status = 'cancelled') AS cancelled
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id
GROUP BY c.city;`, ss: `SELECT city, [shipped], [pending], [cancelled]
FROM (
  SELECT c.city, o.status, o.order_id
  FROM orders o JOIN customers c ON c.customer_id = o.customer_id
) src
PIVOT (COUNT(order_id) FOR status IN ([shipped], [pending], [cancelled])) p;`, note: 'Each database’s own syntax: FILTER in PostgreSQL, the PIVOT operator in SQL Server.',
        check: { goal: 'PostgreSQL: FILTER (WHERE ...). SQL Server: the PIVOT operator.', pg: /\bFILTER\s*\(\s*WHERE\b/i, ss: /\bPIVOT\s*\(/i, not: /\bCASE\b/i, notText: 'CASE' } }
    ] },
  { title: 'Rate per group', tables: 'orders, customers', q: 'For each city, the percent of orders that were cancelled, rounded to 1 decimal.', hint: 'A rate is (matching rows) / (all rows). Avoid integer division.',
    ways: [
      { name: 'AVG of 1/0', pg: `SELECT c.city,
       ROUND(100.0 * AVG(CASE WHEN o.status = 'cancelled' THEN 1 ELSE 0 END), 1) AS pct_cancelled
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id
GROUP BY c.city;`, note: 'The average of a 1/0 flag is the share of 1s. A neat trick interviewers like.',
        check: { goal: 'AVG of a CASE that returns 1 or 0.', pg: /\bAVG\s*\(\s*CASE\b/i } },
      { name: 'SUM / COUNT', pg: `SELECT c.city,
       ROUND(100.0 * SUM(CASE WHEN o.status = 'cancelled' THEN 1 ELSE 0 END) / COUNT(*), 1) AS pct_cancelled
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id
GROUP BY c.city;`, note: 'The same rate written out explicitly.',
        check: { goal: 'Divide the cancelled count by COUNT(*).', pg: /\/\s*COUNT\s*\(\s*\*\s*\)/i, not: /\bAVG\s*\(/i, notText: 'AVG' } }
    ] },
  { title: 'Unpivot columns to rows', tables: 'orders', q: 'For customer 1, show two rows: (status, total) for shipped and pending, starting from a one-row summary with columns shipped_total and pending_total.', hint: 'First build the one-row summary with conditional SUMs. Then turn its two columns into two rows.',
    ways: [
      { name: 'UNION ALL', pg: `WITH s AS (
  SELECT SUM(CASE WHEN status = 'shipped' THEN amount ELSE 0 END) AS shipped_total,
         SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END) AS pending_total
  FROM orders WHERE customer_id = 1
)
SELECT 'shipped' AS status, shipped_total AS total FROM s
UNION ALL
SELECT 'pending', pending_total FROM s;`, note: 'One SELECT per column. Simple, but long with many columns (Cookbook 12.3).',
        check: { goal: 'One SELECT per column, stacked with UNION ALL.', pg: /\bUNION\s+ALL\b/i, not: /\bLATERAL\b|\bAPPLY\b|\bUNPIVOT\b/i, notText: 'LATERAL, APPLY or UNPIVOT' } },
      { name: 'LATERAL / CROSS APPLY VALUES', pg: `WITH s AS (
  SELECT SUM(CASE WHEN status = 'shipped' THEN amount ELSE 0 END) AS shipped_total,
         SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END) AS pending_total
  FROM orders WHERE customer_id = 1
)
SELECT v.status, v.total
FROM s
CROSS JOIN LATERAL (VALUES ('shipped', s.shipped_total),
                           ('pending', s.pending_total)) AS v(status, total);`, ss: `WITH s AS (
  SELECT SUM(CASE WHEN status = 'shipped' THEN amount ELSE 0 END) AS shipped_total,
         SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END) AS pending_total
  FROM orders WHERE customer_id = 1
)
SELECT v.status, v.total
FROM s
CROSS APPLY (VALUES ('shipped', s.shipped_total),
                    ('pending', s.pending_total)) AS v(status, total);`, note: 'Reads the summary once and emits one row per pair. The cleanest unpivot in both databases.',
        check: { goal: 'PostgreSQL: CROSS JOIN LATERAL (VALUES ...). SQL Server: CROSS APPLY (VALUES ...).', pg: /\bLATERAL\s*\(\s*VALUES\b/i, ss: /\bAPPLY\s*\(\s*VALUES\b/i } },
      { name: 'UNPIVOT (SQL Server)', pg: `-- PostgreSQL has no UNPIVOT operator.
-- Use way 1 or way 2.`, ss: `WITH s AS (
  SELECT SUM(CASE WHEN status = 'shipped' THEN amount ELSE 0 END) AS shipped,
         SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END) AS pending
  FROM orders WHERE customer_id = 1
)
SELECT status, total
FROM s
UNPIVOT (total FOR status IN (shipped, pending)) u;`, note: 'SQL Server only. The column names become the values of status.',
        check: { goal: 'SQL Server only: use the UNPIVOT operator.', pg: /\bUNPIVOT\b/i } }
    ] },
  { title: 'Tiers with a missing value', tables: 'customers, orders', q: 'Give every customer a tier from their total shipped amount: gold (300 or more), silver (100 or more), bronze (above 0), none (no shipped orders).', hint: 'Customers without shipped orders have a NULL total after a LEFT JOIN. Handle it first.',
    ways: [
      { name: 'CASE on a LEFT JOIN', pg: `SELECT c.customer_id, c.name,
       CASE WHEN s.total >= 300 THEN 'gold'
            WHEN s.total >= 100 THEN 'silver'
            WHEN s.total > 0    THEN 'bronze'
            ELSE 'none'
       END AS tier
FROM customers c
LEFT JOIN (
  SELECT customer_id, SUM(amount) AS total
  FROM orders WHERE status = 'shipped'
  GROUP BY customer_id
) s ON s.customer_id = c.customer_id;`, note: 'NULL fails every comparison, so it falls through to ELSE.',
        check: { goal: 'LEFT JOIN the totals and classify with CASE.', pg: /\bLEFT\s+(OUTER\s+)?JOIN\b[\s\S]*|\bCASE\b[\s\S]*\bLEFT\s+(OUTER\s+)?JOIN\b/i, not: /\(\s*SELECT\s+(COALESCE\s*\(\s*)?SUM\s*\([\s\S]*WHERE\s+\w+\.customer_id\s*=\s*c\.customer_id/i, notText: 'a correlated subquery' } },
      { name: 'Correlated total', pg: `SELECT customer_id, name,
       CASE WHEN total >= 300 THEN 'gold'
            WHEN total >= 100 THEN 'silver'
            WHEN total > 0    THEN 'bronze'
            ELSE 'none'
       END AS tier
FROM (
  SELECT c.customer_id, c.name,
         COALESCE((SELECT SUM(o.amount) FROM orders o
                   WHERE o.customer_id = c.customer_id AND o.status = 'shipped'), 0) AS total
  FROM customers c
) t;`, note: 'COALESCE turns "no shipped orders" into 0 before classifying.',
        check: { goal: 'Compute each total with a correlated subquery, then CASE.', pg: /\(\s*SELECT\s+SUM\s*\([\s\S]*customer_id\s*=\s*c\.customer_id/i, not: /\bJOIN\b/i, notText: 'JOIN' } }
    ] },
  { title: 'Pivot by weekday', tables: 'orders', q: 'One row with 7 columns, mon to sun, holding the number of orders placed on each weekday.', hint: 'Get the weekday number of each order, then count conditionally.',
    ways: [
      { name: 'Conditional COUNT', pg: `SELECT COUNT(CASE WHEN EXTRACT(ISODOW FROM order_date) = 1 THEN 1 END) AS mon,
       COUNT(CASE WHEN EXTRACT(ISODOW FROM order_date) = 2 THEN 1 END) AS tue,
       COUNT(CASE WHEN EXTRACT(ISODOW FROM order_date) = 3 THEN 1 END) AS wed,
       COUNT(CASE WHEN EXTRACT(ISODOW FROM order_date) = 4 THEN 1 END) AS thu,
       COUNT(CASE WHEN EXTRACT(ISODOW FROM order_date) = 5 THEN 1 END) AS fri,
       COUNT(CASE WHEN EXTRACT(ISODOW FROM order_date) = 6 THEN 1 END) AS sat,
       COUNT(CASE WHEN EXTRACT(ISODOW FROM order_date) = 7 THEN 1 END) AS sun
FROM orders;`, ss: `SELECT COUNT(CASE WHEN d = 0 THEN 1 END) AS mon,
       COUNT(CASE WHEN d = 1 THEN 1 END) AS tue,
       COUNT(CASE WHEN d = 2 THEN 1 END) AS wed,
       COUNT(CASE WHEN d = 3 THEN 1 END) AS thu,
       COUNT(CASE WHEN d = 4 THEN 1 END) AS fri,
       COUNT(CASE WHEN d = 5 THEN 1 END) AS sat,
       COUNT(CASE WHEN d = 6 THEN 1 END) AS sun
FROM (SELECT (DATEPART(weekday, order_date) + @@DATEFIRST + 5) % 7 AS d FROM orders) x;`, note: 'No GROUP BY: the whole table is one group, so you get one row.',
        check: { goal: 'COUNT or SUM of CASE per weekday.', pg: /\b(COUNT|SUM)\s*\(\s*CASE\b/i, not: /\bFILTER\b|\bPIVOT\b/i, notText: 'FILTER or PIVOT' } },
      { name: 'FILTER / PIVOT', pg: `SELECT COUNT(*) FILTER (WHERE EXTRACT(ISODOW FROM order_date) = 1) AS mon,
       COUNT(*) FILTER (WHERE EXTRACT(ISODOW FROM order_date) = 2) AS tue,
       COUNT(*) FILTER (WHERE EXTRACT(ISODOW FROM order_date) = 3) AS wed,
       COUNT(*) FILTER (WHERE EXTRACT(ISODOW FROM order_date) = 4) AS thu,
       COUNT(*) FILTER (WHERE EXTRACT(ISODOW FROM order_date) = 5) AS fri,
       COUNT(*) FILTER (WHERE EXTRACT(ISODOW FROM order_date) = 6) AS sat,
       COUNT(*) FILTER (WHERE EXTRACT(ISODOW FROM order_date) = 7) AS sun
FROM orders;`, ss: `SELECT [0] AS mon, [1] AS tue, [2] AS wed, [3] AS thu, [4] AS fri, [5] AS sat, [6] AS sun
FROM (SELECT order_id, (DATEPART(weekday, order_date) + @@DATEFIRST + 5) % 7 AS d FROM orders) x
PIVOT (COUNT(order_id) FOR d IN ([0],[1],[2],[3],[4],[5],[6])) p;`, note: 'Native syntax in each database.',
        check: { goal: 'PostgreSQL: FILTER. SQL Server: PIVOT.', pg: /\bFILTER\s*\(/i, ss: /\bPIVOT\s*\(/i, not: /\bCASE\b/i, notText: 'CASE' } }
    ] },
  { title: 'Compare two periods side by side', tables: 'order_items, orders, products', q: 'For each category: revenue in the first half of 2026 (Jan–Jun), in the second half (Jul–Dec), and the difference h2 − h1.', hint: 'Conditional sums give both halves in one pass.',
    ways: [
      { name: 'Conditional SUM', pg: `SELECT p.category,
       SUM(CASE WHEN o.order_date <  '2026-07-01' THEN oi.quantity * p.price ELSE 0 END) AS h1,
       SUM(CASE WHEN o.order_date >= '2026-07-01' THEN oi.quantity * p.price ELSE 0 END) AS h2,
       SUM(CASE WHEN o.order_date >= '2026-07-01' THEN oi.quantity * p.price ELSE 0 END)
     - SUM(CASE WHEN o.order_date <  '2026-07-01' THEN oi.quantity * p.price ELSE 0 END) AS change
FROM order_items oi
JOIN orders o   ON o.order_id = oi.order_id
JOIN products p ON p.product_id = oi.product_id
WHERE o.order_date >= '2026-01-01' AND o.order_date < '2027-01-01'
GROUP BY p.category;`, note: 'One scan. Wrap it in a CTE to avoid repeating the sums for the difference.',
        check: { goal: 'Both halves as SUM(CASE ...) in one GROUP BY.', pg: /\bSUM\s*\(\s*CASE\b[\s\S]*\bSUM\s*\(\s*CASE\b/i, not: /\bJOIN\s+h2\b|\bh1\s+(\w+\s+)?JOIN\b/i, notText: 'joining two CTEs' } },
      { name: 'Two CTEs joined', pg: `WITH lines AS (
  SELECT p.category, o.order_date, oi.quantity * p.price AS revenue
  FROM order_items oi
  JOIN orders o   ON o.order_id = oi.order_id
  JOIN products p ON p.product_id = oi.product_id
), h1 AS (
  SELECT category, SUM(revenue) AS h1 FROM lines
  WHERE order_date >= '2026-01-01' AND order_date < '2026-07-01' GROUP BY category
), h2 AS (
  SELECT category, SUM(revenue) AS h2 FROM lines
  WHERE order_date >= '2026-07-01' AND order_date < '2027-01-01' GROUP BY category
)
SELECT COALESCE(h1.category, h2.category) AS category,
       COALESCE(h1.h1, 0) AS h1, COALESCE(h2.h2, 0) AS h2,
       COALESCE(h2.h2, 0) - COALESCE(h1.h1, 0) AS change
FROM h1 FULL OUTER JOIN h2 ON h2.category = h1.category;`, note: 'One CTE per period. FULL OUTER JOIN keeps a category that sold in only one half.',
        check: { goal: 'One CTE per half, then join them.', pg: /\bh1\b[\s\S]*\bJOIN\s+h2\b/i, not: /\bSUM\s*\(\s*CASE\b/i, notText: 'SUM(CASE ...)' } }
    ] },
  { title: 'Buckets including empty ones', ordered: true, tables: 'orders', q: 'Histogram of order amounts in buckets of 50: 0–49.99, 50–99.99, 100–149.99, 150–199.99. Return bucket_start and order count, including buckets with 0 orders, sorted by bucket_start.', hint: 'Compute each order’s bucket, then LEFT JOIN from the full list of buckets so empty ones appear.',
    ways: [
      { name: 'FLOOR + bucket list', pg: `WITH buckets AS (SELECT * FROM (VALUES (0), (50), (100), (150)) AS b(bucket_start)),
counted AS (
  SELECT FLOOR(amount / 50) * 50 AS bucket_start, COUNT(*) AS n
  FROM orders GROUP BY FLOOR(amount / 50) * 50
)
SELECT b.bucket_start, COALESCE(c.n, 0) AS orders
FROM buckets b
LEFT JOIN counted c ON c.bucket_start = b.bucket_start
ORDER BY b.bucket_start;`, note: 'FLOOR(x / size) * size gives the start of the bucket (Cookbook 12.7). The bucket list makes empty buckets visible.',
        check: { goal: 'Compute the bucket with FLOOR(amount / 50) and LEFT JOIN from a list of buckets.', pg: /\bFLOOR\s*\(/i, not: /\bWIDTH_BUCKET\b/i, notText: 'WIDTH_BUCKET' } },
      { name: 'CASE ranges', pg: `SELECT b.bucket_start,
       COUNT(o.order_id) AS orders
FROM (VALUES (0), (50), (100), (150)) AS b(bucket_start)
LEFT JOIN orders o
  ON o.amount >= b.bucket_start AND o.amount < b.bucket_start + 50
GROUP BY b.bucket_start
ORDER BY b.bucket_start;`, note: 'Join each bucket to the orders inside its range. Works for uneven ranges too, if you store start and end.',
        check: { goal: 'LEFT JOIN orders to the bucket list on a range condition (>= and <).', pg: /\bJOIN\s+orders\b[\s\S]*>=[\s\S]*</i, not: /\bFLOOR\b|\bWIDTH_BUCKET\b/i, notText: 'FLOOR or WIDTH_BUCKET' } },
      { name: 'WIDTH_BUCKET', pg: `SELECT (g.b - 1) * 50 AS bucket_start,
       COUNT(o.order_id) AS orders
FROM generate_series(1, 4) AS g(b)
LEFT JOIN orders o ON WIDTH_BUCKET(o.amount, 0, 200, 4) = g.b
GROUP BY g.b
ORDER BY g.b;`, ss: `-- SQL Server has no WIDTH_BUCKET.
-- Use way 1 or way 2.`, note: 'PostgreSQL only: WIDTH_BUCKET(value, low, high, count) returns the bucket number.',
        check: { goal: 'PostgreSQL only: use WIDTH_BUCKET.', pg: /\bWIDTH_BUCKET\s*\(/i } }
    ] }
 ] }
];
