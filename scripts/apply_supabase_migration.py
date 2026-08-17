"""Apply the Mosaic Live Supabase migration when a SQL RPC is available.

The project API keys in creds.txt can read/write table rows through PostgREST,
but Supabase does not expose raw SQL over those keys by default. This script
therefore tries common admin SQL RPC helpers (`exec_sql`, `execute_sql`,
`run_sql`) and otherwise writes the SQL that must be run in the Supabase SQL
editor or through psql.
"""

from __future__ import annotations

import json
import os
import re
from pathlib import Path
from urllib import error, request

ROOT = Path(__file__).resolve().parents[1]
CREDS = Path("C:/Users/loved/Documents/Fred_Agentics/creds.txt")
SCHEMA = ROOT / "docs" / "SUPABASE_SCHEMA.md"
OUT_SQL = ROOT / "docs" / "supabase_migration_to_apply.sql"


def read_env_file() -> dict[str, str]:
    env_path = ROOT / ".env.local"
    values: dict[str, str] = {}
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            if "=" in line and not line.strip().startswith("#"):
                key, value = line.split("=", 1)
                values[key.strip()] = value.strip()
    return values


def credentials() -> tuple[str, str]:
    values = read_env_file()
    url = values.get("SUPABASE_URL") or os.getenv("SUPABASE_URL", "")
    key = values.get("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
    if url and key:
        return url, key

    raw = CREDS.read_text(encoding="utf-8") if CREDS.exists() else ""
    project = re.search(r"Project ID:\s*([a-z0-9]+)", raw, re.I)
    secret = re.search(r"sb_secret_[A-Za-z0-9_-]+", raw)
    if project and secret:
        return f"https://{project.group(1)}.supabase.co", secret.group(0)
    raise SystemExit("Supabase URL/service key were not found.")


def sql_from_markdown() -> str:
    text = SCHEMA.read_text(encoding="utf-8")
    match = re.search(r"```sql\s*(.*?)```", text, re.S)
    if not match:
        raise SystemExit("No SQL block found in docs/SUPABASE_SCHEMA.md.")
    return match.group(1).strip() + "\n"


def api_request(url: str, key: str, method: str, path: str, payload: dict | None = None) -> tuple[int, str]:
    body = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = request.Request(
        f"{url.rstrip('/')}/rest/v1/{path.lstrip('/')}",
        data=body,
        method=method,
        headers={
            "apikey": key,
            "authorization": f"Bearer {key}",
            "content-type": "application/json",
        },
    )
    try:
        with request.urlopen(req, timeout=3) as response:
            return response.status, response.read().decode("utf-8", errors="replace")
    except error.HTTPError as exc:
        return exc.code, exc.read().decode("utf-8", errors="replace")


def verify_tables(url: str, key: str) -> list[str]:
    tables = [
        "members",
        "first_timers",
        "follow_up_actions",
        "attendance_sessions",
        "attendance_records",
        "member_health_snapshots",
        "growth_groups",
        "growth_group_attendance",
        "department_reports",
        "secretariat_report_cycles",
        "consolidated_reports",
        "meeting_minutes",
        "church_tasks",
        "custom_forms",
        "custom_form_responses",
        "payment_qr_settings",
        "communication_logs",
        "role_permissions",
    ]
    missing: list[str] = []
    for table in tables:
        status, _ = api_request(url, key, "GET", f"{table}?select=id&limit=1")
        if status >= 400:
            missing.append(table)
    return missing


def main() -> None:
    sql = sql_from_markdown()
    OUT_SQL.write_text(sql, encoding="utf-8")
    url, key = credentials()

    if key.startswith("sb_secret_") or key.startswith("sb_publishable_"):
        print(f"Project API keys cannot execute raw SQL directly. SQL written to: {OUT_SQL}")
        print("Run that SQL in the Supabase SQL editor or provide a database URL/SQL RPC helper, then rerun verification.")
        return

    applied = False
    for rpc_name in ("exec_sql", "execute_sql", "run_sql"):
        status, _ = api_request(url, key, "POST", f"rpc/{rpc_name}", {"sql": sql})
        if 200 <= status < 300:
            applied = True
            print(f"Migration executed through RPC helper: {rpc_name}")
            break

    if not applied:
        print(f"Direct SQL execution is not available from this Supabase key. SQL written to: {OUT_SQL}")

    try:
        missing = verify_tables(url, key)
        if missing:
            print("Missing tables after verification: " + ", ".join(missing))
        else:
            print("All required operations tables are visible.")
    except Exception as exc:
        print(f"Verification could not complete through PostgREST: {exc.__class__.__name__}")


if __name__ == "__main__":
    main()
