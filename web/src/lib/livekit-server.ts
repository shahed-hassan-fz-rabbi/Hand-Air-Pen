import "server-only";

import { AccessToken, RoomServiceClient, TokenVerifier } from "livekit-server-sdk";

export interface LiveKitConfig {
  url: string;
  httpUrl: string;
  apiKey: string;
  apiSecret: string;
}

export function getLiveKitConfig(): LiveKitConfig | null {
  const url = process.env.LIVEKIT_URL?.trim();
  const apiKey = process.env.LIVEKIT_API_KEY?.trim();
  const apiSecret = process.env.LIVEKIT_API_SECRET?.trim();
  if (!url || !apiKey || !apiSecret) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "ws:" && parsed.protocol !== "wss:" && parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password || parsed.search || parsed.hash) return null;
    const httpUrl = url.replace(/^wss:/, "https:").replace(/^ws:/, "http:").replace(/\/$/, "");
    return { url, httpUrl, apiKey, apiSecret };
  } catch {
    return null;
  }
}

export function getRoomService(config: LiveKitConfig): RoomServiceClient {
  return new RoomServiceClient(config.httpUrl, config.apiKey, config.apiSecret);
}

export async function createRoomToken(config: LiveKitConfig, room: string, displayName: string, role: "host" | "guest") {
  const identity = crypto.randomUUID();
  const token = new AccessToken(config.apiKey, config.apiSecret, { identity, name: displayName, ttl: "2h" });
  token.addGrant({
    roomJoin: true,
    room,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
    ...(role === "host" ? { roomAdmin: true } : {}),
  });
  return { token: await token.toJwt(), identity };
}

export async function verifyRoomHost(config: LiveKitConfig, token: string, room: string): Promise<string | null> {
  try {
    const claims = await new TokenVerifier(config.apiKey, config.apiSecret).verify(token);
    if (claims.video?.roomAdmin !== true || claims.video.room !== room || claims.video.roomJoin !== true || typeof claims.sub !== "string") return null;
    return claims.sub;
  } catch {
    return null;
  }
}

const requestWindows = new Map<string, { startedAt: number; count: number }>();

/** Small per-instance abuse guard. Staging still needs a shared rate-limit store. */
export function allowClassroomRequest(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const current = requestWindows.get(key);
  if (!current || now - current.startedAt >= windowMs) {
    requestWindows.set(key, { startedAt: now, count: 1 });
    return true;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  if (requestWindows.size > 2_000) {
    for (const [entry, value] of requestWindows) if (now - value.startedAt >= windowMs) requestWindows.delete(entry);
  }
  return true;
}

export function clientAddress(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}
