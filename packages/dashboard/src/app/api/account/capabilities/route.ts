import { NextResponse } from 'next/server'
import { getEmailDeliveryCapability } from '@/lib/email-delivery-capability'
import { getCurrentUserBillingSummary } from '@/lib/billing'
import { createServerSupabase } from '@/lib/supabase-server'

export async function GET() {
  const supabase = await createServerSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const [emailDelivery, billing] = await Promise.all([
    getEmailDeliveryCapability(),
    getCurrentUserBillingSummary(),
  ])

  return NextResponse.json(
    {
      emailDeliveryAvailable: emailDelivery.available,
      emailDeliveryStatus: emailDelivery.status,
      emailSenderDomain: emailDelivery.senderDomain,
      emailAlertsAvailable: Boolean(billing?.entitlements.emailAlerts),
      planTier: billing?.entitlements.planTier || 'free',
      planLabel: billing?.entitlements.label || 'Free',
      projectCount: billing?.usage.projectCount ?? 0,
      projectLimit: billing?.entitlements.projectLimit ?? null,
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  )
}
