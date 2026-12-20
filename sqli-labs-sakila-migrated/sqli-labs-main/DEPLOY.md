# Deployment Notes — Sakila Edition

## Database initialization requirement

The backend now requires the official Sakila schema and data in a MySQL database named `sakila`. The Docker Compose setup includes a `sakila-init` one-shot service that downloads the official MySQL Sakila archive, imports the schema/data, and appends 8,000 related rental/payment transactions to the existing Sakila tables. It verifies that the total count across all Sakila base tables is at least 50,000 before the backend starts.

The initializer needs outbound internet access to `downloads.mysql.com` on the first deployment. For restricted environments, download the official archive separately and make it available to the initializer by setting `SAKILA_ARCHIVE_URL` to an accessible archive URL.

## Environment variables

```env
DB_HOST=<mysql-host>
DB_PORT=3306
DB_USER=<database-user>
DB_PASSWORD=<database-password>
DB_NAME=sakila
SAKILA_EXTRA_TRANSACTIONS=8000
SAKILA_ARCHIVE_URL=https://downloads.mysql.com/docs/sakila-db.zip
```

The database account must be allowed to create tables, views, triggers, and stored procedures because the official Sakila schema includes these objects.

## Startup ordering

Run the initializer as a one-shot deployment job before starting the Flask API. The API must not receive traffic until the initializer exits successfully. In Docker Compose this is enforced through `depends_on: condition: service_completed_successfully`.

If deploying services separately (for example on Railway), create the MySQL service first, run `python init_sakila.py` as a one-time job with the database environment variables, then deploy the backend and frontend. Do not start the API before Sakila initialization completes.

## Data persistence and re-runs

The initializer detects an existing Sakila schema and does not re-import the sample dataset. It also checks how many generated rentals already exist before adding the remainder, preventing duplicate expansion on ordinary restarts. Preserve the MySQL volume between deployments.

To intentionally rebuild a local database from scratch, delete the local Docker volume and rerun the initializer. This is destructive and removes local data changes.

## Health checks

- `GET /api/health` reports database connectivity, MySQL version, database name, base-table count, and the exact total row count.
- `GET /api/schema` returns Sakila base tables, columns, and exact per-table row counts.

## Official reference

- [MySQL Sakila installation documentation](https://dev.mysql.com/doc/sakila/en/sakila-installation.html)
- [Official Sakila archive](https://downloads.mysql.com/docs/sakila-db.zip)
