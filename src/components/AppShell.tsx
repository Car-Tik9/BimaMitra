import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { ChatLauncher } from '@/components/ChatLauncher'
import { Footer } from '@/components/Footer'
import { Header } from '@/components/Header'
import { useLanguage } from '@/i18n/LanguageProvider'

function ScrollToTop() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return null
}

export function AppShell() {
  const { messages } = useLanguage()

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
      <main id="content" tabIndex={-1} className="flex-1 outline-none">
        <Outlet />
      </main>
      <Footer />
      <ChatLauncher />
    </div>
  )
}
