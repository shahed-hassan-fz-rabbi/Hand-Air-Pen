import { describe, expect, it } from "vitest";
import { ConnectionQuality } from "livekit-client";
import { qualityTransitionDelay, shouldAdaptToLowBandwidth } from "@/lib/classroom/network-quality";
import { classroomUpdateBatchDelay } from "@/lib/classroom/update-batching";

describe("classroom network quality adaptation policy", () => {
  it("reduces camera quality only for poor or lost connections", () => {
    expect(shouldAdaptToLowBandwidth(ConnectionQuality.Poor)).toBe(true);
    expect(shouldAdaptToLowBandwidth(ConnectionQuality.Lost)).toBe(true);
    expect(shouldAdaptToLowBandwidth(ConnectionQuality.Good)).toBe(false);
    expect(shouldAdaptToLowBandwidth(ConnectionQuality.Excellent)).toBe(false);
    expect(shouldAdaptToLowBandwidth(ConnectionQuality.Unknown)).toBe(false);
  });

  it("enters low bandwidth faster than it restores standard camera quality", () => {
    expect(qualityTransitionDelay(ConnectionQuality.Poor)).toBe(1_200);
    expect(qualityTransitionDelay(ConnectionQuality.Excellent)).toBe(5_000);
  });

  it("coalesces vector updates on a short normal window and a longer low-bandwidth window", () => {
    expect(classroomUpdateBatchDelay(false)).toBe(32);
    expect(classroomUpdateBatchDelay(true)).toBe(100);
  });
});
