import { beforeEach, describe, expect, it, vi } from "vitest";

const livekit = vi.hoisted(() => ({
  allowClassroomRequest: vi.fn(),
  clientAddress: vi.fn(),
  createRoomToken: vi.fn(),
  getLiveKitConfig: vi.fn(),
  getRoomService: vi.fn(),
  verifyRoomHost: vi.fn(),
}));

vi.mock("@/lib/livekit-server", () => livekit);

import { POST as createClassroom } from "./route";
import { POST as joinClassroom } from "./[room]/join/route";
import { POST as manageClassroom } from "./[room]/manage/route";

const roomName = "lk-72a719af-7294-4ca2-b2ad-940b855405ad";
const config = {
  url: "ws://127.0.0.1:7880",
  httpUrl: "http://127.0.0.1:7880",
  apiKey: "local-test-key",
  apiSecret: "local-test-secret",
};

function jsonRequest(url: string, body: unknown, headers?: HeadersInit) {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

const roomService = {
  createRoom: vi.fn(),
  updateRoomMetadata: vi.fn(),
  listRooms: vi.fn(),
  removeParticipant: vi.fn(),
  deleteRoom: vi.fn(),
};

beforeEach(() => {
  vi.resetAllMocks();
  livekit.allowClassroomRequest.mockReturnValue(true);
  livekit.clientAddress.mockReturnValue("192.0.2.10");
  livekit.getLiveKitConfig.mockReturnValue(config);
  livekit.getRoomService.mockReturnValue(roomService);
  livekit.createRoomToken.mockResolvedValue({ token: "signed-test-token", identity: "participant-id" });
  livekit.verifyRoomHost.mockResolvedValue("host-id");
});

describe("classroom token routes", () => {
  it("creates a host room and marks its token response as non-cacheable", async () => {
    const response = await createClassroom(jsonRequest("http://localhost/api/classrooms", { displayName: " Teacher QA " }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(body).toMatchObject({
      room: expect.stringMatching(/^lk-[0-9a-f-]{36}$/i),
      token: "signed-test-token",
      identity: "participant-id",
      hostIdentity: "participant-id",
      displayName: "Teacher QA",
      role: "host",
    });
    expect(roomService.createRoom).toHaveBeenCalledWith(expect.objectContaining({ name: body.room }));
    expect(livekit.createRoomToken).toHaveBeenCalledWith(config, body.room, "Teacher QA", "host");
    expect(roomService.updateRoomMetadata).toHaveBeenCalledWith(body.room, JSON.stringify({ hostIdentity: "participant-id" }));
  });

  it("rejects malformed or empty host names before contacting LiveKit", async () => {
    const malformed = await createClassroom(new Request("http://localhost/api/classrooms", { method: "POST", body: "{" }));
    const empty = await createClassroom(jsonRequest("http://localhost/api/classrooms", { displayName: "   " }));

    expect(malformed.status).toBe(400);
    expect(empty.status).toBe(400);
    expect(roomService.createRoom).not.toHaveBeenCalled();
  });

  it("fails closed when hosting is not configured or the limiter rejects a request", async () => {
    livekit.getLiveKitConfig.mockReturnValueOnce(null);
    const notConfigured = await createClassroom(jsonRequest("http://localhost/api/classrooms", { displayName: "Teacher" }));

    livekit.allowClassroomRequest.mockReturnValueOnce(false);
    const limited = await createClassroom(jsonRequest("http://localhost/api/classrooms", { displayName: "Teacher" }));

    expect(notConfigured.status).toBe(503);
    expect(limited.status).toBe(429);
    expect(roomService.createRoom).not.toHaveBeenCalled();
  });

  it("issues guest tokens only for active rooms with a host identity", async () => {
    roomService.listRooms.mockResolvedValueOnce([{ name: roomName, metadata: JSON.stringify({ hostIdentity: "host-id" }) }]);
    const response = await joinClassroom(
      jsonRequest(`http://localhost/api/classrooms/${roomName}/join`, { displayName: "Student QA" }),
      { params: Promise.resolve({ room: roomName }) },
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(body).toMatchObject({ room: roomName, hostIdentity: "host-id", role: "guest", displayName: "Student QA" });
    expect(livekit.createRoomToken).toHaveBeenCalledWith(config, roomName, "Student QA", "guest");
  });

  it("rejects malformed, ended, or not-yet-owned rooms without issuing a guest token", async () => {
    const malformedName = "invalid-room";
    const malformed = await joinClassroom(
      jsonRequest(`http://localhost/api/classrooms/${malformedName}/join`, { displayName: "Student" }),
      { params: Promise.resolve({ room: malformedName }) },
    );
    roomService.listRooms.mockResolvedValueOnce([]);
    const ended = await joinClassroom(
      jsonRequest(`http://localhost/api/classrooms/${roomName}/join`, { displayName: "Student" }),
      { params: Promise.resolve({ room: roomName }) },
    );
    roomService.listRooms.mockResolvedValueOnce([{ name: roomName, metadata: "{}" }]);
    const noHost = await joinClassroom(
      jsonRequest(`http://localhost/api/classrooms/${roomName}/join`, { displayName: "Student" }),
      { params: Promise.resolve({ room: roomName }) },
    );

    expect(malformed.status).toBe(404);
    expect(ended.status).toBe(404);
    expect(noHost.status).toBe(409);
    expect(livekit.createRoomToken).not.toHaveBeenCalled();
  });

  it("requires a valid room-host token before any management action", async () => {
    livekit.verifyRoomHost.mockResolvedValueOnce(null);
    const response = await manageClassroom(
      jsonRequest(`http://localhost/api/classrooms/${roomName}/manage`, { action: "end" }),
      { params: Promise.resolve({ room: roomName }) },
    );

    expect(response.status).toBe(403);
    expect(roomService.deleteRoom).not.toHaveBeenCalled();
    expect(roomService.removeParticipant).not.toHaveBeenCalled();
  });

  it("allows an authorized host to remove a participant or end their room", async () => {
    const removeResponse = await manageClassroom(
      jsonRequest(`http://localhost/api/classrooms/${roomName}/manage`, { action: "remove", identity: "guest-id" }, { Authorization: "Bearer host-token" }),
      { params: Promise.resolve({ room: roomName }) },
    );
    const endResponse = await manageClassroom(
      jsonRequest(`http://localhost/api/classrooms/${roomName}/manage`, { action: "end" }, { Authorization: "Bearer host-token" }),
      { params: Promise.resolve({ room: roomName }) },
    );

    expect(removeResponse.status).toBe(200);
    expect(endResponse.status).toBe(200);
    expect(livekit.verifyRoomHost).toHaveBeenNthCalledWith(1, config, "host-token", roomName);
    expect(roomService.removeParticipant).toHaveBeenCalledWith(roomName, "guest-id");
    expect(roomService.deleteRoom).toHaveBeenCalledWith(roomName);
  });

  it("prevents host self-removal and rejects unknown management actions", async () => {
    const selfRemoval = await manageClassroom(
      jsonRequest(`http://localhost/api/classrooms/${roomName}/manage`, { action: "remove", identity: "host-id" }, { Authorization: "Bearer host-token" }),
      { params: Promise.resolve({ room: roomName }) },
    );
    const unsupported = await manageClassroom(
      jsonRequest(`http://localhost/api/classrooms/${roomName}/manage`, { action: "grant-drawing" }, { Authorization: "Bearer host-token" }),
      { params: Promise.resolve({ room: roomName }) },
    );

    expect(selfRemoval.status).toBe(400);
    expect(unsupported.status).toBe(400);
    expect(roomService.removeParticipant).not.toHaveBeenCalled();
  });
});
