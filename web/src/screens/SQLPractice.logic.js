import DCLogic from '../lib/dclogic.js';
export default class Component extends DCLogic {
  constructor(props) { super(props); this.state = { t: 0, q: 0, w: 0, dia: 0, hint: false, sol: false, answers: {}, grades: {}, solved: {}, engine: 'loading', engineErr: '', busy: false, out: null, verdict: null }; this.db = null; try { const m = /[?#&]t=(\d+)/.exec(this.props.query || ''); if (m && +m[1] < 10) this.state.t = +m[1]; } catch (e) {} }
  componentDidMount() { this.initEngine(); }
  async initEngine() {
    try {
      const { PGlite } = await import('@electric-sql/pglite');
      const asText = (v) => v;
      this.db = await PGlite.create({ parsers: { 1082: asText, 1114: asText, 1184: asText } });
      await this.db.exec(this.seedSql());
      this.setState({ engine: 'ready' });
    } catch (e) {
      this.setState({ engine: 'error', engineErr: String(e && e.message || e) });
    }
  }
  async execSql(sql) {
    await this.db.exec('BEGIN');
    try {
      const results = await this.db.exec(sql);
      const withRows = results.filter((r) => r.fields && r.fields.length);
      return withRows.length ? withRows[withRows.length - 1] : { fields: [], rows: [] };
    } finally {
      await this.db.exec('ROLLBACK');
    }
  }
  canRun() {
    if (this.state.dia !== 0) { this.setState({ out: { kind: 'error', msg: 'The in-browser engine is PostgreSQL. Switch to PostgreSQL to run, or run your SQL Server answer in SSMS and compare with the solution.' }, verdict: null }); return false; }
    if (this.state.engine !== 'ready') { this.setState({ out: { kind: 'error', msg: this.state.engine === 'loading' ? 'The database is still starting. Try again in a few seconds.' : 'The SQL engine could not start here: ' + this.state.engineErr }, verdict: null }); return false; }
    return true;
  }
  renderVals() {
    const T = [
      { name: 'Filtering and sorting', ref: 'Cookbook Ch. 1–2, 3.3, 11.1–11.5', qs: [
  { title: 'Price range', ordered: true, tables: 'products',
    q: 'List products priced from 20 to 50 (both included), cheapest first. Break ties by product_id.',
    hint: 'You need a lower and an upper limit on price, both included.',
    ways: [
      { name: 'BETWEEN', pg: `SELECT product_id, name, price
FROM products
WHERE price BETWEEN 20 AND 50
ORDER BY price, product_id;`, note: 'BETWEEN includes both ends. Short and readable.' },
      { name: '>= AND <=', pg: `SELECT product_id, name, price
FROM products
WHERE price >= 20 AND price <= 50
ORDER BY price, product_id;`, note: 'Same result. With dates, prefer this form with < instead of <= on the upper end, so you never miss times on the last day.' }
    ] },
  { title: 'Several values of one column', tables: 'customers',
    q: 'List the customers who live in Toronto or Vancouver.',
    hint: 'Two allowed values for the same column.',
    ways: [
      { name: 'IN', pg: `SELECT customer_id, name, city
FROM customers
WHERE city IN ('Toronto', 'Vancouver');`, note: 'IN is the clearest form once you have more than one value.' },
      { name: 'OR', pg: `SELECT customer_id, name, city
FROM customers
WHERE city = 'Toronto' OR city = 'Vancouver';`, note: 'Identical meaning. The optimizer turns IN into this anyway.' },
      { name: 'Join to a list', pg: `SELECT c.customer_id, c.name, c.city
FROM customers c
JOIN (VALUES ('Toronto'), ('Vancouver')) AS wanted(city)
  ON wanted.city = c.city;`, note: 'Useful when the list is long or comes from another table: the list becomes data instead of code.' }
    ] },
  { title: 'Case-insensitive search', tables: 'products',
    q: 'List the products whose name contains "data", in any letter case.',
    hint: 'PostgreSQL LIKE is case-sensitive. SQL Server LIKE usually is not.',
    ways: [
      { name: 'ILIKE / LIKE', pg: `SELECT product_id, name
FROM products
WHERE name ILIKE '%data%';`, ss: `SELECT product_id, name
FROM products
WHERE name LIKE '%data%';  -- default collation ignores case`, note: 'ILIKE exists only in PostgreSQL. SQL Server ignores case through its default collation.' },
      { name: 'LOWER + LIKE', pg: `SELECT product_id, name
FROM products
WHERE LOWER(name) LIKE '%data%';`, note: 'Works the same on every database. Good default in an interview.' },
      { name: 'Position of text', pg: `SELECT product_id, name
FROM products
WHERE POSITION('data' IN LOWER(name)) > 0;`, ss: `SELECT product_id, name
FROM products
WHERE CHARINDEX('data', LOWER(name)) > 0;`, note: 'Finds where the text starts; above 0 means it was found. Handy when you also need the position.' }
    ] },
  { title: 'One month of orders', tables: 'orders',
    q: 'List the orders placed in March 2026.',
    hint: 'order_date is a timestamp, so think about times during the last day of the month.',
    ways: [
      { name: 'Half-open range', pg: `SELECT order_id, order_date, amount
FROM orders
WHERE order_date >= '2026-03-01'
  AND order_date <  '2026-04-01';`, note: 'Best answer: it can use an index on order_date and never misses 23:59 on March 31.' },
      { name: 'Extract year and month', pg: `SELECT order_id, order_date, amount
FROM orders
WHERE EXTRACT(YEAR FROM order_date) = 2026
  AND EXTRACT(MONTH FROM order_date) = 3;`, ss: `SELECT order_id, order_date, amount
FROM orders
WHERE YEAR(order_date) = 2026
  AND MONTH(order_date) = 3;`, note: 'Correct but slower on big tables: a function on the column stops the database from using its index.' },
      { name: 'Truncate to the month', pg: `SELECT order_id, order_date, amount
FROM orders
WHERE DATE_TRUNC('month', order_date) = '2026-03-01';`, ss: `SELECT order_id, order_date, amount
FROM orders
WHERE DATEFROMPARTS(YEAR(order_date), MONTH(order_date), 1) = '2026-03-01';`, note: 'Same idea as way 2, same index problem. Truncating is the right tool when you GROUP BY month.' }
    ] },
  { title: 'Not equal, with NULLs', tables: 'employees',
    q: 'List the employees whose manager is not employee 2. Employees with no manager must be included.',
    hint: 'manager_id <> 2 is not true when manager_id is NULL, so those rows disappear.',
    ways: [
      { name: 'OR IS NULL', pg: `SELECT emp_id, name, manager_id
FROM employees
WHERE manager_id <> 2 OR manager_id IS NULL;`, note: 'Works everywhere and shows you know the NULL trap.' },
      { name: 'IS DISTINCT FROM', pg: `SELECT emp_id, name, manager_id
FROM employees
WHERE manager_id IS DISTINCT FROM 2;`, note: 'Compares NULL like a normal value. PostgreSQL, and SQL Server from version 2022.' },
      { name: 'COALESCE', pg: `SELECT emp_id, name, manager_id
FROM employees
WHERE COALESCE(manager_id, -1) <> 2;`, note: 'Replaces NULL with a value that can never be a real id. Works, but a magic number is easy to get wrong.' }
    ] },
  { title: 'Top 3 rows', ordered: true, tables: 'orders',
    q: 'Return the 3 largest shipped orders by amount. Break ties by order_id.',
    hint: 'Filter, sort with a tie-breaker, then keep 3 rows.',
    ways: [
      { name: 'LIMIT / TOP', pg: `SELECT order_id, customer_id, amount
FROM orders
WHERE status = 'shipped'
ORDER BY amount DESC, order_id
LIMIT 3;`, ss: `SELECT TOP 3 order_id, customer_id, amount
FROM orders
WHERE status = 'shipped'
ORDER BY amount DESC, order_id;`, note: 'The usual answer in each dialect.' },
      { name: 'FETCH FIRST (standard SQL)', pg: `SELECT order_id, customer_id, amount
FROM orders
WHERE status = 'shipped'
ORDER BY amount DESC, order_id
FETCH FIRST 3 ROWS ONLY;`, ss: `SELECT order_id, customer_id, amount
FROM orders
WHERE status = 'shipped'
ORDER BY amount DESC, order_id
OFFSET 0 ROWS FETCH NEXT 3 ROWS ONLY;`, note: 'The SQL standard spelling. SQL Server requires an OFFSET before FETCH.' },
      { name: 'ROW_NUMBER', pg: `SELECT order_id, customer_id, amount
FROM (
  SELECT order_id, customer_id, amount,
         ROW_NUMBER() OVER (ORDER BY amount DESC, order_id) AS rn
  FROM orders
  WHERE status = 'shipped'
) ranked
WHERE rn <= 3
ORDER BY rn;`, note: 'Longer here, but the same pattern gives "top 3 per customer" once you add PARTITION BY.' }
    ] },
  { title: 'Custom sort order', ordered: true, tables: 'orders',
    q: 'List orders with pending first, then shipped, then cancelled. Within each status, newest first.',
    hint: 'Alphabetical order is wrong here. Give each status a number to sort on.',
    ways: [
      { name: 'CASE in ORDER BY', pg: `SELECT order_id, status, order_date
FROM orders
ORDER BY CASE status
           WHEN 'pending'   THEN 1
           WHEN 'shipped'   THEN 2
           WHEN 'cancelled' THEN 3
         END,
         order_date DESC;`, note: 'The standard answer. Works on every database (Cookbook Ch. 2).' },
      { name: 'Join to a priority list', pg: `SELECT o.order_id, o.status, o.order_date
FROM orders o
JOIN (VALUES ('pending', 1), ('shipped', 2), ('cancelled', 3))
     AS p(status, priority) ON p.status = o.status
ORDER BY p.priority, o.order_date DESC;`, note: 'The order lives in data, not in code. In production this is a small lookup table.' },
      { name: 'Position in a list', pg: `SELECT order_id, status, order_date
FROM orders
ORDER BY array_position(ARRAY['pending', 'shipped', 'cancelled'], status),
         order_date DESC;`, ss: `SELECT order_id, status, order_date
FROM orders
ORDER BY CHARINDEX(',' + status + ',', ',pending,shipped,cancelled,'),
         order_date DESC;`, note: 'A compact trick. Fine for a quick query, less clear than CASE in shared code.' }
    ] },
  { title: 'Filter on another table', tables: 'customers, orders',
    q: 'List the customers outside Montréal who have at least one pending order.',
    hint: 'The condition is on orders, but you return customers. Avoid returning a customer twice.',
    ways: [
      { name: 'IN subquery', pg: `SELECT customer_id, name, city
FROM customers
WHERE city <> 'Montréal'
  AND customer_id IN (SELECT customer_id FROM orders WHERE status = 'pending');`, note: 'Reads like the question. Safe with IN; with NOT IN, a single NULL in the subquery would return nothing.' },
      { name: 'EXISTS', pg: `SELECT c.customer_id, c.name, c.city
FROM customers c
WHERE c.city <> 'Montréal'
  AND EXISTS (
    SELECT 1 FROM orders o
    WHERE o.customer_id = c.customer_id
      AND o.status = 'pending'
  );`, note: 'Stops at the first matching order. The usual choice for "has at least one", and NOT EXISTS is the safe "has none".' },
      { name: 'JOIN + DISTINCT', pg: `SELECT DISTINCT c.customer_id, c.name, c.city
FROM customers c
JOIN orders o ON o.customer_id = c.customer_id
WHERE c.city <> 'Montréal'
  AND o.status = 'pending';`, note: 'A customer with 2 pending orders would appear twice without DISTINCT. Interviewers watch for that.' }
    ] },
  { title: 'Rows in both lists', tables: 'orders',
    q: 'List the customers who ordered in both January 2026 and March 2026.',
    hint: 'Find each month’s customers, then keep the ones present in both.',
    ways: [
      { name: 'INTERSECT', pg: `SELECT customer_id FROM orders
WHERE order_date >= '2026-01-01' AND order_date < '2026-02-01'
INTERSECT
SELECT customer_id FROM orders
WHERE order_date >= '2026-03-01' AND order_date < '2026-04-01';`, note: 'Set operators read like the question. INTERSECT also removes duplicates (Cookbook 3.3).' },
      { name: 'Two EXISTS', pg: `SELECT c.customer_id
FROM customers c
WHERE EXISTS (SELECT 1 FROM orders o
              WHERE o.customer_id = c.customer_id
                AND o.order_date >= '2026-01-01' AND o.order_date < '2026-02-01')
  AND EXISTS (SELECT 1 FROM orders o
              WHERE o.customer_id = c.customer_id
                AND o.order_date >= '2026-03-01' AND o.order_date < '2026-04-01');`, note: 'One EXISTS per condition. Easy to extend to "January and March but not February" with NOT EXISTS.' },
      { name: 'GROUP BY + HAVING', pg: `SELECT customer_id
FROM orders
WHERE order_date >= '2026-01-01' AND order_date < '2026-04-01'
GROUP BY customer_id
HAVING COUNT(CASE WHEN order_date < '2026-02-01' THEN 1 END) > 0
   AND COUNT(CASE WHEN order_date >= '2026-03-01' THEN 1 END) > 0;`, note: 'Reads the table once. The best choice on large tables, and the pattern behind many "did X and Y" questions.' }
    ] },
  { title: 'Keyset pagination', ordered: true, tables: 'products',
    q: 'Products are paged 5 at a time, sorted by price DESC, then product_id. The last row of the previous page was price 29.99, product_id 5. Return the next page without OFFSET.',
    hint: 'Keep the rows that come after the last one in that sort order: a lower price, or the same price with a higher product_id.',
    ways: [
      { name: 'OR condition', pg: `SELECT product_id, name, price
FROM products
WHERE price < 29.99
   OR (price = 29.99 AND product_id > 5)
ORDER BY price DESC, product_id
LIMIT 5;`, ss: `SELECT TOP 5 product_id, name, price
FROM products
WHERE price < 29.99
   OR (price = 29.99 AND product_id > 5)
ORDER BY price DESC, product_id;`, note: 'Works everywhere. With an index on (price, product_id), each page is fast however deep you are.' },
      { name: 'Row comparison', pg: `SELECT product_id, name, price
FROM products
WHERE (-price, product_id) > (-29.99, 5)
ORDER BY price DESC, product_id
LIMIT 5;`, ss: `-- SQL Server has no row-value comparison.
-- Use way 1 (the OR condition) instead.`, note: 'PostgreSQL compares tuples left to right. Negating price turns DESC into ASC so both columns go the same direction.' },
      { name: 'ROW_NUMBER', pg: `WITH ordered AS (
  SELECT product_id, name, price,
         ROW_NUMBER() OVER (ORDER BY price DESC, product_id) AS rn
  FROM products
)
SELECT product_id, name, price
FROM ordered
WHERE rn > (SELECT rn FROM ordered WHERE product_id = 5)
ORDER BY rn
LIMIT 5;`, ss: `WITH ordered AS (
  SELECT product_id, name, price,
         ROW_NUMBER() OVER (ORDER BY price DESC, product_id) AS rn
  FROM products
)
SELECT TOP 5 product_id, name, price
FROM ordered
WHERE rn > (SELECT rn FROM ordered WHERE product_id = 5)
ORDER BY rn;`, note: 'Correct, but it numbers every row first, so it costs as much as OFFSET. Mention it, then explain why way 1 scales better.' }
    ] }
] },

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
 ] },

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
 ] },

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
 ] },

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
 ] },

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
 ] },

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
 ] },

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
 ] },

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
 ] },

 { name: 'Hierarchies and recursive CTEs', ref: 'Cookbook Ch. 13', qs: [
  { title: 'Count direct reports', tables: 'employees', q: 'For each employee who manages someone, the number of direct reports. Return the manager’s name and the count.', hint: 'Group employees by manager_id and look up the manager’s name.',
    ways: [
      { name: 'Self-join + GROUP BY', pg: `SELECT m.name AS manager, COUNT(*) AS direct_reports
FROM employees e
JOIN employees m ON m.emp_id = e.manager_id
GROUP BY m.emp_id, m.name;`, note: 'Join each employee to their manager, then count per manager.',
        check: { goal: 'Self-join employees, then GROUP BY the manager.', pg: /\bJOIN\s+employees\b[\s\S]*\bGROUP\s+BY\b/i, not: /\(\s*SELECT\s+COUNT\b/i, notText: 'a COUNT subquery' } },
      { name: 'Correlated COUNT', pg: `SELECT m.name AS manager,
       (SELECT COUNT(*) FROM employees e WHERE e.manager_id = m.emp_id) AS direct_reports
FROM employees m
WHERE EXISTS (SELECT 1 FROM employees e WHERE e.manager_id = m.emp_id);`, note: 'Starts from the managers and counts their reports one by one.',
        check: { goal: 'Count reports with a subquery for each manager.', pg: /\(\s*SELECT\s+COUNT\b/i, not: /\bGROUP\s+BY\b/i, notText: 'GROUP BY' } }
    ] },
  { title: 'Walk down a tree', ordered: true, tables: 'employees', q: 'Everyone under the employee with emp_id 1, at any depth, with their level (1 = direct report). Sort by level, then name.', hint: 'Anchor: the direct reports. Recursive step: the reports of the rows found so far.',
    ways: [
      { name: 'Recursive CTE', pg: `WITH RECURSIVE chain AS (
  SELECT emp_id, name, 1 AS lvl FROM employees WHERE manager_id = 1
  UNION ALL
  SELECT e.emp_id, e.name, c.lvl + 1
  FROM employees e JOIN chain c ON e.manager_id = c.emp_id
)
SELECT name, lvl FROM chain
ORDER BY lvl, name;`, ss: `WITH chain AS (
  SELECT emp_id, name, 1 AS lvl FROM employees WHERE manager_id = 1
  UNION ALL
  SELECT e.emp_id, e.name, c.lvl + 1
  FROM employees e JOIN chain c ON e.manager_id = c.emp_id
)
SELECT name, lvl FROM chain
ORDER BY lvl, name;`, note: 'Works for any depth. PostgreSQL needs RECURSIVE; SQL Server forbids it.',
        check: { goal: 'A recursive CTE.', pg: /\bWITH\s+RECURSIVE\b/i, ss: /\bWITH\s+(\w+)\s+AS\s*\([\s\S]*\bUNION\s+ALL\b[\s\S]*\b(FROM|JOIN)\s+\1\b/i } },
      { name: 'Fixed self-joins', pg: `SELECT e1.name, 1 AS lvl FROM employees e1 WHERE e1.manager_id = 1
UNION ALL
SELECT e2.name, 2 FROM employees e2 JOIN employees e1 ON e2.manager_id = e1.emp_id WHERE e1.manager_id = 1
UNION ALL
SELECT e3.name, 3 FROM employees e3
JOIN employees e2 ON e3.manager_id = e2.emp_id
JOIN employees e1 ON e2.manager_id = e1.emp_id
WHERE e1.manager_id = 1
ORDER BY lvl, name;`, note: 'One join per level. Works only if you know the maximum depth, which is why recursion exists.',
        check: { goal: 'One UNION ALL branch per level with self-joins. No recursion.', pg: /\bUNION\s+ALL\b[\s\S]*\bUNION\s+ALL\b/i, not: /\bRECURSIVE\b|\bJOIN\s+chain\b/i, notText: 'a recursive CTE' } }
    ] },
  { title: 'Path from the root', ordered: true, tables: 'employees', q: 'Show the full path from the CEO to each employee, like "Ana > Ben > Carla". Sort by path.', hint: 'Start from the row with no manager and append each name to the parent’s path.',
    ways: [ { name: 'Recursive path', pg: `WITH RECURSIVE tree AS (
  SELECT emp_id, CAST(name AS text) AS path
  FROM employees WHERE manager_id IS NULL
  UNION ALL
  SELECT e.emp_id, t.path || ' > ' || e.name
  FROM employees e JOIN tree t ON e.manager_id = t.emp_id
)
SELECT emp_id, path FROM tree
ORDER BY path;`, ss: `WITH tree AS (
  SELECT emp_id, CAST(name AS varchar(1000)) AS path
  FROM employees WHERE manager_id IS NULL
  UNION ALL
  SELECT e.emp_id, CAST(t.path + ' > ' + e.name AS varchar(1000))
  FROM employees e JOIN tree t ON e.manager_id = t.emp_id
)
SELECT emp_id, path FROM tree
ORDER BY path;`, note: 'SQL Server requires the anchor and recursive columns to have exactly the same type, hence the CASTs (Cookbook 13.1).' } ] },
  { title: 'Walk up a tree', ordered: true, tables: 'employees', q: 'List Eve’s chain of managers, from her direct manager up to the CEO, with distance (1 = direct manager). Sort by distance.', hint: 'Start from Eve and follow manager_id upward.',
    ways: [ { name: 'Recursive upward', pg: `WITH RECURSIVE up AS (
  SELECT manager_id, 0 AS distance FROM employees WHERE name = 'Eve'
  UNION ALL
  SELECT e.manager_id, u.distance + 1
  FROM employees e JOIN up u ON e.emp_id = u.manager_id
)
SELECT m.name, u.distance + 1 AS distance
FROM up u JOIN employees m ON m.emp_id = u.manager_id
ORDER BY distance;`, ss: `WITH up AS (
  SELECT manager_id, 0 AS distance FROM employees WHERE name = 'Eve'
  UNION ALL
  SELECT e.manager_id, u.distance + 1
  FROM employees e JOIN up u ON e.emp_id = u.manager_id
)
SELECT m.name, u.distance + 1 AS distance
FROM up u JOIN employees m ON m.emp_id = u.manager_id
ORDER BY distance;`, note: 'Same recursion, opposite direction: join on emp_id = manager_id instead of manager_id = emp_id. It stops when manager_id is NULL.' } ] },
  { title: 'Depth of the tree', tables: 'employees', q: 'Return a single number: the number of levels in the organisation (the CEO alone is 1 level).', hint: 'Compute each employee’s level, then take the maximum.',
    ways: [
      { name: 'Recursive levels + MAX', pg: `WITH RECURSIVE lv AS (
  SELECT emp_id, 1 AS lvl FROM employees WHERE manager_id IS NULL
  UNION ALL
  SELECT e.emp_id, lv.lvl + 1 FROM employees e JOIN lv ON e.manager_id = lv.emp_id
)
SELECT MAX(lvl) AS levels FROM lv;`, ss: `WITH lv AS (
  SELECT emp_id, 1 AS lvl FROM employees WHERE manager_id IS NULL
  UNION ALL
  SELECT e.emp_id, lv.lvl + 1 FROM employees e JOIN lv ON e.manager_id = lv.emp_id
)
SELECT MAX(lvl) AS levels FROM lv;`, note: 'Works for any depth.',
        check: { goal: 'Recursive CTE for levels, then MAX.', pg: /\bRECURSIVE\b[\s\S]*\bMAX\s*\(/i, ss: /\bUNION\s+ALL\b[\s\S]*\bMAX\s*\(/i, not: /\bCOUNT\s*\(\s*manager_id\s*\)/i, notText: 'counting ancestors' } },
      { name: 'Count ancestors per employee', pg: `WITH RECURSIVE anc AS (
  SELECT emp_id, manager_id FROM employees
  UNION ALL
  SELECT a.emp_id, e.manager_id
  FROM anc a JOIN employees e ON e.emp_id = a.manager_id
)
SELECT MAX(n) + 1 AS levels
FROM (SELECT emp_id, COUNT(manager_id) AS n FROM anc GROUP BY emp_id) x;`, ss: `WITH anc AS (
  SELECT emp_id, manager_id FROM employees
  UNION ALL
  SELECT a.emp_id, e.manager_id
  FROM anc a JOIN employees e ON e.emp_id = a.manager_id
)
SELECT MAX(n) + 1 AS levels
FROM (SELECT emp_id, COUNT(manager_id) AS n FROM anc GROUP BY emp_id) x;`, note: 'Builds every (employee, ancestor) pair, a "closure table". Counting ancestors gives each depth. Closure tables are a real modelling pattern for hierarchies.',
        check: { goal: 'Build employee-ancestor pairs recursively and count ancestors.', pg: /\bCOUNT\s*\(\s*manager_id\s*\)/i } }
    ] },
  { title: 'Roll a value up a tree', tables: 'employees', q: 'For every manager, the total salary of everyone below them, directly or indirectly (not including the manager). Return the manager name and the total.', hint: 'Build every (manager, subordinate) pair at any depth, then sum.',
    ways: [
      { name: 'Recursive pairs + SUM', pg: `WITH RECURSIVE below AS (
  SELECT manager_id AS boss_id, emp_id FROM employees WHERE manager_id IS NOT NULL
  UNION ALL
  SELECT b.boss_id, e.emp_id
  FROM below b JOIN employees e ON e.manager_id = b.emp_id
)
SELECT m.name AS manager, SUM(s.salary) AS team_salary
FROM below b
JOIN employees m ON m.emp_id = b.boss_id
JOIN employees s ON s.emp_id = b.emp_id
GROUP BY m.name;`, ss: `WITH below AS (
  SELECT manager_id AS boss_id, emp_id FROM employees WHERE manager_id IS NOT NULL
  UNION ALL
  SELECT b.boss_id, e.emp_id
  FROM below b JOIN employees e ON e.manager_id = b.emp_id
)
SELECT m.name AS manager, SUM(s.salary) AS team_salary
FROM below b
JOIN employees m ON m.emp_id = b.boss_id
JOIN employees s ON s.emp_id = b.emp_id
GROUP BY m.name;`, note: 'Each step keeps the original boss and moves one level down.',
        check: { goal: 'Build (boss, subordinate) pairs recursively, then SUM.', pg: /\bRECURSIVE\b[\s\S]*\bSUM\s*\(/i, ss: /\bUNION\s+ALL\b[\s\S]*\bSUM\s*\(/i, not: /\bLIKE\b/i, notText: 'a path with LIKE' } },
      { name: 'Paths + LIKE', pg: `WITH RECURSIVE tree AS (
  SELECT emp_id, name, salary, '/' || emp_id || '/' AS path
  FROM employees WHERE manager_id IS NULL
  UNION ALL
  SELECT e.emp_id, e.name, e.salary, t.path || e.emp_id || '/'
  FROM employees e JOIN tree t ON e.manager_id = t.emp_id
)
SELECT m.name AS manager, SUM(s.salary) AS team_salary
FROM tree m
JOIN tree s ON s.path LIKE m.path || '%' AND s.emp_id <> m.emp_id
GROUP BY m.name;`, ss: `WITH tree AS (
  SELECT emp_id, name, salary, CAST('/' + CAST(emp_id AS varchar(10)) + '/' AS varchar(1000)) AS path
  FROM employees WHERE manager_id IS NULL
  UNION ALL
  SELECT e.emp_id, e.name, e.salary, CAST(t.path + CAST(e.emp_id AS varchar(10)) + '/' AS varchar(1000))
  FROM employees e JOIN tree t ON e.manager_id = t.emp_id
)
SELECT m.name AS manager, SUM(s.salary) AS team_salary
FROM tree m
JOIN tree s ON s.path LIKE m.path + '%' AND s.emp_id <> m.emp_id
GROUP BY m.name;`, note: 'A "materialized path": everyone whose path starts with yours is below you. Path columns are a common way to store trees.',
        check: { goal: 'Build a path per employee, then match subordinates with LIKE.', pg: /\bLIKE\b/i } }
    ] },
  { title: 'Generate a sequence', ordered: true, tables: '(none)', q: 'Return the numbers 1 to 10 in a column named n.', hint: 'A recursive CTE can generate rows from nothing.',
    ways: [
      { name: 'Recursive CTE', pg: `WITH RECURSIVE nums AS (
  SELECT 1 AS n
  UNION ALL
  SELECT n + 1 FROM nums WHERE n < 10
)
SELECT n FROM nums;`, ss: `WITH nums AS (
  SELECT 1 AS n
  UNION ALL
  SELECT n + 1 FROM nums WHERE n < 10
)
SELECT n FROM nums;`, note: 'The WHERE in the recursive part is the stop condition. Forget it and the query never ends (SQL Server stops at 100 levels by default).',
        check: { goal: 'A recursive CTE.', pg: /\bWITH\s+RECURSIVE\b/i, ss: /\bWITH\s+(\w+)\s+AS\s*\([\s\S]*\bUNION\s+ALL\b[\s\S]*\b(FROM|JOIN)\s+\1\b/i } },
      { name: 'Built-in generator', pg: `SELECT n FROM generate_series(1, 10) AS g(n);`, ss: `SELECT value AS n FROM GENERATE_SERIES(1, 10);  -- SQL Server 2022+`, note: 'Shorter, when your database has it.',
        check: { goal: 'Use generate_series (PostgreSQL) or GENERATE_SERIES (SQL Server 2022).', pg: /\bgenerate_series\s*\(/i, not: /\bRECURSIVE\b|\bUNION\b/i, notText: 'a recursive CTE' } }
    ] }
 ] }
    ];
    T.forEach((x) => {
      if (!x.qs) x.qs = x.ex.map((e) => ({ title: e.q.split(' ').slice(0, 6).join(' ').replace(/[.,]$/, '') + '…', q: e.q, tables: e.tables, hint: e.hint, ordered: !!e.ordered, ways: [{ name: 'Solution', pg: e.pg, ss: e.ss, note: e.note }] }));
    });
    const CK = [
      [ { goal: 'Use BETWEEN.', pg: /\bBETWEEN\b/i },
        { goal: 'Use two comparisons, >= and <=, without BETWEEN.', pg: />=[\s\S]*<=|<=[\s\S]*>=/, not: /\bBETWEEN\b/i, notText: 'BETWEEN' } ],
      [ { goal: 'Use IN with a list of values.', pg: /\bIN\s*\(/i, not: /\bOR\b/i, notText: 'OR' },
        { goal: 'Use OR, without IN.', pg: /\bOR\b/i, not: /\bIN\s*\(/i, notText: 'IN' },
        { goal: 'Join customers to a list of cities built with VALUES.', pg: /\bJOIN\b[\s\S]*\bVALUES\b|\bVALUES\b[\s\S]*\bJOIN\b/i } ],
      [ { goal: 'PostgreSQL: use ILIKE. SQL Server: use LIKE alone.', pg: /\bILIKE\b/i, ss: /\bLIKE\b/i, ssNot: /\bLOWER\s*\(/i, notText: 'LOWER' },
        { goal: 'Lower-case the name with LOWER, then use LIKE (not ILIKE).', pg: /\bLOWER\s*\([\s\S]*\bLIKE\b/i, not: /\bILIKE\b/i, notText: 'ILIKE' },
        { goal: 'Find the position of the text: POSITION or STRPOS in PostgreSQL, CHARINDEX in SQL Server. No LIKE.', pg: /\b(POSITION|STRPOS)\s*\(/i, ss: /\b(CHARINDEX|PATINDEX)\s*\(/i, not: /\bLIKE\b/i, notText: 'LIKE' } ],
      [ { goal: 'Use a date range with >= and <, and no date function on order_date.', pg: />=[\s\S]*</, not: /\b(EXTRACT|DATE_PART|DATE_TRUNC|YEAR|MONTH|DATEPART|DATEFROMPARTS)\s*\(/i, notText: 'a date function' },
        { goal: 'Extract the year and the month: EXTRACT or DATE_PART in PostgreSQL, YEAR() and MONTH() in SQL Server.', pg: /\b(EXTRACT|DATE_PART)\s*\(/i, ss: /\b(YEAR|MONTH|DATEPART)\s*\(/i, not: /\bDATE_TRUNC\s*\(/i, ssNot: /\b(DATEFROMPARTS|DATETRUNC)\s*\(/i, notText: 'DATE_TRUNC or DATEFROMPARTS' },
        { goal: 'Truncate the date to the month: DATE_TRUNC in PostgreSQL, DATEFROMPARTS or DATETRUNC in SQL Server.', pg: /\bDATE_TRUNC\s*\(/i, ss: /\b(DATEFROMPARTS|DATETRUNC)\s*\(/i } ],
      [ { goal: 'Use <> 2 together with IS NULL.', pg: /\bIS\s+NULL\b/i, not: /\bDISTINCT\s+FROM\b|\bCOALESCE\s*\(|\bISNULL\s*\(/i, notText: 'IS DISTINCT FROM or COALESCE' },
        { goal: 'Use IS DISTINCT FROM.', pg: /\bIS\s+DISTINCT\s+FROM\b/i },
        { goal: 'Replace NULL with COALESCE (or ISNULL in SQL Server).', pg: /\bCOALESCE\s*\(/i, ss: /\b(COALESCE|ISNULL)\s*\(/i, not: /\bIS\s+NULL\b|\bDISTINCT\s+FROM\b/i, notText: 'IS NULL or IS DISTINCT FROM' } ],
      [ { goal: 'PostgreSQL: use LIMIT. SQL Server: use TOP.', pg: /\bLIMIT\b/i, ss: /\bTOP\b/i },
        { goal: 'Use the standard FETCH FIRST / FETCH NEXT clause.', pg: /\bFETCH\s+(FIRST|NEXT)\b/i, not: /\bLIMIT\b|\bTOP\b/i, notText: 'LIMIT or TOP' },
        { goal: 'Number the rows with ROW_NUMBER, then keep the first 3.', pg: /\bROW_NUMBER\s*\(/i, not: /\bLIMIT\b|\bTOP\b|\bFETCH\b/i, notText: 'LIMIT, TOP or FETCH' } ],
      [ { goal: 'Put a CASE expression in ORDER BY.', pg: /\bORDER\s+BY\s+CASE\b/i },
        { goal: 'Join to a small priority list built with VALUES.', pg: /\bJOIN\b[\s\S]*\bVALUES\b|\bVALUES\b[\s\S]*\bJOIN\b/i, not: /\bCASE\b/i, notText: 'CASE' },
        { goal: 'Sort by position in a list: array_position in PostgreSQL, CHARINDEX in SQL Server.', pg: /\barray_position\s*\(/i, ss: /\bCHARINDEX\s*\(/i, not: /\bCASE\b/i, notText: 'CASE' } ],
      [ { goal: 'Use IN with a subquery.', pg: /\bIN\s*\(\s*SELECT\b/i, not: /\bEXISTS\b|\bJOIN\b/i, notText: 'EXISTS or JOIN' },
        { goal: 'Use EXISTS with a correlated subquery.', pg: /\bEXISTS\s*\(/i, not: /\bIN\s*\(\s*SELECT\b|\bJOIN\b/i, notText: 'IN (SELECT ...) or JOIN' },
        { goal: 'JOIN customers to orders, and remove duplicates.', pg: /\bJOIN\b/i, not: /\bEXISTS\b|\bIN\s*\(\s*SELECT\b/i, notText: 'EXISTS or IN (SELECT ...)' } ],
      [ { goal: 'Use INTERSECT.', pg: /\bINTERSECT\b/i },
        { goal: 'Use two EXISTS conditions.', pg: /\bEXISTS\b[\s\S]*\bEXISTS\b/i, not: /\bINTERSECT\b/i, notText: 'INTERSECT' },
        { goal: 'Read the table once with GROUP BY and HAVING.', pg: /\bGROUP\s+BY\b[\s\S]*\bHAVING\b/i, not: /\bINTERSECT\b|\bEXISTS\b/i, notText: 'INTERSECT or EXISTS' } ],
      [ { goal: 'Filter with an OR condition on price and product_id. No OFFSET.', pg: /\bOR\b/i, not: /\bOFFSET\b|\bROW_NUMBER\b/i, notText: 'OFFSET or ROW_NUMBER' },
        { goal: 'PostgreSQL only: compare two columns at once with a row value, like (a, b) > (x, y).', pg: /\)\s*[<>]=?\s*\(/, not: /\bOFFSET\b|\bOR\b/i, notText: 'OFFSET or OR' },
        { goal: 'Number the rows with ROW_NUMBER and keep the 5 after product 5. No OFFSET.', pg: /\bROW_NUMBER\s*\(/i, not: /\bOFFSET\b/i, notText: 'OFFSET' } ]
    ];
    T[0].qs.forEach((qq, i) => qq.ways.forEach((wy, j) => { wy.check = CK[i] && CK[i][j]; }));
    const { t, w, dia, hint, sol, answers, grades, solved, engine, busy, out, verdict } = this.state;
    const q = Math.min(this.state.q, T[t].qs.length - 1);
    const qs = T[t].qs;
    const ex = qs[q];
    const key = t + '-' + q;
    const wi = Math.min(w, ex.ways.length - 1);
    const way = ex.ways[wi];
    const wkey = key + '-' + wi;
    const waysDone = (tt, qq) => T[tt].qs[qq].ways.filter((wy, j) => runnable(wy) && solved[tt + '-' + qq + '-' + j]).length;
    const runnable = (wy) => !wy.pg.trim().startsWith('--');
    const nRun = (qq) => qq.ways.filter(runnable).length;
    const total = T.reduce((n, x) => n + x.qs.reduce((m, y) => m + nRun(y), 0), 0);
    const gradeInfo = { again: ['#DC2626', 'Again'], hard: ['#D97706', 'Hard'], easy: ['#059669', 'Easy'] };
    const go = (nt, nq) => this.setState({ t: nt, q: nq, w: 0, hint: false, sol: false, out: null, verdict: null });
    const topics = T.map((x, i) => {
      const nDone = Object.keys(solved).filter((k) => k.startsWith(i + '-')).length;
      const nAll = x.qs.reduce((m, y) => m + nRun(y), 0);
      return {
        n: String(i + 1), name: x.name, count: nDone + '/' + nAll,
        pick: () => go(i, 0),
        style: 'display: flex; align-items: center; gap: 8px; width: 100%; min-height: 44px; padding: 8px 10px; border: 0; border-radius: 10px; font-size: 13px; color: #111827; background: ' + (i === t ? '#EEF2FF' : 'transparent') + (i === t ? '; box-shadow: inset 3px 0 0 #4F46E5' : '')
      };
    });
    const dialects = ['PostgreSQL', 'SQL Server'].map((name, i) => ({
      name, pick: () => this.setState({ dia: i, out: null, verdict: null }),
      style: 'min-height: 40px; padding: 0 14px; border: 0; border-radius: 9px; font-size: 13px; font-weight: 600; color: ' + (i === dia ? '#111827' : '#4B5563') + '; background: ' + (i === dia ? '#FFFFFF' : 'transparent')
    }));
    const pct = qs.length > 1 ? q / (qs.length - 1) : 0;
    const diffColor = pct < 0.34 ? '#059669' : (pct < 0.67 ? '#2563EB' : '#DB2777');
    const diffBars = qs.map((_, i) => 'width: 18px; height: 8px; border-radius: 4px; background: ' + (i <= q ? diffColor : '#E5E7EB'));
    const diffLabel = (pct < 0.34 ? 'Warm-up' : (pct < 0.67 ? 'Intermediate' : 'Advanced')) + ' · question ' + (q + 1) + ' of ' + qs.length;
    const ways = ex.ways.map((x, i) => ({
      label: (solved[key + '-' + i] ? '✓ ' : '') + 'Way ' + (i + 1) + ' · ' + x.name + (!runnable(x) ? ' (SQL Server only)' : ((x.ss || '').trim().startsWith('--') ? ' (PostgreSQL only)' : '')),
      pick: () => this.setState({ w: i, hint: false, sol: false, out: null, verdict: null }),
      style: 'min-height: 40px; padding: 0 14px; border-radius: 999px; font-size: 13px; font-weight: 600; color: ' + (i === wi ? '#FFFFFF' : '#374151') + '; background: ' + (i === wi ? '#4F46E5' : '#FFFFFF') + '; border: 1px solid ' + (i === wi ? '#4F46E5' : '#D1D5DB')
    }));
    const gradeBtns = [['again', 'Again', 'tomorrow'], ['hard', 'Hard', 'in 3 days'], ['easy', 'Easy', 'in 7 days']].map(([k, name, when]) => ({
      name, when,
      pick: () => this.setState({ grades: { ...grades, [key]: k } }),
      style: 'min-height: 48px; padding: 4px 14px; border-radius: 10px; font-size: 13px; color: #111827; background: ' + (grades[key] === k ? '#F3F4F6' : '#FFFFFF') + '; border: 2px solid ' + gradeInfo[k][0]
    }));
    const done = Object.keys(solved).length;
    const due = Object.keys(grades).filter((k) => grades[k] !== 'easy').length;
    const userSql = answers[wkey + '-' + dia] || '';
    const show = (v) => v === null || v === undefined ? 'NULL' : (typeof v === 'object' ? JSON.stringify(v) : String(v));
    const norm = (v) => {
      if (v === null || v === undefined) return 'NULL';
      const s2 = typeof v === 'object' ? JSON.stringify(v) : String(v);
      return /^-?\d+(\.\d+)?$/.test(s2) ? Number(s2).toFixed(2) : s2;
    };
    const canon = (res, ordered) => {
      const rows = res.rows.map((r) => res.fields.map((f) => norm(r[f.name])).join(' | '));
      return ordered ? rows : rows.slice().sort();
    };
    const toOut = (res, ms) => ({
      kind: 'table', ms, cols: res.fields.map((f) => f.name), count: res.rows.length,
      rows: res.rows.slice(0, 50).map((r) => ({ cells: res.fields.map((f) => show(r[f.name])) }))
    });
    const run = async () => {
      if (!userSql.trim()) { this.setState({ out: { kind: 'error', msg: 'Write a query first.' }, verdict: null }); return; }
      if (!this.canRun()) return;
      this.setState({ busy: true, verdict: null });
      const t0 = performance.now();
      try { const res = await this.execSql(userSql); this.setState({ busy: false, out: toOut(res, Math.round(performance.now() - t0)) }); }
      catch (e) { this.setState({ busy: false, out: { kind: 'error', msg: String(e && e.message || e) } }); }
    };
    const submit = async () => {
      if (!runnable(way)) { this.setState({ out: { kind: 'error', msg: 'This way exists only in SQL Server, so it cannot be checked here. Switch to SQL Server to read the solution, and try it in SSMS.' }, verdict: null }); return; }
      if (!userSql.trim()) { this.setState({ out: { kind: 'error', msg: 'Write a query first.' }, verdict: null }); return; }
      if (!this.canRun()) return;
      this.setState({ busy: true });
      const t0 = performance.now();
      try {
        const mine = await this.execSql(userSql);
        const ms = Math.round(performance.now() - t0);
        const ref = await this.execSql(ex.ways[0].pg);
        const a = canon(mine, !!ex.ordered), b = canon(ref, !!ex.ordered);
        let ok = true, why = '';
        if (mine.fields.length !== ref.fields.length) { ok = false; why = 'Expected ' + ref.fields.length + ' columns (' + ref.fields.map((f) => f.name).join(', ') + '), you returned ' + mine.fields.length + '.'; }
        else if (a.length !== b.length) { ok = false; why = 'Expected ' + b.length + ' rows, you returned ' + a.length + '.'; }
        else { const i = a.findIndex((x, k) => x !== b[k]); if (i >= 0) { ok = false; why = ex.ordered ? 'Row ' + (i + 1) + ' differs. Check the values and the sort order.' : 'Some rows differ from the expected result. Expected, for example: ' + b[i]; } }
        const ck = way.check;
        if (ok && ck) {
          const code = userSql.replace(/--.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
          const need = dia === 0 ? ck.pg : (ck.ss || ck.pg);
          const ban = dia === 0 ? ck.not : (ck.ssNot || ck.not);
          if (need && !need.test(code)) { ok = false; why = 'Your result is right, but this is not ' + way.name + '. Goal: ' + ck.goal; }
          else if (ban && ban.test(code)) { ok = false; why = 'Your result is right, but this way must not use ' + ck.notText + '. Goal: ' + ck.goal; }
        }
        const left = ex.ways.filter((wy, j) => j !== wi && runnable(wy) && !solved[key + '-' + j]).length;
        this.setState({ busy: false, out: toOut(mine, ms), verdict: ok ? { ok: true, msg: 'Way ' + (wi + 1) + ' (' + way.name + ') is correct' + (hintLevel ? ', with ' + hintLevel + ' hint' + (hintLevel > 1 ? 's' : '') + '.' : ', with no hints.') + (left ? ' ' + left + ' more way' + (left > 1 ? 's' : '') + ' to go on this question.' : (ex.ways.length > 1 ? ' You have solved this question every way.' : '')) } : { ok: false, msg: why }, solved: ok ? { ...solved, [wkey]: true } : solved });
      } catch (e) { this.setState({ busy: false, out: { kind: 'error', msg: String(e && e.message || e) }, verdict: { ok: false, msg: 'Your query raised an error.' } }); }
    };
    const pages = qs.map((x, i) => {
      const d = waysDone(t, i), all = d === nRun(x);
      return {
        n: String(i + 1), aria: 'Question ' + (i + 1) + ': ' + x.title + ', ' + d + ' of ' + nRun(x) + ' ways solved',
        pick: () => go(t, i),
        style: 'min-width: 40px; min-height: 40px; border-radius: 10px; font-size: 14px; font-weight: 600; color: ' + (i === q ? '#FFFFFF' : '#111827') + '; background: ' + (i === q ? '#4F46E5' : (all ? '#D1FAE5' : (d ? '#FEF3C7' : '#FFFFFF'))) + '; border: 1px solid ' + (i === q ? '#4F46E5' : (all ? '#059669' : (d ? '#F59E0B' : '#D1D5DB')))
      };
    });
    const engineText = dia !== 0 ? 'SQL Server: compare with the solutions (runs only in PostgreSQL here)' : (engine === 'ready' ? 'PostgreSQL ready' : (engine === 'loading' ? 'Starting PostgreSQL…' : 'Engine unavailable'));
    const engineColor = dia !== 0 ? '#92400E' : (engine === 'ready' ? '#065F46' : (engine === 'loading' ? '#4B5563' : '#B91C1C'));
    const hintsState = this.state.hints || {};
    const hintLevel = hintsState[wkey] || 0;
    const solCode = dia === 0 ? way.pg : (way.ss || way.pg);
    const clauseDefs = [['WITH RECURSIVE', /\bWITH\s+RECURSIVE\b/gi], ['WITH', /\bWITH\b(?!\s+RECURSIVE)(?!\s+ROLLUP)(?!\s+TIES)/gi], ['SELECT', /\bSELECT\b/gi], ['DISTINCT', /\bDISTINCT\b/gi], ['FROM', /\bFROM\b/gi],
      ['LEFT JOIN', /\bLEFT\s+(OUTER\s+)?JOIN\b/gi], ['RIGHT JOIN', /\bRIGHT\s+(OUTER\s+)?JOIN\b/gi], ['FULL OUTER JOIN', /\bFULL\s+(OUTER\s+)?JOIN\b/gi], ['CROSS JOIN LATERAL', /\bCROSS\s+JOIN\s+LATERAL\b/gi], ['CROSS APPLY', /\bCROSS\s+APPLY\b/gi], ['CROSS JOIN', /\bCROSS\s+JOIN\b(?!\s+LATERAL)/gi], ['JOIN', /(?<!LEFT\s|RIGHT\s|OUTER\s|CROSS\s|FULL\s)\bJOIN\b(?!\s+LATERAL)/gi],
      ['WHERE', /\bWHERE\b/gi], ['NOT EXISTS', /\bNOT\s+EXISTS\b/gi], ['EXISTS', /(?<!NOT\s)\bEXISTS\b/gi], ['GROUP BY', /\bGROUP\s+BY\b/gi], ['HAVING', /\bHAVING\b/gi], ['WINDOW', /\bWINDOW\b/gi], ['UNION ALL', /\bUNION\s+ALL\b/gi], ['INTERSECT', /\bINTERSECT\b/gi], ['EXCEPT', /\bEXCEPT\b/gi],
      ['PIVOT', /\bPIVOT\b/gi], ['UNPIVOT', /\bUNPIVOT\b/gi], ['ORDER BY', /\bORDER\s+BY\b(?![^()]*\))/gi], ['LIMIT', /\bLIMIT\b/gi], ['OFFSET', /\bOFFSET\b/gi], ['FETCH', /\bFETCH\b/gi]];
    const found = [];
    clauseDefs.forEach(([name, re]) => { let m; re.lastIndex = 0; while ((m = re.exec(solCode))) found.push([m.index, name]); });
    found.sort((a, b) => a[0] - b[0]);
    const seq = found.map((f) => f[1]).filter((n, i, arr) => n !== arr[i - 1]);
    const fnSkip = { IN: 1, AS: 1, VALUES: 1, EXISTS: 1, OVER: 1, FILTER: 1, ON: 1, AND: 1, OR: 1, NOT: 1, ALL: 1, WITHIN: 1, LATERAL: 1, APPLY: 1, PIVOT: 1, UNPIVOT: 1, FOR: 1 };
    const fns = Array.from(new Set((solCode.match(/\b([A-Za-z_]+)\s*\(/g) || []).map((x) => x.replace(/\s*\($/, '')).filter((x) => (x === x.toUpperCase() || /^(generate_series|array_position)$/.test(x)) && !fnSkip[x.toUpperCase()])));
    const windowNote = /\bOVER\s*\(/i.test(solCode) ? '\nIt uses a window function (... OVER (...)).' : '';
    const structure = 'Clauses in order: ' + seq.join(' → ') + (fns.length ? '\nFunctions you need: ' + fns.join(', ') : '') + windowNote;
    const keepLower = { date: 1, int: 1, text: 1, generate_series: 1, array_position: 1, day: 1, month: 1, second: 1, weekday: 1, year: 1, value: 1 };
    const tableNames = {};
    'customers orders products order_items employees logins customer_id name city signup_date order_id order_date status amount product_id category price quantity emp_id manager_id dept salary user_id login_date'.split(' ').forEach((n) => { tableNames[n] = 1; });
    const masked = solCode.split('\n').map((line) => {
      if (/^\s*--/.test(line)) return line;
      return line.replace(/'[^']*'|\b[0-9]+(\.[0-9]+)?\b|\b[a-z_][a-z0-9_]*\b/g, (tok) => {
        if (tok[0] === "'") return "'___'";
        if (/^[0-9]/.test(tok)) return '__';
        if (keepLower[tok] || tableNames[tok]) return tok;
        return '___';
      });
    }).join('\n');
    const multi = ex.ways.length > 1;
    const hintAll = [
      { title: 'Hint 1 · Direction', text: ex.hint },
      { title: 'Hint 2 · ' + (multi ? 'Technique for this way' : 'Key idea'), text: multi && way.check ? way.check.goal : (way.note || ex.hint) },
      { title: 'Hint 3 · Structure', text: structure },
      { title: 'Hint 4 · Fill in the blanks (values and alias names hidden)', text: masked, code: true }
    ];
    const hintItems = hintAll.slice(0, hintLevel).map((h) => ({ title: h.title, text: h.text, isText: !h.code, isCode: !!h.code }));
    const isSolved = !!solved[wkey];
    const nextWay = ex.ways.findIndex((wy, j) => j !== wi && runnable(wy) && !solved[key + '-' + j]);
    return {
      topics, dialects, grades: gradeBtns, ways, diffBars, diffLabel,
      solvedText: waysDone(t, q) + ' of ' + nRun(ex) + (nRun(ex) > 1 ? ' ways' : ' way') + ' solved' + (grades[key] ? ' · ' + gradeInfo[grades[key]][1] : ''),
      solvedColor: waysDone(t, q) === nRun(ex) ? '#065F46' : '#6B7280',
      nWays: String(ex.ways.length), multiWay: ex.ways.length > 1,
      wayGoal: way.check ? way.check.goal : 'Any correct query passes.', wayName: 'Way ' + (wi + 1) + ' · ' + way.name,
      topic: { n: String(t + 1), name: T[t].name, ref: T[t].ref },
      ex: { q: ex.q, tables: ex.tables, hint: ex.hint },
      hasNote: !!way.note, wayNote: way.note || '',
      waysTitle: ex.ways.length > 1 ? 'Solution for way ' + (wi + 1) + ' · ' + way.name : 'Solution',
      dialectName: dia === 0 ? 'PostgreSQL' : 'SQL Server',
      solution: dia === 0 ? way.pg : (way.ss || way.pg),
      answer: userSql,
      setAnswer: (e) => this.setState({ answers: { ...answers, [wkey + '-' + dia]: e.target.value } }),
      showSol: sol, hasHints: hintLevel > 0, hintItems,
      hintLabel: hintLevel < hintAll.length ? 'Hint ' + (hintLevel + 1) + ' of ' + hintAll.length : (sol ? 'Hints used: ' + hintAll.length : 'Show solution'),
      solLabel: sol ? 'Hide solution' : 'Show solution',
      toggleHint: () => {
        if (hintLevel < hintAll.length) this.setState({ hints: { ...hintsState, [wkey]: hintLevel + 1 } });
        else this.setState({ sol: true });
      },
      toggleSol: () => this.setState({ sol: !sol }),
      run, submit, busy,
      engineText, engineStyle: 'font-size: 12px; font-weight: 600; color: ' + engineColor,
      hasOutput: !!out, outIsError: !!out && out.kind === 'error', outIsTable: !!out && out.kind === 'table',
      outError: out && out.msg || '', outCols: out && out.cols || [], outRows: out && out.rows || [],
      outMeta: out && out.kind === 'table' ? out.count + ' rows · ' + out.ms + ' ms' + (out.count > 50 ? ' · first 50 shown' : '') : (out ? 'error' : ''),
      hasVerdict: !!verdict, verdictTitle: verdict && verdict.ok ? 'Correct' : 'Not yet',
      verdictText: verdict && verdict.msg || '',
      verdictStyle: 'padding: 14px 16px; border-radius: 12px; background: ' + (verdict && verdict.ok ? '#ECFDF5' : '#FEF2F2') + '; border: 1px solid ' + (verdict && verdict.ok ? '#A7F3D0' : '#FECACA'),
      showNextLevel: !!verdict && verdict.ok,
      nextLabel: nextWay >= 0 ? 'Now solve it with way ' + (nextWay + 1) + ' · ' + ex.ways[nextWay].name + ' →' : (q < qs.length - 1 ? 'Next question: ' + qs[q + 1].title + ' →' : (t < T.length - 1 ? 'Next topic: ' + T[t + 1].name + ' →' : 'Everything done')),
      goNext: () => { if (nextWay >= 0) this.setState({ w: nextWay, hint: false, sol: false, out: null, verdict: null }); else if (q < qs.length - 1) go(t, q + 1); else if (t < T.length - 1) go(t + 1, 0); },
      pages, isFirst: q === 0, isLast: q === qs.length - 1,
      prevSet: () => { if (q > 0) go(t, q - 1); },
      nextSet: () => { if (q < qs.length - 1) go(t, q + 1); },
      qTitle: ex.title, qPos: 'Question ' + (q + 1) + ' of ' + qs.length, totalCount: String(total), qCount: String(T.reduce((n, x) => n + x.qs.length, 0)),
      doneCount: String(done), dueCount: String(due),
      bar: 'height: 100%; background: #4F46E5; width: ' + Math.round(done / total * 100) + '%'
    };
  }
  seedSql() {
    return `CREATE TABLE customers (customer_id int PRIMARY KEY, name text NOT NULL, city text NOT NULL, signup_date date NOT NULL);
CREATE TABLE products (product_id int PRIMARY KEY, name text NOT NULL, category text NOT NULL, price numeric(8,2) NOT NULL);
CREATE TABLE orders (order_id int PRIMARY KEY, customer_id int NOT NULL REFERENCES customers, order_date timestamp NOT NULL, status text NOT NULL, amount numeric(10,2) NOT NULL);
CREATE TABLE order_items (order_id int REFERENCES orders, product_id int REFERENCES products, quantity int NOT NULL, PRIMARY KEY (order_id, product_id));
CREATE TABLE employees (emp_id int PRIMARY KEY, name text NOT NULL, manager_id int REFERENCES employees, dept text NOT NULL, salary int NOT NULL);
CREATE TABLE logins (user_id int NOT NULL, login_date date NOT NULL);
INSERT INTO customers VALUES
(1,'Amina','Montréal','2025-03-14'),(2,'Ben','Toronto','2025-07-02'),(3,'Chloé','Montréal','2026-01-20'),
(4,'Diego','Vancouver','2026-02-11'),(5,'Emma','Montréal','2026-06-30'),(6,'Farid','Toronto','2026-09-05'),
(7,'Gabriel','Vancouver','2025-11-23'),(8,'Hana','Montréal','2026-10-01');
INSERT INTO products VALUES
(1,'Data Systems','Books',59.99),(2,'SQL Recipes','Books',49.99),(3,'Python Basics','Books',39.99),
(4,'Stream Notes','Books',59.99),(5,'Clean Pipelines','Books',29.99),(6,'Cloud Atlas','Books',24.99),
(7,'Jazz Live','Music',19.99),(8,'Piano Hours','Music',14.99),(9,'Synth City','Music',19.99),
(10,'Galaxy Quest','Games',69.99),(11,'Puzzle Box','Games',29.99),(12,'Kart Race','Games',49.99);
INSERT INTO orders VALUES
(101,1,'2026-01-05 10:15','shipped',109.98),(102,1,'2026-01-05 18:40','shipped',19.99),(103,2,'2026-01-07 09:00','cancelled',69.99),
(104,3,'2026-02-02 14:30','shipped',59.99),(105,1,'2026-02-14 11:00','shipped',84.98),(106,4,'2026-02-15 16:20','pending',29.99),
(107,2,'2026-03-03 08:45','shipped',99.98),(108,5,'2026-03-03 19:10','shipped',14.99),(109,1,'2026-03-04 12:00','shipped',139.97),
(110,6,'2026-04-18 10:00','shipped',49.99),(111,2,'2026-04-19 10:30','shipped',39.98),(112,3,'2026-05-01 09:15','cancelled',24.99),
(113,4,'2026-05-02 15:45','shipped',89.98),(114,1,'2026-06-10 17:00','shipped',59.99),(115,2,'2026-06-11 13:30','shipped',119.98),
(116,7,'2026-07-01 10:00','shipped',29.99),(117,5,'2026-08-21 20:15','pending',69.99),(118,2,'2026-09-09 09:09','shipped',54.98),
(119,6,'2026-10-15 11:11','shipped',19.99),(120,3,'2026-11-10 10:00','shipped',99.98),(121,4,'2026-11-11 12:00','shipped',39.99),
(122,1,'2026-11-12 14:00','pending',49.99),(123,7,'2026-11-20 16:30','shipped',134.98),(124,6,'2026-11-28 09:30','shipped',64.98);
INSERT INTO order_items VALUES
(101,1,1),(101,2,1),(102,7,1),(103,10,1),(104,4,1),(105,3,1),(105,8,3),(106,11,1),(107,2,2),(108,8,1),
(109,10,1),(109,5,1),(109,6,2),(110,12,1),(111,9,2),(112,6,1),(113,10,1),(113,8,1),(114,1,1),(115,12,2),
(116,11,1),(117,10,1),(118,6,1),(118,11,1),(119,7,1),(120,2,2),(121,3,1),(122,12,1),(123,10,1),(123,12,1),(124,4,1),(124,8,1);
INSERT INTO employees VALUES
(1,'Ana',NULL,'Executive',250000),(2,'Ben',1,'Engineering',180000),(3,'Carla',2,'Engineering',140000),
(4,'Dev',2,'Engineering',140000),(5,'Eve',3,'Engineering',115000),(6,'Faye',1,'Sales',150000),
(7,'Gus',6,'Sales',95000),(8,'Hugo',6,'Sales',88000),(9,'Ivy',1,'Finance',130000);
INSERT INTO logins VALUES
(1,'2026-11-01'),(1,'2026-11-02'),(1,'2026-11-03'),(1,'2026-11-03'),(1,'2026-11-05'),(1,'2026-11-06'),
(2,'2026-11-01'),(2,'2026-11-03'),(2,'2026-11-05'),
(3,'2026-11-10'),(3,'2026-11-11'),(3,'2026-11-12'),(3,'2026-11-13'),(3,'2026-11-20'),
(4,'2026-11-15');`;
  }
}
