import Link from 'next/link'
import type { Metadata } from 'next'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { BrandWordmark } from '@/components/brand-wordmark'
import { publicEnv } from '@/lib/public-env'
import { BoardDirectorySurface } from './board-directory-surface'

export const metadata: Metadata = {
  title: 'Public Product Boards',
  description: 'Browse public boards from teams that collect feedback in private and share priorities in public.',
  alternates: { canonical: '/boards' },
  openGraph: {
    type: 'website',
    url: '/boards',
    title: 'Public Product Boards',
    description: 'Browse public boards from teams that collect feedback in private and share priorities in public.',
    siteName: 'feedbacks.dev',
  },
}

// Directory membership and activity change continuously after deployment.
export const dynamic = 'force-dynamic'

export default async function BoardsPage({
  searchParams,
}: {
  searchParams?: Promise<{ sort?: string; category?: string; q?: string }>
}) {
  const params = await searchParams
  const authHref = `${publicEnv.NEXT_PUBLIC_APP_ORIGIN}/auth`

  return (
    <div className="board-directory-shell min-h-screen bg-background text-foreground">
      <header className="landing-header sticky top-0 z-40">
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="font-bold transition-opacity active:opacity-70">
            <BrandWordmark className="text-base" priority />
          </Link>
          <div className="flex items-center gap-2">
            <Link href={authHref}>
              <Button variant="ghost" size="sm" className="hidden sm:inline-flex">
                Sign in
              </Button>
            </Link>
            <Link href={authHref}>
              <Button size="sm" className="font-mono text-xs uppercase tracking-[0.06em]">
                Create board
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <BoardDirectorySurface sort={params?.sort} category={params?.category} query={params?.q} />
    </div>
  )
}
