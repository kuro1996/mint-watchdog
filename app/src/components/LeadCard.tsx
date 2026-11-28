import Link from "next/link";
import StatusBadge from "@/components/StatusBadge";
import type { Lead } from "@/lib/api";

/** One lead, one card, one column. Contract address is shown in full
 *  (wrapped) so it can be copied by hand. */
export default function LeadCard({
  lead,
  demo = false,
}: {
  lead: Lead;
  demo?: boolean;
}) {
  return (
    <li className="rounded-xl border border-slate-300 bg-white px-4 py-3 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={`/candidate/${lead.contract}`}
          className="font-bold text-blue-700 underline"
        >
          {lead.name ?? lead.contract}
        </Link>
        <StatusBadge status={lead.status} />
        {demo && <DemoBadge />}
      </div>
      {lead.score_verdict && (
        <p className="mt-1 text-sm font-semibold text-black">
          Score {lead.score_total ?? "—"}/100 · {lead.score_verdict}
          {lead.score_verdict === "AVOID" &&
            " — do not mint or buy, even if free"}
        </p>
      )}
      <p className="mt-1 break-all font-mono text-xs text-slate-600">
        {lead.contract}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-slate-600">
        Source: {lead.source ?? "unknown"}
        {lead.first_seen ? ` · first seen ${lead.first_seen}` : ""}
        {lead.free_left !== null && lead.free_left !== undefined
          ? ` · free left ${lead.free_left}`
          : ""}
        {lead.quota_left !== null && lead.quota_left !== undefined
          ? ` · quota left ${lead.quota_left}`
          : ""}
        {lead.source_url && (
          <>
            {" · "}
            <a
              href={lead.source_url}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-blue-700 underline"
            >
              original post
            </a>
          </>
        )}
      </p>
    </li>
  );
}

/** The one demo label used everywhere — same words, same place, so a
 *  demo example can never be mistaken for a live lead. */
export function DemoBadge() {
  return (
    <span className="rounded-full border border-sky-400 bg-sky-100 px-2.5 py-0.5 text-xs font-bold text-sky-900">
      DEMO EXAMPLE
    </span>
  );
}
