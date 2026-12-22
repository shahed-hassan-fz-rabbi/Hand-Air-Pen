import Link from "next/link";
import { ArrowRight, ArrowUpRight, BookOpen, Check, FileDown, GraduationCap, MousePointer2, PenLine, Shapes, Sparkles } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Button } from "@/components/ui/button";

const notes = [
  { x: "6%", y: "17%", title: "Start with a question", color: "#e5f3f1", rotate: "-4deg" },
  { x: "42%", y: "20%", title: "Make the idea visible", color: "#f8edce", rotate: "3deg" },
  { x: "21%", y: "57%", title: "Connect the details", color: "#eee9f8", rotate: "2deg" },
  { x: "59%", y: "51%", title: "Leave room to grow", color: "#eaf4ed", rotate: "-2deg" },
];

export function HomePage() {
  return (
    <main className="overflow-hidden bg-white">
      <a href="#home-content" className="skip-link">Skip to content</a>
      <header className="site-container relative z-30 flex min-h-[72px] items-center justify-between gap-4 border-b border-transparent">
        <BrandLogo />
        <nav aria-label="Main navigation" className="hidden items-center gap-7 text-[13px] font-semibold text-[var(--muted-ink)] lg:flex">
          <a className="transition-colors hover:text-[var(--primary)]" href="#product">Product</a>
          <a className="transition-colors hover:text-[var(--primary)]" href="#education">For educators</a>
          <a className="transition-colors hover:text-[var(--primary)]" href="#templates">Templates</a>
          <a className="transition-colors hover:text-[var(--primary)]" href="#download">Desktop app</a>
          <Link className="transition-colors hover:text-[var(--primary)]" href="/workspace">Workspace</Link>
        </nav>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <Button asChild variant="ghost" size="small" className="hidden lg:inline-flex"><Link href="/auth/sign-in">Sign in</Link></Button>
          <Button asChild variant="primary" size="small" className="max-[420px]:hidden"><Link href="/board/new">Start a board <ArrowRight size={15} aria-hidden="true" /></Link></Button>
          <details className="relative lg:hidden">
            <summary aria-label="Open site navigation" className="grid h-10 w-10 list-none place-items-center rounded-xl border border-[var(--line)] text-[var(--primary)] hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">
              <span aria-hidden="true" className="flex flex-col gap-[4px]"><span className="h-[1.5px] w-[17px] bg-current" /><span className="h-[1.5px] w-[17px] bg-current" /><span className="h-[1.5px] w-[17px] bg-current" /></span>
            </summary>
            <nav aria-label="Mobile navigation" className="panel-float absolute right-0 top-12 grid w-52 gap-1 rounded-2xl border border-[var(--line)] bg-white p-2 text-sm font-semibold">
              <a className="rounded-xl px-3 py-2.5 hover:bg-[var(--accent-soft)]" href="#product">Product</a>
              <a className="rounded-xl px-3 py-2.5 hover:bg-[var(--accent-soft)]" href="#education">For educators</a>
              <a className="rounded-xl px-3 py-2.5 hover:bg-[var(--accent-soft)]" href="#templates">Templates</a>
              <a className="rounded-xl px-3 py-2.5 hover:bg-[var(--accent-soft)]" href="#download">Desktop app</a>
              <Link className="rounded-xl px-3 py-2.5 text-[var(--primary)] hover:bg-[var(--accent-soft)]" href="/board/new">Start a board</Link>
              <Link className="rounded-xl px-3 py-2.5 hover:bg-[var(--accent-soft)]" href="/workspace">Workspace</Link>
              <Link className="rounded-xl px-3 py-2.5 hover:bg-[var(--accent-soft)]" href="/auth/sign-in">Sign in</Link>
            </nav>
          </details>
        </div>
      </header>

      <section id="home-content" className="site-container grid min-h-[610px] grid-cols-1 items-center gap-10 py-10 sm:py-14 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-12 lg:py-16">
        <div className="relative z-10 min-w-0 max-w-[520px]">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--muted-ink)]">
            <span className="status-dot" aria-hidden="true" />A calmer place to work ideas out
          </p>
          <h1 className="max-w-[560px] text-[clamp(3rem,6.6vw,5.2rem)] font-semibold leading-[1.02] tracking-[-0.07em] text-[var(--primary-strong)]">
            Ideas take<br />shape here.
          </h1>
          <p className="mt-6 max-w-[435px] text-[16px] leading-7 text-[var(--muted-ink)] sm:text-[17px] sm:leading-8">
            Sketch, write, and connect your thoughts on one open canvas. Start in the browser with a mouse, stylus, or local Air Writing.
          </p>
          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            <Button asChild variant="primary" className="min-h-12 w-full px-5 sm:w-auto"><Link href="/board/new">Open a free board <ArrowRight size={16} aria-hidden="true" /></Link></Button>
            <Button asChild variant="secondary" className="min-h-12 w-full px-5 sm:w-auto"><Link href="/workspace">Explore your workspace</Link></Button>
          </div>
          <p className="mt-4 flex items-center gap-2 text-xs leading-5 text-[var(--quiet-ink)]"><Check size={15} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />No account needed. Guest boards stay in this browser.</p>
        </div>

        <div role="img" aria-label="A Likhio board preview with connected notes on a dotted white canvas" className="relative mx-auto h-[340px] w-full min-w-0 max-w-[700px] overflow-hidden rounded-[26px] border border-[#dbe8e6] bg-[#f5faf9] shadow-[0_30px_85px_-58px_rgba(23,60,69,.44)] sm:h-[440px] sm:rounded-[30px]">
          <div className="absolute inset-0 bg-[radial-gradient(#b9d4d1_0.75px,transparent_0.75px)] bg-[size:22px_22px] opacity-60" />
          <div className="absolute left-4 right-4 top-4 z-10 flex items-center justify-between rounded-xl border border-[#dfe9e8] bg-white/95 px-3 py-2 shadow-sm sm:left-6 sm:right-6 sm:top-6 sm:px-4">
            <div className="flex items-center gap-2.5 text-xs font-semibold text-[var(--primary)]"><span className="grid h-7 w-7 place-items-center rounded-lg bg-[var(--accent-soft)]"><PenLine size={14} aria-hidden="true" /></span>Workshop ideas</div>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-[var(--quiet-ink)]"><span className="status-dot" aria-hidden="true" />Preview</span>
          </div>
          <svg className="absolute inset-0 h-full w-full" viewBox="0 0 700 440" fill="none" aria-hidden="true">
            <path d="M184 151 C245 116 272 167 338 151 S427 126 488 184" stroke="#269C93" strokeWidth="2.25" strokeLinecap="round" strokeDasharray="3 8" />
            <path d="M202 289 C273 267 312 220 372 218" stroke="#8CBFBA" strokeWidth="2" strokeLinecap="round" />
            <path d="M425 317 C472 279 491 246 517 213" stroke="#8CBFBA" strokeWidth="2" strokeLinecap="round" />
            <circle cx="338" cy="151" r="4.5" fill="#269C93" /><circle cx="372" cy="218" r="4.5" fill="#269C93" />
          </svg>
          {notes.map((note) => (
            <div key={note.title} className="absolute flex h-[82px] w-[125px] items-start rounded-[3px] p-3 text-[12px] font-medium leading-5 text-[#25474a] shadow-[0_9px_18px_-15px_rgba(23,60,69,.55)] sm:h-[112px] sm:w-[168px] sm:p-4 sm:text-[14px] sm:leading-6" style={{ left: note.x, top: note.y, backgroundColor: note.color, rotate: note.rotate }}>
              <span>{note.title}</span><span className="absolute bottom-3 left-3 h-px w-7 bg-[#85b7b4] sm:left-4 sm:w-9" />
            </div>
          ))}
          <div className="absolute bottom-4 left-4 flex items-center gap-2 rounded-xl border border-[#dce8e7] bg-white/95 px-3 py-2 text-[10px] font-medium text-[var(--muted-ink)] shadow-sm sm:bottom-6 sm:left-6 sm:px-4 sm:py-2.5 sm:text-xs"><FileDown size={14} className="text-[var(--accent)]" aria-hidden="true" />A draft saved in your browser</div>
          <div className="absolute bottom-4 right-4 flex h-9 items-center gap-1 rounded-xl border border-[#dce8e7] bg-white p-1 shadow-sm sm:bottom-6 sm:right-6" aria-hidden="true">
            {[MousePointer2, PenLine, Shapes].map((Icon, index) => <span key={index} className={`grid h-7 w-7 place-items-center rounded-lg ${index === 1 ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-[var(--muted-ink)]"}`}><Icon size={15} /></span>)}
          </div>
        </div>
      </section>

      <section id="product" className="scroll-mt-6 border-y border-[var(--line)] bg-[var(--surface-soft)] py-16 sm:py-20">
        <div className="site-container">
          <div className="grid gap-5 md:grid-cols-[0.8fr_1.2fr] md:items-end">
            <div><p className="text-sm font-semibold text-[var(--accent)]">A canvas for the next thought</p><h2 className="mt-3 max-w-[480px] text-3xl font-semibold leading-tight tracking-[-0.045em] text-[var(--primary-strong)] sm:text-[40px]">Make a mark, then make sense of it.</h2></div>
            <p className="max-w-[510px] text-sm leading-7 text-[var(--muted-ink)] md:justify-self-end">Keep your notes, sketches, and diagrams together on one browser board. Air Writing runs on your device after you choose to turn on the camera.</p>
          </div>
          <div className="mt-9 grid gap-3 sm:grid-cols-3 sm:gap-4">
            <Feature icon={<PenLine size={18} aria-hidden="true" />} title="Write it your way" description="Use a mouse, stylus, or optional webcam Air Writing. Camera frames stay on this device." />
            <Feature icon={<Shapes size={18} aria-hidden="true" />} title="Move ideas around" description="Add notes, text, and shapes, then arrange them wherever the thought leads." />
            <Feature icon={<BookOpen size={18} aria-hidden="true" />} title="Keep a portable board" description="Save locally and export a .likhio file that the browser and Windows app can open." />
          </div>
        </div>
      </section>

      <section id="education" className="site-container grid gap-8 py-16 sm:py-20 md:grid-cols-[1fr_auto] md:items-center">
        <div className="max-w-[650px]">
          <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--primary)]"><GraduationCap size={20} aria-hidden="true" /></div>
          <h2 className="text-3xl font-semibold tracking-[-0.045em] text-[var(--primary-strong)]">A little more room to teach.</h2>
          <p className="mt-3 max-w-[560px] text-sm leading-7 text-[var(--muted-ink)]">Prepare a lesson with diagrams, handwriting, and space for questions. Use a blank page or open a lesson template when class begins.</p>
        </div>
        <Button asChild variant="secondary" className="w-fit min-h-11"><Link href="/board/new?template=lesson">Start a lesson board <ArrowUpRight size={15} aria-hidden="true" /></Link></Button>
      </section>

      <section id="templates" className="scroll-mt-6 border-y border-[var(--line)] bg-white py-14 sm:py-16">
        <div className="site-container flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="text-sm font-semibold text-[var(--accent)]">A useful place to begin</p><h2 className="mt-2 text-3xl font-semibold tracking-[-0.045em] text-[var(--primary-strong)]">Choose a starting point.</h2></div>
          <div className="flex flex-wrap gap-2"><TemplateLink label="Idea workshop" href="/board/new?template=workshop" /><TemplateLink label="Weekly planning" href="/board/new?template=planning" /><TemplateLink label="Lesson notes" href="/board/new?template=lesson" /></div>
        </div>
      </section>

      <section id="download" className="site-container flex flex-col gap-5 py-16 sm:flex-row sm:items-center sm:justify-between sm:py-20">
        <div className="max-w-[690px]"><p className="text-sm font-semibold text-[var(--accent)]">Browser first, desktop when you need it</p><h2 className="mt-2 text-3xl font-semibold tracking-[-0.045em] text-[var(--primary-strong)]">Your board can travel with you.</h2><p className="mt-3 text-sm leading-6 text-[var(--muted-ink)]">Export a .likhio file from the browser, then open it in the Likhio Windows app. This preview does not require an account.</p></div>
        <Button asChild variant="primary" className="w-fit min-h-11"><Link href="/workspace">Open the browser workspace <ArrowRight size={15} aria-hidden="true" /></Link></Button>
      </section>

      <footer className="border-t border-[var(--line)] bg-[var(--surface-soft)] py-6">
        <div className="site-container flex flex-col gap-4 text-xs text-[var(--quiet-ink)] sm:flex-row sm:items-center sm:justify-between"><BrandLogo compact /><span>Write freely. Create effortlessly.</span><div className="flex flex-wrap gap-x-5 gap-y-2 font-semibold text-[var(--primary)]"><Link href="/auth/sign-in" className="hover:underline">Sign in</Link><Link href="/workspace" className="hover:underline">Open workspace</Link></div></div>
      </footer>
    </main>
  );
}

function Feature({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return <article className="interactive-card rounded-2xl border border-[var(--line)] bg-white p-5 sm:p-6"><div className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--primary)]">{icon}</div><h3 className="mt-4 font-semibold text-[var(--primary-strong)]">{title}</h3><p className="mt-2 text-sm leading-6 text-[var(--muted-ink)]">{description}</p></article>;
}

function TemplateLink({ label, href }: { label: string; href: string }) {
  return <Link href={href} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3.5 text-xs font-semibold text-[var(--primary)] transition-[background-color,border-color] duration-150 hover:border-[var(--line-strong)] hover:bg-[var(--accent-soft)]"><Sparkles size={14} aria-hidden="true" />{label}<ArrowRight size={13} aria-hidden="true" /></Link>;
}
