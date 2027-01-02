'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase-browser'
import { Button } from '@/components/ui/button'
import { CustomSelect } from '@/components/ui/custom-select'
import { InfoTip } from '@/components/ui/info-tip'
import { Input } from '@/components/ui/input'
import {
  cn,
  statusConfig as globalStatusConfig,
} from '@/lib/utils'
import { toast } from '@/hooks/use-toast'
import { ImportFeedbackDrawer } from '@/components/import-feedback-drawer'
import type { Feedback, FeedbackStatus, FeedbackType } from '@/lib/types'
import { FeedbackProjectScope } from './feedback-project-scope'
import { SavedInboxViews } from './saved-inbox-views'
import { CURRENT_PROJECT_COOKIE } from '@/lib/project-selection'
import { PageHeader } from '@/components/ui/workspace-shell'
import {
  FEEDBACK_INBOX_PAGE_SIZE,
  getFeedbackInboxQueryKey,
  parseFeedbackInboxFilters,
  queryFeedbackInbox,
  type FeedbackInboxProject,
} from './feedback-inbox-query'
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Star,
  CheckCircle,
  Loader2,
  X,
  Tag,
  MessageSquare,
  Bot,
  ClipboardList,
  Eye,
  EyeOff,
  Trash2,
  SlidersHorizontal,
  ArrowUpDown,
  Keyboard,
  RefreshCw,
} from 'lucide-react'
import { dispatchOpenShortcutsModal } from '@/lib/console-context-bridge'
import {
  FeedbackFilterPill,
  FeedbackInboxEmptyState,
  FeedbackInboxRow,
  FeedbackTriagePreviewPane,
  FeedbackTypeIcon,
} from './feedback-inbox-components'
import {
  buildAgentFixPacket,
  extractCustomFields,
  extractMobileContext,
  sanitizeTelemetryPayload,
} from '@/lib/signals-engine'
import { publishConsoleTriageSelection } from '@/lib/console-context-bridge'

const types: FeedbackType[] = ['bug', 'idea', 'praise', 'question']

const statusMeta = globalStatusConfig

function normalizeTag(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, '-')
}

interface FeedbackInboxClientProps {
  initialFeedbacks: Feedback[]
  initialTotal: number
  initialProjects: FeedbackInboxProject[]
  initialDefaultProjectId: string
  initialHistoryDays: number | null
  initialHistoryCutoff: string | null
  initialQueryKey: string
  initialLoadFailed: boolean
}

type BulkFeedbackUpdate = Pick<Feedback, 'id' | 'project_id' | 'status' | 'tags' | 'read_at' | 'updated_at'>

type BulkFeedbackResponse = {
  error?: string
  feedback?: BulkFeedbackUpdate[]
  deletedIds?: string[]
  skippedCount?: number
}

function reconcileBulkFeedback(
  current: Feedback[],
  selectedIds: Set<string>,
  changedById: Map<string, BulkFeedbackUpdate>,
) {
  return current.flatMap((feedback) => {
    if (!selectedIds.has(feedback.id)) return [feedback]
    const changed = changedById.get(feedback.id)
    return changed ? [{ ...feedback, ...changed }] : []
  })
}

function staleSelectionDescription(skippedCount: number) {
  return skippedCount > 0
    ? `${skippedCount} selected item${skippedCount === 1 ? ' was' : 's were'} already gone and ${skippedCount === 1 ? 'has' : 'have'} been removed from this inbox.`
    : undefined
}

export function FeedbackInboxClient({
  initialFeedbacks,
  initialTotal,
  initialProjects,
  initialDefaultProjectId,
  initialHistoryDays,
  initialHistoryCutoff,
  initialQueryKey,
  initialLoadFailed,
}: FeedbackInboxClientProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const currentQuery = searchParams.toString()
  const returnTo = `/feedback${currentQuery ? `?${currentQuery}` : ''}`
  const supabase = React.useMemo(() => createClient(), [])

  const [feedbacks, setFeedbacks] = React.useState<Feedback[]>(initialFeedbacks)
  const projects = initialProjects
  const defaultProjectId = initialDefaultProjectId
  const [loading, setLoading] = React.useState(false)
  const [refreshing, setRefreshing] = React.useState(false)
  const [total, setTotal] = React.useState(initialTotal)
  const [selected, setSelected] = React.useState<Set<string>>(new Set())
  const [bulkLoading, setBulkLoading] = React.useState(false)
  const bulkRequestInFlightRef = React.useRef(false)
  const [activeRowId, setActiveRowId] = React.useState<string | null>(initialFeedbacks[0]?.id ?? null)
  const [inspectorOpen, setInspectorOpen] = React.useState(false)
  const [copiedFixSpecId, setCopiedFixSpecId] = React.useState<string | null>(null)
  const [quickUpdatingId, setQuickUpdatingId] = React.useState<string | null>(null)
  const hasLoadedRef = React.useRef(true)
  const lastLoadedQueryKeyRef = React.useRef(initialQueryKey)
  const latestFetchRef = React.useRef(0)
  const hasRefreshedOnEntryRef = React.useRef(false)
  const lastSyncedAtRef = React.useRef(Date.now())
  const initialErrorShownRef = React.useRef(false)
  const filters = React.useMemo(() => parseFeedbackInboxFilters(searchParams), [searchParams])
  const {
    page,
    status,
    type,
    search,
    agent,
    publicOnly,
    priority,
    requestedProjectId,
    showingAllProjects,
    tag,
    read,
    sort,
  } = filters
  const projectId = showingAllProjects ? '' : requestedProjectId || defaultProjectId
  // Reuse the server's exact cutoff. Recomputing a date in the browser can
  // produce a different ISO timestamp in another timezone and refetch the
  // already-hydrated first page.
  const historyCutoff = initialHistoryCutoff
  const queryKey = getFeedbackInboxQueryKey(filters, projectId, historyCutoff)
  const [searchInput, setSearchInput] = React.useState(search)
  const [tagInput, setTagInput] = React.useState(tag)
  const [bulkTagInput, setBulkTagInput] = React.useState('')
  const [confirmingDelete, setConfirmingDelete] = React.useState(false)
  const [bulkPortalReady, setBulkPortalReady] = React.useState(false)
  const [showMoreFilters, setShowMoreFilters] = React.useState(
    Boolean(type || tag || agent || publicOnly || priority || (status && status !== 'new' && status !== 'planned')),
  )
  const [importOpen, setImportOpen] = React.useState(false)

  const totalPages = Math.ceil(total / FEEDBACK_INBOX_PAGE_SIZE)

  React.useEffect(() => {
    setSearchInput(search)
    setTagInput(tag)
  }, [search, tag])

  React.useEffect(() => {
    setBulkPortalReady(true)
  }, [])

  React.useEffect(() => {
    if (initialQueryKey !== queryKey) return
    latestFetchRef.current += 1
    setFeedbacks(initialFeedbacks)
    setTotal(initialTotal)
    setSelected(new Set())
    setConfirmingDelete(false)
    setActiveRowId((current) =>
      initialFeedbacks.some((feedback) => feedback.id === current)
        ? current
        : initialFeedbacks[0]?.id ?? null,
    )
    hasLoadedRef.current = true
    lastLoadedQueryKeyRef.current = initialQueryKey
    lastSyncedAtRef.current = Date.now()
  }, [initialFeedbacks, initialQueryKey, initialTotal, queryKey])

  React.useEffect(() => {
    if (!initialLoadFailed || initialErrorShownRef.current) return
    initialErrorShownRef.current = true
    toast({
      title: 'Could not load feedbacks',
      description: 'The list may be out of date. Check your connection and retry.',
      variant: 'destructive',
    })
  }, [initialLoadFailed])

  const activeFeedback = React.useMemo(
    () => feedbacks.find((fb) => fb.id === activeRowId) || feedbacks[0] || null,
    [activeRowId, feedbacks],
  )

  React.useEffect(() => {
    if (!activeFeedback) {
      publishConsoleTriageSelection(null)
      return
    }
    const resolvedTelemetry = activeFeedback.telemetry || sanitizeTelemetryPayload(activeFeedback.metadata?.telemetry)
    const mobile = extractMobileContext(activeFeedback.metadata)
    const customFields = extractCustomFields(activeFeedback.metadata)
    const customerMrrCents =
      activeFeedback.customer_mrr_cents ||
      (typeof activeFeedback.metadata?.customer_mrr_usd === 'number'
        ? Math.round(activeFeedback.metadata.customer_mrr_usd * 100)
        : 0)
    const customerPlan =
      activeFeedback.customer_plan ||
      (typeof activeFeedback.metadata?.customer_plan === 'string' ? activeFeedback.metadata.customer_plan : null)
    const customerCompany =
      activeFeedback.customer_company ||
      (typeof activeFeedback.metadata?.customer_company === 'string' ? activeFeedback.metadata.customer_company : null)
    const packet = buildAgentFixPacket({
      projectName: activeFeedback.projects?.name || 'Project',
      items: [{
        ...activeFeedback,
        telemetry: resolvedTelemetry,
        customer_mrr_cents: customerMrrCents,
        customer_plan: customerPlan,
        customer_company: customerCompany,
      }],
    })
    const mobileSummary = mobile
      ? [mobile.platform?.toUpperCase(), mobile.device].filter(Boolean).join(' · ')
      : null
    publishConsoleTriageSelection({
      source: 'feedback',
      id: activeFeedback.id,
      title: activeFeedback.message.split('\n')[0] || activeFeedback.message,
      category: activeFeedback.type,
      status: activeFeedback.status,
      mrrCents: customerMrrCents,
      company: customerCompany,
      plan: customerPlan,
      errorCount:
        (resolvedTelemetry?.consoleErrors?.length || 0) +
        (resolvedTelemetry?.failedRequests?.length || 0),
      mobileSummary,
      customFieldCount: customFields ? Object.keys(customFields).length : 0,
      fixSpecMarkdown: packet.markdownSpec,
    })
  }, [activeFeedback])

  React.useEffect(() => () => publishConsoleTriageSelection(null), [])

  const handleCopyAgentFixSpec = React.useCallback(async (fb: Feedback) => {
    const resolvedTelemetry = fb.telemetry || sanitizeTelemetryPayload(fb.metadata?.telemetry)
    const customerMrrCents =
      fb.customer_mrr_cents ||
      (typeof fb.metadata?.customer_mrr_usd === 'number' ? Math.round(fb.metadata.customer_mrr_usd * 100) : 0)
    const customerPlan =
      fb.customer_plan || (typeof fb.metadata?.customer_plan === 'string' ? fb.metadata.customer_plan : null)
    const customerCompany =
      fb.customer_company || (typeof fb.metadata?.customer_company === 'string' ? fb.metadata.customer_company : null)
    const packet = buildAgentFixPacket({
      projectName: fb.projects?.name || 'Project',
      items: [{
        ...fb,
        telemetry: resolvedTelemetry,
        customer_mrr_cents: customerMrrCents,
        customer_plan: customerPlan,
        customer_company: customerCompany,
      }],
    })
    try {
      await navigator.clipboard.writeText(packet.markdownSpec)
      setCopiedFixSpecId(fb.id)
      window.setTimeout(() => setCopiedFixSpecId((curr) => (curr === fb.id ? null : curr)), 1800)
      toast({
        title: 'Agent Fix Spec copied',
        description: 'Paste directly into Claude Code, ChatGPT, Antigravity, or Cursor.',
      })
    } catch {
      toast({
        title: 'Copy failed',
        description: 'Clipboard permission was denied by the browser.',
        variant: 'destructive',
      })
    }
  }, [])

  const handleQuickStatusChange = React.useCallback(async (fb: Feedback, nextStatus: FeedbackStatus) => {
    if (quickUpdatingId) return
    const previousFeedbacks = feedbacks
    const previousTotal = total
    const removedFromView = Boolean(status && fb.status === status && nextStatus !== status)
    setQuickUpdatingId(fb.id)
    setFeedbacks((current) =>
      current
        .map((item) => (item.id === fb.id ? { ...item, status: nextStatus } : item))
        .filter((item) => !status || item.status === status),
    )
    if (removedFromView) {
      setTotal((prev) => Math.max(0, prev - 1))
    }
    try {
      const response = await fetch('/api/feedback/bulk', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [fb.id], status: nextStatus }),
      })
      if (!response.ok) {
        const payload = await response.json().catch(() => null) as { error?: string } | null
        throw new Error(payload?.error || 'Could not update status')
      }
      window.dispatchEvent(new Event('feedbacks:unread-count-changed'))
      toast({
        title: nextStatus === 'closed' ? 'Marked Shipped' : `Marked ${statusMeta[nextStatus].label}`,
        description: 'Status updated in triage inbox.',
      })
    } catch (error) {
      setFeedbacks(previousFeedbacks)
      setTotal(previousTotal)
      toast({
        title: 'Status was not changed',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      })
    } finally {
      setQuickUpdatingId(null)
    }
  }, [feedbacks, quickUpdatingId, status, total])

  React.useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) {
        return
      }
      if (
        (event.key === 'Enter' || event.key === ' ')
        && target?.closest('button, a, summary, [role="button"], [role="menuitem"]')
      ) {
        return
      }
      // Ignore non-blocking desktop-hidden copilot drawer and the triage preview drawer itself.
      if (
        document.querySelector(
          '[role="dialog"][aria-modal="true"]:not([data-copilot-drawer="true"]):not([data-triage-drawer="true"])',
        )
      ) {
        return
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return

      if (event.key === '/' && !event.shiftKey) {
        event.preventDefault()
        document.querySelector<HTMLInputElement>('[aria-label="Search feedbacks"]')?.focus()
        return
      }

      if ((event.key === 'j' || event.key === 'k') && feedbacks.length > 0) {
        event.preventDefault()
        const currentIndex = feedbacks.findIndex((feedback) => feedback.id === activeRowId)
        const nextIndex = event.key === 'j'
          ? Math.min(feedbacks.length - 1, currentIndex < 0 ? 0 : currentIndex + 1)
          : Math.max(0, currentIndex < 0 ? feedbacks.length - 1 : currentIndex - 1)
        const nextId = feedbacks[nextIndex].id
        setActiveRowId(nextId)
        requestAnimationFrame(() => {
          document.querySelector(`[data-feedback-row-id="${nextId}"]`)?.scrollIntoView({ block: 'nearest' })
        })
        return
      }

      if (event.key === 'c' && activeFeedback) {
        event.preventDefault()
        void handleCopyAgentFixSpec(activeFeedback)
        return
      }

      if (event.key === 's' && activeFeedback && activeFeedback.status !== 'closed') {
        event.preventDefault()
        void handleQuickStatusChange(activeFeedback, 'closed')
        return
      }

      if (event.key === 'r' && activeFeedback && activeFeedback.status === 'new') {
        event.preventDefault()
        void handleQuickStatusChange(activeFeedback, 'reviewed')
        return
      }

      if (event.key === 'p' && activeFeedback && activeFeedback.status !== 'planned') {
        event.preventDefault()
        void handleQuickStatusChange(activeFeedback, 'planned')
        return
      }

      if (event.key === 'x' && activeRowId) {
        event.preventDefault()
        toggleSelect(activeRowId)
        return
      }

      if (event.key === 'Enter' && activeRowId) {
        event.preventDefault()
        if (inspectorOpen) {
          router.push(`/feedback/${activeRowId}?returnTo=${encodeURIComponent(returnTo)}`)
        } else {
          setInspectorOpen(true)
        }
      }
    }

    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [activeFeedback, activeRowId, feedbacks, handleCopyAgentFixSpec, handleQuickStatusChange, inspectorOpen, returnTo, router])

  const fetchFeedback = React.useCallback(async (signal?: AbortSignal) => {
    const requestId = ++latestFetchRef.current
    const showInitialLoading = !hasLoadedRef.current
    if (showInitialLoading) setLoading(true)
    else setRefreshing(true)
    try {
      const result = await queryFeedbackInbox(
        supabase,
        filters,
        projectId,
        historyCutoff,
        signal,
      )
      if (signal?.aborted || requestId !== latestFetchRef.current) return false
      if (result.error) throw result.error
      setFeedbacks(result.feedbacks)
      setTotal(result.total)
      setSelected(new Set())
      setConfirmingDelete(false)
      setActiveRowId((current) =>
        result.feedbacks.some((feedback) => feedback.id === current)
          ? current
          : result.feedbacks[0]?.id ?? null,
      )
      hasLoadedRef.current = true
      lastLoadedQueryKeyRef.current = queryKey
      lastSyncedAtRef.current = Date.now()
      return true
    } catch {
      if (signal?.aborted || requestId !== latestFetchRef.current) return false
      toast({
        title: 'Could not load feedbacks',
        description: 'The list may be out of date. Check your connection and retry.',
        variant: 'destructive',
      })
      return false
    } finally {
      if (requestId === latestFetchRef.current) {
        if (showInitialLoading) setLoading(false)
        else setRefreshing(false)
      }
    }
  }, [filters, historyCutoff, projectId, queryKey, supabase])

  React.useEffect(() => {
    if (hasRefreshedOnEntryRef.current) return
    hasRefreshedOnEntryRef.current = true
    void fetchFeedback()
  }, [fetchFeedback])

  React.useEffect(() => {
    if (lastLoadedQueryKeyRef.current === queryKey) return
    const controller = new AbortController()
    void fetchFeedback(controller.signal)
    return () => controller.abort()
  }, [fetchFeedback, queryKey])

  React.useEffect(() => {
    const refreshAfterReturning = () => {
      if (document.visibilityState !== 'visible' || Date.now() - lastSyncedAtRef.current < 15_000) return
      lastSyncedAtRef.current = Date.now()
      void fetchFeedback()
    }
    window.addEventListener('focus', refreshAfterReturning)
    return () => window.removeEventListener('focus', refreshAfterReturning)
  }, [fetchFeedback])

  const updateParams = (updates: Record<string, string>) => {
    const params = new URLSearchParams(currentQuery)
    Object.entries(updates).forEach(([k, v]) => {
      if (v) params.set(k, v)
      else params.delete(k)
    })
    if (updates.page === undefined) params.set('page', '1')
    window.history.pushState(null, '', `/feedback?${params.toString()}`)
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    updateParams({ q: searchInput })
  }

  const handleTagSearch = (e: React.FormEvent) => {
    e.preventDefault()
    updateParams({ tag: normalizeTag(tagInput) })
  }

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleSelectAll = () => {
    if (selected.size === feedbacks.length) {
      setSelected(new Set())
    } else {
      setSelected(new Set(feedbacks.map((f) => f.id)))
    }
  }

  const requestBulkChange = async (
    method: 'PATCH' | 'DELETE',
    body: Record<string, unknown>,
    failureTitle: string,
  ): Promise<BulkFeedbackResponse | null> => {
    if (bulkRequestInFlightRef.current) return null
    bulkRequestInFlightRef.current = true
    setBulkLoading(true)
    try {
      const response = await fetch('/api/feedback/bulk', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const payload = await response.json().catch(() => null) as BulkFeedbackResponse | null
      if (!response.ok) {
        toast({ title: failureTitle, description: payload?.error || 'Refresh the inbox and try again.', variant: 'destructive' })
        void fetchFeedback()
        return null
      }
      if (!payload) {
        toast({
          title: failureTitle,
          description: 'The server returned an incomplete response. The inbox has been refreshed.',
          variant: 'destructive',
        })
        void fetchFeedback()
        return null
      }
      return payload
    } catch {
      toast({
        title: failureTitle,
        description: 'The request did not reach the server. Check your connection and try again.',
        variant: 'destructive',
      })
      void fetchFeedback()
      return null
    } finally {
      bulkRequestInFlightRef.current = false
      setBulkLoading(false)
    }
  }

  const bulkUpdateStatus = async (newStatus: FeedbackStatus) => {
    if (selected.size === 0) return
    const selectedIds = new Set(selected)
    const previousFeedbacks = feedbacks
    const previousTotal = total
    setFeedbacks((current) =>
      current
        .map((item) => (selectedIds.has(item.id) ? { ...item, status: newStatus } : item))
        .filter((feedback) => !status || feedback.status === status),
    )
    if (status && status !== newStatus) {
      setTotal((current) => Math.max(0, current - selectedIds.size))
    }
    const payload = await requestBulkChange(
      'PATCH',
      { ids: Array.from(selectedIds), status: newStatus },
      'Status was not changed',
    )
    if (!payload) {
      setFeedbacks(previousFeedbacks)
      setTotal(previousTotal)
      return
    }
    const changedCount = payload.feedback?.length || 0
    const skippedCount = payload.skippedCount || 0
    toast({
      title: changedCount > 0
        ? `${changedCount} item${changedCount === 1 ? '' : 's'} set to ${statusMeta[newStatus].label}`
        : 'Inbox was already up to date',
      description: staleSelectionDescription(skippedCount),
    })
    if (newStatus !== 'new') {
      const changedIds = new Set((payload.feedback || []).map((feedback) => feedback.id))
      const projectIds = Array.from(new Set(
        feedbacks.filter((feedback) => changedIds.has(feedback.id)).map((feedback) => feedback.project_id),
      ))
      projectIds.forEach((selectedProjectId) => {
        void fetch(`/api/projects/${selectedProjectId}/activation`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ event: 'first_feedback_triaged' }),
        }).catch(() => undefined)
      })
    }
    const changedById = new Map((payload?.feedback || []).map((feedback) => [feedback.id, feedback]))
    setFeedbacks((current) => reconcileBulkFeedback(current, selectedIds, changedById)
      .filter((feedback) => !status || feedback.status === status))
    if (status && status !== newStatus) setTotal((current) => Math.max(0, current - changedCount - skippedCount))
    else if (skippedCount > 0) setTotal((current) => Math.max(0, current - skippedCount))
    setSelected(new Set())
    void fetchFeedback()
  }

  const bulkUpdateTags = async (action: 'add' | 'remove') => {
    const nextTag = normalizeTag(bulkTagInput)
    if (!nextTag || selected.size === 0) return

    const selectedIds = new Set(selected)
    const payload = await requestBulkChange(
      'PATCH',
      { ids: Array.from(selectedIds), tag: { action, value: nextTag } },
      'Tags were not changed',
    )
    if (!payload) return
    const changedCount = payload.feedback?.length || 0
    const skippedCount = payload.skippedCount || 0

    toast({
      title: changedCount > 0
        ? action === 'add' ? 'Tag added to selected items' : 'Tag removed from selected items'
        : 'Inbox was already up to date',
      description: staleSelectionDescription(skippedCount),
    })
    setBulkTagInput('')
    const changedById = new Map((payload?.feedback || []).map((feedback) => [feedback.id, feedback]))
    setFeedbacks((current) => reconcileBulkFeedback(current, selectedIds, changedById)
      .filter((feedback) => !tag || feedback.tags?.includes(tag)))
    if (tag && action === 'remove' && tag === nextTag) {
      setTotal((current) => Math.max(0, current - changedCount - skippedCount))
    } else if (skippedCount > 0) setTotal((current) => Math.max(0, current - skippedCount))
    setSelected(new Set())
    void fetchFeedback()
  }

  const bulkUpdateReadState = async (readState: 'read' | 'unread') => {
    if (selected.size === 0) return
    const selectedIds = new Set(selected)
    const previousFeedbacks = feedbacks
    const previousTotal = total
    const nextReadAt = readState === 'read' ? new Date().toISOString() : null
    setFeedbacks((current) =>
      current
        .map((item) => (selectedIds.has(item.id) ? { ...item, read_at: nextReadAt } : item))
        .filter((feedback) => read !== 'unread' || feedback.read_at === null),
    )
    if (read === 'unread' && readState === 'read') {
      setTotal((current) => Math.max(0, current - selectedIds.size))
    }
    const payload = await requestBulkChange(
      'PATCH',
      { ids: Array.from(selectedIds), readState },
      `Could not mark ${readState}`,
    )
    if (!payload) {
      setFeedbacks(previousFeedbacks)
      setTotal(previousTotal)
      return
    }
    const changedCount = payload.feedback?.length || 0
    const skippedCount = payload.skippedCount || 0
    toast({
      title: changedCount > 0
        ? `${changedCount} item${changedCount === 1 ? '' : 's'} marked ${readState}`
        : 'Inbox was already up to date',
      description: staleSelectionDescription(skippedCount),
    })
    const changedById = new Map((payload?.feedback || []).map((feedback) => [feedback.id, feedback]))
    setFeedbacks((current) => reconcileBulkFeedback(current, selectedIds, changedById)
      .filter((feedback) => read !== 'unread' || feedback.read_at === null))
    if (read === 'unread' && readState === 'read') {
      setTotal((current) => Math.max(0, current - changedCount - skippedCount))
    } else if (skippedCount > 0) setTotal((current) => Math.max(0, current - skippedCount))
    setSelected(new Set())
    window.dispatchEvent(new CustomEvent('feedbacks:unread-count-changed'))
    void fetchFeedback()
  }

  const bulkDelete = async () => {
    if (selected.size === 0) return
    const selectedIds = new Set(selected)
    const previousFeedbacks = feedbacks
    const previousTotal = total
    setFeedbacks((current) => current.filter((feedback) => !selectedIds.has(feedback.id)))
    setTotal((current) => Math.max(0, current - selectedIds.size))
    const payload = await requestBulkChange(
      'DELETE',
      { ids: Array.from(selectedIds) },
      'Feedbacks were not deleted',
    )
    if (!payload) {
      setFeedbacks(previousFeedbacks)
      setTotal(previousTotal)
      return
    }
    const deletedCount = payload.deletedIds?.length || 0
    const skippedCount = payload.skippedCount || 0
    setSelected(new Set())
    setConfirmingDelete(false)
    window.dispatchEvent(new CustomEvent('feedbacks:unread-count-changed'))
    toast({
      title: deletedCount > 0
        ? `${deletedCount} feedback${deletedCount === 1 ? '' : 's'} deleted`
        : 'Inbox was already up to date',
      description: staleSelectionDescription(skippedCount),
    })
    void fetchFeedback()
  }

  const clearBulkSelection = () => {
    setSelected(new Set())
    setConfirmingDelete(false)
  }

  const selectedHasUnread = feedbacks.some((feedback) => selected.has(feedback.id) && feedback.read_at === null)

  const hasFilters = status || type || search || agent || publicOnly || priority || tag || read === 'unread'
  return (
    <div className="space-y-5 pb-[calc(6rem+env(safe-area-inset-bottom,0px))]">
      {/* ─── Header ─────────────────────────────────────── */}
      <PageHeader
        eyebrow="Inbox"
        title="Feedbacks"
        description="Review new messages, inspect Flight-Recorder console logs, or press [c] on any row to copy an AI Fix Spec."
        meta={initialHistoryDays && (
          <p className="text-xs text-muted-foreground">
            Free plan shows the most recent {initialHistoryDays} days.
          </p>
        )}
        action={(
          <div className="flex flex-wrap items-center gap-2">
            <InfoTip
              title="Vibe-Coder Inbox & Flight Recorder"
              description="Every widget report automatically attaches the page URL, browser/device, and recent console or API errors. Use [j/k] to move, [c] to copy an AI Fix Prompt for Cursor/Claude/Codex, and [s] to mark shipped."
              useCase="Instead of asking users 'what page were you on?', click any bug row to see the exact error trace."
              agentPrompt="Call list_feedback(status: 'new') and triage incoming items by severity, grouping any duplicates into a signal."
            />
            {projectId ? (
              <>
                <a
                  href={`/api/projects/${encodeURIComponent(projectId)}/feedback.csv`}
                  className="inline-flex h-8 items-center gap-1 border border-border bg-card px-2.5 font-mono text-[11px] font-medium text-foreground transition-colors hover:bg-surface-raised"
                  title="Download project feedbacks as CSV"
                >
                  CSV
                </a>
                <a
                  href={`/api/projects/${encodeURIComponent(projectId)}/feedback.csv?format=json`}
                  className="inline-flex h-8 items-center gap-1 border border-border bg-card px-2.5 font-mono text-[11px] font-medium text-foreground transition-colors hover:bg-surface-raised"
                  title="Download project feedbacks as JSON"
                >
                  JSON
                </a>
              </>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading || refreshing}
              onClick={() => void fetchFeedback()}
            >
              <RefreshCw className={cn('mr-1.5 h-3.5 w-3.5', refreshing && 'animate-spin')} />
              Refresh
            </Button>
            <div className="pl-1 text-right">
              <p className="text-xl font-semibold tabular-nums">{loading ? '…' : total}</p>
              <p className="text-xs text-muted-foreground">{hasFilters ? 'shown' : total === 1 ? 'message' : 'messages'}</p>
            </div>
          </div>
        )}
      />

      {/* ─── Filters ─────────────────────────────────────── */}
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 shadow-[var(--shadow-card)]">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <form data-tour="inbox-search" onSubmit={handleSearch} className="w-full sm:max-w-md">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search feedbacks…"
                aria-label="Search feedbacks"
                className="h-9 w-full pl-9 text-sm"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
              {searchInput && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearchInput('')
                    updateParams({ q: '' })
                  }}
                  className="absolute right-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </form>

          <CustomSelect
            value={sort}
            onChange={(nextSort) => updateParams({ sort: nextSort })}
            ariaLabel="Sort feedbacks"
            className="w-auto min-w-[168px] shrink-0 self-start sm:self-auto"
            triggerClassName="font-mono text-xs"
            leadingIcon={<ArrowUpDown aria-hidden="true" className="h-3.5 w-3.5 text-muted-foreground" />}
            options={[
              { value: 'newest', label: 'Newest' },
              { value: 'oldest', label: 'Oldest' },
              { value: 'recently_updated', label: 'Recently updated' },
            ]}
          />
        </div>

        <div data-tour="inbox-filters" className="flex min-w-0 flex-wrap items-center gap-2">
          <div className="segmented-track flex-wrap" role="group" aria-label="Filter by status">
            <FeedbackFilterPill
              active={!status && read === 'all'}
              onClick={() => updateParams({ status: '', read: '' })}
            >
              All
            </FeedbackFilterPill>
            <FeedbackFilterPill
              active={read === 'unread'}
              onClick={() => updateParams({ read: read === 'unread' ? '' : 'unread' })}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              Unread
            </FeedbackFilterPill>
            {(['new', 'planned'] as FeedbackStatus[]).map((s) => (
              <FeedbackFilterPill
                key={s}
                active={status === s}
                onClick={() => updateParams({ status: status === s ? '' : s })}
              >
                <span
                  className={cn('h-1.5 w-1.5 rounded-full', statusMeta[s].dot)}
                />
                {statusMeta[s].label}
              </FeedbackFilterPill>
            ))}
          </div>

          <button type="button" onClick={() => setShowMoreFilters((value) => !value)} aria-expanded={showMoreFilters} className={cn('flex min-h-9 flex-shrink-0 cursor-pointer items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors md:min-h-8', showMoreFilters ? 'border-lapis/55 bg-lapis-soft/75 text-lapis' : 'border-input bg-card text-foreground shadow-[0_1px_2px_rgba(23,25,35,0.04)] hover:border-lapis/45 hover:bg-surface-raised')}><SlidersHorizontal className="h-3.5 w-3.5"/> More filters</button>
          {projectId && projectId !== 'all' && (
            <button type="button" onClick={() => setImportOpen(true)} className="flex min-h-9 flex-shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-input bg-card px-3 text-xs font-medium text-foreground transition-colors hover:border-lapis/45 hover:bg-surface-raised md:min-h-8">
              Import
            </button>
          )}

          {hasFilters && (
            <button
              onClick={() => {
                setSearchInput('')
                setTagInput('')
                updateParams({ status: '', type: '', q: '', agent: '', public: '', priority: '', tag: '', read: '' })
              }}
              className="ml-1 flex min-h-10 flex-shrink-0 items-center gap-1 rounded-md px-2 text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground md:min-h-8"
            >
              <X className="h-3 w-3" />
              Clear
            </button>
          )}
        </div>

        <FeedbackProjectScope
          projects={projects}
          selectedProjectId={projectId}
          showingAllProjects={showingAllProjects}
          onSelect={(nextProjectId) => {
            if (nextProjectId && nextProjectId !== 'all') {
              document.cookie = `${CURRENT_PROJECT_COOKIE}=${encodeURIComponent(nextProjectId)}; Path=/; Max-Age=31536000; SameSite=Lax`
              window.dispatchEvent(new CustomEvent('feedbacks:project-selected', { detail: { projectId: nextProjectId } }))
            }
            updateParams({ projectId: nextProjectId })
          }}
        />

        {showMoreFilters && (
          <div className="space-y-3 rounded-lg bg-surface-soft p-4">
            <div className="flex flex-wrap gap-1.5">
              {(['reviewed', 'in_progress', 'closed'] as FeedbackStatus[]).map((s) => <FeedbackFilterPill key={s} active={status === s} onClick={() => updateParams({ status: status === s ? '' : s })}><span className={cn('h-1.5 w-1.5 rounded-full', statusMeta[s].dot)}/>{statusMeta[s].label}</FeedbackFilterPill>)}
              {types.map((t) => <FeedbackFilterPill key={t} active={type === t} onClick={() => updateParams({ type: type === t ? '' : t })}><FeedbackTypeIcon type={t} className="h-3.5 w-3.5"/><span className="capitalize">{t}</span></FeedbackFilterPill>)}
              <FeedbackFilterPill active={agent === '1'} onClick={() => updateParams({ agent: agent === '1' ? '' : '1' })}><Bot className="h-3.5 w-3.5"/>Agent</FeedbackFilterPill>
              <FeedbackFilterPill active={publicOnly} onClick={() => updateParams({ public: publicOnly ? '' : '1' })}><MessageSquare className="h-3.5 w-3.5"/>Public board</FeedbackFilterPill>
              <FeedbackFilterPill active={priority === 'high'} onClick={() => updateParams({ priority: priority === 'high' ? '' : 'high' })}><Star className="h-3.5 w-3.5"/>High priority</FeedbackFilterPill>
            </div>
            <form onSubmit={handleTagSearch} className="max-w-sm">
              <div className="relative"><Tag className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"/><Input placeholder="Find a tag…" aria-label="Filter feedbacks by tag" className="h-9 w-full pl-9 text-sm" value={tagInput} onChange={(e) => setTagInput(e.target.value)}/>{tagInput && <button type="button" aria-label="Clear tag filter" onClick={() => { setTagInput(''); updateParams({ tag: '' }) }} className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-accent"><X className="h-3.5 w-3.5"/></button>}</div>
            </form>
            <SavedInboxViews currentQuery={currentQuery} />
          </div>
        )}
      </div>

      {/* ─── Full-Width Scannable Inbox + Slide-Over Right Inspector Drawer ── */}
      <section
        data-tour="inbox-list"
        aria-busy={loading || refreshing}
        className="relative overflow-hidden rounded-lg border border-border bg-card shadow-[var(--shadow-card)]"
      >
        {loading ? (
          <div role="status" aria-label="Loading feedbacks inbox" className="divide-y divide-border">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="flex items-start gap-3 px-4 py-3.5">
                <div className="skeleton mt-1 h-4 w-4 shrink-0" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="skeleton h-3.5 w-16" />
                    <div className="skeleton h-3.5 w-48 max-w-[60%]" />
                  </div>
                  <div className="skeleton h-3 w-3/4" />
                  <div className="flex items-center gap-2">
                    <div className="skeleton h-3 w-20" />
                    <div className="skeleton h-3 w-14" />
                  </div>
                </div>
                <div className="skeleton h-5 w-16 shrink-0" />
              </div>
            ))}
          </div>
        ) : feedbacks.length === 0 ? (
          <FeedbackInboxEmptyState
            hasFilters={!!hasFilters}
            hasProjects={projects.length > 0}
            selectedProjectId={projectId || undefined}
            onClear={() => {
              setSearchInput('')
              setTagInput('')
              updateParams({ status: '', type: '', q: '', agent: '', public: '', priority: '', tag: '', read: '' })
            }}
            onTestFeedbackCreated={() => {
              void fetchFeedback()
            }}
          />
        ) : (
          <div>
            {/* Select-all header + keyboard triage hint */}
            <div className="flex items-center justify-between gap-3 border-b border-border bg-surface-raised px-4 py-2.5">
              <div className="flex items-center gap-3">
                <label className="-m-2 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center">
                  <span className="sr-only">Select all feedbacks on this page</span>
                  <input
                    type="checkbox"
                    checked={selected.size === feedbacks.length && feedbacks.length > 0}
                    onChange={toggleSelectAll}
                    className="h-4 w-4 border accent-primary"
                    aria-label="Select all feedbacks on this page"
                  />
                </label>
                <span className="font-mono text-[11px] uppercase tracking-[0.04em] text-muted-foreground">
                  {selected.size > 0
                    ? `${selected.size} selected`
                    : `Select all on this page`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {refreshing && feedbacks.length > 0 ? (
                  <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[10.5px] font-medium text-lapis" role="status">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    <span className="hidden sm:inline">Updating results</span>
                  </span>
                ) : null}
                <div className="hidden items-center gap-2 sm:flex">
                <span className="font-mono text-[10px] text-muted-foreground">
                  Click row to inspect · [j/k] move · [c] fix spec · [s] ship
                </span>
                <button
                  type="button"
                  onClick={dispatchOpenShortcutsModal}
                  aria-label="Open keyboard shortcuts"
                  title="Keyboard shortcuts (?)"
                  className="inline-flex h-6 items-center gap-1 border border-border bg-background px-1.5 font-mono text-[10px] font-medium text-muted-foreground transition-colors hover:border-lapis/40 hover:bg-lapis-soft hover:text-lapis"
                >
                  <Keyboard className="h-3 w-3" />
                  ?
                </button>
              </div>
              </div>
            </div>

            {feedbacks.map((fb, index) => (
              <FeedbackInboxRow
                key={fb.id}
                fb={fb}
                selected={selected.has(fb.id)}
                active={activeFeedback?.id === fb.id}
                onToggle={() => toggleSelect(fb.id)}
                onSelectActive={() => {
                  setActiveRowId(fb.id)
                  setInspectorOpen(true)
                }}
                returnTo={returnTo}
                tourTarget={index === 0}
              />
            ))}
          </div>
        )}
      </section>

      <FeedbackTriagePreviewPane
        feedback={activeFeedback}
        open={inspectorOpen && Boolean(activeFeedback)}
        onClose={() => setInspectorOpen(false)}
        returnTo={returnTo}
        copiedFixSpec={Boolean(activeFeedback && copiedFixSpecId === activeFeedback.id)}
        updatingStatus={Boolean(activeFeedback && quickUpdatingId === activeFeedback.id)}
        onCopyFixSpec={(fb) => void handleCopyAgentFixSpec(fb)}
        onQuickStatus={(fb, nextStatus) => void handleQuickStatusChange(fb, nextStatus)}
      />

      {/* ─── Pagination ──────────────────────────────────── */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-1">
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            disabled={page <= 1}
            onClick={() => updateParams({ page: String(page - 1) })}
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>

          {buildPageRange(page, totalPages).map((p, i) =>
            p === null ? (
              <span key={`gap-${i}`} className="px-1 text-xs text-muted-foreground">
                …
              </span>
            ) : (
              <Button
                key={p}
                variant={p === page ? 'default' : 'outline'}
                size="icon"
                className="h-8 w-8 text-xs"
                onClick={() => updateParams({ page: String(p) })}
              >
                {p}
              </Button>
            )
          )}

          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            disabled={page >= totalPages}
            onClick={() => updateParams({ page: String(page + 1) })}
            aria-label="Next page"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* ─── Floating Bulk Action Bar ────────────────────── */}
      {selected.size > 0 && bulkPortalReady && createPortal(<div
        data-toast-clearance
        role="region"
        aria-label="Bulk feedbacks actions"
        className="fixed bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] left-1/2 z-30 w-[calc(100vw-1.5rem)] max-w-5xl -translate-x-1/2 md:bottom-6 md:left-[calc(50%+128px)] md:max-w-[calc(100vw-288px)]"
      >
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border bg-background px-3 py-2 shadow-xl ring-1 ring-black/5 dark:ring-white/5">
          <span className="shrink-0 pl-1 pr-2 text-xs font-semibold">
            {selected.size} selected
          </span>
          <div className="h-4 w-px bg-border" />
          {confirmingDelete ? (
            <>
              <span role="alert" className="px-2 text-xs text-destructive">
                Permanently delete the selected feedback, notes, and media? This cannot be undone.
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="h-8"
                disabled={bulkLoading}
                onClick={() => setConfirmingDelete(false)}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                size="sm"
                className="h-8 gap-1.5"
                disabled={bulkLoading}
                onClick={() => void bulkDelete()}
              >
                {bulkLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                Delete permanently
              </Button>
            </>
          ) : (
          <>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 shrink-0 gap-1.5 rounded-full px-3 text-[11px] font-medium"
            disabled={bulkLoading}
            onClick={() => bulkUpdateStatus('reviewed')}
          >
            <CheckCircle className="h-3.5 w-3.5 text-emerald-500" />
            Review
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 shrink-0 gap-1.5 rounded-full px-3 text-[11px] font-medium"
            disabled={bulkLoading}
            onClick={() => bulkUpdateStatus('planned')}
          >
            <ClipboardList className="h-3.5 w-3.5 text-primary" />
            Plan
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 shrink-0 gap-1.5 rounded-full px-3 text-[11px] font-medium text-emerald-700 hover:text-emerald-700 dark:text-live dark:hover:text-live"
            disabled={bulkLoading}
            onClick={() => bulkUpdateStatus('closed')}
          >
            <CheckCircle className="h-3.5 w-3.5" />
            Ship / close
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 shrink-0 gap-1.5 rounded-full px-3 text-[11px] font-medium"
            disabled={bulkLoading}
            onClick={() => void bulkUpdateReadState(selectedHasUnread ? 'read' : 'unread')}
          >
            {selectedHasUnread
              ? <Eye className="h-3.5 w-3.5 text-muted-foreground" />
              : <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />}
            Mark {selectedHasUnread ? 'read' : 'unread'}
          </Button>
          <div className="h-4 w-px bg-border" />
          <Input
            value={bulkTagInput}
            onChange={(e) => setBulkTagInput(e.target.value)}
            placeholder="tag"
            aria-label="Tag for selected feedbacks"
            className="h-8 w-28 shrink-0 rounded-full px-2.5 text-[12px]"
          />
          <Button
            variant="ghost"
            size="sm"
            className="h-8 shrink-0 gap-1.5 rounded-full px-3 text-[11px] font-medium"
            disabled={bulkLoading || !bulkTagInput.trim()}
            onClick={() => bulkUpdateTags('add')}
          >
            Add tag
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 shrink-0 gap-1.5 rounded-full px-3 text-[11px] font-medium"
            disabled={bulkLoading || !bulkTagInput.trim()}
            onClick={() => bulkUpdateTags('remove')}
          >
            Remove tag
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 shrink-0 gap-1.5 rounded-full px-3 text-[11px] font-medium text-destructive hover:text-destructive"
            disabled={bulkLoading}
            onClick={() => setConfirmingDelete(true)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </Button>
          <div className="h-4 w-px bg-border" />
          <button
            onClick={clearBulkSelection}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            aria-label="Deselect all"
          >
            <X className="h-3.5 w-3.5" />
          </button>
          {bulkLoading && (
            <Loader2 className="ml-1 h-3.5 w-3.5 animate-spin text-muted-foreground" />
          )}
          </>
          )}
        </div>
      </div>, document.body)}
      {projectId && projectId !== 'all' && (
        <ImportFeedbackDrawer
          open={importOpen}
          onClose={() => setImportOpen(false)}
          projectId={projectId}
          onImported={() => {
            void fetchFeedback()
            window.dispatchEvent(new CustomEvent('feedbacks:unread-count-changed'))
          }}
        />
      )}
    </div>
  )
}

/* ─── Helpers ────────────────────────────────────────────── */

function buildPageRange(current: number, total: number): (number | null)[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)

  const pages: (number | null)[] = []
  const addPage = (n: number) => pages.push(n)
  const addGap = () => pages.push(null)

  addPage(1)
  if (current > 3) addGap()
  for (let p = Math.max(2, current - 1); p <= Math.min(total - 1, current + 1); p++) {
    addPage(p)
  }
  if (current < total - 2) addGap()
  addPage(total)

  return pages
}
