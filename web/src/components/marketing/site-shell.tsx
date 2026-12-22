import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Button } from "@/components/ui/button";

const primaryLinks = [
  { href: "/features", label: "Features" },
  { href: "/solutions", label: "Solutions" },
  { href: "/education", label: "Education" },
  { href: "/templates", label: "Templates" },
  { href: "/pricing", label: "Pricing" },
];

const footerGroups = [
  { title: "Product", links: [{ href: "/features", label: "Features" }, { href: "/templates", label: "Templates" }, { href: "/pricing", label: "Pricing" }, { href: "/download", label: "Windows app" }] },
  { title: "Explore", links: [{ href: "/solutions", label: "Solutions" }, { href: "/education", label: "For education" }, { href: "/about", label: "About Likhio" }, { href: "/help", label: "Help center" }] },
  { title: "Your Likhio", links: [{ href: "/board/new", label: "Start a board" }, { href: "/workspace", label: "Workspace" }, { href: "/account", label: "Account settings" }, { href: "/contact", label: "Contact" }] },
];

export function MarketingSite({ children, active }: { children: ReactNode; active?: string }) {
  return <div className="min-h-dvh bg-white text-[var(--ink)]">
    <a href="#site-main" className="skip-link">Skip to content</a>
    <MarketingHeader active={active} />
    {children}
    <MarketingFooter />
  </div>;
}

export function MarketingHeader({ active }: { active?: string }) {
  return <header className="site-container relative z-30 flex min-h-[72px] items-center justify-between gap-4 border-b border-[var(--line)]/70">
    <BrandLogo />
    <nav aria-label="Main navigation" className="hidden items-center gap-5 text-[12px] font-semibold text-[var(--muted-ink)] xl:flex">
      {primaryLinks.map((item) => <Link key={item.href} href={item.href} aria-current={active === item.href ? "page" : undefined} className={`rounded-md py-2 transition-colors hover:text-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${active === item.href ? "text-[var(--primary)]" : ""}`}>{item.label}</Link>)}
      <Link href="/download" aria-current={active === "/download" ? "page" : undefined} className="rounded-md py-2 font-semibold text-[var(--muted-ink)] transition-colors hover:text-[var(--primary)]">Download</Link>
    </nav>
    <div className="flex shrink-0 items-center gap-2 sm:gap-3">
      <Button asChild variant="ghost" size="small" className="hidden lg:inline-flex"><Link href="/auth/sign-in">Sign in</Link></Button>
      <Button asChild variant="primary" size="small" className="max-[420px]:hidden"><Link href="/board/new">Start a board <ArrowRight size={15} aria-hidden="true" /></Link></Button>
      <details className="relative xl:hidden">
        <summary aria-label="Open site navigation" className="grid h-10 w-10 list-none place-items-center rounded-xl border border-[var(--line)] text-[var(--primary)] hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">
          <span aria-hidden="true" className="flex flex-col gap-[4px]"><span className="h-[1.5px] w-[17px] bg-current" /><span className="h-[1.5px] w-[17px] bg-current" /><span className="h-[1.5px] w-[17px] bg-current" /></span>
        </summary>
        <nav aria-label="Mobile navigation" className="panel-float absolute right-0 top-12 grid max-h-[calc(100dvh-76px)] w-56 gap-1 overflow-y-auto rounded-2xl border border-[var(--line)] bg-white p-2 text-sm font-semibold">
          {[...primaryLinks, { href: "/download", label: "Download" }, { href: "/help", label: "Help center" }, { href: "/workspace", label: "Workspace" }, { href: "/auth/sign-in", label: "Sign in" }].map((item) => <Link key={item.href} href={item.href} className="rounded-xl px-3 py-2.5 hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{item.label}</Link>)}
          <Link href="/board/new" className="rounded-xl px-3 py-2.5 text-[var(--primary)] hover:bg-[var(--accent-soft)]">Start a board</Link>
        </nav>
      </details>
    </div>
  </header>;
}

export function MarketingFooter() {
  return <footer className="border-t border-[var(--line)] bg-[var(--surface-soft)]">
    <div className="site-container grid gap-9 py-10 sm:py-12 lg:grid-cols-[1.1fr_2fr] lg:gap-14">
      <div className="max-w-[330px]"><BrandLogo compact /><p className="mt-4 text-sm leading-6 text-[var(--muted-ink)]">A quieter place to sketch, write, and shape an idea. Start locally in the browser.</p><p className="mt-4 text-xs text-[var(--quiet-ink)]">Write freely. Create effortlessly.</p></div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3">
        {footerGroups.map((group) => <nav key={group.title} aria-label={`${group.title} links`}><h2 className="text-xs font-bold text-[var(--primary-strong)]">{group.title}</h2><ul className="mt-3 grid gap-2.5">{group.links.map((item) => <li key={item.href}><Link href={item.href} className="text-xs font-medium text-[var(--muted-ink)] hover:text-[var(--primary)] hover:underline">{item.label}</Link></li>)}</ul></nav>)}
      </div>
    </div>
    <div className="border-t border-[var(--line)]"><div className="site-container flex flex-col gap-2 py-4 text-[11px] text-[var(--quiet-ink)] sm:flex-row sm:items-center sm:justify-between"><span>© {new Date().getFullYear()} Likhio</span><span>Some cloud and business services are still in development.</span></div></div>
  </footer>;
}

export function PageIntro({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children?: ReactNode }) {
  return <div className="max-w-[760px]">
    <p className="text-sm font-semibold text-[var(--accent)]">{eyebrow}</p>
    <h1 className="page-heading mt-3 text-[clamp(2.5rem,6vw,4.6rem)] font-semibold leading-[1.04] tracking-[-0.065em] text-[var(--primary-strong)]">{title}</h1>
    <p className="mt-5 max-w-[610px] text-base leading-7 text-[var(--muted-ink)] sm:text-lg sm:leading-8">{description}</p>
    {children && <div className="mt-7 flex flex-wrap gap-3">{children}</div>}
  </div>;
}

export function SectionHeading({ title, description }: { title: string; description?: string }) {
  return <div className="max-w-[680px]"><h2 className="text-2xl font-semibold leading-tight tracking-[-0.045em] text-[var(--primary-strong)] sm:text-3xl">{title}</h2>{description && <p className="mt-3 text-sm leading-6 text-[var(--muted-ink)] sm:text-base sm:leading-7">{description}</p>}</div>;
}
