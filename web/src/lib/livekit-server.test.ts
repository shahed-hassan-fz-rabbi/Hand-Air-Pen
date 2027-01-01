import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { getLiveKitConfig } from "@/lib/livekit-server";

afterEach(() => vi.unstubAllEnvs());

function setLiveKitEnvironment(url: string) {
  vi.stubEnv("LIVEKIT_URL", url);
  vi.stubEnv("LIVEKIT_API_KEY", "unit-test-api-key");
  vi.stubEnv("LIVEKIT_API_SECRET", "unit-test-api-secret");
}

describe("LiveKit server configuration", () => {
  it("requires the complete server-side credential set", () => {
    vi.stubEnv("LIVEKIT_URL", "wss://classroom.example.test");
    vi.stubEnv("LIVEKIT_API_KEY", "unit-test-api-key");
    vi.stubEnv("LIVEKIT_API_SECRET", "");

    expect(getLiveKitConfig()).toBeNull();
  });

  it("normalizes the WebSocket endpoint to its room-service HTTP endpoint", () => {
    setLiveKitEnvironment("wss://classroom.example.test/");

    expect(getLiveKitConfig()).toEqual({
      url: "wss://classroom.example.test/",
      httpUrl: "https://classroom.example.test",
      apiKey: "unit-test-api-key",
      apiSecret: "unit-test-api-secret",
    });
  });

  it("rejects URLs that could expose credentials in the browser response", () => {
    setLiveKitEnvironment("wss://unit-test-api-key:unit-test-api-secret@classroom.example.test");
    expect(getLiveKitConfig()).toBeNull();

    setLiveKitEnvironment("wss://classroom.example.test?token=unit-test-api-secret");
    expect(getLiveKitConfig()).toBeNull();
  });
});
