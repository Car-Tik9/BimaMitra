import { tri } from '@/i18n/pick'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { HandHelping, BotMessageSquare, ShieldCheck, Landmark, X } from 'lucide-react'
import { useAuth } from '@/auth/AuthProvider'
import { useLanguage } from '@/i18n/LanguageProvider'

/** Floating chat button in the bottom-right corner of the family pages, with suggested things to ask. */
export function ChatLauncher() {
  const { session } = useAuth()
  const { locale } = useLanguage()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const t = tri(locale)

  useEffect(() => setOpen(false), [pathname])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    const onDown = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
    }
  }, [open])

  const onFamilyPage = pathname.startsWith('/individual') && !pathname.startsWith('/individual/assistant')
  if (session?.role !== 'individual' || !onFamilyPage) return null

  const options = [
    {
      icon: Landmark,
      label: t('I have no insurance. Show me schemes', 'నాకు బీమా లేదు. పథకాలు చూపించండి', 'मेरे पास बीमा नहीं है। योजनाएँ दिखाएँ'),
      to: '/individual/assistant?start=schemes',
    },
    {
      icon: ShieldCheck,
      label: t('Ask about my policy', 'నా పాలసీ గురించి అడగండి', 'मेरी पॉलिसी के बारे में पूछें'),
      to: '/individual/assistant?start=policy',
    },
    {
      icon: HandHelping,
      label: t('Talk to someone', 'ఎవరితోనైనా మాట్లాడాలి', 'किसी से बात करें'),
      to: '/individual/assistant?start=help',
    },
  ]

  return (
    // Phones have Ask Saathi in the bottom bar, so the floating button is for larger screens only.
    <div ref={box} className="fixed right-4 bottom-4 z-40 hidden flex-col items-end gap-3 sm:right-6 sm:bottom-6 lg:flex">
      {open ? (
        <div
          role="dialog"
          aria-label={t('Ask Saathi suggestions', 'Ask Saathi సూచనలు', 'Ask Saathi सुझाव')}
          className="w-[min(20rem,calc(100vw-2rem))] rounded-[1.25rem] border border-line bg-white p-4 shadow-[0_18px_40px_-18px_rgb(21_35_30_/_0.55)]"
        >
          <p className="text-lg font-bold text-ink">{t('How can I help?', 'నేను ఎలా సహాయం చేయగలను?', 'मैं कैसे मदद करूँ?')}</p>
          <div className="mt-3 grid gap-2">
            {options.map(({ icon: Icon, label, to }) => (
              <button
                key={to}
                type="button"
                onClick={() => navigate(to)}
                className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-control border border-forest/30 bg-ivory px-3 text-left text-base font-bold text-forest transition hover:bg-forest/10"
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden />
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigate('/individual/assistant')}
              className="min-h-11 cursor-pointer text-base font-bold text-forest underline"
            >
              {t('Open full Ask Saathi', 'పూర్తి Ask Saathi తెరువు', 'पूरा Ask Saathi खोलें')}
            </button>
          </div>
        </div>
      ) : null}
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open ? t('Close Ask Saathi menu', 'Ask Saathi మెనూ మూసివేయి', 'Ask Saathi मेनू बंद करें') : t('Open Ask Saathi menu', 'Ask Saathi మెనూ తెరువు', 'Ask Saathi मेनू खोलें')}
        className="inline-flex min-h-14 cursor-pointer items-center gap-2 rounded-full bg-forest px-5 text-base font-bold text-white shadow-[0_12px_28px_-10px_rgb(21_35_30_/_0.7)] transition hover:bg-forest/95"
      >
        {open ? <X className="h-6 w-6" aria-hidden /> : <BotMessageSquare className="h-6 w-6" aria-hidden />}
        {t('Ask Saathi', 'Ask Saathi', 'Ask Saathi')}
      </button>
    </div>
  )
}
