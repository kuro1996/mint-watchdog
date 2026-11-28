import { formatWib, type SnapshotMeta } from "@/lib/snapshot";

/** Honest data stamp: when the snapshot was last written (WIB) and the
 *  health of each source. A failed source is shown as an error — never
 *  hidden, never treated as "no leads". */
export default function DataStamp({
  meta,
  live,
}: {
  meta: SnapshotMeta | null;
  live: boolean;
}) {
  if (!live || !meta) {
    return (
      <p className="rounded-lg border border-amber-400 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
        Contoh demo — bukan data live. Snapshot live belum tersedia, jadi
        halaman ini menunjukkan contoh mint nyata 2026-11-13/14.
      </p>
    );
  }
  const entries = Object.entries(meta.sources);
  return (
    <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-black">
      <p className="font-semibold">
        Data diperbarui {formatWib(meta.generated_at_wib)}
      </p>
      {entries.length > 0 && (
        <ul className="mt-1 space-y-0.5 text-xs text-slate-700">
          {entries.map(([name, s]) => (
            <li key={name}>
              <span className="font-semibold capitalize text-black">
                {name}
              </span>
              :{" "}
              {s.status === "ok" ? (
                <>OK — {s.addresses} alamat dibaca</>
              ) : (
                <span className="font-semibold text-red-800">
                  ERROR{s.error ? ` — ${s.error}` : ""} (data bisa tertinggal)
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
