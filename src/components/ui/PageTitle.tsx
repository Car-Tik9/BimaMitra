import type { ReactNode } from 'react'

/** The same page heading everywhere: title, one line of help, and an optional main action on the right. */
export function PageTitle({ title, body, action, children }: { title: ReactNode; body?: ReactNode; action?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 pt-6 pb-2 sm:flex-row sm:items-end sm:justify-between sm:pt-8">
      <div className="min-w-0 max-w-2xl">
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{title}</h1>
        {body ? <p className="mt-2 text-base leading-relaxed text-muted">{body}</p> : null}
        {children}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}
