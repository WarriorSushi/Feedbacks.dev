import type { AuthenticatedApiKeyContext } from '@/lib/api-auth'

export async function readMcpResourceWithExecutor(
  ctx: AuthenticatedApiKeyContext,
  uri: string,
  executor: (
    ctx: AuthenticatedApiKeyContext,
    toolName: string,
    rawArgs?: Record<string, unknown>,
  ) => Promise<{ content: Array<{ type: 'text'; text: string }>; isError?: boolean }>,
): Promise<{ uri: string; mimeType: string; text: string }> {
  const toolMap: Record<string, string> = {
    'feedbacks://project/overview': 'get_project_overview',
    'feedbacks://signals/top': 'list_top_signals',
    'feedbacks://roadmap/public': 'get_public_roadmap',
    'feedbacks://releases/recent': 'get_recent_releases',
  }
  const mappedTool = toolMap[uri]
  if (!mappedTool) {
    throw new Error(`Unknown resource URI: ${uri}`)
  }
  const res = await executor(ctx, mappedTool, {})
  if (res.isError) {
    let message = `Access denied or failed to read resource: ${uri}`
    try {
      const parsed = JSON.parse(res.content[0]?.text || '{}') as { error?: string }
      if (parsed.error) message = parsed.error
    } catch { /* use default */ }
    throw new Error(message)
  }
  return {
    uri,
    mimeType: 'application/json',
    text: res.content[0]?.text || '{}',
  }
}
