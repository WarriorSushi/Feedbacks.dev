import type { BoardBranding } from '@/lib/public-board'

export interface BoardInfo {
  projectId: string
  title: string | null
  description: string | null
  slug: string
  allow_submissions: boolean
  require_email_to_vote?: boolean
  show_types: string[]
  branding: BoardBranding
  customCss?: string | null
  displayName: string | null
  hidePoweredBy?: boolean
}

export interface PublicReleaseNoteItem {
  id: string
  title: string
  summary: string
  highlights: string[]
  versionLabel: string | null
  publishedAt: string
  ctaLabel: string | null
  ctaUrl: string | null
  ctas?: Array<{ label: string; url: string }>
  imageUrl: string | null
  imageAlt: string | null
}

export interface FeedbackItem {
  id: string
  message: string
  type: string | null
  status: string
  vote_count: number
  created_at: string
}

export interface AdminComment {
  id: string
  feedback_id: string
  content: string
  created_at: string
}

export interface BoardRecommendation {
  slug: string
  title: string
  description: string
  displayName: string | null
  branding: BoardBranding
  feedbackCount: number
  trustScore: number
}

export interface BoardSuggestion {
  id: string
  title: string
  description: string
  status: string
  vote_count: number
}

export interface ReportTarget {
  type: 'board' | 'feedback'
  feedbackId?: string
}

export type SortMode = 'votes' | 'newest' | 'status'
export type FilterType = 'all' | 'idea' | 'bug' | 'praise' | 'question'

export const typeConfig: Record<string, { label: string; tone: string }> = {
  idea: { label: 'Feature request', tone: 'border-sky-500/30 bg-sky-500/10 text-sky-800 dark:text-sky-300' },
  bug: { label: 'Bug', tone: 'border-rose-500/30 bg-rose-500/10 text-rose-800 dark:text-rose-300' },
  praise: { label: 'Praise', tone: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300' },
  question: { label: 'Question', tone: 'border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-300' },
}

export const statusConfig: Record<string, { label: string; tone: string }> = {
  new: { label: 'New', tone: 'border-border bg-surface-raised text-muted-foreground' },
  reviewed: { label: 'Under review', tone: 'border-amber-500/35 bg-amber-500/12 text-amber-900 dark:text-amber-300' },
  planned: { label: 'Planned', tone: 'border-lapis/35 bg-lapis-soft text-lapis' },
  in_progress: { label: 'In progress', tone: 'border-orange-500/35 bg-orange-500/12 text-orange-900 dark:text-orange-300' },
  closed: { label: 'Shipped', tone: 'border-live/40 bg-live/15 text-emerald-800 dark:text-live' },
}

export function getTitle(message: string): string {
  const firstLine = message.split('\n')[0]
  return firstLine.length > 88 ? `${firstLine.slice(0, 88)}...` : firstLine
}

export function getDescription(message: string): string {
  const lines = message.split('\n')
  if (lines.length <= 1) return ''
  const rest = lines.slice(1).join(' ').trim()
  return rest.length > 180 ? `${rest.slice(0, 180)}...` : rest
}

export function getFullDescription(message: string): string {
  const lines = message.split('\n')
  if (lines.length <= 1) return ''
  return lines.slice(1).join('\n').trim()
}

export function relativeTime(date: string): string {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

export function formatDate(date: string): string {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export function readSetStorage(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return new Set()
    return new Set(JSON.parse(raw))
  } catch {
    return new Set()
  }
}

export function writeSetStorage(key: string, value: Set<string>) {
  try {
    localStorage.setItem(key, JSON.stringify([...value]))
  } catch {
    // ignore
  }
}
