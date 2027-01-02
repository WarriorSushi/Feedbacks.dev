import 'server-only'

import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/database.types'
import type { GitHubEndpoint, WebhookConfig, WebhookEndpoint } from '@/lib/types'
import type { WebhookKind } from '@/lib/webhook-config'
import { normalizeWebhookConfig } from '@/lib/webhook-config'

const ALGORITHM = 'aes-256-gcm'
const GCM_IV_BYTES = 12
const GCM_AUTH_TAG_BYTES = 16
const KEY_VERSION = 1

export function isReservedInternalEndpointId(endpointId: string): boolean {
  const normalized = endpointId.trim().toLowerCase()
  return (
    normalized === 'closed_loop_github' ||
    normalized === 'closed_loop_linear' ||
    normalized === 'closed_loop_jira' ||
    normalized === 'project_jwt_sso_secret' ||
    normalized === 'project_slack_signing_secret' ||
    normalized === 'project_stripe_mrr_key' ||
    normalized === 'project_dodo_mrr_key' ||
    normalized === 'widget_captcha_turnstile' ||
    normalized === 'widget_captcha_hcaptcha' ||
    normalized.startsWith('closed_loop_') ||
    normalized.startsWith('project_') ||
    normalized.startsWith('widget_captcha_')
  )
}

export interface IntegrationSecretPayload {
  url?: string
  token?: string
  signingSecret?: string
}

interface StoredIntegrationSecret {
  endpoint_id: string
  kind: WebhookKind
  ciphertext: string
  initialization_vector: string
  auth_tag: string
  key_version: number
  destination_hint: string
}

function getEncryptionKey(): Buffer {
  const encoded = process.env.INTEGRATION_SECRET_ENCRYPTION_KEY?.trim()
  if (!encoded) {
    throw new Error('INTEGRATION_SECRET_ENCRYPTION_KEY is not configured')
  }

  const key = Buffer.from(encoded, 'base64')
  if (key.length !== 32) {
    throw new Error('INTEGRATION_SECRET_ENCRYPTION_KEY must be a base64-encoded 32-byte key')
  }
  return key
}

function encode(value: Buffer): string {
  return value.toString('base64')
}

function decode(value: string): Buffer {
  return Buffer.from(value, 'base64')
}

function encryptSecret(payload: IntegrationSecretPayload) {
  const initializationVector = randomBytes(GCM_IV_BYTES)
  const cipher = createCipheriv(ALGORITHM, getEncryptionKey(), initializationVector, {
    authTagLength: GCM_AUTH_TAG_BYTES,
  })
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(payload), 'utf8'),
    cipher.final(),
  ])

  return {
    ciphertext: encode(ciphertext),
    initialization_vector: encode(initializationVector),
    auth_tag: encode(cipher.getAuthTag()),
    key_version: KEY_VERSION,
  }
}

function decryptSecret(record: StoredIntegrationSecret): IntegrationSecretPayload {
  if (record.key_version !== KEY_VERSION) {
    throw new Error(`Unsupported integration secret key version: ${record.key_version}`)
  }

  const initializationVector = decode(record.initialization_vector)
  const authTag = decode(record.auth_tag)
  if (initializationVector.length !== GCM_IV_BYTES) {
    throw new Error('Integration secret IV length is invalid')
  }
  if (authTag.length !== GCM_AUTH_TAG_BYTES) {
    throw new Error('Integration secret auth tag length is invalid')
  }

  const decipher = createDecipheriv(ALGORITHM, getEncryptionKey(), initializationVector, {
    authTagLength: GCM_AUTH_TAG_BYTES,
  })
  decipher.setAuthTag(authTag)
  const plaintext = Buffer.concat([
    decipher.update(decode(record.ciphertext)),
    decipher.final(),
  ]).toString('utf8')

  const parsed = JSON.parse(plaintext) as IntegrationSecretPayload
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Integration secret payload is invalid')
  }
  return parsed
}

function safeHostname(value?: string): string | null {
  if (!value) return null
  try {
    return new URL(value).hostname.replace(/^www\./, '')
  } catch {
    return null
  }
}

export function integrationDestinationHint(
  kind: WebhookKind,
  secret: IntegrationSecretPayload,
  endpoint?: Pick<GitHubEndpoint, 'repo'>,
): string {
  if (kind === 'github') return endpoint?.repo || 'GitHub repository'
  const hostname = safeHostname(secret.url)
  if (hostname) return `${hostname} ••••${createHash('sha256').update(secret.url || '').digest('hex').slice(-4)}`
  return `${kind} endpoint`
}

export function redactWebhookDestination(value?: string | null): string {
  if (!value) return 'Integration endpoint'
  if (!value.includes('://')) return value.slice(0, 200)
  const hostname = safeHostname(value)
  if (!hostname) return 'Integration endpoint'
  return `${hostname} ••••${createHash('sha256').update(value).digest('hex').slice(-4)}`
}

export function extractEndpointSecret(
  kind: WebhookKind,
  endpoint: WebhookEndpoint | GitHubEndpoint,
): IntegrationSecretPayload {
  return {
    ...(endpoint.url ? { url: endpoint.url } : {}),
    ...(kind === 'github' && (endpoint as GitHubEndpoint).token
      ? { token: (endpoint as GitHubEndpoint).token }
      : {}),
    ...(kind === 'generic' && endpoint.signingSecret
      ? { signingSecret: endpoint.signingSecret }
      : {}),
  }
}

export function hasRequiredEndpointSecret(kind: WebhookKind, secret: IntegrationSecretPayload): boolean {
  if (kind === 'github') return Boolean(secret.token)
  return Boolean(secret.url)
}

export function toSafeEndpoint(
  kind: WebhookKind,
  endpoint: WebhookEndpoint | GitHubEndpoint,
  destinationHint?: string,
): WebhookEndpoint | GitHubEndpoint {
  const base: WebhookEndpoint = {
    id: endpoint.id,
    url: kind === 'github' ? endpoint.url : '',
    enabled: endpoint.enabled,
    delivery: endpoint.delivery,
    rules: endpoint.rules,
    format: endpoint.format,
    secretStored: true,
    destinationHint: destinationHint || integrationDestinationHint(kind, extractEndpointSecret(kind, endpoint)),
  }

  if (kind === 'github') {
    const github = endpoint as GitHubEndpoint
    return {
      ...base,
      repo: github.repo,
      token: '',
      labels: github.labels,
    }
  }
  return base
}

export function toSafeWebhookConfig(config: WebhookConfig): WebhookConfig {
  const safe: WebhookConfig = {}
  for (const kind of ['slack', 'discord', 'generic', 'github'] as const) {
    const endpoints = kind === 'github'
      ? config.github?.endpoints
      : config[kind]?.endpoints
    if (!endpoints?.length) continue
    const safeEndpoints = endpoints.map((endpoint) => toSafeEndpoint(kind, endpoint, endpoint.destinationHint))
    if (kind === 'github') safe.github = { endpoints: safeEndpoints as GitHubEndpoint[] }
    else safe[kind] = { endpoints: safeEndpoints as WebhookEndpoint[] }
  }
  return safe
}

export async function loadIntegrationSecrets(
  admin: SupabaseClient<Database>,
  projectId: string,
): Promise<Map<string, { kind: WebhookKind; secret: IntegrationSecretPayload; destinationHint: string }>> {
  const { data, error } = await admin
    .from('project_integration_secrets')
    .select('endpoint_id, kind, ciphertext, initialization_vector, auth_tag, key_version, destination_hint')
    .eq('project_id', projectId)

  if (error) throw new Error(error.message)

  return new Map(
    (data || [])
      .filter((row) => !isReservedInternalEndpointId(row.endpoint_id))
      .map((row) => [
        row.endpoint_id,
        {
          kind: row.kind as WebhookKind,
          secret: decryptSecret(row as StoredIntegrationSecret),
          destinationHint: row.destination_hint,
        },
      ]),
  )
}

export async function saveIntegrationSecret(
  admin: SupabaseClient<Database>,
  projectId: string,
  kind: WebhookKind,
  endpoint: WebhookEndpoint | GitHubEndpoint,
  secret: IntegrationSecretPayload,
): Promise<string> {
  if (isReservedInternalEndpointId(endpoint.id)) {
    throw new Error('Reserved internal secret identifier cannot be used for webhook endpoints')
  }
  if (!hasRequiredEndpointSecret(kind, secret)) {
    throw new Error(kind === 'github' ? 'A GitHub token is required' : 'A valid webhook URL is required')
  }

  const destinationHint = integrationDestinationHint(
    kind,
    secret,
    kind === 'github' ? endpoint as GitHubEndpoint : undefined,
  )
  const encrypted = encryptSecret(secret)
  const { error } = await admin
    .from('project_integration_secrets')
    .upsert({
      project_id: projectId,
      endpoint_id: endpoint.id,
      kind,
      ...encrypted,
      destination_hint: destinationHint,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'project_id,endpoint_id' })

  if (error) throw new Error(error.message)
  return destinationHint
}

const CLOSED_LOOP_ENDPOINT_IDS = {
  github: 'closed_loop_github',
  linear: 'closed_loop_linear',
  jira: 'closed_loop_jira',
} as const

const EXTRA_SECRET_ENDPOINT_IDS = {
  jwt_sso: 'project_jwt_sso_secret',
  slack_signing: 'project_slack_signing_secret',
  stripe_mrr: 'project_stripe_mrr_key',
  dodo_mrr: 'project_dodo_mrr_key',
} as const

const CAPTCHA_ENDPOINT_IDS = {
  turnstile: 'widget_captcha_turnstile',
  hcaptcha: 'widget_captcha_hcaptcha',
} as const

export type ClosedLoopProvider = keyof typeof CLOSED_LOOP_ENDPOINT_IDS
export type ProjectCaptchaProvider = keyof typeof CAPTCHA_ENDPOINT_IDS
export type ProjectExtraSecretKind = keyof typeof EXTRA_SECRET_ENDPOINT_IDS

export async function removeStaleIntegrationSecrets(
  admin: SupabaseClient<Database>,
  projectId: string,
  activeEndpointIds: string[],
) {
  const protectedIds = new Set([
    ...activeEndpointIds,
    CLOSED_LOOP_ENDPOINT_IDS.github,
    CLOSED_LOOP_ENDPOINT_IDS.linear,
    CLOSED_LOOP_ENDPOINT_IDS.jira,
    CAPTCHA_ENDPOINT_IDS.turnstile,
    CAPTCHA_ENDPOINT_IDS.hcaptcha,
    EXTRA_SECRET_ENDPOINT_IDS.jwt_sso,
    EXTRA_SECRET_ENDPOINT_IDS.slack_signing,
    EXTRA_SECRET_ENDPOINT_IDS.stripe_mrr,
    EXTRA_SECRET_ENDPOINT_IDS.dodo_mrr,
  ])
  const { data: existingRows, error: listError } = await admin
    .from('project_integration_secrets')
    .select('endpoint_id')
    .eq('project_id', projectId)

  if (listError) throw new Error(listError.message)
  const staleIds = (existingRows || [])
    .map((row) => row.endpoint_id)
    .filter((endpointId) => !protectedIds.has(endpointId))

  if (staleIds.length === 0) return

  const { error } = await admin
    .from('project_integration_secrets')
    .delete()
    .eq('project_id', projectId)
    .in('endpoint_id', staleIds)

  if (error) throw new Error(error.message)
}

export async function saveClosedLoopWebhookSecret(
  admin: SupabaseClient<Database>,
  projectId: string,
  provider: ClosedLoopProvider,
  signingSecret: string,
): Promise<{ lastFour: string }> {
  const clean = signingSecret.trim()
  if (clean.length < 16 || clean.length > 256) {
    throw new Error('Webhook signing secret must be 16 to 256 characters.')
  }
  const encrypted = encryptSecret({ signingSecret: clean })
  const lastFour = clean.slice(-4)
  const { error } = await admin
    .from('project_integration_secrets')
    .upsert({
      project_id: projectId,
      endpoint_id: CLOSED_LOOP_ENDPOINT_IDS[provider],
      kind: provider === 'github' ? 'github' : 'generic',
      ...encrypted,
      destination_hint: `${provider} ••••${lastFour}`,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'project_id,endpoint_id' })

  if (error) throw new Error(error.message)
  return { lastFour }
}

export async function loadClosedLoopWebhookSecret(
  admin: SupabaseClient<Database>,
  projectId: string,
  provider: ClosedLoopProvider,
): Promise<string | null> {
  const { data, error } = await admin
    .from('project_integration_secrets')
    .select('endpoint_id, kind, ciphertext, initialization_vector, auth_tag, key_version, destination_hint')
    .eq('project_id', projectId)
    .eq('endpoint_id', CLOSED_LOOP_ENDPOINT_IDS[provider])
    .maybeSingle()

  if (error || !data) return null
  try {
    const decrypted = decryptSecret(data as StoredIntegrationSecret)
    return decrypted.signingSecret || null
  } catch {
    return null
  }
}

export async function getClosedLoopSecretStatuses(
  admin: SupabaseClient<Database>,
  projectId: string,
): Promise<Record<ClosedLoopProvider, { configured: boolean; hint: string | null }>> {
  const { data } = await admin
    .from('project_integration_secrets')
    .select('endpoint_id, destination_hint')
    .eq('project_id', projectId)
    .in('endpoint_id', [
      CLOSED_LOOP_ENDPOINT_IDS.github,
      CLOSED_LOOP_ENDPOINT_IDS.linear,
      CLOSED_LOOP_ENDPOINT_IDS.jira,
    ])

  const map = new Map((data || []).map((row) => [row.endpoint_id, row.destination_hint]))
  return {
    github: {
      configured: map.has(CLOSED_LOOP_ENDPOINT_IDS.github),
      hint: map.get(CLOSED_LOOP_ENDPOINT_IDS.github) || null,
    },
    linear: {
      configured: map.has(CLOSED_LOOP_ENDPOINT_IDS.linear),
      hint: map.get(CLOSED_LOOP_ENDPOINT_IDS.linear) || null,
    },
    jira: {
      configured: map.has(CLOSED_LOOP_ENDPOINT_IDS.jira),
      hint: map.get(CLOSED_LOOP_ENDPOINT_IDS.jira) || null,
    },
  }
}

export async function saveProjectExtraSecret(
  admin: SupabaseClient<Database>,
  projectId: string,
  secretKind: ProjectExtraSecretKind,
  value: string,
): Promise<{ lastFour: string }> {
  const clean = value.trim()
  if (clean.length < 12 || clean.length > 512) {
    throw new Error('Secret must be 12 to 512 characters.')
  }
  const encrypted = encryptSecret({ signingSecret: clean })
  const lastFour = clean.slice(-4)
  const { error } = await admin
    .from('project_integration_secrets')
    .upsert({
      project_id: projectId,
      endpoint_id: EXTRA_SECRET_ENDPOINT_IDS[secretKind],
      kind: 'generic',
      ...encrypted,
      destination_hint: `${secretKind} ••••${lastFour}`,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'project_id,endpoint_id' })

  if (error) throw new Error(error.message)
  return { lastFour }
}

export async function loadProjectExtraSecret(
  admin: SupabaseClient<Database>,
  projectId: string,
  secretKind: ProjectExtraSecretKind,
): Promise<string | null> {
  const { data, error } = await admin
    .from('project_integration_secrets')
    .select('endpoint_id, kind, ciphertext, initialization_vector, auth_tag, key_version, destination_hint')
    .eq('project_id', projectId)
    .eq('endpoint_id', EXTRA_SECRET_ENDPOINT_IDS[secretKind])
    .maybeSingle()

  if (error || !data) return null
  try {
    const decrypted = decryptSecret(data as StoredIntegrationSecret)
    return decrypted.signingSecret || decrypted.token || null
  } catch {
    return null
  }
}

export async function getProjectExtraSecretStatus(
  admin: SupabaseClient<Database>,
  projectId: string,
  secretKind: ProjectExtraSecretKind,
): Promise<{ configured: boolean; hint: string | null; lastFour: string | null }> {
  const { data } = await admin
    .from('project_integration_secrets')
    .select('endpoint_id, destination_hint')
    .eq('project_id', projectId)
    .eq('endpoint_id', EXTRA_SECRET_ENDPOINT_IDS[secretKind])
    .maybeSingle()

  const hint = data?.destination_hint || null
  const lastFour = hint?.match(/••••(.{1,4})$/)?.[1] || null
  return { configured: Boolean(data), hint, lastFour }
}

export async function deleteProjectExtraSecret(
  admin: SupabaseClient<Database>,
  projectId: string,
  secretKind: ProjectExtraSecretKind,
): Promise<void> {
  const { error } = await admin
    .from('project_integration_secrets')
    .delete()
    .eq('project_id', projectId)
    .eq('endpoint_id', EXTRA_SECRET_ENDPOINT_IDS[secretKind])

  if (error) throw new Error(error.message)
}

export async function deleteClosedLoopWebhookSecret(
  admin: SupabaseClient<Database>,
  projectId: string,
  provider: ClosedLoopProvider,
): Promise<void> {
  const { error } = await admin
    .from('project_integration_secrets')
    .delete()
    .eq('project_id', projectId)
    .eq('endpoint_id', CLOSED_LOOP_ENDPOINT_IDS[provider])

  if (error) throw new Error(error.message)
}

export async function saveProjectCaptchaSecret(
  admin: SupabaseClient<Database>,
  projectId: string,
  provider: ProjectCaptchaProvider,
  secret: string,
): Promise<{ lastFour: string }> {
  const clean = secret.trim()
  if (clean.length < 10 || clean.length > 256) {
    throw new Error('Captcha secret key must be 10 to 256 characters.')
  }
  const encrypted = encryptSecret({ token: clean })
  const lastFour = clean.slice(-4)
  const { error } = await admin
    .from('project_integration_secrets')
    .upsert({
      project_id: projectId,
      endpoint_id: CAPTCHA_ENDPOINT_IDS[provider],
      kind: 'generic',
      ...encrypted,
      destination_hint: `${provider} ••••${lastFour}`,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'project_id,endpoint_id' })

  if (error) throw new Error(error.message)
  return { lastFour }
}

export async function getProjectCaptchaSecret(
  admin: SupabaseClient<Database>,
  projectId: string,
  provider: ProjectCaptchaProvider,
): Promise<string | null> {
  const { data, error } = await admin
    .from('project_integration_secrets')
    .select('endpoint_id, kind, ciphertext, initialization_vector, auth_tag, key_version, destination_hint')
    .eq('project_id', projectId)
    .eq('endpoint_id', CAPTCHA_ENDPOINT_IDS[provider])
    .maybeSingle()

  if (error || !data) return null
  try {
    const decrypted = decryptSecret(data as StoredIntegrationSecret)
    return decrypted.token || null
  } catch {
    return null
  }
}

export async function getProjectCaptchaSecretStatus(
  admin: SupabaseClient<Database>,
  projectId: string,
): Promise<Record<ProjectCaptchaProvider, { configured: boolean; lastFour: string | null }>> {
  const { data } = await admin
    .from('project_integration_secrets')
    .select('endpoint_id, destination_hint')
    .eq('project_id', projectId)
    .in('endpoint_id', [CAPTCHA_ENDPOINT_IDS.turnstile, CAPTCHA_ENDPOINT_IDS.hcaptcha])

  const map = new Map((data || []).map((row) => [row.endpoint_id, row.destination_hint]))
  const extractLastFour = (hint?: string | null) => hint?.match(/••••(.{1,4})$/)?.[1] || null

  return {
    turnstile: {
      configured: map.has(CAPTCHA_ENDPOINT_IDS.turnstile),
      lastFour: extractLastFour(map.get(CAPTCHA_ENDPOINT_IDS.turnstile)),
    },
    hcaptcha: {
      configured: map.has(CAPTCHA_ENDPOINT_IDS.hcaptcha),
      lastFour: extractLastFour(map.get(CAPTCHA_ENDPOINT_IDS.hcaptcha)),
    },
  }
}

export async function deleteProjectCaptchaSecret(
  admin: SupabaseClient<Database>,
  projectId: string,
  provider: ProjectCaptchaProvider,
): Promise<void> {
  const { error } = await admin
    .from('project_integration_secrets')
    .delete()
    .eq('project_id', projectId)
    .eq('endpoint_id', CAPTCHA_ENDPOINT_IDS[provider])

  if (error) throw new Error(error.message)
}

export function hydrateEndpoint(
  kind: WebhookKind,
  endpoint: WebhookEndpoint | GitHubEndpoint,
  secret: IntegrationSecretPayload,
): WebhookEndpoint | GitHubEndpoint {
  const hydrated = {
    ...endpoint,
    url: secret.url || endpoint.url,
    ...(kind === 'generic' ? { signingSecret: secret.signingSecret } : {}),
  }

  if (kind === 'github') {
    return {
      ...(hydrated as GitHubEndpoint),
      token: secret.token || '',
    }
  }
  return hydrated
}

export async function resolveIntegrationEndpoint(
  admin: SupabaseClient<Database>,
  projectId: string,
  kind: WebhookKind,
  endpoint: WebhookEndpoint | GitHubEndpoint,
): Promise<{ endpoint: WebhookEndpoint | GitHubEndpoint; destinationHint: string }> {
  if (!endpoint.secretStored) {
    return {
      endpoint,
      destinationHint: integrationDestinationHint(kind, extractEndpointSecret(kind, endpoint), kind === 'github' ? endpoint as GitHubEndpoint : undefined),
    }
  }

  const secrets = await loadIntegrationSecrets(admin, projectId)
  const stored = secrets.get(endpoint.id)
  if (!stored || stored.kind !== kind) throw new Error('Integration credential is missing')
  return {
    endpoint: hydrateEndpoint(kind, endpoint, stored.secret),
    destinationHint: stored.destinationHint,
  }
}

export async function persistWebhookConfig(
  admin: SupabaseClient<Database>,
  projectId: string,
  input: unknown,
): Promise<WebhookConfig> {
  const normalized = normalizeWebhookConfig(input)
  const existing = await loadIntegrationSecrets(admin, projectId)
  const safe: WebhookConfig = {}
  const activeEndpointIds: string[] = []

  for (const kind of ['slack', 'discord', 'generic', 'github'] as const) {
    const endpoints = kind === 'github'
      ? normalized.github?.endpoints
      : normalized[kind]?.endpoints
    if (!endpoints?.length) continue

    const safeEndpoints: Array<WebhookEndpoint | GitHubEndpoint> = []
    for (const endpoint of endpoints) {
      const incoming = extractEndpointSecret(kind, endpoint)
      const candidatePrior = existing.get(endpoint.id)
      const prior = candidatePrior && candidatePrior.kind === kind ? candidatePrior : undefined
      const secret: IntegrationSecretPayload = {
        url: incoming.url || prior?.secret.url,
        token: incoming.token || prior?.secret.token,
        signingSecret: incoming.signingSecret || prior?.secret.signingSecret,
      }
      if (!hasRequiredEndpointSecret(kind, secret)) {
        throw new Error(kind === 'github' ? 'Enter a GitHub token before saving' : 'Enter a valid HTTPS webhook URL before saving')
      }

      const destinationHint = await saveIntegrationSecret(admin, projectId, kind, endpoint, secret)
      safeEndpoints.push(toSafeEndpoint(kind, endpoint, destinationHint))
      activeEndpointIds.push(endpoint.id)
    }

    if (kind === 'github') safe.github = { endpoints: safeEndpoints as GitHubEndpoint[] }
    else safe[kind] = { endpoints: safeEndpoints as WebhookEndpoint[] }
  }

  await removeStaleIntegrationSecrets(admin, projectId, activeEndpointIds)
  return safe
}
