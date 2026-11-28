# Requirements — Mint Watchdog revamp (28 Nov 2026)

Total redesign + live data for the Kiroween 2026 Frankenstein entry, built
on the submitted 14 Nov 2026 codebase. Submission identity unchanged
(name Mint Watchdog, category Frankenstein, project 1302245).

## Functional

1. **New design (user's taste, proven on DesaAI):** light blue-white,
   black text, one column, readable on a phone, function-led titles, no
   jargon, one font everywhere. Zero horizontal overflow at 390px.
2. **Live data, not fixtures:** the dashboard reads a public JSON snapshot
   (`/data/snapshot.json`) written by a GitHub Actions cron every 15 min
   (ingest → verify → score → export). Fixtures stay only as clearly
   labelled demo examples, never counted as live leads.
3. **Honest timestamp + per-source status** on the feed ("Data diperbarui
   … WIB", X / Telegram / BSC each ok/error). A failed source is STALE,
   never "exhausted"; a missing snapshot falls back to labelled demo.
4. **Methodology page** ("How it works"): the 7 independent checks, the
   rubric, the hard cap, the preview traps, the receipt rule — with links
   to the code.
5. **Agent-readable:** public `llms.txt` + the snapshot JSON as a
   machine-readable feed (AgentReady-inspired: answers in the open, honest
   status, no agent blocking).
6. **Verify-yourself links** on every candidate: BscScan + Sourcify.

## Non-functional (hard rules, unchanged)

- Report-only, always: no mint/claim/sell/sign/wallet-connect code.
- Rubric 100 points + drainable-escrow-alone = hard cap 40, AVOID.
- No secrets in the repo; no paid service; no login/OTP/key from the user.
- Tests stay green (Python suite + Next.js build + lint).
- No Devpost edit in this revamp (draft + new video prepared separately).
