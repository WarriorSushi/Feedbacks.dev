'use client'

import * as React from 'react'
import { FeedbacksMascot } from '@/components/feedbacks-mascot'

const STORAGE_KEY = 'fb_retro_preloader_seen_v1'
const PROGRESS_STEPS = [3, 17, 44, 76, 94, 100] as const

export function LandingRetroPreloader() {
  const [visible, setVisible] = React.useState(false)
  const [exiting, setExiting] = React.useState(false)
  const [progress, setProgress] = React.useState<number>(3)

  React.useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    try {
      if (window.sessionStorage.getItem(STORAGE_KEY) === '1') return
      window.sessionStorage.setItem(STORAGE_KEY, '1')
    } catch {
      // Proceed even if sessionStorage is unavailable.
    }

    setVisible(true)
    const timers: number[] = []
    PROGRESS_STEPS.forEach((value, index) => {
      timers.push(
        window.setTimeout(() => {
          setProgress(value)
        }, index * 105),
      )
    })

    timers.push(
      window.setTimeout(() => {
        setExiting(true)
      }, 690),
    )

    timers.push(
      window.setTimeout(() => {
        setVisible(false)
      }, 900),
    )

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer))
    }
  }, [])

  if (!visible) return null

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading feedbacks.dev"
      className={`v3-hero-wash fixed inset-0 z-[80] flex items-center justify-center px-4 transition-opacity duration-200 ${
        exiting ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div className="relative z-10 w-full max-w-[320px] border border-[#1E1E1E] bg-[#DEDEDE] text-[#1E1E1E] shadow-[4px_4px_0_#1E1E1E]">
        <div className="flex items-center justify-between border-b border-[#1E1E1E] bg-[#1E1E1E] px-2.5 py-1.5 font-pixel text-[11px] tracking-[0.04em] text-[#FEFEFE]">
          <span>feedbacks.dev 2.3</span>
          <span className="h-2 w-2 bg-[#F386A1]" aria-hidden="true" />
        </div>
        <div className="space-y-3 px-3.5 py-3.5 font-mono text-[12px] leading-snug text-[#1E1E1E]">
          <div className="flex items-center gap-3">
            <FeedbacksMascot
              mood={progress >= 94 ? 'success' : 'loading'}
              showHands={false}
              size={40}
            />
            <div>
              <p className="font-bold">{progress >= 94 ? 'Ready!' : 'Loading ...'}</p>
              <p className="text-[11px] text-[#1E1E1E]/80">Flight-Recorder, Signals, MCP</p>
            </div>
          </div>
          <div className="relative h-5 w-full border border-[#1E1E1E] bg-[#FEFEFE] p-0.5">
            <div
              className="h-full bg-[#F386A1] transition-[width] duration-100 ease-linear"
              style={{ width: `${progress}%` }}
            />
            <span className="absolute inset-y-0 left-1.5 flex items-center font-mono text-[11px] font-bold tabular-nums text-[#1E1E1E]">
              {progress}%
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
