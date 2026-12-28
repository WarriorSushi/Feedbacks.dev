'use client'

import type { WidgetCustomField, WidgetHeaderArt, WidgetStylePreset } from '@feedbacks/shared'

export type ConsoleTriageSelection = {
  source: 'feedback' | 'signal'
  id: string
  title: string
  category?: string | null
  status?: string | null
  mrrCents: number
  company?: string | null
  plan?: string | null
  errorCount: number
  mobileSummary?: string | null
  customFieldCount: number
  reportCount?: number
  voteCount?: number
  fixSpecMarkdown: string
}

export type ConsoleFormSelection = {
  projectId: string
  projectName: string
  templateId?: string | null
  stylePreset?: WidgetStylePreset | null
  headerArt?: WidgetHeaderArt | null
  customFields: WidgetCustomField[]
}

const TRIAGE_EVENT = 'feedbacks:console-triage-selection'
const FORM_EVENT = 'feedbacks:console-form-selection'
const APPLY_TEMPLATE_EVENT = 'feedbacks:apply-form-template'

let latestTriageSelection: ConsoleTriageSelection | null = null
let latestFormSelection: ConsoleFormSelection | null = null

export function publishConsoleTriageSelection(selection: ConsoleTriageSelection | null) {
  latestTriageSelection = selection
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent<ConsoleTriageSelection | null>(TRIAGE_EVENT, { detail: selection }))
}

export function subscribeConsoleTriageSelection(
  listener: (selection: ConsoleTriageSelection | null) => void,
): () => void {
  listener(latestTriageSelection)
  if (typeof window === 'undefined') return () => undefined
  const handler = (event: Event) => {
    listener((event as CustomEvent<ConsoleTriageSelection | null>).detail ?? null)
  }
  window.addEventListener(TRIAGE_EVENT, handler)
  return () => window.removeEventListener(TRIAGE_EVENT, handler)
}

export function publishConsoleFormSelection(selection: ConsoleFormSelection | null) {
  latestFormSelection = selection
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent<ConsoleFormSelection | null>(FORM_EVENT, { detail: selection }))
}

export function subscribeConsoleFormSelection(
  listener: (selection: ConsoleFormSelection | null) => void,
): () => void {
  listener(latestFormSelection)
  if (typeof window === 'undefined') return () => undefined
  const handler = (event: Event) => {
    listener((event as CustomEvent<ConsoleFormSelection | null>).detail ?? null)
  }
  window.addEventListener(FORM_EVENT, handler)
  return () => window.removeEventListener(FORM_EVENT, handler)
}

export function dispatchApplyFormTemplate(templateId: string) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent<{ templateId: string }>(APPLY_TEMPLATE_EVENT, { detail: { templateId } }))
}

export function subscribeApplyFormTemplate(listener: (templateId: string) => void): () => void {
  if (typeof window === 'undefined') return () => undefined
  const handler = (event: Event) => {
    const id = (event as CustomEvent<{ templateId?: string }>).detail?.templateId
    if (id) listener(id)
  }
  window.addEventListener(APPLY_TEMPLATE_EVENT, handler)
  return () => window.removeEventListener(APPLY_TEMPLATE_EVENT, handler)
}
