import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { PageContainer } from '@/components/PageContainer'
import { useLanguage } from '@/i18n/LanguageProvider'

type AuthLayoutProps = {
  title: string
  help: string
  children: ReactNode
}

export function AuthLayout({ title, help, children }: AuthLayoutProps) {
  const { messages } = useLanguage()

  return (
    <section className="py-10 sm:py-14">
      <PageContainer width="narrow">
        <div className="mx-auto max-w-xl">
          <p className="text-lg font-semibold text-forest">{messages.appName}</p>
          <h1 className="mt-2 text-4xl font-bold text-ink">{title}</h1>
          <p className="mt-3 text-lg leading-relaxed text-muted">{help}</p>
          <div className="mt-6">{children}</div>
          <p className="mt-8">
            <Link to="/" className="text-lg font-semibold text-forest underline decoration-2 underline-offset-4">
              {messages.backHome}
            </Link>
          </p>
        </div>
      </PageContainer>
    </section>
  )
}
