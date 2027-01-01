export interface PlaygroundContextItem {
  id: string
  label: string
  status?: string | null
  type?: string | null
  category?: string | null
  email?: string | null
}

export interface PlaygroundContext {
  feedback: PlaygroundContextItem[]
  signals: PlaygroundContextItem[]
  updates: PlaygroundContextItem[]
}

export type PlaygroundTargetKind = 'feedback_id' | 'feedback_ids' | 'signal_id' | 'update_id' | null

export const EMPTY_PLAYGROUND_CONTEXT: PlaygroundContext = {
  feedback: [],
  signals: [],
  updates: [],
}

export function getPlaygroundTargetKind(toolName: string): PlaygroundTargetKind {
  switch (toolName) {
    case 'get_feedback_detail':
    case 'triage_feedback':
    case 'archive_feedback':
    case 'publish_to_board':
    case 'mark_shipped_and_notify':
    case 'get_feedback_status':
      return 'feedback_id'
    case 'merge_into_signal':
      return 'feedback_ids'
    case 'update_signal':
    case 'get_agent_fix_packet':
      return 'signal_id'
    case 'publish_release_note':
      return 'update_id'
    default:
      return null
  }
}

export function buildPlaygroundDefaultArgs(
  toolName: string,
  ctx: PlaygroundContext = EMPTY_PLAYGROUND_CONTEXT,
): string {
  const firstFeedback = ctx.feedback[0]
  const firstFeedbackWithEmail = ctx.feedback.find((f) => Boolean(f.email))
  const firstSignal = ctx.signals[0]
  const firstDraftUpdate = ctx.updates.find((u) => u.status === 'draft') || ctx.updates[0]

  const map: Record<string, Record<string, unknown>> = {
    get_project_overview: {},
    get_project_config: {},
    check_known_issues: { query: 'export crash', limit: 5 },
    search_public_roadmap: { query: 'export', limit: 10 },
    get_public_roadmap: { limit: 15 },
    submit_or_upvote_feedback: {
      message: 'CSV export times out on large datasets',
      type: 'bug',
      priority: 'high',
      upvote_if_duplicate: true,
    },
    get_feedback_status: firstFeedbackWithEmail?.email
      ? { email: firstFeedbackWithEmail.email }
      : firstFeedback
        ? { feedback_id: firstFeedback.id }
        : { email: 'user@example.com' },
    list_feedback: { limit: 10 },
    get_feedback_detail: firstFeedback ? { feedback_id: firstFeedback.id } : {},
    search_feedback: { query: 'export', limit: 10 },
    triage_feedback: firstFeedback
      ? { feedback_id: firstFeedback.id, status: 'planned', priority: 'high' }
      : { status: 'planned', priority: 'high' },
    archive_feedback: firstFeedback
      ? { feedback_id: firstFeedback.id, mark_read: true }
      : { mark_read: true },
    publish_to_board: firstFeedback
      ? { feedback_id: firstFeedback.id, is_public: true }
      : { is_public: true },
    list_top_signals: { limit: 10 },
    merge_into_signal: firstFeedback
      ? { feedback_ids: [firstFeedback.id], title: 'Export timeout cluster' }
      : { feedback_ids: [], title: 'Export timeout cluster' },
    update_signal: firstSignal
      ? { signal_id: firstSignal.id, status: 'in_progress' }
      : { status: 'in_progress' },
    get_weekly_digest: { days: 7 },
    list_actionable_bugs: { limit: 10 },
    get_agent_fix_packet: firstSignal
      ? { signal_id: firstSignal.id }
      : firstFeedback
        ? { feedback_id: firstFeedback.id }
        : {},
    get_recent_releases: { limit: 5 },
    list_release_notes: { limit: 10 },
    draft_release_note: {
      title: 'Faster CSV exports',
      body: 'Fixed timeout on exports above 10,000 rows.',
    },
    publish_release_note: firstDraftUpdate
      ? { update_id: firstDraftUpdate.id }
      : {
          title: 'Release title',
          body: 'Concise release summary.',
        },
    get_analytics_summary: { days: 30 },
    get_project_setup_packet: {},
    mark_shipped_and_notify: firstFeedback
      ? { feedback_id: firstFeedback.id, release_summary: 'Fixed in v2.4.1', draft_release_note: true }
      : firstSignal
        ? { signal_id: firstSignal.id, release_summary: 'Fixed in v2.4.1', draft_release_note: true }
        : { release_summary: 'Fixed in v2.4.1', draft_release_note: true },
    list_form_templates: {},
    configure_feedback_form: {
      template_id: 'bug-flight-recorder',
      style_preset: 'rounded',
      button_style: 'pill',
      header_art: 'bug-radar',
    },
  }

  return JSON.stringify(map[toolName] ?? {}, null, 2)
}

export function patchPlaygroundTargetId(
  currentArgsJson: string,
  targetKind: Exclude<PlaygroundTargetKind, null>,
  selectedId: string,
): string {
  let obj: Record<string, unknown> = {}
  try {
    const parsed: unknown = currentArgsJson.trim() ? JSON.parse(currentArgsJson) : {}
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      obj = { ...(parsed as Record<string, unknown>) }
    }
  } catch {
    obj = {}
  }

  if (targetKind === 'feedback_ids') {
    obj.feedback_ids = [selectedId]
  } else if (targetKind === 'signal_id') {
    delete obj.feedback_id
    obj.signal_id = selectedId
  } else if (targetKind === 'feedback_id') {
    delete obj.signal_id
    delete obj.email
    obj.feedback_id = selectedId
  } else if (targetKind === 'update_id') {
    delete obj.title
    delete obj.body
    obj.update_id = selectedId
  }

  return JSON.stringify(obj, null, 2)
}

export function classifyMcpOutput(isError: boolean, payload: string): 'ok' | 'scope_denied' | 'error' {
  if (!isError) return 'ok'
  if (/lacks required scope|missing scope|unauthorized/i.test(payload)) return 'scope_denied'
  return 'error'
}
