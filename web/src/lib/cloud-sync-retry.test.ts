import { describe, expect, it } from "vitest";
import { cloudSnapshotRetryDelay } from "@/lib/cloud-sync-retry";

describe("cloud snapshot retry policy", () => {
  it("backs off transient failures and caps retries", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 40].map(cloudSnapshotRetryDelay)).toEqual([
      1_000,
      2_000,
      4_000,
      8_000,
      16_000,
      30_000,
      30_000,
      30_000,
    ]);
  });

  it("uses the initial delay for invalid or negative attempt values", () => {
    expect(cloudSnapshotRetryDelay(-1)).toBe(1_000);
    expect(cloudSnapshotRetryDelay(Number.NaN)).toBe(1_000);
  });
});
