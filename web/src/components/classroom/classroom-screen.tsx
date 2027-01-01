"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, CameraOff, Check, ChevronLeft, Copy, Focus, Hand, LocateFixed, Mic, MicOff, MonitorUp, PenLine, Send, Shield, UserRound, Users, Wifi, X } from "lucide-react";
import QRCode from "qrcode";
import { ConnectionQuality, Participant, Room, RoomEvent, Track, VideoPresets } from "livekit-client";
import { AirWritingControl } from "@/components/board/air-writing-control";
import { CanvasSurface, type CanvasTool, type WhiteboardHandle } from "@/components/board/canvas-surface";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Button } from "@/components/ui/button";
import { createBoardDocument, type BoardDocument } from "@/lib/board-document";
import type { CanvasCamera } from "@/lib/coordinates";
import { createLocalBoard, saveBoard } from "@/lib/board-store";
import { qualityTransitionDelay, shouldAdaptToLowBandwidth } from "@/lib/classroom/network-quality";
import { classroomUpdateBatchDelay } from "@/lib/classroom/update-batching";
import { ClassroomUpdateAssembler, encodeClassroomUpdate, parseClassroomControl, type ClassroomControl, type ClassroomChatMessage } from "@/lib/classroom/data-protocol";
import { mergeRealtimeUpdates } from "@/lib/realtime-batching";
import { applyBoardDocument, boardDocumentFromYDoc, Y } from "@/lib/yjs-board";

type Role = "host" | "guest";
type Credentials = { room: string; url: string; token: string; identity: string; hostIdentity: string; displayName: string; role: Role };
type ChatMessage = ClassroomChatMessage;

const REMOTE_ORIGIN = "classroom-remote";
const DATA_TOPIC = "likhio-classroom-v1";
const CONTROL_TOPIC = "likhio-classroom-control-v1";

function ParticipantTile({ participant, isLocal, raised }: { participant: Participant; isLocal: boolean; raised: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const cameraTrack = participant.getTrackPublication(Track.Source.ScreenShare)?.track ?? participant.getTrackPublication(Track.Source.Camera)?.track;
  const microphoneTrack = participant.getTrackPublication(Track.Source.Microphone)?.track;
  useEffect(() => {
    const videoElement = videoRef.current;
    if (!cameraTrack || !videoElement) return;
    cameraTrack.attach(videoElement);
    return () => { cameraTrack.detach(videoElement); };
  }, [cameraTrack]);
  useEffect(() => {
    const audioElement = audioRef.current;
    if (!microphoneTrack || isLocal || !audioElement) return;
    microphoneTrack.attach(audioElement);
    return () => { microphoneTrack.detach(audioElement); };
  }, [microphoneTrack, isLocal]);

  return <div className="relative aspect-video overflow-hidden rounded-xl bg-[#eaf2f1] text-[#173c45]">
    {cameraTrack?.kind === Track.Kind.Video ? <video ref={videoRef} autoPlay playsInline muted={isLocal} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center"><span className="grid h-12 w-12 place-items-center rounded-full bg-white text-lg font-semibold shadow-sm">{(participant.name || "?").slice(0, 1).toUpperCase()}</span></div>}
    <audio ref={audioRef} autoPlay />
    <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/60 to-transparent px-2 pb-2 pt-6 text-xs font-medium text-white"><span className="truncate">{participant.name || (isLocal ? "You" : "Participant")}{isLocal ? " · you" : ""}</span>{raised && <span aria-label="Raised hand" title="Raised hand">✋</span>}</div>
  </div>;
}

function ScreenShareStage({ participant, isLocal }: { participant: Participant; isLocal: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const videoTrack = participant.getTrackPublication(Track.Source.ScreenShare)?.track;
  const audioTrack = participant.getTrackPublication(Track.Source.ScreenShareAudio)?.track;

  useEffect(() => {
    const element = videoRef.current;
    if (!videoTrack || !element) return;
    videoTrack.attach(element);
    return () => { videoTrack.detach(element); };
  }, [videoTrack]);
  useEffect(() => {
    const element = audioRef.current;
    if (!audioTrack || isLocal || !element) return;
    audioTrack.attach(element);
    return () => { audioTrack.detach(element); };
  }, [audioTrack, isLocal]);

  return <div className="relative h-full w-full overflow-hidden rounded-2xl border border-white/15 bg-[#102b31] shadow-xl" aria-label={`Screen shared by ${participant.name || "participant"}`}>
    {videoTrack?.kind === Track.Kind.Video ? <video ref={videoRef} autoPlay playsInline muted={isLocal} className="h-full w-full object-contain" /> : <div className="grid h-full place-items-center text-sm text-white/75">Waiting for shared screen…</div>}
    <audio ref={audioRef} autoPlay />
    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-3 pb-3 pt-8 text-xs font-medium text-white">Sharing screen · {participant.name || "Participant"}{audioTrack && !isLocal ? " · shared audio" : ""}</div>
  </div>;
}

async function publishChunks(room: Room, update: Uint8Array, destinationIdentities?: string[]) {
  const id = crypto.getRandomValues(new Uint32Array(1))[0];
  for (const packet of encodeClassroomUpdate(update, id)) {
    await room.localParticipant.publishData(packet, { reliable: true, topic: DATA_TOPIC, destinationIdentities });
  }
}

export function ClassroomScreen({ roomFromUrl }: { roomFromUrl?: string }) {
  const [displayName, setDisplayName] = useState("");
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("Not connected");
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [board, setBoard] = useState<BoardDocument>(createBoardDocument("Live classroom board"));
  const [boardSynced, setBoardSynced] = useState(false);
  const [boardId, setBoardId] = useState<string | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [canDraw, setCanDraw] = useState(false);
  const [allCanDraw, setAllCanDraw] = useState(true);
  const [tool, setTool] = useState<CanvasTool>("pen");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatText, setChatText] = useState("");
  const [raisedHands, setRaisedHands] = useState<Set<string>>(new Set());
  const [isRaised, setIsRaised] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [screenOn, setScreenOn] = useState(false);
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [manualLowBandwidth, setManualLowBandwidth] = useState(false);
  const [connectionQuality, setConnectionQuality] = useState<ConnectionQuality>(ConnectionQuality.Unknown);
  const [followingPresenter, setFollowingPresenter] = useState(true);
  const [activePresenter, setActivePresenter] = useState("");
  const [qrData, setQrData] = useState("");
  const roomRef = useRef<Room | null>(null);
  const ydocRef = useRef<Y.Doc | null>(null);
  const hostIdentityRef = useRef<string | null>(null);
  const allowedDrawersRef = useRef(new Set<string>());
  const syncRequestsByPeerRef = useRef(new Map<string, number>());
  const lastSyncResponseAtRef = useRef(0);
  const allCanDrawRef = useRef(true);
  const boardLocalId = useRef<string | null>(null);
  const canvasRef = useRef<WhiteboardHandle>(null);
  const followPresenterRef = useRef(true);
  const viewportBroadcastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const viewportRequestsByPeerRef = useRef(new Map<string, number>());
  const chunkAssembler = useRef(new ClassroomUpdateAssembler());
  const pendingClassroomUpdates = useRef<Uint8Array[]>([]);
  const classroomUpdateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const drawPermissionRef = useRef(false);
  const lowBandwidthRef = useRef(false);
  const manualLowBandwidthRef = useRef(false);
  const cameraOnRef = useRef(false);
  const connectionQualityRef = useRef(ConnectionQuality.Unknown);
  const qualityTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const role = credentials?.role;
  const currentRoom = credentials?.room;
  const link = useMemo(() => currentRoom && typeof window !== "undefined" ? `${window.location.origin}/classroom/${currentRoom}` : "", [currentRoom]);
  const screenPresenters = participants.filter((participant) => participant.getTrackPublication(Track.Source.ScreenShare)?.track?.kind === Track.Kind.Video);
  const selectedPresenter = screenPresenters.find((participant) => participant.identity === activePresenter)
    ?? screenPresenters.find((participant) => participant.identity === hostIdentityRef.current)
    ?? screenPresenters[0];

  useEffect(() => {
    if (!link) return;
    void QRCode.toDataURL(link, { width: 240, margin: 1, color: { dark: "#173c45", light: "#ffffff" } }).then(setQrData).catch(() => setQrData(""));
  }, [link]);

  useEffect(() => () => {
    if (qualityTimerRef.current) clearTimeout(qualityTimerRef.current);
    if (classroomUpdateTimerRef.current) clearTimeout(classroomUpdateTimerRef.current);
    if (viewportBroadcastTimerRef.current) clearTimeout(viewportBroadcastTimerRef.current);
    chunkAssembler.current.clear();
    roomRef.current?.disconnect();
    ydocRef.current?.destroy();
  }, []);

  function publishViewport(force = false, destinationIdentities?: string[]) {
    const camera = canvasRef.current?.getCamera();
    const room = roomRef.current;
    if (!camera || !room) return;
    const control: ClassroomControl = { type: "viewport", centerX: camera.center.x, centerY: camera.center.y, scale: camera.scale, force };
    void room.localParticipant.publishData(new TextEncoder().encode(JSON.stringify(control)), { reliable: true, topic: CONTROL_TOPIC, destinationIdentities });
  }

  function handleViewportChange(camera: CanvasCamera) {
    if (role === "guest") {
      if (followPresenterRef.current) {
        followPresenterRef.current = false;
        setFollowingPresenter(false);
      }
      return;
    }
    if (role !== "host" || !roomRef.current) return;
    if (viewportBroadcastTimerRef.current) clearTimeout(viewportBroadcastTimerRef.current);
    viewportBroadcastTimerRef.current = setTimeout(() => {
      viewportBroadcastTimerRef.current = null;
      const room = roomRef.current;
      if (!room) return;
      const control: ClassroomControl = { type: "viewport", centerX: camera.center.x, centerY: camera.center.y, scale: camera.scale, force: false };
      void room.localParticipant.publishData(new TextEncoder().encode(JSON.stringify(control)), { reliable: true, topic: CONTROL_TOPIC });
    }, 100);
  }

  function togglePresenterFollow() {
    const next = !followPresenterRef.current;
    followPresenterRef.current = next;
    setFollowingPresenter(next);
    if (next) void sendControl({ type: "viewport-request" });
  }

  function queueClassroomUpdate(room: Room, update: Uint8Array, destinationIdentities?: string[]) {
    pendingClassroomUpdates.current.push(update);
    if (classroomUpdateTimerRef.current) return;
    classroomUpdateTimerRef.current = setTimeout(() => {
      classroomUpdateTimerRef.current = null;
      if (roomRef.current !== room) {
        pendingClassroomUpdates.current = [];
        return;
      }
      const batch = mergeRealtimeUpdates(pendingClassroomUpdates.current.splice(0));
      void publishChunks(room, batch, destinationIdentities).catch(() => setStatus("Drawing is saved locally; classroom sync is retrying."));
    }, classroomUpdateBatchDelay(lowBandwidthRef.current));
  }

  async function connect(next: Credentials) {
    chunkAssembler.current.clear();
    syncRequestsByPeerRef.current.clear();
    viewportRequestsByPeerRef.current.clear();
    lastSyncResponseAtRef.current = 0;
    followPresenterRef.current = next.role === "guest";
    setFollowingPresenter(next.role === "guest");
    const localDocument = next.role === "host" ? createBoardDocument("Live classroom board") : createBoardDocument("Live classroom board");
    const localId = await createLocalBoard(localDocument);
    boardLocalId.current = localId;
    setBoardId(localId);
    const doc = new Y.Doc();
    if (next.role === "host") applyBoardDocument(doc, localDocument);
    ydocRef.current = doc;
    hostIdentityRef.current = next.hostIdentity;
    setBoard(localDocument);
    setBoardSynced(next.role === "host");
    const mediaRoom = new Room({ adaptiveStream: true, dynacast: true });
    roomRef.current = mediaRoom;
    const refreshParticipants = () => setParticipants([mediaRoom.localParticipant, ...mediaRoom.remoteParticipants.values()]);
    mediaRoom.on(RoomEvent.ParticipantConnected, (participant) => {
      refreshParticipants();
      if (next.role === "host") {
        if (allCanDrawRef.current) allowedDrawersRef.current.add(participant.identity);
        void publishChunks(mediaRoom, Y.encodeStateAsUpdate(doc), [participant.identity]).catch(() => setStatus("Board sync could not send the current snapshot."));
        void mediaRoom.localParticipant.publishData(new TextEncoder().encode(JSON.stringify({ type: "draw-permission", identity: participant.identity, enabled: allCanDraw } satisfies ClassroomControl)), { reliable: true, topic: CONTROL_TOPIC, destinationIdentities: [participant.identity] });
        publishViewport(false, [participant.identity]);
      }
    });
    mediaRoom.on(RoomEvent.ParticipantDisconnected, (participant) => {
      syncRequestsByPeerRef.current.delete(participant.identity);
      refreshParticipants();
    });
    mediaRoom.on(RoomEvent.TrackSubscribed, refreshParticipants);
    mediaRoom.on(RoomEvent.TrackUnsubscribed, refreshParticipants);
    mediaRoom.on(RoomEvent.LocalTrackPublished, (publication) => {
      refreshParticipants();
      if (publication.source === Track.Source.ScreenShare) {
        setScreenOn(true);
        publication.track?.mediaStreamTrack.addEventListener("ended", () => {
          setScreenOn(false);
          refreshParticipants();
        }, { once: true });
      }
    });
    mediaRoom.on(RoomEvent.LocalTrackUnpublished, (publication) => {
      refreshParticipants();
      if (publication.source === Track.Source.ScreenShare) {
        setScreenOn(false);
      }
    });
    mediaRoom.on(RoomEvent.ConnectionQualityChanged, (quality, participant) => {
      if (participant.identity !== next.identity) return;
      connectionQualityRef.current = quality;
      setConnectionQuality(quality);
      if (manualLowBandwidthRef.current || quality === ConnectionQuality.Unknown) return;
      if (qualityTimerRef.current) clearTimeout(qualityTimerRef.current);
      qualityTimerRef.current = setTimeout(() => {
        void applyBandwidthMode(shouldAdaptToLowBandwidth(quality));
      }, qualityTransitionDelay(quality));
    });
    mediaRoom.on(RoomEvent.ActiveSpeakersChanged, refreshParticipants);
    mediaRoom.on(RoomEvent.Reconnecting, () => setStatus("Reconnecting…"));
    mediaRoom.on(RoomEvent.Reconnected, () => {
      setStatus("Connected · recovered");
      refreshParticipants();
      void publishChunks(mediaRoom, Y.encodeStateAsUpdate(doc), next.role === "guest" && hostIdentityRef.current ? [hostIdentityRef.current] : undefined).catch(() => setStatus("Board sync could not send the current snapshot."));
    });
    mediaRoom.on(RoomEvent.Disconnected, () => {
      if (qualityTimerRef.current) clearTimeout(qualityTimerRef.current);
      chunkAssembler.current.clear();
      syncRequestsByPeerRef.current.clear();
      lastSyncResponseAtRef.current = 0;
      setStatus("Disconnected");
      setConnectionQuality(ConnectionQuality.Unknown);
      connectionQualityRef.current = ConnectionQuality.Unknown;
      refreshParticipants();
    });
    mediaRoom.on(RoomEvent.DataReceived, (payload, participant, _kind, topic) => {
      if (topic === DATA_TOPIC) {
        if (!participant) return;
        if (next.role === "guest" && participant.identity !== hostIdentityRef.current) return;
        if (next.role === "host" && !allowedDrawersRef.current.has(participant.identity)) return;
        const merged = chunkAssembler.current.add(payload, participant.identity);
        if (!merged) return;
        let snapshot: BoardDocument;
        try {
          Y.applyUpdate(doc, merged, REMOTE_ORIGIN);
          snapshot = boardDocumentFromYDoc(doc);
        } catch { return; }
        if (next.role === "host") void publishChunks(mediaRoom, merged).catch(() => setStatus("Drawing is saved locally; classroom sync is retrying."));
        setBoard(snapshot);
        if (boardLocalId.current) void saveBoard(boardLocalId.current, snapshot).catch(() => setError("The browser could not save the classroom board locally. Export it after the session."));
        setBoardSynced(true);
        return;
      }
      if (topic !== CONTROL_TOPIC || !participant) return;
      {
        const message = parseClassroomControl(payload);
        if (!message) return;
        if (message.type === "sync-request" && next.role === "host") {
          const now = Date.now();
          const peerLastRequested = syncRequestsByPeerRef.current.get(participant.identity) ?? 0;
          if (now - peerLastRequested >= 5_000 && now - lastSyncResponseAtRef.current >= 1_000) {
            syncRequestsByPeerRef.current.set(participant.identity, now);
            lastSyncResponseAtRef.current = now;
            void publishChunks(mediaRoom, Y.encodeStateAsUpdate(doc), [participant.identity]).catch(() => setStatus("Board sync could not send the current snapshot."));
          }
        }
        if (message.type === "viewport-request" && next.role === "host") {
          const now = Date.now();
          const peerLastRequested = viewportRequestsByPeerRef.current.get(participant.identity) ?? 0;
          if (now - peerLastRequested >= 250) {
            viewportRequestsByPeerRef.current.set(participant.identity, now);
            publishViewport(false, [participant.identity]);
          }
        }
        if (message.type === "viewport" && next.role === "guest" && participant.identity === hostIdentityRef.current) {
          if (message.force) {
            followPresenterRef.current = true;
            setFollowingPresenter(true);
          }
          if (message.force || followPresenterRef.current) {
            canvasRef.current?.setCamera({ center: { x: message.centerX, y: message.centerY }, scale: message.scale });
          }
        }
        if (message.type === "draw-permission" && next.role === "guest" && participant.identity === hostIdentityRef.current && message.identity === next.identity) { drawPermissionRef.current = message.enabled; setCanDraw(message.enabled); }
        if (message.type === "raise-hand" && next.role === "host") {
          const trusted = { ...message, identity: participant.identity, name: participant.name || "Participant" };
          setRaisedHands((current) => { const result = new Set(current); if (trusted.raised) result.add(trusted.identity); else result.delete(trusted.identity); return result; });
          void mediaRoom.localParticipant.publishData(new TextEncoder().encode(JSON.stringify(trusted)), { reliable: true, topic: CONTROL_TOPIC });
        } else if (message.type === "raise-hand" && participant.identity === hostIdentityRef.current) {
          setRaisedHands((current) => { const result = new Set(current); if (message.raised) result.add(participant.identity); else result.delete(participant.identity); return result; });
        }
        if (message.type === "chat" && next.role === "host") {
          const trusted = { ...message, message: { ...message.message, identity: participant.identity, name: participant.name || "Participant" } };
          setMessages((current) => [...current.slice(-99), trusted.message]);
          void mediaRoom.localParticipant.publishData(new TextEncoder().encode(JSON.stringify(trusted)), { reliable: true, topic: CONTROL_TOPIC });
        } else if (message.type === "chat" && participant.identity === hostIdentityRef.current) {
          setMessages((current) => [...current.slice(-99), message.message]);
        }
      }
    });
    doc.on("update", (update, origin) => {
      if (origin === REMOTE_ORIGIN) {
        const snapshot = boardDocumentFromYDoc(doc);
        setBoard(snapshot);
        if (boardLocalId.current) void saveBoard(boardLocalId.current, snapshot).catch(() => setError("The browser could not save the classroom board locally. Export it after the session."));
        return;
      }
      const active = roomRef.current;
      if (active && (next.role === "host" || hostIdentityRef.current)) {
        const destinations = next.role === "guest" && hostIdentityRef.current ? [hostIdentityRef.current] : undefined;
        queueClassroomUpdate(active, update, destinations);
      }
      const snapshot = boardDocumentFromYDoc(doc);
      setBoard(snapshot);
      if (boardLocalId.current) void saveBoard(boardLocalId.current, snapshot).catch(() => setError("The browser could not save the classroom board locally. Export it after the session."));
    });
    try {
      setStatus("Connecting…");
      await mediaRoom.connect(next.url, next.token);
      setCredentials(next);
      setStatus("Connected");
      refreshParticipants();
      setCanDraw(next.role === "host");
      drawPermissionRef.current = next.role === "host";
      if (next.role === "host") allowedDrawersRef.current.add(next.identity);
      if (next.role === "guest") {
        await mediaRoom.localParticipant.publishData(new TextEncoder().encode(JSON.stringify({ type: "sync-request" } satisfies ClassroomControl)), { reliable: true, topic: CONTROL_TOPIC });
        await mediaRoom.localParticipant.publishData(new TextEncoder().encode(JSON.stringify({ type: "viewport-request" } satisfies ClassroomControl)), { reliable: true, topic: CONTROL_TOPIC });
      }
    } catch (reason) {
      roomRef.current = null;
      await mediaRoom.disconnect();
      setStatus("Not connected");
      setError(reason instanceof Error ? reason.message : "Could not connect to this classroom.");
    }
  }

  async function startOrJoin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (joining) return;
    setJoining(true);
    setError("");
    const endpoint = roomFromUrl ? `/api/classrooms/${encodeURIComponent(roomFromUrl)}/join` : "/api/classrooms";
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ displayName }) });
      const data = await response.json() as Credentials & { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not start the classroom.");
      await connect(data);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not start the classroom.");
    } finally { setJoining(false); }
  }

  async function changeMicrophone() {
    const next = !micOn;
    try { await roomRef.current?.localParticipant.setMicrophoneEnabled(next); setMicOn(next); }
    catch { setError("Microphone permission or device is unavailable."); }
  }
  async function changeCamera() {
    const next = !cameraOn;
    try {
      await roomRef.current?.localParticipant.setCameraEnabled(next, { resolution: VideoPresets.h180.resolution, frameRate: lowBandwidth ? 10 : 20 });
      cameraOnRef.current = next;
      setCameraOn(next);
    } catch { setError("Camera permission or device is unavailable."); }
  }
  async function changeScreen() {
    const next = !screenOn;
    try {
      await roomRef.current?.localParticipant.setScreenShareEnabled(next, next ? { audio: true, systemAudio: "include", surfaceSwitching: "include" } : undefined);
      setScreenOn(next);
    }
    catch { setError("Screen sharing was cancelled or is not supported by this browser."); }
  }
  async function applyBandwidthMode(next: boolean) {
    if (lowBandwidthRef.current === next) return;
    const room = roomRef.current;
    if (cameraOnRef.current && room) {
      try {
        await room.localParticipant.setCameraEnabled(false);
        await room.localParticipant.setCameraEnabled(true, { resolution: VideoPresets.h180.resolution, frameRate: next ? 10 : 20 });
      } catch {
        setError("The camera could not switch video quality. Your microphone and classroom connection remain active.");
        return;
      }
    }
    lowBandwidthRef.current = next;
    setLowBandwidth(next);
  }
  async function changeLowBandwidth() {
    const next = !manualLowBandwidthRef.current;
    manualLowBandwidthRef.current = next;
    setManualLowBandwidth(next);
    if (qualityTimerRef.current) clearTimeout(qualityTimerRef.current);
    await applyBandwidthMode(next || shouldAdaptToLowBandwidth(connectionQualityRef.current));
  }

  async function sendControl(control: ClassroomControl, destinationIdentities?: string[]) {
    const target = credentials?.role === "guest" && (control.type === "chat" || control.type === "raise-hand") ? hostIdentityRef.current ? [hostIdentityRef.current] : [] : destinationIdentities;
    await roomRef.current?.localParticipant.publishData(new TextEncoder().encode(JSON.stringify(control)), { reliable: true, topic: CONTROL_TOPIC, destinationIdentities: target });
  }
  async function toggleHand() {
    if (!credentials) return;
    const raised = !isRaised;
    setIsRaised(raised);
    setRaisedHands((current) => { const result = new Set(current); if (raised) result.add(credentials.identity); else result.delete(credentials.identity); return result; });
    await sendControl({ type: "raise-hand", identity: credentials.identity, name: credentials.displayName, raised });
  }
  async function toggleDrawing() {
    if (!credentials || credentials.role !== "host") return;
    const next = !allCanDraw;
    setAllCanDraw(next);
    allCanDrawRef.current = next;
    for (const participant of participants) if (participant.identity !== credentials.identity) {
      if (next) allowedDrawersRef.current.add(participant.identity);
      else allowedDrawersRef.current.delete(participant.identity);
      await sendControl({ type: "draw-permission", identity: participant.identity, enabled: next }, [participant.identity]);
    }
  }
  async function sendChat(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!credentials || !chatText.trim()) return;
    const message: ChatMessage = { identity: credentials.identity, name: credentials.displayName, text: chatText.trim().slice(0, 500), sentAt: Date.now() };
    setMessages((current) => [...current.slice(-99), message]);
    setChatText("");
    await sendControl({ type: "chat", message });
  }
  async function removeParticipant(identity: string) {
    if (!credentials || credentials.role !== "host") return;
    const response = await fetch(`/api/classrooms/${encodeURIComponent(credentials.room)}/manage`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${credentials.token}` }, body: JSON.stringify({ action: "remove", identity }) });
    if (!response.ok) setError("Participant could not be removed.");
  }
  async function leaveMeeting(endForEveryone = false) {
    if (credentials?.role === "host" && endForEveryone) {
      const response = await fetch(`/api/classrooms/${encodeURIComponent(credentials.room)}/manage`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${credentials.token}` }, body: JSON.stringify({ action: "end" }) });
      if (!response.ok) setError("The meeting could not be ended for everyone.");
    }
    await roomRef.current?.disconnect();
    roomRef.current = null;
    if (classroomUpdateTimerRef.current) clearTimeout(classroomUpdateTimerRef.current);
    classroomUpdateTimerRef.current = null;
    if (viewportBroadcastTimerRef.current) clearTimeout(viewportBroadcastTimerRef.current);
    viewportBroadcastTimerRef.current = null;
    pendingClassroomUpdates.current = [];
    ydocRef.current?.destroy();
    ydocRef.current = null;
    setCredentials(null);
    setParticipants([]);
    setStatus("Not connected");
    setQrData("");
  }
  async function copyLink() {
    if (!link) return;
    try { await navigator.clipboard.writeText(link); setStatus("Meeting link copied"); }
    catch { setError("Clipboard access is unavailable. Copy the meeting URL from the address bar."); }
  }

  function updateBoard(next: BoardDocument) {
    const doc = ydocRef.current;
    if (!doc || (role === "guest" && !drawPermissionRef.current)) return;
    applyBoardDocument(doc, next, "local");
    setBoard(boardDocumentFromYDoc(doc));
  }

  if (!credentials) return <main className="grid min-h-dvh place-items-center bg-[#f3f8f7] px-4 py-8 text-[#173c45]">
    <div className="w-full max-w-md rounded-[24px] border border-[#d8e6e4] bg-white p-6 shadow-[0_14px_50px_rgba(23,60,69,.09)] sm:p-8">
      <Link href="/workspace" className="mb-7 inline-flex items-center gap-2 text-xs font-semibold text-[#42646a]"><ChevronLeft size={15} />Back to workspace</Link>
      <BrandLogo />
      <p className="mt-5 text-xs font-semibold uppercase tracking-[.14em] text-[#269c93]">Live classroom</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-[-.03em]">{roomFromUrl ? "Join the class" : "Start a live class"}</h1>
      <p className="mt-2 text-sm leading-6 text-[#667d80]">Join in your browser. Microphone, camera and screen sharing stay off until you turn them on.</p>
      <form className="mt-6 grid gap-3" onSubmit={(event) => void startOrJoin(event)}>
        <label className="grid gap-1.5 text-xs font-semibold">Display name<input autoComplete="name" required maxLength={48} value={displayName} onChange={(event) => setDisplayName(event.target.value)} className="h-11 rounded-xl border border-[#d8e6e4] px-3 text-sm outline-none focus:border-[#269c93]" placeholder="Your name" /></label>
        {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs leading-5 text-rose-800">{error}</p>}
        <Button variant="primary" type="submit" disabled={joining}>{joining ? "Connecting…" : roomFromUrl ? "Join classroom" : "Start classroom"}</Button>
      </form>
      {!roomFromUrl && <div className="mt-5 rounded-xl bg-[#f3f8f7] p-3 text-xs leading-5 text-[#5e777b]"><Shield size={14} className="mr-1 inline" />A short lived host token controls this room. Room creation is rate limited per web server instance.</div>}
    </div>
  </main>;

  return <main className="flex h-dvh min-h-[480px] flex-col overflow-hidden bg-[#f3f8f7] text-[#173c45]">
    <header className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-[#d8e6e4] bg-white px-3 py-2 sm:px-5">
      <div className="flex min-w-0 items-center gap-3"><Link href="/workspace" aria-label="Workspace" className="grid h-9 w-9 place-items-center rounded-lg hover:bg-[#edf6f4]"><ChevronLeft size={18}/></Link><BrandLogo compact/><span className="hidden rounded-full bg-[#eaf5f3] px-2.5 py-1 text-[11px] font-semibold text-[#245e68] sm:inline">Live classroom</span><span className="hidden text-xs text-[#74898c] md:inline">{status} · {participants.length} here{connectionQuality !== ConnectionQuality.Unknown ? ` · network ${connectionQuality}` : ""}</span></div>
      <div className="flex items-center gap-2">
        {role === "host" && <Button variant="secondary" size="small" onClick={copyLink}><Copy size={14}/>Copy invite</Button>}
        <Button variant="danger" size="small" onClick={() => void leaveMeeting(role === "host")}>{role === "host" ? "End for everyone" : "Leave"}</Button>
      </div>
    </header>
    {error && <div role="alert" className="flex items-center justify-between gap-3 border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-800"><span>{error}</span><button aria-label="Dismiss error" onClick={() => setError("")}><X size={14}/></button></div>}
    <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px]">
      <section className="relative min-h-[280px] overflow-hidden border-b border-[#d8e6e4] bg-white lg:min-h-0 lg:border-b-0 lg:border-r" aria-label="Shared classroom whiteboard">
        <div className="absolute left-3 top-3 z-10 flex max-w-[calc(100%-24px)] flex-wrap items-center gap-1 rounded-2xl border border-[#d8e6e4] bg-white/95 p-1 shadow-sm">
          {(["select", "hand", "pen", "sticky", "text", "rectangle", "ellipse", "line"] as CanvasTool[]).map((item) => <button key={item} type="button" aria-label={`${item} tool`} aria-pressed={tool === item} title={item} disabled={item !== "select" && item !== "hand" && !canDraw} onClick={() => setTool(item)} className={`grid h-9 w-9 place-items-center rounded-lg text-xs capitalize disabled:opacity-40 ${tool === item ? "bg-[#d8eceb] text-[#245e68]" : "hover:bg-[#f1f7f6]"}`}>
            {item === "pen" ? <PenLine size={16}/> : item === "hand" ? <Hand size={15}/> : item === "select" ? <UserRound size={15}/> : item.slice(0, 1)}
          </button>)}
          <AirWritingControl canvasRef={canvasRef} sensitivity="natural" onSensitivityChange={() => undefined}/>
        </div>
        <CanvasSurface ref={canvasRef} document={board} tool={canDraw ? tool : "hand"} color="#173c45" strokeWidth={4} selectedIndices={selected} onSelect={setSelected} onDocumentChange={updateBoard} onTextRequest={() => undefined} onZoomChange={() => undefined} onViewportChange={handleViewportChange} onContextRequest={() => undefined} sensitivity="natural"/>
        {selectedPresenter && <div className="absolute inset-x-3 top-14 z-10 mx-auto h-[min(40vh,360px)] max-w-4xl sm:inset-x-6 sm:top-16">
          {screenPresenters.length > 1 && <label className="absolute right-2 top-2 z-10 rounded-lg bg-black/60 p-1.5 text-[10px] font-medium text-white">Presenter <select aria-label="Choose screen presenter" value={selectedPresenter.identity} onChange={(event) => setActivePresenter(event.target.value)} className="ml-1 max-w-32 bg-transparent text-white outline-none">{screenPresenters.map((presenter) => <option key={presenter.identity} value={presenter.identity} className="text-[#173c45]">{presenter.name || "Participant"}</option>)}</select></label>}
          <ScreenShareStage participant={selectedPresenter} isLocal={selectedPresenter.identity === credentials.identity}/>
        </div>}
        {lowBandwidth && <div role="status" className="pointer-events-none absolute bottom-16 left-1/2 z-10 max-w-[calc(100%-24px)] -translate-x-1/2 rounded-full bg-[#173c45]/90 px-3 py-1.5 text-center text-[11px] font-medium text-white shadow">Low bandwidth · microphone and board updates prioritized · camera at 180p / 10 fps{manualLowBandwidth ? "" : " · automatic"}</div>}
        {!boardSynced && <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center"><span className="rounded-full bg-[#173c45]/90 px-3 py-1.5 text-xs font-medium text-white">Connecting to the presenter’s board…</span></div>}
        <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-2xl border border-[#d8e6e4] bg-white p-1.5 shadow-lg sm:bottom-5 sm:gap-2 sm:p-2">
          <Button variant={micOn ? "accent" : "secondary"} size="icon" aria-label={micOn ? "Mute microphone" : "Turn on microphone"} title={micOn ? "Mute microphone" : "Turn on microphone"} onClick={() => void changeMicrophone()}>{micOn ? <Mic size={17}/> : <MicOff size={17}/>}</Button>
          <Button variant={cameraOn ? "accent" : "secondary"} size="icon" aria-label={cameraOn ? "Turn off camera" : "Turn on camera"} title={cameraOn ? "Turn off camera" : "Turn on camera"} onClick={() => void changeCamera()}>{cameraOn ? <Camera size={17}/> : <CameraOff size={17}/>}</Button>
          <Button variant={screenOn ? "accent" : "secondary"} size="icon" aria-label={screenOn ? "Stop sharing screen" : "Share screen"} title={screenOn ? "Stop sharing screen" : "Share screen"} onClick={() => void changeScreen()}><MonitorUp size={17}/></Button>
          <Button variant={lowBandwidth ? "accent" : "secondary"} size="icon" aria-label={lowBandwidth ? "Disable low bandwidth mode" : "Enable low bandwidth mode"} title={lowBandwidth ? "Low bandwidth · 180p, 10 fps" : "Low bandwidth"} onClick={() => void changeLowBandwidth()}><Wifi size={17}/></Button>
          {role === "guest" && <Button variant={isRaised ? "accent" : "secondary"} size="icon" aria-label={isRaised ? "Lower hand" : "Raise hand"} title={isRaised ? "Lower hand" : "Raise hand"} onClick={() => void toggleHand()}>✋</Button>}
          {role === "guest" && <Button variant={followingPresenter ? "accent" : "secondary"} size="icon" aria-label="Follow presenter" aria-pressed={followingPresenter} title={followingPresenter ? "Following presenter · click to pause" : "Follow presenter"} onClick={togglePresenterFollow}><Focus size={17}/></Button>}
          {role === "host" && <Button variant="secondary" size="icon" aria-label="Bring everyone to presenter view" title="Bring everyone to presenter view" onClick={() => publishViewport(true)}><LocateFixed size={17}/></Button>}
        </div>
      </section>
      <aside className="flex min-h-0 flex-col bg-[#fbfdfc]">
        <div className="flex items-center justify-between border-b border-[#d8e6e4] px-4 py-3"><h2 className="flex items-center gap-2 text-sm font-semibold"><Users size={16}/>Participants <span className="text-xs font-normal text-[#73898c]">{participants.length}</span></h2>{role === "host" && <button className="text-[11px] font-semibold text-[#245e68]" aria-pressed={allCanDraw} onClick={() => void toggleDrawing()}>{allCanDraw ? "Drawing on" : "Drawing off"}</button>}</div>
        {role === "host" && qrData && <div className="flex items-center gap-3 border-b border-[#d8e6e4] bg-white px-3 py-2"><Image src={qrData} alt="QR code for joining this live classroom" width={64} height={64} unoptimized className="h-16 w-16 rounded-md border border-[#d8e6e4]"/><div><p className="text-xs font-semibold">Invite a student</p><p className="mt-0.5 text-[10px] text-[#73898c]">Scan to join this class</p></div></div>}
        <div className="grid max-h-[32vh] grid-cols-2 gap-2 overflow-y-auto p-3 lg:max-h-[36vh]">{participants.map((participant) => <div key={participant.identity} className="relative"><ParticipantTile participant={participant} isLocal={participant.identity === credentials.identity} raised={raisedHands.has(participant.identity)}/>{role === "host" && participant.identity !== credentials.identity && <button onClick={() => void removeParticipant(participant.identity)} title={`Remove ${participant.name || "participant"}`} aria-label={`Remove ${participant.name || "participant"}`} className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-lg bg-white/90 text-rose-700"><X size={14}/></button>}</div>)}</div>
        <div className="flex min-h-0 flex-1 flex-col border-t border-[#d8e6e4]"><h2 className="px-4 py-3 text-sm font-semibold">Class chat</h2><div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 pb-2">{messages.map((message, index) => <article key={`${message.identity}-${message.sentAt}-${index}`} className="rounded-xl bg-white p-2.5"><p className="text-[10px] font-semibold text-[#269c93]">{message.name}</p><p className="mt-1 break-words text-xs leading-5">{message.text}</p></article>)}{messages.length === 0 && <p className="px-1 text-xs leading-5 text-[#73898c]">Messages are visible to everyone in this room.</p>}</div><form onSubmit={(event) => void sendChat(event)} className="flex gap-2 border-t border-[#d8e6e4] p-3"><label className="sr-only" htmlFor="classroom-chat">Message to the class</label><input id="classroom-chat" maxLength={500} value={chatText} onChange={(event) => setChatText(event.target.value)} placeholder="Message the class" className="min-w-0 flex-1 rounded-xl border border-[#d8e6e4] bg-white px-3 text-xs outline-none focus:border-[#269c93]"/><Button type="submit" size="icon" variant="primary" aria-label="Send message"><Send size={15}/></Button></form></div>
        <div className="flex items-center justify-between border-t border-[#d8e6e4] px-4 py-2 text-[10px] text-[#73898c]"><span>{role === "host" ? "You are hosting" : canDraw ? "Presenter allows drawing" : "Waiting for drawing permission"}</span><Link href={boardId ? `/board/${boardId}` : "/workspace"} className="font-semibold text-[#245e68]">Saved board <Check size={12} className="inline"/></Link></div>
      </aside>
    </div>
  </main>;
}
