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
    `Connect this repo to feedbacks.dev${projectName ? ` (${projectName})` : ''}:`,
    '',
    '1. Add Hosted Remote MCP (21 tools):',
    `   claude mcp add --transport http feedbacks ${mcpUrl} \\`,
    '     --header "Authorization: Bearer fb_live_YOUR_KEY"',
    '',
    '2. Or call tools directly in Cursor / Codex / ChatGPT:',
    `   URL: ${mcpUrl}`,
    '   Tools: list_top_signals, get_agent_fix_packet,',
    '          check_known_issues, mark_shipped_and_notify',
    '',
    '3. Pass customer MRR from your app shell:',
    '   window.Feedbacks?.identify({',
    '     userId, email, company, plan, mrr',
    '   })',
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
    <aside className="flex flex-col border border-border bg-card lg:border-l lg:border-t-0">
      {/* Quickstart Header */}
      <div className="flex items-baseline justify-between gap-2 border-b border-border px-4 py-4">
        <h2 className="text-title-lg font-display text-foreground">Quickstart</h2>
        <Link
          href={apiHubHref}
          className="inline-flex items-center gap-1 text-xs font-medium text-lapis hover:underline"
        >
          Agent setup
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Scrollable Space Mono Agent Prompt Box + Floating Copy CTA */}
      <div className="relative border-b border-border p-4">
        <div className="relative border border-border bg-surface-soft/70">
          <pre className="max-h-[250px] overflow-y-auto p-3.5 pb-12 font-mono text-[11.5px] leading-[1.6] text-foreground/85 whitespace-pre-wrap break-words">
            {agentPrompt}
          </pre>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-end bg-gradient-to-t from-surface-soft via-surface-soft/90 to-transparent p-2.5">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="pointer-events-auto inline-flex h-8 items-center gap-1.5 bg-primary px-3 text-xs font-medium text-primary-foreground transition-all hover:opacity-90 active:scale-[0.97]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-live" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied Prompt' : 'Copy Agent Prompt'}
            </button>
          </div>
        </div>

        {/* llms.txt / Widget Install quick link row */}
        <div className="mt-3 flex items-center justify-between text-xs">
          <a
            href="/llms.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-mono text-[11.5px] text-lapis hover:underline"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            llms.txt
          </a>
          <Link
            href={installHref}
            className="font-medium text-lapis hover:underline"
          >
            Widget snippet
          </Link>
        </div>
      </div>

      {/* 2-Col Quick Action Tiles (mirrors TypeSafe API key | Documentation) */}
      <div className="grid grid-cols-2 divide-x divide-border border-b border-border">
        <Link
          href={apiHubHref}
          className="group flex flex-col gap-2 p-4 transition-colors hover:bg-lapis-soft"
        >
          <KeyRound className="h-4 w-4 text-lapis" />
          <span className="text-xs font-medium text-foreground group-hover:text-lapis">
            MCP &amp; API keys
          </span>
        </Link>
        <Link
          href="/docs"
          className="group flex flex-col gap-2 p-4 transition-colors hover:bg-lapis-soft"
        >
          <BookOpen className="h-4 w-4 text-lapis" />
          <span className="text-xs font-medium text-foreground group-hover:text-lapis">
            Documentation
          </span>
        </Link>
      </div>

      {/* Signal / Type Breakdown (mirrors TypeSafe Usage card) */}
      <div className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-foreground">Signal breakdown</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {totalFeedback > 0 ? `${totalFeedback} total reports` : 'Waiting for first signal'}
            </p>
          </div>
          <Link href={feedbackHref} className="text-xs font-medium text-lapis hover:underline">
            View
          </Link>
        </div>

        {typeBreakdown.length === 0 ? (
          <div className="mt-4 border border-dashed border-border bg-surface-soft/50 px-3 py-6 text-center text-xs text-muted-foreground">
            No feedback data yet
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {typeBreakdown.map(({ type, count, pct }) => (
              <div key={type}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="capitalize text-foreground/85">{type}</span>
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
