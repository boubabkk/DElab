// Lessons for the SQL path. L(pg) returns the 17 lessons for the chosen dialect.
const L = (pg) => [
  { idea: 'WHERE keeps the rows you want; ORDER BY sorts what is left. The database runs the clauses in this order: FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT. Most beginner mistakes come from forgetting that order.',
    code: pg ? `SELECT name, category, price
FROM products
WHERE category = 'Books'
  AND price BETWEEN 25 AND 50
ORDER BY price DESC, name
LIMIT 3;` : `SELECT TOP 3 name, category, price
FROM products
WHERE category = 'Books'
  AND price BETWEEN 25 AND 50
ORDER BY price DESC, name;`,
    points: ['NULL is never equal to anything: write IS NULL / IS NOT NULL, never = NULL.', 'A SELECT alias works in ORDER BY but not in WHERE, because WHERE runs before SELECT.', 'Without ORDER BY the row order is not guaranteed, even if it looks stable.'],
    check: { q: 'SELECT amount * 1.15 AS with_tax FROM orders WHERE with_tax > 100 fails. Why?', o: ['Aliases need double quotes', 'WHERE runs before SELECT, so with_tax does not exist yet', 'You cannot multiply a numeric column', 'WHERE must come after ORDER BY'], a: 1,
      why: 'WHERE is evaluated before SELECT. Repeat the expression (WHERE amount * 1.15 > 100) or compute it in a subquery/CTE first.' },
    prac: 0, ex: 'where' },

  { idea: 'INNER JOIN keeps only rows that match on both sides. LEFT JOIN keeps every row from the left table and fills the right side with NULL when nothing matches. "Find rows with no match" (an anti-join) is LEFT JOIN + IS NULL, or NOT EXISTS.',
    code: `-- customers who never ordered (anti-join)
SELECT c.customer_id, c.name
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
WHERE o.order_id IS NULL;`,
    points: ['With a LEFT JOIN, a filter on the right table belongs in ON. In WHERE it removes the NULL rows and turns it back into an inner join.', 'NOT IN (subquery) returns no rows at all if the subquery contains one NULL. Prefer NOT EXISTS.', 'A join can multiply rows: one customer × 3 orders = 3 rows.'],
    check: { q: "SELECT name FROM employees WHERE emp_id NOT IN (SELECT manager_id FROM employees). The top boss has manager_id NULL. What comes back?", o: ['All employees who manage nobody', 'No rows at all', 'Only the top boss', 'An error'], a: 1,
      why: 'x NOT IN (1, 2, NULL) means x <> 1 AND x <> 2 AND x <> NULL. The last part is unknown, so no row passes. Use NOT EXISTS, or add WHERE manager_id IS NOT NULL inside.' },
    prac: 1, ex: 'left' },

  { idea: 'INSERT adds rows, UPDATE changes them, DELETE removes them. An "upsert" inserts a new row or updates the existing one on a key. In data pipelines upserts make a load idempotent: re-running it gives the same result instead of duplicates.',
    code: pg ? `-- upsert: insert, or update if the key exists
INSERT INTO products (product_id, name, category, price)
VALUES (1, 'Data Systems', 'Books', 54.99)
ON CONFLICT (product_id)
DO UPDATE SET price = EXCLUDED.price;

-- update using another table
UPDATE products p
SET price = p.price * 0.9
FROM (SELECT DISTINCT product_id FROM order_items) s
WHERE s.product_id = p.product_id;

-- check the result
SELECT product_id, name, price
FROM products WHERE product_id IN (1, 2, 12);` : `-- upsert with MERGE
MERGE products AS t
USING (VALUES (1, 'Data Systems', 'Books', 54.99))
      AS s (product_id, name, category, price)
ON t.product_id = s.product_id
WHEN MATCHED THEN UPDATE SET price = s.price
WHEN NOT MATCHED THEN INSERT (product_id, name, category, price)
     VALUES (s.product_id, s.name, s.category, s.price);

-- update using another table
UPDATE p SET price = p.price * 0.9
FROM products p
JOIN (SELECT DISTINCT product_id FROM order_items) s
  ON s.product_id = p.product_id;

-- check the result
SELECT product_id, name, price
FROM products WHERE product_id IN (1, 2, 12);`,
    points: ['Before an UPDATE or DELETE, run a SELECT with the same WHERE to see which rows it touches.', 'Wrap risky changes in BEGIN … COMMIT so you can ROLLBACK.', 'PostgreSQL 15+ also has MERGE; ON CONFLICT is the usual short form.'],
    check: { q: 'A nightly load crashes halfway and is run again. Which design makes the re-run safe?', o: ['Plain INSERT of all rows', 'Upsert (MERGE / ON CONFLICT) on a business key', 'DELETE everything, then INSERT, with no transaction', 'Add DISTINCT to the SELECT'], a: 1,
      why: 'An upsert on a key is idempotent: running it twice leaves the same data. This is the "exactly-once effect" idea from DDIA chapter 11.' },
    prac: -1, ex: '' },

  { idea: 'Each database has its own function names for text, numbers and dates. The ideas are the same: cut text, round numbers, truncate dates to a period, add an interval, and measure the difference between two dates.',
    code: pg ? `SELECT order_id,
       DATE_TRUNC('month', order_date)   AS month,
       order_date + INTERVAL '7 days'    AS due,
       EXTRACT(DOW FROM order_date)      AS weekday,
       ROUND(amount * 1.15, 2)           AS with_tax
FROM orders
WHERE order_date >= '2026-01-01'
  AND order_date <  '2026-02-01';` : `SELECT order_id,
       DATETRUNC(month, order_date)      AS month,   -- SQL Server 2022
       DATEADD(day, 7, order_date)       AS due,
       DATEPART(weekday, order_date)     AS weekday,
       ROUND(amount * 1.15, 2)           AS with_tax
FROM orders
WHERE order_date >= '2026-01-01'
  AND order_date <  '2026-02-01';`,
    points: ['Filter dates with a half-open range (>= start AND < next start). It uses indexes and never misses times after midnight.', 'Integer ÷ integer is integer division in both databases: 7 / 2 = 3. Write 7 / 2.0 for 3.5.', pg ? 'Text: || joins strings, LENGTH(), SUBSTRING(), POSITION(), ILIKE for case-insensitive search.' : 'Text: + or CONCAT() joins strings, LEN(), SUBSTRING(), CHARINDEX(); LIKE follows the column collation.'],
    check: { q: 'SELECT 7 / 2 returns…', o: ['3.5', '3', '4', 'An error'], a: 1,
      why: 'Both operands are integers, so the result is an integer (truncated). Make one side a decimal to get 3.5.' },
    prac: 5, ex: '' },

  { idea: 'GROUP BY turns many rows into one row per group, and aggregates (COUNT, SUM, AVG, MIN, MAX) summarize each group. WHERE filters rows before grouping; HAVING filters the groups after.',
    code: `SELECT customer_id,
       COUNT(*)    AS orders,
       SUM(amount) AS spent
FROM orders
WHERE status <> 'cancelled'
GROUP BY customer_id
HAVING SUM(amount) > 300
ORDER BY spent DESC;`,
    points: ['Every column in SELECT must be inside an aggregate or listed in GROUP BY.', 'COUNT(*) counts rows, COUNT(col) skips NULLs, COUNT(DISTINCT col) counts different values.', 'Use WHERE for row conditions: it shrinks the data before the expensive grouping.'],
    check: { q: 'Keep only cities with more than 2 customers. Where does COUNT(*) > 2 go?', o: ['WHERE COUNT(*) > 2', 'HAVING COUNT(*) > 2', 'ORDER BY COUNT(*) > 2', 'In the SELECT list'], a: 1,
      why: 'COUNT(*) only exists after grouping, so the condition goes in HAVING. WHERE runs before GROUP BY and cannot see aggregates.' },
    prac: 2, ex: 'group' },

  { idea: 'To report every customer with their totals, including customers with zero orders, combine a LEFT JOIN with aggregates. The traps are counting the NULL row as 1 and fan-out: joining two child tables multiplies rows before you sum them.',
    code: `-- aggregate first, then join: no fan-out
WITH per_customer AS (
  SELECT customer_id, COUNT(*) AS orders, SUM(amount) AS spent
  FROM orders
  GROUP BY customer_id
)
SELECT c.name,
       COALESCE(p.orders, 0) AS orders,
       COALESCE(p.spent, 0)  AS spent
FROM customers c
LEFT JOIN per_customer p ON p.customer_id = c.customer_id
ORDER BY spent DESC;`,
    points: ['After a LEFT JOIN, count a right-side column, COUNT(o.order_id), so customers without orders get 0, not 1.', 'Joining orders and order_items and then SUM(o.amount) repeats each amount once per item. Aggregate each table first.', 'COALESCE(x, 0) turns the NULL of "no match" into 0 for reports.'],
    check: { q: 'customers LEFT JOIN orders … GROUP BY c.customer_id with COUNT(*). What does a customer with no orders get?', o: ['0', '1', 'NULL', 'The customer disappears'], a: 1,
      why: 'The LEFT JOIN produces one row for that customer (with NULLs on the order side), and COUNT(*) counts that row. COUNT(o.order_id) gives 0.' },
    prac: 2, ex: 'left' },

  { idea: 'CASE returns a value based on conditions, like if/else inside a query. Use it to label rows, and inside an aggregate to count or sum only some rows. That second trick is called conditional aggregation.',
    code: pg ? `SELECT customer_id,
       COUNT(*) FILTER (WHERE status = 'shipped')  AS shipped,
       SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled,
       CASE WHEN SUM(amount) >= 500 THEN 'gold'
            WHEN SUM(amount) >= 200 THEN 'silver'
            ELSE 'bronze' END AS tier
FROM orders
GROUP BY customer_id;` : `SELECT customer_id,
       SUM(CASE WHEN status = 'shipped'   THEN 1 ELSE 0 END) AS shipped,
       SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled,
       CASE WHEN SUM(amount) >= 500 THEN 'gold'
            WHEN SUM(amount) >= 200 THEN 'silver'
            ELSE 'bronze' END AS tier
FROM orders
GROUP BY customer_id;`,
    points: ['The first WHEN that is true wins, so put the strictest condition first.', 'No ELSE means NULL for rows that match nothing.', pg ? 'COUNT(*) FILTER (WHERE …) is the PostgreSQL short form of SUM(CASE …).' : 'SQL Server has IIF(cond, a, b) as a short two-way CASE.'],
    check: { q: "CASE WHEN amount >= 100 THEN 'medium' WHEN amount >= 500 THEN 'large' ELSE 'small' END. An order of 800 gets…", o: ["'large'", "'medium'", "'small'", 'NULL'], a: 1,
      why: '800 >= 100 is checked first and is true, so CASE stops there. Put >= 500 before >= 100.' },
    prac: 4, ex: '' },

  { idea: 'A subquery is a query inside another query. It can return one value (scalar), a list (IN / EXISTS), or a whole table (in FROM). A CTE (WITH name AS …) is a named subquery written at the top, so complex logic reads step by step.',
    code: `-- orders above that customer's own average
WITH avg_per_customer AS (
  SELECT customer_id, AVG(amount) AS avg_amount
  FROM orders
  GROUP BY customer_id
)
SELECT o.order_id, o.customer_id, o.amount
FROM orders o
JOIN avg_per_customer a ON a.customer_id = o.customer_id
WHERE o.amount > a.avg_amount;

-- same thing with a correlated subquery
SELECT o.order_id, o.customer_id, o.amount
FROM orders o
WHERE o.amount > (SELECT AVG(o2.amount)
                  FROM orders o2
                  WHERE o2.customer_id = o.customer_id);`,
    points: ['A correlated subquery refers to the outer row, so logically it runs once per row.', 'EXISTS stops at the first match and handles NULLs safely; it is the usual choice for "has at least one".', 'A scalar subquery must return at most one row, or the query fails.'],
    check: { q: "WHERE price > (SELECT price FROM products WHERE category = 'Music') fails at run time. Why?", o: ['Subqueries cannot be used in WHERE', 'The subquery returns more than one row', 'price is ambiguous', 'It needs an alias'], a: 1,
      why: 'A comparison with > needs one value. Use MAX(price), or > ALL (…), depending on what you mean.' },
    prac: 3, ex: '' },

  { idea: 'Window functions compute a value across related rows without collapsing them. ROW_NUMBER numbers rows 1, 2, 3. RANK gives ties the same rank and leaves a gap (1, 1, 3). DENSE_RANK gives ties the same rank with no gap (1, 1, 2).',
    code: `SELECT name, salary,
       ROW_NUMBER() OVER (ORDER BY salary DESC) AS rn,
       RANK()       OVER (ORDER BY salary DESC) AS rnk,
       DENSE_RANK() OVER (ORDER BY salary DESC) AS dense
FROM employees;`,
    points: ['OVER (ORDER BY …) defines the ranking order; add PARTITION BY to restart the ranking for each group.', 'You cannot filter on a window function in WHERE: wrap the query in a CTE and filter outside.', 'ROW_NUMBER with ties is arbitrary unless you add a tie-breaker column to ORDER BY.'],
    check: { q: 'Why does WHERE RANK() OVER (ORDER BY salary DESC) = 1 fail?', o: ['RANK needs PARTITION BY', 'Window functions are computed after WHERE', 'RANK only works in SQL Server', 'You must use = 0'], a: 1,
      why: 'Windows are evaluated after WHERE, GROUP BY and HAVING. Compute the rank in a CTE, then filter on it.' },
    prac: 6, ex: 'rownum' },

  { idea: '"Top n per group" (the highest-paid per department, the latest order per customer) = number the rows inside each group with ROW_NUMBER, RANK or DENSE_RANK … OVER (PARTITION BY group ORDER BY …), then keep the numbers you want.',
    code: `WITH ranked AS (
  SELECT dept, name, salary,
         DENSE_RANK() OVER (
           PARTITION BY dept
           ORDER BY salary DESC
         ) AS r
  FROM employees
)
SELECT dept, name, salary
FROM ranked
WHERE r <= 2
ORDER BY dept, salary DESC;`,
    points: ['ROW_NUMBER returns exactly n rows per group; RANK and DENSE_RANK return more when there are ties.', 'Say which one you chose and why. Interviewers ask about ties.', pg ? 'PostgreSQL shortcut for n = 1: SELECT DISTINCT ON (dept) … ORDER BY dept, salary DESC.' : 'SQL Server alternative: CROSS APPLY (SELECT TOP 2 … ORDER BY salary DESC).'],
    check: { q: 'Two employees tie for the highest salary in a department. With RANK() … AS r and WHERE r = 1, how many rows for that department?', o: ['1', '2', '0', 'It depends on insert order'], a: 1,
      why: 'Both get rank 1. With ROW_NUMBER only one would be returned, chosen arbitrarily unless you add a tie-breaker.' },
    prac: 6, ex: 'rownum' },

  { idea: 'LAG reads a value from an earlier row and LEAD from a later row, in the order you give in OVER. Use them for "change since last time", "days between orders" or "next event".',
    code: pg ? `SELECT customer_id, order_date, amount,
       LAG(amount) OVER w                    AS prev_amount,
       amount - LAG(amount) OVER w           AS change,
       order_date - LAG(order_date) OVER w   AS gap
FROM orders
WINDOW w AS (PARTITION BY customer_id ORDER BY order_date)
ORDER BY customer_id, order_date;` : `SELECT customer_id, order_date, amount,
       LAG(amount) OVER (PARTITION BY customer_id ORDER BY order_date) AS prev_amount,
       amount - LAG(amount) OVER (PARTITION BY customer_id ORDER BY order_date) AS change,
       DATEDIFF(day, LAG(order_date) OVER (PARTITION BY customer_id ORDER BY order_date),
                order_date) AS gap_days
FROM orders
ORDER BY customer_id, order_date;`,
    points: ['The first row of each partition has no previous row, so LAG returns NULL.', 'LAG(col, offset, default) lets you pick how far back and what to return instead of NULL.', 'LAG/LEAD avoid a self-join on "row n − 1", which is slower and harder to read.'],
    check: { q: 'LAG(amount, 1, 0) OVER (PARTITION BY customer_id ORDER BY order_date) on each customer\'s first order returns…', o: ['NULL', '0', 'The same amount', 'An error'], a: 1,
      why: 'The third argument is the default used when there is no previous row.' },
    prac: 7, ex: '' },

  { idea: 'An aggregate with OVER (ORDER BY …) gives running totals and moving averages. The frame clause (ROWS BETWEEN …) says which rows around the current one are included.',
    code: `SELECT order_id, order_date, amount,
       SUM(amount) OVER (
         ORDER BY order_date, order_id
         ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
       ) AS running_total,
       AVG(amount) OVER (
         ORDER BY order_date, order_id
         ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
       ) AS avg_last_3
FROM orders
ORDER BY order_date, order_id;`,
    points: ['With ORDER BY and no frame, the default is RANGE: rows with the same ORDER BY value are summed together.', 'ROWS counts rows, not days. If days are missing, "last 7 rows" is not "last 7 days".', 'Add PARTITION BY for a running total per customer.'],
    check: { q: 'SUM(amount) OVER (ORDER BY order_date) with no frame. Two orders have the same order_date. Their running totals are…', o: ['Different: each adds its own amount', 'Equal: both include each other', 'NULL', 'Always 0'], a: 1,
      why: 'The default frame is RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW, which treats tied rows as one step. Write ROWS … and a tie-breaker to get one step per row.' },
    prac: 7, ex: '' },

  { idea: 'Pivoting turns values in rows into columns (one column per status, per month…). The portable way is conditional aggregation: one SUM(CASE …) per output column.',
    code: pg ? `SELECT c.city,
       SUM(CASE WHEN o.status = 'shipped'   THEN o.amount ELSE 0 END) AS shipped,
       SUM(CASE WHEN o.status = 'pending'   THEN o.amount ELSE 0 END) AS pending,
       SUM(CASE WHEN o.status = 'cancelled' THEN o.amount ELSE 0 END) AS cancelled
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id
GROUP BY c.city
ORDER BY c.city;` : `SELECT city, [shipped], [pending], [cancelled]
FROM (
  SELECT c.city, o.status, o.amount
  FROM orders o
  JOIN customers c ON c.customer_id = o.customer_id
) src
PIVOT (SUM(amount) FOR status IN ([shipped], [pending], [cancelled])) p
ORDER BY city;`,
    points: ['The output columns must be listed when you write the query. Unknown values need dynamic SQL.', pg ? 'PostgreSQL has no PIVOT keyword; crosstab() exists in the tablefunc extension.' : 'PIVOT returns NULL for empty cells; conditional aggregation lets you return 0.', 'The reverse, unpivot, turns columns into rows: UNION ALL, or ' + (pg ? 'CROSS JOIN LATERAL (VALUES …).' : 'UNPIVOT / CROSS APPLY (VALUES …).')],
    check: { q: 'Why can plain SQL not pivot a status list that changes every week?', o: ['CASE cannot compare text', 'The result columns must be fixed when the query is written', 'GROUP BY does not allow text', 'PIVOT only works on numbers'], a: 1,
      why: 'A query has a fixed set of output columns. New values need the query to be generated (dynamic SQL) or kept as rows.' },
    prac: 4, ex: '' },

  { idea: 'Gaps and islands finds runs of consecutive values (login streaks, uninterrupted periods). The trick: for consecutive dates, date − ROW_NUMBER is the same constant. Group by that constant and each group is one island.',
    code: pg ? `WITH d AS (
  SELECT DISTINCT user_id, login_date FROM logins
), g AS (
  SELECT user_id, login_date,
         login_date - ROW_NUMBER() OVER (
           PARTITION BY user_id ORDER BY login_date
         )::int AS grp
  FROM d
)
SELECT user_id, MIN(login_date) AS start_day,
       MAX(login_date) AS end_day, COUNT(*) AS days
FROM g
GROUP BY user_id, grp
ORDER BY user_id, start_day;` : `WITH d AS (
  SELECT DISTINCT user_id, login_date FROM logins
), g AS (
  SELECT user_id, login_date,
         DATEADD(day, -ROW_NUMBER() OVER (
           PARTITION BY user_id ORDER BY login_date
         ), login_date) AS grp
  FROM d
)
SELECT user_id, MIN(login_date) AS start_day,
       MAX(login_date) AS end_day, COUNT(*) AS days
FROM g
GROUP BY user_id, grp
ORDER BY user_id, start_day;`,
    points: ['Remove duplicate dates first (DISTINCT): a repeated day breaks the constant.', 'To find the gaps instead, compare each date with LEAD(date) and keep differences > 1 day.', 'The same idea works for numbers: id − ROW_NUMBER.'],
    check: { q: 'Login days 1, 2, 3, 5, 6 numbered 1–5. day − row_number gives 0, 0, 0, 1, 1. How many islands?', o: ['1', '2', '3', '5'], a: 1,
      why: 'Two distinct values (0 and 1) → two runs: days 1–3 and days 5–6.' },
    prac: 8, ex: '' },

  { idea: 'A recursive CTE walks a tree or graph (org charts, categories, bill of materials). It has an anchor query (the starting rows) UNION ALL a recursive query that joins back to the CTE itself, repeated until no new rows appear.',
    code: `WITH ${pg ? 'RECURSIVE ' : ''}chain AS (
  SELECT emp_id, name, manager_id, 0 AS depth
  FROM employees
  WHERE manager_id IS NULL          -- anchor: the top boss
  UNION ALL
  SELECT e.emp_id, e.name, e.manager_id, c.depth + 1
  FROM employees e
  JOIN chain c ON e.manager_id = c.emp_id   -- recursive step
)
SELECT emp_id, name, depth
FROM chain
ORDER BY depth, emp_id;`,
    points: [pg ? 'PostgreSQL needs the RECURSIVE keyword; SQL Server does not.' : 'SQL Server stops after 100 levels by default; change it with OPTION (MAXRECURSION n).', 'Data with a cycle loops forever: track the path or a depth limit.', 'Use UNION ALL; UNION would also dedupe on every step and is slower.'],
    check: { q: 'In SQL Server, a recursive CTE goes deeper than its default limit. What happens?', o: ['It stops silently at level 100', 'It fails with an error after 100 levels', 'It runs forever', 'There is no limit'], a: 1,
      why: 'The default MAXRECURSION is 100, and exceeding it raises an error. Set OPTION (MAXRECURSION 0) for no limit, carefully.' },
    prac: 9, ex: '' },

  { idea: 'ROLLUP adds subtotal and grand-total rows to a GROUP BY. CUBE adds totals for every combination of the columns. GROUPING SETS lets you list exactly which groupings you want.',
    code: `SELECT COALESCE(p.category, 'All categories') AS category,
       CASE WHEN GROUPING(c.city) = 1 THEN 'All cities' ELSE c.city END AS city,
       SUM(i.quantity * p.price) AS sales
FROM orders o
JOIN customers c   ON c.customer_id = o.customer_id
JOIN order_items i ON i.order_id = o.order_id
JOIN products p    ON p.product_id = i.product_id
GROUP BY ROLLUP (p.category, c.city)
ORDER BY GROUPING(p.category), category, GROUPING(c.city), city;`,
    points: ['Subtotal rows show NULL in the rolled-up column. GROUPING(col) = 1 tells them apart from a real NULL.', 'CUBE on n columns produces 2ⁿ groupings, so the output grows fast.', 'In a warehouse, these are the report totals that BI tools compute for you.'],
    check: { q: 'Which groupings does GROUP BY ROLLUP (a, b) produce?', o: ['(a, b) only', '(a, b), (a), ()', '(a, b), (a), (b), ()', '(a), (b)'], a: 1,
      why: 'ROLLUP removes columns from the right: (a, b), then (a), then the grand total (). CUBE would add (b) too.' },
    prac: -1, ex: '' },

  { idea: 'A histogram counts how many things fall into each bucket. Usually two levels of GROUP BY: compute a value per entity, then count entities per bucket. NTILE(n) splits rows into n groups of almost equal size, for example quartiles.',
    code: pg ? `WITH per_customer AS (
  SELECT customer_id, COUNT(*) AS orders
  FROM orders
  GROUP BY customer_id
)
SELECT orders AS bucket, COUNT(*) AS customers
FROM per_customer
GROUP BY orders
ORDER BY bucket;

-- price bands of $20
SELECT WIDTH_BUCKET(price, 0, 80, 4) AS band, COUNT(*)
FROM products
GROUP BY band ORDER BY band;` : `WITH per_customer AS (
  SELECT customer_id, COUNT(*) AS orders
  FROM orders
  GROUP BY customer_id
)
SELECT orders AS bucket, COUNT(*) AS customers
FROM per_customer
GROUP BY orders
ORDER BY bucket;

-- price bands of $20
SELECT FLOOR(price / 20) * 20 AS band_start, COUNT(*) AS products
FROM products
GROUP BY FLOOR(price / 20) * 20 ORDER BY band_start;`,
    points: ['Empty buckets do not appear. LEFT JOIN from a list of all buckets ' + (pg ? '(generate_series)' : '(a numbers table)') + ' to show them with 0.', 'NTILE makes groups with equal row counts, not equal value ranges.', 'This is the DataLemur tweet-histogram pattern from the problem below.'],
    check: { q: 'NTILE(4) over 10 rows. How many rows in each group?', o: ['3, 3, 3, 1', '3, 3, 2, 2', '2, 2, 3, 3', '2, 2, 2, 4'], a: 1,
      why: '10 / 4 = 2 remainder 2. The first two groups get one extra row: 3, 3, 2, 2.' },
    prac: 2, ex: '' }
];
module.exports = L;
