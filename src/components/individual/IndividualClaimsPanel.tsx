import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { claimService } from '@/claims/ClaimService'
import type { ClaimPreparation } from '@/fieldWorker/types'
import { useLanguage } from '@/i18n/LanguageProvider'
import { formatUploadDate } from '@/policies/PolicyService'

export function IndividualClaimsPanel() {
  const { messages } = useLanguage()
  const fw = messages.fieldWorker
  const dash = messages.dashboard
  const [items, setItems] = useState<ClaimPreparation[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    void claimService.list().then((result) => {
      if (!active) return
      setLoading(false)
      if (!result.ok) {
        setError(('message' in result && result.message) || fw.loadError)
        return
      }
      setItems(result.value.items)
    })
    return () => {
      active = false
    }
  }, [fw.loadError])

  if (loading) return <p className="text-base text-muted">{dash.loading}</p>
  if (error) {
    return (
      <p role="alert" className="text-base font-semibold text-saffron">
        {error}
      </p>
    )
  }

  return (
    <div className="space-y-4">
      <Link
        to="/individual/claims/new"
        className="inline-flex min-h-11 items-center justify-center rounded-control bg-forest px-4 text-sm font-bold text-white"
      >
        {fw.prepareClaim}
      </Link>

      {items.length === 0 ? (
        <p className="text-base leading-relaxed text-muted">{dash.claimsEmpty}</p>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.id} className="rounded-control border border-line p-3">
              <p className="font-bold text-ink">{item.incidentType.replaceAll('_', ' ')}</p>
              <p className="text-sm text-muted">
                {fw.status}: {item.preparationStatus.replaceAll('_', ' ')}
              </p>
              <p className="text-sm text-muted">{formatUploadDate(item.updatedAt, 'en')}</p>
              <Link
                to={`/individual/claims/${item.id}`}
                className="mt-2 inline-flex min-h-10 items-center justify-center rounded-control border border-forest px-3 text-sm font-bold text-forest"
              >
                {fw.continue}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
