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

export type PendingChangelogDraft = {
  title: string
  summary: string
  highlights: string[]
  versionLabel?: string
  sourceFeedbackIds?: string[]
}

export type SidebarGuidePanelId =
  | 'captcha-guide'
  | 'platform-guide'
  | 'plan-limits'
  | 'mcp-cheatsheet'

const TRIAGE_EVENT = 'feedbacks:console-triage-selection'
const FORM_EVENT = 'feedbacks:console-form-selection'
const APPLY_TEMPLATE_EVENT = 'feedbacks:apply-form-template'
const ACTIVE_API_KEY_EVENT = 'feedbacks:console-active-api-key'
const RIGHT_DRAWER_STATE_EVENT = 'feedbacks:right-drawer-state'
const SHORTCUTS_MODAL_EVENT = 'feedbacks:open-shortcuts-modal'
const SIDEBAR_GUIDE_PANEL_EVENT = 'feedbacks:sidebar-guide-panel'

let latestTriageSelection: ConsoleTriageSelection | null = null
let latestFormSelection: ConsoleFormSelection | null = null
let latestActiveApiKey: string | null = null
let pendingChangelogDraft: PendingChangelogDraft | null = null
let openDrawerCount = 0
let activeSidebarGuidePanel: SidebarGuidePanelId | null = null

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

export function publishConsoleActiveApiKey(key: string | null) {
  latestActiveApiKey = key
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent<string | null>(ACTIVE_API_KEY_EVENT, { detail: key }))
}

export function subscribeConsoleActiveApiKey(
  listener: (key: string | null) => void,
): () => void {
  listener(latestActiveApiKey)
  if (typeof window === 'undefined') return () => undefined
  const handler = (event: Event) => {
    listener((event as CustomEvent<string | null>).detail ?? null)
  }
  window.addEventListener(ACTIVE_API_KEY_EVENT, handler)
  return () => window.removeEventListener(ACTIVE_API_KEY_EVENT, handler)
}

export function dispatchRightDrawerState(delta: 1 | -1) {
  openDrawerCount = Math.max(0, openDrawerCount + delta)
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent<number>(RIGHT_DRAWER_STATE_EVENT, { detail: openDrawerCount }))
}

export function subscribeRightDrawerState(listener: (count: number) => void): () => void {
  listener(openDrawerCount)
  if (typeof window === 'undefined') return () => undefined
  const handler = (event: Event) => {
    const count = (event as CustomEvent<number>).detail
    listener(typeof count === 'number' ? Math.max(0, count) : 0)
  }
  window.addEventListener(RIGHT_DRAWER_STATE_EVENT, handler)
  return () => window.removeEventListener(RIGHT_DRAWER_STATE_EVENT, handler)
}

const PENDING_CHANGELOG_DRAFT_KEY = 'feedbacks:pending-changelog-draft'
const PENDING_CHANGELOG_DRAFT_EVENT = 'feedbacks:pending-changelog-draft-updated'

export function setPendingChangelogDraft(draft: PendingChangelogDraft | null) {
  pendingChangelogDraft = draft
  if (typeof window === 'undefined') return
  try {
    if (draft) {
      window.sessionStorage.setItem(PENDING_CHANGELOG_DRAFT_KEY, JSON.stringify(draft))
    } else {
      window.sessionStorage.removeItem(PENDING_CHANGELOG_DRAFT_KEY)
    }
  } catch {
    // Ignore storage quota errors
  }
  if (draft) {
    window.dispatchEvent(new CustomEvent(PENDING_CHANGELOG_DRAFT_EVENT))
  }
}

export function consumePendingChangelogDraft(): PendingChangelogDraft | null {
  let draft = pendingChangelogDraft
  pendingChangelogDraft = null
  if (typeof window !== 'undefined') {
    try {
      const stored = window.sessionStorage.getItem(PENDING_CHANGELOG_DRAFT_KEY)
      window.sessionStorage.removeItem(PENDING_CHANGELOG_DRAFT_KEY)
      if (!draft && stored) {
        const parsed = JSON.parse(stored) as PendingChangelogDraft
        if (parsed && typeof parsed.title === 'string' && typeof parsed.summary === 'string') {
          draft = {
            versionLabel: typeof parsed.versionLabel === 'string' ? parsed.versionLabel : undefined,
            title: parsed.title,
            summary: parsed.summary,
            highlights: Array.isArray(parsed.highlights) ? parsed.highlights.filter((h): h is string => typeof h === 'string') : [],
            sourceFeedbackIds: Array.isArray(parsed.sourceFeedbackIds) ? parsed.sourceFeedbackIds : undefined,
          }
        }
      }
    } catch {
      // Ignore malformed sessionStorage entry
    }
  }
  return draft
}

export function subscribePendingChangelogDraft(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined
  window.addEventListener(PENDING_CHANGELOG_DRAFT_EVENT, listener)
  return () => window.removeEventListener(PENDING_CHANGELOG_DRAFT_EVENT, listener)
}

export function dispatchOpenShortcutsModal() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(SHORTCUTS_MODAL_EVENT))
}

export function subscribeOpenShortcutsModal(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined
  window.addEventListener(SHORTCUTS_MODAL_EVENT, listener)
  return () => window.removeEventListener(SHORTCUTS_MODAL_EVENT, listener)
}

export function openContextSidebarPanel(panelId: SidebarGuidePanelId) {
  activeSidebarGuidePanel = panelId
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent<SidebarGuidePanelId | null>(SIDEBAR_GUIDE_PANEL_EVENT, { detail: panelId }))
}

export function closeContextSidebarPanel() {
  activeSidebarGuidePanel = null
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent<SidebarGuidePanelId | null>(SIDEBAR_GUIDE_PANEL_EVENT, { detail: null }))
}

export function subscribeContextSidebarPanel(
  listener: (panelId: SidebarGuidePanelId | null) => void,
): () => void {
  listener(activeSidebarGuidePanel)
  if (typeof window === 'undefined') return () => undefined
  const handler = (event: Event) => {
    listener((event as CustomEvent<SidebarGuidePanelId | null>).detail ?? null)
  }
  window.addEventListener(SIDEBAR_GUIDE_PANEL_EVENT, handler)
  return () => window.removeEventListener(SIDEBAR_GUIDE_PANEL_EVENT, handler)
}
