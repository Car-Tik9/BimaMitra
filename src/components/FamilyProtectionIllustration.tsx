type FamilyProtectionIllustrationProps = {
  alt: string
  className?: string
}

export function FamilyProtectionIllustration({ alt, className = '' }: FamilyProtectionIllustrationProps) {
  return (
    <div className={`relative ${className}`} role="img" aria-label={alt}>
      <div className="absolute inset-4 rounded-full bg-leaf/15 blur-2xl" aria-hidden />
      <svg viewBox="0 0 320 340" className="relative mx-auto h-auto w-full max-w-[17.5rem]" aria-hidden>
        <defs>
          <linearGradient id="protect-shield" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E8F7EF" />
            <stop offset="100%" stopColor="#C7EBDA" />
          </linearGradient>
          <linearGradient id="umbrella-canopy" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#12A66A" />
            <stop offset="100%" stopColor="#075C43" />
          </linearGradient>
        </defs>

        <path
          d="M160 18c48 20 88 24 118 30v98c0 72-48 120-118 136C90 266 42 218 42 146V48c30-6 70-10 118-30Z"
          fill="url(#protect-shield)"
          stroke="#075C43"
          strokeWidth="5"
          strokeLinejoin="round"
        />

        <path
          d="M78 118c28-46 84-62 132-48 22 6 40 20 52 36"
          fill="none"
          stroke="#075C43"
          strokeWidth="5"
          strokeLinecap="round"
          opacity="0.2"
        />

        <path
          d="M70 132c34-52 146-52 180 0-28 10-58 16-90 16s-62-6-90-16Z"
          fill="url(#umbrella-canopy)"
        />
        <path
          d="M70 132c30 8 60 12 90 12s60-4 90-12"
          fill="none"
          stroke="#0A6B4D"
          strokeWidth="3"
          opacity="0.35"
        />
        <path d="M160 84v64" stroke="#F28C00" strokeWidth="5" strokeLinecap="round" />
        <circle cx="160" cy="80" r="8" fill="#F28C00" />
        <path d="M70 132c18-4 34-18 42-34" fill="none" stroke="#E8F7EF" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
        <path d="M250 132c-18-4-34-18-42-34" fill="none" stroke="#E8F7EF" strokeWidth="3" strokeLinecap="round" opacity="0.55" />

        <ellipse cx="118" cy="214" rx="28" ry="10" fill="#075C43" opacity="0.08" />
        <ellipse cx="160" cy="230" rx="34" ry="11" fill="#075C43" opacity="0.08" />
        <ellipse cx="204" cy="214" rx="28" ry="10" fill="#075C43" opacity="0.08" />

        <circle cx="118" cy="168" r="16" fill="#075C43" />
        <path d="M96 220c6-28 16-40 22-40s16 12 22 40" fill="#0A6B4D" />
        <rect x="108" y="188" width="20" height="34" rx="8" fill="#12A66A" />

        <circle cx="204" cy="168" r="16" fill="#075C43" />
        <path d="M182 220c6-28 16-40 22-40s16 12 22 40" fill="#0A6B4D" />
        <rect x="194" y="188" width="20" height="34" rx="8" fill="#12A66A" />

        <circle cx="160" cy="186" r="13" fill="#F28C00" />
        <path d="M142 236c5-24 13-34 18-34s13 10 18 34" fill="#D97706" />
        <rect x="151" y="206" width="18" height="28" rx="7" fill="#F28C00" />

        <path
          d="M104 148c10-14 28-18 40-8"
          fill="none"
          stroke="#FFF9EE"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.55"
        />
        <path
          d="M176 148c10-14 28-18 40-8"
          fill="none"
          stroke="#FFF9EE"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.55"
        />
      </svg>
    </div>
  )
}
