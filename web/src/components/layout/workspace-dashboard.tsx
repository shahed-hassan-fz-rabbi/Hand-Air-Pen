"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Archive, ArrowUpRight, Cloud, FileUp, FolderOpen, Grid2X2, Plus, Search, Star, Trash2, UserRound, UsersRound, X } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { BoardThumbnail } from "@/components/board/board-thumbnail";
import { OfflineStorageStatus } from "@/components/layout/offline-storage-status";
import { Button } from "@/components/ui/button";
import { createBoardDocument, parseBoardFile } from "@/lib/board-document";
import { createTemplateDocument } from "@/lib/board-templates";
import { createLocalBoard, listBoards, localSaveFailureMessage, moveBoardToTrash, permanentlyDeleteBoard, restoreBoard, setBoardStarred, type BoardRecord } from "@/lib/board-store";
import { type CloudBoard, getSignedInUserId, listCloudBoards } from "@/lib/supabase/boards";
import { isSupabaseConfigured } from "@/lib/supabase/config";

type View = "recent" | "starred" | "trash";

export function WorkspaceDashboard() {
  const router = useRouter();
  const [boards, setBoards] = useState<BoardRecord[]>([]);
  const [cloudBoards, setCloudBoards] = useState<CloudBoard[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [view, setView] = useState<View>("recent");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BoardRecord | null>(null);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (!dialog) return;
    if (deleteTarget && !dialog.open) dialog.showModal();
    else if (!deleteTarget && dialog.open) dialog.close();
  }, [deleteTarget]);

  async function refresh() {
    const all = await listBoards(true);
    if (all.length === 0) {
      const welcome = createBoardDocument("Your first ideas");
      welcome.items = createTemplateDocument("workshop").items;
      await createLocalBoard(welcome);
    }
    setBoards(await listBoards(true));
    setReady(true);
  }

  useEffect(() => {
    let active = true;
    async function loadWorkspace() {
      try {
        let all = await listBoards(true);
        if (all.length === 0) {
          const welcome = createBoardDocument("Your first ideas");
          welcome.items = createTemplateDocument("workshop").items;
          await createLocalBoard(welcome);
          all = await listBoards(true);
        }
        let cloud: CloudBoard[] = [];
        let hasAccount = false;
        if (isSupabaseConfigured()) {
          try {
            hasAccount = Boolean(await getSignedInUserId());
            if (hasAccount) cloud = await listCloudBoards();
          } catch (reason) {
            if (active) setError(reason instanceof Error ? reason.message : "Cloud boards could not be loaded.");
          }
        }
        if (active) { setBoards(all); setCloudBoards(cloud); setSignedIn(hasAccount); setReady(true); }
      } catch (reason) {
        if (active) { setError(reason instanceof Error ? reason.message : "Local workspace could not be opened."); setReady(true); }
      }
    }
    void loadWorkspace();
    return () => { active = false; };
  }, []);

  const visible = useMemo(() => boards
    .filter((board) => view === "trash" ? Boolean(board.trashedAt) : !board.trashedAt && (view !== "starred" || board.starred))
    .filter((board) => board.title.toLowerCase().includes(search.trim().toLowerCase())), [boards, search, view]);

  async function create(title = "Untitled Board", template = "blank") {
    try {
      const document = template === "blank" ? createBoardDocument(title) : createTemplateDocument(template);
      const id = await createLocalBoard(document);
      router.push(`/board/${id}`);
    } catch (reason) {
      setError(localSaveFailureMessage(reason));
    }
  }

  async function importFile(file?: File) {
    if (!file) return;
    try {
      const document = parseBoardFile(await file.text());
      const id = await createLocalBoard(document);
      router.push(`/board/${id}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "This board could not be imported.");
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  }

  async function toggleStar(board: BoardRecord) {
    try { await setBoardStarred(board.id, !board.starred); await refresh(); }
    catch (reason) { setError(localSaveFailureMessage(reason)); }
  }

  async function remove(board: BoardRecord) {
    try { await moveBoardToTrash(board.id); await refresh(); }
    catch (reason) { setError(localSaveFailureMessage(reason)); }
  }

  async function restore(board: BoardRecord) {
    try { await restoreBoard(board.id); await refresh(); }
    catch (reason) { setError(localSaveFailureMessage(reason)); }
  }

  async function deleteForever(board: BoardRecord) {
    try { await permanentlyDeleteBoard(board.id); setDeleteTarget(null); await refresh(); }
    catch (reason) { setError(localSaveFailureMessage(reason)); }
  }

  const title = view === "recent" ? "Your workspace" : view === "starred" ? "Starred boards" : "Trash";

  return (
    <div className="min-h-dvh bg-[var(--app-bg)] text-[var(--ink)]">
      <a href="#workspace-content" className="skip-link">Skip to boards</a>
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[var(--line)] bg-white/95 px-4 backdrop-blur sm:px-7">
        <div className="flex min-w-0 items-center gap-3 sm:gap-5"><BrandLogo compact /><span className="hidden h-7 w-px bg-[var(--line)] sm:block" /><span className="hidden text-sm font-semibold text-[var(--primary)] sm:block">Workspace</span></div>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">{signedIn && <Link href="/account/workspaces" aria-label="Manage team workspaces" title="Manage team workspaces" className="inline-flex h-10 items-center gap-2 rounded-xl px-2.5 text-xs font-semibold text-[var(--primary)] transition-colors hover:bg-[var(--accent-soft)] sm:px-3"><UsersRound size={16} aria-hidden="true" /><span className="hidden xl:inline">Teams</span></Link>}<Link href={signedIn ? "/account" : "/auth/sign-in"} className="inline-flex h-10 items-center gap-2 rounded-xl px-2.5 text-xs font-semibold text-[var(--primary)] transition-colors hover:bg-[var(--accent-soft)] sm:px-3"><UserRound size={16} aria-hidden="true" /><span className="hidden sm:inline">{signedIn ? "Account" : "Sign in"}</span></Link><Button variant="primary" className="min-h-10 px-3 sm:px-4" onClick={() => void create()}><Plus size={16} aria-hidden="true" /><span className="hidden sm:inline">New board</span><span className="sm:hidden">New</span></Button></div>
      </header>

      <div className="mx-auto grid min-h-[calc(100dvh-64px)] max-w-[1480px] grid-cols-1 md:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="hidden border-r border-[var(--line)] bg-[var(--surface-soft)] p-4 md:block">
          <div className="px-3 pb-3 pt-2 text-[11px] font-semibold text-[var(--quiet-ink)]">Personal space</div>
          <nav aria-label="Workspace sections" className="space-y-1">
            <NavItem active={view === "recent"} icon={<Grid2X2 size={16} />} label="All boards" onClick={() => setView("recent")} />
            <NavItem active={view === "starred"} icon={<Star size={16} />} label="Starred" onClick={() => setView("starred")} />
            <NavItem active={view === "trash"} icon={<Trash2 size={16} />} label="Trash" onClick={() => setView("trash")} />
          </nav>
          <div className="mt-8 rounded-2xl border border-[var(--line)] bg-white p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--primary)]"><FolderOpen size={15} aria-hidden="true" />Saved on this device</div>
            <p className="mt-2 text-xs leading-5 text-[var(--muted-ink)]">Guest boards stay in this browser. Export a .likhio file to move them between devices.</p>
          </div>
          <Button variant="secondary" className="mt-4 w-full justify-start" onClick={() => importRef.current?.click()}><FileUp size={15} aria-hidden="true" />Import a .likhio board</Button>
          <input ref={importRef} className="sr-only" type="file" accept=".likhio,.json,application/json" aria-label="Import a Likhio board" onChange={(event) => void importFile(event.target.files?.[0])} />
        </aside>

        <main id="workspace-content" className="min-w-0 overflow-x-clip px-4 py-7 sm:px-8 sm:py-9 lg:px-11">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div><p className="flex items-center gap-2 text-xs font-medium text-[var(--muted-ink)]"><span className="status-dot" aria-hidden="true" />{signedIn ? "Personal workspace · a local copy stays on this device" : "Personal workspace · saved on this device"}</p><h1 className="page-heading mt-2 text-[32px] font-semibold text-[var(--primary-strong)] sm:text-[36px]">{title}</h1><p className="mt-2 text-sm leading-6 text-[var(--muted-ink)]">Pick up a board or start with a new one.</p></div>
            <label className="flex h-11 w-full items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3.5 text-[var(--quiet-ink)] shadow-[0_1px_2px_rgba(23,60,69,.03)] transition-[border-color,box-shadow] focus-within:border-[var(--accent)] focus-within:shadow-[0_0_0_3px_rgba(38,156,147,.12)] lg:w-[min(320px,38vw)]">
              <Search size={17} aria-hidden="true" /><span className="sr-only">Search boards</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} className="min-w-0 flex-1 bg-transparent text-sm text-[var(--ink)] outline-none placeholder:text-[var(--quiet-ink)]" placeholder="Search boards…" />
              {search && <button type="button" onClick={() => setSearch("")} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-[var(--accent-soft)]" aria-label="Clear search"><X size={15} aria-hidden="true" /></button>}
            </label>
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-3">
            <nav aria-label="Board views" className="flex gap-1 text-xs font-semibold">
              {([ ["recent", "Recent"], ["starred", "Starred"], ["trash", "Trash"] ] as const).map(([key, label]) => <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)} className={`min-h-10 rounded-xl px-3 transition-colors ${view === key ? "bg-[var(--accent-soft)] text-[var(--primary)]" : "text-[var(--quiet-ink)] hover:bg-white hover:text-[var(--ink)]"}`}>{label}</button>)}
            </nav>
            <Button variant="secondary" size="small" className="md:hidden" onClick={() => importRef.current?.click()}><FileUp size={14} aria-hidden="true" />Import board</Button>
          </div>

          {error && <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">{error}</div>}
          {!ready ? <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-label="Loading your boards" aria-busy="true">{[0, 1, 2].map((item) => <div key={item} className="overflow-hidden rounded-2xl border border-[var(--line)] bg-white"><div className="aspect-[1.58] animate-pulse bg-[var(--accent-soft)]" /><div className="space-y-2 p-4"><div className="h-3 w-2/5 animate-pulse rounded bg-[var(--panel)]" /><div className="h-2.5 w-1/4 animate-pulse rounded bg-[#e8f0ef]" /></div></div>)}</div> : visible.length ? (
            <div className="mt-6 grid gap-x-5 gap-y-7 sm:grid-cols-2 xl:grid-cols-3">
              {visible.map((board) => <article key={board.id} className="group min-w-0">
                <Link href={`/board/${board.id}`} aria-label={`Open board ${board.title}`} className="interactive-card card-shadow block aspect-[1.58] overflow-hidden rounded-2xl border border-[var(--line)] bg-white"><BoardThumbnail document={board.document} /></Link>
                <div className="mt-3 flex items-start justify-between gap-3">
                  <div className="min-w-0"><Link className="block truncate text-sm font-semibold text-[var(--primary-strong)] hover:underline" href={`/board/${board.id}`}>{board.title}</Link><div className="mt-1 text-xs text-[var(--quiet-ink)]">Edited {new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(board.updatedAt)}</div></div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    {view === "trash" ? <><button aria-label={`Restore ${board.title}`} title="Restore board" onClick={() => void restore(board)} className="grid h-10 w-10 place-items-center rounded-xl text-[var(--muted-ink)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--primary)]"><Archive size={16} aria-hidden="true" /></button><button aria-label={`Delete ${board.title} permanently`} title="Delete permanently" onClick={() => setDeleteTarget(board)} className="grid h-10 w-10 place-items-center rounded-xl text-[var(--muted-ink)] transition-colors hover:bg-rose-50 hover:text-rose-800"><X size={16} aria-hidden="true" /></button></> : <><button aria-pressed={board.starred} aria-label={`${board.starred ? "Unstar" : "Star"} ${board.title}`} title={board.starred ? "Remove star" : "Star board"} onClick={() => void toggleStar(board)} className={`grid h-10 w-10 place-items-center rounded-xl transition-colors hover:bg-[var(--accent-soft)] ${board.starred ? "text-[#cf9a35]" : "text-[var(--quiet-ink)]"}`}><Star size={16} fill={board.starred ? "currentColor" : "none"} aria-hidden="true" /></button><button aria-label={`Move ${board.title} to trash`} title="Move to trash" onClick={() => void remove(board)} className="grid h-10 w-10 place-items-center rounded-xl text-[var(--muted-ink)] transition-colors hover:bg-rose-50 hover:text-rose-800"><Trash2 size={16} aria-hidden="true" /></button></>}
                  </div>
                </div>
              </article>)}
              {view === "recent" && !search.trim() && <button type="button" onClick={() => void create()} className="group flex aspect-[1.58] min-h-40 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--line-strong)] bg-white/70 text-sm font-semibold text-[var(--muted-ink)] transition-[border-color,background-color,color] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] hover:text-[var(--primary)]"><span className="grid h-11 w-11 place-items-center rounded-xl border border-[var(--line)] bg-white text-[var(--accent)] shadow-sm"><Plus size={19} aria-hidden="true" /></span>Create a new board</button>}
            </div>
          ) : <div className="mt-8 rounded-2xl border border-dashed border-[var(--line-strong)] bg-white/70 px-6 py-14 text-center">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[var(--accent-soft)] text-[var(--primary)]">{view === "trash" ? <Trash2 size={20} /> : <FolderOpen size={20} />}</div>
            <h2 className="mt-4 text-base font-semibold text-[var(--primary-strong)]">{view === "trash" ? "Nothing in the trash" : view === "starred" ? "No starred boards yet" : search.trim() ? "No boards match that search" : "Your workspace is ready"}</h2>
            <p className="mx-auto mt-2 max-w-[360px] text-sm leading-6 text-[var(--muted-ink)]">{view === "starred" ? "Star a board to keep it close at hand." : view === "trash" ? "Deleted boards will appear here so you can bring them back." : search.trim() ? "Try another title, or clear the search to see all of your boards." : "Create a board to start collecting ideas, sketches, and notes."}</p>
            {view === "recent" && <Button variant="primary" className="mt-5" onClick={() => void create()}><Plus size={15} aria-hidden="true" />Create board</Button>}
          </div>}
          {view === "recent" && cloudBoards.length > 0 && <section className="mt-12"><div className="flex items-center gap-2 border-b border-[var(--line)] pb-3"><Cloud size={16} className="text-[var(--accent)]" /><h2 className="text-sm font-semibold text-[var(--primary-strong)]">Cloud workspace</h2><span className="text-xs text-[var(--quiet-ink)]">Synced boards</span></div><div className="mt-5 grid gap-x-5 gap-y-7 sm:grid-cols-2 xl:grid-cols-3">{cloudBoards.filter((board) => board.title.toLowerCase().includes(search.trim().toLowerCase())).map((board) => <article key={board.id} className="min-w-0"><Link href={`/board/${board.id}`} className="card-shadow block aspect-[1.58] overflow-hidden rounded-2xl border border-[var(--line)] bg-white transition-[border-color,transform] hover:-translate-y-0.5 hover:border-[var(--accent)]"><BoardThumbnail document={board.document} /></Link><div className="mt-3 flex items-start justify-between gap-3"><div className="min-w-0"><Link className="truncate text-sm font-semibold text-[var(--primary-strong)] hover:underline" href={`/board/${board.id}`}>{board.title}</Link><div className="mt-1 text-xs text-[var(--quiet-ink)]">Cloud · edited {new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(board.updatedAt)}</div></div></div></article>)}</div></section>}
          <OfflineStorageStatus />
          <div className="mt-5 flex flex-col gap-2 border-t border-[var(--line)] pt-4 text-xs leading-5 text-[var(--quiet-ink)] sm:flex-row sm:items-center sm:justify-between"><span>{signedIn ? "Local copies are available offline on this device." : "Guest boards stay in this browser until you export them."}</span><Link href="/" className="inline-flex items-center gap-1 font-semibold text-[var(--primary)] hover:underline">About Likhio <ArrowUpRight aria-hidden="true" size={13} /></Link></div>
        </main>
      </div>
      {deleteTarget && <dialog ref={deleteDialogRef} aria-labelledby="delete-board-title" aria-describedby="delete-board-description" onCancel={(event) => { event.preventDefault(); setDeleteTarget(null); }} onClick={(event) => { if (event.target === event.currentTarget) setDeleteTarget(null); }} className="m-auto w-[min(440px,calc(100%-2rem))] rounded-2xl border border-[var(--line)] bg-white p-0 text-[var(--ink)] shadow-[0_24px_80px_rgba(23,60,69,.22)] backdrop:bg-[#173c45]/45">
        <div className="p-5 sm:p-6">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-rose-50 text-rose-800"><Trash2 size={18} aria-hidden="true" /></div>
          <h2 id="delete-board-title" className="mt-4 text-lg font-semibold text-[var(--primary-strong)]">Delete this board permanently?</h2>
          <p id="delete-board-description" className="mt-2 break-words text-sm leading-6 text-[var(--muted-ink)]"><span className="font-semibold">{deleteTarget.title}</span> will be removed from this browser and cannot be restored.</p>
          <div className="mt-6 flex flex-col-reverse justify-end gap-2 sm:flex-row">
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>Keep board</Button>
            <Button variant="danger" onClick={() => void deleteForever(deleteTarget)}>Delete permanently</Button>
          </div>
        </div>
      </dialog>}
    </div>
  );
}

function NavItem({ active, icon, label, onClick }: { active: boolean; icon: React.ReactNode; label: string; onClick: () => void }) {
  return <button onClick={onClick} aria-current={active ? "page" : undefined} className={`flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold transition-colors ${active ? "bg-[var(--accent-soft)] text-[var(--primary)]" : "text-[var(--muted-ink)] hover:bg-white hover:text-[var(--ink)]"}`}>{icon}{label}</button>;
}
