import { mergeUpdates } from "yjs";

export function mergeRealtimeUpdates(updates: readonly Uint8Array[]): Uint8Array {
  if (updates.length === 0) return new Uint8Array();
  if (updates.length === 1) return updates[0];
  return mergeUpdates([...updates]);
}
