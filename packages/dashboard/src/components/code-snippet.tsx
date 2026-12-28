'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { CopyButton } from '@/components/copy-button'

interface CodeTab {
  label: string
  code: string
  language: string
}

interface CodeSnippetProps {
  tabs: CodeTab[]
  className?: string
  wrap?: boolean
  maxHeightClassName?: string
  onCopied?: () => void
}

export function CodeSnippet({ tabs, className, wrap = false, maxHeightClassName, onCopied }: CodeSnippetProps) {
  const [activeTab, setActiveTab] = React.useState(0)

  return (
    <div className={cn('min-w-0 max-w-full overflow-hidden border border-border bg-surface-code text-surface-code-foreground', className)}>
      <div className="flex min-h-10 items-center justify-between gap-3 border-b border-white/10 bg-[#222224] px-2.5">
        <div className="flex min-w-0 items-center">
          {tabs.length > 1 ? (
            <div className="flex min-w-0">
              {tabs.map((tab, i) => (
                <button
                  key={tab.label}
                  onClick={() => setActiveTab(i)}
                  className={cn(
                    'min-h-10 border-b-2 px-3 text-xs font-medium transition-colors',
                    i === activeTab
                      ? 'border-flamingo text-white'
                      : 'border-transparent text-zinc-400 hover:text-zinc-100',
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          ) : (
            <span className="truncate px-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-zinc-300">
              {tabs[activeTab].label}
            </span>
          )}
        </div>
        <CopyButton
          value={tabs[activeTab].code}
          label="Copy code"
          copiedLabel="Copied"
          size="sm"
          onCopied={onCopied}
          className="h-7 shrink-0 border border-white/15 bg-white/10 px-2.5 text-xs text-zinc-100 shadow-none hover:bg-white/20 hover:text-white"
        />
      </div>
      <div>
        <pre
          tabIndex={0}
          aria-label={`${tabs[activeTab].label} code`}
          className={cn(
            'p-4 text-[13px] leading-6 text-surface-code-foreground',
            wrap ? 'overflow-x-hidden overflow-y-auto whitespace-pre-wrap break-words' : 'overflow-x-auto',
            maxHeightClassName,
          )}
        >
          <code className="font-mono text-surface-code-foreground">
            {tabs[activeTab].code}
          </code>
        </pre>
      </div>
    </div>
  )
}
