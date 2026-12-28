import * as React from 'react'

/**
 * Full-bleed TypeSafe-inspired editorial architectural artwork for the /auth
 * showcase pane: luminous lapis-to-flamingo atmospheric horizon, Bayer-style
 * halftone dither bands, sculptural glass-and-ink signal monoliths, orbital
 * telemetry rings, and precision Swiss registration marks.
 */
export function AuthShowcaseArt() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* 1. Luminous TypeSafe atmospheric sky-to-obsidian base wash */}
      <div
        className="absolute inset-0"
        style={{
          background: [
            'radial-gradient(ellipse 90% 62% at 54% 28%, rgba(243, 134, 161, 0.72) 0%, rgba(243, 134, 161, 0.24) 36%, transparent 68%)',
            'radial-gradient(ellipse 85% 58% at 22% 16%, rgba(52, 107, 203, 0.88) 0%, rgba(36, 74, 158, 0.42) 44%, transparent 74%)',
            'radial-gradient(ellipse 68% 46% at 84% 12%, rgba(139, 110, 205, 0.55) 0%, transparent 64%)',
            'radial-gradient(ellipse 70% 42% at 52% 48%, rgba(254, 244, 236, 0.34) 0%, transparent 58%)',
            'linear-gradient(180deg, #162447 0%, #233B76 24%, #423354 48%, #16151C 72%, #0B0C10 100%)',
          ].join(', '),
        }}
      />

      {/* 2. Monumental editorial vector artwork */}
      <svg
        viewBox="0 0 800 1000"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
        fill="none"
      >
        <defs>
          {/* Radiant solar-signal orb gradient */}
          <radialGradient id="auth-sun-core" cx="50%" cy="46%" r="50%">
            <stop offset="0%" stopColor="#FFF7F2" stopOpacity="0.98" />
            <stop offset="32%" stopColor="#FAD2DC" stopOpacity="0.9" />
            <stop offset="68%" stopColor="#F386A1" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#346BCB" stopOpacity="0" />
          </radialGradient>

          {/* Architectural glass & obsidian monolith fills */}
          <linearGradient id="auth-mono-left" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1B2848" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#121622" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#090A0E" stopOpacity="0.98" />
          </linearGradient>
          <linearGradient id="auth-mono-right" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F386A1" stopOpacity="0.46" />
            <stop offset="35%" stopColor="#346BCB" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#0D0F16" stopOpacity="0.94" />
          </linearGradient>
          <linearGradient id="auth-mono-top" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF6F0" stopOpacity="0.88" />
            <stop offset="55%" stopColor="#F386A1" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#346BCB" stopOpacity="0.58" />
          </linearGradient>
          <linearGradient id="auth-beam" x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stopColor="#FFF8F3" stopOpacity="0.55" />
            <stop offset="45%" stopColor="#F386A1" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#346BCB" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="auth-horizon-plane" x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stopColor="#F386A1" stopOpacity="0.36" />
            <stop offset="28%" stopColor="#263B70" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#0B0C10" stopOpacity="0.96" />
          </linearGradient>
          <linearGradient id="auth-prism-glass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
            <stop offset="50%" stopColor="#F386A1" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#346BCB" stopOpacity="0.32" />
          </linearGradient>

          {/* Tactile TypeSafe halftone dot pattern */}
          <pattern id="auth-dither-dots" width="10" height="10" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.05" fill="#FFF8F3" fillOpacity="0.22" />
            <circle cx="7" cy="7" r="0.85" fill="#F386A1" fillOpacity="0.26" />
          </pattern>

          {/* Fine architectural blueprint grid */}
          <pattern id="auth-arch-grid" width="64" height="64" patternUnits="userSpaceOnUse">
            <path d="M 64 0 L 0 0 0 64" stroke="#FFFFFF" strokeOpacity="0.065" strokeWidth="1" />
          </pattern>

          {/* Subtle print grain */}
          <filter id="auth-grain" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.78" numOctaves="2" stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>

        {/* Architectural grid backdrop */}
        <rect width="800" height="1000" fill="url(#auth-arch-grid)" />

        {/* Luminous refracted sky light shafts */}
        <polygon points="415,40 615,580 215,580" fill="url(#auth-beam)" opacity="0.55" />
        <polygon points="415,85 520,560 310,560" fill="url(#auth-beam)" opacity="0.7" />

        {/* Orbital telemetry rings & Swiss precision compass ticks */}
        <g transform="translate(415 320)">
          <circle r="272" stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="1" strokeDasharray="3 7" />
          <circle r="218" stroke="#F386A1" strokeOpacity="0.32" strokeWidth="1" />
          <circle r="168" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1" strokeDasharray="1 5" />
          <circle r="118" fill="url(#auth-sun-core)" />
          {/* Crisp radial degree ticks */}
          {Array.from({ length: 24 }, (_, idx) => {
            const angle = (idx * 15 * Math.PI) / 180
            const r1 = idx % 3 === 0 ? 206 : 213
            const r2 = 224
            return (
              <line
                key={idx}
                x1={Math.cos(angle) * r1}
                y1={Math.sin(angle) * r1}
                x2={Math.cos(angle) * r2}
                y2={Math.sin(angle) * r2}
                stroke="#FFF7F2"
                strokeOpacity={idx % 3 === 0 ? 0.55 : 0.25}
                strokeWidth="1"
              />
            )
          })}
          {/* Sweeping elliptical signal orbit */}
          <ellipse
            rx="315"
            ry="88"
            transform="rotate(-17)"
            stroke="#FFF7F2"
            strokeOpacity="0.34"
            strokeWidth="1.2"
          />
          <ellipse
            rx="286"
            ry="64"
            transform="rotate(14)"
            stroke="#F386A1"
            strokeOpacity="0.45"
            strokeWidth="1"
            strokeDasharray="6 6"
          />
          {/* Orbit signal nodes */}
          <circle cx="-260" cy="84" r="5" fill="#F386A1" stroke="#FFF7F2" strokeWidth="1.5" />
          <circle cx="258" cy="-76" r="4.5" fill="#346BCB" stroke="#FFF7F2" strokeWidth="1.5" />
          <circle cx="152" cy="146" r="4" fill="#03AA5C" stroke="#FFF7F2" strokeWidth="1.5" />
        </g>

        {/* Perspective architectural horizon plane */}
        <g>
          <polygon points="0,545 800,545 800,1000 0,1000" fill="url(#auth-horizon-plane)" />
          <line x1="0" y1="545" x2="800" y2="545" stroke="#FFF7F2" strokeOpacity="0.45" strokeWidth="1.2" />
          {/* Perspective receding grid lines */}
          {[-420, -280, -160, -70, 0, 70, 160, 280, 420].map((offset, idx) => (
            <line
              key={idx}
              x1={415 + offset * 0.45}
              y1="545"
              x2={415 + offset * 2.1}
              y2="980"
              stroke="#FFF7F2"
              strokeOpacity="0.14"
              strokeWidth="1"
            />
          ))}
          {[566, 595, 634, 686, 756, 845].map((y, idx) => (
            <line
              key={y}
              x1="0"
              y1={y}
              x2="800"
              y2={y}
              stroke="#F386A1"
              strokeOpacity={0.28 - idx * 0.035}
              strokeWidth="1"
            />
          ))}
        </g>

        {/* Sculptural Isometric Brutalist Signal Monoliths */}
        {/* Left Tower */}
        <g>
          <polygon points="175,365 255,330 255,610 175,645" fill="url(#auth-mono-left)" stroke="#FFF7F2" strokeOpacity="0.24" strokeWidth="1" />
          <polygon points="255,330 315,358 315,638 255,610" fill="url(#auth-mono-right)" stroke="#FFF7F2" strokeOpacity="0.22" strokeWidth="1" />
          <polygon points="175,365 235,337 315,358 255,386" fill="url(#auth-mono-top)" stroke="#FFF7F2" strokeOpacity="0.5" strokeWidth="1" />
          {/* Crisp window slits */}
          {[400, 430, 460, 490].map((y) => (
            <line key={y} x1="194" y1={y} x2="236" y2={y - 18} stroke="#F386A1" strokeOpacity="0.65" strokeWidth="2.5" />
          ))}
        </g>

        {/* Central Hero Monolith + Floating Glass Signal Prism */}
        <g>
          {/* Base architectural pedestal */}
          <polygon points="315,300 415,255 415,620 315,665" fill="url(#auth-mono-left)" stroke="#FFF7F2" strokeOpacity="0.34" strokeWidth="1.2" />
          <polygon points="415,255 510,298 510,663 415,620" fill="url(#auth-mono-right)" stroke="#FFF7F2" strokeOpacity="0.3" strokeWidth="1.2" />
          <polygon points="315,300 415,255 510,298 415,343" fill="url(#auth-mono-top)" stroke="#FFF7F2" strokeOpacity="0.72" strokeWidth="1.2" />
          {/* Embedded glowing telemetry waveform etched on center monolith */}
          <path
            d="M 332 425 L 352 416 L 364 388 L 378 430 L 392 396 L 404 405"
            stroke="#F386A1"
            strokeWidth="2.5"
            strokeLinecap="square"
            strokeLinejoin="miter"
          />
          <path
            d="M 430 402 L 452 412 L 466 392 L 480 426 L 494 416"
            stroke="#FFF7F2"
            strokeOpacity="0.85"
            strokeWidth="2"
            strokeLinecap="square"
          />
          {/* Floating translucent glass signal prism hovering above center monolith */}
          <g transform="translate(0 -16)">
            <polygon points="355,215 415,162 475,215 415,246" fill="url(#auth-prism-glass)" stroke="#FFF7F2" strokeOpacity="0.82" strokeWidth="1.3" />
            <polygon points="355,215 415,246 415,162" fill="#FFF7F2" fillOpacity="0.22" />
            <polygon points="475,215 415,246 415,162" fill="#F386A1" fillOpacity="0.35" />
            <line x1="415" y1="162" x2="415" y2="246" stroke="#FFF7F2" strokeOpacity="0.8" strokeWidth="1.2" />
            {/* Vertical light tether */}
            <line x1="415" y1="246" x2="415" y2="305" stroke="#FFF7F2" strokeOpacity="0.55" strokeWidth="1" strokeDasharray="3 4" />
          </g>
        </g>

        {/* Right Stepped Tower */}
        <g>
          <polygon points="528,392 602,360 602,608 528,640" fill="url(#auth-mono-left)" stroke="#FFF7F2" strokeOpacity="0.24" strokeWidth="1" />
          <polygon points="602,360 662,386 662,634 602,608" fill="url(#auth-mono-right)" stroke="#FFF7F2" strokeOpacity="0.2" strokeWidth="1" />
          <polygon points="528,392 602,360 662,386 588,418" fill="url(#auth-mono-top)" stroke="#FFF7F2" strokeOpacity="0.45" strokeWidth="1" />
          {/* Signal bars on right face */}
          <rect x="615" y="424" width="32" height="5" fill="#FFF7F2" fillOpacity="0.72" transform="skewY(23)" />
          <rect x="615" y="440" width="22" height="5" fill="#F386A1" fillOpacity="0.85" transform="skewY(23)" />
          <rect x="615" y="456" width="28" height="5" fill="#346BCB" fillOpacity="0.9" transform="skewY(23)" />
        </g>

        {/* Connecting signal trajectory arcs across towers */}
        <path
          d="M 235 337 Q 325 235 415 202 T 602 360"
          stroke="#FFF7F2"
          strokeOpacity="0.6"
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />
        <circle cx="235" cy="337" r="3.5" fill="#FFF7F2" />
        <circle cx="602" cy="360" r="3.5" fill="#F386A1" />

        {/* TypeSafe tactile halftone dither overlay band */}
        <rect x="0" y="0" width="800" height="620" fill="url(#auth-dither-dots)" opacity="0.55" />

        {/* Subtle analog print noise */}
        <rect width="800" height="1000" filter="url(#auth-grain)" opacity="0.06" />
      </svg>

      {/* 3. Smooth bottom vignette so bottom-anchored carousel reads with effortless contrast */}
      <div
        className="absolute inset-x-0 bottom-0 h-[52%]"
        style={{
          background:
            'linear-gradient(180deg, rgba(11,12,16,0) 0%, rgba(11,12,16,0.58) 46%, rgba(11,12,16,0.92) 82%, rgba(11,12,16,0.98) 100%)',
        }}
      />

      {/* 4. Architectural corner registration marks & top-right technical plate */}
      <div className="absolute right-6 top-6 z-20 hidden items-center gap-2 border border-white/20 bg-black/50 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-white/85 backdrop-blur-md lg:inline-flex xl:right-8 xl:top-8">
        <span className="h-1.5 w-1.5 bg-flamingo" />
        <span>FIG. 01 // SIGNAL ENGINE</span>
      </div>
    </div>
  )
}
