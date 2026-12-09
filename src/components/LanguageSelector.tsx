import { Languages } from 'lucide-react'
import { useLanguage } from '@/i18n/LanguageProvider'
import type { Locale } from '@/i18n/messages'
import { cn } from '@/lib/cn'

type LanguageSelectorProps = {
  compact?: boolean
}

export function LanguageSelector({ compact = false }: LanguageSelectorProps) {
  const { locale, setLocale, messages } = useLanguage()

  return (
    <div
      role="group"
      aria-label={messages.languageLabel}
      className={cn(
        'flex w-fit items-center border border-line bg-white',
        compact ? 'rounded-full p-0.5' : 'rounded-control p-1',
      )}
    >
      <span
        className={cn(
          'hidden place-items-center text-indigo sm:grid',
          compact ? 'h-9 w-8' : 'h-11 w-9',
        )}
        aria-hidden
      >
        <Languages className="h-[1.125rem] w-[1.125rem]" strokeWidth={2.25} />
      </span>
      <LanguageButton
        label={messages.localeEnglish}
        shortLabel="EN"
        active={locale === 'en'}
        compact={compact}
        onClick={() => setLocale('en')}
      />
      <LanguageButton
        label={messages.localeTelugu}
        shortLabel="తె"
        active={locale === 'te'}
        compact={compact}
        onClick={() => setLocale('te' satisfies Locale)}
      />
      <LanguageButton
        label={messages.fieldWorker.langHindi}
        shortLabel="हि"
        active={locale === 'hi'}
        compact={compact}
        onClick={() => setLocale('hi')}
      />
    </div>
  )
}

function LanguageButton({
  label,
  shortLabel,
  active,
  compact,
  onClick,
}: {
  label: string
  shortLabel: string
  active: boolean
  compact: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        'cursor-pointer font-semibold transition',
        compact ? 'min-h-10 rounded-full px-2 text-sm sm:px-3.5 sm:text-base' : 'min-h-12 rounded-[0.65rem] px-4 text-lg',
        active ? 'bg-indigo text-white shadow-soft' : 'text-muted hover:bg-indigo-light hover:text-ink',
      )}
    >
      <span className="sm:hidden">{shortLabel}</span>
      <span className="hidden sm:inline">{label}</span>
    </button>
  )
}
