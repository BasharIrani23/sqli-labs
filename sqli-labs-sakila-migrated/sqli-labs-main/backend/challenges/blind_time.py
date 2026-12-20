"""Challenge 4: Time-based blind injection using Sakila customer email lookup."""
from flask import Blueprint, request
import mysql.connector
from db_connection import get_conn
from utils import timed_execute, challenge_response, require_json_fields

bp = Blueprint("blind_time", __name__, url_prefix="/api/challenge/blind-time")


@bp.route("", methods=["POST"])
@require_json_fields("mode", "email")
def blind_time():
    data = request.get_json()
    mode = data["mode"]
    email = str(data["email"])
    conn = get_conn()
    cursor = conn.cursor()
    try:
        if mode == "vulnerable":
            query = f"SELECT customer_id FROM customer WHERE email='{email}'"
            query_shown = query
            try:
                _rows, _columns, elapsed = timed_execute(cursor, query)
                return challenge_response(query_shown, mode, success=None, elapsed_ms=elapsed, message="Request processed")
            except mysql.connector.Error:
                return challenge_response(query_shown, mode, success=None, message="Request processed")
        query = "SELECT customer_id FROM customer WHERE email=%s"
        query_shown = f"{query}   -- params: ({email!r},)"
        try:
            _rows, _columns, elapsed = timed_execute(cursor, query, (email,))
            return challenge_response(query_shown, mode, success=None, elapsed_ms=elapsed, message="Request processed")
        except mysql.connector.Error:
            return challenge_response(query_shown, mode, success=None, message="Request processed")
    finally:
        cursor.close()
        conn.close()
