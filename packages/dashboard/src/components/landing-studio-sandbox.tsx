'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Image as ImageIcon,
  Layers,
  Moon,
  RotateCcw,
  Send,
  Shuffle,
  Sun,
} from 'lucide-react'
import { WIDGET_STYLE_PRESETS, type WidgetStylePreset } from '@feedbacks/shared'
import { BOARD_COVER_PRESETS } from '@/lib/public-board'
import { BoardBrandMark, BoardCoverBanner } from '@/components/boards/BoardCoverBanner'
import { cn } from '@/lib/utils'

type SandboxMode = 'widget' | 'board' | 'mcp'

const MUSEUM_COVERS = BOARD_COVER_PRESETS.filter((preset) => preset.kind === 'art')

const PRESET_CHROME: Record<
  WidgetStylePreset,
  { bg: string; border: string; text: string; muted: string; inputBg: string; radius: string; shadow: string; font: string; accent: string }
> = {
  rounded: {
    bg: '#FCFCFA',
    border: '#D5D4CB',
    text: '#171923',
    muted: '#585D6E',
    inputBg: '#F7F6F2',
    radius: '8px',
    shadow: '0 12px 32px -12px rgba(23,25,35,0.18)',
    font: 'inherit',
    accent: '#346BCB',
  },
  'ultra-minimal': {
    bg: '#FCFCFA',
    border: '#E2E1D9',
    text: '#171923',
    muted: '#6E7280',
    inputBg: '#FCFCFA',
    radius: '1px',
    shadow: 'none',
    font: 'inherit',
    accent: '#171923',
  },
  sharp: {
    bg: '#FCFCFA',
    border: '#171923',
    text: '#171923',
    muted: '#585D6E',
    inputBg: '#F2F1EC',
    radius: '0px',
    shadow: '5px 5px 0px #171923',
    font: 'inherit',
    accent: '#346BCB',
  },
  minimal: {
    bg: '#FAF9F5',
    border: '#E2E1D9',
    text: '#171923',
    muted: '#585D6E',
    inputBg: '#F4F3EE',
    radius: '4px',
    shadow: '0 4px 14px -8px rgba(23,25,35,0.14)',
    font: 'inherit',
    accent: '#346BCB',
  },
  dark: {
    bg: '#262B38',
    border: '#404754',
    text: '#F6F5F1',
    muted: '#BAC1CE',
    inputBg: '#1F232B',
    radius: '6px',
    shadow: '0 16px 36px -14px rgba(0,0,0,0.55)',
    font: 'inherit',
    accent: '#3B76E1',
  },
  terminal: {
    bg: '#1B1E25',
    border: '#2D6B8E',
    text: '#F5F4EE',
    muted: '#8FAEC6',
    inputBg: '#15181E',
    radius: '0px',
    shadow: '0 0 0 1px rgba(45,107,142,0.35)',
    font: 'var(--font-space-mono), ui-monospace, Menlo, monospace',
    accent: '#09AEA1',
  },
  glass: {
    bg: 'rgba(252,252,250,0.78)',
    border: 'rgba(213,212,203,0.9)',
    text: '#171923',
    muted: '#4B5060',
    inputBg: 'rgba(247,246,242,0.7)',
    radius: '12px',
    shadow: '0 14px 36px -14px rgba(23,25,35,0.2)',
    font: 'inherit',
    accent: '#346BCB',
  },
  editorial: {
    bg: '#F4F3EC',
    border: '#C9C6B8',
    text: '#1E1E1E',
    muted: '#585549',
    inputBg: '#FCFCFA',
    radius: '1px',
    shadow: '0 6px 20px -12px rgba(23,25,35,0.16)',
    font: 'Georgia, Cambria, serif',
    accent: '#D94D73',
  },
}

const MCP_SCENARIOS = [
  {
    id: 'list_top_signals',
    label: 'list_top_signals',
    summary: 'Rank active customer issues by MRR × votes',
    args: { limit: 3, sort_by: 'mrr' },
    response: {
      signals: [
        { title: 'CSV export HTTP 504', votes: 14, mrr_usd: 6800, priority: 'critical' },
        { title: 'Enterprise SAML SSO', votes: 19, mrr_usd: 11200, priority: 'high' },
      ],
    },
    outcome: 'Returned 2 revenue-ranked signals ($18.0k MRR combined)',
    applyStyle: null,
  },
  {
    id: 'get_agent_fix_packet',
    label: 'get_agent_fix_packet',
    summary: 'Fetch sanitized logs & fix spec for coding agents',
    args: { signal_id: 'sig_csv_504' },
    response: {
      route: '/reports/export',
      http_error: 'POST /api/export -> 504 (30012ms)',
      console: 'TypeError: timeout reading chunk',
      scrubbed: true,
    },
    outcome: 'Fix packet ready for Claude Code, Cursor, or Antigravity',
    applyStyle: null,
  },
  {
    id: 'configure_feedback_form',
    label: 'configure_feedback_form',
    summary: 'Remotely switch widget preset with zero redeploy',
    args: { style_preset: 'ultra-minimal', enable_screenshot: true },
    response: {
      updated: true,
      style_preset: 'ultra-minimal',
      remote_cache_ttl_s: 30,
    },
    outcome: 'Widget style switched to ultra-minimal live in preview',
    applyStyle: 'ultra-minimal' as WidgetStylePreset,
  },
  {
    id: 'draft_release_note',
    label: 'draft_release_note',
    summary: 'Draft changelog & prepare voter notification broadcast',
    args: { version: 'v2.4', title: 'Streaming CSV exports', notify_voters: true },
    response: {
      draft_id: 'upd_24_stream',
      audience_count: 14,
      status: 'draft_ready',
    },
    outcome: 'Drafted v2.4 release note for 14 matched voters',
    applyStyle: null,
  },
] as const

const MCP_DOMAINS = [
  { name: 'Inbox & Triage', count: 7, sample: 'list_feedback, triage_feedback, bulk_triage_feedback' },
  { name: 'MRR Signals & Fixes', count: 6, sample: 'list_top_signals, get_agent_fix_packet, merge_into_signal' },
  { name: 'Form Studio', count: 4, sample: 'list_form_templates, configure_feedback_form' },
  { name: 'Public Board', count: 5, sample: 'search_public_roadmap, configure_public_board, publish_to_board' },
  { name: 'Changelog & Broadcast', count: 6, sample: 'draft_release_note, publish_release_note, broadcast_release_note' },
  { name: 'Analytics & Ops', count: 8, sample: 'get_project_analytics, list_webhooks, configure_webhook' },
] as const

const INITIAL_BOARD_ITEMS = [
  { id: 'demo-1', title: 'Streaming CSV export for 100k+ rows', meta: 'Planned · Feature', votes: 42 },
  { id: 'demo-2', title: 'Safari iOS screenshot safe-area offset', meta: 'In progress · Bug', votes: 19 },
] as const

export function LandingStudioSandbox({ authHref }: { authHref: string }) {
  const [mode, setMode] = React.useState<SandboxMode>('widget')

  // Widget Studio state
  const [presetId, setPresetId] = React.useState<WidgetStylePreset>('ultra-minimal')
  const [hostDark, setHostDark] = React.useState(false)
  const [category, setCategory] = React.useState<'bug' | 'idea' | 'praise'>('bug')
  const [draftMsg, setDraftMsg] = React.useState('Export CSV times out after 30s on 90-day range.')
  const [sentCount, setSentCount] = React.useState(0)

  // Board Studio state
  const [coverIdx, setCoverIdx] = React.useState(0)
  const [boardDark, setBoardDark] = React.useState(false)
  const [coverPosY, setCoverPosY] = React.useState(48)
  const [coverText, setCoverText] = React.useState('Public Product Roadmap')
  const [coverTextX, setCoverTextX] = React.useState(50)
  const [coverTextY, setCoverTextY] = React.useState(50)
  const [votedIds, setVotedIds] = React.useState<string[]>([])

  // MCP Simulator state
  const [scenarioIdx, setScenarioIdx] = React.useState(0)
  const [mcpRanId, setMcpRanId] = React.useState<string>('list_top_signals')

  const activeChrome = PRESET_CHROME[presetId]
  const activeCover = MUSEUM_COVERS[coverIdx] || MUSEUM_COVERS[0]
  const activeScenario = MCP_SCENARIOS[scenarioIdx] || MCP_SCENARIOS[0]

  const toggleVote = (id: string) => {
    setVotedIds((curr) => (curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id]))
  }

  const runMcpScenario = () => {
    setMcpRanId(activeScenario.id)
    if (activeScenario.applyStyle) {
      setPresetId(activeScenario.applyStyle)
    }
  }

  return (
    <section
      id="sandbox"
      className="border-b-[1.5px] border-border bg-[#F7F6F2] px-4 py-14 dark:bg-surface-canvas sm:px-8 sm:py-20"
    >
      <div className="mx-auto max-w-[1080px]">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#9E2449] dark:text-[#F79BB2]">
              No-login live sandbox
            </p>
            <h2 className="mt-2 font-display text-[clamp(1.9rem,4vw,3rem)] font-bold leading-[1.02] tracking-[-0.04em] text-foreground">
              Test the entire Studio before signing up.
            </h2>
          </div>
          <p className="max-w-[360px] text-xs leading-5 text-muted-foreground">
            Switch all 8 widget styles, drag a headline across 30 museum-art board covers, or run simulated 36-tool Remote MCP calls right here.
          </p>
        </div>

        <div className="mt-7 border-[1.5px] border-border bg-card shadow-[0_14px_36px_-14px_rgba(26,26,26,0.14)] dark:shadow-[0_18px_42px_-14px_rgba(0,0,0,0.6)]">
          {/* Top Mode Tabs */}
          <div
            role="tablist"
            aria-label="Live Studio Sandbox modes"
            className="flex flex-wrap items-center gap-2 border-b-[1.5px] border-border bg-surface-raised px-3.5 py-3 sm:px-5"
          >
            {(
              [
                ['widget', 'Widget Studio (8 Styles)', Layers],
                ['board', 'Board Covers (30 Artworks)', ImageIcon],
                ['mcp', 'Agent Dock (36 MCP Tools)', Cpu],
              ] as const
            ).map(([tab, label, Icon]) => {
              const active = mode === tab
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMode(tab)}
                  className={cn(
                    'inline-flex items-center gap-1.5 border px-3 py-1.5 font-mono text-[11.5px] font-semibold transition-colors',
                    active
                      ? 'border-lapis bg-primary text-primary-foreground'
                      : 'border-border bg-card text-foreground/80 hover:border-lapis hover:text-foreground',
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              )
            })}
          </div>

          {/* Mode 1: Widget Studio (8 Styles) */}
          {mode === 'widget' && (
            <div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-[0.9fr_1.1fr]">
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
                    8 surface styles
                  </span>
                  <button
                    type="button"
                    onClick={() => setHostDark((v) => !v)}
                    className="inline-flex items-center gap-1 border border-border bg-surface-raised px-2 py-1 font-mono text-[10.5px] font-semibold text-foreground hover:border-lapis"
                  >
                    {hostDark ? <Sun className="h-3 w-3" /> : <Moon className="h-3 w-3" />}
                    {hostDark ? 'Light host' : 'Dark host'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {WIDGET_STYLE_PRESETS.map((p) => {
                    const active = p.id === presetId
                    return (
                      <button
                        key={p.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setPresetId(p.id)}
                        className={cn(
                          'flex items-center justify-between gap-1 border px-2.5 py-2 text-left text-xs transition-colors',
                          active
                            ? 'border-lapis bg-surface-selected font-semibold text-foreground'
                            : 'border-border bg-surface-raised/60 text-foreground/80 hover:border-lapis/60',
                        )}
                      >
                        <span className="truncate">{p.label}</span>
                        {p.id === 'ultra-minimal' ? (
                          <span className="shrink-0 bg-flamingo/25 px-1 py-0.5 font-mono text-[9px] font-bold uppercase text-[#9E2449] dark:text-[#F79BB2]">
                            New
                          </span>
                        ) : null}
                      </button>
                    )
                  })}
                </div>

                <div className="border border-border bg-surface-raised/70 p-3 font-mono text-[11px] leading-5">
                  <div className="flex items-center justify-between text-foreground">
                    <span className="font-bold">Flight-Recorder payload</span>
                    <span className="text-emerald-700 dark:text-emerald-400">&lt;20 KB gzip</span>
                  </div>
                  <div className="mt-1.5 space-y-0.5 text-muted-foreground">
                    <p>url: /reports/export (query stripped)</p>
                    <p>http: POST /api/export &rarr; 504 (30.0s)</p>
                    <p>console: 1 scrubbed error attached</p>
                    <p>customer: acme.io ($2,400/mo MRR)</p>
                    {sentCount > 0 ? (
                      <p className="pt-1 font-semibold text-emerald-700 dark:text-emerald-400">
                        Preview #{sentCount} captured locally ({presetId} · {category})
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>

              {/* Live Widget Stage */}
              <div
                className={cn(
                  'flex min-h-[280px] items-center justify-center border border-border p-5 transition-colors sm:p-7',
                  hostDark ? 'bg-[#1F232B]' : 'bg-[#F2F1EC]',
                )}
                style={{
                  backgroundImage: hostDark
                    ? 'radial-gradient(rgba(250,249,245,0.14) 1px, transparent 1px)'
                    : 'radial-gradient(rgba(23,25,35,0.12) 1px, transparent 1px)',
                  backgroundSize: '18px 18px',
                }}
              >
                <div
                  className="w-full max-w-[340px] border p-4 transition-all"
                  style={{
                    backgroundColor: activeChrome.bg,
                    borderColor: activeChrome.border,
                    color: activeChrome.text,
                    borderRadius: activeChrome.radius,
                    boxShadow: activeChrome.shadow,
                    fontFamily: activeChrome.font,
                    backdropFilter: presetId === 'glass' ? 'blur(14px)' : undefined,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold">
                      {presetId === 'ultra-minimal' ? 'Quick note' : 'Send Feedback'}
                    </span>
                    <span className="font-mono text-[10px] opacity-60">{presetId}</span>
                  </div>
                  {presetId !== 'ultra-minimal' ? (
                    <p className="mt-0.5 text-[11px]" style={{ color: activeChrome.muted }}>
                      Page context attaches automatically.
                    </p>
                  ) : null}

                  <div className="mt-3 flex gap-1.5">
                    {(['bug', 'idea', 'praise'] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className="border px-2 py-0.5 text-[10.5px] font-semibold capitalize"
                        style={{
                          borderRadius: activeChrome.radius,
                          borderColor: category === cat ? activeChrome.accent : activeChrome.border,
                          backgroundColor: category === cat ? activeChrome.accent : 'transparent',
                          color: category === cat ? '#FAF9F5' : activeChrome.muted,
                        }}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  <textarea
                    rows={3}
                    value={draftMsg}
                    onChange={(e) => setDraftMsg(e.target.value)}
                    aria-label="Sandbox feedback message"
                    className="mt-3 w-full resize-none border p-2 text-xs leading-5 focus:outline-none"
                    style={{
                      backgroundColor: activeChrome.inputBg,
                      borderColor: activeChrome.border,
                      color: activeChrome.text,
                      borderRadius: activeChrome.radius,
                    }}
                  />

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="text-[10px]" style={{ color: activeChrome.muted }}>
                      Powered by <strong style={{ color: '#D94D73' }}>feedbacks</strong>.dev
                    </span>
                    <button
                      type="button"
                      onClick={() => setSentCount((c) => c + 1)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-[#FAF9F5]"
                      style={{ backgroundColor: activeChrome.accent, borderRadius: activeChrome.radius }}
                    >
                      <Send className="h-3 w-3" />
                      Send Preview
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Mode 2: Public Board Studio (30 Museum Covers) */}
          {mode === 'board' && (
            <div className="grid gap-5 p-4 sm:p-6 lg:grid-cols-[0.82fr_1.18fr]">
              <div className="flex min-w-0 flex-col gap-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
                    Cover {coverIdx + 1} / {MUSEUM_COVERS.length}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Previous cover"
                      onClick={() => setCoverIdx((i) => (i - 1 + MUSEUM_COVERS.length) % MUSEUM_COVERS.length)}
                      className="border border-border bg-surface-raised p-1 hover:border-lapis"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Shuffle cover"
                      onClick={() => setCoverIdx((i) => (i + 7) % MUSEUM_COVERS.length)}
                      className="border border-border bg-surface-raised p-1 hover:border-lapis"
                    >
                      <Shuffle className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next cover"
                      onClick={() => setCoverIdx((i) => (i + 1) % MUSEUM_COVERS.length)}
                      className="border border-border bg-surface-raised p-1 hover:border-lapis"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-xs font-semibold text-foreground">
                  {activeCover.label}
                  {activeCover.artist ? (
                    <span className="ml-1.5 font-normal text-muted-foreground">({activeCover.artist})</span>
                  ) : null}
                </p>

                <div className="grid max-h-[132px] grid-cols-6 gap-1 overflow-y-auto border border-border bg-surface-inset p-1.5">
                  {MUSEUM_COVERS.map((preset, idx) => (
                    <button
                      key={preset.id}
                      type="button"
                      title={`${preset.label}${preset.artist ? ` (${preset.artist})` : ''}`}
                      onClick={() => setCoverIdx(idx)}
                      className={cn(
                        'relative h-8 overflow-hidden border transition-all',
                        idx === coverIdx ? 'border-2 border-lapis' : 'border-border/70 opacity-80 hover:opacity-100',
                      )}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={preset.mobileImageSrc || preset.imageSrc}
                        alt={preset.label}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>

                <div className="space-y-2 border-t border-border pt-3">
                  <label className="block font-mono text-[10.5px] font-semibold uppercase text-muted-foreground" htmlFor="sandbox-cover-text">
                    Banner headline (grab &amp; drag directly on art)
                  </label>
                  <input
                    id="sandbox-cover-text"
                    type="text"
                    maxLength={60}
                    value={coverText}
                    onChange={(e) => setCoverText(e.target.value)}
                    className="h-8 w-full border border-input bg-background px-2.5 text-xs text-foreground"
                  />
                  <div className="flex items-center justify-between gap-2 font-mono text-[10.5px] text-muted-foreground">
                    <span>X {coverTextX}% · Y {coverTextY}%</span>
                    <button
                      type="button"
                      onClick={() => {
                        setCoverTextX(50)
                        setCoverTextY(50)
                        setCoverPosY(48)
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-lapis hover:underline"
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                      Center
                    </button>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <span className="shrink-0 font-mono text-[10.5px] text-muted-foreground">Crop Y</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={coverPosY}
                      onChange={(e) => setCoverPosY(Number(e.target.value))}
                      aria-label="Cover vertical focal position"
                      className="h-4 w-full cursor-pointer accent-lapis"
                    />
                    <span className="w-8 shrink-0 text-right font-mono text-[10.5px] text-muted-foreground">
                      {coverPosY}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Live Public Board Preview */}
              <div className="min-w-0">
                <div className="mb-2 flex items-center justify-between gap-2 font-mono text-[10.5px] text-muted-foreground">
                  <span>Live preview · /p/acme-studio</span>
                  <button
                    type="button"
                    onClick={() => setBoardDark((d) => !d)}
                    className="inline-flex items-center gap-1 border border-border bg-surface-raised px-2 py-0.5 text-foreground hover:border-lapis"
                  >
                    {boardDark ? <Sun className="h-3 w-3" /> : <Moon className="h-3 w-3" />}
                    {boardDark ? 'Light board' : 'Dark board'}
                  </button>
                </div>

                <div className={cn(boardDark && 'dark')}>
                  <div className="overflow-hidden border border-border bg-surface-canvas text-foreground">
                    <BoardCoverBanner
                      branding={{
                        coverType: 'preset',
                        coverPreset: activeCover.id,
                        coverPositionY: coverPosY,
                        coverText,
                        coverTextX,
                        coverTextY,
                      }}
                      onMoveHeadline={(x, y) => {
                        setCoverTextX(x)
                        setCoverTextY(y)
                      }}
                    />
                    <div className="bg-card px-4 pb-3 pt-2">
                      <div className="flex items-center gap-3">
                        <BoardBrandMark
                          branding={{ accentColor: activeCover.accent, logoEmoji: 'A' }}
                          name="Acme Studio"
                          size="md"
                          className="-mt-6"
                        />
                        <div className="min-w-0">
                          <div className="truncate font-display text-base font-bold">Acme Studio</div>
                          <div className="truncate text-[11px] text-muted-foreground">
                            Vote on what we ship next
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 p-3">
                      {INITIAL_BOARD_ITEMS.map((item) => {
                        const voted = votedIds.includes(item.id)
                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-3 border border-border bg-card p-2.5"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold text-foreground">{item.title}</div>
                              <div className="mt-0.5 font-mono text-[10px] text-muted-foreground">{item.meta}</div>
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleVote(item.id)}
                              className={cn(
                                'inline-flex shrink-0 items-center gap-1 border px-2 py-1 font-mono text-xs font-bold transition-colors',
                                voted
                                  ? 'border-lapis bg-surface-selected text-lapis'
                                  : 'border-border bg-surface-raised text-foreground hover:border-lapis',
                              )}
                            >
                              <ArrowUp className="h-3 w-3" />
                              {item.votes + (voted ? 1 : 0)}
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Mode 3: Agent Dock & 36-Tool Remote MCP */}
          {mode === 'mcp' && (
            <div className="grid gap-5 p-4 sm:p-6 lg:grid-cols-[0.95fr_1.05fr]">
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
                    POST /api/mcp · Streamable HTTP
                  </span>
                  <span className="border border-border bg-surface-raised px-2 py-0.5 font-mono text-[10px] font-bold text-lapis">
                    36 Tools
                  </span>
                </div>

                <div className="space-y-1.5">
                  {MCP_SCENARIOS.map((sc, idx) => {
                    const active = idx === scenarioIdx
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => setScenarioIdx(idx)}
                        className={cn(
                          'flex w-full flex-col gap-0.5 border px-3 py-2 text-left transition-colors',
                          active
                            ? 'border-lapis bg-surface-selected'
                            : 'border-border bg-surface-raised/60 hover:border-lapis/60',
                        )}
                      >
                        <span className="font-mono text-xs font-bold text-foreground">{sc.label}</span>
                        <span className="text-[11px] text-muted-foreground">{sc.summary}</span>
                      </button>
                    )
                  })}
                </div>

                <button
                  type="button"
                  onClick={runMcpScenario}
                  className="inline-flex h-9 items-center justify-center gap-2 border border-border bg-primary px-4 font-mono text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-95"
                >
                  Run Simulated MCP Call &rarr;
                </button>

                <div className="grid grid-cols-2 gap-1.5 border-t border-border pt-3">
                  {MCP_DOMAINS.map((d) => (
                    <div key={d.name} className="border border-border/80 bg-surface-raised/50 px-2 py-1.5">
                      <div className="flex items-center justify-between font-mono text-[10px] font-bold text-foreground">
                        <span className="truncate">{d.name}</span>
                        <span className="text-lapis">{d.count}</span>
                      </div>
                      <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{d.sample}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex min-w-0 flex-col gap-3">
                <div className="flex-1 border border-border bg-surface-code p-4 font-mono text-[11.5px] leading-relaxed text-surface-code-foreground">
                  <div className="mb-2 flex items-center justify-between border-b border-[#FAF9F5]/15 pb-2 text-[10px] text-[#BAC1CE]">
                    <span>JSON-RPC 2.0 // {activeScenario.id}</span>
                    <span className="text-emerald-400">
                      {mcpRanId === activeScenario.id ? '200 OK · 28ms' : 'Ready'}
                    </span>
                  </div>
                  <pre className="overflow-x-auto whitespace-pre-wrap break-words text-[#93C5FD]">
                    {JSON.stringify({ method: 'tools/call', params: { name: activeScenario.id, arguments: activeScenario.args } }, null, 2)}
                  </pre>
                  <div className="my-3 border-t border-dashed border-[#FAF9F5]/20" />
                  <pre className="overflow-x-auto whitespace-pre-wrap break-words text-[#86EFAC]">
                    {JSON.stringify(activeScenario.response, null, 2)}
                  </pre>
                </div>

                <div className="border border-emerald-600/40 bg-emerald-500/10 px-3 py-2 font-mono text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                  {activeScenario.outcome}
                </div>
              </div>
            </div>
          )}

          {/* Sandbox CTA Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t-[1.5px] border-border bg-surface-raised px-4 py-3 sm:px-5">
            <span className="font-mono text-[11px] text-muted-foreground">
              Zero login required · Changes stay in your browser
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/boards"
                className="border border-border bg-card px-3 py-1.5 font-mono text-[11px] font-semibold text-foreground transition-colors hover:border-lapis hover:text-lapis"
              >
                Explore Live Boards
              </Link>
              <Link
                href={authHref}
                className="border border-border bg-primary px-3 py-1.5 font-mono text-[11px] font-semibold text-primary-foreground transition-opacity hover:opacity-95"
              >
                Create Free Project &rarr;
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
