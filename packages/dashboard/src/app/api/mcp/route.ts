import { NextRequest, NextResponse } from 'next/server'
import { authenticateApiKey } from '@/lib/api-auth'
import { checkRateLimit } from '@/lib/rate-limit'
import { readJsonBody } from '@/lib/api-request'
import {
  MCP_PROMPTS,
  MCP_PROTOCOL_VERSION,
  MCP_RESOURCES,
  MCP_SERVER_INFO,
  executeMcpTool,
  getAuthorizedTools,
  getMcpPromptContent,
  readMcpResource,
} from '@/lib/remote-mcp'
import { publicEnv } from '@/lib/public-env'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key, Mcp-Session-Id, MCP-Protocol-Version',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id, MCP-Protocol-Version',
}

type JsonRpcRequest = {
  jsonrpc?: string
  id?: string | number | null
  method?: string
  params?: Record<string, unknown>
}

function rpcResult(id: string | number | null | undefined, result: unknown) {
  return NextResponse.json(
    { jsonrpc: '2.0', id: id ?? null, result },
    { status: 200, headers: { ...CORS_HEADERS, 'MCP-Protocol-Version': MCP_PROTOCOL_VERSION } },
  )
}

function rpcError(id: string | number | null | undefined, code: number, message: string, httpStatus = 200) {
  return NextResponse.json(
    { jsonrpc: '2.0', id: id ?? null, error: { code, message } },
    { status: httpStatus, headers: { ...CORS_HEADERS, 'MCP-Protocol-Version': MCP_PROTOCOL_VERSION } },
  )
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS })
}

/**
 * Discovery / health endpoint so clients and humans inspecting /api/mcp
 * immediately see how to connect over Streamable HTTP.
 */
export async function GET() {
  return NextResponse.json(
    {
      name: MCP_SERVER_INFO.name,
      version: MCP_SERVER_INFO.version,
      protocolVersion: MCP_PROTOCOL_VERSION,
      transport: 'streamable-http',
      endpoint: `${publicEnv.NEXT_PUBLIC_APP_ORIGIN}/api/mcp`,
      authentication: {
        headers: ['Authorization: Bearer fb_live_...', 'X-API-Key: fb_live_...'],
        scopedKeys: true,
      },
      capabilities: {
        tools: true,
        resources: true,
        prompts: true,
      },
    },
    { status: 200, headers: CORS_HEADERS },
  )
}

export async function POST(request: NextRequest) {
  try {
    const auth = await authenticateApiKey(request, 'any')
    if (!auth) {
      return rpcError(null, -32001, 'Unauthorized. Provide a valid project API key via Authorization: Bearer fb_live_... or X-API-Key header.', 401)
    }

    const rate = await checkRateLimit(
      request,
      `mcp-key-${auth.apiKeyId}`,
      auth.rateLimitPerMin,
      1,
      auth.project.id,
    )
    if (!rate.allowed) {
      return NextResponse.json(
        { jsonrpc: '2.0', id: null, error: { code: -32029, message: 'Rate limit exceeded for this MCP API key.' } },
        { status: 429, headers: { ...CORS_HEADERS, 'Retry-After': '60' } },
      )
    }

    const bodyResult = await readJsonBody<JsonRpcRequest>(request)
    if (!bodyResult.ok) {
      return rpcError(null, -32700, 'Invalid JSON-RPC payload', 400)
    }

    const payload = bodyResult.data
    const method = payload.method
    const id = payload.id
    const params = payload.params || {}

    if (payload.jsonrpc !== '2.0' || !method) {
      return rpcError(id, -32600, 'Invalid JSON-RPC 2.0 request', 400)
    }

    // Notifications do not expect an RPC result body
    if (method.startsWith('notifications/')) {
      return new NextResponse(null, { status: 202, headers: CORS_HEADERS })
    }

    switch (method) {
      case 'initialize': {
        return rpcResult(id, {
          protocolVersion: MCP_PROTOCOL_VERSION,
          serverInfo: MCP_SERVER_INFO,
          capabilities: {
            tools: { listChanged: false },
            resources: { subscribe: false, listChanged: false },
            prompts: { listChanged: false },
          },
          instructions: `Connected to feedbacks.dev project "${auth.project.name}" using key "${auth.keyName}". Authorized scopes: ${auth.scopes.join(', ')}.`,
        })
      }

      case 'ping': {
        return rpcResult(id, { ok: true, project: auth.project.name, key: auth.keyName })
      }

      case 'tools/list': {
        const tools = getAuthorizedTools(auth.scopes).map((t) => ({
          name: t.name,
          description: t.description,
          inputSchema: t.inputSchema,
        }))
        return rpcResult(id, { tools })
      }

      case 'tools/call': {
        const toolName = typeof params.name === 'string' ? params.name : ''
        const toolArgs = params.arguments && typeof params.arguments === 'object'
          ? (params.arguments as Record<string, unknown>)
          : {}
        if (!toolName) {
          return rpcError(id, -32602, 'tools/call requires a tool name')
        }
        const toolResult = await executeMcpTool(auth, toolName, toolArgs)
        return rpcResult(id, toolResult)
      }

      case 'resources/list': {
        return rpcResult(id, { resources: MCP_RESOURCES })
      }

      case 'resources/read': {
        const uri = typeof params.uri === 'string' ? params.uri : ''
        if (!uri) return rpcError(id, -32602, 'resources/read requires uri')
        try {
          const resource = await readMcpResource(auth, uri)
          return rpcResult(id, { contents: [resource] })
        } catch (err) {
          return rpcError(id, -32602, err instanceof Error ? err.message : 'Failed to read resource')
        }
      }

      case 'prompts/list': {
        return rpcResult(id, { prompts: MCP_PROMPTS })
      }

      case 'prompts/get': {
        const name = typeof params.name === 'string' ? params.name : ''
        const promptArgs = params.arguments && typeof params.arguments === 'object'
          ? (params.arguments as Record<string, string>)
          : {}
        try {
          const prompt = getMcpPromptContent(name, promptArgs)
          return rpcResult(id, prompt)
        } catch (err) {
          return rpcError(id, -32602, err instanceof Error ? err.message : 'Unknown prompt')
        }
      }

      default:
        return rpcError(id, -32601, `Method not found: ${method}`)
    }
  } catch {
    return rpcError(null, -32603, 'Internal MCP server error', 500)
  }
}
