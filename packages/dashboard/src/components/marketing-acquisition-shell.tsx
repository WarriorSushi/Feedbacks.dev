import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowRight, Github } from 'lucide-react'
import { BrandWordmark } from '@/components/brand-wordmark'
import { Button } from '@/components/ui/button'
import { ThemeToggle } from '@/components/theme-toggle'
import { PrivacyChoicesButton } from '@/components/privacy-choices-button'
import { publicEnv } from '@/lib/public-env'

const authOrigin = publicEnv.NEXT_PUBLIC_APP_ORIGIN
const authHref = `${authOrigin}/auth?mode=signup`
const signInHref = `${authOrigin}/auth?mode=signin`

export function MarketingAcquisitionShell({ children }: { children: ReactNode }) {
  return (
    <div className="marketing-shell min-h-screen bg-surface-canvas text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:border focus:border-border focus:bg-card focus:px-4 focus:py-2.5 focus:font-mono focus:text-xs focus:font-semibold focus:text-foreground focus:shadow-[var(--shadow-float)]"
      >
        Skip to main content
      </a>
      <header className="landing-header sticky top-0 z-50 border-b">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3.5 sm:gap-4 sm:px-6">
          <Link href="/" aria-label="feedbacks.dev home" className="shrink-0 font-semibold transition-opacity hover:opacity-80">
            <BrandWordmark className="text-base sm:text-lg" textClassName="inline" priority />
          </Link>
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Acquisition pages">
            <Button asChild variant="ghost" size="sm"><Link href="/feedback-widget">Feedback widget</Link></Button>
            <Button asChild variant="ghost" size="sm"><Link href="/boards">Boards</Link></Button>
            <Button asChild variant="ghost" size="sm"><Link href="/pricing">Pricing</Link></Button>
            <Button asChild variant="ghost" size="sm"><Link href="/docs" prefetch={false}>Docs</Link></Button>
          </nav>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="hidden sm:block">
              <ThemeToggle landing />
            </div>
            <details className="relative lg:hidden">
              <summary className="inline-flex min-h-10 cursor-pointer list-none items-center px-2.5 py-2 text-sm font-medium hover:bg-accent sm:min-h-11 sm:px-3">Menu</summary>
              <nav className="absolute right-0 top-12 z-50 grid min-w-56 gap-1 border border-border bg-popover p-2 shadow-[var(--shadow-float)]" aria-label="Mobile acquisition pages">
                <Link className="flex min-h-11 items-center px-3 py-2 text-sm hover:bg-accent" href="/feedback-widget">Feedback widget</Link>
                <Link className="flex min-h-11 items-center px-3 py-2 text-sm hover:bg-accent" href="/boards">Boards</Link>
                <Link className="flex min-h-11 items-center px-3 py-2 text-sm hover:bg-accent" href="/pricing">Pricing</Link>
                <Link className="flex min-h-11 items-center px-3 py-2 text-sm hover:bg-accent" href="/canny-alternative">vs Canny</Link>
                <Link className="flex min-h-11 items-center px-3 py-2 text-sm hover:bg-accent" href="/featurebase-alternative">vs Featurebase</Link>
                <Link className="flex min-h-11 items-center px-3 py-2 text-sm hover:bg-accent" href="/userjot-alternative">vs UserJot</Link>
                <Link className="flex min-h-11 items-center px-3 py-2 text-sm hover:bg-accent" href="/early-access">Early Adopter (12mo Pro)</Link>
                <Link className="flex min-h-11 items-center px-3 py-2 text-sm hover:bg-accent" href="/docs" prefetch={false}>Docs</Link>
                <Link className="flex min-h-11 items-center px-3 py-2 text-sm hover:bg-accent" href={signInHref}>Sign in</Link>
                <div className="mt-1 flex items-center justify-between border-t border-border px-3 pb-1 pt-2 sm:hidden">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Theme</span>
                  <ThemeToggle landing />
                </div>
              </nav>
            </details>
            <Button asChild variant="ghost" size="sm" className="hidden lg:inline-flex"><Link href={signInHref}>Sign in</Link></Button>
            <Button asChild size="sm" className="min-h-10 shrink-0 gap-1.5 whitespace-nowrap px-3 sm:min-h-9"><Link href={authHref}>Start free <ArrowRight className="hidden h-3.5 w-3.5 sm:block" /></Link></Button>
          </div>
        </div>
      </header>

      <main id="main-content">{children}</main>

      <footer className="border-t px-5 py-8 sm:px-6">
        <div className="mx-auto grid max-w-7xl gap-6 md:grid-cols-[1fr_auto_1fr] md:items-center">
          <BrandWordmark className="text-sm font-semibold" markClassName="h-5 w-5" />
          <nav className="flex flex-wrap gap-x-5 gap-y-2 font-mono text-xs text-muted-foreground" aria-label="Footer">
            <Link href="/feedback-widget" className="hover:text-foreground">Widget</Link>
            <Link href="/feedback-widget/nextjs" className="hover:text-foreground">Next.js</Link>
            <Link href="/boards" className="hover:text-foreground">Boards</Link>
            <Link href="/pricing" className="hover:text-foreground">Pricing</Link>
            <Link href="/canny-alternative" className="hover:text-foreground">vs Canny</Link>
            <Link href="/featurebase-alternative" className="hover:text-foreground">vs Featurebase</Link>
            <Link href="/userjot-alternative" className="hover:text-foreground">vs UserJot</Link>
            <Link href="/early-access" className="hover:text-foreground">Early Adopter</Link>
            <Link href="/docs" prefetch={false} className="hover:text-foreground">Docs</Link>
            <Link href="/docs/api/mcp" prefetch={false} className="hover:text-foreground">Remote MCP</Link>
            <Link href="/llms.txt" className="hover:text-foreground">llms.txt</Link>
            <Link href="/pricing.md" className="hover:text-foreground">pricing.md</Link>
            <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
            <PrivacyChoicesButton />
            <Link href="/terms" className="hover:text-foreground">Terms</Link>
          </nav>
          <a href="https://github.com/WarriorSushi/Feedbacks.dev" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground md:justify-self-end"><Github className="h-4 w-4" /> Source available</a>
        </div>
      </footer>
    </div>
  )
}

export function MarketingCodeBlock({ label, code }: { label: string; code: string }) {
  return (
    <div className="v3-os-window w-full max-w-full overflow-hidden">
      <div className="v3-os-titlebar gap-2">
        <span className="truncate">{label}</span>
        <span className="hidden shrink-0 text-paper/75 sm:inline">copy from your Install tab</span>
      </div>
      <pre className="overflow-x-auto bg-surface-code p-5 text-[13px] leading-6 text-surface-code-foreground"><code>{code}</code></pre>
    </div>
  )
}

export function MarketingFinalCta({
  title,
  body,
  secondaryHref = '/docs/quickstart',
  secondaryLabel = 'Read the quickstart',
}: {
  title: string
  body: string
  secondaryHref?: string
  secondaryLabel?: string
}) {
  return (
    <section className="landing-section landing-section-aurora border-t px-5 py-20 sm:px-6 sm:py-24">
      <div className="mx-auto max-w-4xl text-center">
        <h2 className="text-3xl font-semibold tracking-[-0.04em] sm:text-5xl">{title}</h2>
        <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-muted-foreground">{body}</p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button asChild size="lg" className="h-12 w-full gap-2 px-7 sm:w-auto"><Link href={authHref}>Create a free project <ArrowRight className="h-4 w-4" /></Link></Button>
          <Button asChild size="lg" variant="outline" className="h-12 w-full px-7 sm:w-auto"><Link href={secondaryHref} prefetch={false}>{secondaryLabel}</Link></Button>
        </div>
      </div>
    </section>
  )
}
