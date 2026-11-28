"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import StatusBadge from "@/components/StatusBadge";
import { DemoBadge } from "@/components/LeadCard";
import { fetchLeadDetail, isAddress, type LeadDetail } from "@/lib/api";
import { fetchSnapshotLeadDetail } from "@/lib/snapshot";
import { findDemoCandidate } from "@/lib/demo";

const CATEGORY_LABELS: {
  key: keyof NonNullable<LeadDetail["score"]>["categories"];
  label: string;
  max: number;
}[] = [
  { key: "security", label: "Security", max: 30 },
  { key: "investor_protection", label: "Investor protection", max: 25 },
  { key: "anti_manipulation", label: "Anti-manipulation", max: 20 },
  { key: "transparency", label: "Transparency", max: 15 },
  { key: "market_viability", label: "Market viability", max: 10 },
];

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-slate-200 py-2 text-sm last:border-0">
      <span className="shrink-0 text-slate-600">{label}</span>
      <span className="min-w-0 break-words font-mono text-right text-black">{value}</span>
    </div>
  );
}

function Card({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-300 bg-white p-4 shadow-sm">
      <h2 className="text-lg font-bold text-black">{title}</h2>
      {children}
    </section>
  );
}

export default function CandidatePage({
  params,
}: {
  params: Promise<{ contract: string }>;
}) {
  const { contract } = use(params);
  const [detail, setDetail] = useState<LeadDetail | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Live snapshot first, then the read-only API, then the labelled
      // demo fixture. A missing lead is not an AVOID verdict.
      const fromSnapshot = await fetchSnapshotLeadDetail(contract);
      let found: LeadDetail | null = fromSnapshot;
      let demo = false;
      if (!found && isAddress(contract)) {
        found = await fetchLeadDetail(contract);
      }
      if (!found) {
        const d = findDemoCandidate(contract);
        if (d) {
          found = d;
          demo = true;
        }
      }
      if (!cancelled) {
        setDetail(found);
        setIsDemo(demo);
        setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [contract]);

  if (!loaded) {
    return <p className="text-sm text-slate-700">Loading…</p>;
  }

  if (!detail) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-black">Candidate not found</h1>
        <p className="text-sm leading-relaxed text-slate-700">
          No lead with contract{" "}
          <span className="break-all font-mono">{contract}</span> is in the
          live snapshot or database, and it is not one of the demo examples.
          A missing lead is not an AVOID verdict — it only means this
          dashboard has no data for it. Check the contract on BscScan and
          Sourcify yourself before anything else.
        </p>
        <Link href="/" className="text-sm font-semibold text-blue-700 underline">
          ← Back to the lead feed
        </Link>
      </div>
    );
  }

  const ver = detail.verification;
  const score = detail.score;
  const preview = isDemo
    ? findDemoCandidate(contract)?.preview
    : undefined;

  return (
    <div className="space-y-5">
      <div>
        <Link
          href="/"
          className="text-sm font-semibold text-blue-700 underline"
        >
          ← Back to the lead feed
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-black">
          {detail.name ?? detail.contract}
        </h1>
        <p className="mt-1 break-all font-mono text-xs text-slate-600">
          {detail.contract}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <StatusBadge status={detail.status} />
          {isDemo && <DemoBadge />}
          {score && (
            <span className="text-sm font-bold text-black">
              Score {score.total}/100 · {score.verdict}
              {score.hard_cap_applied && " · HARD CAP 40 APPLIED"}
            </span>
          )}
        </div>
        {isDemo && (
          <p className="mt-2 rounded-lg border border-sky-300 bg-sky-50 px-3 py-2 text-sm font-semibold text-sky-900">
            Contoh demo — bukan data live. Mint nyata 2026-11-13/14, jendela
            mint-nya sudah tutup.
          </p>
        )}
        {detail.source_url && (
          <p className="mt-2 text-sm">
            <a
              href={detail.source_url}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-blue-700 underline"
            >
              Original post ({detail.source ?? "source"})
            </a>
          </p>
        )}
      </div>

      <Card title="On-chain verification">
        {!ver ? (
          <p className="mt-2 text-sm leading-relaxed text-slate-700">
            No verification read yet — status is UNVERIFIED, not free and
            not exhausted. A failed read is STALE, never proof of anything.
          </p>
        ) : (
          <div className="mt-2">
            <Row label="Sourcify match" value={ver.sourcify ?? "unknown"} />
            <Row
              label="Total supply"
              value={
                ver.total_supply === null ? "unknown" : String(ver.total_supply)
              }
            />
            <Row
              label="Free supply left"
              value={ver.free_left === null ? "unknown" : String(ver.free_left)}
            />
            <Row
              label="Quota per wallet left"
              value={
                ver.quota_left === null ? "unknown" : String(ver.quota_left)
              }
            />
            <Row
              label="Mint price"
              value={
                ver.mint_price === null
                  ? "unknown"
                  : ver.mint_price === "0"
                    ? "0 BNB (free, gas only)"
                    : `${ver.mint_price} BNB`
              }
            />
            <Row
              label="Paused"
              value={ver.paused === null ? "unknown" : ver.paused ? "yes" : "no"}
            />
            <Row label="Owner" value={ver.owner ?? "unknown"} />
            <Row
              label="Owner renounced?"
              value={
                ver.owner === null
                  ? "unknown"
                  : ver.owner === "0x0000000000000000000000000000000000000000"
                    ? "yes (zero address)"
                    : "no — live owner (see rubric deduction)"
              }
            />
            <p className="mt-2 text-xs text-slate-600">
              Last read: {ver.checked_at ?? "unknown"} · BSC chain 56 ·
              multi-endpoint RPC with fallback.
            </p>
            <p className="mt-2 text-sm">
              <a
                href={`https://bscscan.com/address/${detail.contract}`}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-blue-700 underline"
              >
                Check on BscScan
              </a>
              {" · "}
              <a
                href={`https://repo.sourcify.dev/contracts/full_match/56/${detail.contract}/`}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-blue-700 underline"
              >
                Check on Sourcify
              </a>
            </p>
          </div>
        )}
      </Card>

      <Card title="Rubric — 100 points">
        {!score ? (
          <p className="mt-2 text-sm leading-relaxed text-slate-700">
            Not scored yet. Missing data is never guessed — it becomes
            NEEDS HUMAN.
          </p>
        ) : (
          <div className="mt-2 space-y-3">
            {CATEGORY_LABELS.map(({ key, label, max }) => {
              const value = score.categories[key];
              return (
                <div key={key}>
                  <div className="flex justify-between text-sm text-black">
                    <span>{label}</span>
                    <span className="font-mono font-semibold">
                      {value}/{max}
                    </span>
                  </div>
                  <div className="mt-1 h-2.5 rounded-full bg-slate-200">
                    <div
                      className={`h-2.5 rounded-full ${
                        score.verdict === "AVOID"
                          ? "bg-red-600"
                          : "bg-emerald-600"
                      }`}
                      style={{ width: `${(value / max) * 100}%` }}
                    />
                  </div>
                </div>
              );
            })}
            <p className="text-sm text-black">
              Verdict:{" "}
              <strong
                className={
                  score.verdict === "AVOID"
                    ? "text-red-700"
                    : score.verdict === "NEEDS HUMAN"
                      ? "text-amber-700"
                      : "text-emerald-700"
                }
              >
                {score.verdict}
              </strong>
              {score.hard_cap_applied &&
                " — Hard Cap 40: Drainable Escrow. AVOID = do not mint or buy, even if free."}
            </p>
            {score.reasons.length > 0 && (
              <div>
                <h3 className="text-sm font-bold text-black">Deductions</h3>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-700">
                  {score.reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
            {score.missing.length > 0 && (
              <p className="text-sm font-semibold text-amber-800">
                Could not be determined (not guessed):{" "}
                {score.missing.join(", ")}
              </p>
            )}
            <p className="text-xs text-slate-600">
              Scored: {score.scored_at ?? "unknown"}
              {score.note ? ` · ${score.note}` : ""}
            </p>
          </div>
        )}
      </Card>

      <Card title="Preview-clean check (baw, value-0)">
        {!preview ? (
          <p className="mt-2 text-sm leading-relaxed text-slate-700">
            No preview imported for this candidate yet. A preview is a
            simulation, not a mint — and it never guarantees a tokenId.
          </p>
        ) : (
          <div className="mt-2 space-y-2 text-sm text-black">
            <p>
              Result:{" "}
              <strong
                className={preview.clean ? "text-emerald-700" : "text-red-700"}
              >
                {preview.clean ? "CLEAN" : "DIRTY — do not broadcast"}
              </strong>
            </p>
            <p className="text-slate-700">{preview.balanceChanges}</p>
            <p className="text-slate-700">{preview.risks}</p>
            <p className="break-all font-mono text-xs text-slate-600">
              requestId {preview.requestId} · simulated {preview.simulatedAt}
            </p>
            {preview.txHash && (
              <p className="break-all font-mono text-xs text-slate-600">
                tx {preview.txHash}
                {preview.gasUsed > 0 &&
                  ` · gas used ${preview.gasUsed.toLocaleString()}`}
              </p>
            )}
            <div className="rounded-lg border border-amber-400 bg-amber-50 px-3 py-2 text-amber-900">
              FCFS warning — the preview tokenId is only a prediction. The
              real tokenId comes from the receipt Transfer log.
              {preview.predictedTokenId && preview.actualTokenId && (
                <>
                  {" "}
                  Example: predicted #{preview.predictedTokenId}, actual #
                  {preview.actualTokenId}
                  {preview.predictedTokenId === preview.actualTokenId
                    ? " (matched this time)"
                    : " (drifted in the race — Zeroday predicted #167, actual #169)"}
                  .
                </>
              )}
            </div>
          </div>
        )}
      </Card>

      <p className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm leading-relaxed text-slate-700 shadow-sm">
        Report-only: there is no mint button on this page on purpose. If
        you decide to mint, do it from your own wallet after your own
        check — this dashboard never signs or sends anything.
      </p>
    </div>
  );
}
