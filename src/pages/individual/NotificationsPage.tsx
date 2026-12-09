import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { RoleGuard } from '@/components/auth/RoleGuard'
import { PageContainer } from '@/components/PageContainer'
import { notificationService } from '@/renewals/RenewalService'
import type { AppNotification } from '@/renewals/types'
import { useLanguage } from '@/i18n/LanguageProvider'
import { formatUploadDate } from '@/policies/PolicyService'

export function NotificationsPage() {
  return (
    <RoleGuard role="individual">
      <Notifications />
    </RoleGuard>
  )
}

function Notifications() {
  const { messages, locale } = useLanguage()
  const copy = messages.renewals
  const [items, setItems] = useState<AppNotification[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function load() {
    const result = await notificationService.list()
    if (!result.ok) {
      setError(result.message || copy.loadError)
      return
    }
    setItems(result.value.items)
  }

  useEffect(() => {
    void load()
  }, [])

  async function markRead(id: string) {
    setBusy(true)
    await notificationService.markRead(id)
    await load()
    setBusy(false)
  }

  async function markAll() {
    setBusy(true)
    await notificationService.markAllRead()
    await load()
    setBusy(false)
  }

  return (
    <section className="py-10 sm:py-14">
      <PageContainer width="narrow">
        <p className="text-lg font-semibold text-forest">{messages.appName}</p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold text-ink">{copy.notifications}</h1>
          {items.some((item) => !item.isRead) ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void markAll()}
              className="min-h-11 rounded-control border border-line bg-white px-4 text-sm font-bold text-ink"
            >
              {copy.markAllRead}
            </button>
          ) : null}
        </div>

        {error ? (
          <p role="alert" className="mt-4 text-base font-semibold text-saffron">
            {error}
          </p>
        ) : null}

        <ul className="mt-6 space-y-3">
          {items.length === 0 ? (
            <li className="rounded-[1.25rem] border border-line bg-white p-5 text-base text-muted">
              {copy.notificationsEmpty}
            </li>
          ) : (
            items.map((item) => (
              <li
                key={item.id}
                className={`rounded-[1.25rem] border border-line p-4 shadow-soft ${item.isRead ? 'bg-white' : 'bg-[#FFF7E8]'}`}
              >
                <p className="text-lg font-bold text-ink">{item.title}</p>
                <p className="mt-1 text-base text-muted">{item.message}</p>
                <p className="mt-2 text-sm text-muted">{formatUploadDate(item.createdAt, locale)}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {item.policyId ? (
                    <Link
                      to={`/individual/policies/${item.policyId}`}
                      className="inline-flex min-h-10 items-center rounded-control bg-forest px-4 text-sm font-bold text-white"
                    >
                      {copy.openPolicy}
                    </Link>
                  ) : null}
                  {item.assistanceRequestId ? (
                    <Link
                      to={`/individual/assistance/${item.assistanceRequestId}`}
                      className="inline-flex min-h-10 items-center rounded-control bg-forest px-4 text-sm font-bold text-white"
                    >
                      Open assistance
                    </Link>
                  ) : item.claimPreparationId ? (
                    <Link
                      to={`/individual/claims/${item.claimPreparationId}`}
                      className="inline-flex min-h-10 items-center rounded-control bg-forest px-4 text-sm font-bold text-white"
                    >
                      Open claim
                    </Link>
                  ) : null}
                  {!item.isRead ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void markRead(item.id)}
                      className="inline-flex min-h-10 items-center rounded-control border border-line px-4 text-sm font-bold text-ink"
                    >
                      {copy.markRead}
                    </button>
                  ) : null}
                </div>
              </li>
            ))
          )}
        </ul>

        <p className="mt-8">
          <Link to="/individual/dashboard" className="text-lg font-semibold text-forest underline">
            {messages.dashboard.overview}
          </Link>
        </p>
      </PageContainer>
    </section>
  )
}
