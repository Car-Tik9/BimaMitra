import { useEffect, useState } from 'react'
import { RenewalPolicyCard } from '@/components/renewals/RenewalPolicyCard'
import { renewalService } from '@/renewals/RenewalService'
import type { RenewalListResponse } from '@/renewals/types'
import { useLanguage } from '@/i18n/LanguageProvider'

export function WorkerRenewalsPanel({ individualId }: { individualId: string }) {
  const { messages } = useLanguage()
  const copy = messages.renewals
  const fw = messages.fieldWorker
  const [data, setData] = useState<RenewalListResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    void renewalService.individualForWorker(individualId).then((result) => {
      if (!active) return
      setLoading(false)
      if (!result.ok) {
        setError(result.message || copy.loadError)
        return
      }
      setData(result.value)
    })
    return () => {
      active = false
    }
  }, [individualId, copy.loadError])

  if (loading) return <p className="text-base text-muted">{copy.loading}</p>
  if (error) {
    return (
      <p role="alert" className="text-base font-semibold text-saffron">
        {error}
      </p>
    )
  }
  if (!data) return null

  const highlight = [...data.expiringSoon, ...data.expired]
  const upcoming = data.upcoming
  const empty = !highlight.length && !upcoming.length

  return (
    <div className="space-y-4">
      <p className="text-base text-muted">{fw.renewalsHelp}</p>
      {empty ? (
        <p className="text-base text-muted">{copy.emptyTitle}</p>
      ) : (
        <>
          {highlight.length ? (
            <div>
              <h3 className="text-base font-bold text-ink">{copy.expiringSoon}</h3>
              <ul className="mt-2 space-y-3">
                {highlight.map((item) => (
                  <RenewalPolicyCard key={item.policyId} item={item} showPolicyLink={false} />
                ))}
              </ul>
            </div>
          ) : null}
          {upcoming.length ? (
            <div>
              <h3 className="text-base font-bold text-ink">{copy.upcoming}</h3>
              <ul className="mt-2 space-y-3">
                {upcoming.map((item) => (
                  <RenewalPolicyCard key={item.policyId} item={item} showPolicyLink={false} />
                ))}
              </ul>
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}
