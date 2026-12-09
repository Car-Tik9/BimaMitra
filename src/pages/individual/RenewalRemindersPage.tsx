import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { RoleGuard } from '@/components/auth/RoleGuard'
import { PageContainer } from '@/components/PageContainer'
import { RenewalPolicyCard } from '@/components/renewals/RenewalPolicyCard'
import { renewalService } from '@/renewals/RenewalService'
import type { RenewalListResponse } from '@/renewals/types'
import { useLanguage } from '@/i18n/LanguageProvider'

export function RenewalRemindersPage() {
  return (
    <RoleGuard role="individual">
      <RenewalReminders />
    </RoleGuard>
  )
}

function Section({
  title,
  items,
}: {
  title: string
  items: RenewalListResponse['items']
}) {
  if (!items.length) return null
  return (
    <section className="mt-6">
      <h2 className="text-xl font-bold text-ink">{title}</h2>
      <ul className="mt-3 space-y-3">
        {items.map((item) => (
          <RenewalPolicyCard key={item.policyId} item={item} />
        ))}
      </ul>
    </section>
  )
}

function RenewalReminders() {
  const { messages } = useLanguage()
  const copy = messages.renewals
  const [data, setData] = useState<RenewalListResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void renewalService.list().then((result) => {
      if (!active) return
      if (!result.ok) {
        setError(result.message || copy.loadError)
        return
      }
      setData(result.value)
    })
    return () => {
      active = false
    }
  }, [copy.loadError])

  const empty =
    data &&
    !data.upcoming.length &&
    !data.expiringSoon.length &&
    !data.expired.length &&
    !data.noExpiryInformation.length

  return (
    <section className="py-10 sm:py-14">
      <PageContainer width="narrow">
        <p className="text-lg font-semibold text-forest">{messages.appName}</p>
        <h1 className="mt-2 text-3xl font-bold text-ink">{copy.title}</h1>

        {error ? (
          <p role="alert" className="mt-4 text-base font-semibold text-saffron">
            {error}
          </p>
        ) : null}

        {!data && !error ? <p className="mt-6 text-base text-muted">{copy.loading}</p> : null}

        {empty ? (
          <div className="mt-6 rounded-[1.25rem] border border-line bg-white p-5">
            <p className="text-lg font-bold text-ink">{copy.emptyTitle}</p>
            <p className="mt-2 text-base text-muted">{copy.emptyBody}</p>
          </div>
        ) : null}

        {data ? (
          <>
            <Section title={copy.expiringSoon} items={data.expiringSoon} />
            <Section title={copy.upcoming} items={data.upcoming} />
            <Section title={copy.expired} items={data.expired} />
            <Section title={copy.noExpiry} items={data.noExpiryInformation} />
          </>
        ) : null}

        <p className="mt-8">
          <Link to="/individual/dashboard?section=renewals" className="text-lg font-semibold text-forest underline">
            {messages.dashboard.overview}
          </Link>
        </p>
      </PageContainer>
    </section>
  )
}
