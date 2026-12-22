import * as Y from "yjs";
import { createBoardDocument, validateBoardDocument, type BoardDocument, type BoardObject } from "@/lib/board-document";

const META = "board-meta";
const OBJECTS = "board-objects";
const ORDER = "board-order";

function withoutId(item: BoardObject): Omit<BoardObject, "id"> {
  const content = structuredClone(item) as BoardObject;
  delete content.id;
  return content;
}

function fingerprint(item: BoardObject): string {
  return JSON.stringify(withoutId(item));
}

function legacyId(item: BoardObject, index: number): string {
  const source = `${index}:${fingerprint(item)}`;
  let hash = 2166136261;
  for (let i = 0; i < source.length; i += 1) hash = Math.imul(hash ^ source.charCodeAt(i), 16777619);
  return `legacy-${(hash >>> 0).toString(36)}-${index.toString(36)}`;
}

function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function itemFromMap(id: string, values: Y.Map<unknown>): BoardObject {
  return { id, ...Object.fromEntries(values.entries()) } as BoardObject;
}

export function boardDocumentFromYDoc(doc: Y.Doc): BoardDocument {
  const meta = doc.getMap<unknown>(META);
  const objects = doc.getMap<Y.Map<unknown>>(OBJECTS);
  const order = doc.getArray<string>(ORDER).toArray();
  const seen = new Set<string>();
  const ids = [...order, ...[...objects.keys()].sort()].filter((id) => {
    if (seen.has(id) || !objects.has(id)) return false;
    seen.add(id);
    return true;
  });
  const empty = createBoardDocument();
  const candidate = {
    format: "likhio-board",
    schema_version: 1,
    title: meta.get("title") ?? empty.title,
    board: meta.get("board") ?? empty.board,
    items: ids.map((id) => itemFromMap(id, objects.get(id)!)),
  };
  return validateBoardDocument(candidate);
}

/** Apply a local board snapshot as field-level Yjs changes and return stable-ID objects. */
export function applyBoardDocument(doc: Y.Doc, input: BoardDocument, origin?: unknown): BoardDocument {
  const current = doc.getMap<Y.Map<unknown>>(OBJECTS);
  const currentOrder = doc.getArray<string>(ORDER).toArray();
  const previous = currentOrder.flatMap((id) => {
    const item = current.get(id);
    return item ? [itemFromMap(id, item)] : [];
  });
  const previousByValue = new Map<string, string[]>();
  for (const item of previous) {
    const key = fingerprint(item);
    const ids = previousByValue.get(key) ?? [];
    ids.push(item.id!);
    previousByValue.set(key, ids);
  }
  const used = new Set<string>();
  const items = input.items.map((item, index) => {
    let id = item.id;
    if (!id) {
      const matches = previousByValue.get(fingerprint(item));
      id = matches?.find((candidate) => !used.has(candidate));
      if (!id && previous[index] && !used.has(previous[index].id!)) id = previous[index].id;
      id ??= legacyId(item, index);
    }
    if (used.has(id)) id = `${id}-${index.toString(36)}`;
    used.add(id);
    return { ...item, id } as BoardObject;
  });
  const normalized = validateBoardDocument({ ...input, items });
  const meta = doc.getMap<unknown>(META);
  const ids = normalized.items.map((item) => item.id!);

  doc.transact(() => {
    for (const [key, value] of [["title", normalized.title], ["board", normalized.board]] as const) {
      if (!same(meta.get(key), value)) meta.set(key, structuredClone(value));
    }
    const objects = doc.getMap<Y.Map<unknown>>(OBJECTS);
    const retained = new Set(ids);
    for (const id of [...objects.keys()]) if (!retained.has(id)) objects.delete(id);
    for (const item of normalized.items) {
      const id = item.id!;
      let fields = objects.get(id);
      if (!fields) {
        fields = new Y.Map<unknown>();
        objects.set(id, fields);
      }
      const values = withoutId(item) as Record<string, unknown>;
      for (const key of [...fields.keys()]) if (!(key in values)) fields.delete(key);
      for (const [key, value] of Object.entries(values)) if (!same(fields.get(key), value)) fields.set(key, structuredClone(value));
    }
    const sharedOrder = doc.getArray<string>(ORDER);
    if (!same(sharedOrder.toArray(), ids)) {
      if (sharedOrder.length) sharedOrder.delete(0, sharedOrder.length);
      if (ids.length) sharedOrder.insert(0, ids);
    }
  }, origin);
  return normalized;
}

/** Merge two offline snapshots against one known common base, preserving Yjs object identities. */
export function mergeBoardDocuments(base: BoardDocument, local: BoardDocument, remote: BoardDocument): BoardDocument {
  const baseDoc = new Y.Doc();
  applyBoardDocument(baseDoc, base);
  const baseUpdate = Y.encodeStateAsUpdate(baseDoc);
  const baseStateVector = Y.encodeStateVector(baseDoc);
  const localDoc = new Y.Doc();
  const remoteDoc = new Y.Doc();
  Y.applyUpdate(localDoc, baseUpdate);
  Y.applyUpdate(remoteDoc, baseUpdate);
  applyBoardDocument(localDoc, local);
  applyBoardDocument(remoteDoc, remote);

  const mergedDoc = new Y.Doc();
  Y.applyUpdate(mergedDoc, baseUpdate);
  Y.applyUpdate(mergedDoc, Y.encodeStateAsUpdate(localDoc, baseStateVector));
  Y.applyUpdate(mergedDoc, Y.encodeStateAsUpdate(remoteDoc, baseStateVector));
  return boardDocumentFromYDoc(mergedDoc);
}

export { Y };
