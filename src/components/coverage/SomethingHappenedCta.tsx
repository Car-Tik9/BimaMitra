import { Link } from 'react-router-dom'
import { LifeBuoy } from 'lucide-react'
import { useLanguage } from '@/i18n/LanguageProvider'

export function SomethingHappenedCta({ className }: { className?: string }) {
  const { messages } = useLanguage()
  const copy = messages.coverage

  return (
    <Link
      to="/individual/dashboard?section=claims"
      className={
        className ??
        'flex flex-col gap-1 rounded-[1.25rem] border border-saffron/40 bg-[linear-gradient(135deg,rgb(255_241_214)_0%,rgb(255_249_238)_100%)] px-5 py-5 shadow-soft transition hover:border-saffron'
      }
    >
      <span className="inline-flex items-center gap-2 text-xl font-bold text-ink">
        <LifeBuoy className="h-6 w-6 text-saffron" aria-hidden />
        {copy.somethingHappened}
      </span>
      <span className="text-base leading-relaxed text-muted">{copy.somethingHappenedHelp}</span>
    </Link>
  )
}
