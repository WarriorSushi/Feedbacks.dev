'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  ArrowUp,
  Bug,
  ExternalLink,
  EyeOff,
  Lightbulb,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Smile,
} from 'lucide-react'
import type { BoardReport } from '@/lib/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CustomSelect } from '@/components/ui/custom-select'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { toast } from '@/hooks/use-toast'
import { ImportFeedbackDrawer } from '@/components/import-feedback-drawer'
import { cn, formatRelativeTime } from '@/lib/utils'

interface BoardPostReply {
  id: string
  content: string
  created_at: string
}

interface BoardPostItem {
  id: string
  message: string
  type: string
  status: string
  priority: string | null
  vote_count: number
  email: string | null
  is_public: boolean
  created_at: string
  updated_at: string
  replies: BoardPostReply[]
}

interface PrivateCandidateItem {
  id: string
  message: string
  type: string
  status: string
  priority: string | null
  vote_count: number
  email: string | null
  is_public: boolean
  created_at: string
  updated_at: string
}

interface BoardPostsStats {
  totalPosts: number
  totalVotes: number
  totalReplies: number
  plannedCount: number
  inProgressCount: number
  shippedCount: number
}

interface BoardManageViewProps {
  projectId: string
  boardUrl: string
  canOpenBoard: boolean
  followerCount: number
  watchCount: number
  reports: BoardReport[]
  reportBusyId: string | null
  openReportCount: number
  onReportStatusUpdate: (reportId: string, status: 'resolved' | 'dismissed') => Promise<void>
  onSwitchToDesigner: () => void
}

type FilterValue = 'all' | 'idea' | 'bug' | 'planned' | 'in_progress' | 'closed'
type SortValue = 'votes' | 'newest'

const STATUS_OPTIONS = [
  { value: 'new', label: 'New' },
  { value: 'reviewed', label: 'Reviewed' },
  { value: 'planned', label: 'Planned' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'closed', label: 'Shipped' },
]

function TypeIcon({ type }: { type: string }) {
  if (type === 'bug') return <Bug className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
  if (type === 'idea') return <Lightbulb className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
  if (type === 'praise') return <Smile className="h-3.5 w-3.5 text-emerald-700 dark:text-live" />
  return <MessageSquare className="h-3.5 w-3.5 text-lapis" />
}

export function BoardManageView({
  projectId,
  boardUrl,
  canOpenBoard,
  followerCount,
  watchCount,
  reports,
  reportBusyId,
  openReportCount,
  onReportStatusUpdate,
  onSwitchToDesigner,
}: BoardManageViewProps) {
  const [posts, setPosts] = React.useState<BoardPostItem[]>([])
  const [privateCandidates, setPrivateCandidates] = React.useState<PrivateCandidateItem[]>([])
  const [stats, setStats] = React.useState<BoardPostsStats>({
    totalPosts: 0,
    totalVotes: 0,
    totalReplies: 0,
    plannedCount: 0,
    inProgressCount: 0,
    shippedCount: 0,
  })
  const [loading, setLoading] = React.useState(true)
  const [importOpen, setImportOpen] = React.useState(false)
  const [loadError, setLoadError] = React.useState('')
  const [filter, setFilter] = React.useState<FilterValue>('all')
  const [sort, setSort] = React.useState<SortValue>('votes')
  const [search, setSearch] = React.useState('')
  const [busyId, setBusyId] = React.useState<string | null>(null)
  const [replyOpenId, setReplyOpenId] = React.useState<string | null>(null)
  const [replyDraft, setReplyDraft] = React.useState('')
  const [replySubmittingId, setReplySubmittingId] = React.useState<string | null>(null)

  const loadPosts = React.useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/board/posts`, {
        cache: 'no-store',
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok) {
        setLoadError(payload?.error || 'Could not load public board posts.')
        return
      }
      setPosts(Array.isArray(payload?.posts) ? payload.posts : [])
      setPrivateCandidates(Array.isArray(payload?.privateCandidates) ? payload.privateCandidates : [])
      if (payload?.stats) setStats(payload.stats)
    } catch {
      setLoadError('Could not load public board posts. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }, [projectId])

  React.useEffect(() => {
    void loadPosts()
  }, [loadPosts])

  const filteredPosts = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = posts.filter((post) => {
      if (filter === 'idea' && post.type !== 'idea') return false
      if (filter === 'bug' && post.type !== 'bug') return false
      if ((filter === 'planned' || filter === 'in_progress' || filter === 'closed') && post.status !== filter) return false
      if (q && !post.message.toLowerCase().includes(q) && !(post.email || '').toLowerCase().includes(q)) return false
      return true
    })
    return [...list].sort((a, b) => {
      if (sort === 'newest') return Date.parse(b.created_at) - Date.parse(a.created_at)
      if (b.vote_count !== a.vote_count) return b.vote_count - a.vote_count
      return Date.parse(b.created_at) - Date.parse(a.created_at)
    })
  }, [posts, filter, search, sort])

  const handleStatusChange = async (post: BoardPostItem, nextStatus: string) => {
    const previous = posts
    setBusyId(post.id)
    setPosts((curr) => curr.map((item) => (item.id === post.id ? { ...item, status: nextStatus } : item)))
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/board/posts`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feedback_id: post.id, action: 'status', status: nextStatus }),
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error(payload?.error || 'Could not update status.')
      toast({ title: 'Post status updated' })
    } catch (error) {
      setPosts(previous)
      toast({
        title: 'Status was not saved',
        description: error instanceof Error ? error.message : 'Try again.',
        variant: 'destructive',
      })
    } finally {
      setBusyId(null)
    }
  }

  const handleHidePost = async (post: BoardPostItem) => {
    const previousPosts = posts
    const previousCandidates = privateCandidates
    const previousStats = stats
    setBusyId(post.id)
    setPosts((curr) => curr.filter((item) => item.id !== post.id))
    setPrivateCandidates((curr) => [{ ...post, is_public: false }, ...curr].slice(0, 25))
    setStats((curr) => ({
      ...curr,
      totalPosts: Math.max(0, curr.totalPosts - 1),
      totalVotes: Math.max(0, curr.totalVotes - post.vote_count),
      totalReplies: Math.max(0, curr.totalReplies - post.replies.length),
    }))
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/board/posts`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feedback_id: post.id, action: 'visibility', is_public: false }),
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error(payload?.error || 'Could not hide post.')
      toast({ title: 'Hidden from public page' })
    } catch (error) {
      setPosts(previousPosts)
      setPrivateCandidates(previousCandidates)
      setStats(previousStats)
      toast({
        title: 'Could not hide post',
        description: error instanceof Error ? error.message : 'Try again.',
        variant: 'destructive',
      })
    } finally {
      setBusyId(null)
    }
  }

  const handleShowCandidate = async (candidate: PrivateCandidateItem) => {
    const previousPosts = posts
    const previousCandidates = privateCandidates
    const previousStats = stats
    setBusyId(candidate.id)
    setPrivateCandidates((curr) => curr.filter((item) => item.id !== candidate.id))
    setPosts((curr) => [{ ...candidate, is_public: true, replies: [] }, ...curr])
    setStats((curr) => ({
      ...curr,
      totalPosts: curr.totalPosts + 1,
      totalVotes: curr.totalVotes + candidate.vote_count,
    }))
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/board/posts`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feedback_id: candidate.id, action: 'visibility', is_public: true }),
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error(payload?.error || 'Could not publish post to board.')
      toast({ title: 'Published to public page' })
    } catch (error) {
      setPosts(previousPosts)
      setPrivateCandidates(previousCandidates)
      setStats(previousStats)
      toast({
        title: 'Could not publish post',
        description: error instanceof Error ? error.message : 'Try again.',
        variant: 'destructive',
      })
    } finally {
      setBusyId(null)
    }
  }

  const handleSubmitReply = async (post: BoardPostItem) => {
    const trimmed = replyDraft.trim()
    if (!trimmed || replySubmittingId) return
    setReplySubmittingId(post.id)
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/board/posts`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feedback_id: post.id, action: 'reply', reply: trimmed }),
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok || !payload?.reply) throw new Error(payload?.error || 'Could not post reply.')
      setPosts((curr) =>
        curr.map((item) =>
          item.id === post.id
            ? { ...item, replies: [...item.replies, payload.reply as BoardPostReply] }
            : item,
        ),
      )
      setStats((curr) => ({ ...curr, totalReplies: curr.totalReplies + 1 }))
      setReplyDraft('')
      setReplyOpenId(null)
      toast({ title: 'Official reply published' })
    } catch (error) {
      toast({
        title: 'Reply was not posted',
        description: error instanceof Error ? error.message : 'Try again.',
        variant: 'destructive',
      })
    } finally {
      setReplySubmittingId(null)
    }
  }

  const openReports = reports.filter((report) => report.status === 'open')

  return (
    <div className="space-y-5">
      {!canOpenBoard ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-foreground">
          <p>
            Your public page is still a draft. Publish it in <strong>Board Designer</strong> so users can visit and upvote posts.
          </p>
          <Button type="button" size="sm" variant="outline" onClick={onSwitchToDesigner} className="h-8 text-xs">
            Open Board Designer
          </Button>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button type="button" size="sm" variant="outline" onClick={() => setImportOpen(true)} className="h-8 text-xs">
          Import from Canny / GitHub
        </Button>
      </div>

      {/* 4-Column Summary KPI Strip */}
      <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-border bg-card shadow-[var(--shadow-card)] lg:grid-cols-4">
        {[
          { label: 'Public posts', value: stats.totalPosts, sub: `${stats.plannedCount} planned · ${stats.inProgressCount} active` },
          { label: 'Total upvotes', value: stats.totalVotes, sub: `${stats.shippedCount} shipped` },
          { label: 'Official replies', value: stats.totalReplies, sub: 'Visible on public page' },
          { label: 'Audience', value: followerCount, sub: `${watchCount} post watches${openReportCount > 0 ? ` · ${openReportCount} reports` : ''}` },
        ].map((metric, idx) => (
          <div
            key={metric.label}
            className={cn(
              'border-b border-border px-4 py-3.5 lg:border-b-0 lg:border-r lg:last:border-r-0',
              idx % 2 === 0 && 'border-r',
              idx >= 2 && 'border-b-0',
            )}
          >
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              {metric.label}
            </p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-foreground">
              {metric.value}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">{metric.sub}</p>
          </div>
        ))}
      </div>

      {/* Filters, Sort & Search */}
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 shadow-[var(--shadow-card)] lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1">
          {([
            { id: 'all', label: `All (${posts.length})` },
            { id: 'idea', label: 'Ideas' },
            { id: 'bug', label: 'Bugs' },
            { id: 'planned', label: 'Planned' },
            { id: 'in_progress', label: 'In progress' },
            { id: 'closed', label: 'Shipped' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={cn(
                'cursor-pointer border px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.04em] transition-colors',
                filter === tab.id
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border/70 bg-surface-soft/75 text-muted-foreground hover:border-border hover:text-foreground dark:bg-surface-inset/70',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1 sm:flex-initial">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search public posts..."
              aria-label="Search public posts"
              className="h-8 pl-8 text-xs"
            />
          </div>
          <div className="w-[144px]">
            <CustomSelect<SortValue>
              ariaLabel="Sort public posts"
              mono
              triggerClassName="h-8 text-xs"
              value={sort}
              onChange={setSort}
              options={[
                { value: 'votes', label: 'Most upvoted' },
                { value: 'newest', label: 'Newest' },
              ]}
            />
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => void loadPosts()} className="h-8 gap-1.5 text-xs">
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Main Public Posts List */}
      <section className="overflow-hidden rounded-lg border border-border bg-card shadow-[var(--shadow-card)]">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-raised/85 px-4 py-2.5">
          <h2 className="text-xs font-semibold text-foreground">Live posts &amp; upvotes</h2>
          {canOpenBoard ? (
            <a
              href={boardUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-lapis hover:underline"
            >
              Open public page
              <ExternalLink className="h-3 w-3" />
            </a>
          ) : null}
        </header>

        {loading ? (
          <div role="status" aria-label="Loading public posts" className="divide-y divide-border">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="flex items-start gap-3 px-4 py-4">
                <div className="skeleton h-12 w-12 shrink-0" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="skeleton h-4 w-2/3" />
                  <div className="skeleton h-3 w-1/3" />
                </div>
                <div className="skeleton h-8 w-28 shrink-0" />
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
            <p className="text-sm font-medium text-destructive">{loadError}</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void loadPosts()}>
              Retry
            </Button>
          </div>
        ) : filteredPosts.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <p className="text-sm font-semibold text-foreground">
              {posts.length === 0 ? 'No public posts yet' : 'No posts match your filters'}
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
              {posts.length === 0
                ? 'Publish feedbacks from the list below so visitors can view and upvote them on your public page.'
                : 'Try clearing your search or switching the filter pill.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filteredPosts.map((post) => {
              const replyOpen = replyOpenId === post.id
              return (
                <div key={post.id} className="p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                    <div className="flex h-12 w-14 shrink-0 flex-col items-center justify-center rounded-md border border-border bg-surface-soft/75 font-mono dark:bg-surface-inset">
                      <ArrowUp className="h-3.5 w-3.5 text-lapis" />
                      <span className="text-xs font-bold tabular-nums text-foreground">{post.vote_count}</span>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <TypeIcon type={post.type} />
                        <Badge variant="outline" className="font-mono text-[10px] uppercase">
                          {post.type}
                        </Badge>
                        {post.email ? (
                          <span className="truncate text-[11px] text-muted-foreground">{post.email}</span>
                        ) : null}
                        <span suppressHydrationWarning className="font-mono text-[10.5px] text-muted-foreground">
                          {formatRelativeTime(post.created_at)}
                        </span>
                      </div>

                      <p className="whitespace-pre-wrap break-words text-sm leading-6 text-foreground">
                        {post.message}
                      </p>

                      {post.replies.length > 0 ? (
                        <div className="mt-2 space-y-1.5">
                          {post.replies.map((reply) => (
                            <div key={reply.id} className="rounded-md border border-border bg-surface-soft/65 px-3 py-2 text-xs dark:bg-surface-inset/60">
                              <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-lapis">
                                <span className="font-semibold uppercase tracking-wider">Official reply</span>
                                <span suppressHydrationWarning className="text-muted-foreground">
                                  {formatRelativeTime(reply.created_at)}
                                </span>
                              </div>
                              <p className="mt-1 whitespace-pre-wrap text-foreground/90">{reply.content}</p>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:flex-col sm:items-end">
                      <div className="w-[140px]">
                        <CustomSelect
                          ariaLabel="Post status"
                          mono
                          triggerClassName="h-8 text-xs"
                          value={post.status}
                          disabled={busyId === post.id}
                          onChange={(value) => void handleStatusChange(post, value)}
                          options={STATUS_OPTIONS}
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 px-2 text-[11px]"
                          onClick={() => {
                            if (replyOpen) {
                              setReplyOpenId(null)
                              setReplyDraft('')
                            } else {
                              setReplyOpenId(post.id)
                              setReplyDraft('')
                            }
                          }}
                        >
                          <MessageSquare className="mr-1 h-3 w-3" />
                          Reply
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                          disabled={busyId === post.id}
                          onClick={() => void handleHidePost(post)}
                        >
                          <EyeOff className="mr-1 h-3 w-3" />
                          Hide
                        </Button>
                        <Button type="button" variant="ghost" size="sm" asChild className="h-7 px-2 text-[11px] text-lapis">
                          <Link href={`/feedback/${post.id}`}>
                            Inbox
                            <ExternalLink className="ml-1 h-3 w-3" />
                          </Link>
                        </Button>
                      </div>
                    </div>
                  </div>

                  {replyOpen ? (
                    <div className="mt-3 space-y-2 border-t border-border/70 pt-3 sm:pl-[68px]">
                      <Textarea
                        value={replyDraft}
                        onChange={(event) => setReplyDraft(event.target.value)}
                        rows={2}
                        maxLength={2000}
                        placeholder="Write an official team reply visible on your public page..."
                        aria-label="Official team reply"
                        className="text-xs dark:bg-surface-inset"
                      />
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          className="h-8 gap-1.5 text-xs"
                          disabled={!replyDraft.trim() || replySubmittingId === post.id}
                          onClick={() => void handleSubmitReply(post)}
                        >
                          {replySubmittingId === post.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Send className="h-3.5 w-3.5" />
                          )}
                          Post official reply
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 text-xs"
                          onClick={() => {
                            setReplyOpenId(null)
                            setReplyDraft('')
                          }}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Add Existing Private Feedbacks to Public Board */}
      {privateCandidates.length > 0 ? (
        <section className="overflow-hidden rounded-lg border border-border bg-card shadow-[var(--shadow-card)]">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-raised/85 px-4 py-2.5">
            <h2 className="text-xs font-semibold text-foreground">
              Add from Feedbacks Inbox ({privateCandidates.length})
            </h2>
            <span className="text-[11px] text-muted-foreground">Publish private items so users can upvote them</span>
          </header>
          <div className="divide-y divide-border">
            {privateCandidates.slice(0, 10).map((item) => (
              <div key={item.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <TypeIcon type={item.type} />
                    <p className="truncate text-xs font-medium text-foreground">{item.message}</p>
                  </div>
                  <p suppressHydrationWarning className="mt-0.5 font-mono text-[10.5px] text-muted-foreground">
                    {item.type} · {item.status} · {formatRelativeTime(item.created_at)}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 shrink-0 gap-1.5 text-xs"
                  disabled={busyId === item.id}
                  onClick={() => void handleShowCandidate(item)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Show on board
                </Button>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Moderation Reports */}
      {openReports.length > 0 ? (
        <section className="overflow-hidden rounded-lg border border-destructive/40 bg-card shadow-[var(--shadow-card)]">
          <header className="flex items-center gap-2 border-b border-destructive/30 bg-destructive/10 px-4 py-2.5">
            <ShieldAlert className="h-4 w-4 text-destructive" />
            <h2 className="text-xs font-semibold text-foreground">
              Open moderation reports ({openReports.length})
            </h2>
          </header>
          <div className="divide-y divide-border">
            {openReports.map((report) => (
              <div key={report.id} className="flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-semibold text-foreground">{report.reason}</p>
                  {report.details ? <p className="text-xs text-muted-foreground">{report.details}</p> : null}
                  <p suppressHydrationWarning className="font-mono text-[10.5px] text-muted-foreground">
                    {report.target_type} · {formatRelativeTime(report.created_at)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs"
                    disabled={reportBusyId === report.id}
                    onClick={() => void onReportStatusUpdate(report.id, 'resolved')}
                  >
                    Resolve
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-8 text-xs text-muted-foreground"
                    disabled={reportBusyId === report.id}
                    onClick={() => void onReportStatusUpdate(report.id, 'dismissed')}
                  >
                    Dismiss
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
      <ImportFeedbackDrawer
        open={importOpen}
        onClose={() => setImportOpen(false)}
        projectId={projectId}
        onImported={() => void loadPosts()}
      />
    </div>
  )
}
