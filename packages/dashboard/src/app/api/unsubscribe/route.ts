import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { verifyEmailUnsubscribeToken } from '@/lib/notifications'
import { hashEmailRecipient } from '@/lib/resend-webhooks'
import { checkRateLimit } from '@/lib/rate-limit'

async function suppressRecipient(email: string) {
  const admin = await createAdminSupabase()
  const recipientHash = hashEmailRecipient(email)
  const now = new Date().toISOString()

  const { error: upsertError } = await admin.from('email_suppressions').upsert(
    {
      recipient_hash: recipientHash,
      reason: 'user_unsubscribed',
      provider_event_id: `unsubscribe:${crypto.randomUUID()}`,
      last_event_at: now,
      updated_at: now,
    },
    { onConflict: 'recipient_hash' },
  )
  if (upsertError) {
    throw new Error(`Failed to record email suppression: ${upsertError.message}`)
  }

  const externalId = `board_sub:${recipientHash.slice(0, 32)}`
  const { data: rows } = await admin
    .from('end_users')
    .select('id, traits')
    .eq('external_id', externalId)
    .limit(50)

  for (const row of (rows || []) as Array<{ id: string; traits: unknown }>) {
    const prevTraits =
      row.traits && typeof row.traits === 'object' && !Array.isArray(row.traits)
        ? (row.traits as Record<string, unknown>)
        : {}
    await admin
      .from('end_users')
      .update({ traits: { ...prevTraits, board_subscribed: false, unsubscribed_at: now } })
      .eq('id', row.id)
  }
}

function renderUnsubscribeHtml(title: string, detail: string, ok: boolean): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title} · feedbacks.dev</title>
</head>
<body style="margin:0;padding:48px 16px;background:#ECECE4;color:#171923;font-family:system-ui,-apple-system,sans-serif;">
  <main style="max-width:460px;margin:0 auto;padding:32px;background:#FAF9F5;border:1px solid #DDDCD4;border-radius:1px;">
    <div style="font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:${ok ? '#03AA5C' : '#C53030'};margin-bottom:8px;">
      ${ok ? 'Unsubscribed' : 'Invalid Link'}
    </div>
    <h1 style="margin:0 0 10px;font-size:22px;line-height:1.25;">${title}</h1>
    <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#4A4F5E;">${detail}</p>
    <a href="https://www.feedbacks.dev" style="display:inline-block;padding:9px 14px;background:#346BCB;color:#FAF9F5;text-decoration:none;font-size:13px;font-weight:600;border-radius:1px;">
      Return to feedbacks.dev
    </a>
  </main>
</body>
</html>`
}

export async function GET(request: NextRequest) {
  const rate = await checkRateLimit(request, 'email-unsubscribe', 30, 1)
  if (!rate.allowed) {
    return new NextResponse('Too many requests', { status: 429 })
  }
  const token = request.nextUrl.searchParams.get('token')
  const email = verifyEmailUnsubscribeToken(token)
  if (!email) {
    return new NextResponse(
      renderUnsubscribeHtml('Unsubscribe link expired or invalid', 'Please use the latest email link or contact support.', false),
      { status: 400, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
    )
  }

  try {
    await suppressRecipient(email)
  } catch (error) {
    console.error('Unsubscribe GET failed:', error)
    return new NextResponse(
      renderUnsubscribeHtml('Could not save preference', 'A temporary error occurred. Please try again in a moment.', false),
      { status: 500, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
    )
  }
  return new NextResponse(
    renderUnsubscribeHtml('You have been unsubscribed', 'You will no longer receive product update or board notification emails at this address.', true),
    { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
  )
}

export async function POST(request: NextRequest) {
  const rate = await checkRateLimit(request, 'email-unsubscribe-post', 30, 1)
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
  }
  const token = request.nextUrl.searchParams.get('token')
  const email = verifyEmailUnsubscribeToken(token)
  if (!email) {
    return NextResponse.json({ error: 'Invalid unsubscribe token' }, { status: 400 })
  }

  try {
    await suppressRecipient(email)
  } catch (error) {
    console.error('Unsubscribe POST failed:', error)
    return NextResponse.json({ error: 'Could not record unsubscribe preference' }, { status: 500 })
  }
  return NextResponse.json({ unsubscribed: true })
}
