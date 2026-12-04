module.exports = [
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
];
