"""Download and initialize the official MySQL Sakila sample database.

The official Sakila schema is kept intact. To satisfy the project's 50K+
record requirement, this initializer appends deterministic, FK-valid rental
and payment activity to Sakila's existing tables (no extra tables/columns).
"""
import io
import os
import random
import time
import urllib.request
import zipfile
from datetime import datetime, timedelta

import mysql.connector

SAKILA_URL = os.getenv("SAKILA_ARCHIVE_URL", "https://downloads.mysql.com/docs/sakila-db.zip")
DB_HOST = os.getenv("DB_HOST", "db")
DB_PORT = int(os.getenv("DB_PORT", "3306"))
DB_USER = os.getenv("DB_USER", "root")
DB_PASSWORD = os.getenv("DB_PASSWORD", "sqlilabs_root_pw")
DB_NAME = os.getenv("DB_NAME", "sakila")
EXTRA_TRANSACTIONS = int(os.getenv("SAKILA_EXTRA_TRANSACTIONS", "8000"))


def wait_for_database():
    for attempt in range(60):
        try:
            connection = mysql.connector.connect(
                host=DB_HOST, port=DB_PORT, user=DB_USER,
                password=DB_PASSWORD, database=DB_NAME,
            )
            connection.close()
            return
        except mysql.connector.Error:
            if attempt == 59:
                raise
            time.sleep(2)


def mysql_statements(script):
    """Split MySQL scripts while honoring DELIMITER directives."""
    delimiter = ";"
    buffer = []
    for line in script.splitlines():
        stripped = line.strip()
        if stripped.upper().startswith("DELIMITER "):
            delimiter = stripped.split(None, 1)[1]
            continue
        buffer.append(line)
        joined = "\n".join(buffer).rstrip()
        if joined.endswith(delimiter):
            statement = joined[:-len(delimiter)].strip()
            if statement:
                yield statement
            buffer = []
    remainder = "\n".join(buffer).strip()
    if remainder:
        yield remainder


def load_official_sakila(connection):
    print(f"Downloading official Sakila archive from {SAKILA_URL} ...", flush=True)
    request = urllib.request.Request(SAKILA_URL, headers={"User-Agent": "SQLi-Labs-Sakila-Initializer/1.0"})
    with urllib.request.urlopen(request, timeout=90) as response:
        archive_bytes = response.read()

    with zipfile.ZipFile(io.BytesIO(archive_bytes)) as archive:
        names = archive.namelist()
        schema_name = next((n for n in names if n.endswith("sakila-schema.sql")), None)
        data_name = next((n for n in names if n.endswith("sakila-data.sql")), None)
        if not schema_name or not data_name:
            raise RuntimeError("The downloaded archive does not contain the expected Sakila SQL files.")
        cursor = connection.cursor()
        try:
            for filename in (schema_name, data_name):
                print(f"Importing {filename} ...", flush=True)
                content = archive.read(filename).decode("utf-8-sig")
                for statement in mysql_statements(content):
                    cursor.execute(statement)
        finally:
            cursor.close()


def expand_sakila_activity(connection):
    cursor = connection.cursor()
    try:
        cursor.execute("""SELECT i.inventory_id, f.rental_rate
                           FROM inventory i JOIN film f ON f.film_id = i.film_id
                           ORDER BY i.inventory_id""")
        inventory_rates = {row[0]: float(row[1]) for row in cursor.fetchall()}
        inventory_ids = list(inventory_rates)
        cursor.execute("SELECT customer_id FROM customer ORDER BY customer_id")
        customer_ids = [row[0] for row in cursor.fetchall()]
        cursor.execute("SELECT staff_id FROM staff ORDER BY staff_id")
        staff_ids = [row[0] for row in cursor.fetchall()]

        if not inventory_ids or not customer_ids or not staff_ids:
            raise RuntimeError("Sakila base records are missing; cannot expand rental activity.")

        cursor.execute("SELECT COUNT(*) FROM rental WHERE rental_date >= '2006-03-01 00:00:00'")
        already_added = cursor.fetchone()[0]
        if already_added >= EXTRA_TRANSACTIONS:
            print(f"Sakila already has {already_added} generated rentals; skipping expansion.", flush=True)
            return

        count = EXTRA_TRANSACTIONS - already_added
        rng = random.Random(20261220)
        start = datetime(2006, 3, 1, 0, 0, 0) + timedelta(minutes=5 * already_added)
        rental_rows = []
        payment_rows = []

        for index in range(count):
            rental_date = start + timedelta(minutes=5 * index)
            inventory_id = rng.choice(inventory_ids)
            customer_id = rng.choice(customer_ids)
            staff_id = rng.choice(staff_ids)
            return_date = rental_date + timedelta(days=rng.randint(1, 7))
            rental_rows.append((rental_date, inventory_id, customer_id, return_date, staff_id, rental_date))

        cursor.executemany(
            """INSERT INTO rental
               (rental_date, inventory_id, customer_id, return_date, staff_id, last_update)
               VALUES (%s, %s, %s, %s, %s, %s)""",
            rental_rows,
        )

        # Map each newly-created rental to its customer and staff for valid payments.
        cursor.execute(
            """SELECT rental_id, customer_id, staff_id, rental_date, inventory_id
               FROM rental WHERE rental_date >= %s ORDER BY rental_date""",
            (start,),
        )
        new_rentals = cursor.fetchall()
        for rental_id, customer_id, staff_id, rental_date, inventory_id in new_rentals:
            late_fee = rng.choice((0.00, 0.00, 0.50, 1.00, 2.00, 3.00))
            amount = round(inventory_rates[inventory_id] + late_fee, 2)
            payment_date = rental_date + timedelta(days=1)
            payment_rows.append((customer_id, staff_id, rental_id, amount, payment_date, payment_date))

        cursor.executemany(
            """INSERT INTO payment
               (customer_id, staff_id, rental_id, amount, payment_date, last_update)
               VALUES (%s, %s, %s, %s, %s, %s)""",
            payment_rows,
        )
        connection.commit()
        print(f"Added {len(rental_rows)} Sakila rentals and {len(payment_rows)} related payments.", flush=True)
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def report_total_rows(connection):
    cursor = connection.cursor()
    try:
        cursor.execute(
            """SELECT table_name FROM information_schema.tables
               WHERE table_schema = %s AND table_type = 'BASE TABLE'""",
            (DB_NAME,),
        )
        tables = [row[0] for row in cursor.fetchall()]
        total = 0
        counts = {}
        for table in tables:
            cursor.execute(f"SELECT COUNT(*) FROM `{table}`")
            count = cursor.fetchone()[0]
            counts[table] = count
            total += count
        print("Sakila base-table row counts:", counts, flush=True)
        print(f"TOTAL SAKILA BASE-TABLE ROWS: {total}", flush=True)
        if total < 50000:
            raise RuntimeError(f"Sakila has {total} rows; the required minimum is 50,000.")
    finally:
        cursor.close()


def main():
    wait_for_database()
    connection = mysql.connector.connect(
        host=DB_HOST, port=DB_PORT, user=DB_USER,
        password=DB_PASSWORD, database=DB_NAME,
    )
    try:
        cursor = connection.cursor()
        cursor.execute("SHOW TABLES")
        has_sakila = cursor.fetchone() is not None
        cursor.close()
        if not has_sakila:
            load_official_sakila(connection)
            connection.commit()
        else:
            print("Sakila tables already exist; keeping the existing database.", flush=True)
        expand_sakila_activity(connection)
        report_total_rows(connection)
    finally:
        connection.close()


if __name__ == "__main__":
    main()
