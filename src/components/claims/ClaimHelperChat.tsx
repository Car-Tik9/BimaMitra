import { tri } from '@/i18n/pick'
import { writtenBy } from '@/agent/writtenBy'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { BookOpenCheck, CircleHelp, LoaderCircle, MessagesSquare, Send, Sparkles } from 'lucide-react'
import type { ClaimContext } from '@/claims/claimHelper'
import { askClaimHelper, type HelperReply } from '@/claims/claimHelperClient'
import { HeardBar, HoldToSpeakButton, SpeechLanguageSelect, VoiceStatus } from '@/components/voice/HoldToSpeak'
import { useHoldToSpeak } from '@/voice/useHoldToSpeak'

type Lang = 'en' | 'te' | 'hi'
type Msg = { id: number; role: 'user'; text: string } | { id: number; role: 'bot'; reply: HelperReply }

const LEVEL = {
  rules: { icon: BookOpenCheck, en: 'From your claim details', te: 'మీ క్లెయిమ్ వివరాల నుండి', hi: 'आपके क्लेम विवरण से' },
  ai: { icon: Sparkles, en: 'AI explanation, please verify', te: 'AI వివరణ, దయచేసి సరిచూడండి', hi: 'AI की व्याख्या, कृपया जाँच लें' },
  unsure: { icon: CircleHelp, en: 'Not sure', te: 'ఖచ్చితంగా తెలియదు', hi: 'पक्का नहीं पता' },
} as const

const SUGGESTIONS = {
  en: ['What documents do I still need?', 'What is the deadline?', 'Is my claim ready?', 'What should I do next?'],
  te: ['ఇంకా ఏ పత్రాలు కావాలి?', 'గడువు ఎప్పుడు?', 'నా క్లెయిమ్ సిద్ధమా?', 'తర్వాత ఏమి చేయాలి?'],
  hi: ['अभी कौन से दस्तावेज़ चाहिए?', 'आख़िरी तारीख क्या है?', 'क्या मेरा क्लेम तैयार है?', 'आगे क्या करूँ?'],
}

/** Claim assistance C-5: questions about this claim. Rules first, then the AI, then "not sure". */
export function ClaimHelperChat({ ctx, policyId, lang, incoming }: { ctx: ClaimContext; policyId: string | null; lang: Lang; incoming?: { question: string; n: number } | null }) {
  const t = tri(lang)
  const [messages, setMessages] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [heard, setHeard] = useState('')
  const [busy, setBusy] = useState(false)
  const nextId = useRef(1)
  const sectionRef = useRef<HTMLElement>(null)
  const voice = useHoldToSpeak((text) => {
    setInput(text)
    setHeard(text)
  }, busy)

  async function ask(raw: string) {
    const question = raw.trim()
    if (!question || busy) return
    setInput('')
    setHeard('')
    setMessages((m) => [...m, { id: nextId.current++, role: 'user', text: question }])
    setBusy(true)
    const reply = await askClaimHelper(question, ctx, policyId, lang)
    setBusy(false)
    setMessages((m) => [...m, { id: nextId.current++, role: 'bot', reply }])
  }

  // "Ask about this" from the next-steps list.
  const askRef = useRef(ask)
  useEffect(() => {
    askRef.current = ask
  })
  useEffect(() => {
    if (!incoming) return
    sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    void askRef.current(incoming.question)
  }, [incoming])

  function submit(event: FormEvent) {
    event.preventDefault()
    void ask(input)
  }

  return (
    <section ref={sectionRef} className="rounded-[1.25rem] border border-line bg-white p-4 shadow-soft sm:p-5">
      <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
        <MessagesSquare className="h-5 w-5 text-forest" aria-hidden />
        {t('Ask about this claim', 'ఈ క్లెయిమ్ గురించి అడగండి', 'इस क्लेम के बारे में पूछें')}
      </h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {SUGGESTIONS[lang].map((s) => (
          <button key={s} type="button" disabled={busy} onClick={() => void ask(s)} className="min-h-10 rounded-full border border-line bg-white px-3 text-sm font-semibold text-ink hover:border-forest disabled:opacity-50">
            {s}
          </button>
        ))}
      </div>
      {messages.length ? (
        <div className="mt-3 flex max-h-[26rem] flex-col gap-2 overflow-y-auto" aria-live="polite">
          {messages.map((m) => {
            if (m.role === 'user')
              return (
                <p key={m.id} className="max-w-[85%] self-end rounded-2xl rounded-br-md bg-forest px-3 py-2 text-base text-white">
                  {m.text}
                </p>
              )
            const level = LEVEL[m.reply.level]
            const Icon = level.icon
            return (
              <div key={m.id} className="max-w-[92%] self-start rounded-2xl rounded-bl-md bg-ivory px-3 py-2">
                <p className="whitespace-pre-line text-base text-ink">{m.reply.text}</p>
                {m.reply.sources.length ? (
                  <details className="mt-1">
                    <summary className="cursor-pointer text-xs font-bold text-forest">{t('Where this came from', 'ఇది ఎక్కడి నుంచి వచ్చింది', 'यह कहाँ से आया')}</summary>
                    <ul className="mt-1 space-y-1">
                      {m.reply.sources.map((s) => (
                        <li key={s.n} className="rounded-control bg-white p-2 text-xs text-ink">
                          [{s.n}] {s.text}
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
                <p className="mt-1 flex items-center gap-1 text-xs text-muted">
                  <Icon className="h-3.5 w-3.5" aria-hidden />
                  {t(level.en, level.te, level.hi)}
                  {m.reply.level === 'ai' ? writtenBy(m.reply.by, lang) : ''}
                </p>
              </div>
            )
          })}
          {busy ? (
            <p className="flex items-center gap-2 self-start text-sm text-muted">
              <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
              {t('Looking at your claim…', 'మీ క్లెయిమ్ చూస్తున్నాను…', 'आपका क्लेम देख रहे हैं…')}
            </p>
          ) : null}
        </div>
      ) : null}
      {heard ? (
        <div className="mt-3">
          <HeardBar lang={lang} onSend={() => void ask(input)} onRetry={() => {
            setInput('')
            setHeard('')
          }} />
        </div>
      ) : null}
      <form onSubmit={submit} className="mt-3 flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={500}
          aria-label={t('Your question about this claim', 'ఈ క్లెయిమ్ గురించి మీ ప్రశ్న', 'इस क्लेम के बारे में आपका सवाल')}
          placeholder={t('Ask about this claim', 'ఈ క్లెయిమ్ గురించి అడగండి', 'इस क्लेम के बारे में पूछें')}
          className="min-h-12 min-w-0 flex-1 rounded-control border border-line bg-ivory px-3 text-base text-ink"
        />
        <HoldToSpeakButton voice={voice} lang={lang} disabled={busy} />
        <button type="submit" disabled={busy || !input.trim()} aria-label={t('Send', 'పంపండి', 'भेजें')} className="grid min-h-12 w-12 shrink-0 place-items-center rounded-control bg-forest text-white disabled:opacity-50">
          <Send className="h-5 w-5" aria-hidden />
        </button>
      </form>
      <SpeechLanguageSelect voice={voice} lang={lang} />
      <VoiceStatus voice={voice} lang={lang} />
    </section>
  )
}
