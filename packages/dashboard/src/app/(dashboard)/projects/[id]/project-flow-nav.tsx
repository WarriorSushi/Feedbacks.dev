import { CompactSteps } from '@/components/ui/workspace-shell'

export type SetupStep = 'install' | 'verify' | 'inbox' | 'customize'

export function SetupProgress({
  projectId,
  activeStep,
}: {
  projectId: string
  activeStep: SetupStep
}) {
  const steps: Array<{ id: SetupStep; label: string; href: string }> = [
    { id: 'install', label: 'Install', href: `/projects/${projectId}/install` },
    { id: 'verify', label: 'Test', href: `/projects/${projectId}/verify` },
    { id: 'customize', label: 'Customize', href: `/projects/${projectId}/feedback-form` },
    { id: 'inbox', label: 'Inbox', href: `/feedback?projectId=${projectId}` },
  ]
  const activeIndex = Math.max(steps.findIndex((step) => step.id === activeStep), 0)

  return (
    <nav
      aria-label="Setup steps"
      data-tour="setup-progress"
      className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3"
    >
      <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
        Setup · Step {activeIndex + 1} of {steps.length}
      </p>
      <CompactSteps
        steps={steps.map(({ label, href }) => ({ label, href }))}
        activeIndex={activeIndex}
      />
    </nav>
  )
}
