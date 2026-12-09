import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

type PageContainerProps = {
  children: ReactNode
  className?: string
  /**
   * default: full page width. narrow: a centred column (pages without the sidebar, e.g. sign-in).
   * reading: same left edge as every other page, with a narrower column for text and forms.
   */
  width?: 'default' | 'narrow' | 'reading'
}

export function PageContainer({ children, className, width = 'default' }: PageContainerProps) {
  return (
    <div
      className={cn(
        'mx-auto w-full px-6 sm:px-7 lg:px-8',
        width === 'narrow' ? 'max-w-3xl' : 'max-w-[1220px]',
        className,
      )}
    >
      {width === 'reading' ? <div className="max-w-3xl">{children}</div> : children}
    </div>
  )
}
