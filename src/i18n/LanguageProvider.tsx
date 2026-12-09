import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react'
import { messages, type Locale, type Messages } from '@/i18n/messages'

const STORAGE_KEY = 'bimamitra.locale'

type LanguageContextValue = {
  locale: Locale
  messages: Messages
  setLocale: (locale: Locale | 'hi') => void
}

const LanguageContext = createContext<LanguageContextValue | null>(null)

function readLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'en' || saved === 'te') return saved
  } catch {
    // Private-mode storage can throw. English stays the default.
  }
  return 'en'
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(readLocale)

  function setLocale(next: Locale | 'hi') {
    // App chrome supports English/Telugu; Hindi is an individual preferred-language option.
    setLocaleState(next === 'hi' ? 'en' : next)
  }

  useLayoutEffect(() => {
    document.documentElement.lang = locale
    document.title = messages[locale].documentTitle
    try {
      localStorage.setItem(STORAGE_KEY, locale)
    } catch {
      // Keep the choice for this visit when storage is blocked.
    }
  }, [locale])

  return (
    <LanguageContext.Provider value={{ locale, messages: messages[locale], setLocale }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  const value = useContext(LanguageContext)
  if (!value) {
    throw new Error('useLanguage must be used within LanguageProvider')
  }
  return value
}
