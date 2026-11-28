/** Read-only client for the live snapshot written by the GitHub Actions
 * pipeline (see .github/workflows/data-refresh.yml): a static JSON file at
 * /data/snapshot.json. No wallet, no signing, no transaction anywhere.
 *
 * Contract (kept in sync with the pipeline):
 *   {
 *     generated_at: string,        // ISO UTC
 *     generated_at_wib: string,    // ISO +07:00
 *     sources: { [name]: { status: "ok" | "error", addresses: number,
 *                           error?: string | null } },
 *     leads: Lead[],
 *     lead_details: { [contract]: LeadDetail },
 *     holdings: Holding[]
 *   }
 *
 * A missing or broken snapshot is NOT an error the user must fix: every
 * fetcher below returns null and callers fall back to the clearly
 * labelled demo fixtures (never shown as live data). */

import type { Holding, Lead, LeadDetail } from "./api";

export interface SourceStatus {
  status: "ok" | "error";
  addresses: number;
  error?: string | null;
}

export interface Snapshot {
  generated_at: string | null;
  generated_at_wib: string | null;
  sources: Record<string, SourceStatus>;
  leads: Lead[];
  lead_details: Record<string, LeadDetail>;
  holdings: Holding[];
}

export interface SnapshotMeta {
  generated_at: string | null;
  generated_at_wib: string | null;
  sources: Record<string, SourceStatus>;
}

let snapshotPromise: Promise<Snapshot | null> | null = null;

/** The server rubric returns "NEEDS_HUMAN" (underscore); the dashboard
 * types and UI use "NEEDS HUMAN" (space). Normalize at this presentation
 * boundary only — the rubric itself is never changed. */
function normalizeVerdict(
  v: string | null | undefined,
): "PASS" | "AVOID" | "NEEDS HUMAN" | null {
  if (v === "NEEDS_HUMAN" || v === "NEEDS HUMAN") return "NEEDS HUMAN";
  if (v === "PASS" || v === "AVOID") return v;
  return null;
}

function normalizeLead(lead: Lead): Lead {
  return { ...lead, score_verdict: normalizeVerdict(lead.score_verdict) };
}

function normalizeDetail(detail: LeadDetail): LeadDetail {
  if (!detail.score) return detail;
  return {
    ...detail,
    // A missing/unknown verdict is unknown evidence → NEEDS HUMAN.
    score: { ...detail.score, verdict: normalizeVerdict(detail.score.verdict) ?? "NEEDS HUMAN" },
  };
}

export async function fetchSnapshot(): Promise<Snapshot | null> {
  if (!snapshotPromise) {
    snapshotPromise = (async () => {
      try {
        const res = await fetch("/data/snapshot.json", { cache: "no-store" });
        if (!res.ok) return null;
        const data = (await res.json()) as Partial<Snapshot>;
        if (!data || typeof data !== "object") return null;
        return {
          generated_at: data.generated_at ?? null,
          generated_at_wib: data.generated_at_wib ?? null,
          sources:
            data.sources && typeof data.sources === "object"
              ? data.sources
              : {},
          leads: Array.isArray(data.leads)
            ? (data.leads as Lead[]).map(normalizeLead)
            : [],
          lead_details:
            data.lead_details && typeof data.lead_details === "object"
              ? Object.fromEntries(
                  Object.entries(data.lead_details as Record<string, LeadDetail>).map(
                    ([k, v]) => [k, normalizeDetail(v)],
                  ),
                )
              : {},
          holdings: Array.isArray(data.holdings) ? data.holdings : [],
        };
      } catch {
        return null;
      }
    })();
  }
  return snapshotPromise;
}

export async function fetchSnapshotMeta(): Promise<SnapshotMeta | null> {
  const snap = await fetchSnapshot();
  if (!snap) return null;
  return {
    generated_at: snap.generated_at,
    generated_at_wib: snap.generated_at_wib,
    sources: snap.sources,
  };
}

export async function fetchSnapshotLeads(): Promise<Lead[] | null> {
  const snap = await fetchSnapshot();
  return snap ? snap.leads : null;
}

export async function fetchSnapshotLeadDetail(
  contract: string,
): Promise<LeadDetail | null> {
  const snap = await fetchSnapshot();
  if (!snap) return null;
  const key = Object.keys(snap.lead_details).find(
    (k) => k.toLowerCase() === contract.toLowerCase(),
  );
  return key ? snap.lead_details[key] : null;
}

/** "2026-11-28T15:04:05+07:00" -> "28 Nov 2026, 15:04 WIB".
 * Returns the raw string when it cannot be parsed — never a wrong time. */
export function formatWib(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const months = [
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
    "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
  ];
  // The ISO string already carries +07:00; read its own wall-clock fields
  // instead of converting through the browser timezone.
  const m = iso.match(/T(\d{2}):(\d{2})/);
  const day = Number(iso.slice(8, 10));
  const month = Number(iso.slice(5, 7));
  const year = iso.slice(0, 4);
  if (!m || !day || !month) {
    return d.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" });
  }
  return `${day} ${months[month - 1]} ${year}, ${m[1]}:${m[2]} WIB`;
}
