import { mergeUpdates } from "yjs";

export const MAX_REALTIME_UPDATE_BYTES = 700_000;
export const MAX_REALTIME_BATCH_BYTES = 650_000;
export const MAX_REALTIME_UPDATE_BASE64_CHARS = 950_000;

export function mergeRealtimeUpdates(updates: readonly Uint8Array[]): Uint8Array {
  if (updates.length === 0) return new Uint8Array();
  if (updates.length === 1) return updates[0];
  return mergeUpdates([...updates]);
}

export function takeRealtimeUpdateBatch(pending: Uint8Array[], maxBatchBytes = MAX_REALTIME_BATCH_BYTES) {
  const selected: Uint8Array[] = [];
  let estimatedBytes = 0;
  let skippedOversized = 0;

  while (pending.length > 0) {
    const next = pending[0];
    if (next.byteLength > MAX_REALTIME_UPDATE_BYTES) {
      pending.shift();
      skippedOversized += 1;
      continue;
    }
    if (selected.length > 0 && estimatedBytes + next.byteLength > maxBatchBytes) break;
    selected.push(pending.shift()!);
    estimatedBytes += next.byteLength;
    if (estimatedBytes >= maxBatchBytes) break;
  }

  if (selected.length === 0) return { update: null, skippedOversized };
  const update = mergeRealtimeUpdates(selected);
  if (update.byteLength <= MAX_REALTIME_UPDATE_BYTES || selected.length === 1) {
    if (update.byteLength > MAX_REALTIME_UPDATE_BYTES) skippedOversized += 1;
    return { update: update.byteLength <= MAX_REALTIME_UPDATE_BYTES ? update : null, skippedOversized };
  }

  pending.unshift(...selected.slice(1));
  const first = selected[0];
  if (first.byteLength <= MAX_REALTIME_UPDATE_BYTES) return { update: first, skippedOversized };
  return { update: null, skippedOversized: skippedOversized + 1 };
}

export function realtimeRetryDelay(attempt: number) {
  const boundedAttempt = Math.max(0, Math.min(6, Math.floor(attempt)));
  return Math.min(30_000, 500 * 2 ** boundedAttempt);
}
