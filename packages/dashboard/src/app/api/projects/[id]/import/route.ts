import { NextRequest, NextResponse } from 'next/server'
import { getAuthedUserAndProject } from '@/lib/api-auth'
import { readJsonBody } from '@/lib/api-request'
import { getBillingSummaryForUser, incrementFeedbackUsage } from '@/lib/billing'
import { checkRateLimit } from '@/lib/rate-limit'
import {
  makeDedupeKey,
  parseImportPayload,
  sanitizeExternalHttpUrl,
  type ImportSource,
  type NormalizedImportItem,
} from '@/lib/feedback-importer'

type RouteParams = { params: Promise<{ id: string }> }

const VALID_SOURCES = new Set<ImportSource>(['canny', 'featurebase', 'csv', 'github'])
const GITHUB_REPO_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/

async function fetchGitHubIssuesPayload(repo: string, token?: string): Promise<string> {
  if (!GITHUB_REPO_RE.test(repo)) {
    throw new Error('Enter a valid GitHub repository in owner/repo format.')
  }
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'feedbacks-dev-importer/1.0',
  }
  if (token?.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`
  }
  const url = `https://api.github.com/repos/${repo}/issues?state=all&per_page=100`
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(10_000) })
  if (!res.ok) {
    throw new Error(
      res.status === 404
        ? 'GitHub repository not found (for private repos, include a read-only token).'
        : `GitHub API returned HTTP ${res.status}.`,
    )
  }
  const data = (await res.json()) as Array<{ pull_request?: unknown }>
  const issuesOnly = Array.isArray(data) ? data.filter((item) => !item.pull_request) : []
  return JSON.stringify(issuesOnly)
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const result = await getAuthedUserAndProject(id)
    if ('error' in result) return result.error

    if (result.project.plan_frozen_at) {
      return NextResponse.json(
        { error: 'This project is frozen on your current plan. Upgrade to Pro to unfreeze it.' },
        { status: 403 },
      )
    }

    const rate = await checkRateLimit(request, 'project-import', 10, 1, id)
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many import requests. Please wait a minute and try again.' },
        { status: 429 },
      )
    }

    const bodyResult = await readJsonBody<{
      source?: string
      payload?: string
      githubRepo?: string
      githubToken?: string
      dryRun?: boolean
      makePublic?: boolean
      createSignals?: boolean
    }>(request, { maxBytes: 5 * 1024 * 1024 })
    if (!bodyResult.ok) return bodyResult.response

    const source = (bodyResult.data.source || 'csv') as ImportSource
    if (!VALID_SOURCES.has(source)) {
      return NextResponse.json({ error: 'Invalid import source.' }, { status: 400 })
    }

    let rawPayload = bodyResult.data.payload || ''
    if (source === 'github' && !rawPayload.trim() && bodyResult.data.githubRepo) {
      try {
        rawPayload = await fetchGitHubIssuesPayload(bodyResult.data.githubRepo.trim(), bodyResult.data.githubToken)
      } catch (err) {
        return NextResponse.json(
          { error: err instanceof Error ? err.message : 'Failed to fetch GitHub issues.' },
          { status: 400 },
        )
      }
    }

    const parsed = parseImportPayload(source, rawPayload)
    if (parsed.items.length === 0) {
      return NextResponse.json(
        { error: parsed.warnings[0] || 'No valid feedback rows were found.', warnings: parsed.warnings },
        { status: 400 },
      )
    }

    // Deduplicate against most recent existing project feedback messages/titles
    const { data: existingRows } = await result.admin
      .from('feedback')
      .select('message, metadata')
      .eq('project_id', id)
      .order('created_at', { ascending: false })
      .limit(2000)

    const existingKeys = new Set<string>()
    for (const row of existingRows || []) {
      const meta = (row.metadata || {}) as { external_url?: string }
      existingKeys.add(makeDedupeKey('', row.message || '', meta.external_url || null))
    }

    const freshItems: NormalizedImportItem[] = parsed.items.filter((item) => {
      const msgKey = makeDedupeKey('', item.message, null)
      return !existingKeys.has(item.dedupeKey) && !existingKeys.has(msgKey)
    })
    const duplicateCount = parsed.items.length - freshItems.length

    const billing = await getBillingSummaryForUser(result.user.id)
    const remainingQuota = billing.entitlements.feedbackMonthlyLimit
      ? Math.max(0, billing.entitlements.feedbackMonthlyLimit - billing.usage.feedbackThisMonth)
      : null

    const warnings = [...parsed.warnings]
    if (remainingQuota !== null && freshItems.length > remainingQuota) {
      warnings.push(
        `Your Free plan has ${remainingQuota} monthly feedbacks remaining; upgrade to Pro for unlimited imports.`,
      )
    }

    if (bodyResult.data.dryRun) {
      return NextResponse.json({
        dryRun: true,
        source,
        totalParsed: parsed.items.length,
        readyToImport: freshItems.length,
        duplicatesSkipped: duplicateCount,
        invalidSkipped: parsed.skipped,
        remainingQuota,
        warnings,
        sample: freshItems.slice(0, 8),
      })
    }

    const itemsToInsert = remainingQuota !== null ? freshItems.slice(0, remainingQuota) : freshItems
    if (itemsToInsert.length === 0) {
      return NextResponse.json(
        { error: warnings[warnings.length - 1] || 'Nothing new to import.' },
        { status: 400 },
      )
    }

    const makePublic = bodyResult.data.makePublic === true
    const createSignals = bodyResult.data.createSignals !== false
    const nowIso = new Date().toISOString()

    const insertRows = itemsToInsert.map((item) => {
      const safeExternalUrl = sanitizeExternalHttpUrl(item.externalUrl)
      return {
        project_id: id,
        message: item.message,
        type: item.type,
        status: item.status,
        priority: item.type === 'bug' ? 'high' : 'medium',
        email: item.email,
        tags: item.tags,
        vote_count: item.votes,
        is_public: makePublic,
        user_agent: 'feedbacks-importer/1.0',
        metadata: {
          source: 'import',
          imported_from: source,
          ...(item.votes > 0 ? { imported_votes: item.votes } : {}),
          ...(safeExternalUrl ? { external_url: safeExternalUrl } : {}),
          ...(item.title ? { imported_title: item.title } : {}),
        },
        created_at: item.createdAt || nowIso,
      }
    })

    const { data: inserted, error: insertError } = await result.admin
      .from('feedback')
      .insert(insertRows)
      .select('id, message, type, status, vote_count')

    if (insertError) {
      return NextResponse.json({ error: 'Failed to save imported feedbacks.' }, { status: 500 })
    }

    if (inserted && inserted.length > 0) {
      await incrementFeedbackUsage(result.user.id, inserted.length)
    }

    let signalsCreated = 0
    if (createSignals && inserted && inserted.length > 0) {
      const signalPairs = itemsToInsert
        .map((item, idx) => ({ item, feedbackId: inserted[idx]?.id }))
        .filter((pair): pair is { item: NormalizedImportItem; feedbackId: string } => Boolean(pair.feedbackId && pair.item.votes >= 1))
        .slice(0, 25)

      if (signalPairs.length > 0) {
        const topSignals = signalPairs.map(({ item }, idx) => {
          const safeExternalUrl = sanitizeExternalHttpUrl(item.externalUrl)
          const rawTitle = (item.title || item.message.split('\n')[0] || '').trim()
          const safeTitle = (rawTitle.length >= 2 ? rawTitle : 'Imported signal').slice(0, 140)
          return {
            project_id: id,
            title: safeTitle,
            summary: item.message.slice(0, 320),
            category: item.type,
            status: item.status === 'closed' ? 'shipped' : item.status === 'planned' ? 'planned' : 'open',
            priority: item.type === 'bug' ? 'high' : 'medium',
            feedback_count: 1,
            vote_count: item.votes,
            total_mrr_cents: 0,
            impact_score: Math.min(9999, item.votes * (item.type === 'bug' ? 4 : 2.5)),
            keywords: item.tags.slice(0, 5),
            external_issue_provider: source === 'github' && safeExternalUrl ? 'github' : null,
            external_issue_url: source === 'github' ? safeExternalUrl : null,
            updated_at: new Date(Date.now() + idx).toISOString(),
          }
        })

        const { data: sigRows } = await result.admin
          .from('feedback_signals')
          .insert(topSignals)
          .select('id')

        if (sigRows && sigRows.length > 0) {
          signalsCreated = sigRows.length
          await Promise.all(
            sigRows.map((sig, idx) => {
              const feedbackId = signalPairs[idx]?.feedbackId
              if (!feedbackId) return Promise.resolve()
              return result.admin
                .from('feedback')
                .update({ signal_id: sig.id })
                .eq('id', feedbackId)
                .eq('project_id', id)
            }),
          )
        }
      }
    }

    return NextResponse.json({
      dryRun: false,
      importedCount: inserted?.length || 0,
      duplicatesSkipped: duplicateCount,
      signalsCreated,
      warnings,
    }, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'Import failed. Please check the file format and try again.' }, { status: 500 })
  }
}
