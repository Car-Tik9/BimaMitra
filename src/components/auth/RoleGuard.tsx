import { useRef, type ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { homePath, loginPath } from '@/auth/AuthenticationService'
import { useAuth } from '@/auth/AuthProvider'
import type { Role } from '@/auth/types'
import { PageContainer } from '@/components/PageContainer'
import { useLanguage } from '@/i18n/LanguageProvider'

export function RoleGuard({ role, children }: { role: Role; children: ReactNode }) {
  const { session, ready } = useAuth()
  const { messages } = useLanguage()
  const hadSession = useRef(Boolean(session))

  if (!ready) {
    return (
      <section className="py-12 sm:py-16">
        <PageContainer width="narrow">
          <p className="text-lg font-semibold text-muted">{messages.auth.waiting}</p>
        </PageContainer>
      </section>
    )
  }

  if (session?.role === role) {
    hadSession.current = true
    return children
  }
  if (!session && hadSession.current) return null
  if (!session) return <Navigate to={loginPath()} replace />

  // Wrong role: send the user to their own home instead of keeping a protected URL open.
  return <Navigate to={homePath(session.role)} replace />
}
