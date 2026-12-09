import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { RenewalPolicyCard } from '@/components/renewals/RenewalPolicyCard'
import { renewalService } from '@/renewals/RenewalService'
import type { RenewalCard } from '@/renewals/types'
import { useLanguage } from '@/i18n/LanguageProvider'

export function IndividualRenewalsPanel({ limit }: { limit?: number }) {
  const { messages } = useLanguage()
  const copy = messages.renewals
  const [items, setItems] = useState<RenewalCard[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    void renewalService.list().then((result) => {
      if (!active) return
      setLoading(false)
      if (!result.ok) {
        setError(result.message || copy.loadError)
        return
      }
      const next = [...result.value.expiringSoon, ...result.value.expired, ...result.value.upcoming]
      setItems(limit ? next.slice(0, limit) : next)
    })
    return () => {
      active = false
    }
  }, [copy.loadError, limit])

  if (loading) return <p className="text-base text-muted">{copy.loading}</p>
  if (error) {
    return (
      <p role="alert" className="text-base font-semibold text-saffron">
        {error}
      </p>
    )
  }
  if (items.length === 0) {
    return (
      <div>
        <p className="text-base font-semibold text-ink">{copy.emptyTitle}</p>
        <p className="mt-1 text-base text-muted">{copy.emptyBody}</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <ul className="space-y-3">
        {items.map((item) => (
          <RenewalPolicyCard key={item.policyId} item={item} />
        ))}
      </ul>
      <Link to="/individual/renewal-reminders" className="inline-flex min-h-11 items-center font-bold text-forest underline">
        {copy.viewAll}
      </Link>
    </div>
  )
}
