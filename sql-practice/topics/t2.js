module.exports = [
 { name: 'Joins and NULLs', ref: 'Cookbook Ch. 3', qs: [
  { title: 'Order with customer name', tables: 'orders, customers', q: 'List every order with its customer’s name and the amount.', hint: 'Match orders.customer_id to customers.customer_id.',
    ways: [
      { name: 'JOIN ... ON', pg: `SELECT o.order_id, c.name, o.amount
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id;`, note: 'The modern, explicit form. The join condition stays next to the table it belongs to.',
        check: { goal: 'Use JOIN ... ON.', pg: /\bJOIN\b[\s\S]*\bON\b/i } },
      { name: 'Comma join + WHERE', pg: `SELECT o.order_id, c.name, o.amount
FROM orders o, customers c
WHERE c.customer_id = o.customer_id;`, note: 'Old style. Same result, but forget the WHERE and you get every order paired with every customer.',
        check: { goal: 'List both tables in FROM separated by a comma, and join in WHERE.', pg: /\bFROM\s+\w+(\s+\w+)?\s*,\s*\w+/i, not: /\bJOIN\b/i, notText: 'JOIN' } }
    ] },
  { title: 'Three-table join', tables: 'order_items, orders, products', q: 'For every order line, show order_id, order_date, product name and quantity.', hint: 'order_items links orders to products.',
    ways: [
      { name: 'Two JOINs', pg: `SELECT o.order_id, o.order_date, p.name, oi.quantity
FROM order_items oi
JOIN orders o   ON o.order_id = oi.order_id
JOIN products p ON p.product_id = oi.product_id;`, note: 'Start from the table that has one row per thing you want to list, here one row per order line.' }
    ] },
  { title: 'Keep rows without a match', tables: 'customers, orders', q: 'List every customer with each of their order_ids. Customers without orders appear once with a NULL order_id.', hint: 'An inner join drops customers that have no orders.',
    ways: [
      { name: 'LEFT JOIN', pg: `SELECT c.customer_id, c.name, o.order_id
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id;`, note: 'LEFT JOIN keeps every row of the left table.',
        check: { goal: 'Use LEFT JOIN.', pg: /\bLEFT\s+(OUTER\s+)?JOIN\b/i } },
      { name: 'RIGHT JOIN', pg: `SELECT c.customer_id, c.name, o.order_id
FROM orders o
RIGHT JOIN customers c ON o.customer_id = c.customer_id;`, note: 'Same result with the tables swapped. Most teams write only LEFT JOINs because they read top to bottom.',
        check: { goal: 'Use RIGHT JOIN with orders on the left.', pg: /\bRIGHT\s+(OUTER\s+)?JOIN\b/i, not: /\bLEFT\s+(OUTER\s+)?JOIN\b/i, notText: 'LEFT JOIN' } }
    ] },
  { title: 'Rows with no match', tables: 'customers, orders', q: 'Find the customers who have never placed an order. Return customer_id and name.', hint: 'Several patterns work. Think about what happens with NULLs in each one.',
    ways: [
      { name: 'LEFT JOIN ... IS NULL', pg: `SELECT c.customer_id, c.name
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
WHERE o.order_id IS NULL;`, note: 'Keeps all customers, then keeps only those where the join found nothing (an "anti-join", Cookbook 3.5).',
        check: { goal: 'LEFT JOIN, then keep rows where the orders side IS NULL.', pg: /\bLEFT\s+(OUTER\s+)?JOIN\b[\s\S]*\bIS\s+NULL\b/i, not: /\bEXISTS\b|\bNOT\s+IN\b|\bEXCEPT\b/i, notText: 'EXISTS, NOT IN or EXCEPT' } },
      { name: 'NOT EXISTS', pg: `SELECT c.customer_id, c.name
FROM customers c
WHERE NOT EXISTS (
  SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id
);`, note: 'The safest choice: NULLs cannot break it, and it stops at the first match.',
        check: { goal: 'Use NOT EXISTS.', pg: /\bNOT\s+EXISTS\b/i, not: /\bJOIN\b|\bNOT\s+IN\b|\bEXCEPT\b/i, notText: 'JOIN, NOT IN or EXCEPT' } },
      { name: 'NOT IN', pg: `SELECT customer_id, name
FROM customers
WHERE customer_id NOT IN (
  SELECT customer_id FROM orders WHERE customer_id IS NOT NULL
);`, note: 'Works here, but if the subquery ever returns a NULL, NOT IN returns no rows at all. The IS NOT NULL guard protects you (Cookbook 3.12).',
        check: { goal: 'Use NOT IN with a subquery.', pg: /\bNOT\s+IN\s*\(\s*SELECT\b/i, not: /\bEXISTS\b|\bJOIN\b|\bEXCEPT\b/i, notText: 'EXISTS, JOIN or EXCEPT' } },
      { name: 'EXCEPT', pg: `SELECT customer_id, name FROM customers
EXCEPT
SELECT c.customer_id, c.name
FROM customers c
JOIN orders o ON o.customer_id = c.customer_id;`, note: 'Set difference: all customers minus customers with orders. Also removes duplicates.',
        check: { goal: 'Use EXCEPT.', pg: /\bEXCEPT\b/i, not: /\bNOT\s+EXISTS\b|\bNOT\s+IN\b|\bIS\s+NULL\b/i, notText: 'NOT EXISTS, NOT IN or IS NULL' } }
    ] },
  { title: 'Count matches, including zero', tables: 'customers, orders', q: 'Show every customer with their number of shipped orders. Customers with none must show 0.', hint: 'If you filter status in WHERE after a LEFT JOIN, the customers without shipped orders disappear.',
    ways: [
      { name: 'Condition in ON', pg: `SELECT c.customer_id, c.name, COUNT(o.order_id) AS shipped_orders
FROM customers c
LEFT JOIN orders o
  ON o.customer_id = c.customer_id
 AND o.status = 'shipped'
GROUP BY c.customer_id, c.name;`, note: 'COUNT(o.order_id) skips the NULLs from unmatched customers, giving 0. COUNT(*) would give 1 (Cookbook 3.10).',
        check: { goal: 'LEFT JOIN with the status condition inside ON, then GROUP BY.', pg: /\bLEFT\s+(OUTER\s+)?JOIN\b[\s\S]*\bON\b[\s\S]*\bAND\b[\s\S]*status/i, not: /\(\s*SELECT\b/i, notText: 'a subquery' } },
      { name: 'Scalar subquery', pg: `SELECT c.customer_id, c.name,
       (SELECT COUNT(*) FROM orders o
        WHERE o.customer_id = c.customer_id
          AND o.status = 'shipped') AS shipped_orders
FROM customers c;`, note: 'One small count per customer. Very readable; fine for small result sets.',
        check: { goal: 'Count in a subquery inside SELECT, with no JOIN.', pg: /\bSELECT\b[\s\S]*\(\s*SELECT\s+COUNT\b/i, not: /\bJOIN\b/i, notText: 'JOIN' } },
      { name: 'Join a pre-aggregated table', pg: `SELECT c.customer_id, c.name, COALESCE(s.n, 0) AS shipped_orders
FROM customers c
LEFT JOIN (
  SELECT customer_id, COUNT(*) AS n
  FROM orders
  WHERE status = 'shipped'
  GROUP BY customer_id
) s ON s.customer_id = c.customer_id;`, note: 'Aggregate first, join second. This scales best and avoids join fan-out when you add more tables.',
        check: { goal: 'Aggregate orders in a subquery, LEFT JOIN it, and turn NULL into 0 with COALESCE.', pg: /\bJOIN\s*\(\s*SELECT\b[\s\S]*\bCOALESCE\b|\bCOALESCE\b[\s\S]*\bJOIN\s*\(\s*SELECT\b/i } }
    ] },
  { title: 'Self-join', tables: 'employees', q: 'List each employee with their manager’s name. The CEO has no manager and must still appear.', hint: 'The manager is another row of the same table.',
    ways: [
      { name: 'LEFT self-join', pg: `SELECT e.name AS employee, m.name AS manager
FROM employees e
LEFT JOIN employees m ON m.emp_id = e.manager_id;`, note: 'Two aliases for the same table. LEFT keeps the CEO.',
        check: { goal: 'Join employees to itself with LEFT JOIN.', pg: /\bemployees\s+\w+\s+LEFT\s+(OUTER\s+)?JOIN\s+employees\b/i } },
      { name: 'Scalar subquery', pg: `SELECT e.name AS employee,
       (SELECT m.name FROM employees m WHERE m.emp_id = e.manager_id) AS manager
FROM employees e;`, note: 'Returns NULL automatically when there is no manager.',
        check: { goal: 'Look up the manager name with a subquery in SELECT.', pg: /\(\s*SELECT\b/i, not: /\bJOIN\b/i, notText: 'JOIN' } }
    ] },
  { title: 'Compare to a related row', tables: 'employees', q: 'Find the employees who earn more than 75% of their manager’s salary. Return the employee name, their salary and the manager’s salary.', hint: 'You need the employee row and the manager row side by side.',
    ways: [
      { name: 'Self-join', pg: `SELECT e.name, e.salary, m.salary AS manager_salary
FROM employees e
JOIN employees m ON m.emp_id = e.manager_id
WHERE e.salary > 0.75 * m.salary;`, note: 'An inner join is right here: employees without a manager cannot qualify.',
        check: { goal: 'Self-join employees and compare in WHERE.', pg: /\bJOIN\s+employees\b/i, not: /\(\s*SELECT\b/i, notText: 'a subquery' } },
      { name: 'Correlated subqueries', pg: `SELECT e.name, e.salary,
       (SELECT m.salary FROM employees m WHERE m.emp_id = e.manager_id) AS manager_salary
FROM employees e
WHERE e.salary > 0.75 * (SELECT m.salary FROM employees m WHERE m.emp_id = e.manager_id);`, note: 'Correct, but the lookup is written twice. A join or CTE avoids the repetition.',
        check: { goal: 'Use subqueries to fetch the manager salary, no JOIN.', pg: /\(\s*SELECT\b[\s\S]*\(\s*SELECT\b/i, not: /\bJOIN\b/i, notText: 'JOIN' } }
    ] },
  { title: 'Pairs from the same table', tables: 'order_items, products', q: 'List each pair of products that appear together in at least one order. Show each pair once, as (first name, second name) with the lower product_id first.', hint: 'Join order_items to itself on order_id. How do you stop (A, B) and (B, A) both appearing, and A paired with itself?',
    ways: [
      { name: 'Self-join with <', pg: `SELECT DISTINCT p1.name AS first_product, p2.name AS second_product
FROM order_items a
JOIN order_items b ON b.order_id = a.order_id
                  AND b.product_id > a.product_id
JOIN products p1 ON p1.product_id = a.product_id
JOIN products p2 ON p2.product_id = b.product_id;`, note: 'b.product_id > a.product_id removes self-pairs and mirror pairs in one condition. DISTINCT removes pairs repeated across orders.',
        check: { goal: 'Self-join order_items with a > or < condition on product_id.', pg: /product_id\s*[<>]\s*\w+\.product_id/i, not: /\bGROUP\s+BY\b/i, notText: 'GROUP BY' } },
      { name: 'Self-join + GROUP BY', pg: `SELECT p1.name AS first_product, p2.name AS second_product
FROM order_items a
JOIN order_items b ON b.order_id = a.order_id
JOIN products p1 ON p1.product_id = a.product_id
JOIN products p2 ON p2.product_id = b.product_id
WHERE a.product_id < b.product_id
GROUP BY p1.name, p2.name;`, note: 'GROUP BY instead of DISTINCT. Add COUNT(*) and you get how often each pair is bought together, the start of a recommendation feature.',
        check: { goal: 'Self-join order_items and remove repeats with GROUP BY instead of DISTINCT.', pg: /\bGROUP\s+BY\b/i, not: /\bDISTINCT\b/i, notText: 'DISTINCT' } }
    ] },
  { title: 'Avoid join fan-out', tables: 'customers, orders, order_items', q: 'For each customer who has orders, show the total amount of their orders and the total number of items (sum of quantity) they bought.', hint: 'Joining orders to order_items repeats each order once per line, so SUM(amount) counts some orders twice.',
    ways: [
      { name: 'Aggregate before joining', pg: `WITH order_totals AS (
  SELECT customer_id, SUM(amount) AS total_amount
  FROM orders
  GROUP BY customer_id
), item_totals AS (
  SELECT o.customer_id, SUM(oi.quantity) AS total_items
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  GROUP BY o.customer_id
)
SELECT t.customer_id, t.total_amount, i.total_items
FROM order_totals t
JOIN item_totals i ON i.customer_id = t.customer_id;`, note: 'Each total is computed at its own level, then joined one row per customer (Cookbook 3.9).',
        check: { goal: 'Compute each total in its own CTE or subquery, then join the results.', pg: /\bWITH\b|\bJOIN\s*\(\s*SELECT\b/i, not: /\bDISTINCT\b/i, notText: 'DISTINCT' } },
      { name: 'Subqueries in SELECT', pg: `SELECT c.customer_id,
       (SELECT SUM(o.amount) FROM orders o WHERE o.customer_id = c.customer_id) AS total_amount,
       (SELECT SUM(oi.quantity)
        FROM orders o JOIN order_items oi ON oi.order_id = o.order_id
        WHERE o.customer_id = c.customer_id) AS total_items
FROM customers c
WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id);`, note: 'Each total gets its own subquery, so they cannot multiply each other.',
        check: { goal: 'Compute both totals with subqueries inside SELECT.', pg: /\bSELECT\b[\s\S]*\(\s*SELECT\s+SUM\b[\s\S]*\(\s*SELECT\s+SUM\b/i, not: /\bWITH\b/i, notText: 'WITH' } },
      { name: 'Window over the joined rows', pg: `SELECT DISTINCT o.customer_id,
       SUM(o.amount) FILTER (WHERE x.rn = 1) OVER (PARTITION BY o.customer_id) AS total_amount,
       SUM(x.quantity) OVER (PARTITION BY o.customer_id) AS total_items
FROM orders o
JOIN (SELECT oi.*, ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY product_id) AS rn
      FROM order_items oi) x ON x.order_id = o.order_id;`, ss: `-- SQL Server has no FILTER clause for window functions.
-- Use way 1 or way 2.`, note: 'Counts each order’s amount only on its first line (rn = 1). It works, but it is the hardest to read: know it exists, prefer way 1.',
        check: { goal: 'PostgreSQL: join, then count each order’s amount only once using ROW_NUMBER and window sums.', pg: /\bROW_NUMBER\b[\s\S]*\bOVER\b/i } }
    ] },
  { title: 'Full outer join', tables: 'orders', q: 'Compare January and February 2026: one row per customer who ordered in either month, with jan_orders and feb_orders (0 when none).', hint: 'Build each month’s counts, then keep customers that appear on either side.',
    ways: [
      { name: 'FULL OUTER JOIN', pg: `WITH jan AS (
  SELECT customer_id, COUNT(*) AS n FROM orders
  WHERE order_date >= '2026-01-01' AND order_date < '2026-02-01'
  GROUP BY customer_id
), feb AS (
  SELECT customer_id, COUNT(*) AS n FROM orders
  WHERE order_date >= '2026-02-01' AND order_date < '2026-03-01'
  GROUP BY customer_id
)
SELECT COALESCE(j.customer_id, f.customer_id) AS customer_id,
       COALESCE(j.n, 0) AS jan_orders,
       COALESCE(f.n, 0) AS feb_orders
FROM jan j
FULL OUTER JOIN feb f ON f.customer_id = j.customer_id;`, note: 'Keeps rows from both sides. COALESCE picks whichever id is not NULL. This is the classic way to reconcile two datasets.',
        check: { goal: 'Use FULL OUTER JOIN between the two months.', pg: /\bFULL\s+(OUTER\s+)?JOIN\b/i } },
      { name: 'Conditional aggregation', pg: `SELECT customer_id,
       COUNT(CASE WHEN order_date < '2026-02-01' THEN 1 END) AS jan_orders,
       COUNT(CASE WHEN order_date >= '2026-02-01' THEN 1 END) AS feb_orders
FROM orders
WHERE order_date >= '2026-01-01' AND order_date < '2026-03-01'
GROUP BY customer_id;`, note: 'One pass over the table, no join. Often the fastest and simplest.',
        check: { goal: 'One GROUP BY with a CASE per month, no join.', pg: /\bCASE\b[\s\S]*\bGROUP\s+BY\b/i, not: /\bJOIN\b|\bUNION\b/i, notText: 'JOIN or UNION' } },
      { name: 'UNION ALL then aggregate', pg: `SELECT customer_id, SUM(jan) AS jan_orders, SUM(feb) AS feb_orders
FROM (
  SELECT customer_id, 1 AS jan, 0 AS feb FROM orders
  WHERE order_date >= '2026-01-01' AND order_date < '2026-02-01'
  UNION ALL
  SELECT customer_id, 0, 1 FROM orders
  WHERE order_date >= '2026-02-01' AND order_date < '2026-03-01'
) x
GROUP BY customer_id;`, note: 'Stacks both sources with flags, then sums. Useful when the two sides come from different tables.',
        check: { goal: 'Stack the two months with UNION ALL, then GROUP BY.', pg: /\bUNION\s+ALL\b/i, not: /\bJOIN\b/i, notText: 'JOIN' } }
    ] }
 ] }
];
