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
    <header className={cn('workspace-page-header flex flex-col gap-3 border-b border-border pb-4 lg:flex-row lg:items-end lg:justify-between', className)}>
      <div className="min-w-0 flex-1">
        {eyebrow && (
          <p className="mb-1 inline-flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">
            <span aria-hidden="true" className="h-1.5 w-1.5 bg-lapis" />
            {eyebrow}
          </p>
        )}
        <h1 className="font-display [overflow-wrap:anywhere] text-2xl font-medium tracking-[-0.03em] text-foreground">
          {title}
        </h1>
        {description && (
          <p className="mt-1 max-w-[62ch] text-sm leading-6 text-muted-foreground">
            {description}
          </p>
        )}
        {meta && <div className="mt-3">{meta}</div>}
      </div>
      {action && <div className="w-full shrink-0 lg:w-auto">{action}</div>}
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
    <section data-tour={dataTour} className={cn('workspace-panel overflow-hidden rounded-lg border border-border bg-card', className)}>
      {(title || description || action) && (
        <header className="relative flex flex-col gap-3 border-b border-border bg-surface-raised/85 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-medium tracking-[-0.015em] text-foreground">{title}</h2>}
            {description && <p className="mt-0.5 max-w-[68ch] text-xs leading-5 text-muted-foreground">{description}</p>}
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
    info: 'bg-lapis',
  }

  return <span aria-hidden="true" className={cn('h-2 w-2 shrink-0 rounded-full', tones[tone], className)} />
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
                'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border font-mono text-[10px] font-medium',
                complete && 'border-primary bg-primary text-primary-foreground',
                current && 'border-lapis/40 bg-lapis-soft text-lapis font-semibold',
                !complete && !current && 'border-border bg-surface-raised text-muted-foreground',
              )}
            >
              {complete ? <Check className="h-3 w-3" /> : index + 1}
            </span>
            <span className={cn('truncate font-medium', current ? 'text-foreground' : 'hidden text-muted-foreground sm:inline')}>
              {step.label}
            </span>
          </>
        )

        return (
          <li key={step.label} className="flex min-w-0 items-center gap-1">
            {index > 0 && <span aria-hidden="true" className="mx-0.5 h-px w-2.5 bg-border sm:mx-1 sm:w-8" />}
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
