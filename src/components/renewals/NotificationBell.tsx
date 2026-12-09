import { useEffect, useState } from 'react'
import { useLiveRefresh } from '@/lib/useLiveRefresh'
import { Bell } from 'lucide-react'
import { Link } from 'react-router-dom'
import { notificationService } from '@/renewals/RenewalService'
import { useLanguage } from '@/i18n/LanguageProvider'
import { useAuth } from '@/auth/AuthProvider'

export function NotificationBell() {
  const { messages } = useLanguage()
  const { session } = useAuth()
  const [count, setCount] = useState(0)

  const isIndividual = session?.role === 'individual'
  const refresh = async () => {
    const result = await notificationService.unreadCount()
    if (result.ok) setCount(result.value.count)
  }
  useEffect(() => {
    if (isIndividual) void refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- first load when the role is known
  }, [isIndividual])
  // New messages from the field worker show up within ~20 s while the app is open.
  useLiveRefresh(refresh, 20_000, isIndividual)

  if (session?.role !== 'individual') return null

  return (
    <Link
      to="/individual/notifications"
      aria-label={messages.renewals.notifications}
      className="relative inline-flex h-11 w-11 items-center justify-center rounded-control border border-line bg-white text-indigo transition hover:bg-indigo-light"
    >
      <Bell className="h-[1.125rem] w-[1.125rem]" aria-hidden strokeWidth={2.25} />
      {count > 0 ? (
        <span className="absolute -top-1 -right-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-amber px-1 text-xs font-bold text-ink">
          {count > 99 ? '99+' : count}
        </span>
      ) : null}
    </Link>
  )
}
