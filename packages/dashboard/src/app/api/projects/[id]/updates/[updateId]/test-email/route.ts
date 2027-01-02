import { NextRequest, NextResponse } from 'next/server'
import { getAuthedUserAndProject } from '@/lib/api-auth'
import { checkRateLimit } from '@/lib/rate-limit'
import { sendTestReleaseNoteEmail } from '@/lib/changelog-broadcast'
import { createServerSupabase } from '@/lib/supabase-server'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; updateId: string }> },
) {
  const { id, updateId } = await params
  const auth = await getAuthedUserAndProject(id)
  if ('error' in auth) return auth.error
  if (auth.project.plan_frozen_at) {
    return NextResponse.json({ code: 'project_frozen', error: 'This project is frozen while your workspace exceeds the Free project limit.' }, { status: 403 })
  }

  const rate = await checkRateLimit(request, 'release-note-test-email', 5, 1, auth.user.id)
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Test email limit reached. Try again in a minute.' }, { status: 429 })
  }

  const supabase = await createServerSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  const recipientEmail = user?.email || ''
  if (!recipientEmail) {
    return NextResponse.json({ error: 'No verified account email found.' }, { status: 400 })
  }

  const res = await sendTestReleaseNoteEmail({
    admin: auth.admin,
    projectId: id,
    projectName: auth.project.name,
    updateId,
    recipientEmail,
  })

  if (!res.sent) {
    return NextResponse.json({ error: res.reason || 'Could not send test email.' }, { status: 400 })
  }

  return NextResponse.json({ sent: true, recipientEmail })
}
