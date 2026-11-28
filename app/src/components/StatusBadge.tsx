import type { LeadStatus } from "@/lib/api";

/** Light-theme badges: pale background, dark text, coloured border —
 *  readable on white at phone size. */
const STYLES: Record<LeadStatus, string> = {
  NEW: "bg-sky-100 text-sky-900 border-sky-300",
  VERIFYING: "bg-amber-100 text-amber-900 border-amber-400",
  VERIFIED_FREE: "bg-emerald-100 text-emerald-900 border-emerald-400",
  PAID: "bg-slate-100 text-slate-800 border-slate-300",
  EXHAUSTED: "bg-slate-100 text-slate-600 border-slate-300",
  AVOID: "bg-red-100 text-red-900 border-red-400",
  UNVERIFIED: "bg-orange-100 text-orange-900 border-orange-400",
  STALE: "bg-zinc-100 text-zinc-800 border-zinc-400",
};

const LABELS: Record<LeadStatus, string> = {
  NEW: "NEW",
  VERIFYING: "VERIFYING",
  VERIFIED_FREE: "VERIFIED FREE",
  PAID: "PAID",
  EXHAUSTED: "EXHAUSTED",
  AVOID: "AVOID",
  UNVERIFIED: "UNVERIFIED",
  STALE: "STALE",
};

export default function StatusBadge({ status }: { status: LeadStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${STYLES[status]}`}
    >
      {LABELS[status]}
    </span>
  );
}
