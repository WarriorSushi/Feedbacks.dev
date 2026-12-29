'use client'

import * as React from 'react'
import Link from 'next/link'
import { Menu } from 'lucide-react'

const links = [
  ['#scroll-flowchart', 'How it works'],
  ['#features', 'Features'],
  ['#capabilities', 'Capabilities'],
  ['#install', 'Remote MCP'],
  ['#pricing-calculator', 'Calculator'],
  ['#pricing', 'Pricing'],
  ['/early-access', 'Join the Early Adopter Programme'],
  ['/docs', 'Docs'],
] as const

export function LandingMobileMenu() {
  const detailsRef = React.useRef<HTMLDetailsElement>(null)
  const close = () => detailsRef.current?.removeAttribute('open')

  return (
    <details ref={detailsRef} className="relative lg:hidden">
      <summary className="inline-flex h-8 w-8 cursor-pointer list-none items-center justify-center border border-border bg-background text-xs font-mono font-semibold hover:bg-flamingo hover:text-ink sm:w-auto sm:px-2.5">
        <Menu className="h-4 w-4 sm:hidden" />
        <span className="sr-only sm:not-sr-only">MENU</span>
      </summary>
      <nav
        className="absolute right-0 top-10 z-50 grid min-w-52 border-[1.2px] border-ink bg-paper p-1 shadow-[4px_4px_0_#1E1E1E] dark:border-border dark:bg-card"
        aria-label="Mobile navigation"
      >
        {links.map(([href, label]) => (
          <Link
            key={href}
            onClick={close}
            className="flex min-h-10 items-center px-3 font-mono text-xs font-medium text-foreground hover:bg-flamingo hover:text-ink"
            href={href}
            prefetch={href === '/docs' ? false : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
    </details>
  )
}
