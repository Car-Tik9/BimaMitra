import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

type PageContainerProps = {
  children: ReactNode
  className?: string
  width?: 'default' | 'narrow'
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
      {children}
    </div>
  )
}
