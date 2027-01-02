'use client'

import * as React from 'react'

type StageTab = 'context' | 'revenue' | 'mcp' | 'changelog'
type StackTab = 'nextjs' | 'html' | 'identify' | 'rn' | 'flutter'
type McpTab = 'claude' | 'cursor' | 'antigravity' | 'chatgpt' | 'codex' | 'claude_desktop'

const RANKS = [
  {
    id: 'sso',
    title: 'Enterprise Single Sign-On',
    mrr: '$11.2k/mo',
    pct: 94,
    color: '#DB6A86',
    note: '8 paying teams · Verified via Stripe / JWT SSO',
  },
  {
    id: 'csv',
    title: 'Large Export Timeout',
    mrr: '$6.8k/mo',
    pct: 62,
    color: '#2B5EC2',
    note: '14 bug reports · Failed HTTP 504 trace attached',
  },
  {
    id: 'hook',
    title: 'Webhook Retry Burst',
    mrr: '$2.9k/mo',
    pct: 34,
    color: '#09AEA1',
    note: '6 bug reports · Synced to GitHub / Linear / Jira',
  },
] as const

const PINGS = [
  `// 200 OK · 34ms (OAuth 2.1 or scoped fb_live_)\n{\n  "tool": "get_agent_fix_packet",\n  "issue": "Large Export Timeout",\n  "revenue_usd": 6800,\n  "http_504": "POST /api/export (30.1s)"\n}`,
  `// 200 OK · 19ms\n{\n  "tool": "list_top_signals",\n  "top_request": "Enterprise Single Sign-On",\n  "mrr_verified": true\n}`,
  `// 200 OK · 27ms\n{\n  "tool": "draft_release_note",\n  "customers_notified": 14\n}`,
] as const

const MOAT_CARDS = [
  {
    eyebrow: 'Remote MCP Hub',
    accent: 'border-t-[3px] border-t-[#7C3AED]',
    title: '36 Streamable HTTP MCP tools with OAuth 2.1 + scoped keys',
    body: 'Connect Claude Code, ChatGPT, Antigravity, Cursor, Codex, and Claude Desktop with 1-click OAuth or SHA-256 scoped fb_live_ keys: triage bugs, design forms, update public boards, read analytics, and broadcast changelogs.',
  },
  {
    eyebrow: 'Flight-Recorder + PII Blur',
    accent: 'border-t-[3px] border-t-[#2B5EC2]',
    title: '~20 KB widget, annotated screenshots & Mobile SDK helpers',
    body: 'Auto-captures scrubbed console errors, HTTP 504 traces, and breadcrumbs with lazy-loaded Box/Arrow/PII-Blur screenshot annotation plus helpers for React Native, Flutter, SwiftUI, and Jetpack Compose.',
  },
  {
    eyebrow: 'Revenue Signal Engine',
    accent: 'border-t-[3px] border-t-[#DB6A86]',
    title: 'Stripe/Dodo auto-MRR + JWT-verified revenue clustering',
    body: 'Automatically groups duplicate feedbacks from widgets, public boards, and Slack into canonical Signals scored by Votes × Verified Customer MRR × Urgency.',
  },
  {
    eyebrow: 'Closed-Loop Shipping',
    accent: 'border-t-[3px] border-t-[#046C3A]',
    title: 'Agent Fix Packets -> GitHub / Linear / Jira -> Auto What\'s New',
    body: "Hand any Signal straight to Claude Code, ChatGPT, Antigravity, or Cursor in one click. Closing a linked issue marks the Signal Shipped, drafts the changelog note, and notifies customers automatically.",
  },
  {
    eyebrow: 'Public Boards + 1-Click Switcher',
    accent: 'border-t-[3px] border-t-[#09AEA1]',
    title: 'Private boards, JWT End-User SSO & Canny / Featurebase import',
    body: 'Publish a fast voting board with duplicate deflection, lock it down with password/email-domain/JWT-only access, and import existing posts, votes, and statuses from Canny, Featurebase, or GitHub Issues in 1 click.',
  },
  {
    eyebrow: 'Zero-Trust Security + Capture Links',
    accent: 'border-t-[3px] border-t-[#1A1A1A] dark:border-t-[#F386A1]',
    title: 'Split publishable/hashed keys, RLS & zero-install /report links',
    body: 'Browser keys never read your private inbox. Private MCP keys are SHA-256 hashed at rest with Postgres RLS. Share zero-install /report/<token> Capture Links in Slack or email threads to collect bugs outside your app.',
  },
] as const

export function LandingFeaturesInstall({
  appOrigin,
  htmlSnippet,
}: {
  appOrigin: string
  htmlSnippet: string
}) {
  const [stageTab, setStageTab] = React.useState<StageTab>('context')
  const [selectedRank, setSelectedRank] = React.useState<string>('sso')
  const [pingIdx, setPingIdx] = React.useState(0)
  const [shipped, setShipped] = React.useState(false)
  const [stackTab, setStackTab] = React.useState<StackTab>('nextjs')
  const [mcpTab, setMcpTab] = React.useState<McpTab>('claude')
  const [copiedId, setCopiedId] = React.useState<'widget' | 'mcp' | null>(null)

  const widgetSnippets: Record<StackTab, string> = {
    nextjs: `<div data-feedbacks-host="fb_pub_your_project_key" />\n<Script\n  src="${appOrigin}/widget/latest.js"\n  data-project="fb_pub_your_project_key"\n  strategy="afterInteractive"\n/>`,
    html:
      htmlSnippet ||
      `<div data-feedbacks-host="fb_pub_your_project_key"></div>\n<script\n  src="${appOrigin}/widget/latest.js"\n  data-project="fb_pub_your_project_key"\n  defer\n></script>`,
    identify: `// Pro: pass server-signed HS256 JWT for verified MRR + 1-click board SSO\nwindow.Feedbacks?.identify({\n  token: signedCustomerJwt,\n  userId: user.id,\n  email: user.email,\n  mrr: org.mrrDollars,\n});`,
    rn: `await fetch('${appOrigin}/api/feedback', {\n  method: 'POST',\n  headers: { 'Content-Type': 'application/json' },\n  body: JSON.stringify({\n    apiKey: 'fb_pub_your_project_key',\n    message,\n    type: 'bug',\n    mobile: { platform: Platform.OS },\n  }),\n});`,
    flutter: `await http.post(\n  Uri.parse('${appOrigin}/api/feedback'),\n  headers: {'Content-Type': 'application/json'},\n  body: jsonEncode({\n    'apiKey': 'fb_pub_your_project_key',\n    'message': message,\n    'type': 'bug',\n    'mobile': {'platform': 'ios'},\n  }),\n);`,
  }

  const mcpSnippets: Record<McpTab, string> = {
    claude: `# One-command OAuth 2.1 connect (zero manual key copying)\nclaude mcp add --transport http feedbacks \\\n  ${appOrigin}/api/mcp`,
    chatgpt: `Remote MCP URL: ${appOrigin}/api/mcp\nAuth: OAuth 2.1 or Authorization: Bearer fb_live_YOUR_KEY\n\nPrompt: "Summarize our top 5 MRR bugs and pull fix specs"`,
    antigravity: `// mcp_config.json\n{\n  "mcpServers": {\n    "feedbacks": {\n      "serverUrl": "${appOrigin}/api/mcp",\n      "headers": { "Authorization": "Bearer fb_live_YOUR_KEY" }\n    }\n  }\n}`,
    cursor: `// .cursor/mcp.json (OAuth auto-discovery or Bearer fb_live_...)\n{\n  "mcpServers": {\n    "feedbacks": {\n      "url": "${appOrigin}/api/mcp"\n    }\n  }\n}`,
    codex: `# Codex App & CLI (~/.codex/config.toml)\n[mcp_servers.feedbacks]\nurl = "${appOrigin}/api/mcp"\nhttp_headers = { Authorization = "Bearer fb_live_YOUR_KEY" }`,
    claude_desktop: `// claude_desktop_config.json\n{\n  "mcpServers": {\n    "feedbacks": {\n      "command": "npx",\n      "args": ["-y", "mcp-remote", "${appOrigin}/api/mcp"]\n    }\n  }\n}`,
  }

  const copyCode = async (target: 'widget' | 'mcp', text: string) => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      // Clipboard unavailable
    }
    setCopiedId(target)
    window.setTimeout(() => setCopiedId((curr) => (curr === target ? null : curr)), 1400)
  }

  return (
    <>
      {/* SECTION 4: FOCUSED 4-TAB INTERACTIVE PRODUCT STAGE */}
      <section id="features" className="border-b-[1.5px] border-border bg-[#F2F2EC] px-4 py-14 dark:bg-surface-soft sm:px-8 sm:py-20">
        <div className="mx-auto max-w-[1080px]">
          <h2 className="font-display text-[clamp(1.9rem,4vw,3.1rem)] font-bold leading-[1.02] tracking-[-0.04em] text-foreground">
            How it saves you hours every week.
          </h2>
          <p className="mt-2 max-w-[560px] text-[15px] leading-relaxed text-muted-foreground">
            Four plain problems, solved in one lightweight tool. Click any tab to see the difference.
          </p>

          <div className="mt-7 border-[1.5px] border-border bg-card shadow-[0_14px_36px_-14px_rgba(26,26,26,0.16)] dark:shadow-[0_18px_42px_-14px_rgba(0,0,0,0.65)]">
            <div
              role="tablist"
              aria-label="Platform capabilities"
              className="flex flex-wrap gap-2.5 border-b-[1.5px] border-border bg-[#F6F6F1] px-4 py-4 dark:bg-surface-canvas sm:px-5"
            >
              {(
                [
                  ['context', 'Flight-Recorder + Blur'],
                  ['revenue', 'MRR Signals + Stripe'],
                  ['mcp', '36-Tool Remote MCP'],
                  ['changelog', 'Closed-Loop Shipping'],
                ] as const
              ).map(([tab, label], idx, arr) => {
                const active = stageTab === tab
                return (
                  <button
                    key={tab}
                    id={`stage-tab-${tab}`}
                    type="button"
                    role="tab"
                    tabIndex={active ? 0 : -1}
                    aria-selected={active}
                    aria-controls={`stage-panel-${tab}`}
                    onClick={() => setStageTab(tab)}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                        e.preventDefault()
                        const next = e.key === 'ArrowRight' ? (idx + 1) % arr.length : (idx - 1 + arr.length) % arr.length
                        setStageTab(arr[next][0])
                      }
                    }}
                    className={`lp-btn-3d lp-btn-sm ${active ? 'lp-btn-pink is-pressed' : ''}`}
                  >
                    {label}
                  </button>
                )
              })}
            </div>

            {stageTab === 'context' && (
              <div id="stage-panel-context" role="tabpanel" aria-labelledby="stage-tab-context" className="grid items-center gap-7 p-5 sm:p-9 md:grid-cols-[0.9fr_1.15fr]">
                <div className="min-w-0">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#2B5EC2] dark:text-[#93C5FD]">
                    Like an airplane black box
                  </p>
                  <h3 className="mt-2 font-display text-2xl font-bold leading-[1.08] tracking-[-0.03em] sm:text-[1.95rem]">
                    Stop asking &ldquo;what browser were you on?&rdquo;
                  </h3>
                  <p className="mt-3 text-[14.5px] leading-relaxed text-muted-foreground">
                    When someone reports a bug, we automatically pack the errors, failed API call, recent clicks, and a screenshot with private text blurred out.
                  </p>
                </div>
                <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                  <div className="border border-border/70 bg-[#F6F6F1] p-4 dark:bg-surface-canvas">
                    <span className="font-mono text-[10px] font-bold uppercase text-muted-foreground">Without feedbacks.dev</span>
                    <p className="mt-2.5 text-sm font-semibold text-foreground">&ldquo;Export is broken :(&rdquo;</p>
                    <p className="mt-2 font-mono text-[11px] text-[#DC2626] dark:text-rose-400">
                      ✗ No URL · No error log<br />
                      ✗ 3 follow-up emails wasted
                    </p>
                  </div>
                  <div className="border-[1.5px] border-[#047843] bg-card p-4 shadow-[3px_3px_0_#047843]">
                    <span className="font-mono text-[10px] font-bold uppercase text-[#046C3A] dark:text-emerald-400">With feedbacks.dev</span>
                    <p className="mt-2.5 text-sm font-semibold text-foreground">&ldquo;Export is broken&rdquo;</p>
                    <ul className="mt-2 space-y-1 font-mono text-[11px] text-foreground">
                      <li><span className="text-[#047843]">✓</span> console: rows.map error</li>
                      <li><span className="text-[#047843]">✓</span> POST /api/export 504</li>
                      <li><span className="text-[#047843]">✓</span> Screenshot (PII blurred)</li>
                      <li><span className="text-[#047843]">✓</span> Secrets auto-scrubbed</li>
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {stageTab === 'revenue' && (
              <div id="stage-panel-revenue" role="tabpanel" aria-labelledby="stage-tab-revenue" className="grid items-center gap-7 p-5 sm:p-9 md:grid-cols-[0.9fr_1.15fr]">
                <div className="min-w-0">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#9E2449] dark:text-[#F79BB2]">
                    Fix paying pain first
                  </p>
                  <h3 className="mt-2 font-display text-2xl font-bold leading-[1.08] tracking-[-0.03em] sm:text-[1.95rem]">
                    14 messy reports become 1 dollar-ranked priority.
                  </h3>
                  <p className="mt-3 text-[14.5px] leading-relaxed text-muted-foreground">
                    We group duplicate requests automatically and sort them by how much those customers pay you each month via Stripe, Dodo, or JWT.
                  </p>
                </div>
                <div className="flex min-w-0 flex-col gap-2.5">
                  {RANKS.map((r) => {
                    const active = selectedRank === r.id
                    return (
                      <button
                        key={r.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedRank(r.id)}
                        className={`lp-btn-3d w-full flex-col items-stretch gap-2 px-4 py-3 text-left ${active ? 'lp-btn-pink is-pressed' : ''}`}
                      >
                        <div className="flex w-full justify-between gap-2 text-[12.5px]">
                          <span className="truncate">{r.title}</span>
                          <span className="shrink-0">{r.mrr}</span>
                        </div>
                        <div className="h-2 w-full border border-[#1A1A1A]/20 bg-[#FCFCFA] dark:bg-surface-inset">
                          <div className="h-full transition-[width] duration-300" style={{ width: `${r.pct}%`, background: r.color }} />
                        </div>
                        <div className="whitespace-normal text-[11px] font-medium opacity-80">{r.note}</div>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {stageTab === 'mcp' && (
              <div id="stage-panel-mcp" role="tabpanel" aria-labelledby="stage-tab-mcp" className="grid items-center gap-7 p-5 sm:p-9 md:grid-cols-[0.9fr_1.15fr]">
                <div className="min-w-0">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#6D28D9] dark:text-[#C4B5FD]">
                    Like a direct plug into your AI editor
                  </p>
                  <h3 className="mt-2 font-display text-2xl font-bold leading-[1.08] tracking-[-0.03em] sm:text-[1.95rem]">
                    Let Claude Code or Cursor read your inbox for you.
                  </h3>
                  <p className="mt-3 text-[14.5px] leading-relaxed text-muted-foreground">
                    Connect once with 1 command. Ask your AI &ldquo;what&apos;s our biggest paying bug?&rdquo; and it pulls the exact logs and writes the fix.
                  </p>
                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={() => setPingIdx((prev) => (prev + 1) % PINGS.length)}
                      className="lp-btn-3d lp-btn-teal min-h-10"
                    >
                      Try Live AI Query [{pingIdx + 1}/{PINGS.length}] &rarr;
                    </button>
                  </div>
                </div>
                <div className="min-w-0 space-y-2">
                  <div className="border border-border bg-[#F6F6F1] px-3.5 py-2 font-mono text-[11px] text-foreground dark:bg-surface-canvas">
                    <span className="font-bold text-[#6D28D9] dark:text-[#C4B5FD]">You:</span>{' '}
                    {pingIdx === 0
                      ? '"Pull the fix spec for our CSV export bug"'
                      : pingIdx === 1
                        ? '"What feature do our highest-paying customers want?"'
                        : '"Draft a release note for the fix we just shipped"'}
                  </div>
                  <pre className="min-h-[148px] overflow-x-auto whitespace-pre-wrap border-[1.5px] border-border bg-[#0F0F12] p-4 font-mono text-[11.5px] leading-relaxed text-[#E4E4E7]">
                    {PINGS[pingIdx]}
                  </pre>
                </div>
              </div>
            )}

            {stageTab === 'changelog' && (
              <div id="stage-panel-changelog" role="tabpanel" aria-labelledby="stage-tab-changelog" className="grid items-center gap-7 p-5 sm:p-9 md:grid-cols-[0.9fr_1.15fr]">
                <div className="min-w-0">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#046C3A] dark:text-[#86EFAC]">
                    Close the loop automatically
                  </p>
                  <h3 className="mt-2 font-display text-2xl font-bold leading-[1.08] tracking-[-0.03em] sm:text-[1.95rem]">
                    Ship the fix. Everyone who asked hears back.
                  </h3>
                  <p className="mt-3 text-[14.5px] leading-relaxed text-muted-foreground">
                    Close your GitHub, Linear, or Jira issue (or press Mark Shipped) and we show an in-app What&apos;s New update and email every customer who reported it.
                  </p>
                </div>
                <div className="flex min-w-0 flex-col gap-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-[1.5px] border-border/25 bg-[#F6F6F1] p-4 dark:bg-surface-canvas">
                    <div>
                      <div className="text-[15px] font-bold">Export Timeout Fixed</div>
                      <div className="mt-0.5 font-mono text-[11.5px] text-muted-foreground">
                        14 affected customers · $6.8k/mo MRR
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-pressed={shipped}
                      onClick={() => setShipped((prev) => !prev)}
                      className={`lp-btn-3d lp-btn-sm min-h-9 ${shipped ? 'lp-btn-green is-pressed' : ''}`}
                    >
                      {shipped ? 'Shipped ✓' : 'Mark Shipped'}
                    </button>
                  </div>
                  <div
                    className={`border-[1.5px] p-4 font-mono text-xs leading-relaxed transition-colors ${
                      shipped
                        ? 'border-[#03A658] bg-[#03A658]/10 text-[#046C3A] dark:text-[#86EFAC]'
                        : 'border-dashed border-border/35 bg-[#F6F6F1] text-muted-foreground dark:bg-surface-canvas'
                    }`}
                  >
                    {shipped ? (
                      <ul className="space-y-1">
                        <li>✓ Issue marked Shipped across inbox &amp; board</li>
                        <li>✓ In-app What&apos;s New card published automatically</li>
                        <li>✓ 14 customers queued for &ldquo;we fixed it!&rdquo; email</li>
                      </ul>
                    ) : (
                      'Click "Mark Shipped" to see everything that fires automatically.'
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* RESTORED 6-CARD #capabilities GRID (Warm Cream Band + Vibrant Accents) */}
      <section id="capabilities" className="border-b-[1.5px] border-border bg-[#F1F0E9] px-4 py-14 dark:bg-surface-canvas sm:px-8 sm:py-20">
        <div className="mx-auto max-w-[1080px]">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#9E2449] dark:text-[#F79BB2]">
            Core Capabilities
          </p>
          <h2 className="mt-2 font-display text-[clamp(1.9rem,4vw,3.1rem)] font-bold leading-[1.02] tracking-[-0.04em] text-foreground">
            Everything in the loop, nothing bloated.
          </h2>
          <p className="mt-3 max-w-[650px] text-[15px] leading-relaxed text-muted-foreground">
            One lightweight script replaces a stitched stack of voting boards, bug-capture extensions, changelog tools, and manual triage scripts.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MOAT_CARDS.map((card) => (
              <article
                key={card.eyebrow}
                className={`flex flex-col border-[1.5px] border-border bg-card p-5 shadow-[0_10px_28px_-14px_rgba(26,26,26,0.16)] dark:shadow-[0_14px_32px_-14px_rgba(0,0,0,0.65)] ${card.accent}`}
              >
                <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#9E2449] dark:text-[#F79BB2]">
                  {card.eyebrow}
                </span>
                <h3 className="mt-2 font-display text-[17px] font-bold leading-snug tracking-[-0.02em] text-foreground">
                  {card.title}
                </h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">
                  {card.body}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 5: 2-MINUTE SETUP + ZERO-TRUST PROOF BAR */}
      <section id="install" className="border-b-[1.5px] border-border bg-background px-4 py-14 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-[1080px]">
          <h2 className="font-display text-[clamp(1.9rem,4vw,3.1rem)] font-bold leading-[1.02] tracking-[-0.04em] text-foreground">
            Set up in 2 simple steps.
          </h2>
          <p className="mt-2.5 max-w-[600px] text-[15px] leading-relaxed text-muted-foreground">
            Step 1 puts the lightweight widget inside your app. Step 2 plugs your coding AI straight into your inbox.
          </p>

          <div className="mt-7 grid gap-5 lg:grid-cols-2">
            <div className="flex min-w-0 flex-col border-[1.5px] border-border bg-card shadow-[0_14px_36px_-14px_rgba(26,26,26,0.16)] dark:shadow-[0_18px_42px_-14px_rgba(0,0,0,0.65)]">
              <div className="flex items-center justify-between gap-2 border-b border-border/60 bg-card px-4 py-2.5">
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.05em] text-[#9E2449] dark:text-[#F79BB2]">
                  Step 1 · Add widget to your app
                </span>
                <span className="font-mono text-[10px] text-muted-foreground">~20 KB gzip</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 border-b-[1.5px] border-border bg-[#F2F2EC] p-3 dark:bg-surface-soft">
                {(
                  [
                    ['nextjs', 'Next.js'],
                    ['html', 'HTML'],
                    ['identify', 'Identify + JWT'],
                    ['rn', 'React Native'],
                    ['flutter', 'Flutter'],
                  ] as const
                ).map(([key, label]) => {
                  const active = stackTab === key
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setStackTab(key)}
                      className={`lp-btn-3d lp-btn-xs min-h-8 ${active ? 'lp-btn-pink is-pressed' : ''}`}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>
              <div className="flex flex-1 flex-col justify-between gap-4 bg-[#F6F6F1] p-4 dark:bg-surface-canvas sm:p-5">
                <pre className="overflow-x-auto whitespace-pre font-mono text-xs leading-relaxed text-foreground">
                  {widgetSnippets[stackTab]}
                </pre>
                <div>
                  <button
                    type="button"
                    onClick={() => void copyCode('widget', widgetSnippets[stackTab])}
                    className={`lp-btn-3d lp-btn-sm ${copiedId === 'widget' ? 'lp-btn-green' : 'lp-btn-primary'}`}
                  >
                    {copiedId === 'widget' ? 'Copied!' : 'Copy Snippet'}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex min-w-0 flex-col border-[1.5px] border-border bg-card shadow-[0_14px_36px_-14px_rgba(26,26,26,0.16)] dark:shadow-[0_18px_42px_-14px_rgba(0,0,0,0.65)]">
              <div className="flex items-center justify-between gap-2 border-b border-border/60 bg-card px-4 py-2.5">
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.05em] text-[#046C3A] dark:text-[#34D399]">
                  Step 2 · Connect your AI editor (optional)
                </span>
                <span className="font-mono text-[10px] text-muted-foreground">36 MCP tools</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 border-b-[1.5px] border-border bg-[#F2F2EC] p-3 dark:bg-surface-soft">
                {(
                  [
                    ['claude', 'Claude Code'],
                    ['chatgpt', 'ChatGPT'],
                    ['antigravity', 'Antigravity'],
                    ['cursor', 'Cursor'],
                    ['codex', 'Codex'],
                    ['claude_desktop', 'Desktop'],
                  ] as const
                ).map(([key, label]) => {
                  const active = mcpTab === key
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setMcpTab(key)}
                      className={`lp-btn-3d lp-btn-xs min-h-8 ${active ? 'lp-btn-primary is-pressed' : ''}`}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>
              <div className="flex flex-1 flex-col justify-between gap-4 bg-[#F6F6F1] p-4 dark:bg-surface-canvas sm:p-5">
                <pre className="overflow-x-auto whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-foreground">
                  {mcpSnippets[mcpTab]}
                </pre>
                <div>
                  <button
                    type="button"
                    onClick={() => void copyCode('mcp', mcpSnippets[mcpTab])}
                    className={`lp-btn-3d lp-btn-sm ${copiedId === 'mcp' ? 'lp-btn-green' : 'lp-btn-primary'}`}
                  >
                    {copiedId === 'mcp' ? 'Copied!' : 'Copy MCP'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Tight 4-Pill Zero-Trust & Performance Proof Bar */}
          <div className="mt-6 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              'CI-enforced lightweight widget (~20 KB gzip)',
              'Secret-scrubbed telemetry (strips JWTs & tokens)',
              'OAuth 2.1 + SHA-256 scoped MCP keys & RLS',
              'Zero third-party ad or tracking scripts',
            ].map((pill) => (
              <div
                key={pill}
                className="border border-border bg-[#F6F6F1] px-3 py-2.5 font-mono text-[11px] font-medium text-foreground dark:bg-surface-canvas"
              >
                <span className="mr-1.5 font-bold text-[#047843]">✓</span>
                {pill}
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
