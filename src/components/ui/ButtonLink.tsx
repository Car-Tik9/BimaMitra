import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/cn'

type ButtonLinkProps = {
  to: string
  children: ReactNode
  className?: string
}

export function ButtonLink({ to, children, className }: ButtonLinkProps) {
  return (
    <Link
      to={to}
      className={cn(
        'inline-flex min-h-14 items-center justify-center rounded-control bg-forest px-5 text-lg font-semibold text-white',
        className,
      )}
    >
      {children}
    </Link>
  )
}
