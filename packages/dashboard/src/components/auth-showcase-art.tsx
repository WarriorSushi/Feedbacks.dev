import * as React from 'react'
import Image from 'next/image'

/**
 * Full-bleed tactile architectural material photography for the /auth showcase
 * pane: fluted matte charcoal basalt, ribbed smoked glass with a restrained
 * warm flamingo bevel refraction, and honed dark slate under studio raking light.
 */
export function AuthShowcaseArt() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-[#121214] select-none"
    >
      <Image
        src="/images/auth-material-art.webp"
        alt=""
        fill
        priority
        sizes="(min-width: 1024px) 50vw, 100vw"
        className="object-cover object-center"
      />

      {/* Subtle upper edge fade so the Back to home button stays legible */}
      <div
        className="absolute inset-x-0 top-0 h-32"
        style={{
          background:
            'linear-gradient(180deg, rgba(12, 12, 14, 0.56) 0%, rgba(12, 12, 14, 0) 100%)',
        }}
      />

      {/* Gentle bottom grounding gradient preserving the tactile stone & glass above */}
      <div
        className="absolute inset-x-0 bottom-0 h-[46%]"
        style={{
          background:
            'linear-gradient(180deg, rgba(12, 12, 14, 0) 0%, rgba(12, 12, 14, 0.42) 55%, rgba(12, 12, 14, 0.78) 100%)',
        }}
      />
    </div>
  )
}
