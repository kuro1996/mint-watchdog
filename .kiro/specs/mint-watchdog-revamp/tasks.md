# Tasks — Mint Watchdog revamp (28 Nov 2026)

- [x] Redesign: light blue-white, one column, mobile-first (390px + 1280px
      verified, 0px overflow, screenshots in ~/workspace/kiroween/rombak-screenshots/)
- [x] Live-data pipeline: server/export_snapshot.py (cumulative merge,
      atomic write) + .github/workflows/data-refresh.yml (cron 15 min)
- [x] First real snapshot committed (21 leads, 2026-11-28T22:23 WIB)
- [x] Snapshot presentation layer: app/src/lib/snapshot.ts (+ NEEDS_HUMAN
      normalization), DataStamp, LeadCard, DemoBadge
- [x] Python tests 74/74 green (51 existing + 23 new), Next.js build 5/5
      pages, lint clean
- [x] Merge unrelated remote history (same content, different hashes) +
      push to origin main (commit 5846e64)
- [x] Methodology page /cara-kerja + llms.txt + BscScan/Sourcify links
- [x] This spec (requirements/design/tasks) + docs/KIRO-USAGE.md update
- [ ] data-refresh.yml on the remote (blocked: git token lacks `workflow`
      scope — install via GitHub web UI, see docs/LIVE-DATA.md)
- [ ] Verify Vercel redeploy serves the new design + snapshot.json
- [ ] New demo video from the new UI + Devpost description draft
      (prepared separately, applied only after Bos approves)
