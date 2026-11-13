# app/ — Mint Watchdog dashboard (Week 2)

Next.js (App Router) + Tailwind v4. **Report-only**: no mint button, no
wallet connect, no signing, no private keys, no transaction anywhere in
this folder.

## Pages

- `/` — live lead feed (newest first) from the read-only API, status
  badges `NEW → VERIFYING → VERIFIED FREE / PAID / EXHAUSTED / AVOID /
  UNVERIFIED / STALE`, an alert banner when a candidate is VERIFIED FREE
  + rubric PASS + free supply and quota left, plus the gas widget.
  Polls the API every 60 s; shows last-checked time and STALE when the
  API is unreachable (a failed read never means exhausted).
- `/candidate/[contract]` — on-chain verification panel (Sourcify match,
  totalSupply, free left, quota left, mint price, paused, owner +
  renounced?), rubric breakdown (5 categories, per-deduction reasons,
  verdict PASS / AVOID / NEEDS HUMAN, Hard Cap 40 flag), and the
  preview-clean display with the FCFS warning: the preview tokenId is
  only a prediction; the real tokenId comes from the receipt Transfer log.
- `/holdings` — held NFTs/tokens with lock status. Where no price is
  verified it says **"no verified floor"** — never an invented number.

## Demo data

`src/lib/demo.ts` holds three real mints from the spec as clearly
labelled fixtures, so the dashboard is demonstrable with an empty live
feed: Lumen Findings FIND #1500 (Case 6, preview #1500 = actual #1500),
Zeroday Bunker #169 (preview #167 vs actual #169), TEGONG MIAO
+10,000,000 (locked until sellout). Demo data is separate from live API
data and marked `DEMO EXAMPLE` in the UI.

## Run locally

```bash
# Terminal 1 — the Week 1 read-only API (repo root)
python3 server/api.py --port 8000

# Terminal 2 — the dashboard (this folder)
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm run start    # serve the production build
npm run lint     # ESLint (Next flat config)
```

The dashboard reads `GET /health`, `/leads`, `/leads/<contract>`,
`/holdings` from the API. Point it elsewhere with:

```bash
NEXT_PUBLIC_API_URL=https://your-api.example npm run build
```

Default: `http://localhost:8000`.

## Deploy (free)

Vercel (preferred):

```bash
npx vercel --prod
```

This needs a Vercel login. An anonymous temporary deploy is possible
without an account (`npx vercel deploy --prod --temporary --yes`) —
it lives ~1 hour and the CLI prints a claim link; claim it from the
user's Vercel account to keep it, then set `NEXT_PUBLIC_API_URL` in the
Vercel project settings to the public URL of the read-only API (the
stdlib `server/api.py` needs its own host; the dashboard alone serves
the UI and the demo fixtures). If you have no public API host yet, the
dashboard still works — it shows STALE for live data and the demo
examples.

Note: Vercel refuses to deploy vulnerable Next.js versions — keep
`next` on a patched release (15.5.29 as of 2026-11-14; `npm install
next@15.5.29 eslint-config-next@15.5.29 react@19.2.1 react-dom@19.2.1`
fixed the first deploy attempt, which 15.5.4 was rejected for).

Alternative: any static/Node host that runs `npm run build && npm run
start` (Cloudflare Pages needs the OpenNext adapter; plain Node hosting
is simpler for this app).

## Hard rules

- No `eth_sendTransaction`, no `baw … execute`, no EIP-712 signing, no
  key handling. The repo pre-commit hook greps for these.
- No invented prices or scores. Missing data → "no verified floor" /
  NEEDS HUMAN, with the missing fields listed.
- A failed read is STALE, never EXHAUSTED.
