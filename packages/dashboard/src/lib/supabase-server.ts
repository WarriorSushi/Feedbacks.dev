import { cache } from 'react'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

export async function createServerSupabase() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Ignore this in Server Components.
          }
        },
      },
    }
  )
}

/**
 * Request-memoized authenticated user lookup for Server Components so layouts
 * and nested pages never pay for duplicate Supabase Auth round-trips.
 */
export const getRequestUser = cache(async () => {
  const supabase = await createServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user
})

/**
 * Request-memoized list of the current user's projects so dashboard layout
 * and nested pages share a single database round-trip per request.
 */
export const getOwnedProjects = cache(async (userId: string) => {
  const supabase = await createServerSupabase()
  const { data } = await supabase
    .from('projects')
    .select('id, name, domain, settings, created_at, plan_frozen_at')
    .eq('owner_user_id', userId)
    .order('created_at', { ascending: false })
  return (
    (data as Array<{
      id: string
      name: string
      domain: string | null
      created_at: string
      plan_frozen_at: string | null
      settings: { icon?: string; widget_config?: { templateId?: string } } | null
    }> | null) || []
  )
})

export async function createAdminSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        detectSessionInUrl: false,
        persistSession: false,
      },
    }
  )
}
