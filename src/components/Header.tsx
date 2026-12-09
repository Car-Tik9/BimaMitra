import { Compass, LogOut, UserRound } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/AuthProvider'
import { fill } from '@/auth/text'
import { LanguageSelector } from '@/components/LanguageSelector'
import { Logo } from '@/components/Logo'
import { PageContainer } from '@/components/PageContainer'
import { NotificationBell } from '@/components/renewals/NotificationBell'
import { VoiceAssistant } from '@/components/VoiceAssistant'
import { useLanguage } from '@/i18n/LanguageProvider'

export function Header() {
  const { messages, locale } = useLanguage()
  const { session, logout } = useAuth()
  const navigate = useNavigate()

  function onLogout() {
    void logout().then(() => navigate('/'))
  }

  const brandTo =
    session?.role === 'individual'
      ? '/individual/dashboard'
      : session?.role === 'field-worker'
        ? '/field-worker/dashboard'
        : '/'

  return (
    <header className="sticky top-0 z-30 border-b border-line/80 bg-ivory/95 backdrop-blur-md">
      <PageContainer>
        <div className="flex h-[4.75rem] items-center justify-between gap-3 sm:h-20 sm:gap-4">
          <Link
            to={brandTo}
            aria-label={`${messages.appName}. ${messages.tagline}`}
            className="flex min-w-0 items-center gap-3 rounded-control"
          >
            <Logo className="h-12 w-12 shrink-0 sm:h-[3.25rem] sm:w-[3.25rem]" />
            <span className="min-w-0">
              <span className="block truncate text-xl leading-tight font-bold text-forest">{messages.appName}</span>
              <span className="hidden truncate text-sm leading-snug text-muted sm:block">{messages.tagline}</span>
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
            <Link
              to="/plan"
              className="hidden min-h-11 items-center gap-2 rounded-control border border-line bg-white px-3 text-base font-semibold text-forest sm:inline-flex"
            >
              <Compass className="h-4 w-4" aria-hidden />
              <span>{locale === 'te' ? 'జీవిత ప్రణాళిక' : 'Life Plan'}</span>
            </Link>
            {session ? (
              <div className="flex items-center gap-2 sm:gap-3">
                <NotificationBell />
                <div
                  className="hidden max-w-[11rem] items-center gap-2 truncate rounded-full border border-line bg-white px-3 py-2 md:flex"
                  title={fill(messages.dashboard.profileLabel, { name: session.name })}
                >
                  <UserRound className="h-4 w-4 shrink-0 text-forest" aria-hidden />
                  <span className="truncate text-sm font-semibold text-ink">{session.name}</span>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-control border border-line bg-white px-3 text-base font-semibold text-ink sm:px-4"
                >
                  <LogOut className="h-4 w-4" aria-hidden />
                  <span className="hidden sm:inline">{messages.auth.logout}</span>
                </button>
              </div>
            ) : null}
            <LanguageSelector compact />
            <VoiceAssistant compact />
          </div>
        </div>
      </PageContainer>
    </header>
  )
}
