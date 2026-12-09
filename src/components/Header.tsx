import { Compass } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/auth/AuthProvider'
import { brand } from '@/branding/config'
import { LanguageSelector } from '@/components/LanguageSelector'
import { Logo } from '@/components/Logo'
import { PageContainer } from '@/components/PageContainer'
import { ProfileMenu } from '@/components/ProfileMenu'
import { NotificationBell } from '@/components/renewals/NotificationBell'
import { VoiceAssistant } from '@/components/VoiceAssistant'
import { useLanguage } from '@/i18n/LanguageProvider'
import { cn } from '@/lib/cn'

export function Header() {
  const { messages, locale } = useLanguage()
  const { session } = useAuth()

  const brandTo =
    session?.role === 'individual'
      ? '/individual/dashboard'
      : session?.role === 'field-worker'
        ? '/field-worker/dashboard'
        : session?.role === 'admin'
          ? '/admin/dashboard'
          : '/'

  return (
    <header className="sticky top-0 z-30 border-b border-line/80 bg-white">
      <PageContainer>
        <div className="flex h-[4.75rem] items-center justify-between gap-2 sm:h-20 sm:gap-4">
          <Link
            to={brandTo}
            aria-label={`${messages.appName}. ${messages.tagline}`}
            className="flex min-w-0 items-center gap-2.5 rounded-control sm:gap-3"
          >
            <Logo className="h-11 w-11 shrink-0 self-center sm:h-12 sm:w-12" />
            <span className={cn('min-w-0 self-center', session && 'max-sm:hidden')}>
              <span className="block truncate text-base leading-tight font-bold text-indigo sm:text-xl">
                {brand.appName}
              </span>
              <span className="mt-0.5 hidden text-sm leading-snug text-muted sm:block">
                {messages.tagline}
              </span>
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5 md:gap-3">
            {/* Signed-in families have Life Plan in their menu; the header link is for everyone else. */}
            {session?.role !== 'individual' ? (
              <Link
                to="/plan"
                className="hidden min-h-11 items-center gap-2 rounded-control border border-line bg-white px-3 text-base font-semibold text-forest sm:inline-flex"
              >
                <Compass className="h-4 w-4" aria-hidden />
                <span>{locale === 'te' ? 'జీవిత ప్రణాళిక' : locale === 'hi' ? 'जीवन योजना' : 'Life Plan'}</span>
              </Link>
            ) : null}
            {session ? (
              <>
                <NotificationBell />
                <ProfileMenu />
              </>
            ) : null}
            <LanguageSelector compact />
            <VoiceAssistant compact />
          </div>
        </div>
      </PageContainer>
    </header>
  )
}
