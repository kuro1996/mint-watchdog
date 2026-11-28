"use client";

import { useEffect, useState } from "react";
import GasWidget from "@/components/GasWidget";
import DataStamp from "@/components/DataStamp";
import { DemoBadge } from "@/components/LeadCard";
import { fetchSnapshot, type SnapshotMeta } from "@/lib/snapshot";
import type { Holding } from "@/lib/api";
import { DEMO_HOLDINGS } from "@/lib/demo";

function HoldingCard({
  holding,
  lockNote,
  demo = false,
}: {
  holding: Holding;
  lockNote?: string;
  demo?: boolean;
}) {
  const lockText =
    lockNote ??
    (holding.locked === null
      ? "Lock status unknown"
      : holding.locked
        ? "Locked"
        : "Transferable");
  // The name often already contains the token id ("Lumen #1500") —
  // do not print it twice.
  const showTokenId =
    holding.token_id && !(holding.name ?? "").includes(`#${holding.token_id}`);
  return (
    <li className="rounded-xl border border-slate-300 bg-white px-4 py-3 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-bold text-black">
          {holding.name ?? holding.contract}
          {showTokenId ? ` #${holding.token_id}` : ""}
        </p>
        {demo && <DemoBadge />}
      </div>
      <p className="mt-1 break-all font-mono text-xs text-slate-600">
        {holding.contract}
      </p>
      <p className="mt-1 text-sm text-slate-700">
        {lockText} · Floor: {holding.floor_note}
      </p>
    </li>
  );
}

export default function HoldingsPage() {
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [live, setLive] = useState(false);
  const [meta, setMeta] = useState<SnapshotMeta | null>(null);
  const [lastChecked, setLastChecked] = useState<string | null>(null);

  useEffect(() => {
    fetchSnapshot().then((snap) => {
      if (snap) {
        setHoldings(snap.holdings);
        setLive(true);
        setMeta({
          generated_at: snap.generated_at,
          generated_at_wib: snap.generated_at_wib,
          sources: snap.sources,
        });
      }
      setLastChecked(new Date().toLocaleTimeString());
    });
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-black">My holdings</h1>
        <p className="mt-1 text-sm leading-relaxed text-slate-700">
          NFTs and tokens already held from free mints, with lock status.
          Where no price is verified, this page says{" "}
          <strong>no verified floor</strong> — never an invented number.
        </p>
        <div className="mt-3">
          <DataStamp meta={meta} live={live} />
        </div>
        <p className="mt-2 text-xs text-slate-600">
          Last checked: {lastChecked ?? "—"}
        </p>
      </div>

      {live && holdings.length > 0 && (
        <section>
          <h2 className="text-lg font-bold text-black">Live holdings</h2>
          <ul className="mt-3 space-y-3">
            {holdings.map((h) => (
              <HoldingCard
                key={`${h.contract}-${h.token_id ?? "token"}`}
                holding={h}
              />
            ))}
          </ul>
        </section>
      )}

      {live && holdings.length === 0 && (
        <p className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-700">
          No live holdings in the snapshot yet.
        </p>
      )}

      <section>
        <h2 className="text-lg font-bold text-black">
          {live
            ? "Demo examples — verified wallet contents, 2026-11-13/14"
            : "Demo examples — real holdings, clearly labelled"}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-slate-700">
          Real holdings of the example wallet (Agent ID kuro1999.ai).
          Labelled as examples; not live data.
        </p>
        <ul className="mt-3 space-y-3">
          {DEMO_HOLDINGS.map((h) => (
            <HoldingCard
              key={`${h.contract}-${h.token_id ?? "token"}`}
              holding={h}
              lockNote={h.lockNote}
              demo
            />
          ))}
        </ul>
      </section>

      <GasWidget />
    </div>
  );
}
