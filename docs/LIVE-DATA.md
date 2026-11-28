# Live data — how the dashboard gets real numbers

Mint Watchdog is report-only, and the dashboard shows **real pipeline
output**, not demo fixtures. This page explains the chain that produces
`app/public/data/snapshot.json`, the static file the dashboard reads on
Vercel (where no Python API server runs).

## The chain

```
public X + Telegram pages
        │  server/main.py — one pass: ingest → verify → score → store
        ▼
SQLite (scratch DB in CI, server/store/mintwatch.db locally)
        │  server/export_snapshot.py — DB + run summary → snapshot.json
        ▼
app/public/data/snapshot.json  (committed to the repo)
        │  dashboard reads it as its live-data source
        ▼
Vercel (static; no API server, no NEXT_PUBLIC_API_URL needed)
```

1. **Ingest** (`server/ingest/`) — public pages only, no login: X
   `@nhutqui2309` and Telegram `agentidcall`, `airdropcloudJP`,
   `airdropfind`, `AIRDROPSATSETT`. Extracts `0x` contract addresses.
2. **Verify** (`server/verify/probe.py`) — multi-endpoint BSC RPC reads
   (Sourcify match, totalSupply, free left, quota, mint price, paused,
   owner). All endpoints failing → **STALE**, never "exhausted".
3. **Score** (`server/score/rubric.py`) — the 100-point rubric.
   Drainable escrow alone → hard cap 40, **AVOID**. Missing evidence →
   **NEEDS HUMAN**. Nothing is guessed.
4. **Store** (`server/store/db.py`) — SQLite: leads, verifications,
   scores, alerts, holdings.
5. **Export** (`server/export_snapshot.py`) — writes the snapshot (see
   schema below). Leads are **cumulative** across runs (see below).

## Refresh cadence

`.github/workflows/data-refresh.yml` — every 15 minutes (`*/15 * * * *`)
plus manual `workflow_dispatch`:

1. Checkout, Python 3.12, `pip install pycryptodome`.
2. `python3 server/main.py --db /tmp/mintwatch-refresh.db` — the DB is
   scratch in `/tmp` and is **never committed** (`.db` is gitignored).
   Its stdout (the `run()` summary JSON) is saved to
   `/tmp/run-summary.json`.
3. `python3 server/export_snapshot.py --db … --summary … --snapshot
   app/public/data/snapshot.json` — merges with the snapshot already
   in the repo, so leads accumulate.
4. Commit **only if the snapshot changed**
   (`git add` + `git diff --cached --quiet`, message
   `[data] refresh snapshot <UTC time> [skip ci]`), then push with
   `GITHUB_TOKEN`. No extra secrets.

The workflow triggers **only** on schedule + manual dispatch — never
on push — so a data commit can never trigger another run (no loop).
`[skip ci]` is belt-and-braces for the same reason.

Run it locally:

```bash
python3 server/main.py > /tmp/run-summary.json
python3 server/export_snapshot.py --summary /tmp/run-summary.json
python3 -m unittest discover   # 74 tests, must all pass
```

## Snapshot schema

```jsonc
{
  "generated_at": "<ISO UTC>",
  "generated_at_wib": "<ISO +07:00>",          // WIB = UTC+7
  "sources": {
    "x": {"status": "ok"|"error", "addresses": 0, "error": null},
    "telegram:agentidcall": {"status": "ok", "addresses": 20, "error": null},
    "telegram:airdropcloudJP": {"status": "ok", "addresses": 0, "error": null},
    "telegram:airdropfind": {"status": "ok", "addresses": 0, "error": null},
    "telegram:AIRDROPSATSETT": {"status": "ok", "addresses": 0, "error": null}
  },
  "leads": [ /* Lead, exactly as in app/src/lib/api.ts, plus ... */ ],
  "lead_details": { "<contract>": { /* LeadDetail, as in api.ts */ } },
  "holdings": [ /* Holding, as in app/src/lib/api.ts */ ]
}
```

Each `Lead` carries one extra field beyond `api.ts`:
`last_checked_at` — the lead's latest verification `checked_at`
(falling back to the latest score `scored_at`), or `null` if it was
never verified. It is **never** "now": a stamp must reflect an actual
read.

## Cumulative leads (nothing is deleted, nothing is re-stamped)

The exporter reads the previous `snapshot.json` first:

- A lead found in this run **replaces** its old entry (fresh status,
  score, verification, `last_checked_at`).
- A lead **only** in the old snapshot is kept exactly as stored —
  including a `STALE` status and its old `last_checked_at`. A failed
  re-verification never deletes a lead and never makes it look fresh.
- `lead_details` merge the same way (fresh wins per contract).

## What happens when a source fails

| Failure | Snapshot says | Dashboard shows |
|---|---|---|
| X page fetch fails (403/blocked/unreachable — empty response) | `"x": {"status": "error", "addresses": 0, "error": "<reason>"}` | source error, not "0 leads" |
| One Telegram s-page fetch fails | `"telegram:<channel>": {"status": "error", …}` for that channel only; the other three still report | per-channel error |
| Whole Telegram scan raises | bare `"telegram": {"error": …}` in the summary expands to an error for **all four** channels | all channels error |
| BSC RPC fails for a candidate | lead status **STALE**, verification `status: "STALE"`, old stamp kept | STALE badge, never "exhausted" |
| All sources fail / no leads at all | `leads: []`, `lead_details: {}`, sources all `error` | empty state with honest errors — **never** demo fixtures |
| Export runs without a run summary (`--summary` omitted) | every source `"error": "not attempted in this run"` | sources not attempted |
| `--summary` path given but unreadable | export exits non-zero, writes **nothing** | previous snapshot stays |

Notes:

- An X page that loads but shows no addresses is `"ok", 0` — X renders
  most content via JS, so "nothing visible" is not "no leads". Only an
  empty (failed) fetch is an error.
- A Telegram channel whose s-page loads but contains no `0x` address
  is `"ok", 0` for the same reason.
- `totalSupply` / `free_left` / `quota_left` are uint256 and can exceed
  SQLite's signed 64-bit INTEGER (seen live: totalSupply 6e27). Such
  values are stored as `null` ("unknown") instead of crashing the run.
- A re-seen lead keeps its real id: `upsert_lead` uses
  `RETURNING id`, because `cursor.lastrowid` after an
  `ON CONFLICT DO UPDATE` returns a stale rowid (found live
  2026-11-28 — the verification insert then died on a FOREIGN KEY
  failure).
- The pipeline is slow on flaky networks: one full pass over ~20
  addresses took ~7.5 minutes on the build VM (each view call retries
  up to 10 RPC endpoints × 5 s). The 15-minute cron leaves room for
  that; a run that overruns simply commits on the next tick.

## First real snapshot

Generated 2026-11-28 ~22:23 WIB from a live pipeline run
(`run_at` 2026-11-28T15:15:52Z): **21 leads** — 13 STALE, 7
UNVERIFIED (rubric NEEDS HUMAN), 1 VERIFIED_FREE (Lumen #1500, from
2026-11-13). Sources: X ok / 0 addresses (page loaded, no contracts
visible), `agentidcall` ok / 20 addresses, the other three Telegram
channels ok / 0. Holdings: Lumen #1500, "no verified floor".

## Catatan: file workflow belum di remote (2026-11-28)

`data-refresh.yml` sudah ditulis dan tervalidasi, TAPI belum bisa di-push
lewat token git yang tersedia: GitHub menolak push file workflow dari
OAuth App tanpa scope `workflow` ("refusing to allow an OAuth App to
create or update workflow ... without `workflow` scope").

Cara memasangnya (pilih satu):
1. **GitHub web UI (paling cepat):** buka repo kuro1996/mint-watchdog →
   `.github/workflows/` → Add file → Create new file → nama
   `data-refresh.yml` → tempel isi file dari `~/workspace/kiroween/data-refresh.yml`
   → Commit directly to main. Setelah itu cek tab Actions → jalankan manual
   sekali via `workflow_dispatch` untuk membuktikan cron jalan.
2. Atau refresh token `gh` dengan scope `workflow` (`gh auth refresh -s workflow`)
   lalu push ulang file ini.

Selama workflow belum terpasang, snapshot.json yang ter-commit di repo
tetap tersaji sebagai data live (dengan stempel waktu jujur), tapi TIDAK
akan ter-refresh otomatis tiap 15 menit.
