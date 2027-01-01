import { NextResponse } from "next/server";
import { allowClassroomRequest, clientAddress, createRoomToken, getLiveKitConfig, getRoomService } from "@/lib/livekit-server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!allowClassroomRequest(`create:${clientAddress(request)}`, 4, 5 * 60_000)) {
    return NextResponse.json({ error: "Too many classroom starts. Wait a few minutes and try again." }, { status: 429 });
  }
  const config = getLiveKitConfig();
  if (!config) return NextResponse.json({ error: "Classroom hosting is not configured. Set LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET on the web server." }, { status: 503 });
  let body: { displayName?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Enter a display name to start the classroom." }, { status: 400 }); }
  const displayName = typeof body.displayName === "string" ? body.displayName.trim().slice(0, 48) : "";
  if (!displayName) return NextResponse.json({ error: "Enter a display name to start the classroom." }, { status: 400 });
  const room = `lk-${crypto.randomUUID()}`;
  try {
    const service = getRoomService(config);
    await service.createRoom({ name: room, maxParticipants: 60, emptyTimeout: 300, departureTimeout: 30 });
    const { token, identity } = await createRoomToken(config, room, displayName, "host");
    await service.updateRoomMetadata(room, JSON.stringify({ hostIdentity: identity }));
    return NextResponse.json(
      { room, url: config.url, token, identity, hostIdentity: identity, displayName, role: "host" },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return NextResponse.json({ error: "The classroom service could not start this session." }, { status: 503 });
  }
}
