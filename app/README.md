# app/ — Week 2 placeholder

The Next.js dashboard (App Router + Tailwind) lives here in **Week 2**
(spec §5, §7: 22–28 Nov 2026).

Planned pages:

- `/` — live lead feed (newest first) + alert banner
- `/candidate/[contract]` — on-chain verification panel + rubric score
  breakdown + preview-clean display
- `/holdings` — held NFTs/tokens with lock status ("no verified floor"
  when no price is verified)
- Gas widget — read-only BNB balance + last-mint gas estimate

Hard rules (from `.kiro/steering/product.md`): report-only — no mint
button, no wallet connect, no signing, no private keys. Nothing in this
folder may ever broadcast a transaction.

Week 1 intentionally ships only this placeholder so the backend pipeline
(`server/`) can be built, tested, and frozen first.
