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
  `// 200 OK · 27ms\n{\n  "tool": "draft_release_note",\n  "voters_notified": 14\n}`,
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
    body: "Hand any Signal straight to Claude Code, ChatGPT, Antigravity, or Cursor in one click. Closing a linked issue marks the Signal Shipped, drafts the changelog note, and notifies voters automatically.",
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
            See each step in motion.
          </h2>
          <p className="mt-2 max-w-[540px] text-[14.5px] leading-relaxed text-muted-foreground">
            4 live analogies. Click a tab to watch how bugs turn into shipped updates.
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
              <div id="stage-panel-context" role="tabpanel" aria-labelledby="stage-tab-context" className="grid items-center gap-7 p-5 sm:p-9 md:grid-cols-[0.95fr_1.15fr]">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 border border-[#2B5EC2]/40 bg-[#2B5EC2]/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#2B5EC2] dark:text-[#93C5FD]">
                    <span className="lp-term-live-dot h-1.5 w-1.5 rounded-full bg-[#DC2626]" aria-hidden="true" />
                    Analogy: Airplane Black Box
                  </span>
                  <h3 className="mt-2.5 font-display text-2xl font-bold leading-[1.08] tracking-[-0.03em] sm:text-[1.95rem]">
                    Users click once. Logs pack themselves.
                  </h3>
                  <pre className="ascii-art-box mt-4 overflow-x-auto border border-border bg-[#0F0F12] p-3.5 text-[11px] leading-[1.45] text-[#E4E4E7]">{`[REC ●] FLIGHT RECORDER (~20 KB)
├─ click: Export CSV   (0ms)
├─ console.err         (12ms)
├─ HTTP 504 /export    (30.1s)
└─ screenshot: [████ PII BLURRED]`}</pre>
                </div>
                <div className="flex min-w-0 flex-col gap-3.5">
                  <div className="relative overflow-hidden border border-border bg-[#F6F6F1] p-3.5 dark:bg-surface-canvas">
                    <div className="mb-2 flex items-center justify-between font-mono text-[10px] font-bold uppercase text-muted-foreground">
                      <span>Auto-Scrubbed Telemetry Timeline</span>
                      <span className="text-[#046C3A] dark:text-emerald-400">JWT STRIPPED ✓</span>
                    </div>
                    <div className="relative mb-3 h-1.5 overflow-hidden bg-border/30">
                      <div className="lp-scan-beam h-full w-1/4 bg-[#2B5EC2]" />
                    </div>
                    <div className="flex flex-col gap-3">
                      {[
                        ['User clicked Export CSV', '0ms', '24%', '#2B5EC2'],
                        ['Console error captured', '12ms', '42%', '#D97706'],
                        ['Failed request (HTTP 504)', '30.1s', '94%', '#D93829'],
                        ['Annotated screenshot (PII blurred)', 'Lazy chunk', '72%', '#03A658'],
                      ].map(([label, meta, width, color]) => (
                        <div key={label} className="flex flex-col gap-1 font-mono text-[11px]">
                          <div className="flex justify-between gap-2 font-bold">
                            <span className="truncate">{label}</span>
                            <span className="shrink-0 font-medium text-muted-foreground">{meta}</span>
                          </div>
                          <div className="h-2 border border-border/20 bg-card">
                            <div className="h-full transition-[width] duration-500" style={{ width, background: color }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {stageTab === 'revenue' && (
              <div id="stage-panel-revenue" role="tabpanel" aria-labelledby="stage-tab-revenue" className="grid items-center gap-7 p-5 sm:p-9 md:grid-cols-[0.95fr_1.15fr]">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 border border-[#DB6A86]/50 bg-[#F386A1]/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#9E2449] dark:text-[#F79BB2]">
                    Analogy: Noise Funnel -&gt; Money Board
                  </span>
                  <h3 className="mt-2.5 font-display text-2xl font-bold leading-[1.08] tracking-[-0.03em] sm:text-[1.95rem]">
                    14 chaotic tickets become 1 dollar-ranked row.
                  </h3>
                  <pre className="ascii-art-box mt-4 overflow-x-auto border border-border bg-[#0F0F12] p-3.5 text-[11px] leading-[1.45] text-[#E4E4E7]">{`  "sso?"  "export 504"  "need sso"
     \\         |          /
      ▼        ▼         ▼
   [  STRIPE + JWT MRR FUNNEL  ]
               │
               ▼
   #1 SSO Login  ██████  $11.2k/mo`}</pre>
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
                        <div className="h-2.5 w-full border border-[#1A1A1A]/20 bg-[#FCFCFA] dark:bg-surface-inset">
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
              <div id="stage-panel-mcp" role="tabpanel" aria-labelledby="stage-tab-mcp" className="grid items-center gap-7 p-5 sm:p-9 md:grid-cols-[0.95fr_1.15fr]">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 border border-[#7C3AED]/40 bg-[#7C3AED]/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#6D28D9] dark:text-[#C4B5FD]">
                    Analogy: USB-C Plug For Your AI
                  </span>
                  <h3 className="mt-2.5 font-display text-2xl font-bold leading-[1.08] tracking-[-0.03em] sm:text-[1.95rem]">
                    Plug in once. Claude &amp; Cursor read live bugs.
                  </h3>
                  <div className="mt-4 border border-border bg-[#0F0F12] p-3 font-mono text-[10.5px] text-[#E4E4E7]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#F386A1]">[feedbacks.dev]</span>
                      <div className="lp-packet-track relative h-3 flex-1">
                        <div className="absolute inset-x-0 top-1/2 h-px bg-[#52525B]" />
                        <div className="lp-packet-dot bg-[#A78BFA]" />
                      </div>
                      <span className="font-bold text-[#34D399]">[Claude / Cursor]</span>
                    </div>
                    <p className="mt-2 text-[10px] text-[#A1A1AA]">
                      36 tools · OAuth 2.1 · Zero copy-paste
                    </p>
                  </div>
                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={() => setPingIdx((prev) => (prev + 1) % PINGS.length)}
                      className="lp-btn-3d lp-btn-teal min-h-10"
                    >
                      Send Live Ping [{pingIdx + 1}/{PINGS.length}] &rarr;
                    </button>
                  </div>
                </div>
                <pre className="min-h-[168px] overflow-x-auto whitespace-pre-wrap border-[1.5px] border-border bg-[#0F0F12] p-4 font-mono text-[11.5px] leading-relaxed text-[#E4E4E7]">
                  {PINGS[pingIdx]}
                </pre>
              </div>
            )}

            {stageTab === 'changelog' && (
              <div id="stage-panel-changelog" role="tabpanel" aria-labelledby="stage-tab-changelog" className="grid items-center gap-7 p-5 sm:p-9 md:grid-cols-[0.95fr_1.15fr]">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 border border-[#046C3A]/40 bg-[#03A658]/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#046C3A] dark:text-[#86EFAC]">
                    Analogy: Merge PR -&gt; Ring Doorbell
                  </span>
                  <h3 className="mt-2.5 font-display text-2xl font-bold leading-[1.08] tracking-[-0.03em] sm:text-[1.95rem]">
                    Ship the fix. Everyone who asked hears back.
                  </h3>
                  <div className="mt-4 border border-border bg-[#0F0F12] p-3 font-mono text-[10.5px] text-[#E4E4E7]">
                    <div className="flex items-center justify-between gap-2">
                      <span className={shipped ? 'font-bold text-[#34D399]' : 'text-[#A1A1AA]'}>[PR #419]</span>
                      <div className="lp-packet-track relative h-3 flex-1">
                        <div className="absolute inset-x-0 top-1/2 h-px bg-[#52525B]" />
                        <div className={`lp-packet-dot ${shipped ? 'bg-[#34D399]' : 'bg-[#F386A1]'}`} />
                      </div>
                      <span className={shipped ? 'font-bold text-[#34D399]' : 'text-[#A1A1AA]'}>[What&apos;s New]</span>
                      <div className="lp-packet-track relative h-3 flex-1">
                        <div className="absolute inset-x-0 top-1/2 h-px bg-[#52525B]" />
                        <div className={`lp-packet-dot ${shipped ? 'bg-[#34D399]' : 'bg-[#93C5FD]'}`} style={{ animationDelay: '0.8s' }} />
                      </div>
                      <span className={shipped ? 'font-bold text-[#34D399]' : 'text-[#A1A1AA]'}>[14 Users ✓]</span>
                    </div>
                  </div>
                </div>
                <div className="flex min-w-0 flex-col gap-4">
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
                      className={`lp-btn-3d lp-btn-sm min-h-9 ${shipped ? 'lp-btn-green is-pressed' : ''}`}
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
                      ? "WHAT'S NEW LIVE · Export timeouts fixed · 14 voters auto-notified ✓"
                      : 'Click "Mark Shipped" to ring the automatic What\'s New bell.'}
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
            Two wires. Connected in 60 seconds.
          </h2>
          {/* Animated ASCII Wiring Diagram */}
          <div className="mt-5 border-[1.5px] border-border bg-[#0F0F12] px-4 py-3 font-mono text-[11px] text-[#E4E4E7]">
            <div className="flex flex-wrap items-center justify-between gap-2 sm:flex-nowrap">
              <span className="shrink-0 font-bold text-[#93C5FD]">[ 1. YOUR APP ]</span>
              <div className="lp-packet-track relative hidden h-3 flex-1 sm:block">
                <div className="absolute inset-x-0 top-1/2 h-px bg-[#3F3F46]" />
                <div className="lp-packet-dot bg-[#F386A1]" />
              </div>
              <span className="shrink-0 text-[10px] text-[#A1A1AA]">~20 KB script</span>
              <span className="shrink-0 font-bold text-[#F386A1]">[ feedbacks.dev ]</span>
              <span className="shrink-0 text-[10px] text-[#A1A1AA]">OAuth MCP</span>
              <div className="lp-packet-track relative hidden h-3 flex-1 sm:block">
                <div className="absolute inset-x-0 top-1/2 h-px bg-[#3F3F46]" />
                <div className="lp-packet-dot bg-[#34D399]" style={{ animationDelay: '0.6s' }} />
              </div>
              <span className="shrink-0 font-bold text-[#34D399]">[ 2. YOUR AI ]</span>
            </div>
          </div>

          <div className="mt-7 grid gap-5 lg:grid-cols-2">
            <div className="flex min-w-0 flex-col border-[1.5px] border-border bg-card shadow-[0_14px_36px_-14px_rgba(26,26,26,0.16)] dark:shadow-[0_18px_42px_-14px_rgba(0,0,0,0.65)]">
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
