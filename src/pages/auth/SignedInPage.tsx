import { LogOut } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { formatMobile } from '@/auth/AuthenticationService'
import { useAuth } from '@/auth/AuthProvider'
import { AuthButton } from '@/components/auth/Field'
import { RoleGuard } from '@/components/auth/RoleGuard'
import { PageContainer } from '@/components/PageContainer'
import { useLanguage } from '@/i18n/LanguageProvider'

export function WorkerHomePage() {
  return (
    <RoleGuard role="field-worker">
      <WorkerSignedIn />
    </RoleGuard>
  )
}

function WorkerSignedIn() {
  const { messages } = useLanguage()
  const { session, logout } = useAuth()
  const navigate = useNavigate()
  if (!session || session.role !== 'field-worker') return null

  function onLogout() {
    void logout().then(() => navigate('/'))
  }

  return (
    <section className="py-10 sm:py-14">
      <PageContainer width="narrow">
        <div className="mx-auto max-w-xl rounded-card border border-line bg-white p-6 shadow-soft">
          <p className="text-lg font-semibold text-forest">{messages.appName}</p>
          <h1 className="mt-2 text-4xl font-bold text-ink">{messages.auth.signedIn}</h1>
          <p className="mt-4 text-2xl font-semibold text-ink">{session.name}</p>
          <p className="mt-1 text-lg text-muted">{formatMobile(session.mobile)}</p>
          {session.workerId ? <p className="mt-1 text-lg text-ink">{session.workerId}</p> : null}
          <p className="mt-4 text-lg leading-relaxed text-muted">{messages.auth.workerSpace}</p>
          <div className="mt-6">
            <AuthButton type="button" onClick={onLogout} tone="saffron">
              <LogOut className="mr-2 h-5 w-5" aria-hidden />
              {messages.auth.logout}
            </AuthButton>
          </div>
        </div>
      </PageContainer>
    </section>
  )
}
