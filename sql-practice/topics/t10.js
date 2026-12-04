module.exports = [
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
