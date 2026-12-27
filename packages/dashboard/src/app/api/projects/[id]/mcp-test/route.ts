import { NextRequest, NextResponse } from 'next/server'
import { getAuthedUserAndProject } from '@/lib/api-auth'
import { readJsonBody } from '@/lib/api-request'
import { MCP_TOOLS, executeMcpTool } from '@/lib/remote-mcp'
import { PROJECT_API_SCOPES } from '@feedbacks/shared'

type RouteParams = { params: Promise<{ id: string }> }

type TestBody = {
  tool?: string
  arguments?: Record<string, unknown>
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const result = await getAuthedUserAndProject(id)
    if ('error' in result) return result.error

    const bodyResult = await readJsonBody<TestBody>(request)
    if (!bodyResult.ok) return bodyResult.response

    const toolName = bodyResult.data.tool?.trim()
    if (!toolName || !MCP_TOOLS.some((t) => t.name === toolName)) {
      return NextResponse.json({ error: 'Unknown MCP tool name' }, { status: 400 })
    }

    const startedAt = Date.now()
    const toolResult = await executeMcpTool(
      {
        project: result.project,
        apiKeyId: '00000000-0000-0000-0000-000000000000',
        keyName: 'Dashboard Playground',
        scopes: [...PROJECT_API_SCOPES],
        rateLimitPerMin: 120,
      },
      toolName,
      bodyResult.data.arguments || {},
    )

    return NextResponse.json({
      tool: toolName,
      duration_ms: Date.now() - startedAt,
      isError: Boolean(toolResult.isError),
      result: toolResult.content[0]?.text ? JSON.parse(toolResult.content[0].text) : toolResult,
    })
  } catch {
    return NextResponse.json({ error: 'Failed to execute MCP tool' }, { status: 500 })
  }
}
