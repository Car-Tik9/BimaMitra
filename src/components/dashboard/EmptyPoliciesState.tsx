import { FilePlus2, MessageCircle, Shield } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage } from '@/i18n/LanguageProvider'

type EmptyPoliciesStateProps = {
  title: string
  body: string
  actionLabel: string
  onAdd: () => void
  notice?: string | null
}

export function EmptyPoliciesState({ title, body, actionLabel, onAdd, notice }: EmptyPoliciesStateProps) {
  const { locale } = useLanguage()
  return (
    <div className="rounded-[1.25rem] border border-dashed border-leaf/40 bg-[linear-gradient(160deg,rgb(232_247_239)_0%,rgb(255_249_238)_100%)] px-5 py-8 text-center sm:px-8 sm:py-10">
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-white text-forest shadow-soft">
        <Shield className="h-8 w-8" aria-hidden strokeWidth={2.1} />
      </span>
      <h3 className="mt-5 text-xl font-bold text-ink sm:text-2xl">{title}</h3>
      <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-muted sm:text-lg">{body}</p>
      <button
        type="button"
        onClick={onAdd}
        className="mt-6 inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-control bg-forest px-5 text-base font-bold text-white shadow-soft transition hover:bg-forest/95 sm:min-h-14 sm:text-lg"
      >
        <FilePlus2 className="h-5 w-5" aria-hidden />
        {actionLabel}
      </button>
      <div className="mt-3">
        <Link
          to="/individual/assistant?start=schemes"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-control border border-forest/40 bg-white px-5 text-base font-bold text-forest"
        >
          <MessageCircle className="h-5 w-5" aria-hidden />
          {locale === 'te' ? 'నాకు బీమా లేదు, ప్రభుత్వ పథకాలు చూపించండి' : "I don't have insurance. Show me government schemes"}
        </Link>
      </div>
      {notice ? (
        <p role="status" className="mx-auto mt-4 max-w-md text-base font-semibold text-saffron">
          {notice}
        </p>
      ) : null}
    </div>
  )
}
