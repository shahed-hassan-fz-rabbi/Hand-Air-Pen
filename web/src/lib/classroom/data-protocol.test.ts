import { describe, expect, it } from "vitest";
import {
  CLASSROOM_CHUNK_BYTES,
  ClassroomUpdateAssembler,
  encodeClassroomUpdate,
  MAX_CLASSROOM_UPDATE_BYTES,
  parseClassroomControl,
} from "@/lib/classroom/data-protocol";

function packets(update: Uint8Array, id = 7) {
  return [...encodeClassroomUpdate(update, id)];
}

describe("bounded classroom data protocol", () => {
  it("chunks, reorders, and reassembles a valid vector update", () => {
    const original = Uint8Array.from({ length: CLASSROOM_CHUNK_BYTES + 31 }, (_, index) => index % 251);
    const [first, last] = packets(original);
    const assembler = new ClassroomUpdateAssembler();

    expect(assembler.add(last, "teacher-id")).toBeNull();
    expect(assembler.add(first, "teacher-id")).toEqual(original);
    expect(assembler.add(first, "teacher-id")).toBeNull();
  });

  it("returns no packets for empty updates and rejects oversized documents", () => {
    expect(packets(new Uint8Array())).toEqual([]);
    expect(() => packets(new Uint8Array(MAX_CLASSROOM_UPDATE_BYTES + 1))).toThrow(RangeError);
  });

  it("ignores malformed headers, empty chunks, oversized packets, and short non-final chunks", () => {
    const assembler = new ClassroomUpdateAssembler();
    const emptyChunk = new Uint8Array(8);
    const zeroCount = new Uint8Array(9);
    new DataView(zeroCount.buffer).setUint16(6, 0);
    const badIndex = new Uint8Array(9);
    const badIndexView = new DataView(badIndex.buffer);
    badIndexView.setUint16(4, 1);
    badIndexView.setUint16(6, 1);
    const shortNonFinal = new Uint8Array(9);
    const shortNonFinalView = new DataView(shortNonFinal.buffer);
    shortNonFinalView.setUint16(4, 0);
    shortNonFinalView.setUint16(6, 2);

    expect(assembler.add(new Uint8Array(7), "sender")).toBeNull();
    expect(assembler.add(emptyChunk, "sender")).toBeNull();
    expect(assembler.add(zeroCount, "sender")).toBeNull();
    expect(assembler.add(badIndex, "sender")).toBeNull();
    expect(assembler.add(shortNonFinal, "sender")).toBeNull();
    expect(assembler.add(new Uint8Array(CLASSROOM_CHUNK_BYTES + 9), "sender")).toBeNull();
  });

  it("does not count duplicate chunks twice and discards conflicting duplicates", () => {
    const original = Uint8Array.from({ length: CLASSROOM_CHUNK_BYTES + 1 }, (_, index) => index % 239);
    const [first, last] = packets(original, 11);
    const assembler = new ClassroomUpdateAssembler();

    expect(assembler.add(first, "sender")).toBeNull();
    expect(assembler.add(first, "sender")).toBeNull();
    expect(assembler.add(last, "sender")).toEqual(original);

    const conflictingAssembler = new ClassroomUpdateAssembler();
    const changed = first.slice();
    changed[8] ^= 0xff;
    expect(conflictingAssembler.add(first, "sender")).toBeNull();
    expect(conflictingAssembler.add(changed, "sender")).toBeNull();
    expect(conflictingAssembler.add(last, "sender")).toBeNull();
  });

  it("isolates message ids by sender, expires incomplete state, and caps concurrent assemblies", () => {
    const original = new Uint8Array(CLASSROOM_CHUNK_BYTES + 1).fill(9);
    const [first, last] = packets(original, 19);
    const assembler = new ClassroomUpdateAssembler();

    expect(assembler.add(first, "sender-a", 1)).toBeNull();
    expect(assembler.add(last, "sender-b", 2)).toBeNull();
    expect(assembler.add(first, "sender-a", 15_001)).toBeNull();
    expect(assembler.add(last, "sender-a", 15_002)).toEqual(original);

    const pending = Array.from({ length: 17 }, (_, index) => packets(original, index + 100));
    for (let index = 0; index < 16; index += 1) expect(assembler.add(pending[index][0], `sender-${index}`)).toBeNull();
    expect(assembler.add(pending[16][0], "sender-16")).toBeNull();
    expect(assembler.add(pending[0][1], "sender-0")).toEqual(original);
    expect(assembler.add(pending[16][0], "sender-16")).toBeNull();
    expect(assembler.add(pending[16][1], "sender-16")).toEqual(original);
  });

  it("accepts only bounded classroom control message shapes", () => {
    const parse = (value: unknown) => parseClassroomControl(new TextEncoder().encode(JSON.stringify(value)));

    expect(parse({ type: "sync-request" })).toEqual({ type: "sync-request" });
    expect(parse({ type: "viewport-request" })).toEqual({ type: "viewport-request" });
    expect(parse({ type: "viewport", centerX: 120, centerY: -80, scale: 1.5, force: true })).toEqual({ type: "viewport", centerX: 120, centerY: -80, scale: 1.5, force: true });
    expect(parse({ type: "viewport", centerX: Number.NaN, centerY: 0, scale: 1, force: false })).toBeNull();
    expect(parse({ type: "viewport", centerX: 0, centerY: 0, scale: 7, force: true })).toBeNull();
    expect(parse({ type: "viewport", centerX: 0, centerY: 0, scale: 1, force: "yes" })).toBeNull();
    expect(parse({ type: "raise-hand", identity: "guest", name: "Student", raised: true })).toMatchObject({ type: "raise-hand", raised: true });
    expect(parse({ type: "chat", message: { identity: "guest", name: "Student", text: "Hi", sentAt: 10 } })).toMatchObject({ type: "chat", message: { text: "Hi" } });
    expect(parse({ type: "draw-permission", identity: "guest", enabled: "yes" })).toBeNull();
    expect(parse({ type: "unknown" })).toBeNull();
    expect(parseClassroomControl(new Uint8Array(4_097))).toBeNull();
    expect(parseClassroomControl(new TextEncoder().encode("{"))).toBeNull();
  });
});
