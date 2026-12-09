import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage } from '@/i18n/LanguageProvider'

/** The same "← Back to dashboard" link at the top of every inner page. */
export function BackLink({ to = '/individual/dashboard', label }: { to?: string; label?: string }) {
  const { messages } = useLanguage()
  return (
    <Link to={to} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-indigo transition hover:text-indigo-secondary">
      <ArrowLeft className="h-4 w-4" aria-hidden />
      {label ?? messages.assistance.backToDashboard}
    </Link>
  )
}
