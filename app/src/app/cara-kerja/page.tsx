import Link from "next/link";

const CHECKS = [
  {
    name: "Lead intake",
    what: "Public X (@nhutqui2309) and Telegram posts (agentidcall, airdropcloudJP, airdropfind, AIRDROPSATSETT) are read without login. Only contract addresses are extracted — never guessed.",
  },
  {
    name: "Sourcify match",
    what: "The contract source must match what is deployed on BSC (exact match). No match means the code cannot be trusted, whatever the post claims.",
  },
  {
    name: "On-chain state",
    what: "totalSupply, free supply left, quota per wallet, mint price, paused flag, and owner are read live from BSC over several public RPC endpoints with fallback.",
  },
  {
    name: "100-point rubric",
    what: "Security (30), Investor Protection (25), Anti-Manipulation (20), Transparency (15), Market Viability (10). Anything not verified scores 0 and is listed as missing — never guessed.",
  },
  {
    name: "Hard cap 40 — AVOID",
    what: "A drainable escrow alone caps the score at 40 and forces AVOID. Do not mint or buy an AVOID, even if the mint itself is free.",
  },
  {
    name: "Preview traps, as code",
    what: "The known Binance wallet preview pitfalls are encoded as rules: clean fields live under data.simulationResult, risks is a dict, balanceChanges uses contractAddress, ERC20 changes compare via Decimal, and the real tokenId comes only from the receipt Transfer log.",
  },
  {
    name: "Receipt rule",
    what: "A win counts only on receipt status 0x1 plus the token proven in the wallet. A preview-predicted tokenId is never reported as the minted one.",
  },
];

export default function HowItWorksPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold text-black">How verification works</h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-700">
        Seven independent checks, each with its own evidence. A lead is only
        shown as a verified free mint when every check that can run has run —
        and anything unknown is shown as unknown, never filled in.
      </p>

      <div className="mt-4 space-y-3">
        {CHECKS.map((c, i) => (
          <section
            key={c.name}
            className="rounded-xl border border-blue-200 bg-white p-4"
          >
            <h2 className="text-base font-bold text-black">
              {i + 1}. {c.name}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-700">
              {c.what}
            </p>
          </section>
        ))}
      </div>

      <section className="mt-4 rounded-xl border border-blue-200 bg-white p-4">
        <h2 className="text-base font-bold text-black">Honesty rules</h2>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-relaxed text-slate-700">
          <li>A failed read is STALE, never proof that a mint is closed or exhausted.</li>
          <li>No price is invented. &ldquo;No verified floor&rdquo; means exactly that.</li>
          <li>Demo examples are labelled as demo, never counted as live leads.</li>
          <li>
            The live data feed is a public JSON file —{" "}
            <a
              href="/data/snapshot.json"
              className="font-semibold text-blue-700 underline"
            >
              /data/snapshot.json
            </a>{" "}
            — refreshed every 15 minutes, with an honest timestamp and
            per-source status on the{" "}
            <Link href="/" className="font-semibold text-blue-700 underline">
              lead feed
            </Link>
            .
          </li>
        </ul>
      </section>

      <section className="mt-4 rounded-xl border border-blue-200 bg-white p-4">
        <h2 className="text-base font-bold text-black">Read the code</h2>
        <p className="mt-1 text-sm leading-relaxed text-slate-700">
          Pipeline (ingest → verify → score → store):{" "}
          <a
            href="https://github.com/kuro1996/mint-watchdog/blob/main/server/main.py"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-blue-700 underline"
          >
            server/main.py
          </a>
          . Rubric:{" "}
          <a
            href="https://github.com/kuro1996/mint-watchdog/blob/main/server/score/rubric.py"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-blue-700 underline"
          >
            server/score/rubric.py
          </a>
          . Preview rules:{" "}
          <a
            href="https://github.com/kuro1996/mint-watchdog/blob/main/server/score/preview.py"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-blue-700 underline"
          >
            server/score/preview.py
          </a>
          . The whole repo is public:{" "}
          <a
            href="https://github.com/kuro1996/mint-watchdog"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-blue-700 underline"
          >
            github.com/kuro1996/mint-watchdog
          </a>
          .
        </p>
      </section>
    </div>
  );
}
