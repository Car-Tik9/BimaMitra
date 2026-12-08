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
        'flex w-fit border border-line bg-white',
        compact ? 'rounded-full p-0.5' : 'rounded-control p-1',
      )}
    >
      <LanguageButton
        label={messages.localeEnglish}
        active={locale === 'en'}
        compact={compact}
        onClick={() => setLocale('en')}
      />
      <LanguageButton
        label={messages.localeTelugu}
        active={locale === 'te'}
        compact={compact}
        onClick={() => setLocale('te' satisfies Locale)}
      />
    </div>
  )
}

function LanguageButton({
  label,
  active,
  compact,
  onClick,
}: {
  label: string
  active: boolean
  compact: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'cursor-pointer font-semibold',
        compact ? 'min-h-10 rounded-full px-3.5 text-base' : 'min-h-12 rounded-[0.65rem] px-4 text-lg',
        active ? 'bg-forest text-white' : 'text-ink hover:bg-ivory',
      )}
    >
      {label}
    </button>
  )
}
