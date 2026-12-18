import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, BookOpen, Check, GraduationCap, MousePointer2, PenLine, Shapes, Sparkles, UsersRound } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Button } from "@/components/ui/button";

const ideas = [
  { x: "5%", y: "16%", title: "What if we began with", color: "var(--accent-soft)", rotate: "-5deg" },
  { x: "34%", y: "9%", title: "the question?", color: "#f5edcf", rotate: "3deg" },
  { x: "19%", y: "58%", title: "Make room for the", color: "#f0eafb", rotate: "2deg" },
  { x: "52%", y: "51%", title: "unexpected answer.", color: "#e8f3ee", rotate: "-3deg" },
];

export function HomePage() {
  return (
    <main className="overflow-hidden bg-white">
      <header className="site-container flex h-[82px] items-center justify-between">
        <BrandLogo />
        <nav aria-label="Main navigation" className="hidden items-center gap-8 text-[13px] font-semibold text-[var(--muted-ink)] md:flex">
          <a className="hover:text-[var(--primary)]" href="#product">Product</a>
          <a className="hover:text-[var(--primary)]" href="#education">Education</a>
          <a className="hover:text-[var(--primary)]" href="#templates">Templates</a>
          <a className="hover:text-[var(--primary)]" href="#download">Desktop app</a>
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          <Button asChild variant="ghost" size="small" className="hidden sm:inline-flex"><Link href="/workspace">Open workspace</Link></Button>
          <Button asChild variant="primary" size="small"><Link href="/board/new">Try without signing up <ArrowRight size={15} aria-hidden="true" /></Link></Button>
        </div>
      </header>

      <section className="site-container grid min-h-[640px] items-center gap-8 py-12 lg:grid-cols-[0.88fr_1.12fr] lg:py-16">
        <div className="relative z-10 max-w-[510px]">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[#fbfdfd] px-3.5 py-2 text-xs font-semibold text-[var(--muted-ink)]">
            <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
            A shared space for thinking out loud
          </div>
          <h1 className="text-[clamp(3.1rem,6.2vw,5.2rem)] font-semibold leading-[1.04] tracking-[-0.065em] text-[var(--primary-strong)]">
            Ideas take<br />shape <span className="font-normal text-[var(--accent)]">here.</span>
          </h1>
          <p className="mt-6 max-w-[420px] text-[17px] leading-8 text-[var(--muted-ink)]">
            Sketch a thought, connect it to another, and see what your team can make together. Start with a blank board in your browser.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button asChild variant="primary" className="min-h-12 px-5"><Link href="/board/new">Open a free board <ArrowRight size={16} aria-hidden="true" /></Link></Button>
            <Button asChild variant="secondary" className="min-h-12 px-5"><Link href="/workspace">Explore the workspace</Link></Button>
          </div>
          <div className="mt-5 flex items-center gap-2 text-xs text-[var(--quiet-ink)]"><Check size={14} className="text-[var(--accent)]" aria-hidden="true" /> No account needed · Your guest boards stay in this browser</div>
        </div>

        <div aria-label="A preview of a Likhio idea board" className="relative mx-auto h-[410px] w-full max-w-[690px] overflow-hidden rounded-[30px] border border-[#dbe8e6] bg-[#f5faf9] shadow-[0_40px_100px_-55px_rgba(23,60,69,.42)] sm:h-[480px]">
          <div className="absolute inset-0 bg-[radial-gradient(#b9d4d1_0.8px,transparent_0.8px)] bg-[size:22px_22px] opacity-60" />
          <div className="absolute left-[7%] top-[7%] flex items-center gap-2 rounded-xl border border-[#e0e9e8] bg-white/95 px-3 py-2 text-[11px] font-semibold text-[var(--muted-ink)] shadow-sm">
            <span className="grid h-6 w-6 place-items-center rounded-lg bg-[var(--accent-soft)] text-[var(--primary)]"><PenLine size={13} aria-hidden="true" /></span>
            Workshop ideas
          </div>
          <svg className="absolute inset-0 h-full w-full" viewBox="0 0 690 480" fill="none" aria-hidden="true">
            <path d="M193 144 C260 108 270 163 333 150 S425 123 483 181" stroke="#269C93" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="3 7" />
            <path d="M190 280 C267 257 310 211 365 214" stroke="#87BDB8" strokeWidth="2" strokeLinecap="round" />
            <path d="M420 310 C468 270 486 239 511 206" stroke="#87BDB8" strokeWidth="2" strokeLinecap="round" />
            <circle cx="333" cy="150" r="5" fill="#269C93"/><circle cx="365" cy="214" r="5" fill="#269C93"/>
          </svg>
          {ideas.map((idea) => (
            <div key={idea.title} className="absolute flex h-[108px] w-[153px] items-start rounded-[3px] p-4 text-[14px] font-medium leading-6 text-[#25474a] shadow-[0_9px_18px_-15px_rgba(23,60,69,.55)] sm:h-[125px] sm:w-[180px] sm:p-5" style={{ left: idea.x, top: idea.y, backgroundColor: idea.color, rotate: idea.rotate }}>
              <span>{idea.title}</span>
              <span className="absolute bottom-3 left-5 h-px w-8 bg-[#85b7b4]" />
            </div>
          ))}
          <div className="absolute bottom-[11%] left-[10%] rounded-2xl border border-[#dce8e7] bg-white px-4 py-3 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--primary)]"><UsersRound size={14} aria-hidden="true" /> Your team, in the same room</div>
            <div className="mt-2 flex -space-x-2" aria-hidden="true">
              {[["#c7e7e1", "A"], ["#f4e2c6", "M"], ["#d8d5f0", "S"]].map(([bg, initial]) => <span key={initial} className="grid h-7 w-7 place-items-center rounded-full border-2 border-white text-[10px] font-semibold text-[var(--ink)]" style={{ backgroundColor: bg }}>{initial}</span>)}
              <span className="grid h-7 w-7 place-items-center rounded-full border-2 border-white bg-[var(--accent)] text-[10px] font-semibold text-white">+</span>
            </div>
          </div>
          <div className="absolute bottom-[8%] right-[7%] flex h-10 items-center gap-1 rounded-xl border border-[#dce8e7] bg-white p-1 shadow-sm" aria-hidden="true">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]"><MousePointer2 size={16} /></span>
            <span className="grid h-8 w-8 place-items-center rounded-lg text-[var(--muted-ink)]"><PenLine size={16} /></span>
            <span className="grid h-8 w-8 place-items-center rounded-lg text-[var(--muted-ink)]"><Shapes size={16} /></span>
          </div>
          <span className="absolute right-[18%] top-[18%] h-3 w-3 rounded-full border-2 border-white bg-[#7563c7] shadow" />
          <span className="absolute right-[16%] top-[22%] rounded-md bg-[#7563c7] px-2 py-1 text-[9px] font-semibold text-white">Ari</span>
        </div>
      </section>

      <section id="product" className="border-y border-[var(--line)] bg-[#f7faf9] py-16 sm:py-20">
        <div className="site-container">
          <div className="max-w-[560px]">
            <p className="text-sm font-semibold text-[var(--accent)]">Made for the first mark</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-[var(--primary-strong)] sm:text-[42px]">A canvas that stays out of your way.</h2>
            <p className="mt-4 leading-7 text-[var(--muted-ink)]">Start in the browser. Keep your ideas on one open surface, then bring them to the Windows app whenever you need your desk setup.</p>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            <Feature icon={<PenLine size={18} />} title="Write naturally" description="Draw with a mouse or stylus. Use Air Writing when you choose to turn on your camera." />
            <Feature icon={<Shapes size={18} />} title="Give thoughts a place" description="Add notes, text, and shapes, then move them around your open canvas." />
            <Feature icon={<BookOpen size={18} />} title="Keep your work yours" description="Boards save in this browser and export in the same .likhio format as the desktop prototype." />
          </div>
        </div>
      </section>

      <section id="education" className="site-container grid gap-10 py-16 md:grid-cols-[1fr_auto] md:items-center sm:py-20">
        <div className="max-w-[650px]">
          <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--primary)]"><GraduationCap size={20} aria-hidden="true" /></div>
          <h2 className="text-3xl font-semibold tracking-[-0.04em] text-[var(--primary-strong)]">A little more room to teach.</h2>
          <p className="mt-3 max-w-[560px] leading-7 text-[var(--muted-ink)]">Build a lesson as it unfolds: one shared board for diagrams, handwriting, and questions. Browser classrooms and collaboration are on the roadmap.</p>
        </div>
        <Button asChild variant="secondary" className="w-fit"><Link href="/board/new?template=lesson">Open a lesson board <ArrowUpRight size={15} aria-hidden="true" /></Link></Button>
      </section>

      <section id="templates" className="border-y border-[var(--line)] bg-[#fbfdfc] py-14">
        <div className="site-container flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="text-sm font-semibold text-[var(--accent)]">A useful place to begin</p><h2 className="mt-2 text-3xl font-semibold tracking-[-0.04em] text-[var(--primary-strong)]">Choose a starting point.</h2></div>
          <div className="flex flex-wrap gap-2">
            <TemplateLink label="Idea workshop" href="/board/new?template=workshop" />
            <TemplateLink label="Weekly planning" href="/board/new?template=planning" />
            <TemplateLink label="Lesson notes" href="/board/new?template=lesson" />
          </div>
        </div>
      </section>

      <section id="download" className="site-container flex flex-col gap-5 py-16 sm:flex-row sm:items-center sm:justify-between sm:py-20">
        <div><p className="text-sm font-semibold text-[var(--accent)]">Prefer a desktop workspace?</p><h2 className="mt-2 text-3xl font-semibold tracking-[-0.04em] text-[var(--primary-strong)]">Your Windows app is here, too.</h2><p className="mt-3 text-sm leading-6 text-[var(--muted-ink)]">Open and save local .likhio boards across the browser and desktop prototypes.</p></div>
        <Button asChild variant="accent"><Link href="/workspace">Open the browser workspace <ArrowDownRight size={16} aria-hidden="true" /></Link></Button>
      </section>

      <footer className="border-t border-[var(--line)] bg-[#f7faf9] py-7">
        <div className="site-container flex flex-col gap-4 text-xs text-[var(--quiet-ink)] sm:flex-row sm:items-center sm:justify-between"><BrandLogo compact /><span>Made for ideas that are still becoming.</span><Link href="/workspace" className="font-semibold text-[var(--primary)] hover:underline">Open your workspace</Link></div>
      </footer>
    </main>
  );
}

function Feature({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return <article className="rounded-2xl border border-[var(--line)] bg-white p-5 sm:p-6"><div className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--primary)]">{icon}</div><h3 className="mt-4 font-semibold text-[var(--primary-strong)]">{title}</h3><p className="mt-2 text-sm leading-6 text-[var(--muted-ink)]">{description}</p></article>;
}

function TemplateLink({ label, href }: { label: string; href: string }) {
  return <Link href={href} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3.5 text-xs font-semibold text-[var(--primary)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"><Sparkles size={14} aria-hidden="true" />{label}<ArrowRight size={13} aria-hidden="true" /></Link>;
}
