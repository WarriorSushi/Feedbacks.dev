import { after, NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase, createServerSupabase } from '@/lib/supabase-server'
import { readJsonBody } from '@/lib/api-request'
import { notifyPublicBoardSubscribersOfStatusChange } from '@/lib/notifications'

type RouteParams = { params: Promise<{ id: string }> }

const ALLOWED_STATUSES = new Set(['new', 'reviewed', 'planned', 'in_progress', 'closed'])

async function getAuthedProject(projectId: string) {
  const supabase = await createServerSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }

  const admin = await createAdminSupabase()
  const { data: project, error } = await admin
    .from('projects')
    .select('id, name, owner_user_id')
    .eq('id', projectId)
    .eq('owner_user_id', user.id)
    .single()

  if (error || !project) {
    return { error: NextResponse.json({ error: 'Project not found' }, { status: 404 }) }
  }

  return { admin, project, user }
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const auth = await getAuthedProject(id)
    if ('error' in auth) return auth.error
    const { admin, project } = auth

    const { data: rows, error } = await admin
      .from('feedback')
      .select('id, message, type, status, priority, vote_count, email, is_public, created_at, updated_at')
      .eq('project_id', project.id)
      .eq('is_archived', false)
      .order('vote_count', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(200)

    if (error) {
      return NextResponse.json({ error: 'Failed to load public board posts.' }, { status: 500 })
    }

    const allRows = (rows || []) as Array<{
      id: string
      message: string
      type: string
      status: string
      priority: string | null
      vote_count: number | null
      email: string | null
      is_public: boolean
      created_at: string
      updated_at: string
    }>

    const publicPosts = allRows.filter((row) => row.is_public)
    const privateCandidates = allRows
      .filter((row) => !row.is_public)
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .slice(0, 25)

    const publicIds = publicPosts.map((row) => row.id)
    const repliesByFeedback: Record<string, Array<{ id: string; content: string; created_at: string }>> = {}

    if (publicIds.length > 0) {
      const { data: notes } = await admin
        .from('feedback_notes')
        .select('id, feedback_id, content, created_at')
        .in('feedback_id', publicIds)
        .eq('is_public', true)
        .order('created_at', { ascending: true })

      for (const note of notes || []) {
        const list = repliesByFeedback[note.feedback_id] || []
        list.push({ id: note.id, content: note.content, created_at: note.created_at })
        repliesByFeedback[note.feedback_id] = list
      }
    }

    const posts = publicPosts.map((row) => ({
      ...row,
      vote_count: row.vote_count || 0,
      replies: repliesByFeedback[row.id] || [],
    }))

    const totalReplies = Object.values(repliesByFeedback).reduce((sum, list) => sum + list.length, 0)
    const totalVotes = posts.reduce((sum, row) => sum + row.vote_count, 0)

    return NextResponse.json({
      posts,
      privateCandidates: privateCandidates.map((row) => ({
        ...row,
        vote_count: row.vote_count || 0,
      })),
      stats: {
        totalPosts: posts.length,
        totalVotes,
        totalReplies,
        plannedCount: posts.filter((p) => p.status === 'planned').length,
        inProgressCount: posts.filter((p) => p.status === 'in_progress').length,
        shippedCount: posts.filter((p) => p.status === 'closed').length,
      },
    })
  } catch {
    return NextResponse.json({ error: 'Failed to load public board posts.' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const auth = await getAuthedProject(id)
    if ('error' in auth) return auth.error
    const { admin, project, user } = auth

    const bodyResult = await readJsonBody(request)
    if (!bodyResult.ok) return bodyResult.response

    const body = bodyResult.data as {
      feedback_id?: string
      action?: 'status' | 'visibility' | 'reply'
      status?: string
      is_public?: boolean
      reply?: string
    }

    if (!body.feedback_id || !body.action) {
      return NextResponse.json({ error: 'feedback_id and action are required.' }, { status: 400 })
    }

    const { data: item } = await admin
      .from('feedback')
      .select('id, message, status, is_public')
      .eq('id', body.feedback_id)
      .eq('project_id', project.id)
      .maybeSingle()

    if (!item) {
      return NextResponse.json({ error: 'Feedbacks item not found in this project.' }, { status: 404 })
    }

    const now = new Date().toISOString()

    if (body.action === 'status') {
      if (!body.status || !ALLOWED_STATUSES.has(body.status)) {
        return NextResponse.json({ error: 'Choose a valid status.' }, { status: 400 })
      }
      const { error } = await admin
        .from('feedback')
        .update({
          status: body.status,
          resolved_at: body.status === 'closed' ? now : null,
          updated_at: now,
        })
        .eq('id', item.id)
        .eq('project_id', project.id)

      if (error) {
        return NextResponse.json({ error: 'Could not update status.' }, { status: 500 })
      }

      if (item.is_public && item.status !== body.status) {
        const { data: board } = await admin
          .from('public_board_settings')
          .select('id, slug, title, display_name, enabled')
          .eq('project_id', project.id)
          .maybeSingle()

        if (board?.enabled && board.slug) {
          after(() =>
            notifyPublicBoardSubscribersOfStatusChange({
              board: {
                id: board.id,
                slug: board.slug,
                title: board.title,
                display_name: board.display_name,
              },
              feedback: { id: item.id, message: item.message, status: body.status! },
              oldStatus: item.status,
              newStatus: body.status!,
              actorUserId: user.id,
            }),
          )
        }
      }

      return NextResponse.json({ success: true, status: body.status })
    }

    if (body.action === 'visibility') {
      const nextPublic = Boolean(body.is_public)
      const { error } = await admin
        .from('feedback')
        .update({ is_public: nextPublic, updated_at: now })
        .eq('id', item.id)
        .eq('project_id', project.id)

      if (error) {
        return NextResponse.json({ error: 'Could not update visibility.' }, { status: 500 })
      }
      return NextResponse.json({ success: true, is_public: nextPublic })
    }

    if (body.action === 'reply') {
      const content = typeof body.reply === 'string' ? body.reply.trim() : ''
      if (content.length < 1 || content.length > 2000) {
        return NextResponse.json({ error: 'Reply must be between 1 and 2,000 characters.' }, { status: 400 })
      }
      const { data: note, error } = await admin
        .from('feedback_notes')
        .insert({
          feedback_id: item.id,
          user_id: user.id,
          content,
          is_public: true,
        })
        .select('id, content, created_at')
        .single()

      if (error || !note) {
        return NextResponse.json({ error: 'Could not post official reply.' }, { status: 500 })
      }
      return NextResponse.json({ success: true, reply: note }, { status: 201 })
    }

    return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 })
  } catch {
    return NextResponse.json({ error: 'Failed to update public board post.' }, { status: 500 })
  }
}
