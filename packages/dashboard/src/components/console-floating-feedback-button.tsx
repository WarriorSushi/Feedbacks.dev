'use client'

import * as React from 'react'
import { ChevronsUpDown } from 'lucide-react'

/**
 * TypeSafe Console signature floating Lapis Blue feedback button (#346BCB).
 * Triggers the dogfood feedbacks.dev widget from any console route.
 */
export function ConsoleFloatingFeedbackButton() {
  const openFeedbackWidget = () => {
    const trigger = document.getElementById('feedbacks-dev-account-feedback')
    if (trigger) {
      trigger.click()
      return
    }
    const api = (window as Window & { Feedbacks?: { open?: () => void } }).Feedbacks
    if (typeof api?.open === 'function') {
      api.open()
    }
  }

  return (
    <button
      type="button"
      onClick={openFeedbackWidget}
      aria-label="Help us improve feedbacks.dev"
      className="fixed bottom-4 right-4 z-30 hidden h-11 items-center gap-3 bg-[#346BCB] px-4 text-[13px] font-medium text-white shadow-[0_8px_24px_rgba(52,107,203,0.28)] transition-[background-color,transform] duration-150 hover:bg-[#2A59B0] active:scale-[0.97] md:inline-flex"
    >
      <span>Help us improve feedbacks.dev</span>
      <ChevronsUpDown className="h-3.5 w-3.5 opacity-85" />
    </button>
  )
}
