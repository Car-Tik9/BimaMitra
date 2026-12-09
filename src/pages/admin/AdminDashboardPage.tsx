import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import {
  assignmentService,
  type AdminAssignment,
  type AdminIndividual,
  type AdminWorker,
} from '@/assignments/AssignmentService'
import { formatMobile } from '@/auth/AuthenticationService'
import { useAuth } from '@/auth/AuthProvider'
import { RoleGuard } from '@/components/auth/RoleGuard'
import { fieldInputClass, fieldBorder } from '@/components/auth/Field'
import { PageContainer } from '@/components/PageContainer'
export function AdminDashboardPage() {
  return (
    <RoleGuard role="admin">
      <AdminDashboard />
    </RoleGuard>
  )
}

function AdminDashboard() {
  const { session, logout } = useAuth()
  const navigate = useNavigate()
  const [individuals, setIndividuals] = useState<AdminIndividual[]>([])
  const [workers, setWorkers] = useState<AdminWorker[]>([])
  const [assignments, setAssignments] = useState<AdminAssignment[]>([])
  const [history, setHistory] = useState<AdminAssignment[]>([])
  const [search, setSearch] = useState('')
  const [district, setDistrict] = useState('')
  const [selectedIndividualId, setSelectedIndividualId] = useState('')
  const [selectedWorkerId, setSelectedWorkerId] = useState('')
  const [suggestions, setSuggestions] = useState<
    Array<{ id: string; fullName: string; workerId: string | null; matchLevel: string }>
  >([])
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function refresh() {
    const [familyResult, workerResult, activeResult, historyResult] = await Promise.all([
      assignmentService.searchIndividuals({
        search: search || undefined,
        district: district || undefined,
      }),
      assignmentService.listWorkers(),
      assignmentService.listAssignments({ status: 'ACTIVE' }),
      assignmentService.listAssignments({ history: true }),
    ])
    if (!familyResult.ok || !workerResult.ok || !activeResult.ok || !historyResult.ok) {
      setError('Could not load assignment management data.')
      return
    }
    setIndividuals(familyResult.value.items)
    setWorkers(workerResult.value.items)
    setAssignments(activeResult.value.items)
    setHistory(historyResult.value.items)
    setError(null)
  }

  useEffect(() => {
    void refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initial load
  }, [])

  async function loadSuggestions(individualId: string) {
    setSelectedIndividualId(individualId)
    const result = await assignmentService.suggestWorkers(individualId)
    if (!result.ok) {
      setSuggestions([])
      return
    }
    setSuggestions(result.value.items)
  }

  async function onAssign(reassign: boolean) {
    if (!selectedIndividualId || !selectedWorkerId) {
      setError('Select an individual and a field worker.')
      return
    }
    setBusy(true)
    setNotice(null)
    const result = reassign
      ? await assignmentService.reassign({
          individualId: selectedIndividualId,
          fieldWorkerId: selectedWorkerId,
        })
      : await assignmentService.assign({
          individualId: selectedIndividualId,
          fieldWorkerId: selectedWorkerId,
          assignmentType: suggestions.some((s) => s.id === selectedWorkerId)
            ? 'GEOGRAPHICAL'
            : 'MANUAL',
        })
    setBusy(false)
    if (!result.ok) {
      setError(result.message || 'Assignment failed.')
      return
    }
    setNotice(reassign ? 'Individual reassigned.' : 'Individual assigned.')
    await refresh()
  }

  if (!session || session.role !== 'admin') return null

  return (
    <section className="pb-14 sm:pb-20">
      <div className="border-b border-line/80 bg-[linear-gradient(105deg,rgb(255_249_238)_0%,rgb(232_247_239)_100%)]">
        <PageContainer>
          <div className="flex flex-col gap-4 py-8 sm:flex-row sm:items-end sm:justify-between sm:py-10">
            <div>
              <p className="text-base font-semibold text-forest">BimaMitra Admin</p>
              <h1 className="mt-2 text-3xl font-bold text-ink">Assignment management</h1>
              <p className="mt-2 text-base text-muted">{session.name}</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await logout()
                navigate('/')
              }}
              className="inline-flex min-h-11 items-center gap-2 rounded-control border border-line bg-white px-4 text-sm font-bold text-ink"
            >
              <LogOut className="h-4 w-4" aria-hidden />
              Sign out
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
        {notice ? (
          <p role="status" className="mb-4 text-base font-semibold text-forest">
            {notice}
          </p>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-[1.25rem] border border-line bg-white p-5 shadow-soft">
            <h2 className="text-xl font-bold text-ink">Assign / reassign</h2>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search individual name"
                className={`${fieldInputClass} ${fieldBorder(false)}`}
              />
              <input
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="District filter"
                className={`${fieldInputClass} ${fieldBorder(false)}`}
              />
              <button
                type="button"
                onClick={() => void refresh()}
                className="inline-flex min-h-11 items-center justify-center rounded-control bg-forest px-4 text-sm font-bold text-white"
              >
                Search
              </button>
            </div>

            <ul className="max-h-56 space-y-2 overflow-y-auto">
              {individuals.map((family) => (
                <li key={family.id}>
                  <button
                    type="button"
                    onClick={() => void loadSuggestions(family.id)}
                    className={`w-full rounded-control border px-3 py-2 text-left ${
                      selectedIndividualId === family.id
                        ? 'border-forest bg-forest/5'
                        : 'border-line bg-ivory/40'
                    }`}
                  >
                    <p className="font-semibold text-ink">{family.fullName}</p>
                    <p className="text-sm text-muted">
                      {formatMobile(family.mobile)} ·{' '}
                      {[family.village, family.district].filter(Boolean).join(', ') || '—'}
                    </p>
                    <p className="text-xs text-muted">
                      {family.activeAssignment
                        ? `Assigned to ${family.activeAssignment.fieldWorkerName}`
                        : 'Unassigned'}
                    </p>
                  </button>
                </li>
              ))}
            </ul>

            <label className="block text-sm font-semibold text-ink">
              Field worker
              <select
                value={selectedWorkerId}
                onChange={(e) => setSelectedWorkerId(e.target.value)}
                className={`mt-1 ${fieldInputClass} ${fieldBorder(false)}`}
              >
                <option value="">Select worker</option>
                {workers.map((worker) => (
                  <option key={worker.id} value={worker.id}>
                    {worker.fullName} ({worker.workerId || 'no ID'})
                  </option>
                ))}
              </select>
            </label>

            {suggestions.length ? (
              <div>
                <p className="text-sm font-semibold text-ink">Geographical suggestions</p>
                <ul className="mt-2 space-y-1">
                  {suggestions.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedWorkerId(item.id)}
                        className="text-sm font-semibold text-forest underline"
                      >
                        {item.fullName} · match {item.matchLevel}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                disabled={busy}
                onClick={() => void onAssign(false)}
                className="inline-flex min-h-11 items-center justify-center rounded-control bg-forest px-4 text-sm font-bold text-white disabled:opacity-60"
              >
                Assign individual
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onAssign(true)}
                className="inline-flex min-h-11 items-center justify-center rounded-control border border-line bg-white px-4 text-sm font-bold text-ink disabled:opacity-60"
              >
                Reassign individual
              </button>
            </div>
          </div>

          <div className="space-y-4 rounded-[1.25rem] border border-line bg-white p-5 shadow-soft">
            <h2 className="text-xl font-bold text-ink">Active assignments</h2>
            <ul className="max-h-72 space-y-2 overflow-y-auto">
              {assignments.map((row) => (
                <li key={row.id} className="rounded-control border border-line p-3">
                  <p className="font-semibold text-ink">
                    {row.individual.fullName} → {row.fieldWorker.fullName}
                  </p>
                  <p className="text-sm text-muted">
                    {row.assignmentType} · {[row.individual.village, row.individual.district]
                      .filter(Boolean)
                      .join(', ') || '—'}
                  </p>
                </li>
              ))}
            </ul>

            <h2 className="pt-2 text-xl font-bold text-ink">Assignment history</h2>
            <ul className="max-h-56 space-y-2 overflow-y-auto">
              {history.map((row) => (
                <li key={row.id} className="rounded-control border border-line p-3 text-sm">
                  <p className="font-semibold text-ink">
                    {row.individual.fullName} → {row.fieldWorker.fullName}
                  </p>
                  <p className="text-muted">
                    {row.status} · {row.assignmentType} · {row.assignedAt.slice(0, 10)}
                    {row.endedAt ? ` → ${row.endedAt.slice(0, 10)}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </PageContainer>
    </section>
  )
}
