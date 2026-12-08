import type { ButtonHTMLAttributes } from 'react'
import { CircleAlert } from 'lucide-react'
import { cn } from '@/lib/cn'

export const fieldInputClass =
  'w-full min-h-14 rounded-control border bg-white px-4 text-lg text-ink outline-none'

export function fieldBorder(invalid: boolean) {
  return invalid ? 'border-saffron' : 'border-line'
}

export function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} role="alert" className="mt-2 flex items-start gap-2 text-base leading-snug text-ink">
      <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-saffron" aria-hidden />
      <span>{children}</span>
    </p>
  )
}

export function FormAlert({ children }: { children: string }) {
  return (
    <p role="alert" className="flex items-start gap-2 rounded-control border border-saffron bg-white px-4 py-3 text-lg text-ink">
      <CircleAlert className="mt-1 h-5 w-5 shrink-0 text-saffron" aria-hidden />
      <span>{children}</span>
    </p>
  )
}

export function AuthButton({
  children,
  tone = 'forest',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'forest' | 'saffron' }) {
  return (
    <button
      className={cn(
        'inline-flex min-h-14 w-full items-center justify-center rounded-control px-5 text-lg font-semibold disabled:opacity-60',
        tone === 'saffron' ? 'bg-saffron text-ink' : 'bg-forest text-white',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}
