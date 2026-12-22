import type { Metadata } from "next";

export const metadata: Metadata = { title: "Offline workspace", robots: { index: false, follow: false } };

export default function OfflinePage() {
  return <main className="grid min-h-dvh place-items-center bg-[var(--app-bg)] px-4 py-10 text-[var(--ink)]">
    <section className="soft-panel w-full max-w-lg rounded-[24px] bg-white p-6 text-center sm:p-9" aria-labelledby="offline-title">
      <p className="text-sm font-semibold text-[var(--accent)]">Offline Whiteboard Mode</p>
      <h1 id="offline-title" className="page-heading mt-2 text-2xl font-semibold text-[var(--primary-strong)]">Your boards stay on this device.</h1>
      <p className="mt-3 text-sm leading-6 text-[var(--muted-ink)]">Reconnect after this page has been cached once, then open the workspace to edit boards saved in this browser.</p>
      <a href="/workspace" className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-[var(--primary)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--primary-strong)]">Open local workspace</a>
    </section>
  </main>;
}
