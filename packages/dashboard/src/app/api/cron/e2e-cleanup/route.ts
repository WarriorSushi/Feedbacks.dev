import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { cleanupFeedbackStorageForProjectIds } from '@/lib/feedback-storage-cleanup'
import { pruneOperationalTables } from '@/lib/operational-retention'
import { finishCronRun, startCronRun } from '@/lib/cron-runs'
import { getRequestId, logOperationalEvent } from '@/lib/operational-logging'
import { verifyBearerSecret } from '@/lib/secret-auth'

function isAuthorized(request: NextRequest): boolean {
  return verifyBearerSecret(request.headers.get('authorization'), process.env.CRON_SECRET)
}

export async function GET(request: NextRequest) {
  const requestId = getRequestId(request)
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const admin = await createAdminSupabase()
  let cronRunId: string | null = null
  try {
    cronRunId = await startCronRun(admin, 'e2e_cleanup')
    const { data: expired, error } = await admin
      .from('projects')
      .select('id')
      .eq('environment', 'e2e')
      .not('expires_at', 'is', null)
      .lte('expires_at', new Date().toISOString())
      .limit(100)

    if (error) throw error
    const projectIds = (expired || []).map((project) => project.id)
    let storage: { screenshots: number; attachments: number; productUpdateImages: number } | null = null

    if (projectIds.length > 0) {
      storage = await cleanupFeedbackStorageForProjectIds(admin, projectIds)
      const { error: deleteError } = await admin
        .from('projects')
        .delete()
        .in('id', projectIds)
        .eq('environment', 'e2e')
      if (deleteError) throw deleteError
    }

    const retention = await pruneOperationalTables(admin)
    await finishCronRun(admin, cronRunId, {
      status: 'succeeded',
      processedCount: projectIds.length,
      metadata: { ...(storage ? { storage } : {}), retention },
    })
    logOperationalEvent('info', 'e2e_cleanup.cron_completed', requestId, {
      deletedProjects: projectIds.length,
      storageRemoved: storage ? storage.screenshots + storage.attachments + storage.productUpdateImages : 0,
      prunedIdempotency: retention.apiIdempotencyKeys,
      prunedWebhookJobs: retention.webhookJobs,
      prunedCronRuns: retention.cronRuns,
      retentionWarnings: retention.warnings.length,
    })
    return NextResponse.json({ deletedProjects: projectIds.length, ...(storage ? { storage } : {}), retention })
  } catch (error) {
    await finishCronRun(admin, cronRunId, {
      status: 'failed',
      errorMessage: error instanceof Error ? error.message : 'E2E cleanup failed',
    })
    logOperationalEvent('error', 'e2e_cleanup.cron_failed', requestId, {
      error: error instanceof Error ? error.message : 'E2E cleanup failed',
    })
    return NextResponse.json({ error: 'E2E cleanup failed' }, { status: 500 })
  }
}
