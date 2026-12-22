import type { BoardDocument } from "@/lib/board-document";
import { validateBoardDocument } from "@/lib/board-document";

export interface BoardRecord {
  id: string;
  title: string;
  document: BoardDocument;
  updatedAt: number;
  starred: boolean;
  trashedAt: number | null;
  cloudId?: string | null;
  cloudRevision?: number | null;
  cloudBaseDocument?: BoardDocument | null;
  cloudSyncPending?: boolean;
  cloudConflict?: BoardConflict | null;
}

export interface BoardConflict {
  baseDocument: BoardDocument;
  localDocument: BoardDocument;
  remoteDocument: BoardDocument;
  remoteRevision: number;
  detectedAt: number;
  resolved?: "merged" | "kept-local" | "kept-cloud";
}

export interface BoardCloudState {
  cloudId: string;
  cloudRevision: number;
  cloudBaseDocument?: BoardDocument;
  cloudSyncPending?: boolean;
  cloudConflict?: BoardConflict | null;
}

const DATABASE = "likhio-local-workspace";
const STORE = "boards";
let database: Promise<IDBDatabase> | undefined;

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("This browser does not support local board storage."));
  if (database) return database;
  database = new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open local board storage."));
  });
  return database;
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Local board storage failed."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Local board storage was interrupted."));
  });
}

function announceLocalBoardChange() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("likhio:local-board-change"));
}

export function localSaveFailureMessage(reason: unknown): string {
  const name = typeof reason === "object" && reason !== null && "name" in reason ? String(reason.name) : "";
  if (name === "QuotaExceededError" || name === "NS_ERROR_DOM_QUOTA_REACHED") {
    return "Browser storage is full. Export a .likhio backup or remove unused boards, then try saving again.";
  }
  return "This change could not be saved to browser storage. Export a .likhio backup and try again.";
}

export async function listBoards(includeTrash = false): Promise<BoardRecord[]> {
  const db = await openDatabase();
  const transaction = db.transaction(STORE, "readonly");
  const request = transaction.objectStore(STORE).getAll() as IDBRequest<BoardRecord[]>;
  const result = await new Promise<BoardRecord[]>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return result.filter((board) => includeTrash || !board.trashedAt)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getBoard(id: string): Promise<BoardRecord | null> {
  const db = await openDatabase();
  const transaction = db.transaction(STORE, "readonly");
  const request = transaction.objectStore(STORE).get(id) as IDBRequest<BoardRecord | undefined>;
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result ?? null);
    request.onerror = () => reject(request.error ?? new Error("Could not open this local board."));
  });
}

export async function saveBoard(id: string, document: BoardDocument, cloudState?: BoardCloudState): Promise<BoardRecord> {
  const db = await openDatabase();
  const transaction = db.transaction(STORE, "readwrite");
  const store = transaction.objectStore(STORE);
  const previousRequest = store.get(id) as IDBRequest<BoardRecord | undefined>;
  let record: BoardRecord;
  await new Promise<void>((resolve, reject) => {
    previousRequest.onsuccess = () => {
      const valid = validateBoardDocument(document);
      record = {
        id,
        title: valid.title,
        document: valid,
        updatedAt: Date.now(),
        starred: previousRequest.result?.starred ?? false,
        trashedAt: previousRequest.result?.trashedAt ?? null,
        cloudId: cloudState?.cloudId ?? previousRequest.result?.cloudId ?? null,
        cloudRevision: cloudState?.cloudRevision ?? previousRequest.result?.cloudRevision ?? null,
        cloudBaseDocument: cloudState?.cloudBaseDocument ?? previousRequest.result?.cloudBaseDocument ?? null,
        cloudSyncPending: cloudState?.cloudSyncPending ?? previousRequest.result?.cloudSyncPending ?? false,
        cloudConflict: cloudState?.cloudConflict === undefined ? previousRequest.result?.cloudConflict ?? null : cloudState.cloudConflict,
      };
      store.put(record);
      resolve();
    };
    previousRequest.onerror = () => reject(previousRequest.error);
  });
  await transactionDone(transaction);
  announceLocalBoardChange();
  return record!;
}

export function setBoardCloudState(id: string, cloudId: string, cloudRevision: number, cloudBaseDocument?: BoardDocument): Promise<void> {
  return updateBoard(id, (board) => ({ ...board, cloudId, cloudRevision, cloudBaseDocument: cloudBaseDocument ?? board.cloudBaseDocument ?? board.document }));
}

export function updateBoardCloudState(id: string, state: Partial<Pick<BoardRecord, "cloudId" | "cloudRevision" | "cloudBaseDocument" | "cloudSyncPending" | "cloudConflict">>): Promise<void> {
  return updateBoard(id, (board) => ({ ...board, ...state }));
}

export async function createLocalBoard(document: BoardDocument): Promise<string> {
  const id = crypto.randomUUID();
  await saveBoard(id, document);
  return id;
}

async function updateBoard(id: string, update: (record: BoardRecord) => BoardRecord): Promise<void> {
  const existing = await getBoard(id);
  if (!existing) throw new Error("This local board could not be found.");
  const db = await openDatabase();
  const transaction = db.transaction(STORE, "readwrite");
  transaction.objectStore(STORE).put(update(existing));
  await transactionDone(transaction);
  announceLocalBoardChange();
}

export function setBoardStarred(id: string, starred: boolean): Promise<void> {
  return updateBoard(id, (board) => ({ ...board, starred }));
}

export function moveBoardToTrash(id: string): Promise<void> {
  return updateBoard(id, (board) => ({ ...board, trashedAt: Date.now() }));
}

export function restoreBoard(id: string): Promise<void> {
  return updateBoard(id, (board) => ({ ...board, trashedAt: null }));
}

export async function permanentlyDeleteBoard(id: string): Promise<void> {
  const db = await openDatabase();
  const transaction = db.transaction(STORE, "readwrite");
  transaction.objectStore(STORE).delete(id);
  await transactionDone(transaction);
  announceLocalBoardChange();
}
