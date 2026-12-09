import { useLiveRefresh } from '@/lib/useLiveRefresh'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Send } from 'lucide-react'
import {
  assistanceService,
  type AssistanceRequest,
  type AssistanceStatus,
} from '@/claims/AssistanceService'
import { claimLabels } from '@/claims/labels'
import { useAuth } from '@/auth/AuthProvider'
import { RoleGuard } from '@/components/auth/RoleGuard'
import { ClaimTypeIcon } from '@/components/claims/ClaimTypeIcon'
import { PageContainer } from '@/components/PageContainer'
import { useLanguage } from '@/i18n/LanguageProvider'
import { formatUploadDate } from '@/policies/PolicyService'

export function AssistanceRequestDetailPage({
  role,
}: {
  role: 'individual' | 'field-worker'
}) {
  return (
    <RoleGuard role={role}>
      <AssistanceDetail role={role} />
    </RoleGuard>
  )
}

function AssistanceDetail({ role }: { role: 'individual' | 'field-worker' }) {
  const { id = '' } = useParams()
  const { session } = useAuth()
  const { locale } = useLanguage()
  const [item, setItem] = useState<AssistanceRequest | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function load(quiet = false) {
    const result = await assistanceService.get(id)
    if (result.ok) setItem(result.value)
    // A failed background refresh (weak signal) keeps the conversation on screen without an error.
    else if (!quiet) setError(result.message || 'Could not load this assistance request.')
  }

  useEffect(() => {
    void load()
  }, [id])

  // Both sides see new messages and status changes within a few seconds, without reloading.
  useLiveRefresh(() => (busy ? undefined : load(true)), 8_000, Boolean(id))

  async function sendMessage() {
    if (!message.trim()) return
    setBusy(true)
    const result = await assistanceService.addMessage(id, message.trim())
    setBusy(false)
    if (result.ok) {
      setItem(result.value)
      setMessage('')
    } else setError(result.message || 'Could not send your message.')
  }

  async function setStatus(status: AssistanceStatus) {
    setBusy(true)
    const result = await assistanceService.updateStatus(id, status)
    setBusy(false)
    if (result.ok) setItem(result.value)
    else setError(result.message || 'Could not update the status.')
  }

  const workerActions: Record<AssistanceStatus, AssistanceStatus[]> = {
    REQUESTED: ['ACCEPTED', 'IN_PROGRESS', 'WAITING_FOR_INDIVIDUAL', 'CANCELLED'],
    ACCEPTED: ['IN_PROGRESS', 'WAITING_FOR_INDIVIDUAL', 'CANCELLED'],
    IN_PROGRESS: ['WAITING_FOR_INDIVIDUAL', 'COMPLETED', 'CANCELLED'],
    WAITING_FOR_INDIVIDUAL: ['IN_PROGRESS', 'CANCELLED'],
    WAITING_FOR_FIELD_WORKER: ['RESPONDED', 'IN_PROGRESS', 'CANCELLED'],
    RESPONDED: ['IN_PROGRESS', 'WAITING_FOR_INDIVIDUAL', 'COMPLETED', 'CANCELLED'],
    COMPLETED: [],
    CANCELLED: [],
  }
  const actions: AssistanceStatus[] = !item
    ? []
    : role === 'field-worker'
      ? workerActions[item.status]
      : item.status === 'COMPLETED' || item.status === 'CANCELLED'
        ? []
        : item.requester?.id === session?.userId
          ? ['WAITING_FOR_FIELD_WORKER', 'CANCELLED']
          : ['RESPONDED']

  return (
    <section className="py-10 sm:py-14">
      <PageContainer width="reading">
        {error ? <p className="mt-4 font-semibold text-error">{error}</p> : null}
        {!item ? (
          <p className="mt-6 text-muted">Loading assistance request…</p>
        ) : (
          <>
            <div className="mt-4 rounded-[1.25rem] border border-line bg-white p-5 shadow-soft">
              <div className="flex items-start gap-3">
                <ClaimTypeIcon type={item.incidentType} />
                <div>
                  <p className="text-sm font-semibold text-indigo">{item.claimReference}</p>
                  <h1 className="text-2xl font-bold text-ink">{item.title}</h1>
                  <p className="mt-1 text-sm text-muted">
                    {claimLabels.assistanceStatus(item.status, locale)}
                  </p>
                </div>
              </div>
              <p className="mt-4 text-base leading-relaxed text-ink">{item.description}</p>
              <Link
                to={`/${role}/claims/${item.claimPreparationId}`}
                className="mt-4 inline-flex text-sm font-bold text-indigo underline"
              >
                Open linked claim
              </Link>
              {actions.length ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {actions.filter((status) => status !== item.status).map((status) => (
                    <button
                      key={status}
                      type="button"
                      disabled={busy}
                      onClick={() => void setStatus(status)}
                      className="min-h-10 rounded-control border border-indigo px-3 text-sm font-bold text-indigo"
                    >
                      {claimLabels.assistanceStatus(status, locale)}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <section className="mt-5 rounded-[1.25rem] border border-line bg-white p-5 shadow-soft">
              <h2 className="text-xl font-bold text-ink">Messages</h2>
              <ul className="mt-4 space-y-3">
                {item.messages.length === 0 ? <li className="text-sm text-muted">No messages yet.</li> : null}
                {item.messages.map((entry) => {
                  const mine = entry.senderId === session?.userId
                  return (
                    <li
                      key={entry.id}
                      className={`max-w-[85%] rounded-[1rem] p-3 ${mine ? 'ml-auto bg-indigo text-white' : 'bg-indigo-light text-ink'}`}
                    >
                      <p className="text-sm font-semibold">{entry.sender?.fullName}</p>
                      <p className="mt-1">{entry.message}</p>
                      <p className={`mt-1 text-xs ${mine ? 'text-white/75' : 'text-muted'}`}>
                        {formatUploadDate(entry.createdAt, locale)}
                      </p>
                    </li>
                  )
                })}
              </ul>
              {!['COMPLETED', 'CANCELLED'].includes(item.status) ? (
                <div className="mt-4 flex gap-2">
                  <textarea
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    placeholder="Write a message"
                    className="min-h-12 flex-1 rounded-control border border-line px-3 py-2"
                  />
                  <button
                    type="button"
                    disabled={busy || !message.trim()}
                    onClick={() => void sendMessage()}
                    className="grid h-12 w-12 place-items-center rounded-control bg-indigo text-white disabled:opacity-60"
                    aria-label="Send message"
                  >
                    <Send className="h-5 w-5" aria-hidden />
                  </button>
                </div>
              ) : null}
            </section>
          </>
        )}
      </PageContainer>
    </section>
  )
}
