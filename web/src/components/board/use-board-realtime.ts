"use client";

import { useEffect, useRef, useState } from "react";
import type { BoardDocument } from "@/lib/board-document";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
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
  document,
  onRemoteDocument,
}: {
  boardId: string | null;
  enabled: boolean;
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
    const shared = new Y.Doc();
    sharedRef.current = shared;
    const normalized = applyBoardDocument(shared, documentRef.current, LOCAL_ORIGIN);
    if (JSON.stringify(normalized) !== JSON.stringify(documentRef.current)) onDocumentRef.current(normalized);
    const supabase = createSupabaseBrowserClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    const sendUpdate = (update: Uint8Array) => {
      if (!channel) return;
      if (update.byteLength > 700_000) {
        setNotice("A large update is saved locally and will sync with the next cloud snapshot.");
        return;
      }
      const encoded = encodeBase64(update);
      void channel.send({ type: "broadcast", event: "y-update", payload: { update: encoded } })
        .then((result) => { if (result !== "ok") setNotice("Realtime is delayed; the cloud snapshot and offline copy remain available."); })
        .catch(() => setNotice("Realtime is unavailable; the cloud snapshot and offline copy remain available."));
    };
    const handleUpdate = (update: Uint8Array, origin: unknown) => {
      if (origin === REMOTE_ORIGIN) {
        const next = boardDocumentFromYDoc(shared);
        if (JSON.stringify(next) !== JSON.stringify(documentRef.current)) onDocumentRef.current(next);
        return;
      }
      if (!subscribed || !channel) return;
      sendUpdate(update);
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
        if (typeof payload?.update !== "string") return;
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
          setConnection("connected");
          await channel?.track({ user_id: data.user.id, name: String(data.user.user_metadata.full_name ?? data.user.email ?? "Likhio user"), online_at: new Date().toISOString() });
          sendUpdate(Y.encodeStateAsUpdate(shared));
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
      shared.off("update", handleUpdate);
      if (channel) void supabase.removeChannel(channel);
      shared.destroy();
      if (sharedRef.current === shared) sharedRef.current = null;
    };
  }, [boardId, ready]);

  useEffect(() => {
    const shared = sharedRef.current;
    if (!shared || !document) return;
    const normalized = applyBoardDocument(shared, document, LOCAL_ORIGIN);
    if (JSON.stringify(normalized) !== JSON.stringify(document)) onDocumentRef.current(normalized);
  }, [boardId, document, enabled]);

  return { connection, collaboratorCount, notice };
}
