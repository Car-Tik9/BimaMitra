import { Link } from 'react-router-dom'
import { brand } from '@/branding/config'
import { Logo } from '@/components/Logo'
import { PageContainer } from '@/components/PageContainer'
import { useLanguage } from '@/i18n/LanguageProvider'

export function Footer() {
  const { messages } = useLanguage()

  return (
    <footer className="relative overflow-hidden border-t border-line bg-white">
      <PageContainer>
        <div className="grid gap-5 pt-7 pb-7 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:gap-8 lg:pb-24">
          <div className="flex items-center gap-3">
            <Logo className="h-11 w-11" />
            <div>
              <p className="text-lg font-bold text-indigo">{brand.appName}</p>
              <p className="text-sm text-muted">{messages.tagline}</p>
            </div>
          </div>
          <p className="max-w-xl text-base text-muted sm:justify-self-center sm:text-center">
            {messages.footerDescription}
          </p>
          <nav
            aria-label={messages.footerNav}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 text-base font-semibold text-indigo"
          >
            <FooterLink to="/about">{messages.about}</FooterLink>
            <span className="text-line" aria-hidden>
              |
            </span>
            <FooterLink to="/privacy">{messages.privacy}</FooterLink>
            <span className="text-line" aria-hidden>
              |
            </span>
            <FooterLink to="/contact">{messages.contact}</FooterLink>
          </nav>
        </div>
      </PageContainer>
      <svg className="footer-wave-svg" viewBox="0 0 1440 64" preserveAspectRatio="none" aria-hidden>
        <path d="M0 40c120-28 240-28 360 0s240 28 360 0 240-28 360 0 240 28 360 0v24H0Z" fill="#293477" />
        <path
          d="M0 48c140-24 280-24 420 0s280 24 420 0 280-24 420 0 180 16 180 16v16H0Z"
          fill="#F2A541"
          opacity="0.92"
        />
        <path d="M0 56c160-16 320-16 480 0s320 16 480 0 320-16 480 0v8H0Z" fill="#5868C8" opacity="0.85" />
      </svg>
    </footer>
  )
}

function FooterLink({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} className="underline-offset-4 hover:underline">
      {children}
    </Link>
  )
}
