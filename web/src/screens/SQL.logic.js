import DCLogic from '../lib/dclogic.js';
export default class Component extends DCLogic {
  constructor(props) { super(props); this.state = { p: 0, w: 2, dia: 0, qi: 0, qp: null, lt: 0, lp: null, done: {} };
    try { const d = JSON.parse(localStorage.getItem('delab-sql-lessons') || '{}'); if (d && typeof d === 'object') this.state.done = d; } catch (e) {}
  }
  hl(code) {
    const KW = new Set('SELECT FROM WHERE AND OR NOT IN IS NULL AS ON JOIN LEFT RIGHT INNER FULL OUTER CROSS APPLY LATERAL GROUP BY HAVING ORDER ASC DESC LIMIT TOP OFFSET FETCH DISTINCT WITH RECURSIVE UNION ALL CASE WHEN THEN ELSE END OVER PARTITION ROWS RANGE BETWEEN UNBOUNDED PRECEDING FOLLOWING CURRENT ROW INSERT INTO VALUES UPDATE SET DELETE MERGE USING MATCHED CONFLICT DO EXISTS LIKE ILIKE INTERVAL FILTER WINDOW ROLLUP CUBE GROUPING SETS PIVOT UNPIVOT FOR OPTION BEGIN COMMIT ROLLBACK TRUE FALSE'.split(' '));
    const C = { kw: 'color: #C792EA; font-weight: 600', fn: 'color: #82AAFF', str: 'color: #C3E88D', num: 'color: #F78C6C', com: 'color: #7F8AB8; font-style: italic', op: 'color: #89DDFF', id: 'color: #E5E7EB' };
    const re = /(--.*$)|('(?:[^']|'')*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)|(\s+)|([^\sA-Za-z0-9_']+)/g;
    return code.split('\n').map((line) => {
      const tk = []; let m; re.lastIndex = 0;
      while ((m = re.exec(line)) !== null) {
        let k = 'id';
        if (m[1]) k = 'com'; else if (m[2]) k = 'str'; else if (m[3]) k = 'num';
        else if (m[4]) { const u = m[4].toUpperCase(); k = KW.has(u) ? 'kw' : (/^\s*\(/.test(line.slice(re.lastIndex)) ? 'fn' : 'id'); }
        else if (m[6]) k = 'op';
        tk.push({ t: m[0], s: C[k] });
      }
      return { tk };
    });
  }
  goLesson(i) {
    this.setState({ lt: i, lp: null });
    try { const el = document.getElementById('lesson'); if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
  }
  answerLesson(k, correct) {
    if (this.state.lp !== null) return;
    const done = Object.assign({}, this.state.done);
    if (correct) done[this.state.lt] = true;
    this.setState({ lp: k, done });
    try { localStorage.setItem('delab-sql-lessons', JSON.stringify(done)); } catch (e) {}
  }
  renderVals() {
    const { p, w, dia, qi, qp, lt, lp, done } = this.state;
    const pg = dia === 0;
    const levels = [
      ['Basic', '#059669', [['Filter and sort', 'Ch. 1–2'], ['Joins and NULLs', 'Ch. 3'], ['INSERT, UPDATE, MERGE', 'Ch. 4'], ['Strings, numbers, dates', 'Ch. 6–9']]],
      ['Intermediate', '#2563EB', [['GROUP BY and HAVING', 'Ch. 3, 12'], ['Outer joins with aggregates', '3.10'], ['CASE to flag rows', '12.15'], ['Subqueries and CTEs', 'Ch. 3, 11']]],
      ['Advanced', '#7C3AED', [['Ranking results', '11.9'], ['Top n per group', '11.5'], ['Next and previous rows', '11.7–11.8'], ['Moving aggregates', '12.19'], ['Pivoting', '12.1–12.3']]],
      ['Expert', '#DB2777', [['Gaps and islands', '10.1, 10.3'], ['Recursive hierarchies', 'Ch. 13'], ['Subtotals: ROLLUP, CUBE', '12.12–12.13'], ['Histograms and buckets', '12.7–12.10']]]
    ].map(([name, color, topics]) => ({
      name, color, topics: topics.map(([n, r]) => ({ name: n, ref: r })),
      headStyle: 'font-size: 12px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: ' + color
    }));
    const flat = [];
    levels.forEach((l) => l.topics.forEach((t) => { t.i = flat.length; flat.push({ name: t.name, ref: t.ref, level: l.name, color: l.color }); }));
    levels.forEach((l) => l.topics.forEach((t) => {
      const on = t.i === lt;
      t.pick = () => this.goLesson(t.i);
      t.current = on ? 'true' : 'false';
      t.mark = done[t.i] ? '✓ ' : '';
      t.style = 'width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 8px; min-height: 36px; font-size: 13px; text-align: left; padding: 6px 8px; border-radius: 8px; color: #111827; border: 1px solid ' + (on ? l.color : 'transparent') + '; background: ' + (on ? '#FFFFFF' : (done[t.i] ? '#ECFDF5' : '#F9FAFB')) + '; font-weight: ' + (on ? '600' : '400') + '; box-shadow: ' + (on ? 'inset 3px 0 0 ' + l.color : 'none');
    }));
    const LES = (pg) => [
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
];;
    const OUT = [{"cols": ["name", "category", "price"], "rows": [["SQL Recipes", "Books", "49.99"], ["Python Basics", "Books", "39.99"], ["Clean Pipelines", "Books", "29.99"]], "total": 3}, {"cols": ["customer_id", "name"], "rows": [["8", "Hana"]], "total": 1}, {"cols": ["product_id", "name", "price"], "rows": [["1", "Data Systems", "49.49"], ["2", "SQL Recipes", "44.99"], ["12", "Kart Race", "44.99"]], "total": 3}, {"cols": ["order_id", "month", "due", "weekday", "with_tax"], "rows": [["101", "2026-01-01", "2026-01-12 10:15:00", "1", "126.48"], ["102", "2026-01-01", "2026-01-12 18:40:00", "1", "22.99"], ["103", "2026-01-01", "2026-01-14 09:00:00", "3", "80.49"]], "total": 3}, {"cols": ["customer_id", "orders", "spent"], "rows": [["1", "6", "464.90"], ["2", "4", "314.92"]], "total": 2}, {"cols": ["name", "orders", "spent"], "rows": [["Amina", "6", "464.90"], ["Ben", "5", "384.91"], ["Chloé", "3", "184.96"], ["Gabriel", "2", "164.97"], ["Diego", "3", "159.96"], ["Farid", "3", "134.96"]], "total": 8}, {"cols": ["customer_id", "shipped", "cancelled", "tier"], "rows": [["3", "2", "1", "bronze"], ["5", "1", "0", "bronze"], ["4", "2", "0", "bronze"], ["6", "3", "0", "bronze"], ["2", "4", "1", "silver"], ["7", "2", "0", "bronze"]], "total": 7}, {"cols": ["order_id", "customer_id", "amount"], "rows": [["101", "1", "109.98"], ["105", "1", "84.98"], ["107", "2", "99.98"], ["109", "1", "139.97"], ["110", "6", "49.99"], ["113", "4", "89.98"]], "total": 11}, {"cols": ["name", "salary", "rn", "rnk", "dense"], "rows": [["Ana", "250000", "1", "1", "1"], ["Ben", "180000", "2", "2", "2"], ["Faye", "150000", "3", "3", "3"], ["Carla", "140000", "4", "4", "4"], ["Dev", "140000", "5", "4", "4"], ["Ivy", "130000", "6", "6", "5"]], "total": 9}, {"cols": ["dept", "name", "salary"], "rows": [["Engineering", "Ben", "180000"], ["Engineering", "Carla", "140000"], ["Engineering", "Dev", "140000"], ["Executive", "Ana", "250000"], ["Finance", "Ivy", "130000"], ["Sales", "Faye", "150000"]], "total": 7}, {"cols": ["customer_id", "order_date", "amount", "prev_amount", "change", "gap"], "rows": [["1", "2026-01-05 10:15:00", "109.98", "NULL", "NULL", "NULL"], ["1", "2026-01-05 18:40:00", "19.99", "109.98", "-89.99", "08:25:00"], ["1", "2026-02-14 11:00:00", "84.98", "19.99", "64.99", "39 days 16:20:00"], ["1", "2026-03-04 12:00:00", "139.97", "84.98", "54.99", "18 days 01:00:00"], ["1", "2026-06-10 17:00:00", "59.99", "139.97", "-79.98", "98 days 05:00:00"], ["1", "2026-11-12 14:00:00", "49.99", "59.99", "-10.00", "154 days 21:00:00"]], "total": 24}, {"cols": ["order_id", "order_date", "amount", "running_total", "avg_last_3"], "rows": [["101", "2026-01-05 10:15:00", "109.98", "109.98", "109.98"], ["102", "2026-01-05 18:40:00", "19.99", "129.97", "64.98"], ["103", "2026-01-07 09:00:00", "69.99", "199.96", "66.65"], ["104", "2026-02-02 14:30:00", "59.99", "259.95", "49.99"], ["105", "2026-02-14 11:00:00", "84.98", "344.93", "71.65"], ["106", "2026-02-15 16:20:00", "29.99", "374.92", "58.32"]], "total": 24}, {"cols": ["city", "shipped", "pending", "cancelled"], "rows": [["Montréal", "589.87", "119.98", "24.99"], ["Toronto", "449.88", "0", "69.99"], ["Vancouver", "294.94", "29.99", "0"]], "total": 3}, {"cols": ["user_id", "start_day", "end_day", "days"], "rows": [["1", "2026-11-01", "2026-11-03", "3"], ["1", "2026-11-05", "2026-11-06", "2"], ["2", "2026-11-01", "2026-11-01", "1"], ["2", "2026-11-03", "2026-11-03", "1"], ["2", "2026-11-05", "2026-11-05", "1"], ["3", "2026-11-10", "2026-11-13", "4"]], "total": 8}, {"cols": ["emp_id", "name", "depth"], "rows": [["1", "Ana", "0"], ["2", "Ben", "1"], ["6", "Faye", "1"], ["9", "Ivy", "1"], ["3", "Carla", "2"], ["4", "Dev", "2"]], "total": 9}, {"cols": ["category", "city", "sales"], "rows": [["Books", "Montréal", "474.89"], ["Books", "Toronto", "184.96"], ["Books", "Vancouver", "39.99"], ["Books", "All cities", "699.84"], ["Games", "Montréal", "189.97"], ["Games", "Toronto", "249.95"]], "total": 13}, {"cols": ["bucket", "customers"], "rows": [["2", "2"], ["3", "3"], ["5", "1"], ["6", "1"]], "total": 4}];
    const PRAC = ['Filtering and sorting', 'Joins', 'Aggregation', 'Subqueries', 'CASE', 'Dates', 'Ranking', 'LAG / LEAD', 'Gaps and islands', 'Recursive'];
    const lesson = LES(pg)[lt], meta = flat[lt], o = OUT[lt];
    const les = {
      n: String(lt + 1), name: meta.name, ref: meta.ref, level: meta.level, color: meta.color,
      idea: lesson.idea, code: lesson.code, points: lesson.points, q: lesson.check.q, why: lesson.check.why,
      outLabel: lt === 2 ? 'Result of the check query · PostgreSQL, practice data' : 'What it returns · PostgreSQL, practice data',
      cols: o ? o.cols : [], rows: o ? o.rows.map((r) => ({ cells: r })) : [],
      more: o && o.total > o.rows.length ? '+ ' + (o.total - o.rows.length) + ' more rows' : (o ? o.total + (o.total === 1 ? ' row' : ' rows') : ''),
      hasEx: !!lesson.ex, hasPrac: lesson.prac >= 0,
      pracName: lesson.prac >= 0 ? PRAC[lesson.prac] : '', pracHref: 'SQLPractice.dc.html#t=' + Math.max(lesson.prac, 0)
    };
    const lOpts = lesson.check.o.map((text, k) => ({
      text, pick: () => this.answerLesson(k, k === lesson.check.a),
      style: 'min-height: 44px; padding: 8px 12px; border-radius: 10px; text-align: left; font-size: 14px; color: #111827; background: ' +
        (lp === null ? '#FFFFFF' : (k === lesson.check.a ? '#ECFDF5' : (k === lp ? '#FEF2F2' : '#FFFFFF'))) + '; border: 2px solid ' +
        (lp === null ? '#D1D5DB' : (k === lesson.check.a ? '#059669' : (k === lp ? '#DC2626' : '#E5E7EB')))
    }));
    const doneCount = Object.keys(done).filter((k) => done[k]).length;
    const dialects = ['PostgreSQL', 'SQL Server'].map((name, i) => ({
      name, pick: () => this.setState({ dia: i }),
      style: 'min-height: 40px; padding: 0 14px; border: 0; border-radius: 9px; font-size: 13px; font-weight: 600; color: ' + (i === dia ? '#111827' : '#4B5563') + '; background: ' + (i === dia ? '#FFFFFF' : 'transparent')
    }));
    const year = pg ? "DATE_PART('year', tweet_date) = 2022" : 'YEAR(tweet_date) = 2022';
    const P = [
      { title: 'Latest tweet per user', level: 'Advanced', ref: 'Cookbook 11.5–11.6',
        task: 'Return each user\'s most recent tweet: user_id, tweet_id, tweet_date. A classic "top n per group" question.',
        ways: [
          { tab: '1 · Correlated subquery', name: 'Correlated subquery',
            code: 'SELECT t.user_id, t.tweet_id, t.tweet_date\nFROM tweets t\nWHERE t.tweet_date = (\n  SELECT MAX(t2.tweet_date)\n  FROM tweets t2\n  WHERE t2.user_id = t.user_id\n);',
            how: 'For each row, the inner query finds that user\'s latest date.\nThe row is kept only if it matches.',
            watch: 'Returns two rows when a user posted twice at the same second.', interview: 'Fine as a first answer, then say you would move to a window function.' },
          { tab: '2 · Join to MAX', name: 'Join to an aggregated MAX',
            code: 'WITH last_tweet AS (\n  SELECT user_id, MAX(tweet_date) AS max_date\n  FROM tweets\n  GROUP BY user_id\n)\nSELECT t.user_id, t.tweet_id, t.tweet_date\nFROM tweets t\nJOIN last_tweet l\n  ON l.user_id = t.user_id\n AND l.max_date = t.tweet_date;',
            how: 'First compute one max date per user.\nThen join back to get the full row.',
            watch: 'Same tie problem. Two passes over the table.', interview: 'Shows you understand aggregation plus join. Works on every database, even old ones.' },
          { tab: '3 · ROW_NUMBER', name: 'Window function: ROW_NUMBER',
            code: 'WITH ranked AS (\n  SELECT user_id, tweet_id, tweet_date,\n         ROW_NUMBER() OVER (\n           PARTITION BY user_id\n           ORDER BY tweet_date DESC, tweet_id DESC\n         ) AS rn\n  FROM tweets\n)\nSELECT user_id, tweet_id, tweet_date\nFROM ranked\nWHERE rn = 1;',
            how: 'Number each user\'s tweets from newest to oldest, then keep number 1.\nThe second ORDER BY column breaks ties on purpose.',
            watch: 'Use RANK() instead if ties should all be returned.', interview: 'The answer interviewers expect. Change rn = 1 to rn <= 3 for "top 3 per user".' },
          pg ? { tab: '4 · DISTINCT ON', name: 'PostgreSQL only: DISTINCT ON',
            code: 'SELECT DISTINCT ON (user_id)\n       user_id, tweet_id, tweet_date\nFROM tweets\nORDER BY user_id, tweet_date DESC, tweet_id DESC;',
            how: 'Keeps the first row per user_id, in the ORDER BY order.\nShortest version.',
            watch: 'Not standard SQL. The ORDER BY must start with the DISTINCT ON columns.', interview: 'Mention it as a PostgreSQL shortcut after giving the portable answer.' }
             : { tab: '4 · CROSS APPLY', name: 'SQL Server: CROSS APPLY with TOP 1',
            code: 'SELECT u.user_id, x.tweet_id, x.tweet_date\nFROM (SELECT DISTINCT user_id FROM tweets) u\nCROSS APPLY (\n  SELECT TOP 1 tweet_id, tweet_date\n  FROM tweets t\n  WHERE t.user_id = u.user_id\n  ORDER BY tweet_date DESC, tweet_id DESC\n) x;',
            how: 'For each user, run a TOP 1 query.\nVery fast with an index on (user_id, tweet_date).',
            watch: 'SQL Server only. PostgreSQL uses LATERAL for the same idea.', interview: 'Strong answer when the table is large and indexed: it seeks instead of sorting everything.' }
        ],
        rows: [
          { n: '1 Correlated', ties: 'Returns all', port: 'Yes', perf: 'Good with index', best: 'Quick answer' },
          { n: '2 Join to MAX', ties: 'Returns all', port: 'Yes', perf: 'Two passes', best: 'Old databases' },
          { n: '3 ROW_NUMBER', ties: 'You choose', port: 'Yes', perf: 'One pass + sort', best: 'Interviews, top n' },
          { n: pg ? '4 DISTINCT ON' : '4 CROSS APPLY', ties: 'One row', port: 'No', perf: pg ? 'One pass + sort' : 'Index seeks', best: pg ? 'PostgreSQL code' : 'Large indexed tables' }
        ] },
      { title: 'Tweet histogram (your DataLemur query)', level: 'Intermediate', ref: 'Cookbook 12.9–12.10',
        task: 'For tweets posted in 2022, group users by how many tweets they posted and count the users in each bucket.',
        ways: [
          { tab: '1 · Your solution', name: 'Your solution: CTE + two GROUP BYs',
            code: 'WITH per_user AS (\n  SELECT user_id, COUNT(tweet_id) AS tweet_count\n  FROM tweets\n  WHERE ' + year + '\n  GROUP BY user_id\n)\nSELECT tweet_count AS tweet_bucket,\n       COUNT(user_id) AS users_num\nFROM per_user\nGROUP BY tweet_count;',
            how: 'Correct. Count per user first, then count users per count.\nThe two-level GROUP BY is the core idea of a histogram.',
            watch: 'A function on the column (' + (pg ? 'DATE_PART' : 'YEAR') + ') stops the database from using an index on tweet_date.', interview: 'Good answer. Expect the follow-up: "How would you make the filter faster?"' },
          { tab: '2 · Date range', name: 'Same logic, index-friendly filter',
            code: 'SELECT tweet_count AS tweet_bucket,\n       COUNT(*) AS users_num\nFROM (\n  SELECT user_id, COUNT(*) AS tweet_count\n  FROM tweets\n  WHERE tweet_date >= \'2022-01-01\'\n    AND tweet_date <  \'2023-01-01\'\n  GROUP BY user_id\n) per_user\nGROUP BY tweet_count\nORDER BY tweet_bucket;',
            how: 'A range on the raw column lets an index on tweet_date be used.\nThe term is "sargable".',
            watch: 'Use < next January 1, not <= December 31, or you miss times after midnight on Dec 31.', interview: 'Saying "sargable" and explaining why is a strong signal.' },
          { tab: '3 · Window trick', name: 'Window function + DISTINCT',
            code: 'SELECT tweet_bucket, COUNT(*) AS users_num\nFROM (\n  SELECT DISTINCT user_id,\n         COUNT(*) OVER (PARTITION BY user_id) AS tweet_bucket\n  FROM tweets\n  WHERE tweet_date >= \'2022-01-01\'\n    AND tweet_date <  \'2023-01-01\'\n) x\nGROUP BY tweet_bucket;',
            how: 'COUNT(*) OVER keeps every row but adds the per-user count.\nDISTINCT collapses back to one row per user.',
            watch: 'Works, but does more work than a plain GROUP BY.', interview: 'Know it exists. Do not choose it here: say why GROUP BY is simpler.' }
        ],
        rows: [
          { n: '1 Your solution', ties: 'n/a', port: pg ? 'DATE_PART: PostgreSQL' : 'YEAR(): SQL Server', perf: 'Full scan', best: 'Readability' },
          { n: '2 Date range', ties: 'n/a', port: 'Yes', perf: 'Uses index', best: 'Production' },
          { n: '3 Window trick', ties: 'n/a', port: 'Yes', perf: 'Extra work', best: 'Showing range' }
        ] }
    ];
    const cur = P[p];
    const wi = Math.min(w, cur.ways.length - 1);
    const problems = P.map((x, i) => ({
      title: x.title, level: x.level, ref: x.ref,
      pick: () => this.setState({ p: i, w: i === 0 ? 2 : 0 }),
      style: 'min-height: 56px; padding: 8px 16px; border-radius: 12px; text-align: left; font-size: 14px; color: ' + (i === p ? '#FFFFFF' : '#111827') + '; background: ' + (i === p ? '#4F46E5' : '#FFFFFF') + '; border: 1px solid ' + (i === p ? '#4F46E5' : '#D1D5DB')
    }));
    const ways = cur.ways.map((x, i) => ({
      tab: x.tab, pick: () => this.setState({ w: i }),
      style: 'min-height: 44px; padding: 0 14px; border: 0; background: transparent; font-size: 14px; font-weight: 600; color: ' + (i === wi ? '#4F46E5' : '#6B7280') + '; box-shadow: ' + (i === wi ? 'inset 0 -2px 0 #4F46E5' : 'none')
    }));
    const Q = [
      { level: 'Basic', code: 'employees\nid | manager_id\n1  | NULL\n2  | 1\n3  | 1\n\nSELECT COUNT(*), COUNT(manager_id) FROM employees;',
        ask: 'What does the query return?', o: ['3, 3', '3, 2', '2, 2', '3, NULL'], a: 1,
        why: 'COUNT(*) counts rows. COUNT(column) skips NULLs. Cookbook 3.12 covers NULLs in comparisons.' },
      { level: 'Intermediate', code: 'SELECT c.name, o.id\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id\nWHERE o.status = \'shipped\';',
        ask: 'Customers with no orders: are they in the result?', o: ['Yes, with NULL in o.id', 'No: the WHERE turns it into an inner join', 'Only if status is NULL', 'It is a syntax error'], a: 1,
        why: 'For customers with no orders, o.status is NULL, and NULL = \'shipped\' is not true, so the row is removed. Put the condition in the ON clause to keep them (Cookbook 11.3).' },
      { level: 'Advanced', code: 'salaries: 100, 100, 90\n\nSELECT salary,\n       RANK()       OVER (ORDER BY salary DESC) AS r,\n       DENSE_RANK() OVER (ORDER BY salary DESC) AS d\nFROM pay;',
        ask: 'What are r and d for the 90 salary?', o: ['r = 2, d = 2', 'r = 3, d = 2', 'r = 3, d = 3', 'r = 2, d = 3'], a: 1,
        why: 'RANK leaves a gap after a tie (1, 1, 3). DENSE_RANK does not (1, 1, 2). ROW_NUMBER would give 1, 2, 3. Cookbook 11.9.' }
    ];
    const q = Q[qi];
    const qOpts = q.o.map((text, k) => ({
      text, pick: () => { if (qp === null) this.setState({ qp: k }); },
      style: 'min-height: 44px; padding: 8px 12px; border-radius: 10px; text-align: left; font-size: 14px; color: #111827; background: ' +
        (qp === null ? '#FFFFFF' : (k === q.a ? '#ECFDF5' : (k === qp ? '#FEF2F2' : '#FFFFFF'))) + '; border: 2px solid ' +
        (qp === null ? '#D1D5DB' : (k === q.a ? '#059669' : (k === qp ? '#DC2626' : '#E5E7EB')))
    }));
    return {
      levels, dialects, problems, ways, rows: cur.rows,
      les, lOpts, lesCode: this.hl(les.code), wayCode: this.hl(cur.ways[wi].code), lAnswered: lp !== null, lBg: lp === lesson.check.a ? '#ECFDF5' : '#FEF2F2',
      lVerdict: lp === lesson.check.a ? 'Correct.' : 'Not quite.',
      dialectName: pg ? 'PostgreSQL' : 'SQL Server',
      doneCount: String(doneCount), donePct: String(Math.round(doneCount / 17 * 100)),
      lPrev: () => this.goLesson((lt + 16) % 17), lNext: () => this.goLesson((lt + 1) % 17),
      lPrevName: flat[(lt + 16) % 17].name, lNextName: flat[(lt + 1) % 17].name,
      prob: { title: cur.title, task: cur.task }, way: cur.ways[wi],
      q, qOpts, qLevel: q.level, qn: String(qi + 1), qAnswered: qp !== null,
      qBg: qp === q.a ? '#ECFDF5' : '#FEF2F2',
      qNext: () => this.setState({ qi: (qi + 1) % 3, qp: null })
    };
  }
}
