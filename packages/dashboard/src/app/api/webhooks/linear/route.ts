import { NextRequest, NextResponse } from 'next/server'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { createAdminSupabase } from '@/lib/supabase-server'
import type { FeedbackSignal } from '@/lib/types'

/**
 * Two-way Linear closed-loop webhook:
 * When a Linear issue linked to a feedback_signal moves to "completed",
 * feedbacks.dev automatically marks the signal shipped, closes linked feedback,
 * and drafts a What's New release note.
 */
export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text()
    const secret = process.env.LINEAR_WEBHOOK_SECRET

    if (secret) {
      const signature = request.headers.get('linear-signature')?.trim() || ''
      const expected = createHmac('sha256', secret).update(rawBody).digest('hex')
      const sigBuf = Buffer.from(signature, 'utf8')
      const expBuf = Buffer.from(expected, 'utf8')
      if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
        return NextResponse.json({ error: 'Invalid Linear webhook signature' }, { status: 401 })
      }
    }

    const payload = JSON.parse(rawBody) as {
      type?: string
      action?: string
      data?: {
        id?: string
        identifier?: string
        title?: string
        url?: string
        state?: { type?: string; name?: string }
      }
    }

    if (payload.type !== 'Issue' || !payload.data) {
      return NextResponse.json({ ignored: true })
    }

    const stateType = payload.data.state?.type?.toLowerCase()
    if (stateType !== 'completed') {
      return NextResponse.json({ ignored: true, reason: 'issue_not_completed' })
    }

    const admin = await createAdminSupabase()
    const issueId = payload.data.identifier || payload.data.id || ''
    const issueUrl = payload.data.url || ''

    if (!issueId && !issueUrl) {
      return NextResponse.json({ ignored: true })
    }

    let query = admin.from('feedback_signals').select('*').eq('external_issue_provider', 'linear')
    if (issueUrl) {
      query = query.or(`external_issue_id.eq.${issueId},external_issue_url.eq.${issueUrl}`)
    } else {
      query = query.eq('external_issue_id', issueId)
    }

    const { data: matchedSignals } = await query
    const signals = (matchedSignals || []) as FeedbackSignal[]
    if (signals.length === 0) {
      return NextResponse.json({ matched: 0 })
    }

    const now = new Date().toISOString()
    for (const sig of signals) {
      await Promise.all([
        admin
          .from('feedback_signals')
          .update({ status: 'shipped', shipped_at: now, updated_at: now })
          .eq('id', sig.id),
        admin
          .from('feedback')
          .update({ status: 'closed', resolved_at: now, updated_at: now })
          .eq('signal_id', sig.id)
          .eq('project_id', sig.project_id),
        admin.from('product_updates').insert({
          project_id: sig.project_id,
          title: `Shipped: ${sig.title}`.slice(0, 140),
          body: `Resolved via Linear (${issueId || payload.data.title || 'issue completed'}). ${sig.summary || ''}`.trim().slice(0, 4000),
          status: 'draft',
          is_visible: true,
          ctas: [],
          created_at: now,
          updated_at: now,
        }),
      ])
    }

    return NextResponse.json({ matched: signals.length, shipped: true })
  } catch {
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 })
  }
}
