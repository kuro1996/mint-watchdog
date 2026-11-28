"""Tests for the live-data snapshot export (server/export_snapshot.py).

No network: DBs are temp SQLite files, summaries are plain dicts.
Covers the export + cumulative merge + empty-snapshot-when-all-sources-
fail contract the dashboard design track relies on.
"""

import json
import os
import sys
import tempfile
import unittest
from datetime import datetime, timedelta

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from server.export_snapshot import (
    build_snapshot,
    export,
    load_previous_snapshot,
    main,
    merge_details,
    merge_leads,
    normalize_sources,
    write_snapshot,
)
from server.score.rubric import score_candidate
from server.store.db import (
    add_holding,
    add_score,
    add_verification,
    init_db,
    upsert_lead,
)

CONTRACT_A = "0x2ccb3fa957e69abd46a6651cc1444ef2ea9bd591"
CONTRACT_B = "0xb436617b7b5542f9c091a932654e9aeefa4a182a"

ALL_ERROR_SUMMARY = {
    "sources": {
        "x": {"error": "public page fetch failed"},
        "telegram:agentidcall": {"error": "s-page fetch failed"},
        "telegram:airdropcloudJP": {"error": "s-page fetch failed"},
        "telegram:airdropfind": {"error": "s-page fetch failed"},
        "telegram:AIRDROPSATSETT": {"error": "s-page fetch failed"},
    }
}

PASS_EVIDENCE = {
    "sourcify_exact_match": True, "upgradeable": False,
    "owner_live": False, "has_pause": False, "identity_gated": False,
    "drainable_escrow": False, "blocked_transfers": False,
    "locked_exit": False, "refund_at_risk": False,
    "per_identity_limit": True, "owner_discretionary_timing": False,
    "lp_formed": True, "wash_trading": False,
    "open_code_documents_risks": True, "team_non_anonymous": True,
    "independent_audit": True, "liquidity_wbnb": 1.0,
    "paid_shares_sold": 10, "has_market_price": True,
}


def seed_lead(conn, contract, checked_at="2026-11-28T10:00:00+00:00",
              status="VERIFIED_FREE", free_left=100):
    """One fully verified + scored lead, as main.py would store it."""
    lead_id = upsert_lead(conn, contract, name="Test", source="x",
                          source_url="https://x.com/nhutqui2309",
                          first_seen="2026-11-28T09:00:00+00:00",
                          status=status)
    add_verification(conn, lead_id, {
        "checked_at": checked_at, "sourcify": "exact",
        "total_supply": 4212, "free_left": free_left, "quota_left": 2,
        "mint_price": 0, "paused": False,
        "owner": "0x0000000000000000000000000000000000000000",
        "status": "OK",
    })
    score = score_candidate(PASS_EVIDENCE)
    add_score(conn, lead_id, checked_at, score)
    return lead_id


class TestNormalizeSources(unittest.TestCase):
    def test_ok_and_error_entries(self):
        sources = normalize_sources({
            "sources": {
                "x": {"handle": "@nhutqui2309", "addresses": 2},
                "telegram:agentidcall": {"addresses": 1},
                "telegram:airdropcloudJP": {"error": "boom"},
            }
        })
        self.assertEqual(sources["x"],
                         {"status": "ok", "addresses": 2, "error": None})
        self.assertEqual(sources["telegram:agentidcall"],
                         {"status": "ok", "addresses": 1, "error": None})
        self.assertEqual(sources["telegram:airdropcloudJP"],
                         {"status": "error", "addresses": 0, "error": "boom"})

    def test_bare_telegram_error_expands_to_all_channels(self):
        # main.py records {"telegram": {"error": ...}} when the whole
        # channel scan raises; every channel inherits that error.
        sources = normalize_sources({"sources": {"telegram": {"error": "down"}}})
        for channel in ("agentidcall", "airdropcloudJP", "airdropfind",
                        "AIRDROPSATSETT"):
            self.assertEqual(sources["telegram:" + channel]["status"], "error")
            self.assertEqual(sources["telegram:" + channel]["error"], "down")

    def test_missing_sources_are_not_attempted_not_ok(self):
        sources = normalize_sources({"sources": {}})
        self.assertEqual(sources["x"]["status"], "error")
        self.assertIn("not attempted", sources["x"]["error"])
        self.assertEqual(sources["telegram:agentidcall"]["status"], "error")

    def test_no_summary_means_nothing_attempted(self):
        sources = normalize_sources(None)
        self.assertEqual(len(sources), 5)  # x + 4 telegram channels
        self.assertTrue(all(s["status"] == "error" for s in sources.values()))


class TestBuildSnapshot(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.db_path = os.path.join(self.tmp.name, "test.db")
        self.conn = init_db(self.db_path)

    def tearDown(self):
        self.conn.close()
        self.tmp.cleanup()

    def test_empty_db_all_sources_failed_still_writes_honest_snapshot(self):
        snap = build_snapshot(self.db_path, summary=ALL_ERROR_SUMMARY)
        self.assertEqual(snap["leads"], [])
        self.assertEqual(snap["lead_details"], {})
        self.assertEqual(snap["holdings"], [])
        self.assertEqual(snap["sources"]["x"]["status"], "error")
        self.assertEqual(snap["sources"]["telegram:agentidcall"]["status"],
                         "error")

    def test_wib_stamp_is_utc_plus_seven(self):
        snap = build_snapshot(self.db_path, summary=ALL_ERROR_SUMMARY)
        utc = datetime.fromisoformat(snap["generated_at"])
        wib = datetime.fromisoformat(snap["generated_at_wib"])
        # Aware subtraction converts to UTC first (difference 0), so
        # compare wall-clock readings instead: WIB reads 7h ahead.
        self.assertEqual(
            wib.replace(tzinfo=None) - utc.replace(tzinfo=None),
            timedelta(hours=7),
        )
        self.assertEqual(wib.utcoffset(), timedelta(hours=7))
        self.assertEqual(utc.utcoffset(), timedelta(0))

    def test_lead_detail_and_holding_from_db(self):
        seed_lead(self.conn, CONTRACT_A)
        add_holding(self.conn, CONTRACT_A, token_id="4211", name="Test #4211",
                    locked=1, floor_note="no verified floor")
        snap = build_snapshot(self.db_path, summary={
            "sources": {"x": {"handle": "@nhutqui2309", "addresses": 1}}})
        self.assertEqual(len(snap["leads"]), 1)
        lead = snap["leads"][0]
        # Lead shape matches app/src/lib/api.ts (+ last_checked_at).
        self.assertEqual(lead["contract"], CONTRACT_A)
        self.assertEqual(lead["status"], "VERIFIED_FREE")
        self.assertEqual(lead["score_total"], 100)
        self.assertEqual(lead["score_verdict"], "PASS")
        self.assertEqual(lead["free_left"], 100)
        self.assertEqual(lead["quota_left"], 2)
        self.assertEqual(lead["last_checked_at"], "2026-11-28T10:00:00+00:00")
        detail = snap["lead_details"][CONTRACT_A]
        self.assertEqual(detail["verification"]["sourcify"], "exact")
        self.assertEqual(detail["score"]["total"], 100)
        self.assertEqual(detail["score"]["verdict"], "PASS")
        self.assertEqual(len(snap["holdings"]), 1)
        self.assertEqual(snap["holdings"][0]["floor_note"],
                         "no verified floor")

    def test_no_summary_reports_sources_not_attempted(self):
        seed_lead(self.conn, CONTRACT_A)
        snap = build_snapshot(self.db_path, summary=None)
        self.assertEqual(len(snap["leads"]), 1)  # DB data still exported
        self.assertEqual(snap["sources"]["x"]["status"], "error")
        self.assertIn("not attempted", snap["sources"]["x"]["error"])


class TestCumulativeMerge(unittest.TestCase):
    def test_old_lead_kept_stale_with_old_stamp(self):
        old = {
            "id": 1, "contract": CONTRACT_A, "name": "Old", "source": "x",
            "source_url": "https://x.com/nhutqui2309",
            "first_seen": "2026-11-20T00:00:00+00:00", "status": "STALE",
            "score_total": None, "score_verdict": None,
            "free_left": None, "quota_left": None,
            "last_checked_at": "2026-11-20T01:00:00+00:00",
        }
        fresh = [{
            "id": 2, "contract": CONTRACT_B, "name": "New", "source": "x",
            "source_url": "https://x.com/nhutqui2309",
            "first_seen": "2026-11-28T00:00:00+00:00",
            "status": "VERIFIED_FREE", "score_total": 100,
            "score_verdict": "PASS", "free_left": 5, "quota_left": 1,
            "last_checked_at": "2026-11-28T10:00:00+00:00",
        }]
        merged = merge_leads(fresh, [old])
        self.assertEqual(len(merged), 2)
        kept = [lead for lead in merged if lead["contract"] == CONTRACT_A][0]
        self.assertEqual(kept["status"], "STALE")
        self.assertEqual(kept["last_checked_at"], "2026-11-20T01:00:00+00:00")

    def test_fresh_entry_wins_for_known_contract(self):
        old = {
            "id": 1, "contract": CONTRACT_A, "name": "Old", "source": "x",
            "source_url": None, "first_seen": "2026-11-20T00:00:00+00:00",
            "status": "STALE", "score_total": None, "score_verdict": None,
            "free_left": None, "quota_left": None,
            "last_checked_at": "2026-11-20T01:00:00+00:00",
        }
        fresh = [dict(old, status="VERIFIED_FREE", score_total=100,
                      score_verdict="PASS", free_left=5, quota_left=1,
                      last_checked_at="2026-11-28T10:00:00+00:00")]
        merged = merge_leads(fresh, [old])
        self.assertEqual(len(merged), 1)
        self.assertEqual(merged[0]["status"], "VERIFIED_FREE")
        self.assertEqual(merged[0]["last_checked_at"],
                         "2026-11-28T10:00:00+00:00")

    def test_details_merge_keeps_old_contracts(self):
        old_detail = {"id": 1, "contract": CONTRACT_A, "status": "STALE",
                      "verification": None, "score": None}
        merged = merge_details(
            {CONTRACT_B: {"id": 2, "contract": CONTRACT_B}},
            {CONTRACT_A: old_detail},
        )
        self.assertEqual(set(merged), {CONTRACT_A, CONTRACT_B})
        self.assertEqual(merged[CONTRACT_A]["status"], "STALE")

    def test_build_snapshot_merges_with_previous(self):
        previous = {
            "leads": [{
                "id": 1, "contract": CONTRACT_A, "name": "Old", "source": "x",
                "source_url": None, "first_seen": "2026-11-20T00:00:00+00:00",
                "status": "STALE", "score_total": None,
                "score_verdict": None, "free_left": None, "quota_left": None,
                "last_checked_at": "2026-11-20T01:00:00+00:00",
            }],
            "lead_details": {CONTRACT_A: {"id": 1, "contract": CONTRACT_A,
                                          "status": "STALE"}},
        }
        with tempfile.TemporaryDirectory() as tmp:
            db_path = os.path.join(tmp, "fresh.db")
            conn = init_db(db_path)
            try:
                seed_lead(conn, CONTRACT_B)
            finally:
                conn.close()
            snap = build_snapshot(db_path, summary=ALL_ERROR_SUMMARY,
                                  previous=previous)
        self.assertEqual(
            {lead["contract"] for lead in snap["leads"]},
            {CONTRACT_A, CONTRACT_B},
        )
        kept = [lead for lead in snap["leads"]
                if lead["contract"] == CONTRACT_A][0]
        self.assertEqual(kept["status"], "STALE")
        self.assertEqual(kept["last_checked_at"], "2026-11-20T01:00:00+00:00")


class TestSnapshotIO(unittest.TestCase):
    def test_write_and_reload_roundtrip(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "data", "snapshot.json")
            snap = {"generated_at": "2026-11-28T00:00:00+00:00", "leads": []}
            write_snapshot(snap, path)
            with open(path, encoding="utf-8") as handle:
                self.assertEqual(json.load(handle), snap)

    def test_missing_previous_snapshot_is_none(self):
        self.assertIsNone(
            load_previous_snapshot("/nonexistent/snapshot.json"))

    def test_corrupt_previous_snapshot_is_none_not_crash(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "snapshot.json")
            with open(path, "w", encoding="utf-8") as handle:
                handle.write("{not json")
            self.assertIsNone(load_previous_snapshot(path))


class TestExportCLI(unittest.TestCase):
    def test_cli_writes_snapshot_from_db_and_summary(self):
        with tempfile.TemporaryDirectory() as tmp:
            db_path = os.path.join(tmp, "test.db")
            conn = init_db(db_path)
            try:
                seed_lead(conn, CONTRACT_A)
            finally:
                conn.close()
            summary_path = os.path.join(tmp, "run.json")
            with open(summary_path, "w", encoding="utf-8") as handle:
                json.dump({"sources": {"x": {"addresses": 1}}}, handle)
            out_path = os.path.join(tmp, "snapshot.json")
            code = main(["--db", db_path, "--snapshot", out_path,
                         "--summary", summary_path])
            self.assertEqual(code, 0)
            with open(out_path, encoding="utf-8") as handle:
                snap = json.load(handle)
            self.assertEqual(len(snap["leads"]), 1)
            self.assertEqual(snap["sources"]["x"]["status"], "ok")
            self.assertEqual(snap["sources"]["x"]["addresses"], 1)

    def test_cli_missing_summary_file_fails_loudly(self):
        with tempfile.TemporaryDirectory() as tmp:
            db_path = os.path.join(tmp, "test.db")
            init_db(db_path).close()
            code = main(["--db", db_path,
                         "--snapshot", os.path.join(tmp, "s.json"),
                         "--summary", os.path.join(tmp, "nope.json")])
            self.assertEqual(code, 1)
            self.assertFalse(os.path.exists(os.path.join(tmp, "s.json")))


if __name__ == "__main__":
    unittest.main()
