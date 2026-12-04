module.exports = [
 { name: 'LAG, LEAD and running totals', ref: 'Cookbook 10.2, 11.7–11.8, 12.19', qs: [
  { title: 'Previous row value', tables: 'orders', q: 'Show each order with the same customer’s previous order amount (NULL for their first order).', hint: 'Look one row back within the customer, ordered by date.',
    ways: [
      { name: 'LAG', pg: `SELECT customer_id, order_id, order_date, amount,
       LAG(amount) OVER (PARTITION BY customer_id ORDER BY order_date, order_id) AS prev_amount
FROM orders;`, note: 'LAG(column) reads the previous row in the window order.',
        check: { goal: 'Use LAG.', pg: /\bLAG\s*\(/i } },
      { name: 'Correlated lookup', pg: `SELECT o.customer_id, o.order_id, o.order_date, o.amount,
       (SELECT o2.amount FROM orders o2
        WHERE o2.customer_id = o.customer_id
          AND (o2.order_date < o.order_date OR (o2.order_date = o.order_date AND o2.order_id < o.order_id))
        ORDER BY o2.order_date DESC, o2.order_id DESC
        LIMIT 1) AS prev_amount
FROM orders o;`, ss: `SELECT o.customer_id, o.order_id, o.order_date, o.amount,
       (SELECT TOP 1 o2.amount FROM orders o2
        WHERE o2.customer_id = o.customer_id
          AND (o2.order_date < o.order_date OR (o2.order_date = o.order_date AND o2.order_id < o.order_id))
        ORDER BY o2.order_date DESC, o2.order_id DESC) AS prev_amount
FROM orders o;`, note: 'Find the latest earlier order for the same customer. What people wrote before window functions.',
        check: { goal: 'Fetch the previous order with a subquery. No window function.', pg: /\(\s*SELECT\b[\s\S]*\bORDER\s+BY\b/i, not: /\bOVER\s*\(/i, notText: 'a window function' } }
    ] },
  { title: 'Next row value', tables: 'orders', q: 'For each order, show the date of the same customer’s next order (NULL for their last).', hint: 'The mirror of LAG.',
    ways: [
      { name: 'LEAD', pg: `SELECT customer_id, order_id, order_date,
       LEAD(order_date) OVER (PARTITION BY customer_id ORDER BY order_date, order_id) AS next_order_date
FROM orders;`, note: 'LEAD looks forward.',
        check: { goal: 'Use LEAD.', pg: /\bLEAD\s*\(/i } },
      { name: 'Correlated MIN', pg: `SELECT o.customer_id, o.order_id, o.order_date,
       (SELECT MIN(o2.order_date) FROM orders o2
        WHERE o2.customer_id = o.customer_id AND o2.order_date > o.order_date) AS next_order_date
FROM orders o;`, note: 'The next date is the smallest later date. Simple and correct when dates are unique per customer.',
        check: { goal: 'The smallest later date, with a MIN subquery.', pg: /\(\s*SELECT\s+MIN\b/i, not: /\bOVER\s*\(/i, notText: 'a window function' } }
    ] },
  { title: 'Running total', ordered: true, tables: 'orders', q: 'Daily shipped revenue for 2026 and its running total, sorted by day.', hint: 'Group by day first, then accumulate.',
    ways: [
      { name: 'SUM() OVER', pg: `WITH daily AS (
  SELECT order_date::date AS day, SUM(amount) AS revenue
  FROM orders
  WHERE status = 'shipped' AND order_date >= '2026-01-01' AND order_date < '2027-01-01'
  GROUP BY order_date::date
)
SELECT day, revenue,
       SUM(revenue) OVER (ORDER BY day ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running_total
FROM daily
ORDER BY day;`, ss: `WITH daily AS (
  SELECT CAST(order_date AS date) AS day, SUM(amount) AS revenue
  FROM orders
  WHERE status = 'shipped' AND order_date >= '2026-01-01' AND order_date < '2027-01-01'
  GROUP BY CAST(order_date AS date)
)
SELECT day, revenue,
       SUM(revenue) OVER (ORDER BY day ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running_total
FROM daily
ORDER BY day;`, note: 'Write the ROWS frame explicitly. The default (RANGE) treats tied ORDER BY values as one step.',
        check: { goal: 'SUM(...) OVER (ORDER BY day ...).', pg: /\bSUM\s*\([\s\S]*\bOVER\s*\(\s*ORDER\s+BY\b/i } },
      { name: 'Self-join', pg: `WITH daily AS (
  SELECT order_date::date AS day, SUM(amount) AS revenue
  FROM orders
  WHERE status = 'shipped' AND order_date >= '2026-01-01' AND order_date < '2027-01-01'
  GROUP BY order_date::date
)
SELECT d1.day, d1.revenue, SUM(d2.revenue) AS running_total
FROM daily d1
JOIN daily d2 ON d2.day <= d1.day
GROUP BY d1.day, d1.revenue
ORDER BY d1.day;`, ss: `WITH daily AS (
  SELECT CAST(order_date AS date) AS day, SUM(amount) AS revenue
  FROM orders
  WHERE status = 'shipped' AND order_date >= '2026-01-01' AND order_date < '2027-01-01'
  GROUP BY CAST(order_date AS date)
)
SELECT d1.day, d1.revenue, SUM(d2.revenue) AS running_total
FROM daily d1
JOIN daily d2 ON d2.day <= d1.day
GROUP BY d1.day, d1.revenue
ORDER BY d1.day;`, note: 'Each day joins to all earlier days. Correct, but the work grows with the square of the row count.',
        check: { goal: 'Join the daily table to itself on d2.day <= d1.day and SUM. No window function.', pg: /\bJOIN\s+daily\b[\s\S]*<=/i, not: /\bOVER\s*\(/i, notText: 'a window function' } }
    ] },
  { title: 'Difference from the previous row', tables: 'orders', q: 'For each order, the change in amount compared with the same customer’s previous order.', hint: 'Subtract the previous amount from the current one.',
    ways: [ { name: 'amount − LAG(amount)', pg: `SELECT customer_id, order_id, amount,
       amount - LAG(amount) OVER (PARTITION BY customer_id ORDER BY order_date, order_id) AS change
FROM orders;`, note: 'NULL for the first order, because there is nothing to compare with.' } ] },
  { title: 'Running total that resets', ordered: true, tables: 'orders', q: 'Running total of shipped amounts within each month (it starts again on the 1st). Return order_id, order_date and month_to_date, sorted by order_date.', hint: 'Partition the running total by month.',
    ways: [
      { name: 'PARTITION BY month', pg: `SELECT order_id, order_date,
       SUM(amount) OVER (PARTITION BY DATE_TRUNC('month', order_date)
                         ORDER BY order_date, order_id
                         ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS month_to_date
FROM orders
WHERE status = 'shipped'
ORDER BY order_date;`, ss: `SELECT order_id, order_date,
       SUM(amount) OVER (PARTITION BY YEAR(order_date), MONTH(order_date)
                         ORDER BY order_date, order_id
                         ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS month_to_date
FROM orders
WHERE status = 'shipped'
ORDER BY order_date;`, note: 'PARTITION BY is what makes the total reset.',
        check: { goal: 'SUM(...) OVER (PARTITION BY the month ...).', pg: /\bOVER\s*\(\s*PARTITION\s+BY\b/i } },
      { name: 'Correlated SUM', pg: `SELECT o.order_id, o.order_date,
       (SELECT SUM(o2.amount) FROM orders o2
        WHERE o2.status = 'shipped'
          AND DATE_TRUNC('month', o2.order_date) = DATE_TRUNC('month', o.order_date)
          AND (o2.order_date < o.order_date OR (o2.order_date = o.order_date AND o2.order_id <= o.order_id))) AS month_to_date
FROM orders o
WHERE o.status = 'shipped'
ORDER BY o.order_date;`, ss: `SELECT o.order_id, o.order_date,
       (SELECT SUM(o2.amount) FROM orders o2
        WHERE o2.status = 'shipped'
          AND YEAR(o2.order_date) = YEAR(o.order_date) AND MONTH(o2.order_date) = MONTH(o.order_date)
          AND (o2.order_date < o.order_date OR (o2.order_date = o.order_date AND o2.order_id <= o.order_id))) AS month_to_date
FROM orders o
WHERE o.status = 'shipped'
ORDER BY o.order_date;`, note: 'Sum of earlier orders in the same month. Portable, slower.',
        check: { goal: 'Sum the earlier orders of the same month with a subquery.', pg: /\(\s*SELECT\s+SUM\b/i, not: /\bOVER\s*\(/i, notText: 'a window function' } }
    ] },
  { title: 'Moving average', ordered: true, tables: 'orders', q: 'Daily shipped revenue with the average of the current day and the 2 previous sales days (3-row moving average), rounded to 2 decimals. Sort by day.', hint: 'A frame of 2 PRECEDING plus the current row is 3 rows.',
    ways: [
      { name: 'Window frame', pg: `WITH daily AS (
  SELECT order_date::date AS day, SUM(amount) AS revenue
  FROM orders WHERE status = 'shipped'
  GROUP BY order_date::date
)
SELECT day, revenue,
       ROUND(AVG(revenue) OVER (ORDER BY day ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 2) AS avg_3
FROM daily
ORDER BY day;`, ss: `WITH daily AS (
  SELECT CAST(order_date AS date) AS day, SUM(amount) AS revenue
  FROM orders WHERE status = 'shipped'
  GROUP BY CAST(order_date AS date)
)
SELECT day, revenue,
       ROUND(AVG(revenue) OVER (ORDER BY day ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 2) AS avg_3
FROM daily
ORDER BY day;`, note: 'ROWS counts rows, not calendar days (Cookbook 12.19).',
        check: { goal: 'AVG(...) OVER with ROWS BETWEEN 2 PRECEDING AND CURRENT ROW.', pg: /\bROWS\s+BETWEEN\s+2\s+PRECEDING\b/i } },
      { name: 'Numbered self-join', pg: `WITH daily AS (
  SELECT order_date::date AS day, SUM(amount) AS revenue,
         ROW_NUMBER() OVER (ORDER BY order_date::date) AS rn
  FROM orders WHERE status = 'shipped'
  GROUP BY order_date::date
)
SELECT d1.day, d1.revenue, ROUND(AVG(d2.revenue), 2) AS avg_3
FROM daily d1
JOIN daily d2 ON d2.rn BETWEEN d1.rn - 2 AND d1.rn
GROUP BY d1.day, d1.revenue
ORDER BY d1.day;`, ss: `WITH daily AS (
  SELECT CAST(order_date AS date) AS day, SUM(amount) AS revenue,
         ROW_NUMBER() OVER (ORDER BY CAST(order_date AS date)) AS rn
  FROM orders WHERE status = 'shipped'
  GROUP BY CAST(order_date AS date)
)
SELECT d1.day, d1.revenue, ROUND(AVG(d2.revenue), 2) AS avg_3
FROM daily d1
JOIN daily d2 ON d2.rn BETWEEN d1.rn - 2 AND d1.rn
GROUP BY d1.day, d1.revenue
ORDER BY d1.day;`, note: 'Number the days, then join each day to itself and the two before. Shows what the frame does.',
        check: { goal: 'Number the days and join each to rn − 2 .. rn. No AVG(...) OVER.', pg: /\bBETWEEN\s+\w+\.rn\s*-\s*2\b/i, not: /\bAVG\s*\([^)]*\)\s*OVER\b/i, notText: 'AVG(...) OVER' } }
    ] },
  { title: 'Percent change', ordered: true, tables: 'orders', q: 'Daily shipped revenue and the percent change from the previous sales day, rounded to 1 decimal. Sort by day.', hint: 'Guard against dividing by zero with NULLIF.',
    ways: [ { name: 'LAG + NULLIF', pg: `WITH daily AS (
  SELECT order_date::date AS day, SUM(amount) AS revenue
  FROM orders WHERE status = 'shipped'
  GROUP BY order_date::date
)
SELECT day, revenue,
       ROUND(100.0 * (revenue - LAG(revenue) OVER (ORDER BY day))
             / NULLIF(LAG(revenue) OVER (ORDER BY day), 0), 1) AS pct_change
FROM daily
ORDER BY day;`, ss: `WITH daily AS (
  SELECT CAST(order_date AS date) AS day, SUM(amount) AS revenue
  FROM orders WHERE status = 'shipped'
  GROUP BY CAST(order_date AS date)
)
SELECT day, revenue,
       ROUND(100.0 * (revenue - LAG(revenue) OVER (ORDER BY day))
             / NULLIF(LAG(revenue) OVER (ORDER BY day), 0), 1) AS pct_change
FROM daily
ORDER BY day;`, note: 'NULLIF(x, 0) turns a zero into NULL, so the division returns NULL instead of failing.' } ] },
  { title: 'Every step increases', tables: 'orders', q: 'Find the customers with at least 2 orders where every order is larger than their previous order.', hint: 'Compare each order with the previous one, then require that no comparison failed.',
    ways: [
      { name: 'LAG + HAVING', pg: `WITH steps AS (
  SELECT customer_id, amount,
         LAG(amount) OVER (PARTITION BY customer_id ORDER BY order_date, order_id) AS prev
  FROM orders
)
SELECT customer_id
FROM steps
GROUP BY customer_id
HAVING COUNT(*) >= 2
   AND SUM(CASE WHEN prev IS NOT NULL AND amount <= prev THEN 1 ELSE 0 END) = 0;`, note: 'Count the failed steps; zero failures means always increasing.',
        check: { goal: 'LAG, then GROUP BY with a HAVING that allows zero failed steps.', pg: /\bLAG\s*\([\s\S]*\bHAVING\b/i } },
      { name: 'NOT EXISTS a decrease', pg: `SELECT o.customer_id
FROM orders o
GROUP BY o.customer_id
HAVING COUNT(*) >= 2
   AND NOT EXISTS (
     SELECT 1 FROM orders a JOIN orders b
       ON b.customer_id = a.customer_id
      AND (b.order_date > a.order_date OR (b.order_date = a.order_date AND b.order_id > a.order_id))
     WHERE a.customer_id = o.customer_id
       AND b.amount <= a.amount
       AND NOT EXISTS (
         SELECT 1 FROM orders m
         WHERE m.customer_id = a.customer_id
           AND (m.order_date > a.order_date OR (m.order_date = a.order_date AND m.order_id > a.order_id))
           AND (m.order_date < b.order_date OR (m.order_date = b.order_date AND m.order_id < b.order_id))
       )
   );`, note: 'Pairs each order with the very next one (nothing in between) and looks for a decrease. Correct, but hard to read: it shows why LAG exists.',
        check: { goal: 'Look for a decreasing consecutive pair with NOT EXISTS. No window function.', pg: /\bNOT\s+EXISTS\b/i, not: /\bOVER\s*\(/i, notText: 'a window function' } }
    ] },
  { title: 'First and last in one row', tables: 'orders', q: 'For each customer, one row with the amount of their first order and the amount of their last order.', hint: 'FIRST_VALUE and LAST_VALUE need the right frame, or you can number the orders both ways.',
    ways: [
      { name: 'FIRST_VALUE / LAST_VALUE', pg: `SELECT DISTINCT customer_id,
       FIRST_VALUE(amount) OVER w AS first_amount,
       LAST_VALUE(amount)  OVER w AS last_amount
FROM orders
WINDOW w AS (PARTITION BY customer_id ORDER BY order_date, order_id
             ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING);`, ss: `SELECT DISTINCT customer_id,
       FIRST_VALUE(amount) OVER (PARTITION BY customer_id ORDER BY order_date, order_id
                                 ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING) AS first_amount,
       LAST_VALUE(amount)  OVER (PARTITION BY customer_id ORDER BY order_date, order_id
                                 ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING) AS last_amount
FROM orders;`, note: 'Without the full frame, LAST_VALUE returns the current row: a classic trap. PostgreSQL lets you name the window once with WINDOW.',
        check: { goal: 'Use FIRST_VALUE and LAST_VALUE with a full frame.', pg: /\bLAST_VALUE\s*\(/i } },
      { name: 'ROW_NUMBER both directions', pg: `WITH n AS (
  SELECT customer_id, amount,
         ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY order_date, order_id) AS rn_first,
         ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY order_date DESC, order_id DESC) AS rn_last
  FROM orders
)
SELECT customer_id,
       MAX(CASE WHEN rn_first = 1 THEN amount END) AS first_amount,
       MAX(CASE WHEN rn_last  = 1 THEN amount END) AS last_amount
FROM n
GROUP BY customer_id;`, note: 'Number once ascending and once descending, then pivot the two flagged rows into one.',
        check: { goal: 'ROW_NUMBER ascending and descending, then MAX(CASE ...).', pg: /\bROW_NUMBER\b[\s\S]*\bROW_NUMBER\b/i, not: /\b(FIRST|LAST)_VALUE\b/i, notText: 'FIRST_VALUE or LAST_VALUE' } },
      { name: 'Join to MIN and MAX dates', pg: `SELECT d.customer_id, f.amount AS first_amount, l.amount AS last_amount
FROM (SELECT customer_id, MIN(order_date) AS first_date, MAX(order_date) AS last_date
      FROM orders GROUP BY customer_id) d
JOIN orders f ON f.customer_id = d.customer_id AND f.order_date = d.first_date
JOIN orders l ON l.customer_id = d.customer_id AND l.order_date = d.last_date;`, note: 'Portable. Breaks if a customer has two orders at exactly the same first or last time.',
        check: { goal: 'Find MIN and MAX dates, then join orders twice.', pg: /\bMIN\s*\(\s*order_date\s*\)[\s\S]*\bMAX\s*\(\s*order_date\s*\)/i, not: /\bOVER\s*\(/i, notText: 'a window function' } }
    ] }
 ] }
];
