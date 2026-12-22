import { describe, expect, it } from "vitest";
import { mergeRealtimeUpdates } from "@/lib/realtime-batching";
import { Y } from "@/lib/yjs-board";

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
});
