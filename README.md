# Mint Watchdog

**A report-only dashboard for free Binance Agent ID mints on BSC.**
Built for Kiroween 2026 (Frankenstein category).

Free-mint hunters miss 15-minute windows, burn gas on unverified mints,
and get misled by preview-predicted token IDs. Mint Watchdog pulls leads
from public X and Telegram pages, verifies each contract on-chain, scores
it with a 100-point rubric, and shows open windows, verification, and
holdings in one place — and **never mints, claims, sells, signs, or
connects a wallet**.

## What it does (Week 1)

1. **Ingest** — reads public pages of X `@nhutqui2309` and Telegram
   channels `agentidcall`, `airdropcloudJP`, `airdropfind`,
   `AIRDROPSATSETT`. No login, no session tokens, no join, no post.
2. **Verify** — multi-endpoint BSC RPC reads (with fallback and a 5 s
   timeout): Sourcify exact-match check, totalSupply, free left, quota
   per wallet, mint price, paused, owner. All endpoints failing → status
   **STALE**, never "exhausted".
3. **Score** — the 100-point rubric as pure code (Security 30, Investor
   Protection 25, Anti-Manipulation 20, Transparency 15, Market
   Viability 10). Drainable Escrow + Blocked Transfers → **Hard Cap 40,
   AVOID**. Missing data → **NEEDS HUMAN**. Nothing is guessed.
4. **Preview rules** — the baw preview pitfalls are encoded as code
   (`server/score/preview.py`): clean fields live under
   `data.simulationResult`, risks is a dict, `balanceChanges` uses
   `contractAddress`, ERC20 float changes compare via `Decimal`, the real
   tokenId comes only from the receipt Transfer log, a win counts only
   on receipt status `0x1`. The app does **not** call baw itself.
5. **Store** — SQLite (`server/store/mintwatch.db`): leads,
   verifications, scores, alerts, holdings.
6. **Read-only API** — `GET /health`, `GET /leads`, `GET /scores`.
   No POST/PUT/DELETE routes exist by design.

## Run locally (Week 1)

```bash
# from the repo root
python3 -m unittest discover -s tests -t . -v   # 39 tests, must all pass

python3 server/main.py --no-network   # report DB state only (no network)
python3 server/main.py                # full pass: ingest -> verify -> score -> store
python3 server/api.py --port 8000     # read-only API on http://127.0.0.1:8000
```

Requirements: Python 3.12, `pycryptodome` (Keccak-256 only — stdlib
hashlib has SHA3-256, which is **not** Keccak). Everything else is
stdlib; no FastAPI in Week 1 (see `server/requirements.txt`).

## Security limits — read this first

- **Report-only.** No auto-mint, no auto-sell, no wallet connect, no
  signing, no private keys or seeds anywhere in this repo.
- **No invented prices.** Where no floor/price is verified, the dashboard
  shows "no verified floor".
- **A failed read is STALE.** One failed RPC call never proves a mint is
  closed or exhausted; the app retries other endpoints and says STALE.
- **A win counts only on receipt 0x1 + token proven in the wallet.**
  The preview-predicted tokenId is never reported as the minted one
  (real examples: Zeroday predicted #167, actual #169; Lumen predicted
  #182, actual #271).

## Layout

```
.kiro/                 Kiro specs, steering, hooks, agents, MCP settings
app/                  Week 2 placeholder (Next.js dashboard)
server/
  ingest/             X + Telegram public-page readers
  verify/             BSC RPC (multi-endpoint), Sourcify, on-chain probe
  score/              100-point rubric + baw preview rules
  store/              SQLite (mintwatch.db, gitignored)
  main.py             ingest -> verify -> score -> store pipeline
  api.py              read-only HTTP API (stdlib http.server)
tests/                39 unit tests (scorer, RPC fallback, preview, store, ingest)
docs/                 DEMO.md (demo script), KIRO-USAGE.md
```

## Status

Week 1 done (repo + `/.kiro` + port of the watchers/readers). Week 2:
Next.js dashboard (`app/`) + deploy. See `.kiro/specs/mint-watchdog/tasks.md`.
