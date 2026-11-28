"""Export a live-data snapshot JSON for the dashboard.

Reads the SQLite database written by ``server/main.py`` (one pipeline
pass: ingest -> verify -> score -> store) plus that run's JSON summary,
and writes ``app/public/data/snapshot.json`` — the static file the
dashboard reads on Vercel, where no Python API server runs.

Snapshot schema (the dashboard design track reads exactly this)::

    {
      "generated_at": "<ISO UTC>",
      "generated_at_wib": "<ISO +07:00>",
      "sources": {
        "x": {"status": "ok"|"error", "addresses": <int>, "error": <str|null>},
        "telegram:<channel>": {...}   # one entry per standing channel
      },
      "leads": [<Lead, as in app/src/lib/api.ts, plus "last_checked_at">],
      "lead_details": {<contract>: <LeadDetail, as in app/src/lib/api.ts>},
      "holdings": [<Holding, as in app/src/lib/api.ts>]
    }

Honesty rules (read-only; nothing is invented):

- Leads are CUMULATIVE across runs. The previous snapshot (if any) is
  read first; leads found in this run replace their old entry, leads
  only in the old snapshot are kept as-is — a lead whose verification
  failed keeps its STALE status and its old ``last_checked_at`` stamp.
  Nothing is deleted, and nothing is re-stamped as fresh.
- ``last_checked_at`` comes from the lead's latest verification
  ``checked_at`` (falling back to the latest score ``scored_at``), never
  from "now".
- When no live lead exists at all (every source failed, or the run found
  nothing), the snapshot is still written with ``leads: []`` and the
  per-source errors stated honestly. The dashboard shows that state —
  it never falls back to demo fixtures.
- Sources not attempted in this run (no summary, or a --no-network run)
  are reported as ``error: "not attempted in this run"``, never "ok".

Usage:
    python3 server/export_snapshot.py [--db PATH] [--snapshot PATH]
                                      [--summary PATH]

``--summary`` is the JSON file holding the ``run()`` summary printed by
``server/main.py`` (e.g. ``python3 server/main.py > /tmp/run.json``).
If it is omitted, all sources are reported as not attempted. If the
path is given but unreadable, the export fails loudly instead of
writing a misleading snapshot.
"""

import argparse
import json
import os
import sys
import tempfile
from datetime import datetime, timedelta, timezone

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from server.ingest.telegram_watch import CHANNELS  # noqa: E402
from server.store.db import (  # noqa: E402
    get_lead_detail,
    init_db,
    list_holdings,
    list_leads,
)

DEFAULT_DB = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "store",
    "mintwatch.db",
)
DEFAULT_SNAPSHOT = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "app",
    "public",
    "data",
    "snapshot.json",
)
WIB = timezone(timedelta(hours=7))
NOT_ATTEMPTED = "not attempted in this run"


def _now():
    return datetime.now(timezone.utc)


def normalize_sources(summary):
    """Convert a run() summary's ``sources`` into snapshot ``sources``.

    The summary reports X as ``{"handle", "addresses"}`` or
    ``{"error"}``, and each Telegram channel as ``{"addresses"}``
    (or a single ``{"error"}`` under the bare ``"telegram"`` key when
    the whole channel scan raised). The snapshot normalises all of
    that to ``{"status": "ok"|"error", "addresses": int,
    "error": str|null}`` per source, and marks any source the run did
    not attempt as an honest error instead of "ok".
    """
    raw = (summary or {}).get("sources") or {}
    if not isinstance(raw, dict):
        raw = {}
    out = {}

    x = raw.get("x")
    if x is None:
        out["x"] = {"status": "error", "addresses": 0, "error": NOT_ATTEMPTED}
    elif isinstance(x, dict) and "error" in x:
        out["x"] = {"status": "error", "addresses": 0, "error": str(x["error"])}
    elif isinstance(x, dict):
        out["x"] = {
            "status": "ok",
            "addresses": int(x.get("addresses") or 0),
            "error": None,
        }
    else:
        out["x"] = {"status": "error", "addresses": 0, "error": str(x)}

    tg = raw.get("telegram")
    tg_error = tg.get("error") if isinstance(tg, dict) else None
    for channel in CHANNELS:
        key = "telegram:" + channel
        rep = raw.get(key)
        if rep is None:
            if tg_error is not None:
                out[key] = {
                    "status": "error", "addresses": 0, "error": str(tg_error),
                }
            else:
                out[key] = {
                    "status": "error", "addresses": 0, "error": NOT_ATTEMPTED,
                }
        elif isinstance(rep, dict) and "error" in rep:
            out[key] = {
                "status": "error", "addresses": 0, "error": str(rep["error"]),
            }
        elif isinstance(rep, dict):
            out[key] = {
                "status": "ok",
                "addresses": int(rep.get("addresses") or 0),
                "error": None,
            }
        else:
            out[key] = {"status": "error", "addresses": 0, "error": str(rep)}
    return out


def _last_checked_at(detail):
    """Latest verification time, else latest score time, else None.

    Never "now": a stamp must reflect an actual read, so a STALE lead
    keeps its old stamp instead of looking freshly checked.
    """
    verification = detail.get("verification") or {}
    if verification.get("checked_at"):
        return verification["checked_at"]
    score = detail.get("score") or {}
    return score.get("scored_at")


def lead_from_detail(detail):
    """Flatten a LeadDetail into a Lead row (api.ts shape + stamp)."""
    verification = detail.get("verification") or {}
    score = detail.get("score") or {}
    return {
        "id": detail["id"],
        "contract": detail["contract"],
        "name": detail["name"],
        "source": detail["source"],
        "source_url": detail["source_url"],
        "first_seen": detail["first_seen"],
        "status": detail["status"],
        "score_total": score.get("total"),
        "score_verdict": score.get("verdict"),
        "free_left": verification.get("free_left"),
        "quota_left": verification.get("quota_left"),
        "last_checked_at": _last_checked_at(detail),
    }


def merge_leads(fresh_leads, previous_leads):
    """Cumulative merge: fresh entries win by contract; old-only leads stay.

    Old leads keep every field exactly as stored — including a STALE
    status and an old ``last_checked_at``. Sorted newest first by
    ``first_seen`` (ISO strings sort chronologically).
    """
    by_contract = {}
    for lead in previous_leads or []:
        by_contract[(lead.get("contract") or "").lower()] = lead
    for lead in fresh_leads or []:
        by_contract[(lead.get("contract") or "").lower()] = lead
    merged = [lead for key, lead in by_contract.items() if key]
    merged.sort(
        key=lambda lead: (lead.get("first_seen") or "", lead.get("contract") or ""),
        reverse=True,
    )
    return merged


def merge_details(fresh_details, previous_details):
    """Cumulative merge for lead_details (dict keyed by contract)."""
    merged = dict(previous_details or {})
    for contract, detail in (fresh_details or {}).items():
        merged[(contract or "").lower()] = detail
    return merged


def load_previous_snapshot(path):
    """Read the previous snapshot, or None (missing / unreadable JSON).

    A corrupt previous file must not kill the export: the run's own
    data is still written, and the loss is reported on stderr.
    """
    try:
        with open(path, "r", encoding="utf-8") as handle:
            data = json.load(handle)
    except FileNotFoundError:
        return None
    except (OSError, ValueError) as exc:
        print("warning: previous snapshot %s unreadable (%s); "
              "starting fresh" % (path, exc), file=sys.stderr)
        return None
    return data if isinstance(data, dict) else None


def build_snapshot(db_path, summary=None, previous=None):
    """Build the snapshot dict from a pipeline DB (+ optional summary)."""
    conn = init_db(db_path)
    try:
        details = {}
        for lead in list_leads(conn):
            detail = get_lead_detail(conn, lead["contract"])
            if detail is not None:
                details[detail["contract"].lower()] = detail
        holdings = list_holdings(conn)
    finally:
        conn.close()

    fresh_leads = [lead_from_detail(d) for d in details.values()]
    previous = previous or {}
    now = _now()
    return {
        "generated_at": now.isoformat(),
        "generated_at_wib": now.astimezone(WIB).isoformat(),
        "sources": normalize_sources(summary),
        "leads": merge_leads(fresh_leads, previous.get("leads")),
        "lead_details": merge_details(details, previous.get("lead_details")),
        "holdings": holdings,
    }


def write_snapshot(snapshot, path):
    """Write atomically (temp file in the same dir + rename)."""
    parent = os.path.dirname(os.path.abspath(path))
    os.makedirs(parent, exist_ok=True)
    fd, tmp_path = tempfile.mkstemp(
        dir=parent, prefix=".snapshot-", suffix=".json.tmp"
    )
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            json.dump(snapshot, handle, indent=2, ensure_ascii=False)
            handle.write("\n")
        os.replace(tmp_path, path)
    except Exception:
        try:
            os.unlink(tmp_path)
        except OSError:
            pass
        raise


def export(db_path, snapshot_path, summary=None):
    """Full export: read DB (+ previous snapshot) and write the file."""
    previous = load_previous_snapshot(snapshot_path)
    snapshot = build_snapshot(db_path, summary=summary, previous=previous)
    write_snapshot(snapshot, snapshot_path)
    return snapshot


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Export a live-data snapshot JSON for the dashboard"
    )
    parser.add_argument("--db", default=DEFAULT_DB, help="SQLite path")
    parser.add_argument("--snapshot", default=DEFAULT_SNAPSHOT,
                        help="snapshot JSON path to write")
    parser.add_argument("--summary", default=None,
                        help="JSON file with the run() summary from"
                        " server/main.py (optional; without it every"
                        " source is reported as not attempted)")
    args = parser.parse_args(argv)

    summary = None
    if args.summary:
        try:
            with open(args.summary, "r", encoding="utf-8") as handle:
                summary = json.load(handle)
        except (OSError, ValueError) as exc:
            print("error: cannot read run summary %s: %s"
                  % (args.summary, exc), file=sys.stderr)
            return 1

    snapshot = export(args.db, args.snapshot, summary=summary)
    print(json.dumps({
        "snapshot": args.snapshot,
        "generated_at_wib": snapshot["generated_at_wib"],
        "leads": len(snapshot["leads"]),
        "sources": snapshot["sources"],
    }, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
