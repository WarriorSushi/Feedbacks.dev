'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { PRO_ACTIVATED_EVENT } from '@/lib/pro-activation'

const ProActivationCelebration = dynamic(
  () => import('@/components/pro-activation-celebration').then((mod) => mod.ProActivationCelebration),
  { ssr: false },
)

interface ProActivationCelebrationHostProps {
  userId: string
  active: boolean
  activationKey: string | null
}

/**
 * Keeps `motion/react` out of the initial JS bundle for Free users.
 * Only loads the celebration component when Pro is active or a live upgrade event fires.
 */
export function ProActivationCelebrationHost({
  userId,
  active,
  activationKey,
}: ProActivationCelebrationHostProps) {
  const [shouldLoad, setShouldLoad] = React.useState(active)

  React.useEffect(() => {
    if (active) {
      setShouldLoad(true)
      return
    }
    const handleActivated = () => setShouldLoad(true)
    window.addEventListener(PRO_ACTIVATED_EVENT, handleActivated)
    return () => window.removeEventListener(PRO_ACTIVATED_EVENT, handleActivated)
  }, [active])

  if (!shouldLoad) return null

  return (
    <ProActivationCelebration
      userId={userId}
      active={active}
      activationKey={activationKey}
    />
  )
}
