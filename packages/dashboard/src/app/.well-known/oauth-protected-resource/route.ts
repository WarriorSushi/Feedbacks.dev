import { NextResponse } from 'next/server'
import { publicEnv } from '@/lib/public-env'
import { PROJECT_API_SCOPES } from '@feedbacks/shared'

export async function GET() {
  const appOrigin = publicEnv.NEXT_PUBLIC_APP_ORIGIN
  return NextResponse.json({
    resource: `${appOrigin}/api/mcp`,
    authorization_servers: [appOrigin],
    bearer_methods_supported: ['header'],
    scopes_supported: [...PROJECT_API_SCOPES],
    resource_documentation: 'https://www.feedbacks.dev/docs/api/mcp',
  })
}
