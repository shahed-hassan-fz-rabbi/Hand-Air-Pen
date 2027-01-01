export const CLASSROOM_CHUNK_BYTES = 11_500;
export const MAX_CLASSROOM_UPDATE_BYTES = 8 * 1024 * 1024;
export const MAX_CLASSROOM_CONTROL_BYTES = 4 * 1024;
const MAX_PENDING_ASSEMBLIES = 16;
const MAX_PENDING_BYTES = 16 * 1024 * 1024;
const ASSEMBLY_TTL_MS = 15_000;
const MAX_CHUNK_COUNT = Math.ceil(MAX_CLASSROOM_UPDATE_BYTES / CLASSROOM_CHUNK_BYTES);

export type ClassroomChatMessage = { identity: string; name: string; text: string; sentAt: number };
export type ClassroomControl =
  | { type: "sync-request" }
  | { type: "viewport-request" }
  | { type: "viewport"; centerX: number; centerY: number; scale: number; force: boolean }
  | { type: "draw-permission"; identity: string; enabled: boolean }
  | { type: "raise-hand"; identity: string; name: string; raised: boolean }
  | { type: "chat"; message: ClassroomChatMessage };

export function* encodeClassroomUpdate(update: Uint8Array, messageId: number): Generator<Uint8Array<ArrayBuffer>> {
  if (update.length === 0) return;
  if (update.length > MAX_CLASSROOM_UPDATE_BYTES) {
    throw new RangeError(`Classroom update exceeds the ${MAX_CLASSROOM_UPDATE_BYTES}-byte limit.`);
  }
  if (!Number.isInteger(messageId) || messageId < 0 || messageId > 0xffff_ffff) {
    throw new RangeError("Classroom update id must be an unsigned 32-bit integer.");
  }

  const count = Math.ceil(update.length / CLASSROOM_CHUNK_BYTES);
  for (let index = 0; index < count; index += 1) {
    const chunk = update.subarray(index * CLASSROOM_CHUNK_BYTES, Math.min(update.length, (index + 1) * CLASSROOM_CHUNK_BYTES));
    const packet = new Uint8Array(8 + chunk.length);
    const header = new DataView(packet.buffer);
    header.setUint32(0, messageId);
    header.setUint16(4, index);
    header.setUint16(6, count);
    packet.set(chunk, 8);
    yield packet;
  }
}

type Assembly = {
  chunks: Array<Uint8Array | undefined>;
  count: number;
  size: number;
  updatedAt: number;
};

export class ClassroomUpdateAssembler {
  private readonly assemblies = new Map<string, Assembly>();
  private bufferedBytes = 0;

  add(packet: Uint8Array, senderIdentity: string, now = Date.now()): Uint8Array | null {
    this.expire(now);
    if (!senderIdentity || senderIdentity.length > 128 || packet.length < 9 || packet.length > CLASSROOM_CHUNK_BYTES + 8) return null;

    const header = new DataView(packet.buffer, packet.byteOffset, packet.byteLength);
    const id = header.getUint32(0);
    const index = header.getUint16(4);
    const count = header.getUint16(6);
    if (count < 1 || count > MAX_CHUNK_COUNT || index >= count) return null;

    const chunk = packet.subarray(8);
    if (chunk.length < 1 || chunk.length > CLASSROOM_CHUNK_BYTES) return null;
    if (index < count - 1 && chunk.length !== CLASSROOM_CHUNK_BYTES) return null;
    if ((count - 1) * CLASSROOM_CHUNK_BYTES + chunk.length > MAX_CLASSROOM_UPDATE_BYTES) return null;

    const key = `${senderIdentity}:${id}`;
    let assembly = this.assemblies.get(key);
    if (assembly && assembly.count !== count) {
      this.remove(key, assembly);
      return null;
    }
    if (!assembly) {
      if (this.assemblies.size >= MAX_PENDING_ASSEMBLIES) return null;
      assembly = { chunks: Array.from({ length: count }), count, size: 0, updatedAt: now };
      this.assemblies.set(key, assembly);
    }

    const existing = assembly.chunks[index];
    if (existing) {
      if (existing.length === chunk.length && existing.every((byte, offset) => byte === chunk[offset])) return null;
      this.remove(key, assembly);
      return null;
    }
    if (this.bufferedBytes + chunk.length > MAX_PENDING_BYTES) {
      this.remove(key, assembly);
      return null;
    }

    assembly.chunks[index] = chunk.slice();
    assembly.size += chunk.length;
    assembly.updatedAt = now;
    this.bufferedBytes += chunk.length;
    if (assembly.chunks.some((part) => !part)) return null;

    const update = new Uint8Array(assembly.size);
    let offset = 0;
    for (const part of assembly.chunks) {
      if (!part) return null;
      update.set(part, offset);
      offset += part.length;
    }
    this.remove(key, assembly);
    return update;
  }

  clear() {
    this.assemblies.clear();
    this.bufferedBytes = 0;
  }

  private expire(now: number) {
    for (const [key, assembly] of this.assemblies) {
      if (now - assembly.updatedAt >= ASSEMBLY_TTL_MS) this.remove(key, assembly);
    }
  }

  private remove(key: string, assembly: Assembly) {
    if (!this.assemblies.delete(key)) return;
    this.bufferedBytes -= assembly.size;
  }
}

function isBoundedString(value: unknown, maxLength: number): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= maxLength;
}

export function parseClassroomControl(payload: Uint8Array): ClassroomControl | null {
  if (payload.length === 0 || payload.length > MAX_CLASSROOM_CONTROL_BYTES) return null;
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder().decode(payload));
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const message = value as Record<string, unknown>;
  if (message.type === "sync-request") return { type: "sync-request" };
  if (message.type === "viewport-request") return { type: "viewport-request" };
  if (message.type === "viewport" && Number.isFinite(message.centerX) && Number.isFinite(message.centerY)
    && Math.abs(message.centerX as number) <= 1_000_000_000 && Math.abs(message.centerY as number) <= 1_000_000_000
    && typeof message.scale === "number" && message.scale >= 0.25 && message.scale <= 4 && typeof message.force === "boolean") {
    return { type: "viewport", centerX: message.centerX as number, centerY: message.centerY as number, scale: message.scale, force: message.force };
  }
  if (message.type === "draw-permission" && isBoundedString(message.identity, 128) && typeof message.enabled === "boolean") {
    return { type: "draw-permission", identity: message.identity, enabled: message.enabled };
  }
  if (message.type === "raise-hand" && isBoundedString(message.identity, 128) && isBoundedString(message.name, 48) && typeof message.raised === "boolean") {
    return { type: "raise-hand", identity: message.identity, name: message.name, raised: message.raised };
  }
  if (message.type === "chat" && message.message && typeof message.message === "object") {
    const chat = message.message as Record<string, unknown>;
    if (isBoundedString(chat.identity, 128) && isBoundedString(chat.name, 48) && typeof chat.text === "string" && chat.text.length <= 2_000 && Number.isFinite(chat.sentAt)) {
      return { type: "chat", message: { identity: chat.identity, name: chat.name, text: chat.text, sentAt: chat.sentAt as number } };
    }
  }
  return null;
}
