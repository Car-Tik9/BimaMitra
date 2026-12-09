import type { ButtonHTMLAttributes } from 'react'
import { CircleAlert } from 'lucide-react'
import { cn } from '@/lib/cn'

export const fieldInputClass =
  'w-full min-h-14 rounded-control border bg-white px-4 text-lg text-ink outline-none'

export function fieldBorder(invalid: boolean) {
  return invalid ? 'border-error' : 'border-line'
}

export function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} role="alert" className="mt-2 flex items-start gap-2 text-base leading-snug text-error">
      <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-error" aria-hidden />
      <span>{children}</span>
    </p>
  )
}

export function FormAlert({ children }: { children: string }) {
  return (
    <p role="alert" className="flex items-start gap-2 rounded-control border border-error bg-error/5 px-4 py-3 text-lg text-error">
      <CircleAlert className="mt-1 h-5 w-5 shrink-0 text-error" aria-hidden />
      <span>{children}</span>
    </p>
  )
}

export function AuthButton({
  children,
  tone = 'forest',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'forest' | 'saffron' | 'indigo' | 'amber' }) {
  const resolved = tone === 'saffron' || tone === 'amber' ? 'amber' : 'indigo'
  return (
    <button
      className={cn(
        'inline-flex min-h-14 w-full items-center justify-center rounded-control px-5 text-lg font-semibold disabled:opacity-60',
        resolved === 'amber' ? 'bg-amber text-ink' : 'bg-indigo text-white',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}
