import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase, createServerSupabase, getRequestUser } from '@/lib/supabase-server'
import { insertFeedbackWithAtomicQuota } from '@/lib/atomic-quota-writes'
import { recordActivationMilestone } from '@/lib/activation-milestones'
import { hasE2EBypass } from '@/lib/e2e'
import { buildAgentFixPacket } from '@/lib/signals-engine'
import type { Feedback, WidgetTelemetryPayload } from '@/lib/types'

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getRequestUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id: projectId } = await context.params
  const supabase = await createServerSupabase()
  const { data: project, error: projectError } = await supabase
    .from('projects')
    .select('id, name, domain, owner_user_id, plan_frozen_at')
    .eq('id', projectId)
    .eq('owner_user_id', user.id)
    .maybeSingle()

  if (projectError || !project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 })
  }

  if (project.plan_frozen_at) {
    return NextResponse.json(
      { error: 'This project is frozen because the workspace is over its current plan limit.' },
      { status: 403 },
    )
  }

  const now = new Date().toISOString()
  const feedbackId = crypto.randomUUID()
  const baseDomain = project.domain ? `https://${project.domain.replace(/^https?:\/\//, '')}` : 'https://example.com'
  const pageUrl = `${baseDomain.replace(/\/$/, '')}/checkout`

  const telemetry: WidgetTelemetryPayload = {
    consoleErrors: [
      {
        level: 'error',
        message: 'TypeError: Cannot read properties of undefined (reading "priceCents") at confirmUpgrade',
        source: '/assets/checkout.js:142',
        timestamp: now,
      },
    ],
    failedRequests: [
      {
        method: 'POST',
        path: '/api/checkout',
        status: 500,
        durationMs: 842,
        timestamp: now,
      },
    ],
    breadcrumbs: [
      { type: 'navigation', label: '/pricing', timestamp: now },
      { type: 'click', label: 'button: Upgrade to Pro', timestamp: now },
      { type: 'click', label: 'button: Confirm checkout', timestamp: now },
    ],
    viewport: { width: 1440, height: 900 },
  }

  const message =
    'Sample test bug: Checkout upgrade button throws an error when confirming the Pro plan. ' +
    'This test item includes Flight-Recorder console errors, a failed HTTP 500 trace, and sample MRR so you can preview Inbox -> Signal -> Fix Spec -> Changelog right away.'

  const feedbackRow = {
    id: feedbackId,
    project_id: project.id,
    message,
    email: user.email || 'alex@acme-demo.test',
    url: pageUrl,
    user_agent: request.headers.get('user-agent') || 'feedbacks.dev live test',
    type: 'bug' as const,
    rating: 3,
    priority: 'high' as const,
    status: 'new' as const,
    tags: ['test-feedback', 'checkout'],
    screenshot_url: null,
    screenshot_path: null,
    attachments: null,
    metadata: {
      source: 'widget',
      submission_context: 'dashboard_live_test',
      telemetry,
      customer_plan: 'pro',
      customer_company: 'Acme Demo',
      customer_mrr_usd: 149,
      custom_fields: {
        environment: 'Production preview',
        reproducible: true,
      },
    },
    is_public: false,
    is_archived: false,
    read_at: null,
    created_at: now,
    updated_at: now,
  }

  const admin = await createAdminSupabase()
  let write
  try {
    write = await insertFeedbackWithAtomicQuota({
      admin,
      feedback: feedbackRow,
      media: [],
      bypassQuota: hasE2EBypass(request),
      allowReplay: false,
      recordFirstFeedback: true,
    })
  } catch (err) {
    console.error('Live test feedback insert failed:', err)
    return NextResponse.json({ error: 'Failed to create test feedback item.' }, { status: 500 })
  }

  if (write.status === 'quota_reached') {
    return NextResponse.json(
      { error: 'Monthly feedback quota reached. Upgrade to Pro to keep collecting feedback.', code: 'feedback_quota_reached' },
      { status: 403 },
    )
  }
  if (write.status === 'project_frozen') {
    return NextResponse.json(
      { error: 'This project is frozen because the workspace is over its current plan limit.' },
      { status: 403 },
    )
  }
  if (write.status !== 'created') {
    return NextResponse.json({ error: 'Failed to create test feedback item.' }, { status: 500 })
  }

  await recordActivationMilestone({
    projectId: project.id,
    userId: project.owner_user_id,
    eventName: 'first_feedback_received',
    admin,
  })

  try {
    await admin
      .from('feedback')
      .update({
        telemetry,
        customer_mrr_cents: 14900,
        customer_plan: 'pro',
        customer_company: 'Acme Demo',
      })
      .eq('id', feedbackId)
  } catch {
    // Telemetry and customer info are already stored in metadata fallback.
  }

  const packet = buildAgentFixPacket({
    projectName: project.name,
    items: [
      {
        ...(feedbackRow as unknown as Feedback),
        telemetry,
        customer_mrr_cents: 14900,
        customer_plan: 'pro',
        customer_company: 'Acme Demo',
      },
    ],
  })

  return NextResponse.json(
    {
      id: feedbackId,
      projectId: project.id,
      message,
      fixSpecMarkdown: packet.markdownSpec,
    },
    { status: 201 },
  )
}
