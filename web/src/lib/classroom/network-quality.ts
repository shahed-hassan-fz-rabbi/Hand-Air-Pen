import { ConnectionQuality } from "livekit-client";

export function shouldAdaptToLowBandwidth(quality: ConnectionQuality) {
  return quality === ConnectionQuality.Poor || quality === ConnectionQuality.Lost;
}

export function qualityTransitionDelay(quality: ConnectionQuality) {
  return shouldAdaptToLowBandwidth(quality) ? 1_200 : 5_000;
}
