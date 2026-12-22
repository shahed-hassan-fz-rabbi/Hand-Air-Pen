import { NextResponse } from "next/server";
import { getLiveKitConfig, getRoomService, verifyRoomHost } from "@/lib/livekit-server";

export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ room: string }> }) {
  const { room } = await context.params;
  const config = getLiveKitConfig();
  if (!config) return NextResponse.json({ error: "Classroom hosting is not configured." }, { status: 503 });
  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  const hostIdentity = token ? await verifyRoomHost(config, token, room) : null;
  if (!hostIdentity) return NextResponse.json({ error: "Only this room’s host can manage participants." }, { status: 403 });
  let body: { action?: unknown; identity?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid classroom action." }, { status: 400 }); }
  const service = getRoomService(config);
  try {
    if (body.action === "end") {
      await service.deleteRoom(room);
      return NextResponse.json({ ok: true });
    }
    if (body.action === "remove" && typeof body.identity === "string" && body.identity !== hostIdentity) {
      await service.removeParticipant(room, body.identity);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "Unsupported classroom action." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "The classroom action could not be completed." }, { status: 503 });
  }
}
