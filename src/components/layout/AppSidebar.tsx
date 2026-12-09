import { useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  ClipboardList,
  FileText,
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
import { brand } from '@/branding/config'
import { useLanguage } from '@/i18n/LanguageProvider'
import { cn } from '@/lib/cn'

type NavItem = {
  label: string
  to: string
  icon: typeof LayoutDashboard
  match?: (pathname: string, search: string) => boolean
}

function dashboardSection(search: string) {
  const section = new URLSearchParams(search).get('section')
  if (
    section === 'overview' ||
    section === 'policies' ||
    section === 'renewals' ||
    section === 'claims' ||
    section === 'help'
  ) {
    return section
  }
  return 'overview'
}

export function AppSidebar() {
  const { session } = useAuth()
  const { messages } = useLanguage()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  const items = useMemo<NavItem[]>(() => {
    if (!session) return []
    if (session.role === 'individual') {
      return [
        {
          label: messages.dashboard.overview,
          to: '/individual/dashboard?section=overview',
          icon: LayoutDashboard,
          match: (pathname, search) =>
            pathname.startsWith('/individual/dashboard') && dashboardSection(search) === 'overview',
        },
        {
          label: messages.dashboard.policies,
          to: '/individual/dashboard?section=policies',
          icon: ShieldCheck,
          match: (pathname, search) =>
            pathname.includes('/policies') ||
            pathname.includes('/coverage') ||
            (pathname.startsWith('/individual/dashboard') && dashboardSection(search) === 'policies'),
        },
        {
          label: messages.dashboard.claims,
          to: '/individual/dashboard?section=claims',
          icon: ClipboardList,
          match: (pathname, search) =>
            pathname.includes('/claims') ||
            pathname.includes('/assistance') ||
            (pathname.startsWith('/individual/dashboard') && dashboardSection(search) === 'claims'),
        },
        {
          label: messages.dashboard.help,
          to: '/individual/dashboard?section=help',
          icon: HandHelping,
          match: (pathname, search) =>
            pathname.startsWith('/individual/dashboard') && dashboardSection(search) === 'help',
        },
        {
          label: messages.dashboard.renewals,
          to: '/individual/renewal-reminders',
          icon: FileText,
          match: (pathname, search) =>
            pathname.includes('/renewal') ||
            (pathname.startsWith('/individual/dashboard') && dashboardSection(search) === 'renewals'),
        },
      ]
    }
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
  }, [session, messages])

  if (!session || items.length === 0) return null

  const nav = (
    <nav aria-label="Primary" className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 px-3 py-4">
        {!collapsed ? (
          <p className="truncate px-1 text-sm font-bold tracking-wide text-white/90">{brand.appName}</p>
        ) : (
          <span className="sr-only">{brand.appName}</span>
        )}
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
      <button
        type="button"
        className="fixed bottom-4 left-4 z-40 grid h-12 w-12 place-items-center rounded-full bg-indigo text-white shadow-soft lg:hidden"
        onClick={() => setMobileOpen(true)}
        aria-label="Open navigation"
      >
        <Menu className="h-5 w-5" />
      </button>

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
          'bm-sidebar fixed inset-y-0 left-0 z-50 w-[16.5rem] transform transition lg:static lg:z-0 lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
          collapsed ? 'lg:w-[4.75rem]' : 'lg:w-[16.5rem]',
        )}
      >
        {nav}
      </aside>
    </>
  )
}
