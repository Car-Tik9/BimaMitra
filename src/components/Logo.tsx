import { brand } from '@/branding/config'
import { cn } from '@/lib/cn'

export type LogoVariant = 'icon' | 'compact' | 'horizontal' | 'mono'

type LogoProps = {
  className?: string
  variant?: LogoVariant
  /** Show wordmark next to the icon (compact layout in React, not the SVG file). */
  withWordmark?: boolean
  withTagline?: boolean
  title?: string
}

function Mark({ className, mono = false }: { className?: string; mono?: boolean }) {
  const primary = mono ? 'currentColor' : brand.colors.primary
  const light = mono ? 'currentColor' : brand.colors.lightIndigo
  const accent = mono ? 'currentColor' : brand.colors.amber
  const figure = mono ? brand.colors.white : brand.colors.primary

  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="16" fill={primary} />
      <path
        d="M32 10.5c9.2 3.6 16.8 4.4 22.5 5.5v18.2c0 13.2-8.9 22.1-22.5 25.1C18.4 56.3 9.5 47.4 9.5 34.2V16c5.7-1.1 13.3-1.9 22.5-5.5Z"
        fill={mono ? brand.colors.white : light}
        fillOpacity={mono ? 0.92 : 1}
      />
      {!mono ? (
        <path
          d="M32 13.2c8.2 3.2 14.9 3.9 20 4.9v16.1c0 11.5-7.7 19.2-20 21.8-12.3-2.6-20-10.3-20-21.8V18.1c5.1-1 11.8-1.7 20-4.9Z"
          fill="none"
          stroke={brand.colors.secondary}
          strokeWidth="1.6"
        />
      ) : null}
      <circle cx="26.2" cy="28.2" r="4.1" fill={figure} />
      <circle cx="37.8" cy="28.2" r="4.1" fill={figure} />
      <path
        d="M18.8 42.8c1.2-6.2 4.9-9.4 7.4-9.4 2.1 0 3.7 1.4 5.8 1.4s3.7-1.4 5.8-1.4c2.5 0 6.2 3.2 7.4 9.4"
        fill="none"
        stroke={figure}
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="46.8" cy="18.4" r="3.4" fill={mono ? brand.colors.white : accent} />
    </svg>
  )
}

export function Logo({
  className = 'h-12 w-12',
  variant = 'icon',
  withWordmark = false,
  withTagline = false,
  title = brand.appName,
}: LogoProps) {
  if (variant === 'horizontal' || (withWordmark && withTagline)) {
    return (
      <span className={cn('inline-flex items-center gap-3', className)} title={title}>
        <Mark className="h-12 w-12 shrink-0" />
        <span className="min-w-0">
          <span className="block truncate text-xl leading-tight font-bold text-indigo">{brand.appName}</span>
          <span className="block truncate text-sm leading-snug text-muted">{brand.tagline}</span>
        </span>
      </span>
    )
  }

  if (variant === 'compact' || withWordmark) {
    return (
      <span className={cn('inline-flex items-center gap-3', className)} title={title}>
        <Mark className="h-11 w-11 shrink-0 sm:h-12 sm:w-12" />
        <span className="truncate text-xl font-bold text-indigo">{brand.appName}</span>
      </span>
    )
  }

  if (variant === 'mono') {
    return <Mark className={cn('text-indigo', className)} mono />
  }

  return <Mark className={className} />
}
