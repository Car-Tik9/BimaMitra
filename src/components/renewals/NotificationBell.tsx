import { useEffect, useState } from 'react'
import { Bell } from 'lucide-react'
import { Link } from 'react-router-dom'
import { notificationService } from '@/renewals/RenewalService'
import { useLanguage } from '@/i18n/LanguageProvider'
import { useAuth } from '@/auth/AuthProvider'

export function NotificationBell() {
  const { messages } = useLanguage()
  const { session } = useAuth()
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (session?.role !== 'individual') return
    let active = true
    void notificationService.unreadCount().then((result) => {
      if (!active || !result.ok) return
      setCount(result.value.count)
    })
    const id = window.setInterval(() => {
      void notificationService.unreadCount().then((result) => {
        if (!active || !result.ok) return
        setCount(result.value.count)
      })
    }, 60_000)
    return () => {
      active = false
      window.clearInterval(id)
    }
  }, [session?.role])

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
