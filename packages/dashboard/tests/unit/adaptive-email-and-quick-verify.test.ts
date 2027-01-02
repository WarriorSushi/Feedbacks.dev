import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import {
  BOARD_VOTER_OTP_SEND_BOARD_LIMIT,
  BOARD_VOTER_OTP_SEND_EMAIL_LIMIT,
  BOARD_VOTER_OTP_VERIFY_EMAIL_LIMIT,
  OWNER_HOURLY_ROLLUP_DAILY_LIMIT,
  OWNER_INSTANT_EMAIL_DAILY_LIMIT,
  OWNER_INSTANT_EMAIL_LIMIT,
} from '../../src/lib/board-anti-abuse.ts'
import {
  boardVoterCookieName,
  createVoterVerifyChallenge,
  signBoardCookiePayload,
  verifyVoterVerifyChallenge,
} from '../../src/lib/jwt-sso.ts'
import {
  getVerifiedBoardVoterEmail,
  resolveVerifiedBoardSubmitterEmail,
} from '../../src/lib/board-access.ts'
import { DEFAULT_JOBS } from '../../../../scripts/kvm-cron.mjs'

const dashboardRoot = path.resolve(import.meta.dirname, '../..')

function read(relPath: string): string {
  return readFileSync(path.join(dashboardRoot, relPath), 'utf8')
}

test('3-stage adaptive email brake enforces instant (3/hr, 6/day) -> hourly rollup (3/day) -> daily digest', () => {
  assert.equal(OWNER_INSTANT_EMAIL_LIMIT, 3)
  assert.equal(OWNER_INSTANT_EMAIL_DAILY_LIMIT, 6)
  assert.equal(OWNER_HOURLY_ROLLUP_DAILY_LIMIT, 3)

  const notifications = read('src/lib/notifications.ts')
  assert.match(notifications, /route:\s*'owner-email-burst'/)
  assert.match(notifications, /route:\s*'owner-email-daily-burst'/)
  assert.match(notifications, /route:\s*'owner-email-hourly-pending'/)
  assert.match(notifications, /route:\s*'owner-email-digest-pending'/)
  assert.match(notifications, /route:\s*'owner-email-hourly-rollup-daily'/)
  assert.match(notifications, /export async function sendHourlyProjectFeedbackRollup/)
  assert.match(notifications, /steppedDownToDaily:\s*true/)

  const digestCron = read('src/app/api/cron/notification-digests/route.ts')
  assert.match(digestCron, /searchParams\.get\('mode'\) === 'hourly'/)
  assert.match(digestCron, /listActiveScopedRateLimitKeys\(admin, 'owner-email-hourly-pending'/)
  assert.match(digestCron, /sendHourlyProjectFeedbackRollup\(/)
  assert.match(digestCron, /clearScopedRateLimit\(admin, 'owner-email-hourly-pending'/)

  assert.ok(
    DEFAULT_JOBS.some(
      (job) =>
        job.name === 'hourly_email_rollups' &&
        job.schedule === 'hourly' &&
        job.path === '/api/cron/notification-digests?mode=hourly',
    ),
    'kvm-cron DEFAULT_JOBS must register hourly_email_rollups',
  )
})

test('createVoterVerifyChallenge and verifyVoterVerifyChallenge bind 6-digit OTP to slug and email', () => {
  const prevKey = process.env.INTEGRATION_SECRET_ENCRYPTION_KEY
  process.env.INTEGRATION_SECRET_ENCRYPTION_KEY = Buffer.alloc(32, 9).toString('base64')
  try {
    const challenge = createVoterVerifyChallenge('acme-board', 'Alex@Example.com', 600)
    assert.match(challenge.code, /^\d{6}$/)

    assert.equal(verifyVoterVerifyChallenge('acme-board', 'alex@example.com', challenge.code, challenge.challengeToken), true)
    assert.equal(verifyVoterVerifyChallenge('acme-board', 'alex@example.com', '000000', challenge.challengeToken), false)
    assert.equal(verifyVoterVerifyChallenge('acme-board', 'other@example.com', challenge.code, challenge.challengeToken), false)
    assert.equal(verifyVoterVerifyChallenge('other-board', 'alex@example.com', challenge.code, challenge.challengeToken), false)
    assert.equal(verifyVoterVerifyChallenge('acme-board', 'alex@example.com', challenge.code, `${challenge.challengeToken}x`), false)

    const expired = createVoterVerifyChallenge('acme-board', 'alex@example.com', -10)
    assert.equal(verifyVoterVerifyChallenge('acme-board', 'alex@example.com', expired.code, expired.challengeToken), false)
  } finally {
    if (prevKey === undefined) delete process.env.INTEGRATION_SECRET_ENCRYPTION_KEY
    else process.env.INTEGRATION_SECRET_ENCRYPTION_KEY = prevKey
  }
})

test('fb_board_voter cookie verifies identity for both submissions and voting while blocking spoofed form emails', () => {
  const prevKey = process.env.INTEGRATION_SECRET_ENCRYPTION_KEY
  process.env.INTEGRATION_SECRET_ENCRYPTION_KEY = Buffer.alloc(32, 11).toString('base64')
  try {
    const slug = 'roadmap-demo'
    const voterCookie = signBoardCookiePayload(
      { purpose: 'verified_voter', slug, email: 'sam@acme.io', verified: true },
      30 * 24 * 3600,
    )
    const getCookie = (name: string) => (name === boardVoterCookieName(slug) ? voterCookie : undefined)

    const voter = getVerifiedBoardVoterEmail({ boardSlug: slug, getCookie, viewerUser: null })
    assert.deepEqual(voter, { email: 'sam@acme.io', method: 'verified_email_otp' })

    const submitOk = resolveVerifiedBoardSubmitterEmail({
      boardSlug: slug,
      getCookie,
      viewerUser: null,
      submittedEmail: 'SAM@ACME.IO',
    })
    assert.equal(submitOk.verifiedEmail, 'sam@acme.io')
    assert.equal(submitOk.method, 'verified_email_otp')

    const submitSpoof = resolveVerifiedBoardSubmitterEmail({
      boardSlug: slug,
      getCookie,
      viewerUser: null,
      submittedEmail: 'ceo@othercompany.com',
    })
    assert.equal(submitSpoof.verifiedEmail, null)
    assert.equal(submitSpoof.method, null)
  } finally {
    if (prevKey === undefined) delete process.env.INTEGRATION_SECRET_ENCRYPTION_KEY
    else process.env.INTEGRATION_SECRET_ENCRYPTION_KEY = prevKey
  }
})

test('verify-email route, vote/submit enforcement, and PublicBoard UX stay properly wired', () => {
  assert.equal(BOARD_VOTER_OTP_SEND_EMAIL_LIMIT, 3)
  assert.equal(BOARD_VOTER_OTP_SEND_BOARD_LIMIT, 20)
  assert.equal(BOARD_VOTER_OTP_VERIFY_EMAIL_LIMIT, 5)

  const verifyRoute = read('src/app/api/boards/[slug]/verify-email/route.ts')
  assert.match(verifyRoute, /board-voter-otp-send-email/)
  assert.match(verifyRoute, /board-voter-otp-send-board/)
  assert.match(verifyRoute, /board-voter-otp-verify/)
  assert.match(verifyRoute, /VERIFIED_COOKIE_TTL_SECONDS = 30 \* 24 \* 3600/)
  assert.match(verifyRoute, /httpOnly:\s*true/)
  assert.doesNotMatch(verifyRoute, /renderBrandedEmail\(/)

  const voteRoute = read('src/app/api/boards/[slug]/vote/route.ts')
  assert.match(voteRoute, /board\.require_email_to_vote === true && !verifiedVoter\.email && !access\.isOwner/)
  assert.match(voteRoute, /email_verification_required/)
  assert.match(voteRoute, /verifiedVoter\.email \? `email:\$\{verifiedVoter\.email\}` : voterDevice\.id/)

  const submitRoute = read('src/app/api/boards/[slug]/submit/route.ts')
  assert.match(submitRoute, /board\.require_email_to_vote === true &&/)
  assert.match(submitRoute, /email_verification_required/)

  const publicBoard = read('src/app/p/[slug]/public-board.tsx')
  assert.match(publicBoard, /BoardQuickVerifyModal/)
  assert.match(publicBoard, /Upvoted! Want a heads-up when this ships\?/)
  assert.match(publicBoard, /data\.code === 'email_verification_required'/)

  const inspector = read('src/components/board-settings/BoardVisualInspector.tsx')
  assert.match(inspector, /Quick email verification/)
  assert.match(inspector, /require_email_to_vote/)
})
