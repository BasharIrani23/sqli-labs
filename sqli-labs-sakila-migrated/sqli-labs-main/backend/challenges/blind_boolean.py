"""Challenge 3: Boolean-blind inference using Sakila customer records.

This is a customer-record verification endpoint, not an authentication system:
Sakila's customer table has no password column.
"""
from flask import Blueprint, request
import mysql.connector
from db_connection import get_conn
from utils import timed_execute, challenge_response, require_json_fields

bp = Blueprint("blind_boolean", __name__, url_prefix="/api/challenge/blind-boolean")


@bp.route("", methods=["POST"])
@require_json_fields("mode", "email", "last_name")
def blind_boolean():
    data = request.get_json()
    mode = data["mode"]
    email = str(data["email"])
    last_name = str(data["last_name"])
    conn = get_conn()
    cursor = conn.cursor()
    try:
        if mode == "vulnerable":
            query = f"SELECT customer_id FROM customer WHERE email='{email}' AND last_name='{last_name}'"
            query_shown = query
            try:
                rows, _columns, elapsed = timed_execute(cursor, query)
                matched = len(rows) > 0
                return challenge_response(query_shown, mode, success=matched, elapsed_ms=elapsed,
                                          message="Customer record found" if matched else "No matching customer")
            except mysql.connector.Error:
                return challenge_response(query_shown, mode, success=False, message="No matching customer")
        query = "SELECT customer_id FROM customer WHERE email=%s AND last_name=%s"
        query_shown = f"{query}   -- params: ({email!r}, {last_name!r})"
        try:
            rows, _columns, elapsed = timed_execute(cursor, query, (email, last_name))
            matched = len(rows) > 0
            return challenge_response(query_shown, mode, success=matched, elapsed_ms=elapsed,
                                      message="Customer record found" if matched else "No matching customer")
        except mysql.connector.Error:
            return challenge_response(query_shown, mode, success=False, message="No matching customer")
    finally:
        cursor.close()
        conn.close()
