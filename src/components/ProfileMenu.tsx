import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDown, LogOut, UserRound } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/AuthProvider'
import { fill } from '@/auth/text'
import { useLanguage } from '@/i18n/LanguageProvider'
import { cn } from '@/lib/cn'

const ICON = 'h-[1.125rem] w-[1.125rem]'

export function ProfileMenu() {
  const { session, logout } = useAuth()
  const { messages } = useLanguage()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  if (!session) return null

  async function onLogout() {
    setOpen(false)
    await logout()
    navigate('/')
  }

  const profileHome =
    session.role === 'individual'
      ? '/individual/dashboard'
      : session.role === 'field-worker'
        ? '/field-worker/dashboard'
        : '/admin/dashboard'

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        title={fill(messages.dashboard.profileLabel, { name: session.name })}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          'inline-flex min-h-11 max-w-[12rem] items-center gap-2 rounded-control border border-line bg-white px-2.5 text-ink transition hover:bg-indigo-light/60 sm:px-3',
          open && 'border-indigo-secondary/40 bg-indigo-light/50',
        )}
      >
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-indigo-light text-indigo">
          <UserRound className={ICON} aria-hidden strokeWidth={2.25} />
        </span>
        <span className="hidden min-w-0 truncate text-sm font-semibold sm:inline">{session.name}</span>
        <ChevronDown className={cn('hidden h-4 w-4 shrink-0 text-muted sm:inline', open && 'rotate-180')} aria-hidden />
      </button>

      {open ? (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 z-40 mt-2 w-56 overflow-hidden rounded-control border border-line bg-white py-1 shadow-soft"
        >
          <div className="border-b border-line px-3 py-2.5">
            <p className="truncate text-sm font-bold text-ink">{session.name}</p>
            <p className="truncate text-xs text-muted">
              {session.role === 'individual'
                ? messages.home.familyRole
                : session.role === 'field-worker'
                  ? messages.home.workerRole
                  : 'Admin'}
            </p>
          </div>
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-semibold text-ink hover:bg-indigo-light"
            onClick={() => {
              setOpen(false)
              navigate(profileHome)
            }}
          >
            <UserRound className={ICON} aria-hidden />
            {messages.dashboard.overview}
          </button>
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-semibold text-ink hover:bg-indigo-light"
            onClick={() => void onLogout()}
          >
            <LogOut className={ICON} aria-hidden />
            {messages.auth.logout}
          </button>
        </div>
      ) : null}
    </div>
  )
}
