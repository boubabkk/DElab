module.exports = [
 { name: 'Working with dates', ref: 'Cookbook Ch. 8–9, 10.4–10.5', qs: [
  { title: 'Last 30 days', tables: 'orders', q: 'List the orders placed in the last 30 days.', hint: 'Subtract 30 days from today. Each database spells it differently.',
    ways: [ { name: 'Date arithmetic', pg: `SELECT order_id, order_date, amount
FROM orders
WHERE order_date >= CURRENT_DATE - INTERVAL '30 days';`, ss: `SELECT order_id, order_date, amount
FROM orders
WHERE order_date >= DATEADD(day, -30, CAST(GETDATE() AS date));`, note: 'Compare the raw column with a computed boundary, so an index on order_date can be used.' } ] },
  { title: 'Days between two dates', tables: 'customers, orders', q: 'For each customer who has ordered, show the number of days between signup_date and their first order.', hint: 'First order = MIN(order_date). Cast it to a date before subtracting.',
    ways: [
      { name: 'GROUP BY + MIN', pg: `SELECT c.customer_id,
       MIN(o.order_date)::date - c.signup_date AS days_to_first_order
FROM customers c
JOIN orders o ON o.customer_id = c.customer_id
GROUP BY c.customer_id, c.signup_date;`, ss: `SELECT c.customer_id,
       DATEDIFF(day, c.signup_date, MIN(o.order_date)) AS days_to_first_order
FROM customers c
JOIN orders o ON o.customer_id = c.customer_id
GROUP BY c.customer_id, c.signup_date;`, note: 'PostgreSQL: date minus date gives a number of days. SQL Server: DATEDIFF(day, start, end).',
        check: { goal: 'JOIN, GROUP BY customer and use MIN(order_date).', pg: /\bGROUP\s+BY\b/i, not: /\(\s*SELECT\s+MIN\b/i, notText: 'a MIN subquery' } },
      { name: 'Correlated MIN', pg: `SELECT c.customer_id,
       (SELECT MIN(o.order_date) FROM orders o WHERE o.customer_id = c.customer_id)::date
         - c.signup_date AS days_to_first_order
FROM customers c
WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id);`, ss: `SELECT c.customer_id,
       DATEDIFF(day, c.signup_date,
                (SELECT MIN(o.order_date) FROM orders o WHERE o.customer_id = c.customer_id)) AS days_to_first_order
FROM customers c
WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id);`, note: 'One lookup per customer. EXISTS removes customers who never ordered.',
        check: { goal: 'Find the first order with a correlated MIN subquery.', pg: /\(\s*SELECT\s+MIN\b/i, not: /\bGROUP\s+BY\b/i, notText: 'GROUP BY' } }
    ] },
  { title: 'Weekday names in order', ordered: true, tables: 'orders', q: 'Count orders by weekday name, Monday first. Return the weekday name and the count.', hint: 'Sort by the day number, not by the name.',
    ways: [ { name: 'Name + number', pg: `SELECT TO_CHAR(order_date, 'FMDay') AS weekday, COUNT(*) AS orders
FROM orders
GROUP BY TO_CHAR(order_date, 'FMDay'), EXTRACT(ISODOW FROM order_date)
ORDER BY EXTRACT(ISODOW FROM order_date);`, ss: `SELECT DATENAME(weekday, order_date) AS weekday, COUNT(*) AS orders
FROM orders
GROUP BY DATENAME(weekday, order_date),
         (DATEPART(weekday, order_date) + @@DATEFIRST + 5) % 7
ORDER BY (DATEPART(weekday, order_date) + @@DATEFIRST + 5) % 7;`, note: 'Group by both the name and the number, then sort by the number. In SQL Server the formula makes Monday 0 whatever the DATEFIRST setting.' } ] },
  { title: 'Within N days of an event', tables: 'customers, orders', q: 'List the customers who placed an order within 30 days of signing up.', hint: 'Compare each order date with signup_date + 30 days.',
    ways: [
      { name: 'EXISTS', pg: `SELECT c.customer_id, c.name
FROM customers c
WHERE EXISTS (
  SELECT 1 FROM orders o
  WHERE o.customer_id = c.customer_id
    AND o.order_date < c.signup_date + INTERVAL '30 days'
);`, ss: `SELECT c.customer_id, c.name
FROM customers c
WHERE EXISTS (
  SELECT 1 FROM orders o
  WHERE o.customer_id = c.customer_id
    AND o.order_date < DATEADD(day, 30, c.signup_date)
);`, note: 'Returns each customer once, however many early orders they have.',
        check: { goal: 'Use EXISTS.', pg: /\bEXISTS\b/i, not: /\bJOIN\b/i, notText: 'JOIN' } },
      { name: 'JOIN + DISTINCT', pg: `SELECT DISTINCT c.customer_id, c.name
FROM customers c
JOIN orders o ON o.customer_id = c.customer_id
WHERE o.order_date < c.signup_date + INTERVAL '30 days';`, ss: `SELECT DISTINCT c.customer_id, c.name
FROM customers c
JOIN orders o ON o.customer_id = c.customer_id
WHERE o.order_date < DATEADD(day, 30, c.signup_date);`, note: 'Needs DISTINCT because one customer can have several qualifying orders.',
        check: { goal: 'JOIN and remove duplicates.', pg: /\bJOIN\b/i, not: /\bEXISTS\b/i, notText: 'EXISTS' } }
    ] },
  { title: 'Average gap between events', tables: 'orders', q: 'For each customer with at least 2 orders, the average number of days between consecutive orders, rounded to 1 decimal.', hint: 'Either compute each gap with LAG, or notice that the gaps add up to last minus first.',
    ways: [
      { name: 'LAG then AVG', pg: `WITH gaps AS (
  SELECT customer_id,
         EXTRACT(EPOCH FROM order_date - LAG(order_date) OVER (PARTITION BY customer_id ORDER BY order_date)) / 86400 AS gap_days
  FROM orders
)
SELECT customer_id, ROUND(AVG(gap_days), 1) AS avg_gap_days
FROM gaps
WHERE gap_days IS NOT NULL
GROUP BY customer_id;`, ss: `WITH gaps AS (
  SELECT customer_id,
         DATEDIFF(second, LAG(order_date) OVER (PARTITION BY customer_id ORDER BY order_date), order_date) / 86400.0 AS gap_days
  FROM orders
)
SELECT customer_id, ROUND(AVG(gap_days), 1) AS avg_gap_days
FROM gaps
WHERE gap_days IS NOT NULL
GROUP BY customer_id;`, note: 'Each gap is computed explicitly. Easy to extend to median or max gap.',
        check: { goal: 'Compute each gap with LAG, then average.', pg: /\bLAG\s*\(/i } },
      { name: '(last − first) / (n − 1)', pg: `SELECT customer_id,
       ROUND(EXTRACT(EPOCH FROM MAX(order_date) - MIN(order_date)) / 86400 / (COUNT(*) - 1), 1) AS avg_gap_days
FROM orders
GROUP BY customer_id
HAVING COUNT(*) >= 2;`, ss: `SELECT customer_id,
       ROUND(DATEDIFF(second, MIN(order_date), MAX(order_date)) / 86400.0 / (COUNT(*) - 1), 1) AS avg_gap_days
FROM orders
GROUP BY customer_id
HAVING COUNT(*) >= 2;`, note: 'The gaps telescope: their sum is last minus first. One GROUP BY, no window. A great "aha" in interviews.',
        check: { goal: 'Use MAX − MIN divided by COUNT(*) − 1, no window function.', pg: /\bMAX\s*\([\s\S]*\bMIN\s*\(|\bMIN\s*\([\s\S]*\bMAX\s*\(/i, not: /\bLAG\b|\bOVER\s*\(/i, notText: 'LAG or a window function' } }
    ] },
  { title: 'Find missing days', ordered: true, tables: 'orders', q: 'List the days of November 2026 that have no orders at all, in date order.', hint: 'You cannot find missing rows in the table itself. Generate every day of the month first.',
    ways: [
      { name: 'Calendar + NOT EXISTS', pg: `SELECT d::date AS day
FROM generate_series('2026-11-01'::date, '2026-11-30'::date, INTERVAL '1 day') AS d
WHERE NOT EXISTS (
  SELECT 1 FROM orders o
  WHERE o.order_date >= d AND o.order_date < d + INTERVAL '1 day'
)
ORDER BY day;`, ss: `WITH days AS (
  SELECT CAST('2026-11-01' AS date) AS d
  UNION ALL
  SELECT DATEADD(day, 1, d) FROM days WHERE d < '2026-11-30'
)
SELECT d AS day
FROM days
WHERE NOT EXISTS (
  SELECT 1 FROM orders o
  WHERE o.order_date >= d AND o.order_date < DATEADD(day, 1, d)
)
ORDER BY day;`, note: 'Generate what should exist, then remove what does (Cookbook 10.4).',
        check: { goal: 'Generate the days, then keep those with NOT EXISTS.', pg: /\bNOT\s+EXISTS\b/i, not: /\bLEFT\s+(OUTER\s+)?JOIN\b|\bEXCEPT\b/i, notText: 'LEFT JOIN or EXCEPT' } },
      { name: 'Calendar + LEFT JOIN', pg: `SELECT d::date AS day
FROM generate_series('2026-11-01'::date, '2026-11-30'::date, INTERVAL '1 day') AS d
LEFT JOIN orders o ON o.order_date::date = d::date
WHERE o.order_id IS NULL
ORDER BY day;`, ss: `WITH days AS (
  SELECT CAST('2026-11-01' AS date) AS d
  UNION ALL
  SELECT DATEADD(day, 1, d) FROM days WHERE d < '2026-11-30'
)
SELECT d AS day
FROM days
LEFT JOIN orders o ON CAST(o.order_date AS date) = d
WHERE o.order_id IS NULL
ORDER BY day;`, note: 'The anti-join pattern again: keep calendar days where no order matched.',
        check: { goal: 'LEFT JOIN orders to the calendar and keep the NULL matches.', pg: /\bLEFT\s+(OUTER\s+)?JOIN\b[\s\S]*\bIS\s+NULL\b/i, not: /\bEXISTS\b|\bEXCEPT\b/i, notText: 'EXISTS or EXCEPT' } },
      { name: 'Calendar EXCEPT order days', pg: `SELECT d::date AS day
FROM generate_series('2026-11-01'::date, '2026-11-30'::date, INTERVAL '1 day') AS d
EXCEPT
SELECT order_date::date FROM orders
ORDER BY day;`, ss: `WITH days AS (
  SELECT CAST('2026-11-01' AS date) AS d
  UNION ALL
  SELECT DATEADD(day, 1, d) FROM days WHERE d < '2026-11-30'
)
SELECT d AS day FROM days
EXCEPT
SELECT CAST(order_date AS date) FROM orders
ORDER BY day;`, note: 'Set difference between all days and order days. Very short.',
        check: { goal: 'All days EXCEPT the days that have orders.', pg: /\bEXCEPT\b/i, not: /\bEXISTS\b|\bJOIN\b/i, notText: 'EXISTS or JOIN' } }
    ] },
  { title: 'Fill missing months with 0', ordered: true, tables: 'orders', q: 'Shipped revenue for every month from January to December 2026, with 0 for empty months, sorted by month (first day of the month).', hint: 'Generate the 12 month starts, then LEFT JOIN the monthly totals.',
    ways: [
      { name: 'Series of months', pg: `SELECT m::date AS month, COALESCE(SUM(o.amount), 0) AS revenue
FROM generate_series('2026-01-01'::date, '2026-12-01'::date, INTERVAL '1 month') AS m
LEFT JOIN orders o
  ON o.order_date >= m AND o.order_date < m + INTERVAL '1 month'
 AND o.status = 'shipped'
GROUP BY m
ORDER BY m;`, ss: `WITH months AS (
  SELECT CAST('2026-01-01' AS date) AS m
  UNION ALL
  SELECT DATEADD(month, 1, m) FROM months WHERE m < '2026-12-01'
)
SELECT m AS month, COALESCE(SUM(o.amount), 0) AS revenue
FROM months
LEFT JOIN orders o
  ON o.order_date >= m AND o.order_date < DATEADD(month, 1, m)
 AND o.status = 'shipped'
GROUP BY m
ORDER BY m;`, note: 'The status filter sits in ON, not WHERE, so empty months survive the LEFT JOIN.',
        check: { goal: 'PostgreSQL: generate_series of months. SQL Server: a recursive CTE.', pg: /\bgenerate_series\s*\(/i, ss: /\bUNION\s+ALL\b/i, not: /\bRECURSIVE\b/i, notText: 'a recursive CTE' } },
      { name: 'Recursive months', pg: `WITH RECURSIVE months AS (
  SELECT DATE '2026-01-01' AS m
  UNION ALL
  SELECT (m + INTERVAL '1 month')::date FROM months WHERE m < DATE '2026-12-01'
), rev AS (
  SELECT DATE_TRUNC('month', order_date)::date AS m, SUM(amount) AS revenue
  FROM orders WHERE status = 'shipped'
  GROUP BY 1
)
SELECT months.m AS month, COALESCE(rev.revenue, 0) AS revenue
FROM months LEFT JOIN rev ON rev.m = months.m
ORDER BY months.m;`, ss: `-- In SQL Server, way 1 already uses a recursive CTE.
-- This way is the PostgreSQL version of the same pattern.`, note: 'The same recursive pattern as SQL Server way 1, with the RECURSIVE keyword PostgreSQL requires.',
        check: { goal: 'PostgreSQL: WITH RECURSIVE months.', pg: /\bWITH\s+RECURSIVE\b/i, ss: /\bUNION\s+ALL\b/i, not: /\bgenerate_series\b/i, notText: 'generate_series' } }
    ] },
  { title: 'Month over month change', ordered: true, tables: 'orders', q: 'For each month of 2026 that has shipped orders: revenue and the change from the previous month that had sales (NULL for the first). Sort by month.', hint: 'Compute monthly revenue first, then look one row back.',
    ways: [
      { name: 'LAG', pg: `WITH monthly AS (
  SELECT DATE_TRUNC('month', order_date) AS month, SUM(amount) AS revenue
  FROM orders WHERE status = 'shipped'
  GROUP BY 1
)
SELECT month, revenue,
       revenue - LAG(revenue) OVER (ORDER BY month) AS change
FROM monthly
ORDER BY month;`, ss: `WITH monthly AS (
  SELECT DATEFROMPARTS(YEAR(order_date), MONTH(order_date), 1) AS month, SUM(amount) AS revenue
  FROM orders WHERE status = 'shipped'
  GROUP BY DATEFROMPARTS(YEAR(order_date), MONTH(order_date), 1)
)
SELECT month, revenue,
       revenue - LAG(revenue) OVER (ORDER BY month) AS change
FROM monthly
ORDER BY month;`, note: 'LAG reads the previous row in the window order.',
        check: { goal: 'Use LAG over the monthly rows.', pg: /\bLAG\s*\(/i } },
      { name: 'Self-join on the previous row', pg: `WITH monthly AS (
  SELECT DATE_TRUNC('month', order_date) AS month, SUM(amount) AS revenue,
         ROW_NUMBER() OVER (ORDER BY DATE_TRUNC('month', order_date)) AS rn
  FROM orders WHERE status = 'shipped'
  GROUP BY 1
)
SELECT cur.month, cur.revenue, cur.revenue - prev.revenue AS change
FROM monthly cur
LEFT JOIN monthly prev ON prev.rn = cur.rn - 1
ORDER BY cur.month;`, note: 'How it was done before window functions. Still useful when you must compare with a row that is not simply the previous one.',
        check: { goal: 'Number the months and LEFT JOIN each month to row number − 1. No LAG.', pg: /\bJOIN\b[\s\S]*-\s*1/i, not: /\bLAG\b|\bLEAD\b/i, notText: 'LAG or LEAD' } }
    ] },
  { title: 'Rolling window of time', ordered: true, tables: 'orders', q: 'For each order, count how many orders the same customer placed in the 30 days before it (excluding the order itself). Sort by customer_id, then order_date.', hint: 'A row-based window frame counts rows, not days. You need a range of time.',
    ways: [
      { name: 'Correlated COUNT', pg: `SELECT o.order_id, o.customer_id, o.order_date,
       (SELECT COUNT(*) FROM orders o2
        WHERE o2.customer_id = o.customer_id
          AND o2.order_date <  o.order_date
          AND o2.order_date >= o.order_date - INTERVAL '30 days') AS orders_prev_30d
FROM orders o
ORDER BY o.customer_id, o.order_date;`, ss: `SELECT o.order_id, o.customer_id, o.order_date,
       (SELECT COUNT(*) FROM orders o2
        WHERE o2.customer_id = o.customer_id
          AND o2.order_date <  o.order_date
          AND o2.order_date >= DATEADD(day, -30, o.order_date)) AS orders_prev_30d
FROM orders o
ORDER BY o.customer_id, o.order_date;`, note: 'Works in every database. With an index on (customer_id, order_date) it is fast.',
        check: { goal: 'Count earlier orders with a correlated subquery.', pg: /\(\s*SELECT\s+COUNT\b/i, not: /\bOVER\s*\(/i, notText: 'a window function' } },
      { name: 'RANGE window (PostgreSQL)', pg: `SELECT order_id, customer_id, order_date,
       COUNT(*) OVER (PARTITION BY customer_id ORDER BY order_date
                      RANGE BETWEEN INTERVAL '30 days' PRECEDING AND CURRENT ROW) - 1 AS orders_prev_30d
FROM orders
ORDER BY customer_id, order_date;`, ss: `-- SQL Server does not support RANGE with an interval.
-- Use way 1.`, note: 'A time-based frame. The -1 removes the current order. PostgreSQL only.',
        check: { goal: 'PostgreSQL: a window with RANGE BETWEEN INTERVAL ... PRECEDING.', pg: /\bRANGE\s+BETWEEN\s+INTERVAL\b/i } }
    ] }
 ] }
];
