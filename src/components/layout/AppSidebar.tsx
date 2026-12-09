import { useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  BotMessageSquare,
  CalendarClock,
  CircleHelp,
  ClipboardList,
  Compass,
  HandHelping,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import { useAuth } from '@/auth/AuthProvider'
import { useLanguage } from '@/i18n/LanguageProvider'
import { cn } from '@/lib/cn'

type NavItem = {
  label: string
  to: string
  icon: typeof LayoutDashboard
  match?: (pathname: string, search: string) => boolean
  /** Shown in the phone bottom bar (the rest are under "More"). */
  inBar?: boolean
  /** Shorter label for the phone bottom bar. */
  short?: string
}

type Messages = ReturnType<typeof useLanguage>['messages']

/**
 * The family's menu. Same items, order and icons on desktop (sidebar) and phones (bottom bar + More),
 * and each item has exactly one destination.
 */
export function individualItems(messages: Messages, locale: string): NavItem[] {
  const t = (en: string, te: string, hi: string) => (locale === 'te' ? te : locale === 'hi' ? hi : en)
  const onDashboard = (pathname: string) => pathname.startsWith('/individual/dashboard')
  return [
    {
      label: messages.dashboard.overview,
      short: t('Home', 'హోమ్', 'होम'),
      to: '/individual/dashboard',
      icon: LayoutDashboard,
      inBar: true,
      match: (pathname, search) => onDashboard(pathname) && dashboardSection(search) === 'overview',
    },
    {
      label: messages.dashboard.policies,
      short: t('Policies', 'పాలసీలు', 'पॉलिसी'),
      to: '/individual/dashboard?section=policies',
      icon: ShieldCheck,
      inBar: true,
      match: (pathname, search) =>
        pathname.includes('/policies') || pathname.includes('/coverage') || (onDashboard(pathname) && dashboardSection(search) === 'policies'),
    },
    {
      label: messages.dashboard.claims,
      short: t('Claims', 'క్లెయిమ్‌లు', 'क्लेम'),
      to: '/individual/claims',
      icon: ClipboardList,
      inBar: true,
      match: (pathname) => pathname.startsWith('/individual/claims') || pathname.startsWith('/individual/assistance/'),
    },
    {
      label: 'Ask Saathi',
      short: 'Ask Saathi',
      to: '/individual/assistant',
      icon: BotMessageSquare,
      inBar: true,
      match: (pathname) => pathname.startsWith('/individual/assistant'),
    },
    {
      label: messages.dashboard.renewals,
      to: '/individual/renewal-reminders',
      icon: CalendarClock,
      match: (pathname) => pathname.includes('/renewal') || pathname.includes('/notifications'),
    },
    {
      label: t('Life Plan', 'జీవిత ప్రణాళిక', 'जीवन योजना'),
      to: '/plan',
      icon: Compass,
      match: (pathname) => pathname === '/plan',
    },
    {
      label: messages.dashboard.help,
      to: '/individual/dashboard?section=help',
      icon: CircleHelp,
      match: (pathname, search) => onDashboard(pathname) && dashboardSection(search) === 'help',
    },
  ]
}

/** Phone bottom bar: the four main places plus "More" (opens the full menu). */
function MobileTabBar({ items, onMore, moreLabel }: { items: NavItem[]; onMore: () => void; moreLabel: string }) {
  const location = useLocation()
  const bar = items.filter((item) => item.inBar)
  const moreActive = items.some((item) => !item.inBar && item.match?.(location.pathname, location.search))
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="grid grid-cols-5">
        {bar.map((item) => {
          const Icon = item.icon
          const active = item.match?.(location.pathname, location.search) ?? false
          return (
            <li key={item.to}>
              <Link
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={cn('flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-[0.7rem] font-semibold', active ? 'text-indigo' : 'text-muted')}
              >
                <Icon className={cn('h-6 w-6', active && 'text-indigo-secondary')} aria-hidden />
                <span className="truncate">{item.short ?? item.label}</span>
              </Link>
            </li>
          )
        })}
        <li>
          <button
            type="button"
            onClick={onMore}
            className={cn('flex min-h-16 w-full flex-col items-center justify-center gap-1 px-1 text-[0.7rem] font-semibold', moreActive ? 'text-indigo' : 'text-muted')}
          >
            <Menu className="h-6 w-6" aria-hidden />
            <span>{moreLabel}</span>
          </button>
        </li>
      </ul>
    </nav>
  )
}

function dashboardSection(search: string) {
  const section = new URLSearchParams(search).get('section')
  return section === 'policies' || section === 'help' ? section : 'overview'
}

export function AppSidebar() {
  const { session } = useAuth()
  const { messages, locale } = useLanguage()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  const items = useMemo<NavItem[]>(() => {
    if (!session) return []
    if (session.role === 'individual') return individualItems(messages, locale)
    if (session.role === 'field-worker') {
      return [
        {
          label: messages.dashboard.overview,
          to: '/field-worker/dashboard',
          icon: LayoutDashboard,
          match: (pathname) => pathname === '/field-worker/dashboard',
        },
        {
          label: messages.fieldWorker.findFamily,
          to: '/field-worker/individuals',
          icon: Users,
          match: (pathname) => pathname.includes('/individuals'),
        },
        {
          label: messages.assistance.claimAssistance,
          to: '/field-worker/assistance',
          icon: HandHelping,
          match: (pathname) => pathname.includes('/assistance') || pathname.includes('/claims'),
        },
      ]
    }
    if (session.role === 'admin') {
      return [
        {
          label: 'Admin dashboard',
          to: '/admin/dashboard',
          icon: LayoutDashboard,
          match: (pathname) => pathname.startsWith('/admin'),
        },
      ]
    }
    return []
  }, [session, messages, locale])

  if (!session || items.length === 0) return null

  const nav = (
    <nav aria-label="Primary" className="flex h-full flex-col">
      <div className={cn('flex items-center gap-2 px-3 py-3', collapsed ? 'justify-center' : 'justify-end')}>
        <button
          type="button"
          className="hidden h-10 w-10 place-items-center rounded-control text-white/90 hover:bg-white/10 lg:grid"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
        >
          {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
        </button>
        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-control text-white/90 hover:bg-white/10 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <ul className="flex flex-1 flex-col gap-1 px-2 pb-4">
        {items.map((item) => {
          const Icon = item.icon
          const active = item.match
            ? item.match(location.pathname, location.search)
            : `${location.pathname}${location.search}` === item.to
          return (
            <li key={item.to + item.label}>
              <Link
                to={item.to}
                onClick={() => setMobileOpen(false)}
                title={item.label}
                className={cn(
                  'relative flex min-h-11 items-center gap-3 rounded-control px-3 text-sm font-semibold transition',
                  active
                    ? 'bg-white text-indigo shadow-soft'
                    : 'text-white/85 hover:bg-white/10 hover:text-white',
                  collapsed && 'justify-center px-0',
                )}
                aria-current={active ? 'page' : undefined}
              >
                {active ? (
                  <span
                    className="absolute top-1/2 left-0 h-6 w-1 -translate-y-1/2 rounded-r-full bg-amber"
                    aria-hidden
                  />
                ) : null}
                <Icon className={cn('h-5 w-5 shrink-0', active ? 'text-indigo-secondary' : 'text-white/80')} aria-hidden />
                {!collapsed ? <span className="truncate">{item.label}</span> : null}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )

  return (
    <>
      {session.role === 'individual' ? (
        <MobileTabBar items={items} onMore={() => setMobileOpen(true)} moreLabel={locale === 'te' ? 'మరిన్ని' : locale === 'hi' ? 'और' : 'More'} />
      ) : (
        <button
          type="button"
          className="fixed bottom-4 left-4 z-40 grid h-12 w-12 place-items-center rounded-full bg-indigo text-white shadow-soft lg:hidden"
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </button>
      )}

      {mobileOpen ? (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-ink/40 lg:hidden"
          aria-label="Close navigation overlay"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        className={cn(
          'bm-sidebar fixed inset-y-0 left-0 z-50 w-[16.5rem] transform overflow-y-auto transition lg:sticky lg:top-20 lg:z-0 lg:h-[calc(100svh-5rem)] lg:translate-x-0 lg:self-start',
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
          collapsed ? 'lg:w-[4.75rem]' : 'lg:w-[16.5rem]',
        )}
      >
        {nav}
      </aside>
    </>
  )
}
