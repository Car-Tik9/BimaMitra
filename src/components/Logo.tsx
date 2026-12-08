type LogoProps = {
  className?: string
}

export function Logo({ className = 'h-12 w-12' }: LogoProps) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <rect width="48" height="48" rx="14" fill="#075C43" />
      <path
        d="M10 22.5 24 12l14 10.5"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d="M15 22.8V34h18V22.8"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path d="M21 34v-6.5h6V34" fill="none" stroke="#F28C00" strokeWidth="2.4" strokeLinejoin="round" />
    </svg>
  )
}
