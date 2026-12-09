import { FilePlus2, Shield } from 'lucide-react'

type EmptyPoliciesStateProps = {
  title: string
  body: string
  actionLabel: string
  onAdd: () => void
  notice?: string | null
}

export function EmptyPoliciesState({ title, body, actionLabel, onAdd, notice }: EmptyPoliciesStateProps) {
  return (
    <div className="rounded-[1.25rem] border border-dashed border-indigo-secondary/30 bg-indigo-light px-5 py-8 text-center sm:px-8 sm:py-10">
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-white text-indigo shadow-soft">
        <Shield className="h-8 w-8" aria-hidden strokeWidth={2.1} />
      </span>
      <h3 className="mt-5 text-xl font-bold text-ink sm:text-2xl">{title}</h3>
      <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-muted sm:text-lg">{body}</p>
      <button
        type="button"
        onClick={onAdd}
        className="mt-6 inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-control bg-indigo px-5 text-base font-bold text-white shadow-soft transition hover:bg-indigo/95 sm:min-h-14 sm:text-lg"
      >
        <FilePlus2 className="h-5 w-5" aria-hidden />
        {actionLabel}
      </button>
      {notice ? (
        <p role="status" className="mx-auto mt-4 max-w-md text-base font-semibold text-warning">
          {notice}
        </p>
      ) : null}
    </div>
  )
}
