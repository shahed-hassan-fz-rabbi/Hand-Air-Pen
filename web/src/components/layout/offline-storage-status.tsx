"use client";

import { useCallback, useEffect, useState } from "react";
import { Database, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

type StorageStatus = { usage: number; quota: number; persistent: boolean | null };

function formatBytes(value: number) {
  if (value < 1024 * 1024) return `${Math.max(1, Math.round(value / 1024))} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

export function OfflineStorageStatus() {
  const [status, setStatus] = useState<StorageStatus | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!navigator.storage?.estimate) return;
    try {
      const [estimate, persistent] = await Promise.all([
        navigator.storage.estimate(),
        navigator.storage.persisted ? navigator.storage.persisted() : Promise.resolve(null),
      ]);
      setStatus({ usage: estimate.usage ?? 0, quota: estimate.quota ?? 0, persistent });
    } catch {
      setMessage("This browser does not expose a storage estimate.");
    }
  }, []);

  useEffect(() => {
    const refreshTimer = window.setTimeout(() => void refresh(), 0);
    window.addEventListener("likhio:local-board-change", refresh);
    return () => {
      window.clearTimeout(refreshTimer);
      window.removeEventListener("likhio:local-board-change", refresh);
    };
  }, [refresh]);

  async function requestPersistence() {
    if (!navigator.storage?.persist) {
      setMessage("Persistent storage protection is not available in this browser.");
      return;
    }
    setBusy(true); setMessage("");
    try {
      const granted = await navigator.storage.persist();
      setMessage(granted ? "The browser granted persistent storage for this site." : "The browser declined persistent storage. Export important boards as backups.");
      await refresh();
    } catch {
      setMessage("The browser could not change storage protection. Export important boards as backups.");
    }
    setBusy(false);
  }

  const ratio = status?.quota ? Math.min(100, Math.round(status.usage / status.quota * 100)) : 0;
  return <section aria-label="Offline board storage" className="mt-6 grid gap-3 rounded-2xl border border-[var(--line)] bg-white p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-5 sm:p-5">
    <div className="flex min-w-0 items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--primary)]"><Database size={17} aria-hidden="true" /></span><div className="min-w-0"><h2 className="text-sm font-semibold text-[var(--primary-strong)]">Offline boards on this device</h2><p className="mt-1 text-xs leading-5 text-[var(--muted-ink)]">Guest projects stay in this browser. Export a backup before clearing site data or moving to another device.</p><p className="mt-2 text-xs text-[var(--quiet-ink)]">{status?.quota ? `Browser storage ${formatBytes(status.usage)} of ${formatBytes(status.quota)} used · ${ratio}%` : "Browser storage estimate unavailable"}{status?.persistent ? " · persistent storage granted" : ""}</p>{status?.quota ? <div className="mt-2 h-1.5 max-w-sm overflow-hidden rounded-full bg-[var(--surface-soft)]" aria-label={`Browser storage ${ratio}% used`}><div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${ratio}%` }} /></div> : null}</div></div>
    <div className="mt-4 shrink-0 sm:mt-0">{status?.persistent ? <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)]"><ShieldCheck size={15} aria-hidden="true" />Storage protected by browser</p> : <Button variant="secondary" size="small" disabled={busy} onClick={() => void requestPersistence()}><ShieldCheck size={14} aria-hidden="true" />{busy ? "Checking…" : "Protect offline boards"}</Button>}</div>
    {message && <p role="status" aria-live="polite" className="text-xs text-[var(--muted-ink)] sm:col-span-2">{message}</p>}
  </section>;
}
