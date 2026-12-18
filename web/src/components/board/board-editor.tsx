"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, Check, Circle, Cloud, Download, Eraser, FileUp, Hand, Highlighter,
  Maximize, Minus, MousePointer2, PenLine, Plus, Redo2, RectangleHorizontal,
  Save, StickyNote, Type, Undo2, X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AirWritingControl } from "@/components/board/air-writing-control";
import { CanvasSurface, type CanvasTool, type WhiteboardHandle } from "@/components/board/canvas-surface";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Button } from "@/components/ui/button";
import { parseBoardFile, serializeBoardFile, type BoardDocument, type BoardObject, type TextObject } from "@/lib/board-document";
import { createTemplateDocument } from "@/lib/board-templates";
import { createLocalBoard, getBoard, saveBoard } from "@/lib/board-store";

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
];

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
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const [textPoint, setTextPoint] = useState<{ x: number; y: number } | null>(null);
  const [textValue, setTextValue] = useState("");
  const [presentation, setPresentation] = useState(false);
  const [error, setError] = useState("");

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
        if (!record) throw new Error("This board is not saved in this browser.");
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

  useEffect(() => {
    if (!board || loading || boardId === "new") return;
    const timer = window.setTimeout(() => {
      void saveBoard(boardId, board).then(() => {
        if (boardRef.current === board) setStatus("Saved on this device");
      }).catch((reason: unknown) => setStatus(reason instanceof Error ? reason.message : "Local save failed"));
    }, 420);
    return () => {
      window.clearTimeout(timer);
      void saveBoard(boardId, board).catch(() => undefined);
    };
  }, [board, boardId, loading]);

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
    setSelectedIndex(null);
  }, []);

  const redo = useCallback(() => {
    const next = redoStack.current.pop();
    const current = boardRef.current;
    if (!next || !current) return;
    undoStack.current.push(structuredClone(current));
    boardRef.current = next;
    setBoard(next);
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing = target?.matches("input, textarea, select, [contenteditable='true']");
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        event.shiftKey ? redo() : undo();
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
        event.preventDefault(); redo();
      } else if (!typing && (event.key === "Delete" || event.key === "Backspace") && selectedIndex !== null) {
        event.preventDefault(); removeSelected();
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
  }, [presentation, redo, selectedIndex, undo]);

  function removeSelected() {
    if (selectedIndex === null || !boardRef.current) return;
    applyEdit({ ...boardRef.current, items: boardRef.current.items.filter((_, index) => index !== selectedIndex) });
    setSelectedIndex(null);
  }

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
      setSelectedIndex(null);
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

  function createText(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!board || !textPoint || !textValue.trim()) { setTextPoint(null); return; }
    const text: TextObject = { type: "text", text: textValue.trim(), position: [textPoint.x, textPoint.y], color: inkColor, font_family: "Manrope", font_size: 24 };
    applyEdit({ ...board, items: [...board.items, text] });
    setSelectedIndex(board.items.length);
    setTextPoint(null);
    setTextValue("");
  }

  function updateSelected(change: Partial<BoardObject>) {
    if (!boardRef.current || selectedIndex === null) return;
    const items = [...boardRef.current.items];
    items[selectedIndex] = { ...items[selectedIndex], ...change } as BoardObject;
    applyEdit({ ...boardRef.current, items });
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
    <main className={`fixed inset-0 flex min-h-[320px] flex-col overflow-hidden bg-white text-[var(--ink)] ${presentation ? "presentation-mode" : ""}`}>
      {!presentation && <header className="relative z-20 flex h-[62px] shrink-0 items-center justify-between border-b border-[var(--line)] bg-white px-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          <Link href="/workspace" aria-label="Back to workspace" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[var(--muted-ink)] hover:bg-[var(--accent-soft)] hover:text-[var(--primary)]"><ArrowLeft size={17} aria-hidden="true" /></Link>
          <BrandLogo compact />
          <span className="hidden h-7 w-px bg-[var(--line)] sm:block" />
          <label className="min-w-0"><span className="sr-only">Board title</span><input aria-label="Board title" value={board.title} onChange={(event) => updateTitle(event.target.value)} className="w-full max-w-[230px] truncate rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-sm font-semibold text-[var(--primary-strong)] outline-none hover:border-[var(--line)] focus:border-[var(--accent)] sm:text-[15px]" /></label>
          <span className="hidden items-center gap-1.5 text-[11px] text-[var(--quiet-ink)] lg:flex"><Cloud size={14} aria-hidden="true" />{status}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div className="hidden items-center gap-1 sm:flex"><Button variant="ghost" size="icon" aria-label="Undo" title="Undo (Ctrl+Z)" onClick={undo}><Undo2 size={17} /></Button><Button variant="ghost" size="icon" aria-label="Redo" title="Redo (Ctrl+Y)" onClick={redo}><Redo2 size={17} /></Button></div>
          <AirWritingControl canvasRef={canvasRef} />
          <details className="relative">
            <summary className="flex h-9 list-none items-center gap-1.5 rounded-xl border border-[var(--line)] px-3 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--accent-soft)]"><Download size={14} aria-hidden="true" /><span className="hidden sm:inline">Export</span></summary>
            <div className="panel-float absolute right-0 top-11 z-30 w-48 rounded-xl border border-[var(--line)] bg-white p-1.5">
              <button onClick={exportBoard} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-xs font-medium hover:bg-[var(--accent-soft)]"><Save size={15} />Download .likhio</button>
              <button onClick={exportPng} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-xs font-medium hover:bg-[var(--accent-soft)]"><Download size={15} />Export canvas as PNG</button>
              <button onClick={() => importRef.current?.click()} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-xs font-medium hover:bg-[var(--accent-soft)]"><FileUp size={15} />Import .likhio</button>
            </div>
          </details>
          <input ref={importRef} className="sr-only" type="file" accept=".likhio,.json,application/json" aria-label="Import a Likhio project" onChange={(event) => void importFile(event.target.files?.[0])} />
          <Button variant="secondary" size="icon" className="hidden sm:inline-flex" aria-label="Presentation mode" title="Presentation mode" onClick={() => void togglePresentation()}><Maximize size={16} /></Button>
        </div>
      </header>}

      <section className="relative min-h-0 flex-1 overflow-hidden" aria-label="Whiteboard workspace">
        <CanvasSurface ref={canvasRef} document={board} tool={tool} color={inkColor} strokeWidth={inkWidth} selectedIndex={selectedIndex} onSelect={setSelectedIndex} onDocumentChange={applyEdit} onTextRequest={(point) => { setTextPoint(point); setTextValue(""); }} onZoomChange={setZoom} />

        {!presentation && <>
          <div className="panel-float absolute left-4 top-4 z-10 flex flex-col gap-1 rounded-2xl border border-[var(--line)] bg-white/95 p-1.5 md:left-5 md:top-5 md:p-2" role="toolbar" aria-label="Whiteboard tools">
            {TOOLBAR.map(({ id, label, shortcut, icon: Icon }, index) => <button key={id} onClick={() => setTool(id)} aria-pressed={tool === id} aria-label={`${label}${shortcut ? `, ${shortcut}` : ""}`} title={`${label}${shortcut ? ` · ${shortcut}` : ""}`} className={`grid h-10 w-10 place-items-center rounded-xl transition-colors md:h-11 md:w-11 ${tool === id ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-[var(--muted-ink)] hover:bg-[#f5f9f8] hover:text-[var(--primary)]"}`}>
              <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
              {index === 1 && <span className="sr-only">Hold Space while dragging to pan</span>}
            </button>)}
          </div>

          <div className="panel-float absolute bottom-4 left-1/2 z-10 flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-2 overflow-x-auto rounded-2xl border border-[var(--line)] bg-white/95 px-3 py-2 md:bottom-5 md:gap-3 md:px-4">
            <span className="hidden whitespace-nowrap text-xs font-semibold text-[var(--primary)] sm:inline">{TOOLBAR.find((entry) => entry.id === tool)?.label ?? "Pen"}</span>
            <div className="flex shrink-0 items-center gap-1.5" aria-label="Ink color">
              {[["#173c45", "Deep teal"], ["#269c93", "Lagoon"], ["#597fb5", "Blue"], ["#7961bd", "Violet"], ["#d76a68", "Coral"], ["#d79b43", "Ochre"], ["#202629", "Charcoal"]].map(([value, name]) => <button key={value} type="button" onClick={() => setInkColor(value)} aria-label={`Ink color ${name}`} aria-pressed={inkColor === value} className={`h-6 w-6 shrink-0 rounded-full border-2 transition-transform ${inkColor === value ? "scale-110 border-white ring-2 ring-[var(--accent)]" : "border-white hover:scale-110"}`} style={{ backgroundColor: value }} />)}
            </div>
            <span className="h-6 w-px shrink-0 bg-[var(--line)]" />
            <label className="flex min-w-[108px] items-center gap-2 text-[11px] text-[var(--muted-ink)]"><span>Width</span><input aria-label="Ink width" type="range" min="1" max="18" value={inkWidth} onChange={(event) => setInkWidth(Number(event.target.value))} className="w-[74px] accent-[var(--accent)]" /><span className="w-5 tabular-nums">{inkWidth}</span></label>
          </div>

          <div className="panel-float absolute bottom-5 right-4 z-10 hidden items-center gap-1 rounded-2xl border border-[var(--line)] bg-white/95 p-1 sm:flex md:right-5">
            <Button variant="ghost" size="icon" aria-label="Zoom out" onClick={() => canvasRef.current?.zoomBy(1 / 1.18)}><Minus size={15} /></Button>
            <button aria-label="Zoom level; fit board to view" onClick={() => canvasRef.current?.fit()} className="min-w-[54px] rounded-lg px-1 py-2 text-center text-[11px] font-semibold tabular-nums text-[var(--muted-ink)]">{Math.round(zoom * 100)}%</button>
            <Button variant="ghost" size="icon" aria-label="Zoom in" onClick={() => canvasRef.current?.zoomBy(1.18)}><Plus size={15} /></Button>
          </div>

          {selected && <Inspector key={selectedIndex} item={selected} onChange={updateSelected} onDelete={removeSelected} onClose={() => setSelectedIndex(null)} />}
          {error && <div role="alert" className="panel-float absolute bottom-[76px] left-4 z-20 max-w-[min(420px,calc(100vw-32px))] rounded-xl border border-rose-200 bg-white px-4 py-3 text-xs leading-5 text-rose-900 md:bottom-5 md:left-auto md:right-5">{error}</div>}
          <span className="sr-only" aria-live="polite">{status}</span>
        </>}
      </section>

      {presentation && <button onClick={() => void togglePresentation()} className="absolute right-5 top-5 z-30 rounded-xl border border-[var(--line)] bg-white px-4 py-2 text-sm font-semibold shadow-lg">Exit presentation · Esc</button>}

      {textPoint && <div className="fixed inset-0 z-50 grid place-items-center bg-[#173c45]/25 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setTextPoint(null); }}>
        <form role="dialog" aria-modal="true" aria-labelledby="add-text-title" onSubmit={createText} className="panel-float w-full max-w-[430px] rounded-2xl border border-[var(--line)] bg-white p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3"><div><h2 id="add-text-title" className="text-base font-semibold">Add a thought</h2><p className="mt-1 text-xs text-[var(--muted-ink)]">Your text stays editable on this board and in .likhio files.</p></div><button type="button" onClick={() => setTextPoint(null)} aria-label="Close text editor" className="grid h-9 w-9 place-items-center rounded-lg text-[var(--quiet-ink)] hover:bg-[var(--accent-soft)]"><X size={17} /></button></div>
          <label className="mt-5 block text-xs font-semibold text-[var(--muted-ink)]">Board text<textarea autoFocus rows={4} value={textValue} onChange={(event) => setTextValue(event.target.value)} placeholder="Write in English or বাংলা…" className="mt-2 w-full resize-y rounded-xl border border-[var(--line-strong)] bg-white px-3 py-3 text-base leading-7 text-[var(--ink)] outline-none focus:border-[var(--accent)]" /></label>
          <div className="mt-5 flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setTextPoint(null)}>Cancel</Button><Button type="submit" variant="primary" disabled={!textValue.trim()}>Add to board <Check size={15} /></Button></div>
        </form>
      </div>}

      {!presentation && <div className="pointer-events-none absolute left-4 top-[calc(100%-3.5rem)] z-10 hidden items-center gap-1.5 text-[10px] text-[var(--quiet-ink)] md:flex"><span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />Local board · autosaved here</div>}
    </main>
  );
}

function Inspector({ item, onChange, onDelete, onClose }: { item: BoardObject; onChange: (change: Partial<BoardObject>) => void; onDelete: () => void; onClose: () => void }) {
  return <aside className="panel-float absolute right-4 top-4 z-20 w-[min(270px,calc(100vw-32px))] rounded-2xl border border-[var(--line)] bg-white p-4 md:right-5 md:top-5" aria-label="Selection settings">
    <div className="flex items-center justify-between"><h2 className="text-xs font-semibold text-[var(--primary)]">Selection</h2><button onClick={onClose} aria-label="Close selection settings" className="grid h-8 w-8 place-items-center rounded-lg hover:bg-[var(--accent-soft)]"><X size={15} /></button></div>
    {item.type === "text" ? <TextInspector item={item} onChange={onChange} /> : <StrokeInspector item={item} onChange={onChange} />}
    <Button variant="danger" size="small" className="mt-4 w-full" onClick={onDelete}><Eraser size={14} />Delete selection</Button>
  </aside>;
}

function TextInspector({ item, onChange }: { item: TextObject; onChange: (change: Partial<BoardObject>) => void }) {
  const [value, setValue] = useState(item.text);
  return <div className="mt-3"><label className="text-[11px] font-medium text-[var(--muted-ink)]">Text<textarea value={value} onChange={(event) => setValue(event.target.value)} rows={4} className="mt-1.5 w-full resize-y rounded-lg border border-[var(--line)] p-2 text-xs leading-5 outline-none focus:border-[var(--accent)]" /></label><Button size="small" variant="accent" className="mt-2 w-full" onClick={() => onChange({ text: value })}>Update text</Button>{item.background_color && <label className="mt-3 flex items-center justify-between text-[11px] font-medium text-[var(--muted-ink)]">Note color<input aria-label="Sticky note color" type="color" value={item.background_color.length === 9 ? `#${item.background_color.slice(3)}` : item.background_color} onChange={(event) => onChange({ background_color: `#ff${event.target.value.slice(1)}` })} className="h-8 w-12 cursor-pointer rounded border-0 bg-transparent" /></label>}</div>;
}

function StrokeInspector({ item, onChange }: { item: Exclude<BoardObject, TextObject>; onChange: (change: Partial<BoardObject>) => void }) {
  const colorValue = item.color.length === 9 ? `#${item.color.slice(3)}` : item.color;
  return <div className="mt-3 space-y-3"><label className="flex items-center justify-between text-[11px] font-medium text-[var(--muted-ink)]">Ink color<input aria-label="Selected object color" type="color" value={colorValue} onChange={(event) => onChange({ color: `#ff${event.target.value.slice(1)}` })} className="h-8 w-12 cursor-pointer rounded border-0 bg-transparent" /></label><label className="block text-[11px] font-medium text-[var(--muted-ink)]">Stroke width<input aria-label="Selected stroke width" type="range" min="1" max="18" value={item.width} onChange={(event) => onChange({ width: Number(event.target.value) })} className="mt-2 w-full accent-[var(--accent)]" /></label></div>;
}
