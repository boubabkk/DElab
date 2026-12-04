module.exports = [
 { name: 'Window functions: ranking', ref: 'Cookbook 11.5, 11.9', qs: [
  { title: 'Rank within groups', tables: 'products', q: 'Rank products by price within each category, most expensive first. Equal prices share a rank. Return category, name, price and price_rank.', hint: 'PARTITION BY restarts the ranking for each category.',
    ways: [
      { name: 'RANK()', pg: `SELECT category, name, price,
       RANK() OVER (PARTITION BY category ORDER BY price DESC) AS price_rank
FROM products;`, note: 'The direct answer.',
        check: { goal: 'Use RANK() OVER (PARTITION BY ... ORDER BY ...).', pg: /\bRANK\s*\(\s*\)\s*OVER\b/i } },
      { name: 'Count higher prices + 1', pg: `SELECT p.category, p.name, p.price,
       (SELECT COUNT(*) FROM products p2
        WHERE p2.category = p.category AND p2.price > p.price) + 1 AS price_rank
FROM products p;`, note: 'What RANK means: one plus the number of rows that beat you. Useful to explain RANK in an interview.',
        check: { goal: 'Rank = 1 + number of more expensive products in the same category, with a subquery.', pg: /\(\s*SELECT\s+COUNT\b[\s\S]*\+\s*1/i, not: /\bOVER\s*\(/i, notText: 'a window function' } }
    ] },
  { title: 'Number rows in order', ordered: true, tables: 'orders', q: 'Number each customer’s orders 1, 2, 3... by order_date (oldest first). Return customer_id, order_id, order_date and order_number, sorted by customer_id and order_number.', hint: 'Every order gets a different number, even with equal dates.',
    ways: [
      { name: 'ROW_NUMBER()', pg: `SELECT customer_id, order_id, order_date,
       ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY order_date, order_id) AS order_number
FROM orders
ORDER BY customer_id, order_number;`, note: 'order_id breaks ties so the numbering is stable.',
        check: { goal: 'Use ROW_NUMBER().', pg: /\bROW_NUMBER\s*\(/i } },
      { name: 'Count earlier orders', pg: `SELECT o.customer_id, o.order_id, o.order_date,
       (SELECT COUNT(*) FROM orders o2
        WHERE o2.customer_id = o.customer_id
          AND (o2.order_date < o.order_date
               OR (o2.order_date = o.order_date AND o2.order_id <= o.order_id))) AS order_number
FROM orders o
ORDER BY o.customer_id, order_number;`, note: 'Counts the orders at or before this one. Shows what ROW_NUMBER computes, at a much higher cost.',
        check: { goal: 'Count the earlier orders with a subquery. No window function.', pg: /\(\s*SELECT\s+COUNT\b/i, not: /\bOVER\s*\(/i, notText: 'a window function' } }
    ] },
  { title: 'Rank functions compared', ordered: true, tables: 'employees', q: 'Show each employee’s salary with three columns: row_number, rank and dense_rank, all ordered by salary descending (ties broken by name for row_number). Sort by salary descending, then name.', hint: 'Use the three functions over the same ordering and compare what happens on ties.',
    ways: [ { name: 'Three functions', pg: `SELECT name, salary,
       ROW_NUMBER() OVER (ORDER BY salary DESC, name) AS row_num,
       RANK()       OVER (ORDER BY salary DESC) AS rnk,
       DENSE_RANK() OVER (ORDER BY salary DESC) AS dense_rnk
FROM employees
ORDER BY salary DESC, name;`, note: 'On the tie (Carla and Dev, 140000): ROW_NUMBER gives 3 and 4, RANK gives 3 and 3 then jumps to 5, DENSE_RANK gives 3 and 3 then 4.' } ] },
  { title: 'Top N per group with ties', tables: 'order_items, products', q: 'Top 2 products by quantity sold in each category, keeping ties. Return category, name and quantity.', hint: 'Aggregate first, rank second, filter third.',
    ways: [
      { name: 'DENSE_RANK', pg: `WITH sales AS (
  SELECT p.category, p.name, SUM(oi.quantity) AS qty
  FROM order_items oi JOIN products p ON p.product_id = oi.product_id
  GROUP BY p.category, p.name
)
SELECT category, name, qty
FROM (SELECT s.*, DENSE_RANK() OVER (PARTITION BY category ORDER BY qty DESC) AS rk FROM sales s) r
WHERE rk <= 2;`, note: 'You cannot use a window function in WHERE, so rank in a subquery and filter outside.',
        check: { goal: 'Rank with DENSE_RANK and keep rk <= 2.', pg: /\bDENSE_RANK\s*\(/i } },
      { name: 'Count higher distinct quantities', pg: `WITH sales AS (
  SELECT p.category, p.name, SUM(oi.quantity) AS qty
  FROM order_items oi JOIN products p ON p.product_id = oi.product_id
  GROUP BY p.category, p.name
)
SELECT s.category, s.name, s.qty
FROM sales s
WHERE (SELECT COUNT(DISTINCT s2.qty) FROM sales s2
       WHERE s2.category = s.category AND s2.qty > s.qty) < 2;`, note: 'A product is in the top 2 if fewer than 2 distinct quantities beat it. Same logic as DENSE_RANK.',
        check: { goal: 'Count the distinct higher quantities with a subquery. No window function.', pg: /\(\s*SELECT\s+COUNT\s*\(\s*DISTINCT\b/i, not: /\bOVER\s*\(/i, notText: 'a window function' } }
    ] },
  { title: 'Best row per group, four ways', tables: 'products', q: 'Return the most expensive product in each category. If two products tie, return both.', hint: 'The classic "greatest per group". Try a window, a join, a correlated subquery and a database-specific shortcut.',
    ways: [
      { name: 'RANK', pg: `SELECT category, name, price
FROM (SELECT p.*, RANK() OVER (PARTITION BY category ORDER BY price DESC) AS rk FROM products p) r
WHERE rk = 1;`, note: 'Window answer. RANK keeps ties.',
        check: { goal: 'Use RANK or DENSE_RANK and keep rank 1.', pg: /\b(RANK|DENSE_RANK)\s*\(\s*\)\s*OVER\b/i } },
      { name: 'Join to MAX', pg: `SELECT p.category, p.name, p.price
FROM products p
JOIN (SELECT category, MAX(price) AS max_price FROM products GROUP BY category) m
  ON m.category = p.category AND m.max_price = p.price;`, note: 'Portable, no window functions.',
        check: { goal: 'JOIN to a subquery with MAX per category.', pg: /\bJOIN\s*\(\s*SELECT\b[\s\S]*\bMAX\s*\(/i, not: /\bOVER\s*\(/i, notText: 'a window function' } },
      { name: 'NOT EXISTS a more expensive one', pg: `SELECT p.category, p.name, p.price
FROM products p
WHERE NOT EXISTS (
  SELECT 1 FROM products p2
  WHERE p2.category = p.category AND p2.price > p.price
);`, note: '"No product in my category costs more." Elegant and handles ties.',
        check: { goal: 'Keep products for which NOT EXISTS a more expensive one in the same category.', pg: /\bNOT\s+EXISTS\b/i, not: /\bOVER\s*\(|\bMAX\s*\(/i, notText: 'MAX or a window function' } },
      { name: 'MAX in a correlated subquery', pg: `SELECT p.category, p.name, p.price
FROM products p
WHERE p.price = (SELECT MAX(p2.price) FROM products p2 WHERE p2.category = p.category);`, note: 'Equivalent to way 3, written positively.',
        check: { goal: 'Compare price with a correlated MAX subquery.', pg: /=\s*\(\s*SELECT\s+MAX\b/i, not: /\bJOIN\b|\bOVER\s*\(/i, notText: 'JOIN or a window function' } }
    ] },
  { title: 'N-th highest per group', tables: 'employees', q: 'Second-highest distinct salary in each department. Departments without one must still appear, with NULL.', hint: 'DENSE_RANK makes "second" mean the second distinct value. Start from the list of departments so none disappear.',
    ways: [
      { name: 'DENSE_RANK + LEFT JOIN', pg: `WITH ranked AS (
  SELECT dept, salary, DENSE_RANK() OVER (PARTITION BY dept ORDER BY salary DESC) AS rk
  FROM employees
)
SELECT d.dept, MAX(r.salary) AS second_highest
FROM (SELECT DISTINCT dept FROM employees) d
LEFT JOIN ranked r ON r.dept = d.dept AND r.rk = 2
GROUP BY d.dept;`, note: 'MAX collapses the tied rows at rank 2 into one value.',
        check: { goal: 'DENSE_RANK, then LEFT JOIN from the department list.', pg: /\bDENSE_RANK\s*\(/i } },
      { name: 'MAX below the MAX', pg: `SELECT d.dept,
       (SELECT MAX(e.salary) FROM employees e
        WHERE e.dept = d.dept
          AND e.salary < (SELECT MAX(e2.salary) FROM employees e2 WHERE e2.dept = d.dept)) AS second_highest
FROM (SELECT DISTINCT dept FROM employees) d;`, note: 'Portable and easy to explain. Only works for "second"; for the n-th, use way 1.',
        check: { goal: 'MAX of salaries below the department MAX.', pg: /<\s*\(\s*SELECT\s+MAX\b/i, not: /\bOVER\s*\(|\bOFFSET\b/i, notText: 'a window function or OFFSET' } },
      { name: 'OFFSET per department', pg: `SELECT d.dept,
       (SELECT DISTINCT e.salary FROM employees e
        WHERE e.dept = d.dept
        ORDER BY e.salary DESC
        OFFSET 1 LIMIT 1) AS second_highest
FROM (SELECT DISTINCT dept FROM employees) d;`, ss: `SELECT d.dept,
       (SELECT e.salary FROM (SELECT DISTINCT salary FROM employees x WHERE x.dept = d.dept) e
        ORDER BY e.salary DESC
        OFFSET 1 ROWS FETCH NEXT 1 ROWS ONLY) AS second_highest
FROM (SELECT DISTINCT dept FROM employees) d;`, note: 'Skip the top distinct salary, take the next. Change OFFSET for the n-th.',
        check: { goal: 'For each department, ORDER BY salary DESC and skip one with OFFSET.', pg: /\bOFFSET\b/i, not: /\bOVER\s*\(/i, notText: 'a window function' } }
    ] },
  { title: 'Rank aggregated groups', ordered: true, tables: 'orders, customers', q: 'Rank cities by shipped revenue (1 = highest). Return city, revenue and city_rank, sorted by city_rank.', hint: 'A window function can sort by an aggregate in the same SELECT.',
    ways: [
      { name: 'RANK over SUM', pg: `SELECT c.city, SUM(o.amount) AS revenue,
       RANK() OVER (ORDER BY SUM(o.amount) DESC) AS city_rank
FROM orders o JOIN customers c ON c.customer_id = o.customer_id
WHERE o.status = 'shipped'
GROUP BY c.city
ORDER BY city_rank;`, note: 'Windows run after GROUP BY, so they can use aggregates.',
        check: { goal: 'RANK() OVER (ORDER BY SUM(...)) in the same query as GROUP BY.', pg: /\bRANK\s*\(\s*\)\s*OVER\s*\(\s*ORDER\s+BY\s+SUM\b/i } },
      { name: 'Aggregate, then rank', pg: `WITH city_rev AS (
  SELECT c.city, SUM(o.amount) AS revenue
  FROM orders o JOIN customers c ON c.customer_id = o.customer_id
  WHERE o.status = 'shipped'
  GROUP BY c.city
)
SELECT city, revenue, RANK() OVER (ORDER BY revenue DESC) AS city_rank
FROM city_rev
ORDER BY city_rank;`, note: 'Two clear steps. Same result.',
        check: { goal: 'Aggregate in a CTE or subquery, then RANK the result.', pg: /\bRANK\s*\(\s*\)\s*OVER\s*\(\s*ORDER\s+BY\s+revenue\b/i } }
    ] },
  { title: 'Remove duplicate rows', tables: 'logins', q: 'Return the logins table without duplicate rows (one row per user_id and login_date).', hint: 'Several tools remove duplicates. ROW_NUMBER is the one you use when you must keep one specific row.',
    ways: [
      { name: 'DISTINCT', pg: `SELECT DISTINCT user_id, login_date
FROM logins;`, note: 'The simplest answer.',
        check: { goal: 'Use SELECT DISTINCT.', pg: /\bSELECT\s+DISTINCT\b/i, not: /\bGROUP\s+BY\b|\bROW_NUMBER\b/i, notText: 'GROUP BY or ROW_NUMBER' } },
      { name: 'GROUP BY', pg: `SELECT user_id, login_date
FROM logins
GROUP BY user_id, login_date;`, note: 'Same result. Lets you add COUNT(*) to see how many copies each row had.',
        check: { goal: 'Use GROUP BY on both columns.', pg: /\bGROUP\s+BY\b/i, not: /\bDISTINCT\b|\bROW_NUMBER\b/i, notText: 'DISTINCT or ROW_NUMBER' } },
      { name: 'ROW_NUMBER = 1', pg: `SELECT user_id, login_date
FROM (
  SELECT user_id, login_date,
         ROW_NUMBER() OVER (PARTITION BY user_id, login_date ORDER BY user_id) AS rn
  FROM logins
) x
WHERE rn = 1;`, note: 'The pattern used in pipelines to deduplicate: change the ORDER BY to choose which copy survives (for example the latest load).',
        check: { goal: 'Number copies with ROW_NUMBER and keep rn = 1.', pg: /\bROW_NUMBER\s*\(/i, not: /\bDISTINCT\b/i, notText: 'DISTINCT' } }
    ] },
  { title: 'Top N per group, by an aggregate', tables: 'orders, customers', q: 'Top 2 customers by total shipped amount in each city. Return city, name and total.', hint: 'Aggregate per customer, then rank within each city.',
    ways: [
      { name: 'ROW_NUMBER over aggregate', pg: `WITH totals AS (
  SELECT c.city, c.name, SUM(o.amount) AS total
  FROM orders o JOIN customers c ON c.customer_id = o.customer_id
  WHERE o.status = 'shipped'
  GROUP BY c.city, c.name
)
SELECT city, name, total
FROM (SELECT t.*, ROW_NUMBER() OVER (PARTITION BY city ORDER BY total DESC) AS rn FROM totals t) r
WHERE rn <= 2;`, note: 'The standard pattern.',
        check: { goal: 'ROW_NUMBER (or RANK) partitioned by city.', pg: /\b(ROW_NUMBER|RANK|DENSE_RANK)\s*\(\s*\)\s*OVER\s*\(\s*PARTITION\s+BY\b/i, not: /\bLATERAL\b|\bAPPLY\b/i, notText: 'LATERAL or APPLY' } },
      { name: 'LATERAL / CROSS APPLY', pg: `WITH totals AS (
  SELECT c.city, c.name, SUM(o.amount) AS total
  FROM orders o JOIN customers c ON c.customer_id = o.customer_id
  WHERE o.status = 'shipped'
  GROUP BY c.city, c.name
)
SELECT ci.city, t.name, t.total
FROM (SELECT DISTINCT city FROM totals) ci
CROSS JOIN LATERAL (
  SELECT name, total FROM totals
  WHERE totals.city = ci.city
  ORDER BY total DESC
  LIMIT 2
) t;`, ss: `WITH totals AS (
  SELECT c.city, c.name, SUM(o.amount) AS total
  FROM orders o JOIN customers c ON c.customer_id = o.customer_id
  WHERE o.status = 'shipped'
  GROUP BY c.city, c.name
)
SELECT ci.city, t.name, t.total
FROM (SELECT DISTINCT city FROM totals) ci
CROSS APPLY (
  SELECT TOP 2 name, total FROM totals
  WHERE totals.city = ci.city
  ORDER BY total DESC
) t;`, note: 'One small top-2 query per city.',
        check: { goal: 'PostgreSQL: CROSS JOIN LATERAL. SQL Server: CROSS APPLY.', pg: /\bLATERAL\b/i, ss: /\bCROSS\s+APPLY\b/i } }
    ] },
  { title: 'First row that crosses a threshold', tables: 'orders', q: 'For each customer, find the first order (by date) at which their running total of amount reached 100 or more. Return customer_id, order_id and the running total at that order.', hint: 'Compute a running total, keep the rows at or above 100, then take the earliest per customer.',
    ways: [
      { name: 'Running SUM + ROW_NUMBER', pg: `WITH running AS (
  SELECT customer_id, order_id, order_date,
         SUM(amount) OVER (PARTITION BY customer_id ORDER BY order_date, order_id
                           ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running_total
  FROM orders
), crossed AS (
  SELECT r.*, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY order_date, order_id) AS rn
  FROM running r
  WHERE running_total >= 100
)
SELECT customer_id, order_id, running_total
FROM crossed
WHERE rn = 1;`, note: 'Two windows: one to accumulate, one to pick the first qualifying row.',
        check: { goal: 'Running SUM(...) OVER, then ROW_NUMBER to keep the first row at or above 100.', pg: /\bSUM\s*\([\s\S]*\bOVER\b[\s\S]*\bROW_NUMBER\b|\bROW_NUMBER\b[\s\S]*\bSUM\s*\([\s\S]*\bOVER\b/i } },
      { name: 'Previous total below 100', pg: `WITH running AS (
  SELECT customer_id, order_id, amount,
         SUM(amount) OVER (PARTITION BY customer_id ORDER BY order_date, order_id
                           ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running_total
  FROM orders
)
SELECT customer_id, order_id, running_total
FROM running
WHERE running_total >= 100
  AND running_total - amount < 100;`, note: 'The crossing row is the one where the total before it was under 100 and the total after it is not. One window, no ranking.',
        check: { goal: 'Keep the row where running_total >= 100 and running_total − amount < 100. No ROW_NUMBER.', pg: /-\s*amount\s*<\s*100/i, not: /\bROW_NUMBER\b|\bRANK\b/i, notText: 'ROW_NUMBER or RANK' } },
      { name: 'Correlated running total', pg: `SELECT o.customer_id, o.order_id, t.running_total
FROM orders o
CROSS JOIN LATERAL (
  SELECT SUM(o2.amount) AS running_total
  FROM orders o2
  WHERE o2.customer_id = o.customer_id
    AND (o2.order_date < o.order_date OR (o2.order_date = o.order_date AND o2.order_id <= o.order_id))
) t
WHERE t.running_total >= 100
  AND t.running_total - o.amount < 100;`, ss: `SELECT o.customer_id, o.order_id, t.running_total
FROM orders o
CROSS APPLY (
  SELECT SUM(o2.amount) AS running_total
  FROM orders o2
  WHERE o2.customer_id = o.customer_id
    AND (o2.order_date < o.order_date OR (o2.order_date = o.order_date AND o2.order_id <= o.order_id))
) t
WHERE t.running_total >= 100
  AND t.running_total - o.amount < 100;`, note: 'Computes each running total with a subquery. Works without window functions, but reads the table once per row.',
        check: { goal: 'Compute the running total with LATERAL / CROSS APPLY instead of a window function.', pg: /\bLATERAL\b/i, ss: /\bCROSS\s+APPLY\b/i, not: /\bOVER\s*\(/i, notText: 'a window function' } }
    ] }
 ] }
];
