'use client'

import * as React from 'react'

type StageTab = 'context' | 'revenue' | 'mcp' | 'changelog'
type StackTab = 'nextjs' | 'html' | 'identify' | 'rn' | 'flutter'
type McpTab = 'claude' | 'chatgpt' | 'antigravity' | 'cursor' | 'codex' | 'claude_desktop'

const RANKS = [
  {
    id: 'sso',
    title: 'Enterprise Single Sign-On',
    mrr: '$11.2k/mo',
    pct: 94,
    color: '#DB6A86',
    note: '8 paying teams · 5 duplicate requests merged',
  },
  {
    id: 'csv',
    title: 'Large Export Timeout',
    mrr: '$6.8k/mo',
    pct: 62,
    color: '#2B5EC2',
    note: '14 bug reports · Failed HTTP trace attached',
  },
  {
    id: 'hook',
    title: 'Webhook Retry Burst',
    mrr: '$2.9k/mo',
    pct: 34,
    color: '#09AEA1',
    note: '6 bug reports · Synced to engineering backlog',
  },
] as const

const PINGS = [
  `// 200 OK · 34ms\n{\n  "tool": "get_agent_fix_packet",\n  "issue": "Large Export Timeout",\n  "revenue_usd": 6800\n}`,
  `// 200 OK · 19ms\n{\n  "tool": "list_top_signals",\n  "top_request": "Enterprise Single Sign-On"\n}`,
  `// 200 OK · 27ms\n{\n  "tool": "draft_release_note",\n  "voters_notified": 14\n}`,
] as const

const MOAT_CARDS = [
  {
    eyebrow: 'Remote MCP Hub',
    title: '36 Streamable HTTP MCP tools with scoped multi-keys',
    body: 'Control your entire workspace from Claude Code, ChatGPT, Antigravity, Cursor, Codex App (Mac/Win/Linux), Claude Desktop, or Support Bots: triage bugs, design forms, update public boards, read analytics, and broadcast changelogs.',
  },
  {
    eyebrow: 'Form Studio + Mobile Helpers',
    title: '8 surface styles (incl. Ultra Minimal), 12 templates & <20KB widget',
    body: 'Includes 8 visual surface styles, deep radius/font/density controls, 12 Form Studio templates, and Mobile SDK helpers (React Native, Flutter, SwiftUI, Jetpack Compose) with Flight-Recorder telemetry.',
  },
  {
    eyebrow: 'Revenue Signal Engine',
    title: 'Revenue-weighted clustering instead of flat noise',
    body: 'Automatically groups duplicate feedbacks from widgets, public boards, and chatbots into canonical Signals scored by Votes × Customer MRR × Urgency.',
  },
  {
    eyebrow: 'Closed-Loop Shipping',
    title: 'Agent Fix Spec → Linear/GitHub → Auto Changelog',
    body: "Hand any cluster straight to Claude Code, ChatGPT, Antigravity, or Cursor in one click. When Linear or GitHub closes the issue, feedbacks.dev drafts the What's New release note and notifies voters.",
  },
  {
    eyebrow: 'Public Board + Deflection',
    title: 'Credible roadmap with live duplicate deflection',
    body: 'Share a crisp public voting board that surfaces existing requests as users type and announce shipped features in-app without installing a second script.',
  },
  {
    eyebrow: 'Zero-Trust Security',
    title: 'Split publishable & hashed private keys, RLS everywhere',
    body: 'Browser keys can never read your private inbox. Private MCP keys are SHA-256 hashed at rest, rate-limited per key, protected by Postgres RLS, and individually revocable.',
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
    identify: `window.Feedbacks?.identify({\n  userId: user.id,\n  email: user.email,\n  company: org.name,\n  plan: org.plan,\n  mrr: org.mrrDollars,\n});`,
    rn: `await fetch('${appOrigin}/api/feedback', {\n  method: 'POST',\n  headers: { 'Content-Type': 'application/json' },\n  body: JSON.stringify({\n    apiKey: 'fb_pub_your_project_key',\n    message,\n    type: 'bug',\n    mobile: { platform: Platform.OS },\n  }),\n});`,
    flutter: `await http.post(\n  Uri.parse('${appOrigin}/api/feedback'),\n  headers: {'Content-Type': 'application/json'},\n  body: jsonEncode({\n    'apiKey': 'fb_pub_your_project_key',\n    'message': message,\n    'type': 'bug',\n    'mobile': {'platform': 'ios'},\n  }),\n);`,
  }

  const mcpSnippets: Record<McpTab, string> = {
    claude: `claude mcp add --transport http feedbacks \\\n  ${appOrigin}/api/mcp \\\n  --header "Authorization: Bearer fb_live_YOUR_KEY"`,
    chatgpt: `Remote MCP URL: ${appOrigin}/api/mcp\nHeader: Authorization: Bearer fb_live_YOUR_KEY\n\nPrompt: "Summarize our top 5 MRR bugs and switch our widget to ultra-minimal"`,
    antigravity: `// mcp_config.json\n{\n  "mcpServers": {\n    "feedbacks": {\n      "serverUrl": "${appOrigin}/api/mcp",\n      "headers": { "Authorization": "Bearer fb_live_YOUR_KEY" }\n    }\n  }\n}`,
    cursor: `// .cursor/mcp.json\n{\n  "mcpServers": {\n    "feedbacks": {\n      "url": "${appOrigin}/api/mcp",\n      "headers": { "Authorization": "Bearer fb_live_YOUR_KEY" }\n    }\n  }\n}`,
    codex: `# Codex App & CLI (~/.codex/config.toml or %USERPROFILE%\\.codex\\config.toml)\n[mcp_servers.feedbacks]\nurl = "${appOrigin}/api/mcp"\nhttp_headers = { Authorization = "Bearer fb_live_YOUR_KEY" }`,
    claude_desktop: `// claude_desktop_config.json (macOS / Windows / Linux)\n{\n  "mcpServers": {\n    "feedbacks": {\n      "command": "npx",\n      "args": ["-y", "mcp-remote", "${appOrigin}/api/mcp", "--header", "Authorization: Bearer fb_live_YOUR_KEY"]\n    }\n  }\n}`,
  }

  const copyCode = async (target: 'widget' | 'mcp', text: string) => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      // Clipboard unavailable in restricted browser context.
    }
    setCopiedId(target)
    window.setTimeout(() => setCopiedId((curr) => (curr === target ? null : curr)), 1400)
  }

  return (
    <>
      {/* SECTION 1: FOCUSED 4-TAB CAPABILITIES STAGE */}
      <section id="features" className="border-b-[1.5px] border-border bg-[#F2F2EC] px-4 py-14 dark:bg-surface-soft sm:px-8 sm:py-20">
        <div className="mx-auto max-w-[1080px]">
          <h2 className="font-display text-[clamp(1.9rem,4vw,3.1rem)] font-bold leading-[1.02] tracking-[-0.04em] text-foreground">
            One clear flow. Zero clutter.
          </h2>

          <div className="mt-7 border-[1.5px] border-border bg-card shadow-[0_14px_36px_-14px_rgba(26,26,26,0.16)] dark:shadow-[0_18px_42px_-14px_rgba(0,0,0,0.65)]">
            <div
              role="tablist"
              aria-label="Platform capabilities"
              className="flex flex-wrap gap-2.5 border-b-[1.5px] border-border bg-[#F6F6F1] px-4 py-4 dark:bg-surface-canvas sm:px-5"
            >
              {(
                [
                  ['context', 'Auto-Captured Context'],
                  ['revenue', 'Revenue Ranking'],
                  ['mcp', 'AI Agent MCP'],
                  ['changelog', 'Auto Changelog'],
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
              <div id="stage-panel-context" role="tabpanel" aria-labelledby="stage-tab-context" className="grid items-center gap-7 p-6 sm:p-10 md:grid-cols-[1fr_1.15fr]">
                <div>
                  <h3 className="font-display text-2xl font-bold leading-[1.1] tracking-[-0.03em] sm:text-[1.95rem]">
                    Every report arrives ready to debug.
                  </h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                    Console errors, failed requests, screenshots, and customer revenue attach automatically in under 20 KB gzip so you never chase reproduction steps.
                  </p>
                </div>
                <div className="flex flex-col gap-3.5">
                  {[
                    ['User clicked Export CSV', '0ms', '22%', '#2B5EC2'],
                    ['Console error captured', '12ms', '38%', '#D97706'],
                    ['Failed request (HTTP 504)', '30.0s', '94%', '#D93829'],
                    ['Customer revenue attached', '$2,400/mo', '56%', '#03A658'],
                  ].map(([label, meta, width, color]) => (
                    <div key={label} className="flex flex-col gap-1.5 font-mono text-xs">
                      <div className="flex justify-between gap-2 font-bold">
                        <span>{label}</span>
                        <span className="font-medium text-muted-foreground">{meta}</span>
                      </div>
                      <div className="h-2.5 border border-border/20 bg-[#F2F2EC] dark:bg-surface-canvas">
                        <div className="h-full" style={{ width, background: color }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {stageTab === 'revenue' && (
              <div id="stage-panel-revenue" role="tabpanel" aria-labelledby="stage-tab-revenue" className="grid items-center gap-7 p-6 sm:p-10 md:grid-cols-[1fr_1.15fr]">
                <div>
                  <h3 className="font-display text-2xl font-bold leading-[1.1] tracking-[-0.03em] sm:text-[1.95rem]">
                    Fix what moves revenue first.
                  </h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                    Duplicate feedbacks merge into clear signals ranked by paying customer impact instead of whoever shouted loudest.
                  </p>
                </div>
                <div className="flex flex-col gap-2.5">
                  {RANKS.map((r) => {
                    const active = selectedRank === r.id
                    return (
                      <button
                        key={r.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedRank(r.id)}
                        className={`lp-btn-3d w-full flex-col items-stretch gap-2 px-4 py-3 text-left ${
                          active ? 'lp-btn-pink is-pressed' : ''
                        }`}
                      >
                        <div className="flex w-full justify-between gap-2 text-[12.5px]">
                          <span className="truncate">{r.title}</span>
                          <span className="shrink-0">{r.mrr}</span>
                        </div>
                        <div className="h-2.5 w-full border border-[#1A1A1A]/20 bg-[#FCFCFA] dark:bg-surface-inset">
                          <div className="h-full" style={{ width: `${r.pct}%`, background: r.color }} />
                        </div>
                        <div className="whitespace-normal text-[11px] font-medium opacity-80">{r.note}</div>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {stageTab === 'mcp' && (
              <div id="stage-panel-mcp" role="tabpanel" aria-labelledby="stage-tab-mcp" className="grid items-center gap-7 p-6 sm:p-10 md:grid-cols-[1fr_1.15fr]">
                <div>
                  <h3 className="font-display text-2xl font-bold leading-[1.1] tracking-[-0.03em] sm:text-[1.95rem]">
                    Stream feedbacks straight into AI editors.
                  </h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                    Connect Claude Code, ChatGPT, Antigravity, Cursor, Codex App, Claude Desktop, or support bots to one hosted endpoint with 36 scoped tools and revocable keys.
                  </p>
                  <div className="mt-5">
                    <button
                      type="button"
                      onClick={() => setPingIdx((prev) => (prev + 1) % PINGS.length)}
                      className="lp-btn-3d lp-btn-teal"
                    >
                      Test Live Ping &rarr;
                    </button>
                  </div>
                </div>
                <div className="min-w-0">
                  <svg viewBox="0 0 420 132" className="mb-3.5 block h-auto w-full" aria-label="AI tools connected to feedbacks.dev MCP">
                    <g stroke="#09AEA1" strokeWidth="1.8" strokeDasharray="4 5" fill="none" className="lp-flow-dash">
                      <path d="M98 32 C140 32, 140 66, 166 66" />
                      <path d="M98 100 C140 100, 140 66, 166 66" />
                      <path d="M254 66 C280 66, 280 32, 322 32" />
                      <path d="M254 66 C280 66, 280 100, 322 100" />
                    </g>
                    <circle r="4" fill="#F386A1">
                      <animateMotion dur="2.2s" repeatCount="indefinite" path="M98 32 C140 32, 140 66, 166 66" />
                    </circle>
                    <circle r="4" fill="#09AEA1">
                      <animateMotion dur="2.5s" repeatCount="indefinite" path="M254 66 C280 66, 280 100, 322 100" />
                    </circle>
                    <rect x="6" y="14" width="94" height="36" fill="#FAF9F5" stroke="#1A1A1A" strokeWidth="1.5" />
                    <text x="53" y="36" textAnchor="middle" fill="#1A1A1A" fontFamily="monospace" fontSize="11" fontWeight="700">Claude Code</text>
                    <rect x="6" y="82" width="94" height="36" fill="#FAF9F5" stroke="#1A1A1A" strokeWidth="1.5" />
                    <text x="53" y="104" textAnchor="middle" fill="#1A1A1A" fontFamily="monospace" fontSize="11" fontWeight="700">ChatGPT</text>
                    <rect x="164" y="38" width="92" height="56" fill="#1A1A1A" stroke="#1A1A1A" strokeWidth="1.5" />
                    <text x="210" y="64" textAnchor="middle" fill="#FAF9F5" fontFamily="monospace" fontSize="11" fontWeight="700">/api/mcp</text>
                    <text x="210" y="80" textAnchor="middle" fill="#F386A1" fontFamily="monospace" fontSize="9.5" fontWeight="700">36 TOOLS</text>
                    <rect x="320" y="14" width="94" height="36" fill="#FAF9F5" stroke="#1A1A1A" strokeWidth="1.5" />
                    <text x="367" y="36" textAnchor="middle" fill="#1A1A1A" fontFamily="monospace" fontSize="11" fontWeight="700">Antigravity</text>
                    <rect x="320" y="82" width="94" height="36" fill="#FAF9F5" stroke="#1A1A1A" strokeWidth="1.5" />
                    <text x="367" y="104" textAnchor="middle" fill="#1A1A1A" fontFamily="monospace" fontSize="11" fontWeight="700">Bot Key</text>
                  </svg>
                  <pre className="min-h-[108px] overflow-x-auto whitespace-pre-wrap border-[1.5px] border-border bg-[#F6F6F1] p-3.5 font-mono text-[11.5px] leading-relaxed text-foreground dark:bg-surface-canvas">
                    {PINGS[pingIdx]}
                  </pre>
                </div>
              </div>
            )}

            {stageTab === 'changelog' && (
              <div id="stage-panel-changelog" role="tabpanel" aria-labelledby="stage-tab-changelog" className="grid items-center gap-7 p-6 sm:p-10 md:grid-cols-[1fr_1.15fr]">
                <div>
                  <h3 className="font-display text-2xl font-bold leading-[1.1] tracking-[-0.03em] sm:text-[1.95rem]">
                    Tell every user when their issue ships.
                  </h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                    Mark any signal Shipped to draft an in-app What&apos;s New release note and notify every voter automatically.
                  </p>
                </div>
                <div className="flex flex-col gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-[1.5px] border-border/20 bg-[#F6F6F1] p-4 dark:bg-surface-canvas">
                    <div>
                      <div className="text-[15px] font-bold">Export Timeout Fixed</div>
                      <div className="mt-0.5 font-mono text-[11.5px] text-muted-foreground">
                        14 linked voters · $6.8k/mo MRR
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-pressed={shipped}
                      onClick={() => setShipped((prev) => !prev)}
                      className={`lp-btn-3d lp-btn-sm ${shipped ? 'lp-btn-green is-pressed' : ''}`}
                    >
                      {shipped ? 'Shipped ✓' : 'Mark Shipped'}
                    </button>
                  </div>
                  <div
                    className={`border-[1.5px] p-4 font-mono text-xs leading-relaxed ${
                      shipped
                        ? 'border-[#03A658] bg-[#03A658]/10 text-[#046C3A] dark:text-[#86EFAC]'
                        : 'border-dashed border-border/30 bg-[#F6F6F1] text-muted-foreground dark:bg-surface-canvas'
                    }`}
                  >
                    {shipped
                      ? "WHAT'S NEW PUBLISHED · Export timeouts fixed. 14 voters queued for automatic notification."
                      : 'Press "Mark Shipped" to preview the automatic What\'s New announcement.'}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 1B: 6 CORE CAPABILITIES & ZERO-TRUST SECURITY GRID */}
      <section id="capabilities" className="border-b-[1.5px] border-border bg-background px-4 py-14 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-[1080px]">
          <h2 className="font-display text-[clamp(1.9rem,4vw,3.1rem)] font-bold leading-[1.02] tracking-[-0.04em] text-foreground">
            Everything legacy boards lock behind $399/mo tiers.
          </h2>
          <p className="mt-3 max-w-[660px] text-[15px] leading-relaxed text-muted-foreground">
            Built agent-first from day one with scoped MCP keys, mobile SDKs, duplicate deflection, and split zero-trust credentials.
          </p>

          <div className="mt-8 grid border-l-[1.5px] border-t-[1.5px] border-border sm:grid-cols-2 lg:grid-cols-3">
            {MOAT_CARDS.map((card) => (
              <article
                key={card.eyebrow}
                className="flex flex-col gap-2.5 border-b-[1.5px] border-r-[1.5px] border-border bg-card p-6 transition-colors hover:bg-[#F2F2EC]/70 dark:hover:bg-surface-raised"
              >
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#9E2449] dark:text-[#F79BB2]">
                  {card.eyebrow}
                </span>
                <h3 className="font-display text-[19px] font-bold leading-[1.22] tracking-[-0.025em] text-foreground">
                  {card.title}
                </h3>
                <p className="text-[13.5px] leading-relaxed text-muted-foreground">{card.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 2: INSTALL & REMOTE MCP SETUP (ABOVE CALCULATOR) */}
      <section id="install" className="border-b-[1.5px] border-border bg-background px-4 py-14 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-[1080px]">
          <h2 className="font-display text-[clamp(1.9rem,4vw,3.1rem)] font-bold leading-[1.02] tracking-[-0.04em] text-foreground">
            One snippet. One MCP URL.
          </h2>
          <p className="mt-3 max-w-[660px] text-[15px] leading-relaxed text-muted-foreground">
            Paste the script once, then manage form fields, changelog updates, and scoped MCP keys remotely without redeploying.
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {['Web <20KB', 'React Native', 'Flutter', 'SwiftUI', 'Jetpack Compose', 'Public Board'].map((sdk) => (
              <span
                key={sdk}
                className="border-[1.5px] border-border/20 bg-[#F6F6F1] px-2.5 py-1 font-mono text-[11px] text-muted-foreground dark:bg-surface-canvas"
              >
                {sdk}
              </span>
            ))}
          </div>

          <div className="mt-7 grid gap-5 lg:grid-cols-2">
            <div className="flex min-w-0 flex-col border-[1.5px] border-border bg-card shadow-[0_14px_36px_-14px_rgba(26,26,26,0.16)] dark:shadow-[0_18px_42px_-14px_rgba(0,0,0,0.65)]">
              <div className="flex flex-wrap items-center gap-2 border-b-[1.5px] border-border bg-[#F2F2EC] p-3 dark:bg-surface-soft">
                {(
                  [
                    ['nextjs', 'Next.js'],
                    ['html', 'HTML'],
                    ['identify', 'Identify MRR'],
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
                      className={`lp-btn-3d lp-btn-xs ${active ? 'lp-btn-pink is-pressed' : ''}`}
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
              <div className="flex flex-wrap items-center gap-2 border-b-[1.5px] border-border bg-[#F2F2EC] p-3 dark:bg-surface-soft">
                {(
                  [
                    ['claude', 'Claude Code'],
                    ['chatgpt', 'ChatGPT'],
                    ['antigravity', 'Antigravity'],
                    ['cursor', 'Cursor'],
                    ['codex', 'Codex App'],
                    ['claude_desktop', 'Claude Desktop'],
                  ] as const
                ).map(([key, label]) => {
                  const active = mcpTab === key
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setMcpTab(key)}
                      className={`lp-btn-3d lp-btn-xs ${active ? 'lp-btn-primary is-pressed' : ''}`}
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
        </div>
      </section>
    </>
  )
}
