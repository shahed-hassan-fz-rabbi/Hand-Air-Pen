import { describe, expect, it } from "vitest";
import { ConnectionQuality } from "livekit-client";
import { qualityTransitionDelay, shouldAdaptToLowBandwidth } from "@/lib/classroom/network-quality";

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
});
