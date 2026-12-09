import { CloudOff, LogIn, RefreshCw, TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLanguage } from '@/i18n/LanguageProvider'
import { getSyncStatus, onSyncStatus, syncNow, type SyncStatus } from '@/offline/sync'

/**
 * One line under the header while changes are saved on this phone but not yet sent.
 * Hidden when everything is sent.
 */
export function SyncStatusBar() {
  const { locale } = useLanguage()
  const [status, setStatus] = useState<SyncStatus>(getSyncStatus)
  useEffect(() => onSyncStatus(setStatus), [])
  if (!status.pending && !status.failed) return null

  const te = locale === 'te'
  const t = (en: string, teText: string) => (te ? teText : en)
  const n = status.pending
  const line =
    status.state === 'syncing'
      ? t(`Sending ${n} saved change${n === 1 ? '' : 's'}…`, `${n} మార్పులు పంపుతున్నాం…`)
      : status.state === 'signin'
        ? t(`${n} change${n === 1 ? '' : 's'} saved on this phone. Please sign in again to send them.`, `${n} మార్పులు ఈ ఫోన్‌లో ఉన్నాయి. పంపడానికి మళ్ళీ సైన్ ఇన్ చేయండి.`)
        : n
          ? t(`${n} change${n === 1 ? '' : 's'} saved on this phone. They will be sent when you are connected.`, `${n} మార్పులు ఈ ఫోన్‌లో సేవ్ అయ్యాయి. ఇంటర్నెట్ వచ్చినప్పుడు పంపుతాం.`)
          : ''
  const Icon = status.state === 'syncing' ? RefreshCw : status.state === 'signin' ? LogIn : CloudOff

  return (
    <div role="status" className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-1">
        {n ? (
          <span className="flex items-center gap-2">
            <Icon className={status.state === 'syncing' ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden />
            {line}
          </span>
        ) : null}
        {status.failed ? (
          <span className="flex items-center gap-2">
            <TriangleAlert className="h-4 w-4" aria-hidden />
            {t(`${status.failed} change${status.failed === 1 ? ' was' : 's were'} not accepted by the server. Kept on this phone; please ask your field worker.`, `${status.failed} మార్పులను సర్వర్ అంగీకరించలేదు. ఈ ఫోన్‌లో ఉంచాం; ఫీల్డ్ వర్కర్‌ను అడగండి.`)}
          </span>
        ) : null}
        {n && status.state !== 'syncing' && status.state !== 'signin' ? (
          <button type="button" onClick={() => void syncNow()} className="font-semibold underline">
            {t('Try now', 'ఇప్పుడు ప్రయత్నించండి')}
          </button>
        ) : null}
      </div>
    </div>
  )
}
