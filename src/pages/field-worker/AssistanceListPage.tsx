import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { RoleGuard } from '@/components/auth/RoleGuard'
import { PageContainer } from '@/components/PageContainer'
import { fieldWorkerService } from '@/fieldWorker/FieldWorkerService'
import type { WorkerDashboard } from '@/fieldWorker/types'
import { useLanguage } from '@/i18n/LanguageProvider'
import { formatUploadDate } from '@/policies/PolicyService'

export function AssistanceListPage() {
  return (
    <RoleGuard role="field-worker">
      <AssistanceList />
    </RoleGuard>
  )
}

function AssistanceList() {
  const { messages } = useLanguage()
  const fw = messages.fieldWorker
  const [items, setItems] = useState<WorkerDashboard['recentActivity']>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void fieldWorkerService.listAssistance().then((result) => {
      if (!active) return
      if (!result.ok) {
        setError(result.message || fw.loadError)
        return
      }
      setItems(result.value.items)
    })
    return () => {
      active = false
    }
  }, [fw.loadError])

  return (
    <section className="py-10 sm:py-14">
      <PageContainer width="narrow">
        <p className="text-lg font-semibold text-forest">{messages.appName}</p>
        <h1 className="mt-2 text-3xl font-bold text-ink">{fw.continueAssistance}</h1>

        {error ? (
          <p role="alert" className="mt-4 text-base font-semibold text-saffron">
            {error}
          </p>
        ) : null}

        <ul className="mt-6 space-y-3">
          {items.length === 0 ? (
            <li className="rounded-[1.25rem] border border-line bg-white p-4 text-base text-muted">
              {fw.noActivity}
            </li>
          ) : (
            items.map((item) => (
              <li key={item.id} className="rounded-[1.25rem] border border-line bg-white p-4 shadow-soft">
                <p className="text-lg font-bold text-ink">{item.individual.fullName}</p>
                <p className="text-sm text-muted">
                  {item.assistanceType.replaceAll('_', ' ')} · {item.status.replaceAll('_', ' ')}
                </p>
                <p className="text-sm text-muted">{formatUploadDate(item.lastUpdatedAt, 'en')}</p>
                <Link
                  to={`/field-worker/individuals/${item.individual.id}`}
                  className="mt-3 inline-flex min-h-11 items-center justify-center rounded-control bg-forest px-4 text-sm font-bold text-white"
                >
                  {fw.continue}
                </Link>
              </li>
            ))
          )}
        </ul>

        <p className="mt-8">
          <Link to="/field-worker/dashboard" className="text-lg font-semibold text-forest underline">
            {fw.backDashboard}
          </Link>
        </p>
      </PageContainer>
    </section>
  )
}
