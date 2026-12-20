# SQLi-Labs — Sakila Edition

An interactive SQL injection learning platform built with React, Flask, and MySQL. The application uses the **official MySQL Sakila sample database as its only application database**. The previous custom `users`, `products`, and `admin_secrets` schema has been removed.

## Stack

- Frontend: React 18, Vite, React Router
- Backend: Python 3.11, Flask, mysql-connector-python
- Database: MySQL 8.0 + official Sakila sample schema/data
- Local orchestration: Docker Compose

## Sakila dataset and 50K+ requirement

On first startup, the `sakila-init` service downloads the official Sakila archive from MySQL, imports `sakila-schema.sql` and `sakila-data.sql`, then adds **8,000 rental rows and 8,000 related payment rows** to Sakila's existing `rental` and `payment` tables.

No new application tables or columns are created. The extra records reference existing Sakila inventory, customer, and staff records and preserve the database's foreign-key relationships. The initializer counts every row in every Sakila base table and stops with an error if the total is below 50,000. With the standard sample data, the expected total is approximately 63,000+ rows; the exact count is printed in the `sakila-init` container logs and exposed by `/api/health`.

The official schema and data files are distributed by MySQL. See the [official Sakila installation guide](https://dev.mysql.com/doc/sakila/en/sakila-installation.html) and [download archive](https://downloads.mysql.com/docs/sakila-db.zip).

## SQL injection labs

| Lab | Technique | Sakila target | Behavior |
|---|---|---|---|
| 01 | Error-Based | `film.film_id`, `film.title`, `film.rental_rate` | Numeric film lookup; database errors are reflected in Vulnerable Mode |
| 02 | UNION-Based | `film` and other Sakila tables | Film title search; compatible UNION queries can append Sakila records |
| 03 | Blind Boolean-Based | `customer.email`, `customer.last_name` | Customer verification exposes only a true/false signal |
| 04 | Blind Time-Based | `customer.email` | Customer email lookup masks result differences; conditional delays expose timing |

**Design note:** Sakila's `customer` table does not contain passwords. Therefore, Lab 03 is intentionally a customer-record verification scenario, not a simulated username/password login. This keeps every challenge grounded in actual Sakila columns without adding a custom authentication table.

Each lab supports:
- Vulnerable Mode: intentionally unsafe SQL string interpolation for local education.
- Secure Mode: parameterized SQL statements.
- Live query visualization, example payloads, hints, and response analysis.

## Run locally with Docker

Requirements: Docker Desktop with Docker Compose, and internet access on first startup so the initializer can download the official Sakila archive.

From the project root:

```bash
docker compose up --build
```

The startup order is:

1. MySQL starts and becomes healthy.
2. `sakila-init` downloads/imports Sakila and expands the existing rental/payment tables to exceed 50,000 total rows.
3. Flask backend starts after initialization succeeds.
4. React frontend starts.

Open:
- Frontend: http://localhost:3000
- Backend health and exact row count: http://localhost:5000/api/health
- Live Sakila schema: http://localhost:5000/api/schema

The first startup takes longer because the sample database must be downloaded and imported. Subsequent starts reuse the Docker volume and do not re-import the official dataset or duplicate the generated transactions.

## Verify the dataset in MySQL

```sql
USE sakila;

SELECT COUNT(*) AS rental_rows FROM rental;
SELECT COUNT(*) AS payment_rows FROM payment;

SELECT SUM(table_rows) AS approximate_total
FROM information_schema.tables
WHERE table_schema = 'sakila'
  AND table_type = 'BASE TABLE';
```

For an exact total, count each base table:

```sql
SELECT SUM(row_count) AS total_records
FROM (
    SELECT COUNT(*) AS row_count FROM actor
    UNION ALL SELECT COUNT(*) FROM address
    UNION ALL SELECT COUNT(*) FROM category
    UNION ALL SELECT COUNT(*) FROM city
    UNION ALL SELECT COUNT(*) FROM country
    UNION ALL SELECT COUNT(*) FROM customer
    UNION ALL SELECT COUNT(*) FROM film
    UNION ALL SELECT COUNT(*) FROM film_actor
    UNION ALL SELECT COUNT(*) FROM film_category
    UNION ALL SELECT COUNT(*) FROM film_text
    UNION ALL SELECT COUNT(*) FROM inventory
    UNION ALL SELECT COUNT(*) FROM language
    UNION ALL SELECT COUNT(*) FROM payment
    UNION ALL SELECT COUNT(*) FROM rental
    UNION ALL SELECT COUNT(*) FROM staff
    UNION ALL SELECT COUNT(*) FROM store
) AS sakila_counts;
```

## Configuration

Docker Compose defaults:

```env
DB_HOST=db
DB_PORT=3306
DB_USER=root
DB_PASSWORD=sqlilabs_root_pw
DB_NAME=sakila
SAKILA_EXTRA_TRANSACTIONS=8000
```

`SAKILA_ARCHIVE_URL` can override the official archive URL if needed.

## Important database behavior

- The Sakila database is kept intact; the initializer only adds rows to existing `rental` and `payment` tables.
- The database explorer displays Sakila base tables and exact row counts.
- The old destructive “reset to custom seed data” action has been removed. Refreshing the schema does not reset the database.
- To start with a completely fresh local Sakila volume, run `docker compose down -v` and then `docker compose up --build`. **This deletes the local Docker database volume**, so only do this when you are comfortable discarding local database changes.

## Project structure

```text
sqli-labs-main/
├── backend/
│   ├── app.py
│   ├── init_sakila.py
│   ├── db_connection.py
│   ├── challenges/
│   │   ├── error_based.py
│   │   ├── union_based.py
│   │   ├── blind_boolean.py
│   │   └── blind_time.py
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── components/
│       ├── data/challengeData.js
│       └── pages/
├── docker-compose.yml
└── README.md
```

## Academic / safety notice

This platform intentionally demonstrates vulnerable SQL patterns. Run it only in the isolated local lab environment and never test these payloads against systems without explicit authorization.
