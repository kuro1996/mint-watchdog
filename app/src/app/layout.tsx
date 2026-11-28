import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mint Watchdog — free Agent ID mints on BSC",
  description:
    "Report-only dashboard: live free-mint leads, on-chain verification, 100-point rubric, holdings and gas. Never mints, never signs, never connects a wallet.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <header className="border-b border-blue-200 bg-blue-700 text-white">
          <div className="mx-auto max-w-2xl px-4 py-4">
            <Link href="/" className="text-xl font-bold tracking-tight">
              Mint Watchdog
            </Link>
            <p className="mt-0.5 text-sm text-blue-100">
              Free Agent ID mints on BSC — checked on-chain, scored, and
              reported. Nothing here can mint.
            </p>
            <nav className="mt-3 flex gap-2 text-sm font-semibold">
              <Link
                href="/"
                className="rounded-lg bg-white px-3 py-1.5 text-blue-700"
              >
                Lead feed
              </Link>
              <Link
                href="/holdings"
                className="rounded-lg bg-blue-600 px-3 py-1.5 text-white hover:bg-blue-500"
              >
                My holdings
              </Link>
              <Link
                href="/cara-kerja"
                className="rounded-lg bg-blue-600 px-3 py-1.5 text-white hover:bg-blue-500"
              >
                How it works
              </Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-2xl px-4 py-6">{children}</main>
        <footer className="mx-auto max-w-2xl px-4 pb-8 text-xs leading-relaxed text-slate-600">
          <p className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 font-semibold text-blue-900">
            REPORT-ONLY · no mint · no wallet · no signing
          </p>
          <p className="mt-3">
            Mint Watchdog · Kiroween 2026 (Frankenstein) · BSC chain 56 ·
            Report-only: a PASS score is not a promise of profit, and
            &ldquo;no verified floor&rdquo; means exactly that — no price is
            invented. A win counts only on receipt 0x1 + token proven in
            the wallet.
          </p>
        </footer>
      </body>
    </html>
  );
}
