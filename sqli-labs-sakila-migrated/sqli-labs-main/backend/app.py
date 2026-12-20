import os
from flask import Flask, jsonify
from flask_cors import CORS
import mysql.connector

from db_connection import get_conn
from challenges.error_based import bp as error_based_bp
from challenges.union_based import bp as union_based_bp
from challenges.blind_boolean import bp as blind_boolean_bp
from challenges.blind_time import bp as blind_time_bp


def create_app():
    app = Flask(__name__)
    CORS(app)  # dev-friendly; tighten origins for real deployment

    app.register_blueprint(error_based_bp)
    app.register_blueprint(union_based_bp)
    app.register_blueprint(blind_boolean_bp)
    app.register_blueprint(blind_time_bp)

    @app.route("/api/health")
    def health():
        db_status = "disconnected"
        db_version = None
        total_records = None
        table_names = []
        conn = None
        cursor = None
        try:
            conn = get_conn()
            cursor = conn.cursor()
            cursor.execute("SELECT VERSION()")
            row = cursor.fetchone()
            if row:
                db_status = "connected"
                db_version = row[0]
            cursor.execute("""SELECT table_name FROM information_schema.tables
                              WHERE table_schema = %s AND table_type = 'BASE TABLE'""",
                           (os.getenv("DB_NAME", "sakila"),))
            table_names = [item[0] for item in cursor.fetchall()]
            total_records = 0
            for table_name in table_names:
                cursor.execute(f"SELECT COUNT(*) FROM `{table_name}`")
                total_records += cursor.fetchone()[0]
        except Exception as e:
            db_status = f"error: {str(e)}"
        finally:
            if cursor:
                cursor.close()
            if conn:
                conn.close()

        return jsonify({
            "status": "ok",
            "database": db_status,
            "database_version": db_version,
            "database_name": os.getenv("DB_NAME", "sakila"),
            "total_records": total_records,
            "table_count": len(table_names) if db_status == "connected" else None,
        })

    @app.route("/api/challenges")
    def list_challenges():
        return jsonify([
            {
                "id": "error-based",
                "title": "In-Band Error-Based",
                "category": "In-Band / Reflection",
                "difficulty": "Intermediate",
                "parameter": "numeric (ID)",
                "target": "film.film_id",
                "path": "/error-based",
                "description": "Film lookup by numeric ID directly interpolates input into SQL; database errors are reflected to demonstrate error-based injection.",
                "concepts": ["Numeric Context Injection", "SQL Syntax Errors", "Database Error Reflection", "Schema Enumeration"],
            },
            {
                "id": "union-based",
                "title": "UNION-Based",
                "category": "In-Band / Result Set Extension",
                "difficulty": "Easy to Medium",
                "parameter": "string (LIKE '%search%')",
                "target": "film.title",
                "path": "/union-based",
                "description": "Film-title search demonstrates UNION SELECT and exposes how results from other Sakila tables can be appended to the result set.",
                "concepts": ["Column Count Detection", "Data Type Compatibility", "information_schema Enumeration", "Sakila Table Extraction"],
            },
            {
                "id": "blind-boolean",
                "title": "Blind Boolean-Based",
                "category": "Inferential / Boolean Signal",
                "difficulty": "Medium to Hard",
                "parameter": "string (email and last name)",
                "target": "customer.email & customer.last_name",
                "path": "/blind-boolean",
                "description": "Customer-record verification reveals only a true/false signal; errors and record contents are masked, requiring logical inference.",
                "concepts": ["Boolean Tautologies", "Inline Comments", "Substring Probing", "Blind Data Inference"],
            },
            {
                "id": "blind-time",
                "title": "Blind Time-Based",
                "category": "Inferential / Latency Channel",
                "difficulty": "Advanced",
                "parameter": "string (customer email lookup)",
                "target": "customer.email",
                "path": "/blind-time",
                "description": "Customer email lookup returns a uniform response; conditional database delays provide the only observable signal.",
                "concepts": ["Time-Delay Injection", "SLEEP() Function", "Conditional Delays (IF)", "Side-Channel Timing Analysis"],
            },
        ])

    @app.route("/api/schema")
    def get_schema():
        """Returns database tables and column schema for students to explore."""
        try:
            conn = get_conn()
            cursor = conn.cursor(dictionary=True)

            cursor.execute("""
                SELECT c.table_name, c.column_name, c.data_type, c.is_nullable, c.column_key
                FROM information_schema.columns c
                JOIN information_schema.tables t
                  ON t.table_schema = c.table_schema AND t.table_name = c.table_name
                WHERE c.table_schema = %s AND t.table_type = 'BASE TABLE'
                ORDER BY c.table_name, c.ordinal_position
            """, (os.getenv("DB_NAME", "sakila"),))
            columns = cursor.fetchall()

            # Group columns by table
            tables = {}
            for col in columns:
                t_name = col.get("table_name") or col.get("TABLE_NAME")
                c_name = col.get("column_name") or col.get("COLUMN_NAME")
                d_type = col.get("data_type") or col.get("DATA_TYPE")
                is_null = col.get("is_nullable") or col.get("IS_NULLABLE")
                c_key = col.get("column_key") or col.get("COLUMN_KEY")

                if not t_name:
                    continue

                if t_name not in tables:
                    tables[t_name] = {"name": t_name, "columns": [], "row_count": 0}
                tables[t_name]["columns"].append({
                    "name": c_name,
                    "type": d_type,
                    "nullable": is_null == "YES",
                    "key": c_key
                })

            # Get row count for each table
            for t_name in tables:
                cursor.execute(f"SELECT COUNT(*) as count FROM `{t_name}`")
                row = cursor.fetchone()
                if row:
                    tables[t_name]["row_count"] = row.get("count") if "count" in row else row.get("COUNT", 0)

            cursor.close()
            conn.close()
            return jsonify({"status": "ok", "tables": list(tables.values())})
        except Exception as e:
            return jsonify({"status": "error", "error": str(e)}), 500

    @app.route("/api/reset-db", methods=["POST"])
    def reset_database():
        """The official Sakila reference dataset is intentionally not dropped/reset."""
        return jsonify({
            "status": "error",
            "error": "Database reset is disabled for the Sakila reference dataset. Restarting the app preserves the official Sakila data."
        }), 409

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
