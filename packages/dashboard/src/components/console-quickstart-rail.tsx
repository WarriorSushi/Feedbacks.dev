'use client'

import * as React from 'react'
import Link from 'next/link'
import { ArrowUpRight, BookOpen, Check, Copy, FileCode2, KeyRound } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ConsoleQuickstartRailProps {
  projectId?: string
  projectName?: string
  appOrigin: string
  totalFeedback: number
  typeBreakdown: Array<{ type: string; count: number; pct: number }>
  feedbackHref: string
}

export function ConsoleQuickstartRail({
  projectId,
  projectName,
  appOrigin,
  totalFeedback,
  typeBreakdown,
  feedbackHref,
}: ConsoleQuickstartRailProps) {
  const [copied, setCopied] = React.useState(false)

  const mcpUrl = `${appOrigin}/api/mcp`
  const apiHubHref = projectId ? `/projects/${encodeURIComponent(projectId)}/api` : '/projects/new'
  const installHref = projectId ? `/projects/${encodeURIComponent(projectId)}/install` : '/projects/new'

  const agentPrompt = [
    `# Connect ${projectName || 'this repo'} to feedbacks.dev`,
    `claude mcp add --transport http feedbacks \\`,
    `  ${mcpUrl} \\`,
    `  --header "Authorization: Bearer fb_live_YOUR_KEY"`,
    '',
    '# Tools available (23):',
    '# list_top_signals, get_agent_fix_packet,',
    '# configure_feedback_form, mark_shipped_and_notify',
  ].join('\n')

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(agentPrompt)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard unavailable.
    }
  }

  return (
    <aside className="space-y-5">
      {/* Elevated Quickstart Card with non-overlapping header Copy bar */}
      <div className="border border-border bg-card shadow-[var(--shadow-card)]">
        <div className="flex items-baseline justify-between gap-2 border-b border-border px-5 py-4">
          <h2 className="text-base font-medium tracking-[-0.02em] text-foreground">Quickstart</h2>
          <Link
            href={apiHubHref}
            className="inline-flex items-center gap-1 text-xs font-medium text-lapis hover:underline"
          >
            Agent setup
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="p-4">
          <div className="overflow-hidden border border-border bg-surface-code text-surface-code-foreground">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#222224] px-3 py-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-zinc-300">
                REMOTE MCP · 23 TOOLS
              </span>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex h-6 items-center gap-1.5 border border-white/15 bg-white px-2.5 text-[11px] font-medium text-black transition-all hover:border-flamingo hover:bg-flamingo active:scale-[0.97]"
              >
                {copied ? <Check className="h-3 w-3 text-live" /> : <Copy className="h-3 w-3" />}
                {copied ? 'Copied' : 'Copy prompt'}
              </button>
            </div>
            <pre className="max-h-[220px] overflow-y-auto p-3.5 font-mono text-[11px] leading-[1.6] text-surface-code-foreground whitespace-pre-wrap break-words">
              {agentPrompt}
            </pre>
          </div>

          <div className="mt-3 flex items-center justify-between text-xs">
            <a
              href="/llms.txt"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-mono text-[11px] text-lapis hover:underline"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              llms.txt
            </a>
            <Link href={installHref} className="font-medium text-lapis hover:underline">
              Web &amp; Mobile SDK
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 divide-x divide-border border-t border-border">
          <Link
            href={apiHubHref}
            className="group flex flex-col gap-1.5 p-4 transition-colors hover:bg-lapis-soft"
          >
            <KeyRound className="h-4 w-4 text-lapis" />
            <span className="text-xs font-medium text-foreground group-hover:text-lapis">
              MCP &amp; API keys
            </span>
          </Link>
          <Link
            href="/docs"
            className="group flex flex-col gap-1.5 p-4 transition-colors hover:bg-lapis-soft"
          >
            <BookOpen className="h-4 w-4 text-lapis" />
            <span className="text-xs font-medium text-foreground group-hover:text-lapis">
              Documentation
            </span>
          </Link>
        </div>
      </div>

      {/* Signal Breakdown Card */}
      <div className="border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-foreground">Signal mix</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {totalFeedback > 0 ? `${totalFeedback} total reports` : 'Waiting for first signal'}
            </p>
          </div>
          <Link href={feedbackHref} className="text-xs font-medium text-lapis hover:underline">
            View
          </Link>
        </div>

        {typeBreakdown.length === 0 ? (
          <div className="mt-4 border border-dashed border-border bg-surface-soft px-3 py-5 text-center text-xs text-muted-foreground">
            No feedback data yet
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {typeBreakdown.map(({ type, count, pct }) => (
              <div key={type}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="capitalize text-foreground">{type}</span>
                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                    {count} ({pct}%)
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden bg-muted">
                  <div
                    className={cn(
                      'h-full transition-all duration-300',
                      type === 'bug'
                        ? 'bg-vermillion'
                        : type === 'idea'
                          ? 'bg-lapis'
                          : type === 'praise'
                            ? 'bg-live'
                            : 'bg-flamingo',
                    )}
                    style={{ width: `${Math.max(pct, 4)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  )
}
