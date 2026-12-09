import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { ChatLauncher } from '@/components/ChatLauncher'
import { SyncStatusBar } from '@/components/SyncStatusBar'
import { useAuth } from '@/auth/AuthProvider'
import { Footer } from '@/components/Footer'
import { Header } from '@/components/Header'
import { AppSidebar } from '@/components/layout/AppSidebar'
import { useLanguage } from '@/i18n/LanguageProvider'
import { cn } from '@/lib/cn'

function ScrollToTop() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return null
}

export function AppShell() {
  const { messages } = useLanguage()
  const { session } = useAuth()
  const withSidebar = Boolean(session)

  return (
    <div className="flex min-h-svh flex-col">
      <ScrollToTop />
      <a
        href="#content"
        className="absolute top-3 left-4 z-50 -translate-y-24 rounded-control bg-white px-4 py-3 font-semibold text-ink shadow-soft focus:translate-y-0"
      >
        {messages.skip}
      </a>
      <Header />
      <SyncStatusBar />
      <div className={cn('flex flex-1', withSidebar && 'lg:gap-0')}>
        {withSidebar ? <AppSidebar /> : null}
        {/* Families get a bottom tab bar on phones: keep the page end above it. */}
        <div className={cn('flex min-w-0 flex-1 flex-col', session?.role === 'individual' && 'pb-16 lg:pb-0')}>
          <main id="content" tabIndex={-1} className="flex-1 outline-none">
            <Outlet />
          </main>
          <Footer />
        </div>
      </div>
      <ChatLauncher />
    </div>
  )
}
