import { describe, expect, it } from "vitest";
import { mergeRealtimeUpdates, realtimeRetryDelay, takeRealtimeUpdateBatch } from "@/lib/realtime-batching";
import { Y } from "@/lib/yjs-board";

function noisyBytes(length: number, seed: number) {
  let state = seed >>> 0;
  const bytes = new Uint8Array(length);
  for (let index = 0; index < length; index += 1) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    bytes[index] = state & 0xff;
  }
  return bytes;
}

describe("low-bandwidth realtime batching", () => {
  it("merges queued vector document updates without losing their final state", () => {
    const source = new Y.Doc();
    const updates: Uint8Array[] = [];
    source.on("update", (update: Uint8Array) => updates.push(update));
    const objects = source.getMap<string>("objects");
    objects.set("stroke-a", "first vector stroke");
    objects.set("stroke-b", "second vector stroke");
    objects.set("stroke-a", "edited vector stroke");

    const replica = new Y.Doc();
    Y.applyUpdate(replica, mergeRealtimeUpdates(updates));
    expect(Object.fromEntries(replica.getMap<string>("objects").entries())).toEqual({
      "stroke-a": "edited vector stroke",
      "stroke-b": "second vector stroke",
    });
    expect(mergeRealtimeUpdates([])).toEqual(new Uint8Array());
  });

  it("batches the pending queue without dropping updates that exceed one batch", () => {
    const source = new Y.Doc();
    const updates: Uint8Array[] = [];
    source.on("update", (update: Uint8Array) => updates.push(update));
    const first = noisyBytes(400_000, 1);
    const second = noisyBytes(400_000, 2);
    source.getMap<Uint8Array>("objects").set("first", first);
    source.getMap<Uint8Array>("objects").set("second", second);
    const pending = [...updates];

    const firstBatch = takeRealtimeUpdateBatch(pending);
    const secondBatch = takeRealtimeUpdateBatch(pending);
    const replica = new Y.Doc();
    expect(firstBatch.update?.byteLength).toBeLessThanOrEqual(700_000);
    expect(secondBatch.update?.byteLength).toBeLessThanOrEqual(700_000);
    if (firstBatch.update) Y.applyUpdate(replica, firstBatch.update);
    if (secondBatch.update) Y.applyUpdate(replica, secondBatch.update);

    expect(pending).toHaveLength(0);
    const result = replica.getMap<Uint8Array>("objects");
    expect(result.get("first")).toEqual(first);
    expect(result.get("second")).toEqual(second);
  });

  it("drops only updates above the transport limit and reports each drop", () => {
    const pending = [new Uint8Array(700_001), new Uint8Array([1, 2, 3])];
    const result = takeRealtimeUpdateBatch(pending);

    expect(result.skippedOversized).toBe(1);
    expect(result.update).toEqual(new Uint8Array([1, 2, 3]));
    expect(pending).toHaveLength(0);
  });

  it("uses capped exponential retry delays", () => {
    expect([0, 1, 2, 3, 6, 20].map(realtimeRetryDelay)).toEqual([500, 1_000, 2_000, 4_000, 30_000, 30_000]);
  });
});
