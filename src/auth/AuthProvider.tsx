import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { authenticationService } from '@/auth/AuthenticationService'
import type { AuthSession } from '@/auth/types'
import { clearOfflineDrafts } from '@/fieldWorker/offlineDrafts'

type AuthContextValue = {
  session: AuthSession | null
  ready: boolean
  setSession: (session: AuthSession | null) => void
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSessionState] = useState<AuthSession | null>(() => authenticationService.readSession())
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let active = true
    void authenticationService.restoreSession().then((restored) => {
      if (!active) return
      setSessionState(restored)
      setReady(true)
    })
    return () => {
      active = false
    }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      ready,
      setSession: (next) => {
        if (next) {
          localStorage.setItem('bimamitra.session', JSON.stringify(next))
        } else {
          authenticationService.clearSession()
        }
        setSessionState(next)
      },
      logout: async () => {
        await authenticationService.logout()
        await clearOfflineDrafts()
        setSessionState(null)
      },
    }),
    [ready, session],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used within AuthProvider')
  return value
}
