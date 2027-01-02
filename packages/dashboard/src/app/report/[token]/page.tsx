import type { Metadata } from 'next'
import { createAdminSupabase } from '@/lib/supabase-server'
import { ThemeToggle } from '@/components/theme-toggle'
import { ReportCaptureClient } from './report-capture-client'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Share a Report',
  robots: { index: false, follow: false },
}

export default async function ReportCapturePage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  const admin = await createAdminSupabase()
  const { data: link } = await admin
    .from('capture_links')
    .select('id, project_id, label, default_type, max_uses, use_count, expires_at, revoked_at')
    .eq('token', token)
    .maybeSingle()

  const expired = Boolean(link?.expires_at && Date.parse(link.expires_at) <= Date.now())
  const exhausted = Boolean(link?.max_uses && (link.use_count || 0) >= link.max_uses)

  if (!link || link.revoked_at || expired || exhausted) {
    return (
      <main className="relative flex min-h-screen items-center justify-center bg-background p-6">
        <div className="absolute right-4 top-4">
          <ThemeToggle landing />
        </div>
        <div className="max-w-md rounded-lg border-[1.5px] border-border bg-card p-6 text-center shadow-[var(--shadow-card)]">
          <h1 className="font-display text-xl font-bold text-foreground">Capture link unavailable</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {expired
              ? 'This bug capture link has expired.'
              : exhausted
                ? 'This capture link has reached its submission limit.'
                : 'This link is invalid or has been revoked.'}
          </p>
        </div>
      </main>
    )
  }

  const { data: project } = await admin
    .from('projects')
    .select('name, plan_frozen_at')
    .eq('id', link.project_id)
    .maybeSingle()

  if (!project || project.plan_frozen_at) {
    return (
      <main className="relative flex min-h-screen items-center justify-center bg-background p-6">
        <div className="absolute right-4 top-4">
          <ThemeToggle landing />
        </div>
        <div className="max-w-md rounded-lg border-[1.5px] border-border bg-card p-6 text-center shadow-[var(--shadow-card)]">
          <h1 className="font-display text-xl font-bold text-foreground">Capture link unavailable</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This project is currently paused and not accepting new reports.
          </p>
        </div>
      </main>
    )
  }

  const remainingUses = link.max_uses
    ? Math.max(0, link.max_uses - (link.use_count || 0))
    : null

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="absolute right-4 top-4">
        <ThemeToggle landing />
      </div>
      <ReportCaptureClient
        token={token}
        projectName={project.name || 'Product Team'}
        label={link.label || 'Share a bug or feedback'}
        defaultType={(link.default_type as 'bug' | 'idea' | 'praise' | 'question') || 'bug'}
        remainingUses={remainingUses}
      />
    </main>
  )
}
