'use client'

import * as React from 'react'
import Link from 'next/link'
import { ArrowRight, Check, ChevronRight, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { SendTestFeedbackButton } from '@/components/send-test-feedback-button'

interface SetupActivationRailProps {
  projectId: string
  projectName: string
  embedConnected: boolean
  hasFeedback: boolean
  hasCustomizedForm?: boolean
  hasConnectedLoop?: boolean
  hideHeaderTestAction?: boolean
}

export function SetupActivationRail({
  projectId,
  projectName,
  embedConnected,
  hasFeedback,
  hasCustomizedForm = false,
  hasConnectedLoop = false,
  hideHeaderTestAction = false,
}: SetupActivationRailProps) {
  const storageKey = `fb_activation_dismissed:${projectId}`
  const [dismissed, setDismissed] = React.useState(false)
  const [localFeedbackSent, setLocalFeedbackSent] = React.useState(false)
  const [createdFeedbackId, setCreatedFeedbackId] = React.useState<string | null>(null)

  React.useEffect(() => {
    try {
      if (window.localStorage.getItem(storageKey) === '1') {
        setDismissed(true)
      }
    } catch {
      // Storage unavailable.
    }
  }, [storageKey])

  const feedbackDone = hasFeedback || localFeedbackSent
  const embedDone = embedConnected || feedbackDone
  const allComplete = embedDone && feedbackDone && hasConnectedLoop

  if (dismissed || allComplete) return null

  const steps = [
    {
      id: 'create',
      label: 'Create project',
      desc: projectName,
      done: true,
      href: `/projects/${encodeURIComponent(projectId)}/settings`,
    },
    {
      id: 'install',
      label: 'Install embed',
      desc: embedConnected ? 'Embed ping detected' : feedbackDone ? 'Active via feedback' : 'Copy snippet once',
      done: embedDone,
      href: `/projects/${encodeURIComponent(projectId)}/install`,
    },
    {
      id: 'verify',
      label: 'Verify live ping',
      desc: feedbackDone ? 'Feedback received' : 'Real app or 1-click test',
      done: feedbackDone,
      href: createdFeedbackId
        ? `/feedback/${encodeURIComponent(createdFeedbackId)}`
        : `/projects/${encodeURIComponent(projectId)}/verify`,
    },
    {
      id: 'customize',
      label: 'Style form',
      desc: 'Optional templates',
      done: hasCustomizedForm,
      optional: true,
      href: `/projects/${encodeURIComponent(projectId)}/feedback-form`,
    },
    {
      id: 'connect',
      label: 'Connect AI / Board',
      desc: 'MCP, board, or updates',
      done: hasConnectedLoop,
      href: `/projects/${encodeURIComponent(projectId)}/api`,
    },
  ]

  const requiredDoneCount = steps.filter((step) => !step.optional && step.done).length
  const requiredTotal = steps.filter((step) => !step.optional).length
  const nextStep = steps.find((step) => !step.done && !step.optional) || steps.find((step) => !step.done)

  const handleDismiss = () => {
    setDismissed(true)
    try {
      window.localStorage.setItem(storageKey, '1')
    } catch {
      // Ignore storage error.
    }
  }

  return (
    <section
      aria-label="Project setup progress"
      className="overflow-hidden border border-border bg-card shadow-[var(--shadow-card)]"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-raised/65 px-5 py-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-lapis">
              Setup checklist · {requiredDoneCount}/{requiredTotal} core steps
            </p>
            <div className="hidden h-1.5 w-20 overflow-hidden bg-muted sm:block">
              <div
                className="h-full bg-live transition-[width] duration-300"
                style={{ width: `${Math.round((requiredDoneCount / requiredTotal) * 100)}%` }}
              />
            </div>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {nextStep ? `Next up: ${nextStep.label}` : 'Almost done activating your feedback loop.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {createdFeedbackId ? (
            <Link
              href={`/feedback/${encodeURIComponent(createdFeedbackId)}`}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 border border-live/50 bg-live/15 px-3 text-xs font-medium text-foreground transition-colors hover:bg-live/25"
            >
              Open test in Inbox
              <ArrowRight className="h-3.5 w-3.5 text-live" />
            </Link>
          ) : !feedbackDone && !hideHeaderTestAction ? (
            <SendTestFeedbackButton
              projectId={projectId}
              variant="compact"
              onCreated={(created) => {
                setLocalFeedbackSent(true)
                setCreatedFeedbackId(created.id)
              }}
            />
          ) : null}
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss setup checklist"
            className="flex h-7 w-7 shrink-0 items-center justify-center border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-surface-soft hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      <ol className="grid divide-y divide-border sm:grid-cols-2 xl:grid-cols-5 xl:divide-x xl:divide-y-0">
        {steps.map((step, index) => {
          const isNext = nextStep?.id === step.id
          return (
            <li key={step.id} className="min-w-0">
              <Link
                href={step.href}
                className={cn(
                  'group flex h-full items-start justify-between gap-2 px-4 py-3.5 transition-colors hover:bg-lapis-soft/45',
                  isNext && 'bg-lapis-soft/30',
                )}
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <span
                    className={cn(
                      'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border font-mono text-[10px] font-semibold',
                      step.done
                        ? 'border-live bg-live text-paper'
                        : isNext
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-background text-muted-foreground',
                    )}
                  >
                    {step.done ? <Check className="h-3 w-3" /> : index + 1}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={cn(
                        'text-xs font-medium leading-4',
                        step.done ? 'text-muted-foreground' : 'text-foreground group-hover:text-lapis',
                      )}
                    >
                      {step.label}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                      {step.desc}
                    </p>
                  </div>
                </div>
                {isNext ? (
                  <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lapis transition-transform group-hover:translate-x-0.5" />
                ) : (
                  <ChevronRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-lapis" />
                )}
              </Link>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
