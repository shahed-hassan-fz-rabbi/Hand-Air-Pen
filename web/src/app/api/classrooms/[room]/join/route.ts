import { NextResponse } from "next/server";
import { allowClassroomRequest, clientAddress, createRoomToken, getLiveKitConfig, getRoomService } from "@/lib/livekit-server";

export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ room: string }> }) {
  if (!allowClassroomRequest(`join:${clientAddress(request)}`, 20, 60_000)) {
    return NextResponse.json({ error: "Too many join attempts. Wait a minute and try again." }, { status: 429 });
  }
  const { room } = await context.params;
  if (!/^lk-[0-9a-f-]{36}$/i.test(room)) return NextResponse.json({ error: "This meeting link is not valid." }, { status: 404 });
  const config = getLiveKitConfig();
  if (!config) return NextResponse.json({ error: "Classroom hosting is not configured on the web server." }, { status: 503 });
  let body: { displayName?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Enter a display name to join." }, { status: 400 }); }
  const displayName = typeof body.displayName === "string" ? body.displayName.trim().slice(0, 48) : "";
  if (!displayName) return NextResponse.json({ error: "Enter a display name to join." }, { status: 400 });
  try {
    const service = getRoomService(config);
    const rooms = await service.listRooms([room]);
    const activeRoom = rooms.find((candidate) => candidate.name === room);
    if (!activeRoom) return NextResponse.json({ error: "This classroom has ended or the link has expired." }, { status: 404 });
    let hostIdentity = "";
    try {
      const metadata = JSON.parse(activeRoom.metadata || "{}") as { hostIdentity?: unknown };
      if (typeof metadata.hostIdentity === "string") hostIdentity = metadata.hostIdentity;
    } catch { /* An active room without owner metadata cannot issue a join token. */ }
    if (!hostIdentity) return NextResponse.json({ error: "The host is still setting up this room. Try again in a moment." }, { status: 409 });
    const { token, identity } = await createRoomToken(config, room, displayName, "guest");
    return NextResponse.json(
      { room, url: config.url, token, identity, hostIdentity, displayName, role: "guest" },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return NextResponse.json({ error: "Could not join the classroom. Check the link and network, then retry." }, { status: 503 });
  }
}
