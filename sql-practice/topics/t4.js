module.exports = [
 { name: 'Subqueries and CTEs', ref: 'Cookbook Ch. 3, 11', qs: [
  { title: 'Compare to one value', tables: 'orders', q: 'List orders whose amount is above the average order amount.', hint: 'A subquery can return a single value.',
    ways: [
      { name: 'Scalar subquery', pg: `SELECT order_id, customer_id, amount
FROM orders
WHERE amount > (SELECT AVG(amount) FROM orders);`, note: 'The subquery runs once and returns one number.',
        check: { goal: 'Compare with a scalar subquery in WHERE.', pg: />\s*\(\s*SELECT\s+AVG\b/i, not: /\bWITH\b|\bJOIN\b/i, notText: 'WITH or JOIN' } },
      { name: 'CTE + CROSS JOIN', pg: `WITH avg_all AS (SELECT AVG(amount) AS a FROM orders)
SELECT o.order_id, o.customer_id, o.amount
FROM orders o
CROSS JOIN avg_all
WHERE o.amount > avg_all.a;`, note: 'Same plan, but the value has a name you can reuse.',
        check: { goal: 'Compute the average in a CTE and CROSS JOIN it.', pg: /\bWITH\b[\s\S]*\bCROSS\s+JOIN\b/i } }
    ] },
  { title: 'Compare to a whole list', tables: 'products', q: 'List the products that cost more than every Music product.', hint: 'Either compare with the largest Music price, or use ALL.',
    ways: [
      { name: '> ALL', pg: `SELECT product_id, name, price
FROM products
WHERE price > ALL (SELECT price FROM products WHERE category = 'Music');`, note: 'Reads like the question. Careful: if the subquery returns a NULL, nothing qualifies.',
        check: { goal: 'Use > ALL (subquery).', pg: />\s*ALL\s*\(/i } },
      { name: '> MAX', pg: `SELECT product_id, name, price
FROM products
WHERE price > (SELECT MAX(price) FROM products WHERE category = 'Music');`, note: 'Same meaning, more common in real code. MAX ignores NULLs.',
        check: { goal: 'Compare with the MAX of the Music prices.', pg: />\s*\(\s*SELECT\s+MAX\b/i, not: /\bALL\s*\(/i, notText: 'ALL' } }
    ] },
  { title: 'Compare to your own group', tables: 'products', q: 'List the products priced above the average price of their own category.', hint: 'Each product needs its category’s average next to it.',
    ways: [
      { name: 'Correlated subquery', pg: `SELECT p.product_id, p.name, p.category, p.price
FROM products p
WHERE p.price > (
  SELECT AVG(p2.price) FROM products p2 WHERE p2.category = p.category
);`, note: 'The inner query depends on the outer row (correlated).',
        check: { goal: 'Use a correlated subquery that filters on the outer row’s category.', pg: /\(\s*SELECT\s+AVG\b[\s\S]*category\s*=\s*\w+\.category/i, not: /\bOVER\s*\(|\bJOIN\b/i, notText: 'JOIN or a window function' } },
      { name: 'CTE + JOIN', pg: `WITH cat_avg AS (
  SELECT category, AVG(price) AS avg_price
  FROM products GROUP BY category
)
SELECT p.product_id, p.name, p.category, p.price
FROM products p
JOIN cat_avg a ON a.category = p.category
WHERE p.price > a.avg_price;`, note: 'Each average computed once, then joined.',
        check: { goal: 'Average per category in a CTE or derived table, then JOIN.', pg: /\bJOIN\b/i, not: /\bOVER\s*\(/i, notText: 'a window function' } },
      { name: 'Window AVG', pg: `SELECT product_id, name, category, price
FROM (
  SELECT p.*, AVG(price) OVER (PARTITION BY category) AS avg_price
  FROM products p
) x
WHERE price > avg_price;`, note: 'One pass over the table. Filter outside, because WHERE runs before window functions.',
        check: { goal: 'Use AVG(...) OVER (PARTITION BY category).', pg: /\bAVG\s*\([\s\S]*\bOVER\s*\(\s*PARTITION\s+BY\b/i } }
    ] },
  { title: 'Several summaries per row', tables: 'customers, orders', q: 'For every customer, show name, number of orders and last order date. Customers without orders show 0 and NULL.', hint: 'Either look each value up per customer, or aggregate orders once and join.',
    ways: [
      { name: 'Subqueries in SELECT', pg: `SELECT c.name,
       (SELECT COUNT(*) FROM orders o WHERE o.customer_id = c.customer_id) AS orders,
       (SELECT MAX(order_date) FROM orders o WHERE o.customer_id = c.customer_id) AS last_order
FROM customers c;`, note: 'Very readable. Each subquery runs per customer.',
        check: { goal: 'Compute both values with subqueries in SELECT.', pg: /\(\s*SELECT\s+COUNT\b[\s\S]*\(\s*SELECT\s+MAX\b/i, not: /\bJOIN\b/i, notText: 'JOIN' } },
      { name: 'LEFT JOIN an aggregate', pg: `SELECT c.name, COALESCE(s.orders, 0) AS orders, s.last_order
FROM customers c
LEFT JOIN (
  SELECT customer_id, COUNT(*) AS orders, MAX(order_date) AS last_order
  FROM orders GROUP BY customer_id
) s ON s.customer_id = c.customer_id;`, note: 'Orders are scanned once. Better on large tables.',
        check: { goal: 'LEFT JOIN a grouped subquery and COALESCE the count.', pg: /\bLEFT\s+(OUTER\s+)?JOIN\s*\(\s*SELECT\b/i } }
    ] },
  { title: 'Present in every period', tables: 'orders', q: 'Find the customers who ordered in each of January, February and March 2026.', hint: '"Every month" means the customer has 3 distinct months in that period.',
    ways: [
      { name: 'Count distinct months', pg: `SELECT customer_id
FROM orders
WHERE order_date >= '2026-01-01' AND order_date < '2026-04-01'
GROUP BY customer_id
HAVING COUNT(DISTINCT EXTRACT(MONTH FROM order_date)) = 3;`, ss: `SELECT customer_id
FROM orders
WHERE order_date >= '2026-01-01' AND order_date < '2026-04-01'
GROUP BY customer_id
HAVING COUNT(DISTINCT MONTH(order_date)) = 3;`, note: 'One pass. Scales to "every week of the year" without changing shape.',
        check: { goal: 'GROUP BY customer and require 3 distinct months in HAVING.', pg: /\bHAVING\s+COUNT\s*\(\s*DISTINCT\b/i } },
      { name: 'Three EXISTS', pg: `SELECT c.customer_id
FROM customers c
WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id
              AND o.order_date >= '2026-01-01' AND o.order_date < '2026-02-01')
  AND EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id
              AND o.order_date >= '2026-02-01' AND o.order_date < '2026-03-01')
  AND EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id
              AND o.order_date >= '2026-03-01' AND o.order_date < '2026-04-01');`, note: 'Explicit and index-friendly, but grows with each month.',
        check: { goal: 'One EXISTS per month.', pg: /\bEXISTS\b[\s\S]*\bEXISTS\b[\s\S]*\bEXISTS\b/i, not: /\bHAVING\b|\bINTERSECT\b/i, notText: 'HAVING or INTERSECT' } },
      { name: 'INTERSECT', pg: `SELECT customer_id FROM orders WHERE order_date >= '2026-01-01' AND order_date < '2026-02-01'
INTERSECT
SELECT customer_id FROM orders WHERE order_date >= '2026-02-01' AND order_date < '2026-03-01'
INTERSECT
SELECT customer_id FROM orders WHERE order_date >= '2026-03-01' AND order_date < '2026-04-01';`, note: 'Keeps the ids found in all three lists.',
        check: { goal: 'INTERSECT the three monthly lists.', pg: /\bINTERSECT\b[\s\S]*\bINTERSECT\b/i } }
    ] },
  { title: 'Second highest value', tables: 'orders', q: 'Return the second-highest distinct order amount (a single value).', hint: 'Watch out for ties: if the top amount appears twice, the second-highest is the next different value.',
    ways: [
      { name: 'MAX below MAX', pg: `SELECT MAX(amount) AS second_highest
FROM orders
WHERE amount < (SELECT MAX(amount) FROM orders);`, note: 'Classic and portable. Returns NULL if there is no second value.',
        check: { goal: 'MAX of the amounts below the MAX.', pg: /\bMAX\s*\([\s\S]*<\s*\(\s*SELECT\s+MAX\b/i, not: /\bOFFSET\b|\bRANK\b/i, notText: 'OFFSET or RANK' } },
      { name: 'DISTINCT + OFFSET', pg: `SELECT DISTINCT amount AS second_highest
FROM orders
ORDER BY amount DESC
OFFSET 1 LIMIT 1;`, ss: `SELECT DISTINCT amount AS second_highest
FROM orders
ORDER BY amount DESC
OFFSET 1 ROWS FETCH NEXT 1 ROWS ONLY;`, note: 'Change OFFSET 1 to OFFSET n-1 for the n-th highest.',
        check: { goal: 'Sort distinct amounts and skip the first with OFFSET.', pg: /\bOFFSET\b/i, not: /\bRANK\b/i, notText: 'RANK' } },
      { name: 'DENSE_RANK', pg: `SELECT DISTINCT amount AS second_highest
FROM (
  SELECT amount, DENSE_RANK() OVER (ORDER BY amount DESC) AS rk
  FROM orders
) r
WHERE rk = 2;`, note: 'DENSE_RANK gives equal amounts the same rank with no gaps, so rank 2 is the second distinct value.',
        check: { goal: 'Use DENSE_RANK and keep rank 2.', pg: /\bDENSE_RANK\s*\(/i } }
    ] },
  { title: 'Above your own average', tables: 'orders', q: 'List each order whose amount is above that customer’s own average order amount.', hint: 'Each order must be compared with an average computed for its customer only.',
    ways: [
      { name: 'Correlated subquery', pg: `SELECT o.order_id, o.customer_id, o.amount
FROM orders o
WHERE o.amount > (
  SELECT AVG(o2.amount) FROM orders o2 WHERE o2.customer_id = o.customer_id
);`, note: 'Direct translation of the question.',
        check: { goal: 'Correlated AVG subquery in WHERE.', pg: />\s*\(\s*SELECT\s+AVG\b/i, not: /\bJOIN\b|\bOVER\s*\(/i, notText: 'JOIN or a window function' } },
      { name: 'CTE + JOIN', pg: `WITH avg_by_customer AS (
  SELECT customer_id, AVG(amount) AS avg_amount
  FROM orders GROUP BY customer_id
)
SELECT o.order_id, o.customer_id, o.amount
FROM orders o
JOIN avg_by_customer a ON a.customer_id = o.customer_id
WHERE o.amount > a.avg_amount;`, note: 'Averages computed once per customer.',
        check: { goal: 'Averages in a CTE, then JOIN.', pg: /\bWITH\b[\s\S]*\bJOIN\b/i, not: /\bOVER\s*\(/i, notText: 'a window function' } },
      { name: 'Window AVG', pg: `SELECT order_id, customer_id, amount
FROM (
  SELECT o.*, AVG(amount) OVER (PARTITION BY customer_id) AS avg_amount
  FROM orders o
) x
WHERE amount > avg_amount;`, note: 'The fastest on large tables: one scan, no join.',
        check: { goal: 'AVG(...) OVER (PARTITION BY customer_id).', pg: /\bAVG\s*\([\s\S]*\bOVER\s*\(\s*PARTITION\s+BY\b/i } }
    ] },
  { title: 'Steps with chained CTEs', ordered: true, tables: 'orders', q: 'Monthly shipped revenue for 2026, keeping only the months above the average month. Sort by month.', hint: 'Step 1: revenue per month. Step 2: average of those months. Step 3: filter.',
    ways: [
      { name: 'Chained CTEs', pg: `WITH monthly AS (
  SELECT DATE_TRUNC('month', order_date) AS month, SUM(amount) AS revenue
  FROM orders
  WHERE status = 'shipped' AND order_date >= '2026-01-01' AND order_date < '2027-01-01'
  GROUP BY DATE_TRUNC('month', order_date)
), avg_month AS (
  SELECT AVG(revenue) AS avg_revenue FROM monthly
)
SELECT m.month, m.revenue
FROM monthly m CROSS JOIN avg_month a
WHERE m.revenue > a.avg_revenue
ORDER BY m.month;`, ss: `WITH monthly AS (
  SELECT DATEFROMPARTS(YEAR(order_date), MONTH(order_date), 1) AS month, SUM(amount) AS revenue
  FROM orders
  WHERE status = 'shipped' AND order_date >= '2026-01-01' AND order_date < '2027-01-01'
  GROUP BY DATEFROMPARTS(YEAR(order_date), MONTH(order_date), 1)
), avg_month AS (
  SELECT AVG(revenue) AS avg_revenue FROM monthly
)
SELECT m.month, m.revenue
FROM monthly m CROSS JOIN avg_month a
WHERE m.revenue > a.avg_revenue
ORDER BY m.month;`, note: 'Each CTE is one readable step. The way most data engineers write SQL, and how dbt models are structured.',
        check: { goal: 'Use at least two CTEs.', pg: /\bWITH\b[\s\S]*\bAS\s*\([\s\S]*\)\s*,\s*\w+\s+AS\s*\(/i } },
      { name: 'Window instead of a second CTE', pg: `SELECT month, revenue
FROM (
  SELECT DATE_TRUNC('month', order_date) AS month, SUM(amount) AS revenue,
         AVG(SUM(amount)) OVER () AS avg_revenue
  FROM orders
  WHERE status = 'shipped' AND order_date >= '2026-01-01' AND order_date < '2027-01-01'
  GROUP BY DATE_TRUNC('month', order_date)
) m
WHERE revenue > avg_revenue
ORDER BY month;`, ss: `SELECT month, revenue
FROM (
  SELECT DATEFROMPARTS(YEAR(order_date), MONTH(order_date), 1) AS month, SUM(amount) AS revenue,
         AVG(SUM(amount)) OVER () AS avg_revenue
  FROM orders
  WHERE status = 'shipped' AND order_date >= '2026-01-01' AND order_date < '2027-01-01'
  GROUP BY DATEFROMPARTS(YEAR(order_date), MONTH(order_date), 1)
) m
WHERE revenue > avg_revenue
ORDER BY month;`, note: 'AVG(SUM(x)) OVER () averages the grouped months in the same query.',
        check: { goal: 'Average the monthly sums with AVG(SUM(...)) OVER ().', pg: /\bAVG\s*\(\s*SUM\s*\([\s\S]*\bOVER\s*\(/i, not: /\bWITH\b/i, notText: 'WITH' } }
    ] },
  { title: 'Top N per row with LATERAL', tables: 'customers, orders', q: 'For each customer who has orders, return their 2 most recent orders: customer name, order_id, order_date.', hint: 'For each customer, run a small "top 2" query. Or number the orders per customer.',
    ways: [
      { name: 'LATERAL / CROSS APPLY', pg: `SELECT c.name, x.order_id, x.order_date
FROM customers c
CROSS JOIN LATERAL (
  SELECT o.order_id, o.order_date
  FROM orders o
  WHERE o.customer_id = c.customer_id
  ORDER BY o.order_date DESC
  LIMIT 2
) x;`, ss: `SELECT c.name, x.order_id, x.order_date
FROM customers c
CROSS APPLY (
  SELECT TOP 2 o.order_id, o.order_date
  FROM orders o
  WHERE o.customer_id = c.customer_id
  ORDER BY o.order_date DESC
) x;`, note: 'A subquery that can see the current customer row. With an index on (customer_id, order_date), very fast.',
        check: { goal: 'PostgreSQL: CROSS JOIN LATERAL. SQL Server: CROSS APPLY.', pg: /\bLATERAL\b/i, ss: /\bCROSS\s+APPLY\b/i } },
      { name: 'ROW_NUMBER', pg: `SELECT name, order_id, order_date
FROM (
  SELECT c.name, o.order_id, o.order_date,
         ROW_NUMBER() OVER (PARTITION BY o.customer_id ORDER BY o.order_date DESC) AS rn
  FROM orders o JOIN customers c ON c.customer_id = o.customer_id
) r
WHERE rn <= 2;`, note: 'The most common top-N-per-group answer.',
        check: { goal: 'Number each customer’s orders with ROW_NUMBER and keep rn <= 2.', pg: /\bROW_NUMBER\s*\(/i, not: /\bLATERAL\b|\bAPPLY\b/i, notText: 'LATERAL or APPLY' } },
      { name: 'Count newer orders', pg: `SELECT c.name, o.order_id, o.order_date
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id
WHERE (SELECT COUNT(*) FROM orders o2
       WHERE o2.customer_id = o.customer_id
         AND o2.order_date > o.order_date) < 2;`, note: 'An order is in the top 2 if fewer than 2 orders are newer. Works without window functions; slow on big tables.',
        check: { goal: 'Keep orders that have fewer than 2 newer orders, counted with a subquery.', pg: /\(\s*SELECT\s+COUNT\b[\s\S]*<\s*2/i, not: /\bROW_NUMBER\b|\bLATERAL\b|\bAPPLY\b/i, notText: 'ROW_NUMBER, LATERAL or APPLY' } }
    ] },
  { title: 'Recursive CTE as a generator', ordered: true, tables: 'orders', q: 'Show shipped revenue for each of the 12 months of 2026, with 0 for months that have no shipped orders. Sort by month number.', hint: 'Generate the 12 months first, then LEFT JOIN the revenue.',
    ways: [
      { name: 'Recursive CTE', pg: `WITH RECURSIVE months AS (
  SELECT 1 AS m
  UNION ALL
  SELECT m + 1 FROM months WHERE m < 12
), rev AS (
  SELECT EXTRACT(MONTH FROM order_date) AS m, SUM(amount) AS revenue
  FROM orders
  WHERE status = 'shipped' AND order_date >= '2026-01-01' AND order_date < '2027-01-01'
  GROUP BY EXTRACT(MONTH FROM order_date)
)
SELECT months.m AS month, COALESCE(rev.revenue, 0) AS revenue
FROM months
LEFT JOIN rev ON rev.m = months.m
ORDER BY months.m;`, ss: `WITH months AS (
  SELECT 1 AS m
  UNION ALL
  SELECT m + 1 FROM months WHERE m < 12
), rev AS (
  SELECT MONTH(order_date) AS m, SUM(amount) AS revenue
  FROM orders
  WHERE status = 'shipped' AND order_date >= '2026-01-01' AND order_date < '2027-01-01'
  GROUP BY MONTH(order_date)
)
SELECT months.m AS month, COALESCE(rev.revenue, 0) AS revenue
FROM months
LEFT JOIN rev ON rev.m = months.m
ORDER BY months.m;`, note: 'Anchor (1), then add 1 until 12. The standard way to generate rows in any database.',
        check: { goal: 'Generate the 12 months with a recursive CTE.', pg: /\bWITH\s+RECURSIVE\b/i, ss: /\bUNION\s+ALL\b[\s\S]*\bFROM\s+months\b/i } },
      { name: 'Built-in series / VALUES', pg: `SELECT g.m AS month, COALESCE(SUM(o.amount), 0) AS revenue
FROM generate_series(1, 12) AS g(m)
LEFT JOIN orders o
  ON EXTRACT(MONTH FROM o.order_date) = g.m
 AND o.status = 'shipped'
 AND o.order_date >= '2026-01-01' AND o.order_date < '2027-01-01'
GROUP BY g.m
ORDER BY g.m;`, ss: `SELECT g.m AS month, COALESCE(SUM(o.amount), 0) AS revenue
FROM (VALUES (1),(2),(3),(4),(5),(6),(7),(8),(9),(10),(11),(12)) AS g(m)
LEFT JOIN orders o
  ON MONTH(o.order_date) = g.m
 AND o.status = 'shipped'
 AND o.order_date >= '2026-01-01' AND o.order_date < '2027-01-01'
GROUP BY g.m
ORDER BY g.m;`, note: 'generate_series is PostgreSQL. SQL Server 2022 has GENERATE_SERIES too; a VALUES list works everywhere.',
        check: { goal: 'PostgreSQL: generate_series. SQL Server: a VALUES list or GENERATE_SERIES.', pg: /\bgenerate_series\s*\(/i, ss: /\bVALUES\b|\bGENERATE_SERIES\b/i, not: /\bRECURSIVE\b/i, ssNot: /\bFROM\s+months\b/i, notText: 'a recursive CTE' } }
    ] }
 ] }
];
