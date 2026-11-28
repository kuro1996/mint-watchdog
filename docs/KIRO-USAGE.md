# How Kiro was used — Mint Watchdog

(For the Devpost submission's Kiro-usage write-up; expand in Week 3 with
the actual credit usage once the dashboard is built.)

## What Kiro did

- **Spec-driven build (Week 1, this repo).** The project was specified
  first in `.kiro/specs/mint-watchdog/` (requirements → design → tasks)
  and `.kiro/specs/rubric-scorer/`, then implemented against those
  specs. The spec files are the source of truth; the code follows them.
- **Steering.** `.kiro/steering/product.md`, `tech.md`, and
  `structure.md` carry the hard rules Kiro enforces on every change:
  report-only, never auto-mint/sell/sign, never guess a price or a
  score, a failed read is STALE never EXHAUSTED.
- **Hooks.** `.kiro/hooks/on-save-run-tests.json` runs the unit suite on
  save; `.kiro/hooks/before-commit-verify.json` runs the suite plus a
  secret/signature grep before any commit.
- **Custom agents.** `.kiro/agents/verifier.md` (on-chain verification
  rules) and `.kiro/agents/rubric-reviewer.md` (rubric review rules).
- **MCP.** `.kiro/settings/mcp.json` configures the github, filesystem,
  and fetch servers (config only, no credentials).

## What Kiro did NOT do

- No wallet was connected, no transaction was signed or broadcast, no
  account was created, no money was spent. The app is report-only by
  design, and Kiro never touched a private key or seed phrase (none
  exists in this repo).

## Credits

- Free credits requested via the Kiroween process (request by
  2026-12-01 12:00 PT; redeem by 2026-12-04). Exact credit usage to be
  recorded here in Week 3 from the Kiro console.

## Revamp (28 Nov 2026) — what Kiro-driven agents did

- **Spec-driven redesign.** The revamp was specified first
  (`.kiro/specs/mint-watchdog-revamp/`: requirements → design → tasks),
  then implemented by two parallel agents (design + live-data pipeline)
  under a coordinator, against that spec — the same spec-first pattern as
  Week 1.
- **Live data pipeline.** The agents added `server/export_snapshot.py`
  (cumulative snapshot merge, atomic write), a GitHub Actions cron
  (`.github/workflows/data-refresh.yml`, every 15 min), 23 new tests
  (suite now 74/74 green), and fixed two real bugs the first live run
  exposed (SQLite uint256 overflow → null; `upsert_lead` returning the
  wrong id — fixed with `RETURNING id`).
- **Design + honesty.** Light blue-white redesign (mobile-first, 0px
  overflow at 390px, verified with screenshots), honest timestamp +
  per-source status, methodology page, `llms.txt`, BscScan/Sourcify
  verify-yourself links. No fixture is ever shown as live data.
- **Steering held.** Every change kept the hard rules: report-only, no
  mint/claim/sell/sign/wallet code, rubric + hard cap untouched, no
  secrets, no paid service.
