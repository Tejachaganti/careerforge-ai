/**
 * CareerForge AI — SQL Complete Course Curriculum
 *
 * Comprehensive Relational Database & SQL curriculum from Beginner to Advanced.
 * 100% original content.
 */

export const SQL_COURSE = {
  "id": "sql",
  "slug": "sql",
  "aliases": [
    "sql",
    "course-sql-database"
  ],
  "title": "SQL & Relational Databases Complete Course",
  "tagline": "Master declarative SQL querying, relational schema modeling, indexing performance, and ACID transaction design.",
  "skill": "SQL",
  "category": "DATABASES",
  "level": "Beginner \u2192 Advanced",
  "estimatedHours": 36,
  "description": "A complete, structured relational database curriculum taking you from foundational SELECT queries and filtering to complex multi-table JOINs, subqueries, window functions, B-tree index tuning, and normalization.",
  "overview": {
    "whatYouWillLearn": [
      "Relational database architecture: tables, records, primary keys, and foreign key constraints",
      "Declarative DML querying: SELECT, WHERE, ORDER BY, GROUP BY, and HAVING filtering",
      "Multi-table relationship mastery: INNER, LEFT, RIGHT, FULL OUTER, and CROSS joins",
      "Advanced querying: Subqueries, Common Table Expressions (CTEs), and analytical pipelines",
      "Performance engineering: B-Tree indexes, EXPLAIN ANALYZE, query execution plans, and scan types",
      "Data integrity & reliability: ACID properties, transactions (COMMIT / ROLLBACK), and locking",
      "Production schema modeling: normalization, data types, and constraint enforcement",
      "Hands-on database capstone: E-Commerce Analytics Schema & Performance Tuning"
    ],
    "prerequisites": "No prior database experience required. Basic analytical thinking.",
    "difficulty": "Beginner to Advanced",
    "estimatedWeeks": 6,
    "totalTopics": 14,
    "totalProjects": 2,
    "hasAssessment": true
  },
  "modules": [
    {
      "id": "sql-mod-basics",
      "number": 1,
      "level": "Beginner",
      "title": "SQL Fundamentals & Querying",
      "description": "Relational data concepts, table structures, SELECT retrieval, conditional WHERE filtering, sorting, and pagination.",
      "lessons": [
        {
          "id": "sql-intro",
          "title": "SQL Introduction & Relational Database Architecture",
          "slug": "sql-intro",
          "aliases": [
            "rdbms-intro",
            "relational-databases",
            "select-filtering",
            "sql-intro",
            "sql-select-filtering"
          ],
          "keywords": [
            "SQL",
            "relational",
            "database",
            "RDBMS",
            "tables",
            "rows",
            "columns",
            "schema"
          ],
          "courseId": "sql",
          "moduleId": "sql-mod-basics",
          "moduleTitle": "SQL Fundamentals & Querying",
          "level": "Beginner",
          "order": 1,
          "duration": "12 min",
          "difficulty": "Beginner",
          "prerequisites": [
            "None"
          ],
          "objectives": [
            "Understand what Structured Query Language (SQL) is and how RDBMS engines operate",
            "Learn the core components of relational architecture: tables, records, fields, and schemas",
            "Distinguish declarative querying from procedural programming languages",
            "Understand the distinction between DDL, DML, DQL, and DCL commands"
          ],
          "explanation": "Structured Query Language (SQL) is the standard declarative language for interacting with Relational Database Management Systems (RDBMS) like PostgreSQL, MySQL, and SQLite. In a relational database, data is modeled into two-dimensional tables consisting of horizontal rows (records/tuples) and vertical columns (attributes/fields). Unlike procedural languages where you specify HOW to compute a result step-by-step, SQL is declarative: you specify WHAT data you want, and the database query optimizer plans the most efficient execution path.",
          "intuition": "Think of a relational database as a digital filing cabinet. Each drawer is a table (e.g., customers, orders), each folder inside is a row (a specific customer), and each labeled tab on the folder is a column (customer_name, email). SQL is the language used to instruct the clerk to fetch, organize, or update these folders.",
          "syntax": "-- Standard SQL statement terminating with a semicolon\nSELECT column1, column2 \nFROM table_name;\n\n-- Inspecting database tables\nSHOW TABLES; -- MySQL\n\\dt          -- PostgreSQL",
          "codeExample": {
            "title": "Exploring a Database Table",
            "code": "-- Inspecting columns and data types in the employees table\nSELECT \n    employee_id,\n    first_name,\n    last_name,\n    department,\n    salary\nFROM employees;\n\n-- Inspecting the first row to verify connectivity\nSELECT * FROM employees LIMIT 1;",
            "explanation": "SELECT specifies the required column fields, and FROM designates the target relational table."
          },
          "output": "employee_id | first_name | last_name | department  | salary\n------------+------------+-----------+-------------+--------\n101         | Alice      | Chen      | Engineering | 95000\n102         | Marcus     | Vance     | Marketing   | 72000\n103         | Priya      | Sharma    | Engineering | 105000\n(3 rows)",
          "howItWorks": [
            "The client application establishes a TCP connection to the database server and submits the SQL text.",
            "The SQL parser verifies grammatical syntax and converts the query into an Abstract Syntax Tree (AST).",
            "The catalog resolver validates table and column identifiers against database metadata.",
            "The query optimizer selects an optimal physical execution plan (e.g., Sequential Scan or Index Scan).",
            "The execution engine executes the plan against table storage and streams results back to the client."
          ],
          "practicalUse": "Retrieving customer records, querying analytics dashboards, and reading application data in web services.",
          "commonMistakes": [
            "Using SELECT * in production queries, which retrieves unnecessary columns, inflates network bandwidth, and defeats column-level indexes.",
            "Forgetting the terminating semicolon in SQL CLI environments, causing multi-line input hangs."
          ],
          "bestPractices": [
            "Always explicitly name required columns in SELECT rather than using SELECT *.",
            "Keep table names lowercase and plural (e.g., users, orders, products) for consistency."
          ],
          "interviewTips": "Interviewers frequently ask the difference between DDL (Data Definition Language: CREATE, ALTER, DROP) and DML (Data Manipulation Language: SELECT, INSERT, UPDATE, DELETE). Be prepared to explain why SQL is declarative.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "SQL Fundamentals",
          "codingTopic": "sql",
          "quickCheck": [
            {
              "question": "Why is SQL classified as a declarative programming language?",
              "options": [
                "Because the developer specifies what data is needed, leaving the query optimizer to plan execution",
                "Because variables must be declared with strict types before use",
                "Because it only executes inside compiled C++ database binaries",
                "Because all queries must declare explicit for-loops to iterate table records"
              ],
              "answer": "Because the developer specifies what data is needed, leaving the query optimizer to plan execution",
              "explanation": "SQL is declarative: you describe the desired result set, and the RDBMS optimizer generates the execution plan."
            }
          ],
          "relatedTopics": [
            "SQL SELECT Statement & Column Aliasing",
            "SQL WHERE Clause & Logical Filtering"
          ]
        },
        {
          "id": "sql-select",
          "title": "SQL SELECT Statement & Column Aliasing",
          "slug": "sql-select",
          "aliases": [
            "sql-select",
            "select-statement",
            "column-aliases"
          ],
          "keywords": [
            "SELECT",
            "AS",
            "alias",
            "DISTINCT",
            "expressions",
            "arithmetic"
          ],
          "courseId": "sql",
          "moduleId": "sql-mod-basics",
          "moduleTitle": "SQL Fundamentals & Querying",
          "level": "Beginner",
          "order": 2,
          "duration": "14 min",
          "difficulty": "Beginner",
          "prerequisites": [
            "SQL Introduction & Relational Database Architecture"
          ],
          "objectives": [
            "Master the SELECT clause for projecting specific columns",
            "Rename result columns using the AS alias keyword",
            "Perform arithmetic expressions and string concatenation directly within queries",
            "Eliminate duplicate result records using SELECT DISTINCT"
          ],
          "explanation": "The SELECT statement forms the backbone of Data Query Language (DQL). It specifies the projection list\u2014the exact attributes returned in the result set. Column aliasing via the AS keyword allows developers to rename returned columns for clarity or UI consumption. Furthermore, SELECT allows inline arithmetic computations, string functions, and the DISTINCT operator to filter out duplicate rows across projected columns.",
          "intuition": "If a database table is an expansive spreadsheet with dozens of columns, SELECT is a customized viewport that hides irrelevant columns, calculates computed columns on the fly, and renames headers into human-readable labels.",
          "syntax": "SELECT \n    column1 AS alias1,\n    column2 * 1.10 AS adjusted_price,\n    CONCAT(first_name, ' ', last_name) AS full_name\nFROM table_name;\n\n-- Removing duplicates\nSELECT DISTINCT column_name FROM table_name;",
          "codeExample": {
            "title": "Projecting Columns, Aliasing & Arithmetic",
            "code": "-- Calculate annual compensation and format names\nSELECT \n    employee_id,\n    first_name || ' ' || last_name AS full_name,\n    department,\n    salary AS monthly_salary,\n    salary * 12 AS annual_gross_pay,\n    ROUND(salary * 0.15, 2) AS estimated_tax\nFROM employees;\n\n-- Find unique departments with active personnel\nSELECT DISTINCT department FROM employees;",
            "explanation": "Demonstrates projection, column concatenation, mathematical formulas, and DISTINCT deduplication."
          },
          "output": "employee_id | full_name    | department  | monthly_salary | annual_gross_pay | estimated_tax\n------------+--------------+-------------+----------------+------------------+--------------\n101         | Alice Chen   | Engineering | 95000          | 1140000          | 14250.00\n102         | Marcus Vance | Marketing   | 72000          | 864000           | 10800.00\n\ndepartment\n-----------\nEngineering\nMarketing",
          "howItWorks": [
            "FROM table_name is evaluated first to bind the underlying storage relation.",
            "Row data is streamed through the projection pipeline.",
            "Expressions, scalar functions, and arithmetic in the SELECT list are computed per record.",
            "Column aliases replace the underlying storage field names in the output schema definition.",
            "If DISTINCT is specified, an internal hash set or sort step eliminates duplicate output tuples."
          ],
          "practicalUse": "Generating custom reports, formatting raw numbers into financial metrics, and transforming names for frontend client presentation.",
          "commonMistakes": [
            "Attempting to use a column alias defined in SELECT inside the WHERE clause of the same query. (WHERE executes before SELECT in the SQL lifecycle!).",
            "Overusing SELECT DISTINCT to mask unintended duplicate rows caused by improper JOIN conditions."
          ],
          "bestPractices": [
            "Always use descriptive aliases with snake_case naming for programmatic API ingestion.",
            "Avoid complex business logic in SELECT expressions when database performance is constrained; push transformations to the presentation tier where appropriate."
          ],
          "interviewTips": "Explain the SQL execution order: FROM -> WHERE -> GROUP BY -> HAVING -> SELECT -> DISTINCT -> ORDER BY -> LIMIT. This explains why aliases defined in SELECT are unavailable to WHERE.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "SQL SELECT",
          "codingTopic": "sql",
          "quickCheck": [
            {
              "question": "Can you filter rows using a column alias in the WHERE clause (e.g. WHERE annual_pay > 100000)?",
              "options": [
                "No, because the WHERE clause executes before the SELECT clause calculates aliases",
                "Yes, column aliases are universally accessible throughout all clauses",
                "Yes, but only if the alias is enclosed in double quotes",
                "No, because WHERE clauses only accept primary key columns"
              ],
              "answer": "No, because the WHERE clause executes before the SELECT clause calculates aliases",
              "explanation": "In standard SQL execution order, WHERE filters rows before SELECT generates the projected column list and aliases."
            }
          ],
          "relatedTopics": [
            "SQL Introduction & Relational Database Architecture",
            "SQL WHERE Clause & Logical Filtering"
          ]
        },
        {
          "id": "sql-where",
          "title": "SQL WHERE Clause & Logical Filtering",
          "slug": "sql-where",
          "aliases": [
            "sql-where",
            "where-filtering",
            "sql-conditions"
          ],
          "keywords": [
            "WHERE",
            "AND",
            "OR",
            "NOT",
            "IN",
            "BETWEEN",
            "LIKE",
            "NULL",
            "IS NULL",
            "filtering"
          ],
          "courseId": "sql",
          "moduleId": "sql-mod-basics",
          "moduleTitle": "SQL Fundamentals & Querying",
          "level": "Beginner",
          "order": 3,
          "duration": "16 min",
          "difficulty": "Beginner",
          "prerequisites": [
            "SQL SELECT Statement & Column Aliasing"
          ],
          "objectives": [
            "Filter query results using conditional predicates (=, !=, <, >, <=, >=)",
            "Combine multiple conditions using Boolean logic: AND, OR, and NOT",
            "Query ranges with BETWEEN and discrete value lists with IN",
            "Perform pattern matching using LIKE and wildcard characters (% and _)",
            "Handle three-valued logic and NULL values correctly using IS NULL and IS NOT NULL"
          ],
          "explanation": "The WHERE clause restricts the rows returned by evaluating a Boolean expression against each record in the source table. Only rows for which the predicate evaluates to TRUE are included. SQL supports relational comparisons, logical operators (AND, OR, NOT), range queries (BETWEEN val1 AND val2), set membership (IN (a, b, c)), and wildcard pattern matching (LIKE 'pattern%'). Critically, SQL uses three-valued logic (TRUE, FALSE, UNKNOWN). Because NULL represents unknown or missing data, comparisons like col = NULL always evaluate to UNKNOWN; you must use IS NULL or IS NOT NULL.",
          "intuition": "Think of the WHERE clause as a security checkpoint guard. Every row approaching from the table must present credentials matching the guard's checklist. If the answer is false or unknown, the row is rejected and never enters the final report.",
          "syntax": "SELECT * FROM table_name\nWHERE condition1 AND (condition2 OR condition3)\n  AND column_name BETWEEN 10 AND 50\n  AND status IN ('ACTIVE', 'PENDING')\n  AND email LIKE '%@careerforge.io'\n  AND phone IS NOT NULL;",
          "codeExample": {
            "title": "Complex Filtering with Logical Operators & Wildcards",
            "code": "-- Find high-performing engineering staff or senior marketers\nSELECT \n    employee_id,\n    first_name,\n    last_name,\n    department,\n    salary,\n    hire_date\nFROM employees\nWHERE (\n    (department = 'Engineering' AND salary >= 90000)\n    OR (department = 'Marketing' AND salary >= 75000)\n)\nAND hire_date BETWEEN '2022-01-01' AND '2025-12-31'\nAND email LIKE '%@company.com'\nAND terminated_at IS NULL;",
            "explanation": "Uses parentheses to establish operator precedence between AND and OR, checks date ranges, and handles NULL safety."
          },
          "output": "employee_id | first_name | last_name | department  | salary | hire_date\n------------+------------+-----------+-------------+--------+-----------\n101         | Alice      | Chen      | Engineering | 95000  | 2023-04-15\n103         | Priya      | Sharma    | Engineering | 105000 | 2022-08-01\n(2 rows)",
          "howItWorks": [
            "The storage engine scans data pages of the table.",
            "If an index covers the filtered columns, an Index Scan or B-tree range scan is used to skip irrelevant rows.",
            "For each candidate row, the WHERE expression evaluates predicates in Boolean order (AND takes precedence over OR without parentheses).",
            "Predicates involving NULL evaluate to UNKNOWN and fail the test.",
            "Qualifying rows that evaluate strictly to TRUE pass into the downstream query pipeline."
          ],
          "practicalUse": "Searching for active customer accounts, filtering sales orders by date range, and screening inventory stock levels.",
          "commonMistakes": [
            "Writing status = NULL instead of status IS NULL. In SQL, NULL = NULL is UNKNOWN, not TRUE, so status = NULL returns 0 rows.",
            "Neglecting parentheses when combining AND with OR: WHERE dept = 'A' OR dept = 'B' AND salary > 50000 evaluates as A OR (B AND > 50k)."
          ],
          "bestPractices": [
            "Always explicitly wrap OR conditions in parentheses when mixed with AND predicates.",
            "Avoid leading wildcards in LIKE queries (LIKE '%abc') on large tables as they disable standard B-tree index lookups, forcing full table scans."
          ],
          "interviewTips": "Interviewers frequently test three-valued logic: What is the result of SELECT * FROM users WHERE age != 30 if a user has age = NULL? The answer: that user is omitted because NULL != 30 evaluates to UNKNOWN, not TRUE!",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "SQL WHERE Filtering",
          "codingTopic": "sql",
          "quickCheck": [
            {
              "question": "What is the correct syntax to filter rows where the column 'manager_id' has no value stored?",
              "options": [
                "WHERE manager_id IS NULL",
                "WHERE manager_id = NULL",
                "WHERE manager_id == nil",
                "WHERE manager_id = undefined"
              ],
              "answer": "WHERE manager_id IS NULL",
              "explanation": "In SQL, NULL represents the absence of a value and must be tested using IS NULL or IS NOT NULL."
            }
          ],
          "relatedTopics": [
            "SQL SELECT Statement & Column Aliasing",
            "SQL ORDER BY & LIMIT Pagination"
          ]
        },
        {
          "id": "sql-order-by-limit",
          "title": "SQL ORDER BY & LIMIT Pagination",
          "slug": "sql-order-by-limit",
          "aliases": [
            "sql-order-by-limit",
            "order-by",
            "limit-offset",
            "pagination"
          ],
          "keywords": [
            "ORDER BY",
            "ASC",
            "DESC",
            "LIMIT",
            "OFFSET",
            "pagination",
            "sorting"
          ],
          "courseId": "sql",
          "moduleId": "sql-mod-basics",
          "moduleTitle": "SQL Fundamentals & Querying",
          "level": "Beginner",
          "order": 4,
          "duration": "14 min",
          "difficulty": "Beginner",
          "prerequisites": [
            "SQL WHERE Clause & Logical Filtering"
          ],
          "objectives": [
            "Sort query results in ascending (ASC) and descending (DESC) order",
            "Perform multi-column hierarchical sorting",
            "Control NULL ordering using NULLS FIRST and NULLS LAST",
            "Implement server-side offset pagination using LIMIT and OFFSET"
          ],
          "explanation": "Relational database tables are inherently unordered sets of data. Without an explicit ORDER BY clause, the database provides no guarantee on the physical return order of records. The ORDER BY clause allows you to sort by one or more columns, expressions, or positions in ascending (ASC, default) or descending (DESC) sequence. To prevent overwhelming clients and implement pagination, the LIMIT clause restricts the maximum number of rows returned, while OFFSET specifies how many rows to skip before returning results.",
          "intuition": "Think of an unsorted pile of paper invoices. If you ask for the top 5, you get 5 arbitrary invoices. But if you first sort them by invoice date descending, taking the top 5 gives you the exact 5 most recent transactions.",
          "syntax": "SELECT column1, column2\nFROM table_name\nORDER BY column1 DESC, column2 ASC\nLIMIT page_size OFFSET (page_number - 1) * page_size;",
          "codeExample": {
            "title": "Multi-Column Sorting & Page 2 Pagination",
            "code": "-- Query Page 2 of employees (10 per page) sorted by department then salary descending\nSELECT \n    employee_id,\n    first_name,\n    last_name,\n    department,\n    salary\nFROM employees\nWHERE status = 'ACTIVE'\nORDER BY \n    department ASC, \n    salary DESC\nLIMIT 10 OFFSET 10;",
            "explanation": "Sorts primarily by department alphabetically; within each department, sorts by highest salary first. Skips the first 10 rows (Page 1) and returns 10 rows (Page 2)."
          },
          "output": "employee_id | first_name | last_name | department  | salary\n------------+------------+-----------+-------------+--------\n103         | Priya      | Sharma    | Engineering | 105000\n101         | Alice      | Chen      | Engineering | 95000\n108         | David      | Kim       | Engineering | 88000\n102         | Marcus     | Vance     | Marketing   | 72000\n(4 rows shown from Page 2)",
          "howItWorks": [
            "The database filters matching rows via WHERE.",
            "The engine performs an in-memory Sort or Top-N Sort (or walks a pre-existing B-tree index in order).",
            "NULLS LAST/FIRST directives resolve placement of rows with missing sort keys.",
            "OFFSET skips the requested count of leading records.",
            "LIMIT yields up to N records to the output buffer and terminates scan processing."
          ],
          "practicalUse": "E-commerce product catalogs with price sorting, leaderboards, and paginated table views in administrative dashboards.",
          "commonMistakes": [
            "Relying on implicit row order without ORDER BY. Query results can reorder arbitrarily after database restarts, index rebuilds, or vacuum operations.",
            "Using large OFFSET values (e.g. OFFSET 500000 LIMIT 20) on massive tables. The database must still read and discard 500,000 rows. Use keyset/cursor-based pagination instead."
          ],
          "bestPractices": [
            "Always create composite indexes covering both filter columns and ORDER BY columns for fast index-driven pagination.",
            "Always specify a deterministic tie-breaker column (such as primary key id) in ORDER BY to ensure repeatable pagination results."
          ],
          "interviewTips": "Interviewers love asking how to optimize deep pagination: 'Why is LIMIT 10 OFFSET 1000000 slow, and how do you fix it?' Explain keyset/cursor-based pagination using indexed timestamp or ID columns.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "SQL Sorting & Pagination",
          "codingTopic": "sql",
          "quickCheck": [
            {
              "question": "What happens if a query uses LIMIT without an explicit ORDER BY clause?",
              "options": [
                "The database returns an arbitrary subset of matching rows with non-deterministic ordering",
                "The database automatically sorts by primary key",
                "The query throws a SQL syntax error",
                "The database sorts alphabetically by the first column in the table"
              ],
              "answer": "The database returns an arbitrary subset of matching rows with non-deterministic ordering",
              "explanation": "Relational sets have no guaranteed natural order; without ORDER BY, the returned rows and their order are non-deterministic."
            }
          ],
          "relatedTopics": [
            "SQL WHERE Clause & Logical Filtering",
            "SQL Aggregate Functions, GROUP BY & HAVING"
          ]
        },
        {
          "id": "sql-aggregates-group-by",
          "title": "SQL Aggregate Functions, GROUP BY & HAVING",
          "slug": "sql-aggregates-group-by",
          "aliases": [
            "sql-aggregates-group-by",
            "aggregates",
            "group-by",
            "having"
          ],
          "keywords": [
            "COUNT",
            "SUM",
            "AVG",
            "MIN",
            "MAX",
            "GROUP BY",
            "HAVING",
            "aggregation",
            "statistics"
          ],
          "courseId": "sql",
          "moduleId": "sql-mod-basics",
          "moduleTitle": "SQL Fundamentals & Querying",
          "level": "Beginner",
          "order": 5,
          "duration": "18 min",
          "difficulty": "Intermediate",
          "prerequisites": [
            "SQL ORDER BY & LIMIT Pagination"
          ],
          "objectives": [
            "Calculate summary metrics using aggregate functions: COUNT, SUM, AVG, MIN, and MAX",
            "Partition records into statistical summary buckets using GROUP BY",
            "Understand why every non-aggregated column in SELECT must appear in GROUP BY",
            "Filter aggregated groups using the HAVING clause (and distinguish HAVING from WHERE)"
          ],
          "explanation": "Aggregate functions compute a single summary value across multiple rows. Core aggregate functions include COUNT() (tallying records), SUM() (calculating totals), AVG() (computing numeric mean), and MIN()/MAX() (finding boundary values). The GROUP BY clause collapses records sharing identical values in specified columns into summary rows. The HAVING clause acts as a post-aggregation filter: WHERE filters individual source rows BEFORE aggregation, whereas HAVING filters summary buckets AFTER aggregation.",
          "intuition": "Imagine dividing a company roster into department buckets (Engineering, Marketing, Sales). Inside each bucket, you compute the average salary and headcount. WHERE filters out interns before they enter the buckets; HAVING filters out departments that have fewer than 5 members.",
          "syntax": "SELECT \n    department,\n    COUNT(*) AS total_staff,\n    AVG(salary) AS average_salary,\n    MAX(salary) AS highest_salary\nFROM employees\nWHERE status = 'ACTIVE'      -- Row-level filter\nGROUP BY department          -- Grouping columns\nHAVING COUNT(*) >= 5        -- Group-level filter\nORDER BY average_salary DESC;",
          "codeExample": {
            "title": "Department Compensation Analysis with GROUP BY & HAVING",
            "code": "-- Calculate payroll statistics for departments with more than 2 engineers\nSELECT \n    department,\n    COUNT(employee_id) AS headcount,\n    ROUND(AVG(salary), 2) AS avg_salary,\n    MIN(salary) AS min_salary,\n    MAX(salary) AS max_salary,\n    SUM(salary) AS total_payroll\nFROM employees\nWHERE status = 'ACTIVE'\nGROUP BY department\nHAVING COUNT(employee_id) >= 2 AND AVG(salary) > 70000\nORDER BY total_payroll DESC;",
            "explanation": "Groups active staff by department, aggregates headcount and pay, and filters groups by headcount and average salary threshold."
          },
          "output": "department  | headcount | avg_salary | min_salary | max_salary | total_payroll\n------------+-----------+------------+------------+------------+--------------\nEngineering | 4         | 98500.00   | 88000      | 115000     | 394000\nProduct     | 3         | 92000.00   | 85000      | 102000     | 276000\n(2 rows)",
          "howItWorks": [
            "FROM and WHERE filter source table rows.",
            "The engine creates an in-memory Hash Table or sorts rows by the GROUP BY columns.",
            "Aggregate accumulators (count, sum, min, max) compute statistics as matching rows are processed.",
            "The HAVING clause evaluates conditions against the resulting aggregate bucket values, discarding non-matching groups.",
            "SELECT outputs the projected groups, and ORDER BY sorts the final aggregate results."
          ],
          "practicalUse": "Financial reporting, sales revenue by region, monthly active user metrics, and inventory distribution summaries.",
          "commonMistakes": [
            "Attempting to filter aggregates in WHERE: WHERE COUNT(*) > 5 produces a syntax error because WHERE executes before aggregation. You must use HAVING COUNT(*) > 5.",
            "Selecting a raw unaggregated column that is not part of the GROUP BY clause, which is invalid in standard SQL."
          ],
          "bestPractices": [
            "Use COUNT(*) when counting total rows including NULLs; use COUNT(column_name) when you only want to count non-NULL values.",
            "Filter as much data as possible in WHERE before the GROUP BY stage to minimize database memory consumption during aggregation."
          ],
          "interviewTips": "A staple interview question: 'What is the difference between WHERE and HAVING?' Memorize: WHERE filters individual rows before grouping; HAVING filters groups after aggregation.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "SQL Aggregation & GROUP BY",
          "codingTopic": "sql",
          "quickCheck": [
            {
              "question": "Which SQL clause is used to filter groups based on aggregate results (such as AVG or COUNT)?",
              "options": [
                "HAVING",
                "WHERE",
                "FILTER",
                "GROUP BY"
              ],
              "answer": "HAVING",
              "explanation": "HAVING filters aggregated groups after the GROUP BY calculation, whereas WHERE filters individual rows prior to grouping."
            }
          ],
          "relatedTopics": [
            "SQL ORDER BY & LIMIT Pagination",
            "SQL INNER JOIN: Matching Rows Across Tables"
          ]
        }
      ]
    },
    {
      "id": "sql-mod-joins",
      "number": 2,
      "level": "Intermediate",
      "title": "Relational Joins & Subqueries",
      "description": "Connecting tables across foreign keys using INNER, LEFT, RIGHT, and FULL OUTER joins, subqueries, and Common Table Expressions (CTEs).",
      "lessons": [
        {
          "id": "sql-inner-join",
          "title": "SQL INNER JOIN: Matching Rows Across Tables",
          "slug": "sql-inner-join",
          "aliases": [
            "inner-join",
            "joins",
            "multi-table-joins",
            "sql-inner-join",
            "sql-joins"
          ],
          "keywords": [
            "INNER JOIN",
            "JOIN",
            "joins",
            "ON",
            "foreign key",
            "relational",
            "matching"
          ],
          "courseId": "sql",
          "moduleId": "sql-mod-joins",
          "moduleTitle": "Relational Joins & Subqueries",
          "level": "Intermediate",
          "order": 1,
          "duration": "18 min",
          "difficulty": "Intermediate",
          "prerequisites": [
            "SQL Aggregate Functions, GROUP BY & HAVING"
          ],
          "objectives": [
            "Understand relational normalization and why data is partitioned across multiple tables",
            "Master the INNER JOIN syntax and ON join condition",
            "Join three or more tables in a single relational query",
            "Disambiguate overlapping column names using table aliases"
          ],
          "explanation": "In normalized relational databases, data is split into specialized tables to prevent duplication (e.g. customers and orders). An INNER JOIN combines records from two tables whenever there is a match between the values in designated columns (typically a Primary Key in one table and a Foreign Key in the other). If a row in table A has no corresponding match in table B, that row is excluded from the result set. INNER JOIN represents the mathematical intersection of the two datasets.",
          "intuition": "Think of a Venn diagram: Table A on the left, Table B on the right. An INNER JOIN gives you strictly the overlapping middle section\u2014only customers who have actually placed orders, and only orders that belong to recognized customers.",
          "syntax": "SELECT \n    a.column_name,\n    b.column_name\nFROM table_a AS a\nINNER JOIN table_b AS b\n    ON a.primary_key = b.foreign_key;",
          "codeExample": {
            "title": "Multi-Table INNER JOIN: Customers, Orders & Order Items",
            "code": "-- Connect customers to their specific order details and products\nSELECT \n    c.customer_id,\n    c.name AS customer_name,\n    o.order_id,\n    o.order_date,\n    p.product_name,\n    oi.quantity,\n    oi.unit_price,\n    (oi.quantity * oi.unit_price) AS line_total\nFROM customers AS c\nINNER JOIN orders AS o \n    ON c.customer_id = o.customer_id\nINNER JOIN order_items AS oi \n    ON o.order_id = oi.order_id\nINNER JOIN products AS p \n    ON oi.product_id = p.product_id\nWHERE o.status = 'COMPLETED'\nORDER BY o.order_date DESC;",
            "explanation": "Chains four tables via relational keys, disambiguating columns with short table aliases (c, o, oi, p)."
          },
          "output": "customer_id | customer_name | order_id | order_date | product_name      | quantity | unit_price | line_total\n------------+---------------+----------+------------+-------------------+----------+------------+-----------\n402         | Alice Chen    | 9001     | 2025-01-14 | Mechanical Keybd  | 1        | 129.99     | 129.99\n402         | Alice Chen    | 9001     | 2025-01-14 | USB-C Hub 7-Port  | 2        | 34.50      | 69.00\n518         | Marcus Vance  | 9004     | 2025-01-12 | 27-inch 4K Monitr | 1        | 420.00     | 420.00\n(3 rows)",
          "howItWorks": [
            "The database identifies candidate rows from the driving table (e.g. customers).",
            "Using the ON predicate, the optimizer looks up matching records in the joined table using Nested Loop, Hash Join, or Merge Join algorithms.",
            "If matching keys are found, composite tuples containing attributes from both tables are formed.",
            "Unmatched rows in either table are discarded.",
            "The projection, filtering (WHERE), and sorting (ORDER BY) stages are applied to the combined dataset."
          ],
          "practicalUse": "Generating detailed e-commerce invoices, linking users to their security permissions, and joining log records to user accounts.",
          "commonMistakes": [
            "Forgetting the ON clause or writing an incomplete condition, which inadvertently causes an expensive Cartesian Product (CROSS JOIN) that explodes row counts.",
            "Failing to qualify column names with table prefixes or aliases, leading to 'column reference is ambiguous' errors when both tables share a column name."
          ],
          "bestPractices": [
            "Always define foreign key indexes on join columns to enable fast Hash or Merge joins instead of slow table-scanning nested loops.",
            "Always use concise, semantic table aliases (e.g. c for customers, o for orders) to keep complex joins readable."
          ],
          "interviewTips": "Interviewers regularly ask about the physical join algorithms used by database engines: Nested Loop Join, Hash Join, and Merge Join.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "SQL INNER JOIN",
          "codingTopic": "sql",
          "quickCheck": [
            {
              "question": "What happens to a customer record in an INNER JOIN if that customer has never placed any orders?",
              "options": [
                "The customer record is excluded from the final query result set",
                "The customer is included with order columns populated with NULL",
                "The database produces a foreign key violation error",
                "The customer is assigned order_id = 0"
              ],
              "answer": "The customer record is excluded from the final query result set",
              "explanation": "INNER JOIN only retains records that satisfy the ON condition in both tables; non-matching rows are dropped."
            }
          ],
          "relatedTopics": [
            "SQL Aggregate Functions, GROUP BY & HAVING",
            "SQL LEFT, RIGHT & FULL OUTER JOINs"
          ]
        },
        {
          "id": "sql-outer-joins",
          "title": "SQL LEFT, RIGHT & FULL OUTER JOINs",
          "slug": "sql-outer-joins",
          "aliases": [
            "sql-outer-joins",
            "left-join",
            "right-join",
            "full-outer-join",
            "joins"
          ],
          "keywords": [
            "LEFT JOIN",
            "RIGHT JOIN",
            "FULL OUTER JOIN",
            "NULL",
            "COALESCE",
            "joins",
            "unmatched"
          ],
          "courseId": "sql",
          "moduleId": "sql-mod-joins",
          "moduleTitle": "Relational Joins & Subqueries",
          "level": "Intermediate",
          "order": 2,
          "duration": "16 min",
          "difficulty": "Intermediate",
          "prerequisites": [
            "SQL INNER JOIN: Matching Rows Across Tables"
          ],
          "objectives": [
            "Understand how OUTER joins preserve non-matching records",
            "Master LEFT JOIN for including all records from the primary driving table",
            "Use RIGHT JOIN and understand why LEFT JOIN is standard industry convention",
            "Utilize FULL OUTER JOIN for bidirectional data reconciliation",
            "Find orphan records and missing relations using WHERE joined_table.id IS NULL"
          ],
          "explanation": "While an INNER JOIN drops records that lack a matching key, an OUTER JOIN preserves rows from one or both tables even when no match exists. A LEFT OUTER JOIN returns all records from the left table; if no matching row exists in the right table, columns from the right table are populated with NULL. A RIGHT JOIN preserves all records from the right table. A FULL OUTER JOIN preserves all records from both tables, filling with NULL wherever a relationship is absent. Using LEFT JOIN ... WHERE right.id IS NULL is the canonical pattern for identifying unmatched or orphan records.",
          "intuition": "Imagine taking roll call in a classroom. If you use an INNER JOIN with the homework submission log, only students who turned in homework appear. But with a LEFT JOIN on the student roster, EVERY student appears: those who turned in homework have their grade shown, while those who didn't show NULL.",
          "syntax": "-- LEFT JOIN preserving all records from table_a\nSELECT a.*, b.*\nFROM table_a AS a\nLEFT JOIN table_b AS b \n    ON a.id = b.a_id;\n\n-- Anti-join: Finding records in A that have NO match in B\nSELECT a.*\nFROM table_a AS a\nLEFT JOIN table_b AS b \n    ON a.id = b.a_id\nWHERE b.a_id IS NULL;",
          "codeExample": {
            "title": "Finding Customers Without Orders & Handling NULLs with COALESCE",
            "code": "-- List all registered customers with their order count, including zero-order customers\nSELECT \n    c.customer_id,\n    c.name AS customer_name,\n    c.email,\n    COUNT(o.order_id) AS total_orders,\n    COALESCE(SUM(o.total_amount), 0.00) AS total_spent\nFROM customers AS c\nLEFT JOIN orders AS o \n    ON c.customer_id = o.customer_id\nGROUP BY c.customer_id, c.name, c.email\nORDER BY total_orders ASC;\n\n-- Find completely inactive customers who have never made a purchase (Anti-Join)\nSELECT \n    c.customer_id,\n    c.name,\n    c.registered_at\nFROM customers AS c\nLEFT JOIN orders AS o \n    ON c.customer_id = o.customer_id\nWHERE o.order_id IS NULL;",
            "explanation": "Demonstrates LEFT JOIN with COUNT and COALESCE to handle zero-count records, followed by the anti-join pattern using IS NULL."
          },
          "output": "customer_id | customer_name | email            | total_orders | total_spent\n------------+---------------+------------------+--------------+------------\n205         | Sarah Connor  | sconnor@sky.net  | 0            | 0.00\n310         | John Doe      | jdoe@domain.com  | 1            | 49.99\n402         | Alice Chen    | achen@corp.io    | 5            | 840.50\n\n-- Inactive Customers Query Output:\ncustomer_id | name         | registered_at\n------------+--------------+--------------------\n205         | Sarah Connor | 2024-11-03 09:20:00",
          "howItWorks": [
            "The database reads rows from the left table (customers).",
            "For each left row, it looks for matching rows in the right table (orders) matching the ON predicate.",
            "If one or more matches exist, it outputs the combined rows.",
            "If no match exists, it outputs the left row combined with synthetic NULL attributes for all right table columns.",
            "Downstream WHERE conditions filter the result (e.g. WHERE o.order_id IS NULL filters down strictly to non-matching rows)."
          ],
          "practicalUse": "Generating customer activity audits, identifying products that have never been purchased, and detecting orphan database records.",
          "commonMistakes": [
            "Accidentally converting a LEFT JOIN into an INNER JOIN by placing a filter on the right table in the WHERE clause (e.g. WHERE o.status = 'COMPLETED').",
            "Writing COUNT(*) instead of COUNT(o.order_id) with a LEFT JOIN. COUNT(*) counts the preserved left row, returning 1 instead of 0 for customers with no orders."
          ],
          "bestPractices": [
            "Standardize on LEFT JOIN rather than mixing LEFT and RIGHT JOINs in the same query to keep data flow readable from top to bottom.",
            "Always use COALESCE(column, fallback_value) when doing arithmetic on columns from the optional side of an outer join."
          ],
          "interviewTips": "Interviewers love testing filter placement: Explain the difference between LEFT JOIN b ON a.id = b.a_id AND b.active = TRUE versus LEFT JOIN b ON a.id = b.a_id WHERE b.active = TRUE.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "SQL Outer Joins",
          "codingTopic": "sql",
          "quickCheck": [
            {
              "question": "How do you find all records in table 'customers' that have no matching record in table 'orders'?",
              "options": [
                "Use a LEFT JOIN customers to orders and filter with 'WHERE orders.customer_id IS NULL'",
                "Use an INNER JOIN with 'WHERE orders.customer_id = 0'",
                "Use a RIGHT JOIN and filter with 'WHERE customers.customer_id IS NOT NULL'",
                "Use a FULL JOIN with 'WHERE customers.id = orders.id'"
              ],
              "answer": "Use a LEFT JOIN customers to orders and filter with 'WHERE orders.customer_id IS NULL'",
              "explanation": "A LEFT JOIN preserves all customers, filling order columns with NULL when no order exists. Filtering for IS NULL isolates rows without matches."
            }
          ],
          "relatedTopics": [
            "SQL INNER JOIN: Matching Rows Across Tables",
            "SQL Subqueries & Common Table Expressions (WITH / CTE)"
          ]
        },
        {
          "id": "sql-subqueries-ctes",
          "title": "SQL Subqueries & Common Table Expressions (WITH / CTE)",
          "slug": "sql-subqueries-ctes",
          "aliases": [
            "sql-subqueries-ctes",
            "subqueries",
            "ctes",
            "with-clause"
          ],
          "keywords": [
            "subquery",
            "CTE",
            "WITH",
            "Common Table Expression",
            "nested query",
            "correlated subquery",
            "EXISTS"
          ],
          "courseId": "sql",
          "moduleId": "sql-mod-joins",
          "moduleTitle": "Relational Joins & Subqueries",
          "level": "Intermediate",
          "order": 3,
          "duration": "20 min",
          "difficulty": "Intermediate",
          "prerequisites": [
            "SQL LEFT, RIGHT & FULL OUTER JOINs"
          ],
          "objectives": [
            "Construct scalar, column-list, and table-derived subqueries",
            "Understand correlated subqueries and the performance implications of per-row evaluation",
            "Utilize the EXISTS and NOT EXISTS operators for efficient membership testing",
            "Refactor deep nested subqueries into readable Common Table Expressions (WITH clauses)",
            "Chain multiple CTEs for complex, modular analytical pipelines"
          ],
          "explanation": "A subquery is a SQL query nested inside an outer SELECT, INSERT, UPDATE, or DELETE statement. Subqueries can return a single scalar value, a single column of values (used with IN or ANY), or an entire derived table inside a FROM clause. A correlated subquery references columns from the outer query, evaluating once per outer row. A Common Table Expression (CTE), defined using the WITH keyword, creates a named temporary result set that exists strictly during query execution, dramatically improving readability and maintainability.",
          "intuition": "Think of a nested subquery like solving an algebraic equation with nested parentheses. A CTE is like defining named variables step by step before using them.",
          "syntax": "-- Common Table Expression (WITH syntax)\nWITH regional_sales AS (\n    SELECT region, SUM(amount) AS total_sales\n    FROM sales\n    GROUP BY region\n),\ntop_regions AS (\n    SELECT region\n    FROM regional_sales\n    WHERE total_sales > 100000\n)\nSELECT * FROM top_regions;",
          "codeExample": {
            "title": "Finding Above-Average Earners Using CTEs vs Scalar Subquery",
            "code": "-- Method 1: Scalar Subquery in WHERE\nSELECT employee_id, first_name, salary\nFROM employees\nWHERE salary > (SELECT AVG(salary) FROM employees);\n\n-- Method 2: Multi-step CTE analytical pipeline\nWITH DepartmentPayroll AS (\n    SELECT \n        department,\n        AVG(salary) AS dept_avg_salary,\n        COUNT(*) AS dept_size\n    FROM employees\n    GROUP BY department\n),\nHighCostDepartments AS (\n    SELECT department\n    FROM DepartmentPayroll\n    WHERE dept_avg_salary > 85000\n)\nSELECT \n    e.employee_id,\n    e.first_name,\n    e.last_name,\n    e.department,\n    e.salary,\n    ROUND(dp.dept_avg_salary, 2) AS dept_average\nFROM employees AS e\nINNER JOIN HighCostDepartments AS hcd \n    ON e.department = hcd.department\nINNER JOIN DepartmentPayroll AS dp \n    ON e.department = dp.department\nORDER BY e.salary DESC;",
            "explanation": "Demonstrates modular CTE chaining to compute department statistics and join back to employee records."
          },
          "output": "employee_id | first_name | last_name | department  | salary | dept_average\n------------+------------+-----------+-------------+--------+-------------\n103         | Priya      | Sharma    | Engineering | 105000 | 98500.00\n101         | Alice      | Chen      | Engineering | 95000  | 98500.00\n105         | Elena      | Rostova   | Product     | 102000 | 92000.00\n(3 rows)",
          "howItWorks": [
            "The SQL engine initializes the CTE definitions.",
            "In modern database engines, CTEs are inlined by the optimizer unless explicitly marked MATERIALIZED.",
            "Downstream CTEs and main queries can reference prior CTE expressions as if they were pre-existing tables.",
            "Temporary internal data structures are discarded as soon as query execution completes."
          ],
          "practicalUse": "Multi-tier business analytics, calculating cohort retention metrics, and structuring complex ETL reporting queries.",
          "commonMistakes": [
            "Writing correlated subqueries inside the SELECT projection list across millions of rows, triggering O(N) subquery executions and severe CPU saturation. Use a JOIN with an aggregated CTE instead.",
            "Assuming CTEs create persistent temporary tables. CTEs only exist for the lifecycle of the single execution statement."
          ],
          "bestPractices": [
            "Prefer CTEs over deeply nested subqueries to improve code readability and team reviewability.",
            "Use WHERE EXISTS (SELECT 1 FROM ...) rather than WHERE col IN (SELECT col FROM ...) when testing existence against large datasets."
          ],
          "interviewTips": "Interviewers frequently ask about Recursive CTEs (WITH RECURSIVE) for traversing organizational hierarchies or tree structures.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "SQL Subqueries & CTEs",
          "codingTopic": "sql",
          "quickCheck": [
            {
              "question": "What is the primary architectural advantage of using Common Table Expressions (WITH clauses) over nested subqueries?",
              "options": [
                "They dramatically improve query readability, modularity, and can be referenced multiple times within the same statement",
                "They permanently store results in database table storage for future sessions",
                "They automatically create physical B-tree indexes on disk",
                "They bypass database permission checks"
              ],
              "answer": "They dramatically improve query readability, modularity, and can be referenced multiple times within the same statement",
              "explanation": "CTEs break down complex SQL logic into named, readable, modular steps that can be referenced repeatedly within the query."
            }
          ],
          "relatedTopics": [
            "SQL LEFT, RIGHT & FULL OUTER JOINs",
            "SQL INSERT, UPDATE & DELETE Data Modification"
          ]
        }
      ]
    },
    {
      "id": "sql-mod-dml-ddl",
      "number": 3,
      "level": "Intermediate",
      "title": "Data Modification & Schema Design",
      "description": "Inserting, updating, and deleting table data, defining schemas with DDL, data types, constraints, and referential integrity.",
      "lessons": [
        {
          "id": "sql-insert-update-delete",
          "title": "SQL INSERT, UPDATE & DELETE Data Modification",
          "slug": "sql-insert-update-delete",
          "aliases": [
            "sql-insert-update-delete",
            "insert",
            "update",
            "delete",
            "dml"
          ],
          "keywords": [
            "INSERT",
            "UPDATE",
            "DELETE",
            "TRUNCATE",
            "DML",
            "RETURNING",
            "modification"
          ],
          "courseId": "sql",
          "moduleId": "sql-mod-dml-ddl",
          "moduleTitle": "Data Modification & Schema Design",
          "level": "Intermediate",
          "order": 1,
          "duration": "16 min",
          "difficulty": "Intermediate",
          "prerequisites": [
            "SQL Subqueries & Common Table Expressions (WITH / CTE)"
          ],
          "objectives": [
            "Insert single and batch records using INSERT INTO",
            "Modify existing rows safely using UPDATE with conditional WHERE clauses",
            "Remove records using DELETE versus TRUNCATE",
            "Capture modified or generated values using the RETURNING clause"
          ],
          "explanation": "Data Manipulation Language (DML) governs writing, mutating, and removing records. The INSERT statement appends new tuples, supporting single-row values or multi-row batch inserts. The UPDATE statement modifies specific column values across existing rows matching a WHERE clause. The DELETE statement removes rows matching a predicate. In contrast, TRUNCATE is a DDL command that deallocates all table data pages instantaneously, bypassing row-level delete triggers and transaction logging overhead.",
          "intuition": "If SELECT is reading a book, INSERT is writing a new chapter, UPDATE is editing typos with a pencil, DELETE is erasing specific paragraphs, and TRUNCATE is ripping out all the pages leaving only the empty book cover.",
          "syntax": "-- Insert single and batch rows\nINSERT INTO table_name (col1, col2) \nVALUES ('val1', 100), ('val2', 200);\n\n-- Update existing records\nUPDATE table_name \nSET col1 = 'new_val', col2 = col2 + 10\nWHERE id = 5;\n\n-- Delete specific records\nDELETE FROM table_name \nWHERE status = 'OBSOLETE';",
          "codeExample": {
            "title": "Production Data Modification with RETURNING & Safe Updates",
            "code": "-- 1. Multi-row batch insertion with RETURNING clause\nINSERT INTO products (product_name, category, price, stock_quantity)\nVALUES \n    ('Ergonomic Chair', 'Furniture', 299.99, 45),\n    ('Standing Desk 60in', 'Furniture', 499.00, 20),\n    ('Monitor Arm Dual', 'Accessories', 79.50, 80)\nRETURNING product_id, product_name, price;\n\n-- 2. Safe targeted price update for a specific category\nUPDATE products\nSET \n    price = ROUND(price * 0.90, 2),\n    updated_at = CURRENT_TIMESTAMP\nWHERE category = 'Furniture' AND stock_quantity > 30;\n\n-- 3. Targeted deletion of discontinued zero-stock products\nDELETE FROM products\nWHERE category = 'Accessories' AND stock_quantity = 0\nRETURNING product_id, product_name;",
            "explanation": "Demonstrates batch insertion, price updating with arithmetic, and safe deletion with RETURNING."
          },
          "output": "product_id | product_name       | price\n-----------+--------------------+-------\n501        | Ergonomic Chair    | 299.99\n502        | Standing Desk 60in | 499.00\n503        | Monitor Arm Dual   | 79.50\n(3 rows inserted)\n\nUPDATE 1 (Ergonomic Chair discounted)\nDELETE 0 (No accessories matched deletion criteria)",
          "howItWorks": [
            "The database engine verifies column data types, NULL constraints, and foreign key rules.",
            "Row modifications are written to the Write-Ahead Log (WAL) to ensure durability before memory pages are altered.",
            "Unique and primary key index trees (B-Trees) are updated with the new record pointers.",
            "For UPDATE and DELETE, the storage engine acquires row-level exclusive locks to prevent concurrent race conditions.",
            "Affected row counts and RETURNING columns are transmitted back to the calling client."
          ],
          "practicalUse": "Processing user account registrations, updating inventory stock on checkout, and archiving soft-deleted customer profiles.",
          "commonMistakes": [
            "Executing UPDATE users SET status = 'INACTIVE'; without a WHERE clause, updating every single row in the database.",
            "Using DELETE instead of TRUNCATE when wiping large staging tables containing millions of rows, causing transaction log bloat."
          ],
          "bestPractices": [
            "Always execute a SELECT with the exact same WHERE condition prior to executing an UPDATE or DELETE to inspect affected rows.",
            "Wrap critical multi-statement updates inside a transaction (BEGIN ... COMMIT) to ensure atomicity."
          ],
          "interviewTips": "Interviewers frequently ask: 'What is the difference between DELETE and TRUNCATE?' Memorize: DELETE is DML (row-by-row, fires triggers, supports WHERE, logs every row). TRUNCATE is DDL (deallocates pages, no WHERE, resets sequences, much faster).",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "SQL Data Modification",
          "codingTopic": "sql",
          "quickCheck": [
            {
              "question": "What is the critical difference between DELETE and TRUNCATE in SQL?",
              "options": [
                "TRUNCATE is a DDL command that deallocates data pages quickly without row triggers, while DELETE is a DML command that logs row-by-row deletion and supports WHERE",
                "DELETE permanently removes the table schema, while TRUNCATE preserves the schema",
                "TRUNCATE can be filtered with a WHERE clause, while DELETE cannot",
                "DELETE is faster than TRUNCATE on tables with millions of records"
              ],
              "answer": "TRUNCATE is a DDL command that deallocates data pages quickly without row triggers, while DELETE is a DML command that logs row-by-row deletion and supports WHERE",
              "explanation": "TRUNCATE operates at the storage page level (DDL), making it vastly faster than row-by-row logged DELETE (DML)."
            }
          ],
          "relatedTopics": [
            "SQL Subqueries & Common Table Expressions (WITH / CTE)",
            "SQL CREATE TABLE, Data Types & Column Constraints"
          ]
        },
        {
          "id": "sql-create-table-constraints",
          "title": "SQL CREATE TABLE, Data Types & Column Constraints",
          "slug": "sql-create-table-constraints",
          "aliases": [
            "constraints",
            "create-table",
            "data-types",
            "ddl",
            "schema-ddl",
            "sql-create-table-constraints",
            "sql-schema-ddl"
          ],
          "keywords": [
            "CREATE TABLE",
            "VARCHAR",
            "INTEGER",
            "NUMERIC",
            "BOOLEAN",
            "TIMESTAMP",
            "NOT NULL",
            "UNIQUE",
            "CHECK",
            "DEFAULT",
            "DDL"
          ],
          "courseId": "sql",
          "moduleId": "sql-mod-dml-ddl",
          "moduleTitle": "Data Modification & Schema Design",
          "level": "Intermediate",
          "order": 2,
          "duration": "18 min",
          "difficulty": "Intermediate",
          "prerequisites": [
            "SQL INSERT, UPDATE & DELETE Data Modification"
          ],
          "objectives": [
            "Design production-grade tables using the CREATE TABLE statement",
            "Choose appropriate SQL data types: integers, exact decimals, variable strings, and timestamps",
            "Enforce business rules using column constraints: NOT NULL, UNIQUE, CHECK, and DEFAULT",
            "Alter existing table schemas using ALTER TABLE and DROP TABLE commands"
          ],
          "explanation": "Data Definition Language (DDL) creates and modifies database structures. The CREATE TABLE statement defines the physical schema of a relation, specifying each column's name, primitive data type, and integrity constraints. Selecting appropriate data types (e.g. NUMERIC/DECIMAL instead of floating point FLOAT for financial data, TIMESTAMPTZ for time zones) ensures precision and prevents corruption. Column constraints act as database-enforced gatekeepers: NOT NULL prohibits missing data, UNIQUE ensures values never repeat, CHECK validates custom expressions, and DEFAULT provides fallbacks.",
          "intuition": "Think of CREATE TABLE as drawing the blueprint for a factory assembly line. Constraints are physical inspection sensors: if a widget has negative weight or lacks a serial number, the sensor rejects it before it enters the warehouse.",
          "syntax": "CREATE TABLE table_name (\n    column1 data_type PRIMARY KEY,\n    column2 data_type NOT NULL,\n    column3 data_type UNIQUE,\n    column4 data_type DEFAULT default_val,\n    CONSTRAINT check_rule CHECK (column4 > 0)\n);",
          "codeExample": {
            "title": "Defining an E-Commerce Products Table with Constraints",
            "code": "-- Production table definition with strict data integrity rules\nCREATE TABLE products (\n    product_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n    sku VARCHAR(50) NOT NULL UNIQUE,\n    product_name VARCHAR(255) NOT NULL,\n    description TEXT,\n    price NUMERIC(10, 2) NOT NULL,\n    cost_price NUMERIC(10, 2),\n    stock_quantity INTEGER NOT NULL DEFAULT 0,\n    is_active BOOLEAN NOT NULL DEFAULT TRUE,\n    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,\n    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,\n    \n    -- Table-level integrity constraints\n    CONSTRAINT chk_positive_price CHECK (price >= 0.00),\n    CONSTRAINT chk_valid_stock CHECK (stock_quantity >= 0),\n    CONSTRAINT chk_cost_less_than_price CHECK (cost_price IS NULL OR cost_price <= price)\n);",
            "explanation": "Utilizes identity keys, exact numeric precision for prices, default timestamps, and compound CHECK constraints."
          },
          "output": "CREATE TABLE\n-- Table successfully created with 3 table-level constraints and 2 unique/primary indexes.",
          "howItWorks": [
            "The database engine allocates schema metadata in the system catalog.",
            "The engine creates underlying heap storage files for record storage.",
            "UNIQUE and PRIMARY KEY constraints automatically provision corresponding unique B-Tree indexes on disk.",
            "Every future INSERT and UPDATE evaluates all CHECK constraints; any violation aborts the transaction with an error."
          ],
          "practicalUse": "Modeling user profiles, product catalogs, financial ledgers, and transaction audit trails.",
          "commonMistakes": [
            "Using FLOAT or DOUBLE for monetary amounts. Floating-point numbers introduce binary rounding errors; always use NUMERIC or DECIMAL for currency.",
            "Storing timestamps without time zone information (TIMESTAMP vs TIMESTAMPTZ), creating ambiguity across daylight savings and global servers."
          ],
          "bestPractices": [
            "Always mark foreign keys and non-optional attributes as NOT NULL to eliminate accidental NULL states.",
            "Enforce critical data validation at the database constraint level in addition to application-level validation."
          ],
          "interviewTips": "Explain why financial applications always use DECIMAL(10, 2) / NUMERIC instead of FLOAT: DECIMAL uses base-10 fixed-point arithmetic stored as exact digits, eliminating precision drift.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "SQL Schema Design",
          "codingTopic": "sql",
          "quickCheck": [
            {
              "question": "Which SQL data type should ALWAYS be used to store monetary and financial currency values?",
              "options": [
                "NUMERIC or DECIMAL",
                "FLOAT",
                "REAL",
                "DOUBLE PRECISION"
              ],
              "answer": "NUMERIC or DECIMAL",
              "explanation": "NUMERIC/DECIMAL provides exact precision fixed-point storage, preventing floating-point rounding errors in currency."
            }
          ],
          "relatedTopics": [
            "SQL INSERT, UPDATE & DELETE Data Modification",
            "SQL Primary Keys, Foreign Keys & Referential Integrity"
          ]
        },
        {
          "id": "sql-primary-foreign-keys",
          "title": "SQL Primary Keys, Foreign Keys & Referential Integrity",
          "slug": "sql-primary-foreign-keys",
          "aliases": [
            "sql-primary-foreign-keys",
            "primary-key",
            "foreign-key",
            "referential-integrity",
            "cascade"
          ],
          "keywords": [
            "PRIMARY KEY",
            "FOREIGN KEY",
            "REFERENCES",
            "CASCADE",
            "RESTRICT",
            "SET NULL",
            "integrity",
            "relationships"
          ],
          "courseId": "sql",
          "moduleId": "sql-mod-dml-ddl",
          "moduleTitle": "Data Modification & Schema Design",
          "level": "Intermediate",
          "order": 3,
          "duration": "18 min",
          "difficulty": "Intermediate",
          "prerequisites": [
            "SQL CREATE TABLE, Data Types & Column Constraints"
          ],
          "objectives": [
            "Distinguish surrogate keys from natural keys",
            "Establish one-to-one, one-to-many, and many-to-many table relationships",
            "Enforce referential integrity using FOREIGN KEY ... REFERENCES",
            "Configure deletion and update behaviors: ON DELETE CASCADE, RESTRICT, and SET NULL"
          ],
          "explanation": "Relational integrity is the cornerstone of database consistency. A PRIMARY KEY uniquely identifies each record in a table; primary keys cannot contain NULL values and automatically create an underlying unique index. A FOREIGN KEY is a column in a child table that references a PRIMARY KEY in a parent table. Referential integrity guarantees that a foreign key value must match an existing primary key value in the parent table. The ON DELETE clause defines behavior when a parent row is deleted: CASCADE automatically deletes dependent child rows, RESTRICT prevents deletion if child rows exist, and SET NULL updates child foreign keys to NULL.",
          "intuition": "Think of a student ID as the Primary Key. An emergency contact record has a foreign key pointing to the student ID. You cannot register an emergency contact for a student ID that does not exist. If the student graduates and their record is removed with CASCADE, their emergency contacts are cleaned up automatically.",
          "syntax": "-- Defining Foreign Key with Referential Actions\nCREATE TABLE child_table (\n    child_id BIGINT PRIMARY KEY,\n    parent_id BIGINT NOT NULL,\n    CONSTRAINT fk_parent \n        FOREIGN KEY (parent_id) \n        REFERENCES parent_table(parent_id)\n        ON DELETE CASCADE\n        ON UPDATE RESTRICT\n);",
          "codeExample": {
            "title": "Establishing One-to-Many & Many-to-Many Relationships",
            "code": "-- 1. Parent Table: Users / Customers\nCREATE TABLE users (\n    user_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n    email VARCHAR(255) NOT NULL UNIQUE,\n    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP\n);\n\n-- 2. Child Table: Orders (One-to-Many: 1 User -> Many Orders)\nCREATE TABLE orders (\n    order_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n    user_id BIGINT NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT,\n    total_amount NUMERIC(10, 2) NOT NULL,\n    order_status VARCHAR(50) NOT NULL DEFAULT 'PENDING'\n);\n\n-- 3. Junction / Join Table (Many-to-Many: Orders <-> Products)\nCREATE TABLE order_items (\n    order_id BIGINT NOT NULL REFERENCES orders(order_id) ON DELETE CASCADE,\n    product_id BIGINT NOT NULL REFERENCES products(product_id) ON DELETE RESTRICT,\n    quantity INTEGER NOT NULL CHECK (quantity > 0),\n    unit_price NUMERIC(10, 2) NOT NULL,\n    PRIMARY KEY (order_id, product_id)\n);",
            "explanation": "Illustrates one-to-many relationship with RESTRICT safety, and many-to-many junction table with composite primary key and CASCADE deletion."
          },
          "output": "CREATE TABLE users\nCREATE TABLE orders\nCREATE TABLE order_items\n-- Foreign keys registered and composite primary key created on order_items(order_id, product_id).",
          "howItWorks": [
            "When an INSERT occurs on orders, the database verifies that user_id exists in users by performing an index lookup.",
            "If the parent user does not exist, the insert fails with a Foreign Key Violation error.",
            "When a user deletion is attempted: since ON DELETE RESTRICT is specified, the engine blocks deletion if active orders exist.",
            "On order_items, deleting an order cascades to remove all associated line items automatically."
          ],
          "practicalUse": "Designing relational schemas for e-commerce, banking, social networks, and role-based access control.",
          "commonMistakes": [
            "Forgetting that foreign key columns are NOT automatically indexed by relational databases. Unindexed foreign keys cause slow joins and full table locks during parent updates.",
            "Using ON DELETE CASCADE recklessly on critical financial records, accidentally wiping audit histories."
          ],
          "bestPractices": [
            "Always create explicit B-tree indexes on foreign key columns (CREATE INDEX idx_orders_user_id ON orders(user_id);).",
            "Use surrogate keys (BIGINT or UUID) as primary keys, while maintaining unique constraints on natural business keys like email."
          ],
          "interviewTips": "Interviewers frequently ask about composite primary keys and many-to-many relationships: Explain how a junction table resolves many-to-many cardinality.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "SQL Referential Integrity",
          "codingTopic": "sql",
          "quickCheck": [
            {
              "question": "What behavior occurs when a parent row is deleted if its foreign key constraint is configured with 'ON DELETE RESTRICT'?",
              "options": [
                "The database blocks the deletion of the parent row and throws an error if child records exist",
                "The database deletes the parent and silently deletes all matching child rows",
                "The child records have their foreign key column values updated to NULL",
                "The parent record is archived into a temporary table"
              ],
              "answer": "The database blocks the deletion of the parent row and throws an error if child records exist",
              "explanation": "ON DELETE RESTRICT rejects the deletion of a parent record as long as referencing child rows exist."
            }
          ],
          "relatedTopics": [
            "SQL CREATE TABLE, Data Types & Column Constraints",
            "SQL Indexes, B-Trees & Query Optimization (EXPLAIN)"
          ]
        }
      ]
    },
    {
      "id": "sql-mod-performance",
      "number": 4,
      "level": "Advanced",
      "title": "Advanced Performance & Transactions",
      "description": "Database indexing, B-Trees, EXPLAIN query plans, ACID transaction concurrency, isolation levels, and capstone analytics design.",
      "lessons": [
        {
          "id": "sql-indexes-performance",
          "title": "SQL Indexes, B-Trees & Query Optimization (EXPLAIN)",
          "slug": "sql-indexes-performance",
          "aliases": [
            "sql-indexes-performance",
            "indexes",
            "b-tree",
            "explain-analyze",
            "query-optimization"
          ],
          "keywords": [
            "index",
            "CREATE INDEX",
            "B-Tree",
            "EXPLAIN",
            "ANALYZE",
            "Sequential Scan",
            "Index Scan",
            "performance"
          ],
          "courseId": "sql",
          "moduleId": "sql-mod-performance",
          "moduleTitle": "Advanced Performance & Transactions",
          "level": "Advanced",
          "order": 1,
          "duration": "22 min",
          "difficulty": "Advanced",
          "prerequisites": [
            "SQL Primary Keys, Foreign Keys & Referential Integrity"
          ],
          "objectives": [
            "Understand how B-Tree index data structures accelerate data retrieval from O(N) to O(log N)",
            "Create single-column, composite, and partial indexes",
            "Understand the write penalty and disk overhead associated with secondary indexes",
            "Read and interpret EXPLAIN ANALYZE execution plans to identify bottlenecks",
            "Distinguish Sequential Scan, Index Scan, Index Only Scan, and Bitmap Heap Scan"
          ],
          "explanation": "Without indexes, a database must execute a Sequential Scan, reading every data block on disk from start to finish\u2014an O(N) operation. A B-Tree index maintains a sorted, self-balancing search tree on disk that maps column values to physical row pointers, reducing lookups to O(log N). However, indexes are not free: every INSERT, UPDATE, and DELETE must maintain every index, consuming disk I/O and memory. To inspect how the query planner executes a statement, use EXPLAIN ANALYZE, which displays the physical plan, cost estimates, and actual execution timings.",
          "intuition": "Imagine finding a topic in an 800-page textbook. Without an index, you must read all 800 pages front to back. With a textbook index at the back, you search alphabetically in seconds, find the exact page number, and flip directly to the answer.",
          "syntax": "-- Creating standard and composite B-tree indexes\nCREATE INDEX idx_users_email ON users(email);\nCREATE INDEX idx_orders_user_status ON orders(user_id, order_status);\n\n-- Inspecting the physical query execution plan\nEXPLAIN ANALYZE\nSELECT * FROM orders \nWHERE user_id = 1042 AND order_status = 'SHIPPED';",
          "codeExample": {
            "title": "Creating Composite Indexes & Diagnosing with EXPLAIN ANALYZE",
            "code": "-- 1. Querying 1,000,000 orders before indexing\nEXPLAIN ANALYZE\nSELECT order_id, total_amount \nFROM orders \nWHERE customer_id = 4520 AND order_status = 'COMPLETED';\n\n-- 2. Create optimized composite index matching query filter\nCREATE INDEX idx_orders_customer_status \nON orders (customer_id, order_status) \nINCLUDE (total_amount);\n\n-- 3. Re-run execution plan after index creation\nEXPLAIN ANALYZE\nSELECT order_id, total_amount \nFROM orders \nWHERE customer_id = 4520 AND order_status = 'COMPLETED';",
            "explanation": "Demonstrates dramatic latency reduction by replacing a Seq Scan with a covering Index Only Scan."
          },
          "output": "Index Only Scan using idx_orders_customer_status on orders  (cost=0.42..8.45 rows=12 width=16) (actual time=0.041..0.048 ms rows=12 loops=1)\n  Index Cond: ((customer_id = 4520) AND (order_status = 'COMPLETED'::text))\n  Heap Fetches: 0\nPlanning Time: 0.122 ms\nExecution Time: 0.068 ms",
          "howItWorks": [
            "The query planner evaluates available indexes against the WHERE, JOIN, and ORDER BY clauses.",
            "If an index covers the search key with high selectivity, the engine executes an Index Scan.",
            "The engine navigates B-tree root, branch, and leaf pages in O(log N) operations to retrieve tuple pointers.",
            "In an Index Only Scan, all requested columns reside directly in the index leaf pages, skipping heap table lookups entirely.",
            "Execution times drop from tens of milliseconds to microseconds."
          ],
          "practicalUse": "Scaling high-traffic APIs, optimizing checkout search, and preventing database CPU spikes under production load.",
          "commonMistakes": [
            "Applying functions or type casts to indexed columns in WHERE (e.g. WHERE LOWER(email) = 'test@example.com'), preventing standard B-trees from using their index.",
            "Over-indexing tables with dozens of unused indexes, causing write performance to crawl during high-volume batch inserts."
          ],
          "bestPractices": [
            "Follow the Left-to-Right principle for composite indexes: an index on (A, B) accelerates queries on A and (A, B), but not B alone.",
            "Use Partial Indexes (CREATE INDEX ... WHERE is_active = TRUE;) to keep index sizes minimal when queries only target a small subset of rows."
          ],
          "interviewTips": "Interviewers frequently ask: 'What is the difference between an Index Scan and an Index Only Scan?' An Index Scan finds row pointers in the index and then reads the actual data row from the table heap. An Index Only Scan retrieves all needed data directly from the index leaves without touching the table heap.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "SQL Indexing & Optimization",
          "codingTopic": "sql",
          "quickCheck": [
            {
              "question": "Given a composite index on (department_id, hire_date), which of the following queries CANNOT efficiently use the index?",
              "options": [
                "WHERE hire_date = '2025-01-01' (filtering only on the second column)",
                "WHERE department_id = 10 AND hire_date = '2025-01-01'",
                "WHERE department_id = 10",
                "WHERE department_id = 10 ORDER BY hire_date ASC"
              ],
              "answer": "WHERE hire_date = '2025-01-01' (filtering only on the second column)",
              "explanation": "B-Tree composite indexes can only be traversed from left to right starting from the leading column."
            }
          ],
          "relatedTopics": [
            "SQL Primary Keys, Foreign Keys & Referential Integrity",
            "SQL Transactions & ACID Properties (COMMIT / ROLLBACK)"
          ]
        },
        {
          "id": "sql-transactions-acid",
          "title": "SQL Transactions & ACID Properties (COMMIT / ROLLBACK)",
          "slug": "sql-transactions-acid",
          "aliases": [
            "sql-transactions-acid",
            "transactions",
            "acid",
            "commit",
            "rollback",
            "concurrency"
          ],
          "keywords": [
            "transaction",
            "ACID",
            "COMMIT",
            "ROLLBACK",
            "atomicity",
            "consistency",
            "isolation",
            "durability",
            "locking"
          ],
          "courseId": "sql",
          "moduleId": "sql-mod-performance",
          "moduleTitle": "Advanced Performance & Transactions",
          "level": "Advanced",
          "order": 2,
          "duration": "20 min",
          "difficulty": "Advanced",
          "prerequisites": [
            "SQL Indexes, B-Trees & Query Optimization (EXPLAIN)"
          ],
          "objectives": [
            "Master the four pillars of ACID: Atomicity, Consistency, Isolation, and Durability",
            "Manage transaction lifecycles using BEGIN, COMMIT, and ROLLBACK",
            "Understand transaction isolation levels: Read Uncommitted, Read Committed, Repeatable Read, and Serializable",
            "Recognize concurrency anomalies: Dirty Reads, Non-Repeatable Reads, and Phantom Reads",
            "Prevent race conditions and deadlocks in financial and inventory workflows"
          ],
          "explanation": "A database transaction is a logical unit of work consisting of one or more SQL operations that must succeed or fail as a single indivisible unit. Transactions are governed by the ACID principles: Atomicity (all-or-nothing execution), Consistency (database transitions from one valid state to another), Isolation (concurrent transactions execute without interfering), and Durability (committed changes survive crashes). Transactions are demarcated with BEGIN / START TRANSACTION, finalized with COMMIT, or discarded upon error with ROLLBACK.",
          "intuition": "Think of a bank transfer: debiting $100 from Account A and crediting $100 to Account B. If the server loses power after debiting Account A but before crediting Account B, $100 vanishes into thin air! A transaction ensures that if step 2 fails, step 1 is automatically rolled back, leaving Account A untouched.",
          "syntax": "-- Standard transaction pattern\nBEGIN;\n\nUPDATE accounts SET balance = balance - 100 WHERE account_id = 1;\nUPDATE accounts SET balance = balance + 100 WHERE account_id = 2;\n\nCOMMIT;",
          "codeExample": {
            "title": "Atomic Bank Fund Transfer with Balance Verification",
            "code": "-- Execute a protected financial transfer between two bank accounts\nBEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ;\n\n-- Step 1: Lock the source account row for update and deduct balance\nUPDATE bank_accounts\nSET balance = balance - 250.00,\n    updated_at = CURRENT_TIMESTAMP\nWHERE account_id = 101 AND balance >= 250.00;\n\n-- Step 2: Credit destination account\nUPDATE bank_accounts\nSET balance = balance + 250.00,\n    updated_at = CURRENT_TIMESTAMP\nWHERE account_id = 205;\n\n-- Step 3: Record immutable audit ledger entry\nINSERT INTO transfer_audit_log (from_account, to_account, amount, status)\nVALUES (101, 205, 250.00, 'COMPLETED');\n\n-- Finalize and persist all changes atomically\nCOMMIT;",
            "explanation": "Guarantees that balance deduction, credit, and audit logging occur as an atomic unit, protected by row locks and isolation."
          },
          "output": "BEGIN\nUPDATE 1 (Debited Account 101)\nUPDATE 1 (Credited Account 205)\nINSERT 0 1 (Audit log created)\nCOMMIT\n-- All changes durably written to WAL and persisted.",
          "howItWorks": [
            "BEGIN allocates a unique transaction ID (XID) and sets the snapshot isolation view.",
            "Modified rows are locked exclusively to block concurrent conflicting updates.",
            "Modifications are written sequentially to the Write-Ahead Log (WAL) buffer.",
            "When COMMIT is issued, the engine flushes the WAL buffer to non-volatile disk storage (fsync).",
            "Once the WAL write succeeds, the transaction is marked committed and locks are released."
          ],
          "practicalUse": "Banking systems, checkout payment gateways, ticket reservation systems, and inventory reservations.",
          "commonMistakes": [
            "Leaving transactions open indefinitely in application code while waiting for external network HTTP calls, holding row locks.",
            "Ignoring concurrency anomalies: relying on Read Committed isolation when performing balance checks and subsequent updates."
          ],
          "bestPractices": [
            "Keep transactions as short as possible; never make third-party network or payment gateway API calls inside an open database transaction.",
            "Order lock acquisition consistently across queries to prevent deadlocks."
          ],
          "interviewTips": "Interviewers love asking: 'What are the four SQL isolation levels and which anomalies does each prevent?' Memorize: Read Uncommitted, Read Committed, Repeatable Read, Serializable.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "SQL Transactions & ACID",
          "codingTopic": "sql",
          "quickCheck": [
            {
              "question": "What property of ACID guarantees that if any part of a multi-statement transaction fails, all changes are undone?",
              "options": [
                "Atomicity",
                "Consistency",
                "Isolation",
                "Durability"
              ],
              "answer": "Atomicity",
              "explanation": "Atomicity is the 'all-or-nothing' guarantee: either all statements within the transaction succeed, or the entire transaction is rolled back."
            }
          ],
          "relatedTopics": [
            "SQL Indexes, B-Trees & Query Optimization (EXPLAIN)",
            "SQL Capstone: E-Commerce Analytics Schema & Performance Tuning"
          ]
        },
        {
          "id": "sql-capstone-project",
          "title": "SQL Capstone: E-Commerce Analytics Schema & Performance Tuning",
          "slug": "sql-capstone-project",
          "aliases": [
            "sql-capstone-project",
            "sql-project",
            "database-capstone",
            "ecommerce-schema"
          ],
          "keywords": [
            "capstone",
            "schema",
            "project",
            "analytics",
            "normalization",
            "tuning",
            "performance"
          ],
          "courseId": "sql",
          "moduleId": "sql-mod-performance",
          "moduleTitle": "Advanced Performance & Transactions",
          "level": "Advanced",
          "order": 3,
          "duration": "30 min",
          "difficulty": "Advanced",
          "prerequisites": [
            "SQL Transactions & ACID Properties (COMMIT / ROLLBACK)"
          ],
          "objectives": [
            "Design a complete normalized (3NF) relational schema for a multi-tenant e-commerce platform",
            "Implement multi-table analytics queries computing Customer Lifetime Value (LTV) and Monthly Recurring Revenue (MRR)",
            "Design composite B-tree indexes and benchmark with EXPLAIN ANALYZE",
            "Enforce referential integrity and transaction boundaries across checkout workflows"
          ],
          "explanation": "In this hands-on capstone project, you synthesize all previous curriculum pillars to architect a production-grade relational database for an e-commerce platform. You will design normalized tables (Users, Stores, Products, Orders, and OrderItems), implement strict constraints, author high-performance reporting queries using CTEs and window-like aggregations, and optimize execution plans using strategic composite indexes.",
          "intuition": "This capstone is the real-world test: transforming raw business requirements into a rock-solid, production-ready SQL database.",
          "syntax": "-- Multi-step analytics pipeline pattern\nWITH customer_revenue AS (\n    SELECT customer_id, SUM(total_amount) AS ltv\n    FROM orders\n    WHERE status = 'COMPLETED'\n    GROUP BY customer_id\n)\nSELECT * FROM customer_revenue ORDER BY ltv DESC;",
          "codeExample": {
            "title": "Executive Revenue Analytics Query with Multi-Table CTE Pipeline",
            "code": "-- Capstone Analytics: Merchant Performance & Customer Retention Metrics\nWITH MonthlySales AS (\n    SELECT \n        p.merchant_id,\n        DATE_TRUNC('month', o.created_at) AS sales_month,\n        COUNT(DISTINCT o.order_id) AS total_orders,\n        SUM(oi.quantity * oi.unit_price) AS gross_merchandise_value\n    FROM orders AS o\n    INNER JOIN order_items AS oi ON o.order_id = oi.order_id\n    INNER JOIN products AS p ON oi.product_id = p.product_id\n    WHERE o.status = 'COMPLETED'\n    GROUP BY p.merchant_id, DATE_TRUNC('month', o.created_at)\n),\nTopMerchants AS (\n    SELECT \n        merchant_id,\n        SUM(gross_merchandise_value) AS annual_gmv,\n        SUM(total_orders) AS annual_orders\n    FROM MonthlySales\n    GROUP BY merchant_id\n    HAVING SUM(gross_merchandise_value) >= 50000\n)\nSELECT \n    m.merchant_id,\n    m.business_name,\n    tm.annual_orders,\n    tm.annual_gmv,\n    ROUND(tm.annual_gmv / tm.annual_orders, 2) AS average_order_value\nFROM merchants AS m\nINNER JOIN TopMerchants AS tm ON m.merchant_id = tm.merchant_id\nORDER BY tm.annual_gmv DESC;",
            "explanation": "Combines multi-table joins, date truncation, grouped metric calculation, and executive KPI aggregation."
          },
          "output": "merchant_id | business_name      | annual_orders | annual_gmv | average_order_value\n------------+--------------------+---------------+------------+--------------------\n12          | Apex Tech Gear     | 1420          | 285400.00  | 200.99\n07          | Nordic Home Living | 890           | 114500.00  | 128.65\n23          | SoundWave Audio    | 640           | 78900.00   | 123.28\n(3 rows)",
          "howItWorks": [
            "The query scans order and order_item records filtered by the composite index on (status, created_at).",
            "Monthly sales buckets are aggregated in hash tables inside the MonthlySales CTE.",
            "TopMerchants aggregates merchant totals and filters merchants below $50,000 GMV.",
            "The final query joins the aggregated CTE with merchant profiles to present clean business metrics.",
            "Execution finishes in milliseconds due to covering indexes on join keys."
          ],
          "practicalUse": "Powering executive dashboards, calculating merchant payouts, and analyzing customer cohorts in production SaaS applications.",
          "commonMistakes": [
            "Computing analytics metrics directly on live primary transaction tables without read replicas during peak checkout hours.",
            "Failing to account for cancelled, refunded, or pending orders in revenue queries."
          ],
          "bestPractices": [
            "Always filter transactions by explicit terminal success states (o.status = 'COMPLETED') when reporting financial metrics.",
            "Use materialized views or background aggregations for expensive executive reports that do not require second-by-second real-time precision."
          ],
          "interviewTips": "In system design and database interviews, walk the interviewer through your schema design: entities, relationships (1:1, 1:N, N:M), normalization trade-offs, indexing strategy, and how transactions prevent race conditions during checkout.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "SQL Capstone",
          "codingTopic": "sql",
          "quickCheck": [
            {
              "question": "What is the primary reason for using a Common Table Expression (CTE) in complex analytics queries like Customer Lifetime Value?",
              "options": [
                "It breaks down complex multi-stage aggregations into readable, maintainable, modular steps",
                "It forces the database to bypass all security constraints",
                "It permanently stores intermediate tables on disk",
                "It eliminates the need for primary keys"
              ],
              "answer": "It breaks down complex multi-stage aggregations into readable, maintainable, modular steps",
              "explanation": "CTEs allow complex analytical transformations to be composed cleanly as named steps, making query logic transparent and maintainable."
            }
          ],
          "relatedTopics": [
            "SQL Indexes, B-Trees & Query Optimization (EXPLAIN)",
            "SQL Transactions & ACID Properties (COMMIT / ROLLBACK)"
          ]
        }
      ]
    }
  ]
};
