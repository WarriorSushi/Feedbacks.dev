export type PlanTier = 'free' | 'pro'

export type BillingStatus =
  | 'free'
  | 'pending'
  | 'active'
  | 'trialing'
  | 'on_hold'
  | 'past_due'
  | 'cancelled'
  | 'expired'

export type QuotaErrorCode =
  | 'project_limit_reached'
  | 'feedback_quota_reached'
  | 'history_window_exceeded'
  | 'feature_not_in_plan'

export interface EntitlementSet {
  planTier: PlanTier
  label: string
  monthlyPrice: number
  yearlyMonthlyPrice: number
  yearlyPrice: number
  projectLimit: number | null
  feedbackMonthlyLimit: number | null
  historyDays: number | null
  apiAccess: boolean
  publicBoards: boolean
  webhooks: boolean
  webhookEndpointLimit: number | null
  webhookDeliveryLogLimit: number | null
  mcp: boolean
  mcpKeyLimit: number | null
  captureLinkLimit: number | null
  emailAlerts: boolean
  customBranding: boolean
  customDomain: boolean
  jwtSso: boolean
  privateBoards: boolean
  mrrEnrichment: boolean
  productUpdates: boolean
  productUpdateActiveLimit: number | null
  productUpdateScheduling: boolean
  productUpdateAnalyticsDays: number
  proAnalytics: boolean
  analyticsDays: number
}

export interface UsageSnapshot {
  projectCount: number
  feedbackThisMonth: number
  feedbackLimit: number | null
  historyDays: number | null
}

export const PLAN_MATRIX: Record<PlanTier, EntitlementSet> = {
  free: {
    planTier: 'free',
    label: 'Free',
    monthlyPrice: 0,
    yearlyMonthlyPrice: 0,
    yearlyPrice: 0,
    projectLimit: 2,
    feedbackMonthlyLimit: 500,
    historyDays: null,
    apiAccess: true,
    publicBoards: true,
    webhooks: true,
    webhookEndpointLimit: 1,
    webhookDeliveryLogLimit: 10,
    mcp: true,
    mcpKeyLimit: 1,
    captureLinkLimit: 3,
    emailAlerts: false,
    customBranding: false,
    customDomain: false,
    jwtSso: false,
    privateBoards: false,
    mrrEnrichment: false,
    productUpdates: true,
    productUpdateActiveLimit: 3,
    productUpdateScheduling: false,
    productUpdateAnalyticsDays: 7,
    proAnalytics: false,
    analyticsDays: 7,
  },
  pro: {
    planTier: 'pro',
    label: 'Pro',
    monthlyPrice: 19,
    yearlyMonthlyPrice: 15,
    yearlyPrice: 180,
    projectLimit: null,
    feedbackMonthlyLimit: null,
    historyDays: null,
    apiAccess: true,
    publicBoards: true,
    webhooks: true,
    webhookEndpointLimit: null,
    webhookDeliveryLogLimit: null,
    mcp: true,
    mcpKeyLimit: null,
    captureLinkLimit: null,
    emailAlerts: true,
    customBranding: true,
    customDomain: false,
    jwtSso: true,
    privateBoards: true,
    mrrEnrichment: true,
    productUpdates: true,
    productUpdateActiveLimit: null,
    productUpdateScheduling: true,
    productUpdateAnalyticsDays: 90,
    proAnalytics: true,
    analyticsDays: 365,
  },
}

export function getEntitlementsForPlan(planTier: PlanTier): EntitlementSet {
  return PLAN_MATRIX[planTier]
}

export function isFeatureEnabled(
  entitlements: EntitlementSet,
  feature:
    | 'apiAccess'
    | 'publicBoards'
    | 'webhooks'
    | 'mcp'
    | 'emailAlerts'
    | 'customBranding'
    | 'customDomain'
    | 'jwtSso'
    | 'privateBoards'
    | 'mrrEnrichment'
    | 'productUpdates'
    | 'proAnalytics',
): boolean {
  return entitlements[feature]
}

export function getHistoryWindowStart(
  entitlements: EntitlementSet,
  referenceDate: Date = new Date(),
): string | null {
  if (!entitlements.historyDays) return null
  const cutoff = new Date(referenceDate)
  cutoff.setDate(cutoff.getDate() - (entitlements.historyDays - 1))
  cutoff.setHours(0, 0, 0, 0)
  return cutoff.toISOString()
}
