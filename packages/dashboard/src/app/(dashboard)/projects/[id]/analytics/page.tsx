import { redirect } from 'next/navigation'

export default async function ProjectAnalyticsRedirectPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  redirect(`/analytics?projectId=${encodeURIComponent(id)}`)
}
