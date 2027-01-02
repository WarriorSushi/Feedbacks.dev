import type { SupabaseClient } from '@supabase/supabase-js'

const DAY_MS = 24 * 60 * 60 * 1000

export const OPERATIONAL_RETENTION_DAYS = {
  succeededWebhookJobs: 30,
  failedWebhookJobs: 30,
  cronRuns: 90,
} as const

export function operationalRetentionCutoffs(now = Date.now()) {
  return {
    succeededWebhookJobsBefore: new Date(
      now - OPERATIONAL_RETENTION_DAYS.succeededWebhookJobs * DAY_MS,
    ).toISOString(),
    failedWebhookJobsBefore: new Date(
      now - OPERATIONAL_RETENTION_DAYS.failedWebhookJobs * DAY_MS,
    ).toISOString(),
    cronRunsBefore: new Date(now - OPERATIONAL_RETENTION_DAYS.cronRuns * DAY_MS).toISOString(),
  }
}

export interface OperationalRetentionResult {
  apiIdempotencyKeys: number
  webhookJobs: number
  webhookDigestItems?: number
  mcpToolLogs?: number
  mcpOauthCodes?: number
  cronRuns: number
  warnings: string[]
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message
  if (error && typeof error === 'object' && 'message' in error && typeof (error as { message: unknown }).message === 'string') {
    return (error as { message: string }).message
  }
  return String(error)
}

export async function pruneOperationalTables(
  admin: SupabaseClient,
  now: Date = new Date(),
): Promise<OperationalRetentionResult> {
  const result: OperationalRetentionResult = {
    apiIdempotencyKeys: 0,
    webhookJobs: 0,
    cronRuns: 0,
    warnings: [],
  }
  const nowIso = now.toISOString()
  const cutoffs = operationalRetentionCutoffs(now.getTime())

  try {
    const { count, error } = await admin
      .from('api_idempotency_keys')
      .delete({ count: 'exact' })
      .lt('expires_at', nowIso)
    if (error) throw error
    result.apiIdempotencyKeys = count ?? 0
  } catch (error) {
    result.warnings.push(`api_idempotency_keys: ${errorText(error)}`)
  }

  try {
    const { count, error } = await admin
      .from('webhook_jobs')
      .delete({ count: 'exact' })
      .in('status', ['succeeded', 'failed'])
      .lt('updated_at', cutoffs.failedWebhookJobsBefore)
    if (error) throw error
    result.webhookJobs = count ?? 0
  } catch (error) {
    result.warnings.push(`webhook_jobs: ${errorText(error)}`)
  }

  try {
    const { count, error } = await admin
      .from('cron_runs')
      .delete({ count: 'exact' })
      .lt('started_at', cutoffs.cronRunsBefore)
    if (error) throw error
    result.cronRuns = count ?? 0
  } catch (error) {
    result.warnings.push(`cron_runs: ${errorText(error)}`)
  }

  try {
    const { count, error } = await admin
      .from('webhook_digest_items')
      .delete({ count: 'exact' })
      .in('status', ['succeeded', 'failed'])
      .lt('updated_at', cutoffs.failedWebhookJobsBefore)
    if (error) throw error
    result.webhookDigestItems = count ?? 0
  } catch (error) {
    result.warnings.push(`webhook_digest_items: ${errorText(error)}`)
  }

  try {
    const { count, error } = await admin
      .from('mcp_tool_logs')
      .delete({ count: 'exact' })
      .lt('created_at', cutoffs.cronRunsBefore)
    if (error) throw error
    result.mcpToolLogs = count ?? 0
  } catch (error) {
    result.warnings.push(`mcp_tool_logs: ${errorText(error)}`)
  }

  try {
    const { count, error } = await admin
      .from('mcp_oauth_codes')
      .delete({ count: 'exact' })
      .lt('expires_at', nowIso)
    if (error) throw error
    result.mcpOauthCodes = count ?? 0
  } catch (error) {
    result.warnings.push(`mcp_oauth_codes: ${errorText(error)}`)
  }

  return result
}
