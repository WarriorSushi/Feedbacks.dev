import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FeedbacksMascot } from '@/components/feedbacks-mascot'

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl items-center px-4 py-12">
      <div className="w-full border border-border bg-card p-8 text-center shadow-[var(--shadow-card)]">
        <div className="mx-auto flex justify-center">
          <FeedbacksMascot mood="thinking" interactive size={96} label="Thinking mascot" />
        </div>
        <p className="mt-4 font-pixel text-xs uppercase tracking-[0.1em] text-flamingo">404 · THINKING...</p>
        <h1 className="mt-2 font-display text-2xl font-medium tracking-[-0.03em] text-foreground">
          Nothing lives at this address
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
          The item may have moved, been deleted, or belong to a different project. Your existing data is unaffected.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link href="/dashboard">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Return to dashboard
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/">Go to homepage</Link>
          </Button>
        </div>
      </div>
    </main>
  )
}
