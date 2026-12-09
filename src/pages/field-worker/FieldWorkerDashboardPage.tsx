import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ClipboardList,
  FolderSearch,
  HandHelping,
  LogOut,
  RefreshCw,
  UserPlus,
  Users,
} from 'lucide-react'
import { formatMobile } from '@/auth/AuthenticationService'
import { useAuth } from '@/auth/AuthProvider'
import { RoleGuard } from '@/components/auth/RoleGuard'
import { PageContainer } from '@/components/PageContainer'
import { fieldWorkerService } from '@/fieldWorker/FieldWorkerService'
import {
  clearOfflineDrafts,
  listOfflineDrafts,
  networkStatusLabel,
} from '@/fieldWorker/offlineDrafts'
import { syncOfflineDrafts } from '@/fieldWorker/syncOfflineDrafts'
import type { WorkerDashboard } from '@/fieldWorker/types'
import { useLanguage } from '@/i18n/LanguageProvider'
import { formatUploadDate } from '@/policies/PolicyService'

export function FieldWorkerDashboardPage() {
  return (
    <RoleGuard role="field-worker">
      <FieldWorkerDashboard />
    </RoleGuard>
  )
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-[1.25rem] border border-line bg-white p-4 shadow-soft">
      <p className="text-sm font-semibold text-muted">{label}</p>
      <p className="mt-2 text-3xl font-bold text-ink">{value}</p>
    </div>
  )
}

function FieldWorkerDashboard() {
  const { messages } = useLanguage()
  const { session, logout } = useAuth()
  const navigate = useNavigate()
  const fw = messages.fieldWorker
  const [data, setData] = useState<WorkerDashboard | null>(null)
  const [pendingSync, setPendingSync] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine)

  useEffect(() => {
    const refreshPending = async () => {
      const drafts = await listOfflineDrafts()
      setPendingSync(drafts.filter((d) => !d.synced).length)
    }
    const onOnline = () => {
      setOnline(true)
      void syncOfflineDrafts().then(() => refreshPending())
    }
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    if (navigator.onLine) {
      void syncOfflineDrafts().then(() => refreshPending())
    }
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  useEffect(() => {
    let active = true
    void Promise.all([fieldWorkerService.dashboard(), listOfflineDrafts()]).then(
      ([result, drafts]) => {
        if (!active) return
        if (!result.ok) {
          setError(result.message || fw.loadError)
          return
        }
        setData({
          ...result.value,
          stats: {
            ...result.value.stats,
            pendingSynchronisation: drafts.filter((d) => !d.synced).length,
          },
        })
        setPendingSync(drafts.filter((d) => !d.synced).length)
      },
    )
    return () => {
      active = false
    }
  }, [fw.loadError])

  if (!session || session.role !== 'field-worker') return null

  async function onLogout() {
    await clearOfflineDrafts()
    await logout()
    navigate('/')
  }

  const actions = [
    { to: '/field-worker/individuals/new', label: fw.addNewFamily, icon: UserPlus },
    { to: '/field-worker/individuals', label: fw.myAssignedFamilies, icon: FolderSearch },
    { to: '/field-worker/individuals', label: fw.assistFamily, icon: HandHelping },
    { to: '/field-worker/claims/new', label: fw.prepareClaim, icon: ClipboardList },
    { to: '/field-worker/assistance', label: fw.continueAssistance, icon: RefreshCw },
  ]

  return (
    <section className="pb-14 sm:pb-20">
      <div className="border-b border-line/80 bg-[linear-gradient(105deg,rgb(255_249_238)_0%,rgb(232_247_239)_100%)]">
        <PageContainer>
          <div className="flex flex-col gap-4 py-8 sm:flex-row sm:items-end sm:justify-between sm:py-10">
            <div>
              <p className="text-base font-semibold text-forest">{messages.appName}</p>
              <h1 className="mt-2 text-3xl font-bold text-ink sm:text-4xl">
                {fw.welcome.replace('{name}', session.name)}
              </h1>
              <p className="mt-2 text-base text-muted">{formatMobile(session.mobile)}</p>
              {session.workerId ? (
                <p className="mt-1 text-base font-semibold text-ink">{session.workerId}</p>
              ) : null}
              <p className="mt-3 text-sm font-semibold text-muted">
                {networkStatusLabel(online)}
                {data?.lastSuccessfulSyncAt
                  ? ` · ${fw.lastSync}: ${formatUploadDate(data.lastSuccessfulSyncAt, 'en')}`
                  : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void onLogout()}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-control border border-line bg-white px-4 text-base font-bold text-ink"
            >
              <LogOut className="h-4 w-4" aria-hidden />
              {messages.auth.logout}
            </button>
          </div>
        </PageContainer>
      </div>

      <PageContainer className="pt-6 sm:pt-8">
        {error ? (
          <p role="alert" className="mb-4 text-base font-semibold text-saffron">
            {error}
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label={fw.assignedFamilies} value={data?.stats.assignedFamilies ?? 0} />
          <StatCard label={fw.activeCases} value={data?.stats.activeAssistanceCases ?? 0} />
          <StatCard label={fw.pendingFollowUps} value={data?.stats.pendingFollowUps ?? 0} />
          <StatCard label={fw.pendingSync} value={pendingSync} />
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {actions.map((action) => {
            const Icon = action.icon
            return (
              <Link
                key={action.label}
                to={action.to}
                className="flex min-h-20 items-center gap-3 rounded-[1.25rem] border border-line bg-white px-4 py-4 text-left shadow-soft"
              >
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-forest/10 text-forest">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="text-lg font-bold text-ink">{action.label}</span>
              </Link>
            )
          })}
        </div>

        <section className="mt-8 rounded-[1.25rem] border border-line bg-white p-5">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-forest" aria-hidden />
            <h2 className="text-xl font-bold text-ink">{fw.recentActivity}</h2>
          </div>
          <ul className="mt-4 divide-y divide-line/70">
            {(data?.recentActivity ?? []).length === 0 ? (
              <li className="py-3 text-base text-muted">{fw.noActivity}</li>
            ) : (
              data?.recentActivity.map((item) => (
                <li key={item.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-base font-bold text-ink">{item.individual.fullName}</p>
                    <p className="text-sm text-muted">
                      {item.assistanceType.replaceAll('_', ' ')} · {item.status.replaceAll('_', ' ')}
                    </p>
                    <p className="text-sm text-muted">
                      {formatUploadDate(item.lastUpdatedAt, 'en')}
                    </p>
                  </div>
                  <Link
                    to={`/field-worker/individuals/${item.individual.id}`}
                    className="inline-flex min-h-10 items-center justify-center rounded-control bg-forest px-4 text-sm font-bold text-white"
                  >
                    {fw.continue}
                  </Link>
                </li>
              ))
            )}
          </ul>
        </section>
      </PageContainer>
    </section>
  )
}
