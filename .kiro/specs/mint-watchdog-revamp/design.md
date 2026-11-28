# Design — Mint Watchdog revamp (28 Nov 2026)

## Data flow

```
public X + Telegram pages ─┐
                           ├─ server/main.py (ingest → verify → score → store, SQLite)
BSC RPC + Sourcify ────────┘
        │
        ▼
server/export_snapshot.py ──► app/public/data/snapshot.json
        │                              │  (committed; Vercel redeploys on push)
        │   GitHub Actions cron 15 min │  (workflow file: .github/workflows/
        │   re-runs the pipeline and   │   data-refresh.yml — see docs/LIVE-DATA.md
        │   commits a fresh snapshot   │   for the token-scope install note)
        ▼                              ▼
   docs/LIVE-DATA.md            Next.js dashboard (static)
                                app/src/lib/snapshot.ts reads /data/snapshot.json,
                                normalizes server verdicts (NEEDS_HUMAN → NEEDS HUMAN),
                                falls back to labelled demo fixtures when absent.
```

## UI

- Light theme: background `#eef4fb`, cards white, header blue-700,
  text black/slate-700. One system font stack everywhere.
- Single column, max width 672px (`max-w-2xl`), mobile-first.
- Components: `DataStamp` (honest timestamp + per-source status),
  `LeadCard` (+ uniform `DemoBadge`), `StatusBadge`, `GasWidget`
  (unchanged logic: live BSC RPC from the browser, read-only).
- New page `/cara-kerja` (methodology) + `public/llms.txt`.

## Decisions

- Snapshot is a committed static file, not a hosted API: zero hosting
  cost, zero new secrets, Vercel serves it on every redeploy. The 15-min
  cron commits a fresh snapshot, which triggers a redeploy.
- Leads accumulate across runs (merge by contract, keep `last_checked_at`);
  stale leads are kept with their old stamp, never deleted or faked fresh.
- Verdict vocabulary is normalized at the snapshot presentation boundary
  only — the server rubric is untouched.
- The uncommitted WatchdogPass WIP (undeployed registry) was moved to
  branch `wip/watchdogpass` and removed from this revamp: a panel that can
  only say "not deployed" adds confusion for judges.
