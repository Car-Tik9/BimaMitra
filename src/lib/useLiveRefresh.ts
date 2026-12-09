import { useEffect, useRef } from 'react'

/**
 * Calls `refresh` every `ms` while the page is visible and the phone is online, and right away when the
 * person comes back to the app. Nothing runs in the background, to save battery and data on cheap phones.
 */
export function useLiveRefresh(refresh: () => unknown, ms: number, enabled = true) {
  const latest = useRef(refresh)
  useEffect(() => {
    latest.current = refresh
  })

  useEffect(() => {
    if (!enabled) return
    const run = () => {
      if (document.visibilityState === 'visible' && navigator.onLine !== false) void latest.current()
    }
    const id = window.setInterval(run, ms)
    const onVisible = () => document.visibilityState === 'visible' && run()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', run)
    window.addEventListener('online', run)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', run)
      window.removeEventListener('online', run)
    }
  }, [ms, enabled])
}
