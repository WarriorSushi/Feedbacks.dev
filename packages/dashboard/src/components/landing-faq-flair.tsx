'use client'

import * as React from 'react'
import Link from 'next/link'

const BOT_FRAMES = [
  {
    antenna: '    .  *  .    ',
    face: '  [  ^ _ ^  ]  ',
    wave: '~~==++##++==~~',
    mood: 'READY TO ANSWER',
  },
  {
    antenna: '   * . | . *   ',
    face: '  [  ^ _ ~  ]  ',
    wave: '~==++####++==~',
    mood: 'READING DOCS...',
  },
  {
    antenna: '    .  |  .    ',
    face: '  [  o _ o  ]  ',
    wave: '==++##**##++==',
    mood: 'ZERO FLUFF MODE',
  },
  {
    antenna: '  *  . * .  *  ',
    face: '  [  ^ _ ^  ]  ',
    wave: '++##**@@**##++',
    mood: 'MCP CONNECTED ✓',
  },
] as const

const DEV_TIPS = [
  'Shadow DOM widget: cannot break your site CSS.',
  'Bearer tokens & JWTs scrubbed in-browser before send.',
  'Works on React, Next.js, Vue, Astro, HTML, RN & Flutter.',
  'Flat $19/mo whether you have 10 or 100,000 customers.',
] as const

export function LandingFaqFlair() {
  const [tick, setTick] = React.useState(0)
  const [inView, setInView] = React.useState(false)
  const containerRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    const el = containerRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        setInView(entries[0]?.isIntersecting ?? false)
      },
      { threshold: 0.05 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  React.useEffect(() => {
    if (!inView) return
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return
    }
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setTick((prev) => (prev + 1) % 16)
      }
    }, 850)
    return () => window.clearInterval(id)
  }, [inView])

  const frame = BOT_FRAMES[tick % BOT_FRAMES.length]
  const tip = DEV_TIPS[Math.floor(tick / 4) % DEV_TIPS.length]

  return (
    <aside
      ref={containerRef}
      aria-label="Developer quick facts"
      className="flex flex-col justify-between border-[1.5px] border-border bg-[#14161C] p-5 text-[#EAE8DF] shadow-[0_16px_38px_-16px_rgba(26,26,26,0.34)]"
    >
      <div>
        <div className="flex items-center justify-between gap-2 border-b border-[#FAF9F5]/12 pb-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em]">
          <span className="inline-flex items-center gap-1.5 text-[#F386A1]">
            <span className="h-2 w-2 rounded-full bg-[#34D399]" aria-hidden="true" />
            faq-bot.sh
          </span>
          <span className="text-[#9BA1AE]">{frame.mood}</span>
        </div>

        <pre
          aria-hidden="true"
          className="mt-4 overflow-x-auto border border-[#FAF9F5]/12 bg-[#0D0F14] px-3 py-4 text-center font-mono text-[12px] leading-[1.35] text-[#EAE8DF]"
        >
          <span className="text-[#F386A1]">{frame.antenna}</span>
          {'\n'}
          {'   .-----------.   \n'}
          {'  | '}
          <span className="font-bold text-[#34D399]">{frame.face.trim()}</span>
          {' |  \n'}
          {'  |  =========  |  \n'}
          {'   \'-----------\'   \n'}
          <span className="text-[#60A5FA]">{frame.wave}</span>
        </pre>

        <div className="mt-4 border border-[#FAF9F5]/12 bg-[#1A1D25] px-3.5 py-2.5 font-mono text-[11px] leading-relaxed">
          <span className="font-bold text-[#34D399]">$ tip:</span>{' '}
          <span className="text-[#D4D2C9]">{tip}</span>
        </div>
      </div>

      <div className="mt-5 space-y-2 border-t border-[#FAF9F5]/12 pt-4 font-mono text-[11px]">
        <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#9BA1AE]">
          Machine &amp; human docs
        </p>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/docs"
            prefetch={false}
            className="border border-[#FAF9F5]/18 bg-[#1B1E26] px-2.5 py-1 text-[#EAE8DF] transition-colors hover:border-[#F386A1] hover:text-[#F386A1]"
          >
            /docs
          </Link>
          <Link
            href="/pricing.md"
            prefetch={false}
            className="border border-[#FAF9F5]/18 bg-[#1B1E26] px-2.5 py-1 text-[#EAE8DF] transition-colors hover:border-[#34D399] hover:text-[#34D399]"
          >
            /pricing.md
          </Link>
          <Link
            href="/llms.txt"
            prefetch={false}
            className="border border-[#FAF9F5]/18 bg-[#1B1E26] px-2.5 py-1 text-[#EAE8DF] transition-colors hover:border-[#60A5FA] hover:text-[#60A5FA]"
          >
            /llms.txt
          </Link>
        </div>
      </div>
    </aside>
  )
}
