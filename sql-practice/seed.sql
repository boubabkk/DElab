CREATE TABLE customers (customer_id int PRIMARY KEY, name text NOT NULL, city text NOT NULL, signup_date date NOT NULL);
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
(4,'2026-11-15');
