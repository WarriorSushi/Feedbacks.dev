import type { ReactNode } from 'react'
import Link from 'next/link'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
  meta,
  className,
}: {
  eyebrow?: string
  title: string
  description?: string
  action?: ReactNode
  meta?: ReactNode
  className?: string
}) {
  return (
    <header className={cn('workspace-page-header flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1.5 inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            <span aria-hidden="true" className="h-2 w-2 bg-flamingo border border-ink dark:border-flamingo" />
            {eyebrow}
          </p>
        )}
        <h1 className="font-display [overflow-wrap:anywhere] text-2xl font-bold tracking-[-0.04em] text-foreground sm:text-[2rem] sm:leading-[1.02]">
          {title}
        </h1>
        {description && (
          <p className="mt-2 max-w-[68ch] text-sm leading-6 text-muted-foreground">
            {description}
          </p>
        )}
        {meta && <div className="mt-3">{meta}</div>}
      </div>
      {action && <div className="w-full shrink-0 sm:w-auto">{action}</div>}
    </header>
  )
}

export function SectionPanel({
  title,
  description,
  action,
  children,
  className,
  contentClassName,
  dataTour,
}: {
  title?: string
  description?: string
  action?: ReactNode
  children: ReactNode
  className?: string
  contentClassName?: string
  dataTour?: string
}) {
  return (
    <section data-tour={dataTour} className={cn('workspace-panel overflow-hidden rounded-lg border border-border bg-card shadow-[var(--shadow-card)]', className)}>
      {(title || description || action) && (
        <header className="relative flex flex-col gap-3 border-b bg-surface-raised/70 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            {title && <h2 className="font-display text-sm font-bold tracking-[-0.01em] text-foreground">{title}</h2>}
            {description && <p className="mt-1 max-w-[68ch] text-sm leading-5 text-muted-foreground">{description}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className={cn('p-5', contentClassName)}>{children}</div>
    </section>
  )
}

export function StatusDot({
  tone = 'neutral',
  className,
}: {
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info'
  className?: string
}) {
  const tones = {
    neutral: 'bg-muted-foreground/55',
    success: 'bg-live',
    warning: 'bg-amber-500',
    danger: 'bg-destructive',
    info: 'bg-flamingo',
  }

  return <span aria-hidden="true" className={cn('h-2 w-2 shrink-0 rounded-none', tones[tone], className)} />
}

export function CompactSteps({
  steps,
  activeIndex,
  className,
}: {
  steps: Array<{ label: string; href?: string }>
  activeIndex: number
  className?: string
}) {
  return (
    <ol className={cn('flex min-w-0 items-center gap-1 text-xs', className)} aria-label="Setup progress">
      {steps.map((step, index) => {
        const complete = index < activeIndex
        const current = index === activeIndex
        const content = (
          <>
            <span
              className={cn(
                'flex h-5 w-5 shrink-0 items-center justify-center border font-mono text-[10px] font-bold',
                complete && 'border-border bg-primary text-primary-foreground',
                current && 'border-border bg-flamingo text-ink',
                !complete && !current && 'border-border/50 bg-surface-raised text-muted-foreground',
              )}
            >
              {complete ? <Check className="h-3 w-3" /> : index + 1}
            </span>
            <span className={cn('truncate font-medium', current ? 'text-foreground' : 'text-muted-foreground')}>
              {step.label}
            </span>
          </>
        )

        return (
          <li key={step.label} className="flex min-w-0 items-center gap-1">
            {index > 0 && <span aria-hidden="true" className="mx-1 h-px w-4 bg-border/40 sm:w-8" />}
            {step.href ? (
              <Link href={step.href} aria-current={current ? 'step' : undefined} className="flex min-w-0 items-center gap-1.5">
                {content}
              </Link>
            ) : (
              <span aria-current={current ? 'step' : undefined} className="flex min-w-0 items-center gap-1.5">
                {content}
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}
