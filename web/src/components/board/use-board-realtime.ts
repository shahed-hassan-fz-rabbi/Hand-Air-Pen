"use client";

import { useEffect, useRef, useState } from "react";
import type { BoardDocument } from "@/lib/board-document";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { MAX_REALTIME_UPDATE_BASE64_CHARS, realtimeRetryDelay, takeRealtimeUpdateBatch } from "@/lib/realtime-batching";
import { applyBoardDocument, boardDocumentFromYDoc, Y } from "@/lib/yjs-board";

type Connection = "offline" | "connecting" | "connected";
const LOCAL_ORIGIN = Symbol("likhio-local-edit");
const REMOTE_ORIGIN = Symbol("likhio-realtime-update");

function encodeBase64(update: Uint8Array): string {
  let binary = "";
  for (let start = 0; start < update.length; start += 16_384) {
    binary += String.fromCharCode(...update.subarray(start, Math.min(start + 16_384, update.length)));
  }
  return btoa(binary);
}

function decodeBase64(encoded: string): Uint8Array {
  const binary = atob(encoded);
  const update = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) update[index] = binary.charCodeAt(index);
  return update;
}

export function useBoardRealtime({
  boardId,
  enabled,
  lowBandwidth = false,
  document,
  onRemoteDocument,
}: {
  boardId: string | null;
  enabled: boolean;
  lowBandwidth?: boolean;
  document: BoardDocument | null;
  onRemoteDocument: (document: BoardDocument) => void;
}) {
  const documentRef = useRef(document);
  const onDocumentRef = useRef(onRemoteDocument);
  const sharedRef = useRef<Y.Doc | null>(null);
  const [connection, setConnection] = useState<Connection>("offline");
  const [collaboratorCount, setCollaboratorCount] = useState(0);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    documentRef.current = document;
    onDocumentRef.current = onRemoteDocument;
  }, [document, onRemoteDocument]);

  const ready = Boolean(enabled && boardId && document && isSupabaseConfigured());
  useEffect(() => {
    if (!ready || !boardId || !documentRef.current) {
      sharedRef.current?.destroy();
      sharedRef.current = null;
      setConnection("offline");
      setCollaboratorCount(0);
      return;
    }

    let alive = true;
    let subscribed = false;
    let sending = false;
    let flushTimer: number | null = null;
    let retryTimer: number | null = null;
    let retryAttempt = 0;
    let scheduleFlush: () => void = () => undefined;
    let scheduleRetry: () => void = () => undefined;
    const pendingUpdates: Uint8Array[] = [];
    const shared = new Y.Doc();
    sharedRef.current = shared;
    const normalized = applyBoardDocument(shared, documentRef.current, LOCAL_ORIGIN);
    if (JSON.stringify(normalized) !== JSON.stringify(documentRef.current)) onDocumentRef.current(normalized);
    const supabase = createSupabaseBrowserClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    const flushUpdates = () => {
      if (flushTimer !== null) { window.clearTimeout(flushTimer); flushTimer = null; }
      if (!channel || !subscribed || sending || pendingUpdates.length === 0) return;
      const { update: batch, skippedOversized } = takeRealtimeUpdateBatch(pendingUpdates);
      if (skippedOversized > 0) setNotice("A large update is saved locally and will sync with the next cloud snapshot.");
      if (!batch) return;
      const activeChannel = channel;
      sending = true;
      void activeChannel.send({ type: "broadcast", event: "y-update", payload: { update: encodeBase64(batch) } })
        .then((result) => {
          sending = false;
          if (!alive) return;
          if (result !== "ok") {
            pendingUpdates.unshift(batch);
            setNotice("Realtime is delayed; vector updates remain queued with a local copy.");
            retryAttempt += 1;
            scheduleRetry();
            return;
          }
          retryAttempt = 0;
          if (retryTimer !== null) { window.clearTimeout(retryTimer); retryTimer = null; }
          if (pendingUpdates.length) scheduleFlush();
        })
        .catch(() => {
          sending = false;
          if (!alive) return;
          pendingUpdates.unshift(batch);
          setNotice("Realtime is unavailable; vector updates remain queued with a local copy.");
          retryAttempt += 1;
          scheduleRetry();
        });
    };
    scheduleRetry = () => {
      if (retryTimer !== null || !alive || !subscribed || pendingUpdates.length === 0) return;
      retryTimer = window.setTimeout(() => {
        retryTimer = null;
        flushUpdates();
      }, realtimeRetryDelay(retryAttempt - 1));
    };
    scheduleFlush = () => {
      if (!subscribed || pendingUpdates.length === 0) return;
      if (!lowBandwidth) { flushUpdates(); return; }
      if (flushTimer === null) flushTimer = window.setTimeout(flushUpdates, 650);
    };
    const handleUpdate = (update: Uint8Array, origin: unknown) => {
      if (origin === REMOTE_ORIGIN) {
        const next = boardDocumentFromYDoc(shared);
        if (JSON.stringify(next) !== JSON.stringify(documentRef.current)) onDocumentRef.current(next);
        return;
      }
      if (!subscribed) return;
      pendingUpdates.push(update);
      scheduleFlush();
    };
    shared.on("update", handleUpdate);
    setConnection("connecting");
    setNotice("");

    void (async () => {
      const { data, error } = await supabase.auth.getUser();
      if (!alive) return;
      if (error || !data.user) {
        setConnection("offline");
        return;
      }
      channel = supabase.channel(`board:${boardId}`, {
        config: { private: true, presence: { key: data.user.id } },
      });
      channel.on("broadcast", { event: "y-update" }, ({ payload }) => {
        if (typeof payload?.update !== "string" || payload.update.length > MAX_REALTIME_UPDATE_BASE64_CHARS) {
          setNotice("A collaborator update exceeded the realtime limit. The cloud snapshot is saved separately.");
          return;
        }
        try { Y.applyUpdate(shared, decodeBase64(payload.update), REMOTE_ORIGIN); }
        catch { setNotice("A collaborator update could not be read. Reload this board to resync."); }
      });
      channel.on("presence", { event: "sync" }, () => {
        if (!channel) return;
        setCollaboratorCount(Math.max(0, Object.keys(channel.presenceState()).length - 1));
      });
      channel.subscribe(async (status) => {
        if (!alive) return;
        if (status === "SUBSCRIBED") {
          subscribed = true;
          retryAttempt = 0;
          if (retryTimer !== null) { window.clearTimeout(retryTimer); retryTimer = null; }
          setConnection("connected");
          await channel?.track({ user_id: data.user.id, name: String(data.user.user_metadata.full_name ?? data.user.email ?? "Likhio user"), online_at: new Date().toISOString() });
          pendingUpdates.length = 0;
          pendingUpdates.push(Y.encodeStateAsUpdate(shared));
          flushUpdates();
          window.dispatchEvent(new Event("likhio:cloud-reconnected"));
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          subscribed = false;
          setConnection("offline");
          if (status === "CHANNEL_ERROR") setNotice("Realtime access is unavailable; local and snapshot saves remain active.");
        }
      });
    })().catch(() => {
      if (alive) { setConnection("offline"); setNotice("Realtime connection failed; local and snapshot saves remain active."); }
    });

    return () => {
      alive = false;
      subscribed = false;
      if (flushTimer !== null) window.clearTimeout(flushTimer);
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      shared.off("update", handleUpdate);
      if (channel) void supabase.removeChannel(channel);
      shared.destroy();
      if (sharedRef.current === shared) sharedRef.current = null;
    };
  }, [boardId, lowBandwidth, ready]);

  useEffect(() => {
    const shared = sharedRef.current;
    if (!shared || !document) return;
    const normalized = applyBoardDocument(shared, document, LOCAL_ORIGIN);
    if (JSON.stringify(normalized) !== JSON.stringify(document)) onDocumentRef.current(normalized);
  }, [boardId, document, enabled]);

  return { connection, collaboratorCount, notice };
}
