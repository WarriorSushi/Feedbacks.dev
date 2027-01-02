import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { finishCronRun, startCronRun } from '@/lib/cron-runs'
import { sendDailyFeedbackDigest, sendHourlyProjectFeedbackRollup } from '@/lib/notifications'
import {
  buildRateLimitKey,
  clearScopedRateLimit,
  listActiveScopedRateLimitKeys,
  peekScopedRateLimitCount,
} from '@/lib/rate-limit'
import { verifyBearerSecret } from '@/lib/secret-auth'

function isAuthorized(request: NextRequest) {
  return verifyBearerSecret(request.headers.get('authorization'), process.env.CRON_SECRET)
}

function getDigestWindow() {
  const windowEnd = new Date()
  const windowStart = new Date(windowEnd.getTime() - 24 * 60 * 60 * 1000)
  return {
    digestDate: windowEnd.toISOString().slice(0, 10),
    windowStart: windowStart.toISOString(),
    windowEnd: windowEnd.toISOString(),
  }
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const isHourlyMode = request.nextUrl.searchParams.get('mode') === 'hourly'
  let admin: Awaited<ReturnType<typeof createAdminSupabase>> | null = null
  let cronRunId: string | null = null

  try {
    admin = await createAdminSupabase()

    if (isHourlyMode) {
      const activeKeys = await listActiveScopedRateLimitKeys(admin, 'owner-email-hourly-pending', 75 * 60)
      if (activeKeys.size === 0) {
        return NextResponse.json({ mode: 'hourly', processed: 0, sent: 0, steppedDown: 0 })
      }

      cronRunId = await startCronRun(admin, 'notification_digests')
      const windowEnd = new Date()
      const windowStart = new Date(windowEnd.getTime() - 65 * 60 * 1000)

      const { data: projects } = await admin
        .from('projects')
        .select('id, name, owner_user_id, settings')
        .eq('environment', 'production')
        .is('quarantined_at', null)

      let processed = 0
      let sent = 0
      let steppedDown = 0

      for (const project of (projects || []) as Array<{
        id: string
        name: string
        owner_user_id: string
        settings?: Record<string, unknown> | null
      }>) {
        if (project.settings?.internal_feedback_project === true) continue
        const markerKey = buildRateLimitKey('global', `owner-email-hourly-pending:${project.id}`)
        if (!activeKeys.has(markerKey)) continue

        processed += 1
        const rollup = await sendHourlyProjectFeedbackRollup({
          ownerUserId: project.owner_user_id,
          projectId: project.id,
          projectName: project.name,
          windowStart: windowStart.toISOString(),
          windowEnd: windowEnd.toISOString(),
        })
        await clearScopedRateLimit(admin, 'owner-email-hourly-pending', project.id)
        if (rollup.sent) sent += 1
        if (rollup.steppedDownToDaily) steppedDown += 1
      }

      await finishCronRun(admin, cronRunId, {
        status: 'succeeded',
        processedCount: processed,
        sentCount: sent,
        metadata: {
          mode: 'hourly',
          steppedDown,
          windowStart: windowStart.toISOString(),
          windowEnd: windowEnd.toISOString(),
        },
      })

      return NextResponse.json({ mode: 'hourly', processed, sent, steppedDown })
    }

    cronRunId = await startCronRun(admin, 'notification_digests')
    const { digestDate, windowStart, windowEnd } = getDigestWindow()
    const { data: settingsRows } = await admin
      .from('user_settings')
      .select('user_id, notification_settings')

    const { data: existingDigests } = await admin
      .from('notification_digests')
      .select('user_id')
      .eq('digest_type', 'daily_feedback')
      .eq('digest_date', digestDate)

    const sentUsers = new Set((existingDigests || []).map((row) => row.user_id))
    let processed = 0
    let sent = 0

    for (const row of settingsRows || []) {
      const notificationSettings = row.notification_settings as { dailyDigest?: boolean; email?: boolean } | null
      if (sentUsers.has(row.user_id)) continue

      let allowBurstFallback = false
      if (!notificationSettings?.dailyDigest) {
        if (notificationSettings?.email !== true) continue
        const burstHits = await peekScopedRateLimitCount(admin, 'owner-email-digest-pending', row.user_id, 86400)
        if (burstHits <= 0) continue
        allowBurstFallback = true
      }

      processed += 1
      const digestResult = await sendDailyFeedbackDigest(row.user_id, windowStart, windowEnd, { allowBurstFallback })
      if (!digestResult.sent) continue

      sent += 1
      await admin.from('notification_digests').upsert(
        {
          user_id: row.user_id,
          digest_type: 'daily_feedback',
          digest_date: digestDate,
          window_start: windowStart,
          window_end: windowEnd,
          sent_at: new Date().toISOString(),
          item_count: digestResult.count,
        },
        { onConflict: 'user_id,digest_type,digest_date' },
      )
    }

    await finishCronRun(admin, cronRunId, {
      status: 'succeeded',
      processedCount: processed,
      sentCount: sent,
      metadata: { digestDate, windowStart, windowEnd },
    })

    return NextResponse.json({ processed, sent, digestDate })
  } catch (error) {
    if (admin) {
      await finishCronRun(admin, cronRunId, {
        status: 'failed',
        errorMessage: error instanceof Error ? error.message : 'Internal server error',
      })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
