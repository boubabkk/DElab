module.exports = [
 { name: 'Aggregation: GROUP BY and HAVING', ref: 'Cookbook Ch. 3, 12', qs: [
  { title: 'Count per group', tables: 'orders', q: 'Count the orders for each status.', hint: 'GROUP BY the column you want one row for.',
    ways: [ { name: 'GROUP BY', pg: `SELECT status, COUNT(*) AS orders
FROM orders
GROUP BY status;` } ] },
  { title: 'Sum after a join', ordered: true, tables: 'orders, customers', q: 'Total revenue from shipped orders per city, highest first.', hint: 'WHERE filters rows before they are grouped.',
    ways: [ { name: 'JOIN + GROUP BY', pg: `SELECT c.city, SUM(o.amount) AS revenue
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id
WHERE o.status = 'shipped'
GROUP BY c.city
ORDER BY revenue DESC;` } ] },
  { title: 'Filter on an aggregate', tables: 'orders', q: 'Find customers with more than 3 orders and an average order above 50. Return customer_id, order count and average amount.', hint: 'WHERE runs before grouping, so it cannot see COUNT or AVG.',
    ways: [
      { name: 'HAVING', pg: `SELECT customer_id, COUNT(*) AS orders, AVG(amount) AS avg_amount
FROM orders
GROUP BY customer_id
HAVING COUNT(*) > 3 AND AVG(amount) > 50;`, note: 'HAVING filters groups after aggregation. The standard answer.',
        check: { goal: 'Use HAVING.', pg: /\bHAVING\b/i } },
      { name: 'Filter a grouped subquery', pg: `SELECT customer_id, orders, avg_amount
FROM (
  SELECT customer_id, COUNT(*) AS orders, AVG(amount) AS avg_amount
  FROM orders
  GROUP BY customer_id
) g
WHERE orders > 3 AND avg_amount > 50;`, note: 'Group first, then filter the result like a normal table. Same plan in most databases.',
        check: { goal: 'Group in a subquery or CTE, then filter with WHERE outside. No HAVING.', pg: /\bWHERE\b/i, not: /\bHAVING\b/i, notText: 'HAVING' } }
    ] },
  { title: 'Group by month', ordered: true, tables: 'orders', q: 'For each month of 2026, show the number of orders and the number of distinct customers. Sort by month.', hint: 'Group on the month of order_date. COUNT(DISTINCT ...) counts unique values.',
    ways: [
      { name: 'Truncate to month', pg: `SELECT DATE_TRUNC('month', order_date) AS month,
       COUNT(*) AS orders,
       COUNT(DISTINCT customer_id) AS customers
FROM orders
WHERE order_date >= '2026-01-01' AND order_date < '2027-01-01'
GROUP BY DATE_TRUNC('month', order_date)
ORDER BY month;`, ss: `SELECT DATEFROMPARTS(YEAR(order_date), MONTH(order_date), 1) AS month,
       COUNT(*) AS orders,
       COUNT(DISTINCT customer_id) AS customers
FROM orders
WHERE order_date >= '2026-01-01' AND order_date < '2027-01-01'
GROUP BY DATEFROMPARTS(YEAR(order_date), MONTH(order_date), 1)
ORDER BY month;`, note: 'Keeps a real date, which sorts and joins correctly. Grouping on the month number alone would merge March 2025 with March 2026 once you have two years of data.',
        check: { goal: 'Group on the date truncated to the month: DATE_TRUNC, or DATEFROMPARTS in SQL Server.', pg: /\bDATE_TRUNC\s*\(/i, ss: /\b(DATEFROMPARTS|DATETRUNC)\s*\(/i } }
    ] },
  { title: 'Compare groups to the overall value', tables: 'orders', q: 'List customers whose average order amount is above the average of all orders. Return customer_id and their average.', hint: 'You need two averages: one per customer and one for the whole table.',
    ways: [
      { name: 'HAVING + subquery', pg: `SELECT customer_id, AVG(amount) AS avg_amount
FROM orders
GROUP BY customer_id
HAVING AVG(amount) > (SELECT AVG(amount) FROM orders);`, note: 'Short and clear.',
        check: { goal: 'HAVING compared with a subquery.', pg: /\bHAVING\b[\s\S]*\(\s*SELECT\b/i, not: /\bOVER\s*\(/i, notText: 'a window function' } },
      { name: 'CTE + CROSS JOIN', pg: `WITH overall AS (SELECT AVG(amount) AS avg_all FROM orders),
per_customer AS (
  SELECT customer_id, AVG(amount) AS avg_amount
  FROM orders GROUP BY customer_id
)
SELECT p.customer_id, p.avg_amount
FROM per_customer p
CROSS JOIN overall o
WHERE p.avg_amount > o.avg_all;`, note: 'Names each step. Useful when the overall value is needed in several places.',
        check: { goal: 'Compute the overall average in a CTE and CROSS JOIN it.', pg: /\bCROSS\s+JOIN\b/i, not: /\bOVER\s*\(/i, notText: 'a window function' } },
      { name: 'Window over the groups', pg: `SELECT customer_id, avg_amount
FROM (
  SELECT customer_id, AVG(amount) AS avg_amount,
         SUM(SUM(amount)) OVER () / SUM(COUNT(*)) OVER () AS avg_all
  FROM orders
  GROUP BY customer_id
) g
WHERE avg_amount > avg_all;`, note: 'The overall average rebuilt from group totals with window functions. Note: an average of per-customer averages would be wrong.',
        check: { goal: 'Get the overall average with a window function over the grouped rows.', pg: /\bOVER\s*\(/i } }
    ] },
  { title: 'Row with the group maximum', tables: 'orders', q: 'For each customer, show their largest order: customer_id, order_id and amount. Keep ties.', hint: 'MAX gives the amount, but not which order it was.',
    ways: [
      { name: 'Join to MAX', pg: `SELECT o.customer_id, o.order_id, o.amount
FROM orders o
JOIN (
  SELECT customer_id, MAX(amount) AS max_amount
  FROM orders GROUP BY customer_id
) m ON m.customer_id = o.customer_id AND m.max_amount = o.amount;`, note: 'Works on every database (Cookbook 12.11, returning non-GROUP BY columns).',
        check: { goal: 'Join orders to a subquery that computes MAX per customer.', pg: /\bJOIN\s*\(\s*SELECT\b[\s\S]*\bMAX\s*\(/i, not: /\bOVER\s*\(/i, notText: 'a window function' } },
      { name: 'Correlated subquery', pg: `SELECT o.customer_id, o.order_id, o.amount
FROM orders o
WHERE o.amount = (
  SELECT MAX(o2.amount) FROM orders o2 WHERE o2.customer_id = o.customer_id
);`, note: 'Reads naturally: "the amount equals this customer’s max".',
        check: { goal: 'Compare amount with a correlated MAX subquery in WHERE.', pg: /\bWHERE\b[\s\S]*=\s*\(\s*SELECT\s+MAX\b/i, not: /\bJOIN\b|\bOVER\s*\(/i, notText: 'JOIN or a window function' } },
      { name: 'RANK', pg: `SELECT customer_id, order_id, amount
FROM (
  SELECT customer_id, order_id, amount,
         RANK() OVER (PARTITION BY customer_id ORDER BY amount DESC) AS rk
  FROM orders
) r
WHERE rk = 1;`, note: 'RANK keeps ties; ROW_NUMBER would keep exactly one row per customer.',
        check: { goal: 'Rank orders per customer with RANK or DENSE_RANK and keep rank 1.', pg: /\b(RANK|DENSE_RANK)\s*\(\s*\)\s*OVER\b/i } }
    ] },
  { title: 'Percent of total', tables: 'order_items, products', q: 'For each category, show revenue (quantity × price) and its percent of total revenue, rounded to 1 decimal.', hint: 'Divide each group’s total by the grand total. Use 100.0 to avoid integer division.',
    ways: [
      { name: 'Window over aggregate', pg: `SELECT p.category,
       SUM(oi.quantity * p.price) AS revenue,
       ROUND(100.0 * SUM(oi.quantity * p.price)
             / SUM(SUM(oi.quantity * p.price)) OVER (), 1) AS pct_of_total
FROM order_items oi
JOIN products p ON p.product_id = oi.product_id
GROUP BY p.category;`, note: 'SUM(SUM(x)) OVER () adds up the grouped rows. One pass, no extra query.',
        check: { goal: 'Divide by SUM(SUM(...)) OVER ().', pg: /\bSUM\s*\(\s*SUM\s*\([\s\S]*\bOVER\s*\(\s*\)/i } },
      { name: 'CROSS JOIN the total', pg: `WITH by_cat AS (
  SELECT p.category, SUM(oi.quantity * p.price) AS revenue
  FROM order_items oi JOIN products p ON p.product_id = oi.product_id
  GROUP BY p.category
), total AS (SELECT SUM(revenue) AS t FROM by_cat)
SELECT b.category, b.revenue, ROUND(100.0 * b.revenue / total.t, 1) AS pct_of_total
FROM by_cat b CROSS JOIN total;`, note: 'Each step is a named CTE. Easy to debug.',
        check: { goal: 'Compute the grand total in a CTE and CROSS JOIN it.', pg: /\bCROSS\s+JOIN\b/i, not: /\bOVER\s*\(/i, notText: 'a window function' } },
      { name: 'Scalar subquery', pg: `SELECT p.category,
       SUM(oi.quantity * p.price) AS revenue,
       ROUND(100.0 * SUM(oi.quantity * p.price) / (
         SELECT SUM(oi2.quantity * p2.price)
         FROM order_items oi2 JOIN products p2 ON p2.product_id = oi2.product_id
       ), 1) AS pct_of_total
FROM order_items oi
JOIN products p ON p.product_id = oi.product_id
GROUP BY p.category;`, note: 'The total is recomputed in a subquery. Simple, but the join is written twice.',
        check: { goal: 'Divide by a scalar subquery that computes the grand total.', pg: /\/\s*\(\s*SELECT\s+SUM\b/i, not: /\bOVER\s*\(|\bCROSS\s+JOIN\b/i, notText: 'a window function or CROSS JOIN' } }
    ] },
  { title: 'Subtotals and grand total', tables: 'orders, customers', q: 'Show shipped revenue per city plus a grand total row where city is NULL.', hint: 'Grouping sets let one query return several levels of totals.',
    ways: [
      { name: 'ROLLUP', pg: `SELECT c.city, SUM(o.amount) AS revenue
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id
WHERE o.status = 'shipped'
GROUP BY ROLLUP (c.city);`, note: 'ROLLUP adds a total row after the groups (Cookbook 12.12). In SQL Server you can also write GROUP BY c.city WITH ROLLUP.',
        check: { goal: 'Use GROUP BY ROLLUP (or WITH ROLLUP).', pg: /\bROLLUP\b/i } },
      { name: 'UNION ALL', pg: `SELECT c.city, SUM(o.amount) AS revenue
FROM orders o JOIN customers c ON c.customer_id = o.customer_id
WHERE o.status = 'shipped'
GROUP BY c.city
UNION ALL
SELECT NULL, SUM(o.amount)
FROM orders o
WHERE o.status = 'shipped';`, note: 'Two queries stacked. Works everywhere, but scans the data twice.',
        check: { goal: 'Stack the per-city query and the total query with UNION ALL.', pg: /\bUNION\s+ALL\b/i, not: /\bROLLUP\b|\bGROUPING\s+SETS\b/i, notText: 'ROLLUP or GROUPING SETS' } },
      { name: 'GROUPING SETS', pg: `SELECT c.city, SUM(o.amount) AS revenue
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id
WHERE o.status = 'shipped'
GROUP BY GROUPING SETS ((c.city), ());`, note: 'The general form: list each level you want. () means the grand total.',
        check: { goal: 'Use GROUPING SETS with () for the total.', pg: /\bGROUPING\s+SETS\b/i } }
    ] },
  { title: 'Median per group', tables: 'orders, customers', q: 'Median order amount per city.', hint: 'PostgreSQL has PERCENTILE_CONT as an aggregate. In SQL Server it is a window function.',
    ways: [
      { name: 'PERCENTILE_CONT', pg: `SELECT c.city,
       PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY o.amount) AS median_amount
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id
GROUP BY c.city;`, ss: `SELECT DISTINCT c.city,
       PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY o.amount)
         OVER (PARTITION BY c.city) AS median_amount
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id;`, note: 'Same function name, different shape: SQL Server needs OVER and DISTINCT.',
        check: { goal: 'Use PERCENTILE_CONT(0.5).', pg: /\bPERCENTILE_CONT\s*\(\s*0?\.5\s*\)/i } },
      { name: 'Middle rows by position', pg: `WITH ranked AS (
  SELECT c.city, o.amount,
         ROW_NUMBER() OVER (PARTITION BY c.city ORDER BY o.amount) AS rn,
         COUNT(*)     OVER (PARTITION BY c.city) AS n
  FROM orders o JOIN customers c ON c.customer_id = o.customer_id
)
SELECT city, AVG(amount) AS median_amount
FROM ranked
WHERE rn IN ((n + 1) / 2, (n + 2) / 2)
GROUP BY city;`, note: 'Number the rows, keep the middle one (odd count) or the two middle ones (even count), and average them. Shows you understand what a median is.',
        check: { goal: 'Number the rows per city and average the middle row(s). No PERCENTILE_CONT.', pg: /\bROW_NUMBER\s*\(/i, not: /\bPERCENTILE_(CONT|DISC)\b/i, notText: 'PERCENTILE_CONT' } }
    ] },
  { title: 'Relational division', tables: 'orders, order_items, products', q: 'Find the customers who bought products from every category. Return customer_id.', hint: '"Every" questions: compare a count with the total, or look for a category the customer did not buy.',
    ways: [
      { name: 'Count = total', pg: `SELECT o.customer_id
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id
JOIN products p ON p.product_id = oi.product_id
GROUP BY o.customer_id
HAVING COUNT(DISTINCT p.category) = (SELECT COUNT(DISTINCT category) FROM products);`, note: 'The most common answer.',
        check: { goal: 'Compare COUNT(DISTINCT category) with the total number of categories in HAVING.', pg: /\bHAVING\s+COUNT\s*\(\s*DISTINCT\b/i } },
      { name: 'Double NOT EXISTS', pg: `SELECT c.customer_id
FROM customers c
WHERE NOT EXISTS (
  SELECT 1 FROM (SELECT DISTINCT category FROM products) cat
  WHERE NOT EXISTS (
    SELECT 1
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    JOIN products p ON p.product_id = oi.product_id
    WHERE o.customer_id = c.customer_id AND p.category = cat.category
  )
);`, note: 'Reads as: "there is no category this customer did not buy". The textbook form of relational division.',
        check: { goal: 'Use NOT EXISTS inside NOT EXISTS.', pg: /\bNOT\s+EXISTS\b[\s\S]*\bNOT\s+EXISTS\b/i, not: /\bHAVING\b/i, notText: 'HAVING' } },
      { name: 'EXCEPT per customer', pg: `SELECT c.customer_id
FROM customers c
WHERE c.customer_id IN (SELECT customer_id FROM orders)
  AND NOT EXISTS (
    SELECT category FROM products
    EXCEPT
    SELECT p.category
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    JOIN products p ON p.product_id = oi.product_id
    WHERE o.customer_id = c.customer_id
  );`, note: 'All categories minus the customer’s categories must be empty.',
        check: { goal: 'Check that all categories EXCEPT the customer’s categories is empty.', pg: /\bEXCEPT\b/i, not: /\bHAVING\b/i, notText: 'HAVING' } }
    ] }
 ] }
];
