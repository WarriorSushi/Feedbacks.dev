import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import test from 'node:test'

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

test('tracked project files do not contain em dashes', () => {
  const repositoryRoot = fileURLToPath(new URL('../../../../', import.meta.url))
  const trackedFiles = execFileSync('git', ['ls-files', '-z'], {
    cwd: repositoryRoot,
    encoding: 'utf8',
  }).split('\0').filter(Boolean)
  const literalDash = String.fromCodePoint(0x2014)
  const escapedDash = ['\\', 'u2014'].join('')
  const htmlDash = /&(?:mdash|#8212|#x2014);/i

  for (const file of trackedFiles) {
    if (file.startsWith('packages/dashboard/public/widget/')) continue
    const absolutePath = join(repositoryRoot, file)
    if (!existsSync(absolutePath)) continue
    const contents = readFileSync(absolutePath)
    if (contents.includes(0)) continue

    const text = contents.toString('utf8')
    assert.equal(text.includes(literalDash), false, `${file} contains a literal em dash`)
    assert.equal(text.includes(escapedDash), false, `${file} contains an escaped em dash`)
    assert.equal(htmlDash.test(text), false, `${file} contains an HTML em dash`)
  }
})

test('landing page explains the agent-native feedback loop, Remote MCP, and Canny pricing advantage', () => {
  const source = read('../../src/app/page.tsx')
  const hero = read('../../src/components/landing-yc-hero.tsx')
  const features = read('../../src/components/landing-features-install.tsx')
  const calculator = read('../../src/components/landing-canny-calculator.tsx')
  const pricingCards = read('../../src/components/pricing-cards-toggle.tsx')

  assert.match(source, /LandingYcHero/)
  assert.match(source, /LandingFeaturesInstall/)
  assert.match(source, /LandingCannyCalculator/)
  assert.match(source, /PricingCardsToggle/)
  assert.match(source, /pinkBrand/)
  assert.match(source, /generateInstallSnippets/)
  assert.match(pricingCards, /Unlimited projects, feedbacks & tracked (users|voters)/)
  assert.match(features, /36-Tool Remote MCP/)
  assert.match(features, /Zero third-party ad or tracking scripts/)
  assert.doesNotMatch(source, /mascots-v2|Win98Chrome/)
  assert.match(hero, /id="heroCanvas"/)
  assert.match(hero, /id="scroll-flowchart"/)
  assert.match(hero, /Live 10-Second Sandbox/)
  assert.match(hero, /Simulate 504 Bug/)
  assert.match(hero, /get_agent_fix_packet/)
  assert.match(calculator, /Active Customers/)
  assert.match(calculator, /Team Seats/)
  assert.match(calculator, /feedbacks(<\/span>)?\.dev Pro/)
  assert.doesNotMatch(source, /createServerSupabase/)
  assert.doesNotMatch(source, /userbase|Collecting user feedbacks/)
})

test('hosted widget and on-demand capture assets are cross-origin compatible and always revalidated', () => {
  const nextConfig = read('../../next.config.js')

  assert.match(nextConfig, /source: '\/widget\/:path\*'/)
  assert.match(nextConfig, /key: 'Access-Control-Allow-Origin'[\s\S]*value: '\*'/)
  assert.match(nextConfig, /key: 'Cross-Origin-Resource-Policy'[\s\S]*value: 'cross-origin'/)
  assert.match(nextConfig, /max-age=0, s-maxage=0, must-revalidate/)
  assert.doesNotMatch(nextConfig, /bodySizeLimit: '10mb'/)
})

test('mascot moments stay contextual across marketing, docs, early-adopter, and guided onboarding', () => {
  const mascot = read('../../src/components/mascot-spotlight.tsx')
  const earlyAccess = read('../../src/app/early-access/page.tsx')
  const programme = read('../../src/app/(dashboard)/early-adopter/page.tsx')
  const docs = read('../../src/app/docs/[[...slug]]/page.tsx')
  const tour = read('../../src/components/product-tour.tsx')
  const css = read('../../src/app/globals.css')

  for (const variant of ['early-adopter', 'docs', 'settings', 'tour', 'pro-for-free', 'billing']) {
    assert.match(mascot, new RegExp(variant))
  }
  assert.match(mascot, /mascots-dashboard/)
  assert.match(earlyAccess, /variant="early-adopter"/)
  assert.match(programme, /variant="early-adopter"/)
  assert.match(docs, /src=\{getDocsMascot\(page\.slug\)\}/)
  assert.match(tour, /getTourMascotVariant/)
  assert.match(tour, /target\.includes\('theme'\)/)
  assert.match(tour, /target\.includes\('install'\)/)
  assert.doesNotMatch(css, /\.windows98\s*\{/)
})

test('guided onboarding cannot strand an account on a missing project route', () => {
  const layout = read('../../src/app/(dashboard)/layout.tsx')
  const tour = read('../../src/components/product-tour.tsx')
  const projectSection = read('../../src/app/(dashboard)/projects/[id]/[section]/page.tsx')
  const projectCreation = read('../../src/app/(dashboard)/projects/new/page.tsx')

  assert.match(layout, /projects\?\.find\(\(project\) => project\.id === pathProjectId\)\?\.id/)
  assert.doesNotMatch(layout, /const currentProjectId = projectMatch\?\.\[1\]/)
  assert.match(tour, /Create your first project to continue/)
  assert.match(tour, /saveTutorialProgress\(tutorialId, \{ stepIndex: safeIndex \}\)/)
  assert.match(tour, /Continue guided tour/)
  assert.match(tour, /tourRecovered/)
  assert.match(projectSection, /if \(id === 'new'\) recoverTour\(\)/)
  assert.match(projectSection, /guidedTour=\$\{tutorialId\}&tourStep=\$\{safeStep\}&tourRecovered=missing-project/)
  assert.match(projectCreation, /withTutorialContext/)
  assert.match(projectCreation, /feedbacks:project-created/)
})

test('marketing routes expose a crawlable acquisition foundation without indexing private workspaces', () => {
  const layout = read('../../src/app/layout.tsx')
  const landing = read('../../src/app/page.tsx')
  const robots = read('../../src/app/robots.ts')
  const sitemap = read('../../src/app/sitemap.ts')
  const openGraph = read('../../src/app/opengraph-image.tsx')
  const publicBoard = read('../../src/app/p/[slug]/page.tsx')
  const docs = read('../../src/app/docs/[[...slug]]/page.tsx')
  const llms = read('../../src/app/llms.txt/route.ts')
  const widgetLanding = read('../../src/app/feedback-widget/page.tsx')
  const nextjsLanding = read('../../src/app/feedback-widget/nextjs/page.tsx')
  const comparisonLanding = read('../../src/app/canny-alternative/page.tsx')
  const indexNow = read('../../../../scripts/submit-indexnow.mjs')
  const site = read('../../src/lib/site.ts')

  assert.match(site, /SITE_ORIGIN = 'https:\/\/www\.feedbacks\.dev'/)
  assert.match(layout, /metadataBase: new URL\(SITE_ORIGIN\)/)
  assert.match(landing, /SoftwareApplication/)
  assert.match(landing, /summary_large_image/)
  assert.match(landing, /alternates: \{ canonical: '\/' \}/)
  assert.match(robots, /sitemap: `\$\{SITE_ORIGIN\}\/sitemap\.xml`/)
  assert.match(robots, /'\/dashboard'/)
  assert.match(robots, /'\/api\/'/)
  assert.match(robots, /'\/feedback\$'/)
  assert.match(robots, /'\/feedback\/'/)
  assert.doesNotMatch(robots, /'\/feedback',/)
  assert.match(sitemap, /DOCS_PAGES/)
  assert.match(sitemap, /`\$\{SITE_ORIGIN\}\/boards`/)
  assert.match(sitemap, /`\$\{SITE_ORIGIN\}\/feedback-widget`/)
  assert.match(sitemap, /`\$\{SITE_ORIGIN\}\/feedback-widget\/nextjs`/)
  assert.match(sitemap, /`\$\{SITE_ORIGIN\}\/canny-alternative`/)
  assert.match(sitemap, /\.eq\('visibility', 'public'\)/)
  assert.match(sitemap, /\.eq\('directory_opt_in', true\)/)
  assert.match(sitemap, /`\$\{SITE_ORIGIN\}\/p\/\$\{encodeURIComponent\(board\.slug\)\}`/)
  assert.match(publicBoard, /isBoardListedInDirectory\(board\)/)
  assert.match(publicBoard, /index: false, follow: false/)
  assert.match(docs, /alternates: \{ canonical: canonicalPath \}/)
  assert.match(llms, /DOCS_PAGES\.map/)
  assert.match(llms, /pricing\.md/)
  assert.match(llms, /llms-full\.txt/)
  assert.match(llms, /Content-Type': 'text\/markdown; charset=utf-8'/)
  assert.match(widgetLanding, /FAQPage/)
  assert.match(widgetLanding, /SoftwareApplication/)
  assert.match(nextjsLanding, /HowTo/)
  assert.match(nextjsLanding, /app\/layout\.tsx/)
  assert.match(comparisonLanding, /Canny pricing and plan features/)
  assert.match(comparisonLanding, /Reviewed August 20, 2026/)
  assert.match(indexNow, /api\.indexnow\.org\/indexnow/)
  assert.match(indexNow, /keyLocation/)
  assert.match(openGraph, /ImageResponse/)
  assert.match(openGraph, /Find what users need\./)
  assert.match(landing, /\/early-access/)
})

test('first-run and public feedback screens keep optional work out of the main path', () => {
  const newProject = read('../../src/app/(dashboard)/projects/new/page.tsx')
  const inbox = [
    read('../../src/app/(dashboard)/feedback/page.tsx'),
    read('../../src/app/(dashboard)/feedback/feedback-inbox-client.tsx'),
  ].join('\n')
  const publicForm = read('../../src/components/boards/BoardSubmitForm.tsx')

  assert.match(newProject, /Name your app or website/)
  assert.match(newProject, /Add project details/)
  assert.match(newProject, /Create project and get the snippet/)
  assert.doesNotMatch(newProject, /Choose a different first goal/)
  assert.doesNotMatch(newProject, /What happens next/)
  assert.match(inbox, /Review new messages and move the useful signal forward\./)
  assert.match(inbox, /showMoreFilters/)
  assert.match(publicForm, /What do you need\?/)
  assert.match(publicForm, /className="sr-only"/)
})

test('project creation checks plan limits before writing a project', () => {
  const route = read('../../src/app/api/projects/route.ts')
  const billing = read('../../src/lib/billing.ts')
  const atomicWrites = read('../../src/lib/atomic-quota-writes.ts')
  const migration = read('../../../../sql/063_atomic_free_plan_quota_writes.sql')
  const plans = read('../../../shared/src/plans.ts')

  assert.match(plans, /projectLimit: 2/)
  assert.match(route, /assertCanCreateProject/)
  assert.match(route, /createProjectWithAtomicQuota/)
  assert.match(atomicWrites, /create_project_with_quota/)
  assert.match(migration, /pg_advisory_xact_lock/)
  assert.match(migration, /insert into public\.projects/)
  assert.match(route, /status: 403/)
  assert.match(billing, /project_limit_reached/)
})

test('navigation gives product updates user context instead of an ambiguous release-notes label', () => {
  const sidebar = read('../../src/components/sidebar.tsx')
  const projectHome = read('../../src/app/(dashboard)/projects/[id]/project-home.tsx')
  const updatesOnboarding = read('../../src/components/product-updates/UpdatesOnboarding.tsx')

  assert.match(sidebar, /label: 'Updates'/)
  assert.match(projectHome, /Product updates/)
  assert.match(updatesOnboarding, /useState<Choice>\(\s*modules\.feedback \? ["']both["'] : ["']updates["']/)
  assert.doesNotMatch(updatesOnboarding, /localStorage/)
  assert.doesNotMatch(sidebar, /label: 'Release notes'/)
})

test('release note editor exposes recovery and destructive actions without vague page naming', () => {
  const editor = [
    read('../../src/components/product-updates/ProductUpdatesTab.tsx'),
    read('../../src/components/product-updates/ProductUpdatesPreviewAside.tsx'),
  ].join('\n')
  const imageEditor = read('../../src/components/product-updates/ProductUpdateImageEditor.tsx')
  const presentation = read('../../src/components/product-updates/ProductUpdatePresentation.tsx')
  const widgetStyles = read('../../../widget/src/styles.css')
  const input = read('../../src/components/ui/input.tsx')
  const textarea = read('../../src/components/ui/textarea.tsx')

  assert.match(editor, /Edit release note/)
  assert.doesNotMatch(editor, /Edit product update/)
  assert.match(editor, /Reload saved version/)
  assert.match(editor, /Saved version recovery/)
  assert.match(editor, /Editing paused for safety/)
  assert.match(editor, /fixed bottom-/)
  assert.match(editor, /requestWithFreshVersion/)
  assert.match(editor, /recoveredFromConflict/)
  assert.match(editor, /Choose image/)
  assert.match(editor, /Replace image/)
  assert.match(editor, /imageInputRef\.current\?\.click/)
  assert.match(editor, /imageUrl: result\.update\.imageUrl/)
  assert.match(editor, /pendingImagePreviewUrl/)
  assert.match(editor, /Previewing unsaved crop/)
  assert.match(editor, /placeholder="What changed\?"/)
  assert.match(editor, /placeholder="Briefly explain what’s new and why it matters\."/)
  assert.match(imageEditor, /onPreviewChange\(nextPreviewUrl\)/)
  assert.match(imageEditor, /URL\.revokeObjectURL/)
  assert.match(presentation, /release-note-preview-image[\s\S]*className="mt-4 h-auto w-full rounded-md"/)
  assert.doesNotMatch(presentation, /release-note-preview-image[\s\S]*aspect-video/)
  assert.match(widgetStyles, /\.fb-update-image\{[^}]*width:100%;height:auto/)
  assert.doesNotMatch(widgetStyles, /\.fb-update-image\{[^}]*(?:aspect-ratio|object-fit)/)
  assert.match(input, /bg-surface-overlay/)
  assert.match(textarea, /bg-surface-overlay/)
  assert.match(input, /disabled:bg-muted\/60[\s\S]*disabled:opacity-100/)
  assert.match(textarea, /disabled:bg-muted\/60[\s\S]*disabled:opacity-100/)
  assert.match(editor, /Delete release note/)
  assert.match(editor, /Remove image/)
  assert.match(editor, /Editing does not re-announce this release note/)
  assert.match(editor, /Publishing creates this release note&apos;s announcement identity/)
  assert.match(editor, /Save correction/)
  assert.match(editor, /Confirm publish/)
  assert.match(editor, /ProductUpdateVisibilityToggle/)
  assert.match(editor, /hydratedUpdateRef/)
  assert.match(imageEditor, /Drag inside the frame to move it/)
  assert.match(imageEditor, /Resize from top left/)
  assert.match(imageEditor, /resizeProductUpdateCropFromCorner/)
  assert.doesNotMatch(imageEditor, /Horizontal crop position/)
})

test('dashboard mutations preserve mounted content and scope progress to the affected item', () => {
  const updates = read('../../src/components/product-updates/ProductUpdatesTab.tsx')
  const updatesOverview = read('../../src/components/product-updates/ProductUpdatesOverview.tsx')
  const inbox = [
    read('../../src/app/(dashboard)/feedback/page.tsx'),
    read('../../src/app/(dashboard)/feedback/feedback-inbox-client.tsx'),
  ].join('\n')
  const feedbackActions = read('../../src/app/(dashboard)/feedback/[id]/feedback-actions.tsx')
  const projectSettings = read('../../src/app/(dashboard)/projects/[id]/project-tabs.tsx')
  const customize = read('../../src/app/(dashboard)/projects/[id]/customize-tab.tsx')
  const boardSettings = read('../../src/components/board-settings/BoardSettingsTabs.tsx')

  assert.match(updates, /pendingListAction/)
  assert.match(updates, /current\.filter\(\(item\) => item\.id !== update\.id\)/)
  assert.match(updates, /window\.history\.replaceState/)
  assert.match(updatesOverview, /data-pending-action/)
  assert.match(updatesOverview, /aria-busy=\{rowBusy\}/)
  assert.match(updatesOverview, /Delete\?/)
  assert.doesNotMatch(updates, /window\.confirm/)
  assert.match(inbox, /hasLoadedRef/)
  assert.match(inbox, /window\.history\.pushState/)
  assert.match(inbox, /Updating results/)
  assert.doesNotMatch(feedbackActions, /router\.refresh\(/)
  assert.doesNotMatch(projectSettings, /router\.refresh\(/)
  assert.doesNotMatch(customize, /router\.refresh\(/)
  assert.doesNotMatch(boardSettings, /router\.refresh\(/)
})

test('dashboard navigation retains the mounted workspace and uses route prefetching', () => {
  const layout = read('../../src/app/(dashboard)/layout.tsx')
  const sidebar = read('../../src/components/sidebar.tsx')
  const dashboardRoot = new URL('../../src/app/(dashboard)/', import.meta.url)
  const loadingBoundaries = [
    'loading.tsx',
    'api-docs/loading.tsx',
    'billing/loading.tsx',
    'dashboard/boards/loading.tsx',
    'feedback/loading.tsx',
    'feedback/[id]/loading.tsx',
    'integrations/loading.tsx',
    'projects/loading.tsx',
    'projects/new/loading.tsx',
    'projects/[id]/loading.tsx',
    'projects/[id]/verify/loading.tsx',
    'settings/loading.tsx',
  ]

  assert.doesNotMatch(layout, /key=\{pathname\}/)
  assert.match(sidebar, /router\.prefetch\(href\)/)
  assert.doesNotMatch(sidebar, /prefetch=\{false\}/)
  for (const path of loadingBoundaries) {
    assert.equal(existsSync(new URL(path, dashboardRoot)), false, `${path} should not replace mounted dashboard content`)
  }
})

test('feedback form editor refreshes stale baselines and exposes explicit recovery', () => {
  const editor = [
    read('../../src/app/(dashboard)/projects/[id]/customize-tab.tsx'),
    read('../../src/app/(dashboard)/projects/[id]/customize-tab-placement.tsx'),
  ].join('\n')

  assert.match(editor, /loadLatestProject/)
  assert.match(editor, /latestFingerprint === draftFingerprint/)
  assert.match(editor, /latestFingerprint === savedFingerprint/)
  assert.match(editor, /Feedbacks form already saved/)
  assert.match(editor, /Reload saved settings/)
  assert.match(editor, /The existing host becomes the inline form/)
  assert.match(editor, /Connect feedback to your own (navbar, footer, or menu )?button/)
  assert.match(editor, /Trigger selector/)
  assert.match(editor, /No code change needed/)
})

test('dense dashboard forms use clear tonal sections instead of one flat canvas', () => {
  const section = read('../../src/components/ui/workspace-section.tsx')
  const boardIdentity = read('../../src/components/board-settings/BoardIdentitySection.tsx')
  const boardVisibility = read('../../src/components/board-settings/BoardVisibilitySection.tsx')
  const inbox = [
    read('../../src/app/(dashboard)/feedback/page.tsx'),
    read('../../src/app/(dashboard)/feedback/feedback-inbox-client.tsx'),
  ].join('\n')

  assert.match(section, /rounded-lg border bg-card/)
  assert.match(section, /border-b bg-surface-raised\/70/)
  assert.match(boardIdentity, /WorkspaceSection/)
  assert.match(boardVisibility, /WorkspaceSection/)
  assert.match(inbox, /rounded-lg border bg-card/)
})

test('sidebar exposes dashboard, signals, inbox, and selected-project destinations', () => {
  const sidebar = read('../../src/components/sidebar.tsx')

  assert.match(sidebar, /label: 'Home'/)
  assert.match(sidebar, /label: 'Top Issues', icon: Sparkles/)
  assert.match(sidebar, /label: 'Inbox', icon: Inbox/)
  assert.match(sidebar, /label: 'Project Settings',[\s\S]*icon: SlidersHorizontal,[\s\S]*tourId: 'nav-project-overview',[\s\S]*projectTab: 'settings'/)
  assert.match(sidebar, /projectTab === 'home'/)
  assert.match(sidebar, /label: 'Feedbacks'/)
  assert.match(sidebar, /label: 'Your App'/)
  assert.match(sidebar, /label: 'Connect'/)
  assert.match(sidebar, /label: 'Board Designer'/)
  assert.match(sidebar, /label: 'Manage'/)
  assert.match(sidebar, /label: 'API & AI'/)
  assert.match(sidebar, /label: 'Feedbacks Form', icon: ClipboardPenLine/)
  assert.match(sidebar, /label: 'Install', icon: Code2/)
  assert.match(sidebar, /collapsedNavGroups/)
  assert.match(sidebar, /group\.items\.length > 1/)
  assert.match(sidebar, /aria-expanded=\{!groupCollapsed\}/)
  assert.match(sidebar, /aria-label=\{`\$\{groupCollapsed \? 'Expand' : 'Collapse'\} \$\{group\.label\}`\}/)
  assert.match(sidebar, /space-y-2/)
  assert.match(sidebar, /md:min-h-8/)
  assert.match(sidebar, /project-required\?feature=/)
  assert.match(sidebar, /label: 'Docs', icon: Library/)
  assert.match(sidebar, /label: 'Pro for free', icon: Gift/)
  assert.match(sidebar, /<FolderCog[^>]+\/> Manage projects/)
  assert.doesNotMatch(sidebar, /label: 'Invite friends'/)
  assert.equal(sidebar.match(/label: 'Docs'/g)?.length, 1)
  assert.equal(sidebar.match(/label: 'Pro for free'/g)?.length, 1)
  assert.match(sidebar, /DropdownMenu\.Content/)
  assert.match(sidebar, /Open account menu for/)
  assert.match(sidebar, /Product tour/)
  assert.match(sidebar, /id="feedbacks-dev-account-feedback"/)
  assert.match(sidebar, /Send feedback/)
  assert.match(sidebar, /Sign out/)
  assert.doesNotMatch(sidebar, /Help & account/)
  assert.ok(sidebar.indexOf('aria-controls="mobile-navigation-drawer"') < sidebar.indexOf('<BrandWordmark', sidebar.indexOf('Mobile top bar')))
})

test('authenticated dashboard dogfoods the standard custom-trigger installation', () => {
  const dashboardLayout = read('../../src/app/(dashboard)/layout.tsx')
  const embed = read('../../src/components/feedbacks-widget-script.tsx')
  const dogfoodWidget = read('../../src/lib/dogfood-widget.ts')
  const sidebar = read('../../src/components/sidebar.tsx')
  const widget = read('../../../widget/src/widget.ts')
  const widgetEntry = read('../../../widget/src/index.ts')

  assert.match(dashboardLayout, /<FeedbacksWidgetScript \/>/)
  assert.match(dogfoodWidget, /fb_pub_eca05612446143cb95127d91753e2a48/)
  assert.match(embed, /https:\/\/app\.feedbacks\.dev\/widget\/latest\.js/)
  assert.match(embed, /data-feedbacks-manual-trigger/)
  assert.match(embed, /empty:hidden/)
  assert.match(embed, /strategy="afterInteractive"/)
  assert.match(sidebar, /id="feedbacks-dev-account-feedback"/)
  assert.doesNotMatch(sidebar, /new CustomEvent\('feedbacks:open'/)
  assert.match(widget, /window\.addEventListener\('feedbacks:open'/)
  assert.match(widget, /FEEDBACKS_CONFIG_UPDATE_EVENT/)
  assert.match(widget, /document\.addEventListener\('click', this\.handleDelegatedTriggerClick\)/)
  assert.match(widget, /event\.target\.closest\(this\.triggerSelector\)/)
  assert.match(widget, /: 'idea';/)
  assert.match(widgetEntry, /data-feedbacks-manual-trigger/)
})

test('project management exposes project settings and the confirmed delete flow', () => {
  const projects = read('../../src/app/(dashboard)/projects/page.tsx')
  const projectSettings = read('../../src/app/(dashboard)/projects/[id]/project-tabs.tsx')

  assert.match(projects, /settings#delete-project/)
  assert.match(projects, /<Trash2[^>]+\/>\s*Delete/)
  assert.match(projectSettings, /id="delete-project"/)
  assert.match(projectSettings, /deleteInput !== project\.name/)
  assert.match(projectSettings, /window\.location\.replace\('\/projects'\)/)
})

test('sign-in stays concise while showing the rotating use-case carousel', () => {
  const source = read('../../src/app/auth/page.tsx')
  const showcase = read('../../src/components/auth-showcase-art.tsx')
  const carousel = read('../../src/components/auth-use-case-carousel.tsx')

  assert.match(showcase, /<canvas/)
  assert.match(showcase, /WASHOUT = 1\.1/)
  assert.match(showcase, /prefers-reduced-motion/)
  assert.match(showcase, /MCP · SYNC/)
  assert.doesNotMatch(showcase, /FIG\. 01/)
  assert.match(source, /role="tablist"/)
  assert.match(source, /Sign in/)
  assert.match(source, /Create account/)
  assert.match(source, /shouldCreateUser: false/)
  assert.match(source, /supabase\.auth\.signUp/)
  assert.match(source, /Create a free account instead/)
  assert.match(source, /Sign in instead/)
  assert.match(source, /handleOAuth\('google'\)/)
  assert.match(source, /GoogleMark/)
  assert.match(source, /Email me a sign-in link/)
  assert.match(source, /Back to home/)
  assert.match(source, /SITE_ORIGIN/)
  assert.match(source, /marketingHomeHref/)
  assert.match(source, /<AuthUseCaseCarousel/)
  assert.match(source, /compact displayMode="mobile"/)
  assert.doesNotMatch(source, /Hear what matters/)
  assert.doesNotMatch(source, /Feedback that earns its place/)
  assert.match(carousel, /A user found a bug you cannot reproduce/)
  assert.match(carousel, /Three users asked for the same feature/)
  assert.match(carousel, /Your AI-built app changes every week/)
  assert.doesNotMatch(carousel, /benefits:/)
  assert.doesNotMatch(carousel, /Built for the whole feedback loop/)
  assert.match(carousel, /4_800/)
  assert.match(carousel, /onClickCapture/)
  assert.doesNotMatch(carousel, /onMouseEnter/)
  assert.match(carousel, /Show previous use case/)
  assert.match(carousel, /Show next use case/)
  assert.match(carousel, /Stop automatic story rotation/)
  assert.match(carousel, /Start automatic story rotation/)
  assert.match(carousel, /visibilitychange/)
  assert.match(carousel, /aria-roledescription="slide"/)
  assert.match(carousel, /auth-card-signal/)
  assert.match(carousel, /prefers-reduced-motion/)
  assert.doesNotMatch(source, /data-api-url/)
})

test('marketing hero and workspace states keep clean motion and token surfaces', () => {
  const css = read('../../src/app/globals.css')
  const landing = read('../../src/app/page.tsx')
  const emptyState = read('../../src/components/ui/empty-state.tsx')
  const layout = read('../../src/app/(dashboard)/layout.tsx')

  assert.match(css, /--ease-spring:/)
  assert.match(css, /\.workspace-route-enter/)
  assert.match(css, /prefers-reduced-motion/)
  assert.match(emptyState, /workspace-empty-state/)
  assert.doesNotMatch(layout, /key=\{pathname\}/)
  assert.match(landing, /LandingYcHero/)
  assert.match(landing, /LandingCannyCalculator/)
  assert.match(landing, /<ThemeToggle landing \/>/)
})

test('settings does not duplicate the account-menu feedback widget', () => {
  const settings = read('../../src/app/(dashboard)/settings/page.tsx')

  assert.doesNotMatch(settings, /ProductFeedbackPanel/)
  assert.doesNotMatch(settings, /Feedbacks|Updates from us|Send to the team/)
})

test('downgraded accounts keep runtime feature limits, not just dashboard gates', () => {
  const feedbackRoute = read('../../src/app/api/feedback/route.ts')
  const v1Route = read('../../src/app/api/v1/feedback/route.ts')
  const delivery = read('../../src/lib/webhook-delivery.ts')
  const bootstrap = read('../../src/app/api/widget/bootstrap/route.ts')
  const updates = read('../../src/app/api/widget/updates/route.ts')

  assert.match(feedbackRoute, /webhookEndpointLimit/)
  assert.match(v1Route, /webhookEndpointLimit/)
  assert.match(delivery, /endpointLimit/)
  assert.match(delivery, /enabledEndpointCount < endpointLimit/)
  assert.match(bootstrap, /productUpdateActiveLimit/)
  assert.match(updates, /productUpdateActiveLimit/)
})

test('widget attribution is conspicuous, linked, and controlled by server entitlements', () => {
  const widget = read('../../../widget/src/widget.ts')
  const styles = read('../../../widget/src/styles.css')
  const bootstrap = read('../../src/app/api/widget/bootstrap/route.ts')

  assert.match(widget, /https:\/\/www\.feedbacks\.dev\/\?utm_source=widget&utm_medium=powered_by/)
  assert.match(widget, /rel="noopener noreferrer"/)
  assert.match(styles, /\.fb-powered span \{[\s\S]*font-weight: 600/)
  assert.match(styles, /\.fb-powered a \{[\s\S]*color: var\(--fb-(?:accent-text, var\(--fb-)?primary/)
  assert.match(styles, /font-weight: 800/)
  assert.match(bootstrap, /showPoweredBy: !billing\.entitlements\.customBranding/)
})

test('theme tokens use V3 Flamingo Retro-OS OKLCH palette and sharp geometry in both themes', () => {
  const css = read('../../src/app/globals.css')
  const layout = read('../../src/app/layout.tsx')
  const tailwind = read('../../tailwind.config.cjs')
  const inbox = read('../../src/app/(dashboard)/feedback/feedback-inbox-client.tsx')
  const boardSubmit = read('../../src/components/boards/BoardSubmitForm.tsx')

  const landing = read('../../src/app/page.tsx')
  const dashboardLayout = read('../../src/app/(dashboard)/layout.tsx')
  const dashboardPage = read('../../src/app/(dashboard)/dashboard/page.tsx')
  const workspaceShell = read('../../src/components/console-workspace-shell.tsx')

  assert.match(css, /--background: 0\.992 0\.003 98/)
  assert.match(css, /\.dark[\s\S]*--background: 0\.285 0\.010 254/)
  assert.match(css, /--v3-flamingo: #F386A1/)
  assert.match(css, /--radius:\s*\d+px/)
  assert.match(css, /\.v3-flamingo-desktop/)
  assert.match(css, /\.v3-os-window/)
  assert.doesNotMatch(css, /\.windows98/)
  assert.match(layout, /Inter/)
  assert.match(layout, /Space_Grotesk/)
  assert.match(layout, /Space_Mono/)
  assert.match(layout, /Silkscreen/)
  assert.match(landing, /LP|lp-hero-h1|LandingYcHero/)
  assert.doesNotMatch(landing, /LandingRetroPreloader/)
  assert.match(dashboardLayout, /ConsoleAnnouncementBar/)
  assert.match(workspaceShell, /ConsoleContextRail/)
  assert.doesNotMatch(dashboardPage, /ConsoleQuickstartRail/)
  assert.match(dashboardPage, /feedbacks\.dev in action/)
  assert.match(css, /\[class~="shadow-\[var\(--shadow-card\)\]"\]/)
  assert.match(css, /--surface-sidebar:/)
  assert.match(css, /--surface-selected:/)
  assert.match(css, /--surface-code-foreground:/)
  assert.match(tailwind, /surface:\s*\{/)
  assert.match(tailwind, /flamingo:\s*'#F386A1'/)
  assert.match(tailwind, /'code-foreground':\s*'oklch\(var\(--surface-code-foreground\)/)
  assert.match(tailwind, /oklch\(var\(--primary\)/)
  assert.doesNotMatch(tailwind, /hsl\(var\(--primary\)/)
  assert.match(inbox, /FeedbackTriagePreviewPane/)
  assert.match(inbox, /event\.key === 'c'/)
  assert.match(inbox, /event\.key === 's'/)
  assert.match(boardSubmit, /\/api\/widget\/similar\?slug=/)
  assert.match(boardSubmit, /\+1 Me too/)
})

test('appearance system supports clean light, dark, and device themes without legacy gimmicks', () => {
  const layout = read('../../src/app/layout.tsx')
  const toggle = read('../../src/components/theme-toggle.tsx')
  const appearance = read('../../src/lib/appearance.ts')
  const landing = read('../../src/app/page.tsx')
  const settings = read('../../src/app/(dashboard)/settings/page.tsx')

  assert.match(layout, /themes=\{\['light', 'dark'\]\}/)
  assert.match(layout, /defaultTheme="system"/)
  assert.match(appearance, /APPEARANCE_COOKIE_NAME = 'feedbacks-theme'/)
  assert.match(appearance, /'light', 'dark', 'system'/)
  assert.match(appearance, /Domain=\.feedbacks\.dev/)
  assert.match(toggle, /persistSharedAppearance\(nextTheme\)/)
  assert.match(settings, /<ThemeToggle showLabels \/>/)
  assert.doesNotMatch(settings, /Windows 98/)
  assert.match(landing, /<ThemeToggle landing \/>/)
})

test('authenticated workspaces use page headers, section panels, and progressive disclosure', () => {
  const card = read('../../src/components/ui/card.tsx')
  const install = read('../../src/app/(dashboard)/projects/[id]/install-tab.tsx')
  const projectHome = read('../../src/app/(dashboard)/projects/[id]/project-home.tsx')
  const customize = read('../../src/app/(dashboard)/projects/[id]/customize-tab.tsx')
  const verify = read('../../src/app/(dashboard)/projects/[id]/project-verify-client.tsx')

  assert.match(card, /rounded-lg border border-border bg-card/)
  assert.match(card, /border-b bg-surface-raised\/70/)
  assert.match(card, /shadow-\[var\(--shadow-card\)\]/)
  assert.match(install, /title="Choose your stack"/)
  assert.match(install, /dataTour="install-snippet"/)
  assert.match(install, /bg-surface-inset/)
  assert.match(install, /bg-surface-soft/)
  assert.match(install, /bg-surface-selected/)
  assert.match(install, /Connection details/)
  assert.match(projectHome, /<PageHeader/)
  assert.match(projectHome, /<SectionPanel/)
  assert.match(customize, /Built-in fields/)
  assert.match(verify, /<PageHeader/)
})

test('public docs use the stable canonical embed and remote customization language', () => {
  const source = read('../../src/lib/docs-content.ts')

  assert.match(source, /data-feedbacks-host/)
  assert.match(source, /data-project=/)
  assert.match(source, /Customize remotely/)
  assert.match(source, /installed snippet stays stable/)
  assert.doesNotMatch(source, /data-api-url/)
  assert.doesNotMatch(source, /data-config-version/)
})

test('dashboard MCP setup emits a valid stdio client configuration with key safety guidance', () => {
  const apiDocs = [
    read('../../src/app/(dashboard)/projects/[id]/api-docs.tsx'),
    read('../../src/app/(dashboard)/projects/[id]/api-docs-snippets.ts'),
  ].join('\n')

  assert.match(apiDocs, /"mcpServers": \{/)
  assert.match(apiDocs, /"feedbacks": \{/)
  assert.match(apiDocs, /"type": "stdio"/)
  assert.match(apiDocs, /FEEDBACKS_API_KEY/)
  assert.match(apiDocs, /FEEDBACKS_API_URL/)
  assert.match(apiDocs, /personal MCP settings/)
  assert.match(apiDocs, /never commit this configuration/)
})

test('agent setup guidance matches Claude Code and Cursor MCP configuration rules', () => {
  const mcpDocs = read('../../../../docs/MCP.md')
  const install = read('../../src/app/(dashboard)/projects/[id]/install-tab.tsx')
  const setupPacket = read('../../src/lib/agent-setup.ts')
  const landing = read('../../src/components/landing-vibe-install.tsx')
  const cursorSection = mcpDocs.split('## Cursor')[1]?.split('## Generic MCP Clients')[0] || ''

  assert.match(mcpDocs, /--transport stdio feedbacks --env FEEDBACKS_API_KEY=fb_live_your_key --/)
  assert.doesNotMatch(mcpDocs, /--transport stdio --env FEEDBACKS_API_KEY=fb_live_your_key feedbacks --/)
  assert.match(cursorSection, /"type": "stdio"/)
  assert.match(cursorSection, /"FEEDBACKS_API_KEY": "\$\{env:FEEDBACKS_API_KEY\}"/)
  assert.match(install, /ask me to confirm it appears in the inbox unless you have authenticated MCP access/)
  assert.match(setupPacket, /Ask the user to confirm the report appears in the project inbox unless authenticated MCP access is available/)
  assert.match(landing, /ask me to verify its page and browser context in the inbox/)
})

test('public board directory owns a main landmark without nesting one in the dashboard', () => {
  const directorySurface = read('../../src/app/boards/board-directory-surface.tsx')

  assert.match(directorySurface, /const Root = dashboard \? 'div' : 'main'/)
  assert.match(directorySurface, /<Root/)
  assert.match(directorySurface, /<\/Root>/)
})

test('forms identify failed fields and public interactions avoid blocking browser alerts', () => {
  const input = read('../../src/components/ui/input.tsx')
  const textarea = read('../../src/components/ui/textarea.tsx')
  const newProject = read('../../src/app/(dashboard)/projects/new/page.tsx')
  const projectRoute = read('../../src/app/api/projects/route.ts')
  const boardSubmit = read('../../src/components/boards/BoardSubmitForm.tsx')
  const boardSubmitRoute = read('../../src/app/api/boards/[slug]/submit/route.ts')
  const publicBoard = read('../../src/app/p/[slug]/public-board.tsx')

  assert.match(input, /aria-\[invalid=true\]:border-destructive/)
  assert.match(textarea, /aria-\[invalid=true\]:border-destructive/)
  assert.match(newProject, /project-name-error/)
  assert.match(projectRoute, /fieldErrors: \{ name:/)
  assert.match(boardSubmit, /board-post-email-error/)
  assert.match(boardSubmitRoute, /fieldErrors: \{ email:/)
  assert.doesNotMatch(publicBoard, /window\.alert/)
  assert.match(publicBoard, /aria-live="assertive"/)
})
