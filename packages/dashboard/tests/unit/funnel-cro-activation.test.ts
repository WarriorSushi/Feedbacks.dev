import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const dashboardRoot = path.resolve(import.meta.dirname, '../..')
const read = (relPath: string) => readFileSync(path.join(dashboardRoot, relPath), 'utf8')

test('Cycle 7 CRO: landing, pricing, and switcher CTAs pass signup intent and preserve mobile 390px layout safety', () => {
  const page = read('src/app/page.tsx')
  const hero = read('src/components/landing-yc-hero.tsx')
  const pricingCards = read('src/components/pricing-cards-toggle.tsx')
  const shell = read('src/components/marketing-acquisition-shell.tsx')
  const globals = read('src/app/globals.css')
  const middleware = read('src/middleware.ts')

  assert.match(page, /const signupHref = `\$\{authHref\}\?mode=signup`/)
  assert.match(page, /const signInHref = `\$\{authHref\}\?mode=signin`/)
  assert.match(pricingCards, /const authSeparator = authHref\.includes\('\?'\) \? '&' : '\?'/)
  assert.match(shell, /mode=signup/)
  assert.doesNotMatch(shell, /href="\/early-access"/)
  assert.match(globals, /scroll-margin-top:\s*96px;/)
  assert.match(middleware, /resolvePublicRequestUrl\(request\.nextUrl, request\.headers\)/)

  // Auto-playing 1A Flight-Recorder movie & 5A receipt compare stay mobile-safe and avoid pure white tokens
  assert.match(hero, /LandingReceiptCompare/)
  assert.match(hero, /FLIGHT RECORDER/)
  assert.doesNotMatch(hero, /\btext-white\b|\bbg-white\b|#FFFFFF/i)

  // Branched mobile flowchart stays in 3-3-2-1-3-2-1 tree shape with SVG connectors & staggered Stage 1->2 levels
  assert.doesNotMatch(globals, /\.lp-flow-svg\s*\{\s*display:\s*none/)
  assert.match(globals, /\.lp-flow-row-3\s*\{\s*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/)
  assert.match(hero, /from:\s*0,\s*to:\s*4,\s*color:\s*'#1A1A1A'[\s\S]*midRatio:\s*0\.36/)
  assert.match(hero, /from:\s*2,\s*to:\s*4,\s*color:\s*'#065F5B'[\s\S]*midRatio:\s*0\.64/)
  assert.doesNotMatch(hero, /from:\s*1,\s*to:\s*3/)
})

test('Cycle 7 Pricing & Switcher: Early Adopter, 5-invite referral, Dodo Payments clarity, and modernized Canny page', () => {
  const pricing = read('src/app/pricing/page.tsx')
  const pricingMd = read('src/app/pricing.md/route.ts')
  const canny = read('src/app/canny-alternative/page.tsx')
  const featurebase = read('src/app/featurebase-alternative/page.tsx')
  const userjot = read('src/app/userjot-alternative/page.tsx')

  assert.doesNotMatch(pricing, /Early Adopter Programme/)
  assert.match(pricing, /Invite 5 builders/)
  assert.match(pricing, /Dodo Payments/)
  assert.match(pricing, /sticky left-0 z-10/)
  assert.doesNotMatch(pricingMd, /Early Adopter Programme/)
  assert.match(pricingMd, /Dodo Payments/)

  assert.match(canny, /Drop Canny&apos;s tracked-user tax/)
  assert.match(canny, /Migrate from Canny in 2 minutes/)
  assert.match(canny, /When Canny fits better/)
  assert.match(canny, /sticky left-0 z-10/)
  assert.doesNotMatch(canny, /'<25KB'/)
  assert.match(featurebase, /sticky left-0 z-10/)
  assert.match(userjot, /sticky left-0 z-10/)
})

test('Cycle 7 Activation & Paywalls: Vibe-Coder install MCP shortcut, deduped dashboard test CTA, synced Billing Pro table, and Onboarding guardrails', () => {
  const installTab = read('src/app/(dashboard)/projects/[id]/install-tab.tsx')
  const apiDocs = read('src/app/(dashboard)/projects/[id]/api-docs.tsx')
  const dashboard = read('src/app/(dashboard)/dashboard/page.tsx')
  const rail = read('src/components/setup-activation-rail.tsx')
  const billing = read('src/app/(dashboard)/billing/billing-client.tsx')
  const boardPro = read('src/components/board-settings/BoardProAccessCard.tsx')
  const onboarding = read('src/app/onboarding/onboarding-client.tsx')

  assert.match(installTab, /Copy AI Prompt/)
  assert.match(installTab, /claude mcp add --transport http feedbacks/)
  assert.match(apiDocs, /Open Connect AI snippets/)
  assert.match(dashboard, /hideHeaderTestAction=\{total === 0\}/)
  assert.doesNotMatch(rail, /\btext-white\b|\bbg-white\b|#FFFFFF/i)

  assert.match(billing, /Seamless JWT End-User SSO & verified MRR/)
  assert.match(billing, /Private \/ internal boards/)
  assert.match(billing, /Automatic Stripe & Dodo MRR enrichment/)
  assert.match(billing, /Dodo Payments/)
  assert.doesNotMatch(billing, /href="\/early-access"/)
  assert.match(boardPro, /Upgrade to Pro \(\$19\/mo or \$15\/mo annual\)/)
  assert.match(onboarding, /Create project now/)
  assert.match(onboarding, /Annual \(-21%\)/)
  assert.match(onboarding, /Dodo Payments/)
})
