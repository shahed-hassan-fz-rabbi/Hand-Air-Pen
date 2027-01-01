"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowLeft, Check, Circle, Cloud, Copy, Download, Eraser, FileUp, Hand, Highlighter,
  Layers2, LockKeyhole, Maximize, Minus, Moon, MousePointer2, Palette, Radio, Wifi,
  PenLine, Plus, Redo2, RectangleHorizontal, Save, Slash, StickyNote, Sun, Type,
  Undo2, UnlockKeyhole, UsersRound, X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AirWritingControl } from "@/components/board/air-writing-control";
import { CanvasSurface, type CanvasTool, type SensitivityPreset, type WhiteboardHandle } from "@/components/board/canvas-surface";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Button } from "@/components/ui/button";
import { parseBoardFile, serializeBoardFile, type BoardDocument, type BoardObject, type TextObject } from "@/lib/board-document";
import { orderedItemIndices } from "@/lib/canvas-renderer";
import { createTemplateDocument } from "@/lib/board-templates";
import { createLocalBoard, getBoard, localSaveFailureMessage, saveBoard, updateBoardCloudState, type BoardConflict } from "@/lib/board-store";
import { loadCloudBoard, saveCloudSnapshot } from "@/lib/supabase/boards";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { useBoardRealtime } from "@/components/board/use-board-realtime";
import { mergeBoardDocuments } from "@/lib/yjs-board";
import { cloudSnapshotRetryDelay } from "@/lib/cloud-sync-retry";

const TOOLBAR: { id: CanvasTool; label: string; shortcut?: string; icon: LucideIcon }[] = [
  { id: "select", label: "Select", shortcut: "V", icon: MousePointer2 },
  { id: "hand", label: "Pan", shortcut: "H", icon: Hand },
  { id: "pen", label: "Pen", shortcut: "P", icon: PenLine },
  { id: "highlighter", label: "Highlighter", icon: Highlighter },
  { id: "eraser", label: "Eraser", shortcut: "E", icon: Eraser },
  { id: "sticky", label: "Sticky note", shortcut: "N", icon: StickyNote },
  { id: "text", label: "Text", shortcut: "T", icon: Type },
  { id: "rectangle", label: "Rectangle", shortcut: "R", icon: RectangleHorizontal },
  { id: "ellipse", label: "Ellipse", shortcut: "O", icon: Circle },
  { id: "line", label: "Line", shortcut: "L", icon: Slash },
];

type ConnectivityMode = "offline" | "low-bandwidth";

function preferredConnectivityMode(boardId: string, isCloud: boolean): ConnectivityMode {
  if (!isCloud) return "offline";
  try { return window.localStorage.getItem(`likhio-connectivity-${boardId}`) === "offline" ? "offline" : "low-bandwidth"; }
  catch { return "low-bandwidth"; }
}

function subscribeBoardTheme(listener: () => void) {
  window.addEventListener("likhio-board-theme-change", listener);
  return () => window.removeEventListener("likhio-board-theme-change", listener);
}

function getBoardThemeSnapshot() {
  return window.localStorage.getItem("likhio-board-theme") === "dark";
}

function getServerBoardThemeSnapshot() {
  return false;
}

function selectedObjectSet(source: BoardDocument | null, indices: readonly number[]) {
  return source ? new Set(indices.filter((index) => index >= 0 && index < source.items.length)) : new Set<number>();
}

export function BoardEditor() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const boardId = params.id;
  const canvasRef = useRef<WhiteboardHandle>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const undoStack = useRef<BoardDocument[]>([]);
  const redoStack = useRef<BoardDocument[]>([]);
  const boardRef = useRef<BoardDocument | null>(null);
  const [board, setBoard] = useState<BoardDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("Opening board…");
  const [loadError, setLoadError] = useState("");
  const [tool, setTool] = useState<CanvasTool>("pen");
  const [inkColor, setInkColor] = useState("#173c45");
  const [inkWidth, setInkWidth] = useState(4);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [zoom, setZoom] = useState(1);
  const [textPoint, setTextPoint] = useState<{ x: number; y: number } | null>(null);
  const [textValue, setTextValue] = useState("");
  const [presentation, setPresentation] = useState(false);
  const [error, setError] = useState("");
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const darkTheme = useSyncExternalStore(subscribeBoardTheme, getBoardThemeSnapshot, getServerBoardThemeSnapshot);
  const [sensitivity, setSensitivity] = useState<SensitivityPreset>("natural");
  const clipboard = useRef<BoardObject[]>([]);
  const cloudTarget = useRef<{ id: string; revision: number } | null>(null);
  const pendingCloudDocument = useRef<BoardDocument | null>(null);
  const cloudSyncRunning = useRef(false);
  const cloudSyncRetry = useRef({ timer: null as number | null, attempt: 0 });
  const flushCloudQueueRef = useRef<() => Promise<void>>(async () => undefined);
  const cloudEditorMounted = useRef(false);
  const [isCloudBoard, setIsCloudBoard] = useState(false);
  const [cloudBoardId, setCloudBoardId] = useState<string | null>(null);
  const [connectivityMode, setConnectivityMode] = useState<ConnectivityMode>("offline");
  const [networkOnline, setNetworkOnline] = useState(true);
  const [cloudConflict, setCloudConflict] = useState<BoardConflict | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        if (boardId === "new") {
          const template = new URLSearchParams(window.location.search).get("template");
          const id = await createLocalBoard(createTemplateDocument(template));
          if (!cancelled) router.replace(`/board/${id}`);
          return;
        }
        const record = await getBoard(boardId);
        if (!record && isSupabaseConfigured()) {
          const cloud = await loadCloudBoard(boardId);
          if (cloud) {
            await saveBoard(boardId, cloud.document, { cloudId: cloud.id, cloudRevision: cloud.revision, cloudBaseDocument: cloud.document, cloudSyncPending: false });
            cloudTarget.current = { id: cloud.id, revision: cloud.revision };
            setCloudBoardId(cloud.id);
            setConnectivityMode(preferredConnectivityMode(boardId, true));
            if (!cancelled) {
              setIsCloudBoard(true);
              setBoard(cloud.document);
              boardRef.current = cloud.document;
              setLoading(false);
              setStatus("Cloud board saved on this device");
              setTimeout(() => canvasRef.current?.fit(), 80);
            }
            return;
          }
        }
        if (!record) throw new Error("This board is not saved in this browser or available to your account.");
        if (record.cloudId && record.cloudRevision) {
          cloudTarget.current = { id: record.cloudId, revision: record.cloudRevision };
          setCloudBoardId(record.cloudId);
          setIsCloudBoard(true);
          setConnectivityMode(preferredConnectivityMode(boardId, true));
          if (record.cloudSyncPending && !record.cloudConflict?.resolved) pendingCloudDocument.current = record.document;
          if (record.cloudConflict && !record.cloudConflict.resolved) setCloudConflict(record.cloudConflict);
        } else {
          setConnectivityMode("offline");
        }
        if (!cancelled) {
          setBoard(record.document);
          boardRef.current = record.document;
          setLoading(false);
          setStatus("Saved on this device");
          setTimeout(() => canvasRef.current?.fit(), 80);
        }
      } catch (reason) {
        if (!cancelled) { setLoadError(reason instanceof Error ? reason.message : "This board could not be opened."); setLoading(false); }
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [boardId, router]);

  useEffect(() => { boardRef.current = board; }, [board]);

  const receiveCollaborativeDocument = useCallback((next: BoardDocument) => {
    if (boardRef.current && JSON.stringify(boardRef.current) === JSON.stringify(next)) return;
    boardRef.current = next;
    setBoard(next);
    setStatus("Live collaborator update received");
  }, []);
  const scheduleCloudSyncRetry = useCallback(() => {
    const retry = cloudSyncRetry.current;
    if (!cloudEditorMounted.current || retry.timer !== null || !navigator.onLine || connectivityMode !== "low-bandwidth") return;
    const delay = cloudSnapshotRetryDelay(retry.attempt);
    retry.attempt = Math.min(retry.attempt + 1, 6);
    retry.timer = window.setTimeout(() => {
      retry.timer = null;
      void flushCloudQueueRef.current();
    }, delay);
  }, [connectivityMode]);
  const flushCloudQueue = useCallback(async () => {
    if (connectivityMode !== "low-bandwidth" || !navigator.onLine || cloudSyncRunning.current || !cloudTarget.current) return;
    cloudSyncRunning.current = true;
    let retryAfterFailure = false;
    try {
      let record = await getBoard(boardId);
      if (record?.cloudConflict && !record.cloudConflict.resolved) {
        setCloudConflict(record.cloudConflict);
        return;
      }
      if (!pendingCloudDocument.current && record?.cloudSyncPending) pendingCloudDocument.current = record.document;
      while (pendingCloudDocument.current && navigator.onLine && connectivityMode === "low-bandwidth") {
        const snapshot = pendingCloudDocument.current;
        pendingCloudDocument.current = null;
        const target = cloudTarget.current;
        if (!target) break;
        try {
          const revision = await saveCloudSnapshot(target.id, target.revision, snapshot);
          target.revision = revision;
          await updateBoardCloudState(boardId, { cloudId: target.id, cloudRevision: revision, cloudBaseDocument: snapshot, cloudSyncPending: boardRef.current !== snapshot, cloudConflict: null });
          cloudSyncRetry.current.attempt = 0;
          if (cloudSyncRetry.current.timer !== null) {
            window.clearTimeout(cloudSyncRetry.current.timer);
            cloudSyncRetry.current.timer = null;
          }
          if (boardRef.current === snapshot) setStatus("Saved on this device and synced with the cloud");
        } catch (reason) {
          const message = reason instanceof Error ? reason.message : "Cloud sync failed. Your device copy is safe.";
          if (message.includes("Another session saved a newer version")) {
            try {
              const remote = await loadCloudBoard(target.id);
              record = await getBoard(boardId);
              if (remote && record) {
                const conflict: BoardConflict = {
                  baseDocument: record.cloudBaseDocument ?? snapshot,
                  localDocument: boardRef.current ?? record.document,
                  remoteDocument: remote.document,
                  remoteRevision: remote.revision,
                  detectedAt: Date.now(),
                };
                pendingCloudDocument.current = null;
                let conflictBackupSaved = true;
                try { await updateBoardCloudState(boardId, { cloudSyncPending: true, cloudConflict: conflict }); }
                catch { conflictBackupSaved = false; }
                setCloudConflict(conflict);
                setStatus(conflictBackupSaved
                  ? "Cloud changed elsewhere. Choose how to preserve both versions."
                  : "Conflict found. Your device copy remains saved; keep this board open while resolving it.");
                break;
              }
              pendingCloudDocument.current = null;
              try { await updateBoardCloudState(boardId, { cloudSyncPending: false, cloudConflict: null }); } catch { /* The saved local document remains available. */ }
              setStatus("This cloud board is no longer available. Your device copy is still saved.");
            } catch {
              pendingCloudDocument.current = boardRef.current ?? snapshot;
              try { await updateBoardCloudState(boardId, { cloudSyncPending: true }); } catch { /* The earlier local snapshot remains saved. */ }
              setStatus("Could not check the newer cloud version. Your device copy is safe; retrying.");
              retryAfterFailure = true;
            }
          } else if (message.includes("view access")) {
            pendingCloudDocument.current = null;
            try { await updateBoardCloudState(boardId, { cloudSyncPending: false }); } catch { /* Local board edits are still available on this device. */ }
            setStatus(message);
          } else {
            pendingCloudDocument.current = boardRef.current ?? snapshot;
            try { await updateBoardCloudState(boardId, { cloudSyncPending: true }); } catch { /* Keep retrying from the already-saved board document. */ }
            retryAfterFailure = true;
            setStatus(message);
          }
          break;
        }
      }
    } finally {
      cloudSyncRunning.current = false;
      if (retryAfterFailure) scheduleCloudSyncRetry();
    }
  }, [boardId, connectivityMode, scheduleCloudSyncRetry]);
  useEffect(() => { flushCloudQueueRef.current = flushCloudQueue; }, [flushCloudQueue]);

  useEffect(() => {
    const retry = cloudSyncRetry.current;
    cloudEditorMounted.current = true;
    return () => {
      cloudEditorMounted.current = false;
      if (retry.timer !== null) window.clearTimeout(retry.timer);
      retry.timer = null;
    };
  }, []);

  useEffect(() => {
    const updateNetworkState = () => {
      const online = navigator.onLine;
      setNetworkOnline(online);
      if (online) void flushCloudQueue();
    };
    const updateCloudConnection = () => void flushCloudQueue();
    updateNetworkState();
    window.addEventListener("online", updateNetworkState);
    window.addEventListener("offline", updateNetworkState);
    window.addEventListener("likhio:cloud-reconnected", updateCloudConnection);
    return () => {
      window.removeEventListener("online", updateNetworkState);
      window.removeEventListener("offline", updateNetworkState);
      window.removeEventListener("likhio:cloud-reconnected", updateCloudConnection);
    };
  }, [flushCloudQueue]);

  useEffect(() => {
    if (connectivityMode === "offline") {
      return;
    }
    if (isCloudBoard && boardRef.current) {
      pendingCloudDocument.current = boardRef.current;
      void flushCloudQueue();
    }
  }, [boardId, connectivityMode, flushCloudQueue, isCloudBoard]);

  const realtime = useBoardRealtime({
    boardId: cloudBoardId,
    enabled: isCloudBoard && connectivityMode === "low-bandwidth",
    lowBandwidth: connectivityMode === "low-bandwidth",
    document: board,
    onRemoteDocument: receiveCollaborativeDocument,
  });

  useEffect(() => {
    if (!board || loading || boardId === "new") return;
    const timer = window.setTimeout(() => {
      void (async () => {
        const target = cloudTarget.current;
        await saveBoard(boardId, board, target ? { cloudId: target.id, cloudRevision: target.revision, cloudSyncPending: true } : undefined);
        if (target && connectivityMode === "low-bandwidth") {
          pendingCloudDocument.current = board;
          if (navigator.onLine) await flushCloudQueue();
          else if (boardRef.current === board) setStatus("Offline · changes saved locally and queued for cloud sync");
        } else if (boardRef.current === board) {
          setStatus("Offline Whiteboard Mode · saved on this device");
        }
      })().catch((reason: unknown) => setStatus(localSaveFailureMessage(reason)));
    }, connectivityMode === "low-bandwidth" ? 1200 : 420);
    return () => {
      window.clearTimeout(timer);
      void saveBoard(boardId, board).catch(() => undefined);
    };
  }, [board, boardId, connectivityMode, flushCloudQueue, loading]);

  const selectedIndex = selectedIndices.length === 1 ? selectedIndices[0] : null;
  const selected = useMemo(() => selectedIndex === null ? null : board?.items[selectedIndex] ?? null, [board, selectedIndex]);

  const applyEdit = useCallback((next: BoardDocument) => {
    const current = boardRef.current;
    if (current) {
      undoStack.current.push(structuredClone(current));
      if (undoStack.current.length > 80) undoStack.current.shift();
      redoStack.current = [];
    }
    setStatus("Unsaved changes");
    boardRef.current = next;
    setBoard(next);
    setError("");
  }, []);

  const undo = useCallback(() => {
    const previous = undoStack.current.pop();
    const current = boardRef.current;
    if (!previous || !current) return;
    redoStack.current.push(structuredClone(current));
    boardRef.current = previous;
    setBoard(previous);
    setSelectedIndices([]);
  }, []);

  const redo = useCallback(() => {
    const next = redoStack.current.pop();
    const current = boardRef.current;
    if (!next || !current) return;
    undoStack.current.push(structuredClone(current));
    boardRef.current = next;
    setBoard(next);
  }, []);

  const removeSelected = useCallback(() => {
    const current = boardRef.current;
    if (!current || !selectedIndices.length) return;
    const selectedSet = selectedObjectSet(current, selectedIndices);
    applyEdit({ ...current, items: current.items.filter((_, index) => !selectedSet.has(index)) });
    setSelectedIndices([]);
  }, [applyEdit, selectedIndices]);

  const copySelected = useCallback(() => {
    const current = boardRef.current;
    if (!current) return;
    const selectedSet = selectedObjectSet(current, selectedIndices);
    clipboard.current = current.items.filter((_, index) => selectedSet.has(index)).map((item) => structuredClone(item));
  }, [selectedIndices]);

  const pasteObjects = useCallback(() => {
    const current = boardRef.current;
    if (!current || clipboard.current.length === 0) return;
    const ordered = orderedItemIndices(current.items).map((index) => current.items[index]);
    const groupCopies = new Map<string, string>();
    const copies = clipboard.current.map((item) => {
      const group = item.group_id ? (groupCopies.get(item.group_id) ?? crypto.randomUUID()) : undefined;
      if (item.group_id && group) groupCopies.set(item.group_id, group);
      return { ...structuredClone(item), position: [item.position[0] + 28, item.position[1] + 28], group_id: group } as BoardObject;
    });
    const nextItems = [...ordered, ...copies].map((item, index) => ({ ...item, layer: index } as BoardObject));
    applyEdit({ ...current, items: nextItems });
    setSelectedIndices(copies.map((_, index) => ordered.length + index));
  }, [applyEdit]);

  const duplicateSelected = useCallback(() => {
    copySelected();
    pasteObjects();
  }, [copySelected, pasteObjects]);

  const groupSelected = useCallback(() => {
    const current = boardRef.current;
    if (!current || selectedIndices.length < 2) return;
    const selectedSet = selectedObjectSet(current, selectedIndices);
    const groupId = crypto.randomUUID();
    applyEdit({ ...current, items: current.items.map((item, index) => selectedSet.has(index) ? { ...item, group_id: groupId } as BoardObject : item) });
  }, [applyEdit, selectedIndices]);

  const ungroupSelected = useCallback(() => {
    const current = boardRef.current;
    if (!current) return;
    const selectedSet = selectedObjectSet(current, selectedIndices);
    applyEdit({ ...current, items: current.items.map((item, index) => {
      if (!selectedSet.has(index)) return item;
      const rest = { ...item };
      delete rest.group_id;
      return rest as BoardObject;
    }) });
  }, [applyEdit, selectedIndices]);

  function toggleLockSelected() {
    const current = boardRef.current;
    if (!current || !selectedIndices.length) return;
    const selectedSet = selectedObjectSet(current, selectedIndices);
    const unlock = current.items.filter((_, index) => selectedSet.has(index)).every((item) => item.locked);
    applyEdit({ ...current, items: current.items.map((item, index) => selectedSet.has(index) ? { ...item, locked: !unlock } as BoardObject : item) });
  }

  function changeLayer(toFront: boolean) {
    const current = boardRef.current;
    if (!current || selectedIndices.length === 0) return;
    const selectedSet = selectedObjectSet(current, selectedIndices);
    const order = orderedItemIndices(current.items);
    const selected = order.filter((index) => selectedSet.has(index));
    const remaining = order.filter((index) => !selectedSet.has(index));
    const nextOrder = toFront ? [...remaining, ...selected] : [...selected, ...remaining];
    const items = nextOrder.map((index, layer) => ({ ...current.items[index], layer } as BoardObject));
    applyEdit({ ...current, items });
    setSelectedIndices(nextOrder.flatMap((oldIndex, newIndex) => selectedSet.has(oldIndex) ? [newIndex] : []));
  }

  function openContextMenu(x: number, y: number, hitIndex: number | null) {
    if (hitIndex !== null && !selectedIndices.includes(hitIndex)) setSelectedIndices([hitIndex]);
    setContextMenu({ x: Math.max(8, Math.min(x, window.innerWidth - 218)), y: Math.max(8, Math.min(y, window.innerHeight - 368)) });
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing = target?.matches("input, textarea, select, [contenteditable='true']");
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "c" && !typing) {
        event.preventDefault();
        copySelected();
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "v" && !typing) {
        event.preventDefault();
        pasteObjects();
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "d" && !typing) {
        event.preventDefault();
        duplicateSelected();
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "g" && !typing) {
        event.preventDefault();
        if (event.shiftKey) ungroupSelected();
        else groupSelected();
      } else if (!typing && (event.key === "Delete" || event.key === "Backspace") && selectedIndices.length > 0) {
        event.preventDefault();
        removeSelected();
      } else if (!typing && event.key === "Escape" && presentation) {
        setPresentation(false);
        if (window.document.fullscreenElement) void window.document.exitFullscreen();
      } else if (!typing && !event.ctrlKey && !event.metaKey) {
        const shortcut = TOOLBAR.find((entry) => entry.shortcut?.toLowerCase() === event.key.toLowerCase());
        if (shortcut) setTool(shortcut.id);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [copySelected, duplicateSelected, groupSelected, pasteObjects, presentation, redo, removeSelected, selectedIndices, undo, ungroupSelected]);

  function downloadFile(name: string, contents: BlobPart, mime: string) {
    const url = URL.createObjectURL(new Blob([contents], { type: mime }));
    const anchor = window.document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function exportBoard() {
    if (!board) return;
    const base = board.title.replace(/[\\/:*?"<>|]+/g, "-").trim() || "Likhio board";
    downloadFile(`${base}.likhio`, serializeBoardFile(board), "application/json;charset=utf-8");
  }

  function exportPng() {
    const dataUrl = canvasRef.current?.exportPng();
    if (!dataUrl || !board) return;
    const anchor = window.document.createElement("a");
    anchor.href = dataUrl;
    anchor.download = `${board.title.replace(/[^a-z0-9-]+/gi, "-") || "likhio-board"}.png`;
    anchor.click();
  }

  async function importFile(file?: File) {
    if (!file) return;
    try {
      const imported = parseBoardFile(await file.text());
      applyEdit(imported);
      setSelectedIndices([]);
      canvasRef.current?.fit();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "This board could not be imported.");
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  }

  function updateTitle(title: string) {
    if (!boardRef.current) return;
    const next = { ...boardRef.current, title: title.slice(0, 100) };
    setStatus("Unsaved changes");
    boardRef.current = next;
    setBoard(next);
  }

  function updatePaper(change: Partial<BoardDocument["board"]>) {
    if (!boardRef.current) return;
    applyEdit({ ...boardRef.current, board: { ...boardRef.current.board, ...change } });
  }

  function toggleBoardTheme() {
    window.localStorage.setItem("likhio-board-theme", darkTheme ? "light" : "dark");
    window.dispatchEvent(new Event("likhio-board-theme-change"));
  }

  function createText(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!board || !textPoint || !textValue.trim()) { setTextPoint(null); return; }
    const layer = board.items.reduce((highest, item, index) => Math.max(highest, item.layer ?? index), -1) + 1;
    const text: TextObject = { type: "text", text: textValue.trim(), position: [textPoint.x, textPoint.y], color: inkColor, font_family: "Manrope", font_size: 24, layer };
    applyEdit({ ...board, items: [...board.items, text] });
    setSelectedIndices([board.items.length]);
    setTextPoint(null);
    setTextValue("");
  }

  function updateSelected(change: Partial<BoardObject>) {
    if (!boardRef.current || selectedIndex === null) return;
    const items = [...boardRef.current.items];
    items[selectedIndex] = { ...items[selectedIndex], ...change } as BoardObject;
    applyEdit({ ...boardRef.current, items });
  }

  function chooseConnectivityMode(mode: ConnectivityMode) {
    if (mode === "low-bandwidth" && !isCloudBoard) return;
    setConnectivityMode(mode);
    setStatus(mode === "offline"
      ? isCloudBoard ? "Offline Whiteboard Mode · cloud sync paused" : "Offline Whiteboard Mode · saved on this device"
      : "Low Bandwidth Mode · vector updates batched");
    try { window.localStorage.setItem(`likhio-connectivity-${boardId}`, mode); } catch { /* The board remains locally saved even if this preference cannot persist. */ }
    if (mode === "low-bandwidth" && boardRef.current) pendingCloudDocument.current = boardRef.current;
  }

  async function resolveCloudConflict(choice: "merged" | "kept-local" | "kept-cloud") {
    if (!cloudConflict || !cloudTarget.current) return;
    const localDocument = boardRef.current ?? cloudConflict.localDocument;
    const document = choice === "kept-cloud"
      ? cloudConflict.remoteDocument
      : choice === "merged"
        ? mergeBoardDocuments(cloudConflict.baseDocument, localDocument, cloudConflict.remoteDocument)
        : localDocument;
    const resolvedConflict: BoardConflict = { ...cloudConflict, localDocument, resolved: choice };
    const target = cloudTarget.current;
    target.revision = cloudConflict.remoteRevision;
    await saveBoard(boardId, document, {
      cloudId: target.id,
      cloudRevision: target.revision,
      cloudBaseDocument: cloudConflict.remoteDocument,
      cloudSyncPending: choice !== "kept-cloud",
      cloudConflict: resolvedConflict,
    });
    boardRef.current = document;
    setBoard(document);
    setCloudConflict(null);
    if (choice === "kept-cloud") {
      pendingCloudDocument.current = null;
      setStatus("Cloud version restored. Both versions remain in this device’s conflict backup.");
    } else {
      pendingCloudDocument.current = document;
      setStatus(choice === "merged" ? "Versions merged locally; syncing the merged board…" : "Device version selected; syncing it over the newer cloud version…");
      void flushCloudQueue();
    }
  }

  async function togglePresentation() {
    if (!presentation) {
      setPresentation(true);
      try { await window.document.documentElement.requestFullscreen(); } catch { /* Fullscreen is optional; presentation view remains usable. */ }
    } else {
      setPresentation(false);
      if (window.document.fullscreenElement) await window.document.exitFullscreen();
    }
  }

  if (loading) return <div className="grid min-h-dvh place-items-center bg-[var(--app-bg)] text-sm text-[var(--muted-ink)]"><div className="rounded-2xl border border-[var(--line)] bg-white px-6 py-5">Opening your board…</div></div>;
  if (loadError || !board) return <div className="grid min-h-dvh place-items-center bg-[var(--app-bg)] p-5"><div className="max-w-md rounded-2xl border border-[var(--line)] bg-white p-7 text-center"><h1 className="text-lg font-semibold">Board unavailable</h1><p className="mt-2 text-sm leading-6 text-[var(--muted-ink)]">{loadError || "This board could not be opened."}</p><Button asChild variant="primary" className="mt-5"><Link href="/workspace"><ArrowLeft size={15} />Back to workspace</Link></Button></div></div>;

  return (
    <main data-board-theme={darkTheme ? "dark" : "light"} className={`board-shell fixed inset-0 flex min-h-[320px] flex-col overflow-hidden bg-white text-[var(--ink)] ${presentation ? "presentation-mode" : ""}`}>
      {!presentation && <header className="relative z-20 flex h-16 shrink-0 items-center justify-between border-b border-[var(--line)] bg-white px-3 max-[1024px]:h-auto max-[1024px]:min-h-[96px] max-[1024px]:flex-col max-[1024px]:items-stretch max-[1024px]:justify-center max-[1024px]:gap-1 max-[1024px]:px-2 max-[1024px]:py-1 sm:px-5">
        <div className="flex min-w-0 items-center gap-2 max-[1024px]:w-full max-[1024px]:justify-between max-[1024px]:gap-1 sm:gap-4">
          <Link href="/workspace" aria-label="Back to workspace" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[var(--muted-ink)] hover:bg-[var(--accent-soft)] hover:text-[var(--primary)]"><ArrowLeft size={17} aria-hidden="true" /></Link>
          <BrandLogo compact />
          <span className="hidden h-7 w-px bg-[var(--line)] sm:block" />
          <label className="min-w-0 flex-1 sm:flex-none"><span className="sr-only">Board title</span><input name="boardTitle" aria-label="Board title" value={board.title} onChange={(event) => updateTitle(event.target.value)} className="w-full max-w-[150px] truncate rounded-lg border border-transparent bg-transparent px-1 py-1.5 text-xs font-semibold text-[var(--primary-strong)] outline-none transition-[border-color,background-color] hover:border-[var(--line)] focus:border-[var(--accent)] focus:bg-[var(--surface-soft)] sm:max-w-[250px] sm:px-2 sm:text-[15px]" /></label>
          <span className="hidden min-w-0 items-center gap-1.5 truncate text-[11px] text-[var(--quiet-ink)] lg:flex">{realtime.connection === "connected" ? <><UsersRound size={14} aria-hidden="true" /><span>Live · {realtime.collaboratorCount + 1}</span></> : <><Cloud size={14} aria-hidden="true" /><span className="max-w-[210px] truncate">{status}</span></>}{realtime.notice && <span title={realtime.notice} className="ml-1 shrink-0 text-amber-700">· sync notice</span>}</span>
        </div>
        <div className="board-header-actions flex shrink-0 items-center gap-1.5 max-[1024px]:w-full max-[1024px]:flex-wrap max-[1024px]:justify-center max-[1024px]:gap-1 max-[1024px]:overflow-visible sm:gap-2">
          <div className="flex shrink-0 items-center gap-0.5"><Button variant="ghost" size="icon" aria-label="Undo" title="Undo (Ctrl+Z)" onClick={undo}><Undo2 size={17} aria-hidden="true" /></Button><Button variant="ghost" size="icon" aria-label="Redo" title="Redo (Ctrl+Y)" onClick={redo}><Redo2 size={17} aria-hidden="true" /></Button></div>
          <details className="relative">
            <summary aria-label="Connectivity modes" title="Connectivity modes" className="flex h-10 list-none items-center gap-1.5 rounded-xl border border-[var(--line)] px-2.5 text-xs font-semibold text-[var(--primary)] transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] sm:px-3"><Cloud size={15} aria-hidden="true" /><span className="hidden sm:inline">{connectivityMode === "offline" ? "Offline" : "Low bandwidth"}</span></summary>
            <div className="panel-float absolute right-0 top-11 z-40 w-[min(370px,calc(100vw-24px))] rounded-2xl border border-[var(--line)] bg-white p-4 shadow-xl">
              <div className="flex items-start justify-between gap-3"><div><h2 className="text-sm font-semibold text-[var(--primary-strong)]">Connectivity modes</h2><p className="mt-1 text-[11px] text-[var(--quiet-ink)]">Browser network: {networkOnline ? "available" : "offline"}</p></div><span className="rounded-full bg-[var(--accent-soft)] px-2 py-1 text-[10px] font-semibold text-[var(--primary)]">{connectivityMode === "offline" ? "Offline Whiteboard" : "Low Bandwidth"}</span></div>
              <div className="mt-3 grid gap-2">
                <button type="button" aria-pressed={connectivityMode === "offline"} onClick={() => chooseConnectivityMode("offline")} className={`rounded-xl border p-3 text-left transition-colors ${connectivityMode === "offline" ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "border-[var(--line)] hover:bg-[var(--surface-soft)]"}`}><span className="flex items-center gap-2 text-xs font-semibold text-[var(--primary-strong)]"><Cloud size={14} aria-hidden="true" />Offline Whiteboard Mode</span><span className="mt-1 block text-[11px] leading-5 text-[var(--muted-ink)]">Edit and save in this browser. Cloud sync is paused for this board.</span></button>
                <button type="button" aria-pressed={connectivityMode === "low-bandwidth"} disabled={!isCloudBoard} onClick={() => chooseConnectivityMode("low-bandwidth")} className={`rounded-xl border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${connectivityMode === "low-bandwidth" ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "border-[var(--line)] hover:bg-[var(--surface-soft)]"}`}><span className="flex items-center gap-2 text-xs font-semibold text-[var(--primary-strong)]"><Wifi size={14} aria-hidden="true" />Low Bandwidth Mode</span><span className="mt-1 block text-[11px] leading-5 text-[var(--muted-ink)]">{isCloudBoard ? "Batch vector updates and queue the latest local snapshot while offline. No media is streamed." : "Available for signed-in cloud boards; guest boards already send no network updates."}</span></button>
              </div>
              <div className="mt-3 grid gap-2 border-t border-[var(--line)] pt-3">
                <div className="rounded-xl bg-[var(--surface-soft)] p-3"><span className="flex items-center gap-2 text-xs font-semibold text-[var(--muted-ink)]"><Wifi size={14} aria-hidden="true" />Local Network Classroom <span className="ml-auto text-[10px] font-semibold text-amber-800">Unavailable</span></span><p className="mt-1 text-[11px] leading-5 text-[var(--quiet-ink)]">Needs a teacher-side host/signaling service and trusted HTTPS setup. Separate-device LAN testing is not done.</p></div>
                <div className="rounded-xl bg-[var(--surface-soft)] p-3"><span className="flex items-center gap-2 text-xs font-semibold text-[var(--muted-ink)]"><Radio size={14} aria-hidden="true" />Online Live Classroom</span><p className="mt-1 text-[11px] leading-5 text-[var(--quiet-ink)]">Browser meeting with a shared vector board, mic, camera, screen share, participant controls and chat. Requires server-side LiveKit configuration.</p><Link href="/classroom/new" className="mt-2 inline-flex min-h-9 items-center gap-2 rounded-lg bg-[var(--primary)] px-3 text-xs font-semibold text-white hover:bg-[var(--primary-strong)]"><Radio size={13} aria-hidden="true" />Start a classroom</Link></div>
              </div>
            </div>
          </details>
          <AirWritingControl canvasRef={canvasRef} sensitivity={sensitivity} onSensitivityChange={setSensitivity} />
          <details className="relative">
            <summary aria-label="Board file actions" title="Board file actions" className="flex h-10 list-none items-center gap-1.5 rounded-xl border border-[var(--line)] px-2.5 text-xs font-semibold text-[var(--primary)] transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] sm:px-3"><Download size={15} aria-hidden="true" /><span className="hidden sm:inline">Export</span></summary>
            <div className="panel-float absolute right-0 top-11 z-30 w-48 rounded-xl border border-[var(--line)] bg-white p-1.5">
              <button onClick={exportBoard} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-xs font-medium hover:bg-[var(--accent-soft)]"><Save size={15} />Download .likhio</button>
              <button onClick={exportPng} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-xs font-medium hover:bg-[var(--accent-soft)]"><Download size={15} />Export canvas as PNG</button>
              <button onClick={() => importRef.current?.click()} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-xs font-medium hover:bg-[var(--accent-soft)]"><FileUp size={15} />Import .likhio</button>
            </div>
          </details>
          <input ref={importRef} className="sr-only" type="file" accept=".likhio,.json,application/json" aria-label="Import a Likhio project" onChange={(event) => void importFile(event.target.files?.[0])} />
          <Button variant="ghost" size="icon" aria-label={darkTheme ? "Use light interface" : "Use dark interface"} title={darkTheme ? "Use light interface" : "Use dark interface"} onClick={toggleBoardTheme}>{darkTheme ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}</Button>
          <Button variant="secondary" size="icon" aria-label="Presentation mode" title="Presentation mode" onClick={() => void togglePresentation()}><Maximize size={16} aria-hidden="true" /></Button>
        </div>
      </header>}

      {!presentation && cloudConflict && <section aria-label="Cloud sync conflict" className="z-20 flex flex-wrap items-center justify-between gap-3 border-b border-amber-300 bg-amber-50 px-4 py-3 text-amber-950 sm:px-6">
        <div className="min-w-0"><h2 className="text-sm font-semibold">This board changed on another device</h2><p className="mt-0.5 text-xs leading-5 text-amber-900">Your local and cloud snapshots are both saved here. Merge independent edits, keep this device’s version, or open the cloud version.</p></div>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" size="small" onClick={() => void resolveCloudConflict("merged")}>Merge versions</Button>
          <Button variant="secondary" size="small" onClick={() => void resolveCloudConflict("kept-local")}>Keep this device</Button>
          <Button variant="ghost" size="small" onClick={() => void resolveCloudConflict("kept-cloud")}>Use cloud version</Button>
        </div>
      </section>}

      <section className="relative min-h-0 flex-1 overflow-hidden" aria-label="Whiteboard workspace">
        <CanvasSurface ref={canvasRef} document={board} tool={tool} color={inkColor} strokeWidth={inkWidth} selectedIndices={selectedIndices} onSelect={setSelectedIndices} onDocumentChange={applyEdit} onTextRequest={(point) => { setTextPoint(point); setTextValue(""); }} onZoomChange={setZoom} onContextRequest={openContextMenu} sensitivity={sensitivity} />

        {!presentation && <>
          <div className="board-tools panel-float absolute left-4 top-4 z-10 flex flex-col gap-1 rounded-2xl border border-[var(--line)] bg-white/95 p-1.5 max-sm:left-1/2 max-sm:top-2 max-sm:w-[calc(100vw-24px)] max-sm:max-w-[calc(100vw-24px)] max-sm:-translate-x-1/2 max-sm:flex-row max-sm:flex-wrap max-sm:justify-center max-sm:overflow-hidden md:left-5 md:top-5 md:p-2" role="toolbar" aria-label="Whiteboard tools">
            {TOOLBAR.map(({ id, label, shortcut, icon: Icon }, index) => {
              return <button key={id} onClick={() => setTool(id)} aria-pressed={tool === id} aria-label={`${label}${shortcut ? `, ${shortcut}` : ""}`} title={`${label}${shortcut ? ` · ${shortcut}` : ""}`} className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl transition-colors max-sm:h-11 max-sm:w-11 md:h-11 md:w-11 ${tool === id ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-[var(--muted-ink)] hover:bg-[var(--surface-soft)] hover:text-[var(--primary)]"}`}>
              <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
              {index === 1 && <span className="sr-only">Hold Space while dragging to pan</span>}
            </button>;
            })}
          </div>

          <div className="panel-float absolute bottom-3 left-1/2 z-30 flex max-w-[calc(100vw-24px)] -translate-x-1/2 flex-wrap items-center justify-center gap-2 overflow-visible rounded-2xl border border-[var(--line)] bg-white/95 px-2 py-2 sm:bottom-5 sm:gap-3 sm:px-4">
            <span className="hidden whitespace-nowrap text-xs font-semibold text-[var(--primary)] sm:inline">{TOOLBAR.find((entry) => entry.id === tool)?.label ?? "Pen"}</span>
            <div className="flex shrink-0 items-center gap-1.5" aria-label="Ink color">
              {[["#173c45", "Deep teal"], ["#269c93", "Lagoon"], ["#597fb5", "Blue"], ["#7961bd", "Violet"], ["#d76a68", "Coral"], ["#d79b43", "Ochre"], ["#202629", "Charcoal"]].map(([value, name]) => <button key={value} type="button" onClick={() => setInkColor(value)} aria-label={`Ink color ${name}`} aria-pressed={inkColor === value} className={`h-6 w-6 shrink-0 rounded-full border-2 transition-transform ${inkColor === value ? "scale-110 border-white ring-2 ring-[var(--accent)]" : "border-white hover:scale-110"}`} style={{ backgroundColor: value }} />)}
            </div>
            <span className="h-6 w-px shrink-0 bg-[var(--line)]" />
            <label className="hidden min-w-[108px] items-center gap-2 text-[11px] text-[var(--muted-ink)] sm:flex"><span>Width</span><input aria-label="Ink width" type="range" min="1" max="18" value={inkWidth} onChange={(event) => setInkWidth(Number(event.target.value))} className="w-[74px] accent-[var(--accent)]" /><span className="w-5 tabular-nums">{inkWidth}</span></label>
            <span className="h-6 w-px shrink-0 bg-[var(--line)]" />
            <details className="relative shrink-0">
              <summary aria-label="Customize board paper" title="Customize board paper" className="grid h-9 w-9 list-none place-items-center rounded-xl text-[var(--muted-ink)] hover:bg-[var(--accent-soft)] hover:text-[var(--primary)]"><Palette size={16} aria-hidden="true" /></summary>
              <div className="panel-float absolute bottom-11 left-1/2 z-30 max-h-[calc(100dvh-120px)] w-[min(280px,calc(100vw-24px))] -translate-x-1/2 overflow-y-auto rounded-xl border border-[var(--line)] bg-white p-4">
                <h2 className="text-xs font-semibold text-[var(--primary)]">Board paper</h2>
                <label className="mt-3 flex items-center justify-between gap-3 text-xs text-[var(--muted-ink)]">Ink width <input aria-label="Ink width" type="range" min="1" max="18" value={inkWidth} onChange={(event) => setInkWidth(Number(event.target.value))} className="w-28 accent-[var(--accent)]" /></label>
                <label className="mt-3 flex items-center justify-between text-xs text-[var(--muted-ink)]">Canvas color<input aria-label="Canvas background color" type="color" value={board.board.background_color.length === 9 ? `#${board.board.background_color.slice(3)}` : board.board.background_color} onChange={(event) => updatePaper({ background_color: `#ff${event.target.value.slice(1)}` })} className="h-8 w-12 cursor-pointer rounded border-0 bg-transparent" /></label>
                <label className="mt-3 flex items-center justify-between gap-3 text-xs text-[var(--muted-ink)]">Pattern<select aria-label="Canvas pattern" value={board.board.pattern} onChange={(event) => updatePaper({ pattern: event.target.value })} className="h-9 min-w-32 rounded-lg border border-[var(--line)] bg-white px-2 text-xs text-[var(--ink)]"><option value="plain">Plain</option><option value="dots">Dots</option><option value="small-grid">Small grid</option><option value="large-grid">Large grid</option><option value="ruled">Ruled</option><option value="graph">Graph</option><option value="math">Math</option><option value="isometric">Isometric</option></select></label>
                <label className="mt-3 flex items-center justify-between gap-3 text-xs text-[var(--muted-ink)]">Pattern color<input aria-label="Pattern color" type="color" value={board.board.pattern_color.length === 9 ? `#${board.board.pattern_color.slice(3)}` : board.board.pattern_color} onChange={(event) => updatePaper({ pattern_color: `#ff${event.target.value.slice(1)}` })} className="h-8 w-12 cursor-pointer rounded border-0 bg-transparent" /></label>
              </div>
            </details>
          </div>

          <div className="panel-float absolute bottom-[98px] right-3 z-10 flex items-center gap-0.5 rounded-2xl border border-[var(--line)] bg-white/95 p-1 sm:bottom-5 sm:right-4 sm:gap-1 md:right-5">
            <Button variant="ghost" size="icon" aria-label="Zoom out" onClick={() => canvasRef.current?.zoomBy(1 / 1.18)}><Minus size={15} /></Button>
            <button aria-label="Zoom level; fit board to view" onClick={() => canvasRef.current?.fit()} className="min-w-[54px] rounded-lg px-1 py-2 text-center text-[11px] font-semibold tabular-nums text-[var(--muted-ink)]">{Math.round(zoom * 100)}%</button>
            <Button variant="ghost" size="icon" aria-label="Zoom in" onClick={() => canvasRef.current?.zoomBy(1.18)}><Plus size={15} /></Button>
          </div>

          {selectedIndices.length > 1 && <aside className="panel-float absolute right-4 top-4 z-20 max-h-[calc(100dvh-24px)] w-[min(270px,calc(100vw-32px))] overflow-y-auto rounded-2xl border border-[var(--line)] bg-white p-4 max-[640px]:right-3 max-[640px]:top-[112px] max-[640px]:max-h-[calc(100dvh-128px)] md:right-5 md:top-5" aria-label="Multiple selection settings"><div className="flex items-center justify-between"><h2 className="text-xs font-semibold text-[var(--primary)]">{selectedIndices.length} objects selected</h2><button onClick={() => setSelectedIndices([])} aria-label="Clear selection" className="grid h-8 w-8 place-items-center rounded-lg hover:bg-[var(--accent-soft)]"><X size={15} /></button></div><div className="mt-3 grid grid-cols-2 gap-2"><Button size="small" variant="secondary" onClick={copySelected}><Copy size={14} />Copy</Button><Button size="small" variant="secondary" onClick={toggleLockSelected}>{board.items.filter((_, index) => selectedIndices.includes(index)).every((item) => item.locked) ? <UnlockKeyhole size={14} /> : <LockKeyhole size={14} />}Lock</Button><Button size="small" variant="secondary" onClick={() => changeLayer(true)}><Layers2 size={14} />To front</Button><Button size="small" variant="danger" onClick={removeSelected}><Eraser size={14} />Delete</Button></div></aside>}
          {selected && <Inspector key={selectedIndex} item={selected} onChange={updateSelected} onDelete={removeSelected} onClose={() => setSelectedIndices([])} onLock={toggleLockSelected} onFront={() => changeLayer(true)} onBack={() => changeLayer(false)} />}
          {contextMenu && <><button className="fixed inset-0 z-40 cursor-default" aria-label="Close object menu" onClick={() => setContextMenu(null)} /><div role="menu" aria-label="Object actions" className="panel-float fixed z-50 max-h-[calc(100dvh-16px)] w-[202px] overflow-y-auto rounded-xl border border-[var(--line)] bg-white p-1.5" style={{ left: contextMenu.x, top: contextMenu.y }}>
            <ContextAction label="Copy" shortcut="Ctrl+C" disabled={!selectedIndices.length} onClick={() => { copySelected(); setContextMenu(null); }} />
            <ContextAction label="Duplicate" shortcut="Ctrl+D" disabled={!selectedIndices.length} onClick={() => { duplicateSelected(); setContextMenu(null); }} />
            <ContextAction label="Group" shortcut="Ctrl+G" disabled={selectedIndices.length < 2} onClick={() => { groupSelected(); setContextMenu(null); }} />
            <ContextAction label="Ungroup" shortcut="Ctrl+Shift+G" disabled={!selectedIndices.some((index) => board.items[index]?.group_id)} onClick={() => { ungroupSelected(); setContextMenu(null); }} />
            <div className="my-1 border-t border-[var(--line)]" />
            <ContextAction label={board.items.filter((_, index) => selectedIndices.includes(index)).every((item) => item.locked) ? "Unlock" : "Lock"} disabled={!selectedIndices.length} onClick={() => { toggleLockSelected(); setContextMenu(null); }} />
            <ContextAction label="Bring to front" disabled={!selectedIndices.length} onClick={() => { changeLayer(true); setContextMenu(null); }} />
            <ContextAction label="Send to back" disabled={!selectedIndices.length} onClick={() => { changeLayer(false); setContextMenu(null); }} />
            <ContextAction label="Delete" shortcut="Del" destructive disabled={!selectedIndices.length} onClick={() => { removeSelected(); setContextMenu(null); }} />
          </div></>}
          {error && <div role="alert" className="panel-float absolute bottom-[76px] left-4 z-20 max-w-[min(420px,calc(100vw-32px))] rounded-xl border border-rose-200 bg-white px-4 py-3 text-xs leading-5 text-rose-900 md:bottom-5 md:left-auto md:right-5">{error}</div>}
          <span className="sr-only" aria-live="polite">{status}</span>
        </>}
      </section>

      {presentation && <button onClick={() => void togglePresentation()} className="absolute right-5 top-5 z-30 rounded-xl border border-[var(--line)] bg-white px-4 py-2 text-sm font-semibold shadow-lg">Exit presentation · Esc</button>}

      {textPoint && <div className="fixed inset-0 z-50 grid place-items-center bg-[#173c45]/25 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setTextPoint(null); }}>
        <form role="dialog" aria-modal="true" aria-labelledby="add-text-title" onSubmit={createText} className="panel-float my-auto max-h-[calc(100dvh-32px)] w-full max-w-[430px] overflow-y-auto rounded-2xl border border-[var(--line)] bg-white p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3"><div><h2 id="add-text-title" className="text-base font-semibold">Add a thought</h2><p className="mt-1 text-xs text-[var(--muted-ink)]">Your text stays editable on this board and in .likhio files.</p></div><button type="button" onClick={() => setTextPoint(null)} aria-label="Close text editor" className="grid h-9 w-9 place-items-center rounded-lg text-[var(--quiet-ink)] hover:bg-[var(--accent-soft)]"><X size={17} /></button></div>
          <label className="mt-5 block text-xs font-semibold text-[var(--muted-ink)]">Board text<textarea autoFocus rows={4} value={textValue} onChange={(event) => setTextValue(event.target.value)} placeholder="Write in English or বাংলা…" className="mt-2 w-full resize-y rounded-xl border border-[var(--line-strong)] bg-white px-3 py-3 text-base leading-7 text-[var(--ink)] outline-none focus:border-[var(--accent)]" /></label>
          <div className="mt-5 flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setTextPoint(null)}>Cancel</Button><Button type="submit" variant="primary" disabled={!textValue.trim()}>Add to board <Check size={15} /></Button></div>
        </form>
      </div>}

      {!presentation && <div className="pointer-events-none absolute left-4 top-[calc(100%-3.5rem)] z-10 hidden items-center gap-1.5 text-[10px] text-[var(--quiet-ink)] md:flex"><span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />Local board · autosaved here</div>}
    </main>
  );
}

function Inspector({ item, onChange, onDelete, onClose, onLock, onFront, onBack }: { item: BoardObject; onChange: (change: Partial<BoardObject>) => void; onDelete: () => void; onClose: () => void; onLock: () => void; onFront: () => void; onBack: () => void }) {
  return <aside className="panel-float absolute right-4 top-4 z-20 max-h-[calc(100dvh-24px)] w-[min(270px,calc(100vw-32px))] overflow-y-auto rounded-2xl border border-[var(--line)] bg-white p-4 max-[640px]:right-3 max-[640px]:top-[112px] max-[640px]:max-h-[calc(100dvh-128px)] md:right-5 md:top-5" aria-label="Selection settings">
    <div className="flex items-center justify-between"><h2 className="text-xs font-semibold text-[var(--primary)]">Selection</h2><button onClick={onClose} aria-label="Close selection settings" className="grid h-8 w-8 place-items-center rounded-lg hover:bg-[var(--accent-soft)]"><X size={15} /></button></div>
    <div className="mt-2 grid grid-cols-3 gap-1.5"><Button size="small" variant="secondary" title={item.locked ? "Unlock object" : "Lock object"} onClick={onLock}>{item.locked ? <UnlockKeyhole size={14} /> : <LockKeyhole size={14} />}{item.locked ? "Unlock" : "Lock"}</Button><Button size="small" variant="secondary" title="Bring to front" onClick={onFront}><Layers2 size={14} />Front</Button><Button size="small" variant="secondary" title="Send to back" onClick={onBack}><Layers2 className="rotate-180" size={14} />Back</Button></div>
    <label className="mt-3 flex items-center justify-between text-[11px] font-medium text-[var(--muted-ink)]">Rotation<input aria-label="Object rotation in degrees" type="number" min="-360" max="360" step="1" value={item.rotation ?? 0} onChange={(event) => onChange({ rotation: Number(event.target.value) })} className="h-8 w-20 rounded-lg border border-[var(--line)] px-2 text-right text-xs text-[var(--ink)]" /></label>
    {item.type === "text" ? <TextInspector item={item} onChange={onChange} /> : <StrokeInspector item={item} onChange={onChange} />}
    <Button variant="danger" size="small" className="mt-4 w-full" onClick={onDelete}><Eraser size={14} />Delete selection</Button>
  </aside>;
}

function ContextAction({ label, shortcut, disabled = false, destructive = false, onClick }: { label: string; shortcut?: string; disabled?: boolean; destructive?: boolean; onClick: () => void }) {
  return <button role="menuitem" disabled={disabled} onClick={onClick} className={`flex min-h-9 w-full items-center justify-between gap-3 rounded-lg px-3 text-left text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40 ${destructive ? "text-rose-800 hover:bg-rose-50" : "text-[var(--ink)] hover:bg-[var(--accent-soft)]"}`}><span>{label}</span>{shortcut && <span className="text-[10px] text-[var(--quiet-ink)]">{shortcut}</span>}</button>;
}

function TextInspector({ item, onChange }: { item: TextObject; onChange: (change: Partial<BoardObject>) => void }) {
  const [value, setValue] = useState(item.text);
  return <div className="mt-3"><label className="text-[11px] font-medium text-[var(--muted-ink)]">Text<textarea value={value} onChange={(event) => setValue(event.target.value)} rows={4} className="mt-1.5 w-full resize-y rounded-lg border border-[var(--line)] p-2 text-xs leading-5 outline-none focus:border-[var(--accent)]" /></label><Button size="small" variant="accent" className="mt-2 w-full" onClick={() => onChange({ text: value })}>Update text</Button><label className="mt-3 flex items-center justify-between text-[11px] font-medium text-[var(--muted-ink)]">Font size<input aria-label="Text font size" type="number" min="8" max="256" value={item.font_size} onChange={(event) => onChange({ font_size: Number(event.target.value) })} className="h-8 w-20 rounded-lg border border-[var(--line)] px-2 text-right text-xs text-[var(--ink)]" /></label><label className="mt-3 block text-[11px] font-medium text-[var(--muted-ink)]">Text width<input aria-label="Text width" type="range" min="32" max="1200" value={item.text_width ?? 320} onChange={(event) => onChange({ text_width: Number(event.target.value) })} className="mt-2 w-full accent-[var(--accent)]" /></label>{item.background_color && <label className="mt-3 flex items-center justify-between text-[11px] font-medium text-[var(--muted-ink)]">Note color<input aria-label="Sticky note color" type="color" value={item.background_color.length === 9 ? `#${item.background_color.slice(3)}` : item.background_color} onChange={(event) => onChange({ background_color: `#ff${event.target.value.slice(1)}` })} className="h-8 w-12 cursor-pointer rounded border-0 bg-transparent" /></label>}</div>;
}

function StrokeInspector({ item, onChange }: { item: Exclude<BoardObject, TextObject>; onChange: (change: Partial<BoardObject>) => void }) {
  const colorValue = item.color.length === 9 ? `#${item.color.slice(3)}` : item.color;
  return <div className="mt-3 space-y-3"><label className="flex items-center justify-between text-[11px] font-medium text-[var(--muted-ink)]">Ink color<input aria-label="Selected object color" type="color" value={colorValue} onChange={(event) => onChange({ color: `#ff${event.target.value.slice(1)}` })} className="h-8 w-12 cursor-pointer rounded border-0 bg-transparent" /></label><label className="block text-[11px] font-medium text-[var(--muted-ink)]">Stroke width<input aria-label="Selected stroke width" type="range" min="1" max="18" value={item.width} onChange={(event) => onChange({ width: Number(event.target.value) })} className="mt-2 w-full accent-[var(--accent)]" /></label></div>;
}
