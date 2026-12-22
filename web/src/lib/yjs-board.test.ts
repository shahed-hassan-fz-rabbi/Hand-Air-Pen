import { describe, expect, it } from "vitest";
import { createBoardDocument } from "@/lib/board-document";
import { applyBoardDocument, boardDocumentFromYDoc, mergeBoardDocuments, Y } from "@/lib/yjs-board";

describe("Yjs board adapter", () => {
  it("assigns stable object ids to legacy board snapshots", () => {
    const document = createBoardDocument("Old board");
    document.items.push({ type: "text", text: "Bengali: বাংলা", position: [12, 18], color: "#173C45", font_family: "Hind Siliguri", font_size: 24 });
    const first = new Y.Doc();
    const second = new Y.Doc();
    const local = applyBoardDocument(first, document);
    Y.applyUpdate(second, Y.encodeStateAsUpdate(first));
    const remote = applyBoardDocument(second, document);
    expect(local.items[0].id).toBe(remote.items[0].id);
    expect(boardDocumentFromYDoc(second)).toEqual(local);
  });

  it("merges independent concurrent additions from two editors", () => {
    const left = new Y.Doc();
    applyBoardDocument(left, createBoardDocument("Shared board"));
    const right = new Y.Doc();
    Y.applyUpdate(right, Y.encodeStateAsUpdate(left));

    const leftUpdates: Uint8Array[] = [];
    const rightUpdates: Uint8Array[] = [];
    left.on("update", (update: Uint8Array) => leftUpdates.push(update));
    right.on("update", (update: Uint8Array) => rightUpdates.push(update));
    applyBoardDocument(left, { ...createBoardDocument("Shared board"), items: [{ id: "stroke-left", type: "stroke", points: [[0, 0], [20, 20]], position: [0, 0], color: "#245E68", width: 4, opacity: 1, smoothing: 0.5 }] });
    applyBoardDocument(right, { ...createBoardDocument("Shared board"), items: [{ id: "note-right", type: "text", text: "Concurrent note", position: [40, 50], color: "#173C45", font_family: "Manrope", font_size: 20 }] });

    for (const update of leftUpdates) Y.applyUpdate(right, update);
    for (const update of rightUpdates) Y.applyUpdate(left, update);
    const leftResult = boardDocumentFromYDoc(left);
    const rightResult = boardDocumentFromYDoc(right);
    expect(leftResult.items.map((item) => item.id).sort()).toEqual(["note-right", "stroke-left"]);
    expect(rightResult.items.map((item) => item.id).sort()).toEqual(["note-right", "stroke-left"]);
  });

  it("preserves independent local and remote changes when recovering a cloud conflict", () => {
    const base = createBoardDocument("Base title");
    base.items.push({ id: "base-note", type: "text", text: "Keep this note", position: [0, 0], color: "#173C45", font_family: "Manrope", font_size: 20 });
    const local = structuredClone(base);
    local.title = "Local title";
    local.items.push({ id: "local-stroke", type: "stroke", points: [[1, 1], [10, 10]], position: [0, 0], color: "#245E68", width: 4, opacity: 1, smoothing: 0.5 });
    const remote = structuredClone(base);
    remote.items.push({ id: "remote-note", type: "text", text: "Remote addition", position: [24, 32], color: "#269C93", font_family: "Manrope", font_size: 18 });

    const merged = mergeBoardDocuments(base, local, remote);
    expect(merged.title).toBe("Local title");
    expect(merged.items.map((item) => item.id).sort()).toEqual(["base-note", "local-stroke", "remote-note"]);
  });
});
