import type { SupabaseClient } from '@supabase/supabase-js'
import {
  boardPasswordFingerprint,
  boardSsoCookieName,
  boardUnlockCookieName,
  boardVoterCookieName,
  isEmailDomainAllowed,
  verifyBoardCookiePayload,
} from './jwt-sso.ts'
import { isBoardPubliclyAccessible } from './public-board.ts'

export type RestrictedBoardAccessMode = 'password' | 'domain_allowlist' | 'jwt_only'
export type EffectiveBoardAccessMode = 'public' | 'unlisted' | RestrictedBoardAccessMode

export function isRestrictedBoardAccessMode(mode: unknown): mode is RestrictedBoardAccessMode {
  return mode === 'password' || mode === 'domain_allowlist' || mode === 'jwt_only'
}

export async function loadBoardAccessConfig(
  admin: SupabaseClient,
  board: Record<string, unknown>,
): Promise<{
  accessMode: EffectiveBoardAccessMode
  passwordHash: string | null
  allowedEmailDomains: string[]
}> {
  if ('access_mode' in board) {
    const rawMode = board.access_mode
    const accessMode: EffectiveBoardAccessMode =
      rawMode === 'unlisted' || isRestrictedBoardAccessMode(rawMode) ? rawMode : 'public'
    const passwordHash = typeof board.access_password_hash === 'string' ? board.access_password_hash : null
    const allowedEmailDomains = Array.isArray(board.allowed_email_domains)
      ? board.allowed_email_domains.filter((d): d is string => typeof d === 'string')
      : []
    return { accessMode, passwordHash, allowedEmailDomains }
  }

  const boardId = typeof board.id === 'string' ? board.id : null
  if (!boardId) {
    return { accessMode: 'public', passwordHash: null, allowedEmailDomains: [] }
  }

  const { data, error } = await admin
    .from('public_board_settings')
    .select('access_mode, access_password_hash, allowed_email_domains')
    .eq('id', boardId)
    .maybeSingle()

  if (error || !data) {
    return { accessMode: 'public', passwordHash: null, allowedEmailDomains: [] }
  }

  const row = data as {
    access_mode?: string | null
    access_password_hash?: string | null
    allowed_email_domains?: string[] | null
  }
  const rawMode = row.access_mode
  const accessMode: EffectiveBoardAccessMode =
    rawMode === 'unlisted' || isRestrictedBoardAccessMode(rawMode) ? rawMode : 'public'
  return {
    accessMode,
    passwordHash: row.access_password_hash || null,
    allowedEmailDomains: Array.isArray(row.allowed_email_domains) ? row.allowed_email_domains : [],
  }
}

export async function evaluateBoardViewerAccess(input: {
  admin: SupabaseClient
  board: Record<string, unknown> & { id?: string; project_id?: string; slug: string }
  getCookie: (name: string) => string | undefined
  viewerUser?: { id: string; email?: string | null; email_confirmed_at?: string | null } | null
  ownerUserId?: string | null
}): Promise<
  | { allowed: true; accessMode: EffectiveBoardAccessMode; isOwner: boolean }
  | { allowed: false; reason: 'not_found' }
  | { allowed: false; reason: 'locked'; accessMode: RestrictedBoardAccessMode }
> {
  if (!isBoardPubliclyAccessible(input.board)) {
    return { allowed: false, reason: 'not_found' }
  }

  let resolvedOwnerId = input.ownerUserId ?? null
  if (!resolvedOwnerId && input.viewerUser && input.board.project_id) {
    const { data: proj } = await input.admin
      .from('projects')
      .select('owner_user_id')
      .eq('id', input.board.project_id)
      .maybeSingle()
    resolvedOwnerId = proj?.owner_user_id || null
  }

  const isOwner = Boolean(input.viewerUser?.id && resolvedOwnerId && input.viewerUser.id === resolvedOwnerId)
  const { accessMode, passwordHash, allowedEmailDomains } = await loadBoardAccessConfig(
    input.admin,
    input.board,
  )

  if (!isRestrictedBoardAccessMode(accessMode) || isOwner) {
    return { allowed: true, accessMode, isOwner }
  }

  // Confirmed signed-in account matching domain_allowlist unlocks automatically
  if (
    accessMode === 'domain_allowlist' &&
    input.viewerUser?.email &&
    input.viewerUser.email_confirmed_at &&
    isEmailDomainAllowed(input.viewerUser.email, allowedEmailDomains)
  ) {
    return { allowed: true, accessMode, isOwner: false }
  }

  // Verified SSO cookie unlocks jwt_only, password, and (when domain matches) domain_allowlist
  const ssoPayload = verifyBoardCookiePayload<{
    slug?: string
    verified?: boolean
    email?: string
  }>(input.getCookie(boardSsoCookieName(input.board.slug)), input.board.slug)

  if (ssoPayload?.verified === true) {
    if (
      accessMode !== 'domain_allowlist' ||
      (typeof ssoPayload.email === 'string' && isEmailDomainAllowed(ssoPayload.email, allowedEmailDomains))
    ) {
      return { allowed: true, accessMode, isOwner: false }
    }
  }

  if (accessMode !== 'jwt_only') {
    const unlockPayload = verifyBoardCookiePayload<{
      slug?: string
      mode?: string
      pwdFp?: string
      email?: string
    }>(input.getCookie(boardUnlockCookieName(input.board.slug)), input.board.slug)

    if (unlockPayload && unlockPayload.mode === accessMode) {
      if (
        accessMode === 'password' &&
        unlockPayload.pwdFp === boardPasswordFingerprint(passwordHash)
      ) {
        return { allowed: true, accessMode, isOwner: false }
      }
      if (
        accessMode === 'domain_allowlist' &&
        typeof unlockPayload.email === 'string' &&
        isEmailDomainAllowed(unlockPayload.email, allowedEmailDomains)
      ) {
        return { allowed: true, accessMode, isOwner: false }
      }
    }
  }

  return { allowed: false, reason: 'locked', accessMode }
}

export interface VerifiedBoardSubmitterResult {
  verifiedEmail: string | null
  method: 'jwt_sso' | 'domain_allowlist_otp' | 'verified_email_otp' | 'authenticated_user' | null
  ssoIdentity?: {
    externalId?: string
    name?: string
    company?: string
    plan?: string
    mrrCents: number
  }
}

/**
 * Resolves a cryptographically verified submitter email on public/private boards.
 * Anonymous form-typed emails are NEVER treated as verified (prevents MRR spoofing
 * and Stripe/Dodo API quota burning).
 */
export function resolveVerifiedBoardSubmitterEmail(input: {
  boardSlug: string
  getCookie: (name: string) => string | undefined
  viewerUser?: { id: string; email?: string | null; email_confirmed_at?: string | null } | null
  submittedEmail?: string | null
}): VerifiedBoardSubmitterResult {
  const cleanSubmitted = input.submittedEmail ? input.submittedEmail.trim().toLowerCase() : ''

  // 1. Signed HS256 JWT SSO cookie
  const ssoPayload = verifyBoardCookiePayload<{
    slug?: string
    verified?: boolean
    email?: string
    externalId?: string
    name?: string
    company?: string
    plan?: string
    mrrCents?: number
  }>(input.getCookie(boardSsoCookieName(input.boardSlug)), input.boardSlug)

  if (ssoPayload?.verified === true && typeof ssoPayload.email === 'string') {
    const ssoEmail = ssoPayload.email.trim().toLowerCase()
    if (ssoEmail.includes('@') && (!cleanSubmitted || cleanSubmitted === ssoEmail)) {
      return {
        verifiedEmail: ssoEmail,
        method: 'jwt_sso',
        ssoIdentity: {
          externalId: typeof ssoPayload.externalId === 'string' ? ssoPayload.externalId : undefined,
          name: typeof ssoPayload.name === 'string' ? ssoPayload.name : undefined,
          company: typeof ssoPayload.company === 'string' ? ssoPayload.company : undefined,
          plan: typeof ssoPayload.plan === 'string' ? ssoPayload.plan : undefined,
          mrrCents:
            typeof ssoPayload.mrrCents === 'number' && Number.isFinite(ssoPayload.mrrCents) && ssoPayload.mrrCents >= 0
              ? Math.round(ssoPayload.mrrCents)
              : 0,
        },
      }
    }
  }

  // 2. Signed domain_allowlist 6-digit email OTP unlock cookie
  const unlockPayload = verifyBoardCookiePayload<{
    slug?: string
    mode?: string
    email?: string
  }>(input.getCookie(boardUnlockCookieName(input.boardSlug)), input.boardSlug)

  if (
    unlockPayload?.mode === 'domain_allowlist' &&
    typeof unlockPayload.email === 'string'
  ) {
    const otpEmail = unlockPayload.email.trim().toLowerCase()
    if (otpEmail.includes('@') && (!cleanSubmitted || cleanSubmitted === otpEmail)) {
      return {
        verifiedEmail: otpEmail,
        method: 'domain_allowlist_otp',
      }
    }
  }

  // 3. Signed quick-verify voter email OTP cookie (30-day board-scoped cookie)
  const voterPayload = verifyBoardCookiePayload<{
    purpose?: string
    slug?: string
    email?: string
    verified?: boolean
  }>(input.getCookie(boardVoterCookieName(input.boardSlug)), input.boardSlug)

  if (
    voterPayload?.purpose === 'verified_voter' &&
    voterPayload.verified === true &&
    typeof voterPayload.email === 'string'
  ) {
    const voterEmail = voterPayload.email.trim().toLowerCase()
    if (voterEmail.includes('@') && (!cleanSubmitted || cleanSubmitted === voterEmail)) {
      return {
        verifiedEmail: voterEmail,
        method: 'verified_email_otp',
      }
    }
  }

  // 4. Confirmed signed-in feedbacks.dev account whose email matches the submitted email
  if (
    cleanSubmitted &&
    input.viewerUser?.email &&
    input.viewerUser.email_confirmed_at &&
    input.viewerUser.email.trim().toLowerCase() === cleanSubmitted
  ) {
    return {
      verifiedEmail: cleanSubmitted,
      method: 'authenticated_user',
    }
  }

  return { verifiedEmail: null, method: null }
}

/**
 * Returns the current viewer's cryptographically verified email on a board, if any
 * (JWT SSO cookie -> domain allowlist OTP cookie -> quick-verify OTP cookie -> confirmed account).
 */
export function getVerifiedBoardVoterEmail(input: {
  boardSlug: string
  getCookie: (name: string) => string | undefined
  viewerUser?: { id: string; email?: string | null; email_confirmed_at?: string | null } | null
}): {
  email: string | null
  method: VerifiedBoardSubmitterResult['method']
} {
  const fromCookies = resolveVerifiedBoardSubmitterEmail({
    boardSlug: input.boardSlug,
    getCookie: input.getCookie,
    viewerUser: null,
    submittedEmail: null,
  })
  if (fromCookies.verifiedEmail) {
    return { email: fromCookies.verifiedEmail, method: fromCookies.method }
  }

  if (input.viewerUser?.email && input.viewerUser.email_confirmed_at) {
    const userEmail = input.viewerUser.email.trim().toLowerCase()
    if (userEmail.includes('@')) {
      return { email: userEmail, method: 'authenticated_user' }
    }
  }

  return { email: null, method: null }
}
