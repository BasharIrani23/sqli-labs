/** Sakila-backed scenarios, examples, explanations, and hints for the four SQLi labs. */
export const CHALLENGE_DETAILS = {
  'error-based': {
    id: 'error-based', number: '01', title: 'In-Band Error-Based SQLi',
    badge: 'Error-Based Reflection', target: 'film.film_id', inputType: 'numeric',
    scenarioDescription: "The film catalogue retrieves a movie with SELECT film_id, title, rental_rate FROM film WHERE film_id = <input>. In Vulnerable Mode, the numeric input is concatenated directly into the query and database errors are reflected. Students can observe how malformed expressions and database-specific error behavior disclose information. This lab uses the original Sakila film table.",
    secureExplanation: "Secure Mode uses a parameterized statement with a %s placeholder. The film ID is supplied separately from the SQL text, so SQL syntax entered into the field is treated as data and cannot alter the query structure.",
    baseQueryTemplate: 'SELECT film_id, title, rental_rate FROM film WHERE film_id = {film_id}',
    secureQueryTemplate: 'SELECT film_id, title, rental_rate FROM film WHERE film_id = %s',
    examples: [
      { id: 'eb-baseline', title: 'Normal Film Lookup', category: 'Baseline', difficulty: 'Beginner', payload: { filmId: '1' }, scenario: 'Retrieve the film with primary key 1.', explanation: 'The numeric ID is used as a normal filter against Sakila film.film_id.', expectedVulnerable: 'Returns film_id, title, and rental_rate for film 1.', expectedSecure: 'Returns the same film using a bound parameter.', tags: ['baseline', 'film'] },
      { id: 'eb-tautology', title: 'Boolean Tautology', category: 'Detection', difficulty: 'Beginner', payload: { filmId: '1 OR 1=1' }, scenario: 'Change the numeric filter into a condition that is always true.', explanation: 'The WHERE clause becomes film_id = 1 OR 1=1, so every film row matches.', expectedVulnerable: 'Returns multiple rows from Sakila film.', expectedSecure: 'The entire input is bound as one value; it does not add an OR condition.', tags: ['tautology', 'film'] },
      { id: 'eb-error', title: 'Trigger a SQL Syntax Error', category: 'Error Reflection', difficulty: 'Beginner', payload: { filmId: '1 AND (' }, scenario: 'Submit an incomplete expression to observe raw database error reflection.', explanation: 'The open parenthesis leaves the SQL statement syntactically incomplete. Vulnerable Mode returns the database error message.', expectedVulnerable: 'A SQL syntax error is reflected in the response.', expectedSecure: 'The input is passed as a parameter and does not become SQL syntax.', tags: ['syntax', 'error'] },
      { id: 'eb-schema', title: 'Enumerate the Current Schema', category: 'Schema Enumeration', difficulty: 'Advanced', payload: { filmId: "1 AND EXTRACTVALUE(1, CONCAT(0x7e, (SELECT DATABASE())))" }, scenario: 'Explore a database-specific error-based extraction payload against the configured MySQL engine.', explanation: 'This classic XPath payload attempts to place the current schema name inside an XPath error. EXTRACTVALUE is version-dependent and may be unavailable in some MySQL releases; use the Live Query and error output to compare behavior.', expectedVulnerable: 'If the server supports the XPath function, the resulting error may contain the schema name sakila. Otherwise, a function-related error is displayed.', expectedSecure: 'The payload is treated as a film_id value and is not executed as SQL.', tags: ['schema', 'xpath', 'version-dependent'] },
    ],
    hints: [
      'Start with film ID 1 to see the normal result and the three selected columns.',
      'The ID is placed in a numeric SQL context without surrounding quotes.',
      'Try 1 OR 1=1 to observe how a tautology changes the result set.',
      'Try an incomplete expression such as 1 AND ( to trigger an error in Vulnerable Mode.',
      'Repeat each payload in Secure Mode and compare the parameterized query.'
    ]
  },
  'union-based': {
    id: 'union-based', number: '02', title: 'UNION-Based SQL Injection',
    badge: 'Result Set Extension', target: 'film.title', inputType: 'text search',
    scenarioDescription: "The film catalogue searches Sakila's film table using SELECT film_id, title, rental_rate FROM film WHERE title LIKE '%<search>%'. Vulnerable Mode inserts the search text directly into the LIKE expression. A UNION SELECT with three compatible columns can append records from other existing Sakila tables, such as customer.",
    secureExplanation: "Secure Mode binds the wildcard search value as a parameter. Quotes, comments, and UNION keywords remain literal search text and cannot append another SELECT statement.",
    baseQueryTemplate: "SELECT film_id, title, rental_rate FROM film WHERE title LIKE '%{search}%'",
    secureQueryTemplate: "SELECT film_id, title, rental_rate FROM film WHERE title LIKE %s  -- params: ('%{search}%',)",
    examples: [
      { id: 'ub-baseline', title: 'Search for a Film', category: 'Baseline', difficulty: 'Beginner', payload: { search: 'ACADEMY' }, scenario: 'Search the film catalogue for titles containing ACADEMY.', explanation: 'The LIKE expression returns matching rows from Sakila film.', expectedVulnerable: 'Matching film rows are displayed.', expectedSecure: 'The same search is executed safely with a bound parameter.', tags: ['baseline', 'film'] },
      { id: 'ub-columns', title: 'Confirm the Selected Column Count', category: 'Column Discovery', difficulty: 'Intermediate', payload: { search: "' ORDER BY 3-- -" }, scenario: 'Use ORDER BY to confirm how many columns the original SELECT returns.', explanation: 'ORDER BY 3 is valid because the application selects film_id, title, and rental_rate. ORDER BY 4 should produce an unknown-column error.', expectedVulnerable: 'ORDER BY 3 executes; ORDER BY 4 produces an error.', expectedSecure: 'The ORDER BY text is treated as part of the literal search term.', tags: ['order-by', 'columns'] },
      { id: 'ub-union-customer', title: 'Read Customer Records with UNION', category: 'Data Extraction', difficulty: 'Advanced', payload: { search: "' UNION SELECT customer_id, CONCAT(first_name, ' ', last_name), email FROM customer-- -" }, scenario: 'Append customer records to the film search result set using Sakila customer data.', explanation: 'The UNION query returns three columns: customer_id, a concatenated customer name, and email. The output columns align with the film query result shape.', expectedVulnerable: 'Customer IDs, names, and email addresses appear alongside film rows.', expectedSecure: 'The payload is searched as literal text and does not execute the UNION.', tags: ['union', 'customer', 'data-extraction'] },
      { id: 'ub-information-schema', title: 'Enumerate Sakila Tables', category: 'Schema Enumeration', difficulty: 'Advanced', payload: { search: "' UNION SELECT 1, table_name, 0 FROM information_schema.tables WHERE table_schema='sakila'-- -" }, scenario: 'Use the information_schema catalogue to list tables belonging to the Sakila schema.', explanation: 'The injected SELECT uses three output expressions to match the original result column count.', expectedVulnerable: 'Sakila table names are displayed in the film title column.', expectedSecure: 'The input remains a literal search string.', tags: ['information-schema', 'enumeration'] },
    ],
    hints: [
      'Search for ACADEMY to see normal Sakila film results.',
      'The original query returns three columns: film_id, title, rental_rate.',
      'Use ORDER BY 3 and ORDER BY 4 to practice column-count discovery.',
      'For UNION, provide exactly three expressions with compatible output types.',
      'Use existing Sakila tables such as customer for UNION-based extraction.'
    ]
  },
  'blind-boolean': {
    id: 'blind-boolean', number: '03', title: 'Blind Boolean-Based SQLi',
    badge: 'Boolean Inference', target: 'customer.email & customer.last_name', inputType: 'customer record check',
    scenarioDescription: "This endpoint verifies a customer record using Sakila's customer table: SELECT customer_id FROM customer WHERE email='<email>' AND last_name='<last_name>'. It returns only a true/false result and masks database errors and row contents. Sakila has no customer password field, so this lab demonstrates boolean inference through customer-record verification rather than a fabricated login system.",
    secureExplanation: 'Secure Mode binds email and last_name independently using prepared-statement parameters. SQL operators and comments entered into either field are treated as literal customer data.',
    baseQueryTemplate: "SELECT customer_id FROM customer WHERE email='{email}' AND last_name='{last_name}'",
    secureQueryTemplate: 'SELECT customer_id FROM customer WHERE email=%s AND last_name=%s',
    examples: [
      { id: 'bb-baseline', title: 'Verify a Known Customer', category: 'Baseline', difficulty: 'Beginner', payload: { email: 'MARY.SMITH@sakilacustomer.org', lastName: 'SMITH' }, scenario: 'Check a customer using an email and surname from the Sakila sample records.', explanation: 'Both conditions are evaluated against the same customer row.', expectedVulnerable: 'Returns the true signal: Customer record found.', expectedSecure: 'Returns the same result using bound parameters.', tags: ['baseline', 'customer'] },
      { id: 'bb-false', title: 'Negative Verification', category: 'Baseline', difficulty: 'Beginner', payload: { email: 'not-a-customer@example.test', lastName: 'UNKNOWN' }, scenario: 'Submit values that should not match a Sakila customer.', explanation: 'No customer row satisfies both conditions.', expectedVulnerable: 'Returns the false signal: No matching customer.', expectedSecure: 'Returns the same false signal without interpreting input as SQL.', tags: ['negative', 'customer'] },
      { id: 'bb-tautology', title: 'Boolean Tautology', category: 'Boolean Bypass', difficulty: 'Intermediate', payload: { email: 'not-a-customer@example.test', lastName: "' OR '1'='1" }, scenario: 'Inject an always-true condition into the last_name field.', explanation: "The WHERE expression becomes email='not-a-customer@example.test' AND last_name='' OR '1'='1'. Because AND is evaluated before OR, the tautology makes the overall condition true for customer rows.", expectedVulnerable: 'Returns the true signal even though the supplied email does not belong to a customer.', expectedSecure: 'The injected expression is treated as a literal last_name and does not match.', tags: ['tautology', 'boolean'] },
      { id: 'bb-substring', title: 'Infer a Customer First Name', category: 'Blind Extraction', difficulty: 'Advanced', payload: { email: "' OR SUBSTRING((SELECT first_name FROM customer WHERE customer_id=1),1,1)='M'-- -", lastName: 'x' }, scenario: 'Ask a yes/no question about the first character of the first customer record.', explanation: 'The subquery reads customer_id 1. SUBSTRING checks whether the first character of first_name is M; the comment removes the remaining surname condition.', expectedVulnerable: 'Returns true when the tested character matches, allowing character-by-character inference.', expectedSecure: 'The payload is treated as an email string and does not execute the subquery.', tags: ['substring', 'subquery', 'inference'] },
    ],
    hints: [
      'Use the known sample customer MARY.SMITH@sakilacustomer.org with surname SMITH as a baseline.',
      'The endpoint reveals only whether a matching customer record exists.',
      "Try a tautology in the surname field: ' OR '1'='1.",
      'For inference, use SUBSTRING with a scalar subquery against Sakila customer.',
      'Compare Vulnerable and Secure modes using the exact same input.'
    ]
  },
  'blind-time': {
    id: 'blind-time', number: '04', title: 'Blind Time-Based SQLi',
    badge: 'Latency Side-Channel', target: 'customer.email', inputType: 'email lookup',
    scenarioDescription: "The endpoint looks up a customer by email in Sakila: SELECT customer_id FROM customer WHERE email='<email>'. Its response message is identical regardless of whether a record exists, and database errors are masked. The only observable signal is query latency, which can be influenced by conditional database functions such as SLEEP().",
    secureExplanation: 'Secure Mode binds the email value as a parameter. SQL functions included in the input are treated as literal text and are never executed.',
    baseQueryTemplate: "SELECT customer_id FROM customer WHERE email='{email}'",
    secureQueryTemplate: 'SELECT customer_id FROM customer WHERE email=%s',
    examples: [
      { id: 'bt-baseline', title: 'Normal Customer Lookup', category: 'Baseline', difficulty: 'Beginner', payload: { email: 'MARY.SMITH@sakilacustomer.org' }, scenario: 'Submit a normal Sakila customer email and record baseline latency.', explanation: 'The query performs a normal indexed lookup on customer.email.', expectedVulnerable: 'Request processed quickly with no intentional delay.', expectedSecure: 'Request processed quickly using a parameter.', tags: ['baseline', 'customer'] },
      { id: 'bt-sleep', title: 'Unconditional Delay', category: 'Time Delay', difficulty: 'Intermediate', payload: { email: "x' OR IF(1=1,SLEEP(2)=0,0) LIMIT 1-- -" }, scenario: 'Cause the vulnerable query to wait for approximately two seconds.', explanation: 'The injected SLEEP(2) expression delays database execution. LIMIT 1 keeps the demonstration to a single matching row.', expectedVulnerable: 'The latency meter should show approximately a two-second delay.', expectedSecure: 'SLEEP(2) is part of the literal email value and is not executed.', tags: ['sleep', 'latency'] },
      { id: 'bt-conditional-true', title: 'Conditional Delay: True', category: 'Conditional Inference', difficulty: 'Advanced', payload: { email: "x' OR IF(SUBSTRING(DATABASE(),1,1)='s',SLEEP(2)=0,0) LIMIT 1-- -" }, scenario: 'Delay only if the first character of the current database name is s.', explanation: 'DATABASE() returns sakila. The condition is true, so SLEEP(2) is evaluated.', expectedVulnerable: 'A delay of approximately two seconds confirms the condition.', expectedSecure: 'The payload is treated as a literal email and completes without the injected delay.', tags: ['if', 'database', 'inference'] },
      { id: 'bt-conditional-false', title: 'Conditional Delay: False', category: 'Conditional Inference', difficulty: 'Advanced', payload: { email: "x' OR IF(SUBSTRING(DATABASE(),1,1)='z',SLEEP(2)=0,0) LIMIT 1-- -" }, scenario: 'Use a false condition to demonstrate the absence of a delay.', explanation: 'The first character of sakila is s, not z, so the sleep branch is not selected.', expectedVulnerable: 'The request completes near baseline latency.', expectedSecure: 'The payload remains literal and completes near baseline latency.', tags: ['if', 'false-condition'] },
    ],
    hints: [
      'Submit the known customer email to establish baseline latency.',
      'The response message is deliberately identical for all lookups.',
      'Try x\' OR IF(1=1,SLEEP(2),0) LIMIT 1-- - in Vulnerable Mode.',
      'Use IF(condition, SLEEP(2), 0) to create a conditional timing signal.',
      'The configured database name is sakila; compare the first character s with another character.'
    ]
  }
}
