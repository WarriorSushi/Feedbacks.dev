import { NextRequest, NextResponse } from 'next/server'
import { getAuthedUserAndProject } from '@/lib/api-auth'
import { readJsonBody } from '@/lib/api-request'
import { checkRateLimit } from '@/lib/rate-limit'
import { MCP_TOOLS, executeMcpTool } from '@/lib/remote-mcp'
import { PROJECT_API_SCOPES, type ProjectApiScope } from '@feedbacks/shared'

type RouteParams = { params: Promise<{ id: string }> }

type TestBody = {
  tool?: string
  arguments?: Record<string, unknown>
  api_key_id?: string | null
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const result = await getAuthedUserAndProject(id)
    if ('error' in result) return result.error

    if (result.project.plan_frozen_at) {
      return NextResponse.json(
        { error: 'This project is frozen on the Free plan. Upgrade to Pro to run MCP tools.' },
        { status: 403 },
      )
    }

    const rate = await checkRateLimit(request, 'mcp-playground', 30, 1, `${result.user.id}:${result.project.id}`)
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many Playground requests. Please wait a minute.' },
        { status: 429, headers: { 'Retry-After': '60' } },
      )
    }

    const bodyResult = await readJsonBody<TestBody>(request)
    if (!bodyResult.ok) return bodyResult.response

    const toolName = bodyResult.data.tool?.trim()
    if (!toolName || !MCP_TOOLS.some((t) => t.name === toolName)) {
      return NextResponse.json({ error: 'Unknown MCP tool name' }, { status: 400 })
    }

    const rawArgs = bodyResult.data.arguments
    if (rawArgs !== undefined && (typeof rawArgs !== 'object' || rawArgs === null || Array.isArray(rawArgs))) {
      return NextResponse.json({ error: 'Tool arguments must be a JSON object' }, { status: 400 })
    }

    let apiKeyId: string | null = null
    let keyName = 'Dashboard Playground (Full)'
    let scopes: ProjectApiScope[] = [...PROJECT_API_SCOPES]
    let rateLimitPerMin = 120

    if (bodyResult.data.api_key_id && bodyResult.data.api_key_id !== 'playground-full') {
      const { data: keyRow } = await result.admin
        .from('project_api_keys')
        .select('id, name, scopes, rate_limit_per_min, revoked_at, expires_at')
        .eq('id', bodyResult.data.api_key_id)
        .eq('project_id', result.project.id)
        .maybeSingle()

      if (!keyRow || keyRow.revoked_at || (keyRow.expires_at && new Date(keyRow.expires_at).getTime() <= Date.now())) {
        return NextResponse.json({ error: 'Selected API key is revoked, expired, or not found.' }, { status: 400 })
      }
      apiKeyId = keyRow.id
      keyName = `${keyRow.name} (Playground)`
      scopes = (keyRow.scopes || []) as ProjectApiScope[]
      rateLimitPerMin = typeof keyRow.rate_limit_per_min === 'number' ? keyRow.rate_limit_per_min : 60
    }

    const startedAt = Date.now()
    const toolResult = await executeMcpTool(
      {
        project: result.project,
        apiKeyId,
        keyName,
        scopes,
        rateLimitPerMin,
      },
      toolName,
      rawArgs || {},
    )

    return NextResponse.json({
      tool: toolName,
      key_name: keyName,
      scopes,
      duration_ms: Date.now() - startedAt,
      isError: Boolean(toolResult.isError),
      result: toolResult.content[0]?.text ? JSON.parse(toolResult.content[0].text) : toolResult,
    })
  } catch {
    return NextResponse.json({ error: 'Failed to execute MCP tool' }, { status: 500 })
  }
}
