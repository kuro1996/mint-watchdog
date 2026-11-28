"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import GasWidget from "@/components/GasWidget";
import DataStamp from "@/components/DataStamp";
import LeadCard from "@/components/LeadCard";
import {
  fetchSnapshot,
  type SnapshotMeta,
} from "@/lib/snapshot";
import type { Lead } from "@/lib/api";
import { DEMO_CANDIDATES } from "@/lib/demo";

const POLL_MS = 60_000;

/** A lead is alert-worthy only when the chain confirms it: VERIFIED FREE
 *  + rubric PASS + free supply left + quota left. */
function isAlertWorthy(lead: Lead): boolean {
  return (
    lead.status === "VERIFIED_FREE" &&
    lead.score_verdict === "PASS" &&
    (lead.free_left ?? 0) > 0 &&
    (lead.quota_left ?? 0) > 0
  );
}

function demoAsLeads(): Lead[] {
  return DEMO_CANDIDATES.map((c) => ({
    id: c.id,
    contract: c.contract,
    name: c.name,
    source: c.source,
    source_url: c.source_url,
    first_seen: c.first_seen,
    status: c.status,
    score_total: c.score?.total ?? null,
    score_verdict: c.score?.verdict ?? null,
    free_left: c.free_left,
    quota_left: c.quota_left,
  }));
}

export default function FeedPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [live, setLive] = useState(false);
  const [meta, setMeta] = useState<SnapshotMeta | null>(null);
  const [lastChecked, setLastChecked] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const snap = await fetchSnapshot();
    if (snap) {
      setLeads(snap.leads);
      setLive(true);
      setMeta({
        generated_at: snap.generated_at,
        generated_at_wib: snap.generated_at_wib,
        sources: snap.sources,
      });
    } else {
      // No live snapshot yet: demo examples, clearly labelled, never
      // presented as live leads.
      setLeads(demoAsLeads());
      setLive(false);
      setMeta(null);
    }
    setLastChecked(new Date().toLocaleTimeString());
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, POLL_MS);
    return () => clearInterval(timer);
  }, [load]);

  // Demo examples are NEVER counted as open windows: their windows
  // closed on 2026-11-13/14 (Lumen Case 6 ended 01:00 WIB 2026-11-14).
  const alerts = live ? leads.filter(isAlertWorthy) : [];
  const demoAlerts = DEMO_CANDIDATES.filter(
    (c) => c.status === "VERIFIED_FREE" && c.score?.verdict === "PASS",
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-black">Live lead feed</h1>
        <p className="mt-1 text-sm leading-relaxed text-slate-700">
          Free-mint candidates from public X and Telegram pages, newest
          first. Each one is verified on-chain before it is shown as free.
        </p>
        <div className="mt-3">
          <DataStamp meta={meta} live={live} />
        </div>
        <p className="mt-2 text-xs text-slate-600">
          Checked every 60 s · Last checked: {lastChecked ?? "—"}
        </p>
      </div>

      {alerts.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-emerald-500 bg-emerald-50 px-4 py-3"
        >
          <p className="text-sm font-bold text-emerald-900">
            Verified-free window open — {alerts.length} live candidate
            {alerts.length > 1 ? "s" : ""}:
          </p>
          <ul className="mt-2 space-y-1 text-sm text-black">
            {alerts.map((lead) => (
              <li key={lead.contract}>
                <Link
                  href={`/candidate/${lead.contract}`}
                  className="font-semibold text-blue-700 underline"
                >
                  {lead.name ?? lead.contract}
                </Link>{" "}
                — score {lead.score_total}/100, free left{" "}
                {lead.free_left ?? "?"}, quota left {lead.quota_left ?? "?"}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-slate-700">
            Report-only: this dashboard cannot mint for you. Copy the
            contract from the candidate page and mint from your own wallet
            after your own check.
          </p>
        </div>
      )}

      <section>
        <h2 className="text-lg font-bold text-black">
          {live ? "Live leads" : "Demo examples — real mints, clearly labelled"}
        </h2>
        {!live && (
          <p className="mt-1 text-sm leading-relaxed text-slate-700">
            These three really happened (receipt 0x1 + token in wallet,
            2026-11-13/14). They are examples, not live leads — their
            windows are now closed.
          </p>
        )}
        {loading ? (
          <p className="mt-2 text-sm text-slate-700">Loading…</p>
        ) : leads.length === 0 ? (
          <p className="mt-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-700">
            No live leads yet — the watcher has not stored any candidate.
            Demo examples below show what a verified candidate looks like.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {leads.map((lead) => (
              <LeadCard key={lead.contract} lead={lead} demo={!live} />
            ))}
          </ul>
        )}
      </section>

      {live && demoAlerts.length > 0 && (
        <section className="rounded-xl border border-sky-300 bg-sky-50 px-4 py-3">
          <h2 className="text-base font-bold text-black">
            Demo examples — windows now closed (real past mints, not live
            leads)
          </h2>
          <ul className="mt-2 space-y-1 text-sm text-black">
            {demoAlerts.map((c) => (
              <li key={c.contract}>
                <Link
                  href={`/candidate/${c.contract}`}
                  className="font-semibold text-blue-700 underline"
                >
                  {c.name}
                </Link>{" "}
                — score {c.score?.total}/100 (see candidate page for the
                receipt lesson)
              </li>
            ))}
          </ul>
        </section>
      )}

      <GasWidget />
    </div>
  );
}
