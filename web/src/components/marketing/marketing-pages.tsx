import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, Check, CircleHelp, Download, FileDown, GraduationCap, Lightbulb, LockKeyhole, PenLine, Shapes, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MarketingSite, PageIntro, SectionHeading } from "@/components/marketing/site-shell";

function SiteMain({ active, children }: { active: string; children: ReactNode }) {
  return <MarketingSite active={active}><main id="site-main" className="overflow-hidden">{children}</main></MarketingSite>;
}

function BoardSketch() {
  return <div role="img" aria-label="Likhio whiteboard preview with notes, a hand drawn connection, and a writing toolbar" className="canvas-grid relative min-h-[300px] overflow-hidden rounded-[26px] border border-[var(--line)] bg-white shadow-[0_28px_70px_-50px_rgba(23,60,69,.48)] sm:min-h-[390px]">
    <div className="absolute inset-x-4 top-4 flex items-center justify-between rounded-xl border border-[var(--line)] bg-white/95 px-3 py-2.5 text-xs font-semibold text-[var(--primary)] sm:inset-x-6 sm:top-6 sm:px-4"><span className="inline-flex items-center gap-2"><PenLine size={15} aria-hidden="true" />A thought in progress</span><span className="text-[10px] font-medium text-[var(--quiet-ink)]">Local board</span></div>
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 600 390" fill="none" aria-hidden="true"><path d="M175 161 C230 125 278 205 332 177 S422 144 464 209" stroke="#269C93" strokeWidth="2.4" strokeLinecap="round"/><path d="M210 258 C268 292 317 277 365 236" stroke="#9ABFBC" strokeWidth="2" strokeLinecap="round" strokeDasharray="3 7"/><circle cx="332" cy="177" r="5" fill="#269C93"/><circle cx="365" cy="236" r="5" fill="#269C93"/></svg>
    <div className="absolute left-[9%] top-[35%] w-[30%] rotate-[-3deg] border border-[#e9e0c7] bg-[#fff4d5] p-3 text-xs leading-5 text-[var(--primary-strong)] shadow-sm sm:p-4 sm:text-sm">Begin with the question</div>
    <div className="absolute right-[8%] top-[42%] w-[31%] rotate-[2deg] border border-[#d5e5e3] bg-[#e7f3f1] p-3 text-xs leading-5 text-[var(--primary-strong)] shadow-sm sm:p-4 sm:text-sm">Connect what you notice</div>
    <div className="absolute bottom-4 left-4 inline-flex items-center gap-2 rounded-xl border border-[var(--line)] bg-white/95 px-3 py-2 text-[10px] font-medium text-[var(--muted-ink)] sm:bottom-6 sm:left-6 sm:text-xs"><span className="h-2 w-2 rounded-full bg-[var(--accent)]" />Ideas stay editable</div>
    <div className="absolute bottom-4 right-4 flex gap-1 rounded-xl border border-[var(--line)] bg-white p-1 sm:bottom-6 sm:right-6"><span className="grid h-8 w-8 place-items-center rounded-lg text-[var(--muted-ink)]"><Shapes size={15} aria-hidden="true" /></span><span className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]"><PenLine size={15} aria-hidden="true" /></span></div>
  </div>;
}

export function FeaturesPage() {
  return <SiteMain active="/features">
    <section className="site-container grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-[.88fr_1.12fr] lg:gap-14 lg:py-24">
      <PageIntro eyebrow="A canvas that follows the thought" title="Put the first mark where the idea begins." description="Likhio brings handwriting, quick notes, and simple diagrams onto one open board. Start with the tools that work in the browser today." >
        <Button asChild variant="primary" className="min-h-11"><Link href="/board/new">Open a free board <ArrowRight size={15} aria-hidden="true" /></Link></Button>
        <Button asChild variant="secondary" className="min-h-11"><Link href="/templates">Browse templates</Link></Button>
      </PageIntro>
      <BoardSketch />
    </section>
    <section className="border-y border-[var(--line)] bg-[var(--surface-soft)]"><div className="site-container grid gap-9 py-14 sm:py-18 lg:grid-cols-[.72fr_1.28fr] lg:gap-16">
      <SectionHeading title="Simple tools, room to move." description="The board keeps the useful actions close and lets the canvas stay open." />
      <div className="divide-y divide-[var(--line)]">
        <article className="grid gap-3 py-5 sm:grid-cols-[44px_1fr] sm:gap-5"><div className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--primary)]"><Shapes size={18} aria-hidden="true" /></div><div><h2 className="font-semibold text-[var(--primary-strong)]">Draw and arrange</h2><p className="mt-1.5 text-sm leading-6 text-[var(--muted-ink)]">Use ink, text, sticky notes, and basic shapes. Move, resize, rotate, group, and reorder browser objects with local undo and redo.</p></div></article>
        <article className="grid gap-3 py-5 sm:grid-cols-[44px_1fr] sm:gap-5"><div className="grid h-10 w-10 place-items-center rounded-xl bg-[#fff4d5] text-[var(--primary)]"><PenLine size={18} aria-hidden="true" /></div><div><h2 className="font-semibold text-[var(--primary-strong)]">Write by hand</h2><p className="mt-1.5 text-sm leading-6 text-[var(--muted-ink)]">Use a mouse, stylus, or optional webcam Air Writing. Camera access is requested only when you start it, and frames are processed on your device.</p></div></article>
        <article className="grid gap-3 py-5 sm:grid-cols-[44px_1fr] sm:gap-5"><div className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--panel)] text-[var(--primary)]"><FileDown size={18} aria-hidden="true" /></div><div><h2 className="font-semibold text-[var(--primary-strong)]">Keep a portable board</h2><p className="mt-1.5 text-sm leading-6 text-[var(--muted-ink)]">Save locally and export a `.likhio` document that the current browser and Windows prototype can open. Hosted sync and collaboration are still being completed.</p></div></article>
      </div>
    </div></section>
    <section className="site-container flex flex-col gap-4 py-14 sm:flex-row sm:items-center sm:justify-between sm:py-16"><div><h2 className="text-2xl font-semibold tracking-[-.04em] text-[var(--primary-strong)]">Ready to sketch it out?</h2><p className="mt-2 text-sm text-[var(--muted-ink)]">A guest board opens in this browser without an account.</p></div><Button asChild variant="primary"><Link href="/board/new">Start a board <ArrowRight size={15} aria-hidden="true" /></Link></Button></section>
  </SiteMain>;
}

export function SolutionsPage() {
  return <SiteMain active="/solutions">
    <section className="site-container grid gap-10 py-14 sm:py-20 lg:grid-cols-[.9fr_1.1fr] lg:items-end lg:py-24"><PageIntro eyebrow="Ways to use Likhio" title="From loose thoughts to a shared direction." description="Give a brainstorm, lesson, or personal plan enough room to become clear. Start with a blank board or choose a practical layout." ><Button asChild variant="primary"><Link href="/board/new">Open a board <ArrowRight size={15} aria-hidden="true" /></Link></Button></PageIntro><div className="border-l-2 border-[var(--accent)] pl-5 sm:pl-7"><p className="max-w-[430px] text-lg leading-8 text-[var(--primary-strong)]">A flexible canvas works best when it meets you at the right part of the process: collecting, explaining, or organizing.</p><p className="mt-4 text-sm leading-6 text-[var(--muted-ink)]">Choose a path below and open the matching local board starter.</p></div></section>
    <section className="border-y border-[var(--line)] bg-[var(--surface-soft)]"><div className="site-container grid gap-px py-8 sm:grid-cols-2 sm:py-12 lg:grid-cols-3">
      <article className="bg-[var(--surface-soft)] py-5 pr-5 sm:py-7"><Lightbulb className="text-[var(--accent)]" size={22} aria-hidden="true" /><h2 className="mt-4 text-lg font-semibold text-[var(--primary-strong)]">Explore an idea</h2><p className="mt-2 text-sm leading-6 text-[var(--muted-ink)]">Collect open questions, connect related notes, and sketch the first shape of a plan.</p><Link className="mt-5 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[var(--primary)] hover:underline" href="/board/new?template=workshop">Open an idea workshop <ArrowRight size={14} aria-hidden="true" /></Link></article>
      <article className="border-t border-[var(--line)] bg-[var(--surface-soft)] py-5 sm:border-l sm:border-t-0 sm:px-5 sm:py-7"><GraduationCap className="text-[var(--accent)]" size={22} aria-hidden="true" /><h2 className="mt-4 text-lg font-semibold text-[var(--primary-strong)]">Explain a lesson</h2><p className="mt-2 text-sm leading-6 text-[var(--muted-ink)]">Arrange key points, diagrams, and questions on a single board that stays editable.</p><Link className="mt-5 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[var(--primary)] hover:underline" href="/board/new?template=lesson">Start lesson notes <ArrowRight size={14} aria-hidden="true" /></Link></article>
      <article className="border-t border-[var(--line)] bg-[var(--surface-soft)] py-5 sm:col-span-2 sm:border-t sm:py-7 lg:col-span-1 lg:border-l lg:border-t-0 lg:px-5"><Check className="text-[var(--accent)]" size={22} aria-hidden="true" /><h2 className="mt-4 text-lg font-semibold text-[var(--primary-strong)]">Plan the week</h2><p className="mt-2 text-sm leading-6 text-[var(--muted-ink)]">Lay out what is coming up, what is active, and what is finished.</p><Link className="mt-5 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[var(--primary)] hover:underline" href="/board/new?template=planning">Open weekly planning <ArrowRight size={14} aria-hidden="true" /></Link></article>
    </div></section>
    <section className="site-container py-14 sm:py-18"><div className="flex flex-col gap-4 rounded-[22px] border border-[var(--line)] bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-8"><div className="max-w-[620px]"><h2 className="text-xl font-semibold text-[var(--primary-strong)]">Working with a team?</h2><p className="mt-2 text-sm leading-6 text-[var(--muted-ink)]">Team workspace management is available when Supabase authentication is configured. Shared team boards and complete cloud permissions are still being built. Guest boards remain local and exportable.</p></div><Button asChild variant="secondary"><Link href="/help">See what works today <ArrowRight size={14} aria-hidden="true" /></Link></Button></div></section>
  </SiteMain>;
}

export function EducationPage() {
  return <SiteMain active="/education">
    <section className="site-container grid gap-9 py-14 sm:py-20 lg:grid-cols-[.95fr_1.05fr] lg:items-center lg:py-24"><PageIntro eyebrow="For educators and learners" title="Make the explanation visible." description="Build a lesson around the question, draw the connections, and leave room for the next thought. The lesson starter works on a local browser board." ><Button asChild variant="primary"><Link href="/board/new?template=lesson">Start lesson notes <ArrowRight size={15} aria-hidden="true" /></Link></Button><Button asChild variant="secondary"><Link href="/help">Read the help center</Link></Button></PageIntro><div className="relative overflow-hidden rounded-[24px] border border-[var(--line)] bg-[#f4faf9] p-5 sm:p-8"><div className="absolute inset-0 bg-[radial-gradient(#b9d4d1_0.75px,transparent_0.75px)] bg-[size:22px_22px] opacity-60" /><div className="relative grid gap-3 sm:grid-cols-[1fr_36px_1fr] sm:items-center"><div className="rotate-[-2deg] border border-[#e7dcc0] bg-[#fff4d5] p-4 shadow-sm"><p className="text-[10px] font-semibold text-[var(--quiet-ink)]">TODAY’S QUESTION</p><p className="mt-3 text-sm font-medium leading-6 text-[var(--primary-strong)]">What changes when we add one more step?</p></div><div className="hidden place-items-center text-[var(--accent)] sm:grid"><ArrowRight size={20} aria-hidden="true" /></div><div className="rotate-[2deg] border border-[#d1e5e2] bg-[#e7f3f1] p-4 shadow-sm"><p className="text-[10px] font-semibold text-[var(--quiet-ink)]">DRAW IT OUT</p><p className="mt-3 text-sm font-medium leading-6 text-[var(--primary-strong)]">Add a sketch, labels, and a note to revisit.</p></div></div><p className="relative mt-5 text-xs leading-5 text-[var(--muted-ink)]">Illustration only · no classroom session is created</p></div></section>
    <section className="border-y border-[var(--line)] bg-[var(--surface-soft)]"><div className="site-container grid gap-8 py-12 sm:py-16 md:grid-cols-3">
      <div><h2 className="text-base font-semibold text-[var(--primary-strong)]">Start with the prompt</h2><p className="mt-2 text-sm leading-6 text-[var(--muted-ink)]">Put the lesson question in a note and give the class a visible place to begin.</p></div>
      <div><h2 className="text-base font-semibold text-[var(--primary-strong)]">Draw the connection</h2><p className="mt-2 text-sm leading-6 text-[var(--muted-ink)]">Use ink and shapes to show how ideas relate while keeping text editable.</p></div>
      <div><h2 className="text-base font-semibold text-[var(--primary-strong)]">Keep a local copy</h2><p className="mt-2 text-sm leading-6 text-[var(--muted-ink)]">Save the browser board and export a `.likhio` file for the Windows prototype.</p></div>
    </div></section>
    <section className="site-container py-12"><p className="max-w-[720px] text-xs leading-5 text-[var(--quiet-ink)]">The browser has a live classroom flow, but it requires a configured LiveKit service and hosted access has not been verified. Recording, camera overlays, and school account management are not available yet.</p></section>
  </SiteMain>;
}

const templates = [
  { id: "workshop", title: "Idea workshop", text: "A question, a testable idea, and space for risks and follow-up.", tone: "bg-[#fff4d5]", action: "Start an idea workshop" },
  { id: "planning", title: "Weekly planning", text: "Three calm columns for this week, work in progress, and done.", tone: "bg-[#e7f3f1]", action: "Start weekly planning" },
  { id: "lesson", title: "Lesson notes", text: "A question-led layout for key points, observations, and next steps.", tone: "bg-[#f0ebf8]", action: "Start lesson notes" },
];

export function TemplatesPage() {
  return <SiteMain active="/templates">
    <section className="site-container py-14 sm:py-20"><PageIntro eyebrow="Templates" title="A little structure for the blank page." description="Choose one of the three working board starters. Each opens an editable local board; save or export it when you are ready." ><Button asChild variant="secondary"><Link href="/board/new">Start with a blank board <ArrowRight size={15} aria-hidden="true" /></Link></Button></PageIntro>
      <div className="mt-10 grid gap-4 md:grid-cols-3">
        {templates.map((item) => <article key={item.id} className="flex min-h-[270px] flex-col rounded-[20px] border border-[var(--line)] bg-white p-4 sm:p-5">
          <div className={`relative min-h-[122px] overflow-hidden rounded-xl border border-[var(--line)] ${item.tone}`}><div className="absolute left-[12%] top-[18%] h-12 w-[38%] rotate-[-3deg] border border-white/80 bg-white/70 p-2 text-[10px] font-medium text-[var(--primary)]">{item.title}</div><div className="absolute bottom-[16%] right-[10%] h-10 w-[31%] rotate-[3deg] border border-white/80 bg-white/70 p-2 text-[9px] text-[var(--muted-ink)]">A note to develop</div><svg className="absolute inset-0 h-full w-full" viewBox="0 0 300 122" fill="none" aria-hidden="true"><path d="M126 49 C161 27 183 84 217 62" stroke="#269C93" strokeWidth="2" strokeLinecap="round" /></svg></div>
          <h2 className="mt-4 text-lg font-semibold text-[var(--primary-strong)]">{item.title}</h2><p className="mt-2 flex-1 text-sm leading-6 text-[var(--muted-ink)]">{item.text}</p><Link href={`/board/new?template=${item.id}`} className="mt-4 inline-flex min-h-10 items-center gap-2 self-start text-sm font-semibold text-[var(--primary)] hover:underline">{item.action}<ArrowRight size={14} aria-hidden="true" /></Link>
        </article>)}
      </div>
    </section>
  </SiteMain>;
}

export function PricingPage() {
  return <SiteMain active="/pricing">
    <section className="site-container grid gap-10 py-14 sm:py-20 lg:grid-cols-[1fr_.9fr] lg:items-center lg:py-24"><PageIntro eyebrow="Pricing" title="Use the board for free while we build the rest." description="Paid plans are not available yet. There is no checkout or subscription purchase on this site." ><Button asChild variant="primary"><Link href="/board/new">Open a free local board <ArrowRight size={15} aria-hidden="true" /></Link></Button></PageIntro><aside className="rounded-[22px] border border-[var(--line)] bg-[var(--surface-soft)] p-5 sm:p-7"><p className="inline-flex items-center gap-2 text-xs font-bold text-[var(--accent)]"><LockKeyhole size={15} aria-hidden="true" />Plans not on sale</p><h2 className="mt-4 text-xl font-semibold text-[var(--primary-strong)]">What you can use today</h2><ul className="mt-5 grid gap-3 text-sm text-[var(--muted-ink)]"><li className="flex gap-2"><Check className="mt-0.5 shrink-0 text-[var(--accent)]" size={16} aria-hidden="true" />Guest boards saved in this browser</li><li className="flex gap-2"><Check className="mt-0.5 shrink-0 text-[var(--accent)]" size={16} aria-hidden="true" />Local drawing, notes, shapes, undo, and export</li><li className="flex gap-2"><Check className="mt-0.5 shrink-0 text-[var(--accent)]" size={16} aria-hidden="true" />Optional local Air Writing after camera permission</li></ul><p className="mt-5 border-t border-[var(--line)] pt-4 text-xs leading-5 text-[var(--quiet-ink)]">Cloud storage, team collaboration, subscriptions, and payment processing are still in development.</p></aside></section>
  </SiteMain>;
}

export function DownloadPage() {
  return <SiteMain active="/download">
    <section className="site-container py-14 sm:py-20 lg:py-24"><PageIntro eyebrow="Windows app" title="A desktop build exists. Public downloads are not ready." description="The current Windows installer is an unsigned prototype used for local testing. It has not passed commercial licensing, signing, or full release-device review, so there is no public download link here." ><Button asChild variant="primary"><Link href="/workspace">Use Likhio in your browser <ArrowRight size={15} aria-hidden="true" /></Link></Button></PageIntro>
      <div role="status" className="mt-10 max-w-[700px] rounded-[20px] border border-[#e8d9b4] bg-[#fff9e9] p-5 sm:p-7"><div className="flex items-start gap-3"><Download className="mt-0.5 shrink-0 text-[#8e6b28]" size={19} aria-hidden="true" /><div><h2 className="font-semibold text-[var(--primary-strong)]">Windows installer — unavailable for public download</h2><p className="mt-2 text-sm leading-6 text-[var(--muted-ink)]">A local test build is present in the development repository. The app bundles Python, Qt, OpenCV, MediaPipe, model files, and fonts. It is unsigned and has not been reviewed for commercial distribution.</p></div></div></div>
      <div className="mt-8 grid gap-5 border-t border-[var(--line)] pt-6 sm:grid-cols-2"><div><h2 className="font-semibold text-[var(--primary-strong)]">Use the browser app</h2><p className="mt-2 text-sm leading-6 text-[var(--muted-ink)]">Open a guest board without installing Python, OpenCV, or MediaPipe on your device.</p></div><div><h2 className="font-semibold text-[var(--primary-strong)]">Desktop and web files</h2><p className="mt-2 text-sm leading-6 text-[var(--muted-ink)]">The current apps can import and export `.likhio` documents locally. Shared account login and automatic cloud sync are not available yet.</p></div></div>
    </section>
  </SiteMain>;
}

export function AboutPage() {
  return <SiteMain active="/about">
    <section className="site-container grid gap-10 py-14 sm:py-20 lg:grid-cols-[.85fr_1.15fr] lg:py-24"><PageIntro eyebrow="About Likhio" title="A calm canvas for a thought in motion." description="Likhio is being built around a simple habit: put an idea down, make its shape visible, then keep working with it." ><Button asChild variant="primary"><Link href="/board/new">Try a board <ArrowRight size={15} aria-hidden="true" /></Link></Button></PageIntro><div className="border-y border-[var(--line)] py-5 sm:py-7"><p className="max-w-[600px] text-lg leading-8 text-[var(--primary-strong)]">The product brings handwriting, notes, and diagrams into one editable workspace, with optional webcam Air Writing that processes camera frames locally.</p><div className="mt-6 grid gap-5 border-t border-[var(--line)] pt-5 sm:grid-cols-2"><div><h2 className="text-sm font-semibold text-[var(--primary-strong)]">Local by default</h2><p className="mt-2 text-sm leading-6 text-[var(--muted-ink)]">Guest boards stay in this browser until you export them.</p></div><div><h2 className="text-sm font-semibold text-[var(--primary-strong)]">Built in the open</h2><p className="mt-2 text-sm leading-6 text-[var(--muted-ink)]">The current software remains a prototype while the team completes hosted services and release reviews.</p></div></div></div></section>
  </SiteMain>;
}

export function ContactPage() {
  return <SiteMain active="/contact">
    <section className="site-container py-14 sm:py-20 lg:py-24"><PageIntro eyebrow="Contact" title="We’re preparing a support channel." description="Likhio does not yet have a configured customer-support inbox or sales contact form. We’ll publish those details after the support service is ready." ><Button asChild variant="secondary"><Link href="/help">Visit the help center <CircleHelp size={15} aria-hidden="true" /></Link></Button></PageIntro>
      <div className="mt-10 grid max-w-[840px] gap-5 border-t border-[var(--line)] pt-6 sm:grid-cols-2"><div><h2 className="font-semibold text-[var(--primary-strong)]">Account help</h2><p className="mt-2 text-sm leading-6 text-[var(--muted-ink)]">Account recovery is available from the sign-in screen when cloud authentication is configured.</p><Link href="/auth/forgot-password" className="mt-3 inline-flex min-h-9 items-center text-sm font-semibold text-[var(--primary)] hover:underline">Open password recovery <ArrowRight size={14} className="ml-2" aria-hidden="true" /></Link></div><div><h2 className="font-semibold text-[var(--primary-strong)]">Product updates</h2><p className="mt-2 text-sm leading-6 text-[var(--muted-ink)]">A customer mailing list and public support process are not configured yet.</p></div></div>
    </section>
  </SiteMain>;
}

const questions = [
  { q: "Can I try a board without an account?", a: "Yes. Open the workspace or start a board to use a temporary local board in this browser. Export a `.likhio` file to move a copy to another device." },
  { q: "Where are guest boards stored?", a: "Guest boards are saved in this browser on this device. Clearing browser storage can remove them, so export important work regularly." },
  { q: "Does Air Writing upload video?", a: "No. The browser requests camera access only after you start Air Writing. Frames are processed locally and are not uploaded by default." },
  { q: "Can I open a browser board in the Windows app?", a: "The browser and Windows prototype can import and export the shared `.likhio` file. Automatic account sync between them is still in development." },
  { q: "Can I buy a plan or invite my team?", a: "Paid subscriptions are not available yet. Signed-in workspace managers can create one-use team invitation links and share them privately; automatic email delivery and complete cloud-sharing controls are not available." },
  { q: "Where can I get the Windows installer?", a: "The existing installer is an unsigned local prototype. It is not published for public download while signing, licensing, and release checks remain open." },
];

export function HelpPage() {
  return <SiteMain active="/help">
    <section className="site-container py-14 sm:py-20 lg:py-24"><PageIntro eyebrow="Help center" title="Clear answers for getting started." description="Find out what works today, where your boards are saved, and what is still being built." ><Button asChild variant="primary"><Link href="/board/new">Open a board <ArrowRight size={15} aria-hidden="true" /></Link></Button></PageIntro>
      <div className="mt-10 max-w-[820px] border-t border-[var(--line)]">{questions.map((item) => <details key={item.q} className="group border-b border-[var(--line)] py-4"><summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-left text-sm font-semibold text-[var(--primary-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] [&::-webkit-details-marker]:hidden">{item.q}<span aria-hidden="true" className="text-xl font-normal text-[var(--accent)] group-open:rotate-45">+</span></summary><p className="max-w-[700px] pb-2 pr-8 text-sm leading-6 text-[var(--muted-ink)]">{item.a}</p></details>)}</div>
      <div className="mt-8 flex items-start gap-3 rounded-xl bg-[var(--surface-soft)] p-4 text-sm leading-6 text-[var(--muted-ink)]"><UsersRound className="mt-0.5 shrink-0 text-[var(--accent)]" size={17} aria-hidden="true" /><p>Workspace management and browser classroom controls are available in limited form. Cloud access depends on Supabase; live rooms depend on a configured LiveKit service. Hosted access has not been verified. <Link className="font-semibold text-[var(--primary)] underline" href="/contact">Contact options</Link> will be added when a support channel is configured.</p></div>
    </section>
  </SiteMain>;
}
