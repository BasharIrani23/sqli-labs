"""Challenge 1: Error-based SQL injection against Sakila's film table."""
from flask import Blueprint, request
import mysql.connector
from db_connection import get_conn
from utils import timed_execute, challenge_response, require_json_fields

bp = Blueprint("error_based", __name__, url_prefix="/api/challenge/error-based")


@bp.route("", methods=["POST"])
@require_json_fields("mode", "film_id")
def error_based():
    data = request.get_json()
    mode = data["mode"]
    film_id = str(data["film_id"])
    conn = get_conn()
    cursor = conn.cursor()
    try:
        if mode == "vulnerable":
            query = f"SELECT film_id, title, rental_rate FROM film WHERE film_id = {film_id}"
            query_shown = query
            try:
                rows, columns, elapsed = timed_execute(cursor, query)
                return challenge_response(query_shown, mode, success=True, columns=columns, rows=rows, elapsed_ms=elapsed)
            except mysql.connector.Error as db_err:
                return challenge_response(query_shown, mode, success=False, error=str(db_err.msg))
        query = "SELECT film_id, title, rental_rate FROM film WHERE film_id = %s"
        query_shown = f"{query}   -- params: ({film_id!r},)"
        try:
            rows, columns, elapsed = timed_execute(cursor, query, (film_id,))
            return challenge_response(query_shown, mode, success=True, columns=columns, rows=rows, elapsed_ms=elapsed)
        except mysql.connector.Error as db_err:
            return challenge_response(query_shown, mode, success=False, error=str(db_err.msg))
    finally:
        cursor.close()
        conn.close()
