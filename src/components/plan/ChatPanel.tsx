
import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  BookOpen,
  Check,
  LoaderCircle,
  Mic,
  Square,
  Send,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react'

import { applyFields, buildLifePlan } from '@engine/index.ts'
import type {
  AnswerOption,
  Facts,
  Lang,
  LifePlan,
  Profile,
  Text,
} from '@engine/contracts.ts'
import { factsToPatch, type ExtractedFact } from '@engine/extract.ts'
import { composeReply, greeting } from '@engine/reply.ts'
import {
  askAgent,
  type AgentAnswer,
  type AgentReply,
  type PolicySummary,
} from '@/agent/agentClient'
import { cn } from '@/lib/cn'

type Message =
  | { id: number; role: 'user'; text: string }
  | { id: number; role: 'bot'; text: Text; options?: AnswerOption[] }
  | {
      id: number
      role: 'confirm'
      facts: ExtractedFact[]
      mode: AgentReply['mode']
      done: boolean
    }
  | {
      id: number
      role: 'answer'
      answer: AgentAnswer
      options?: AnswerOption[]
    }

const COPY = {
  placeholder: {
    en: 'Tell me about your family, or ask "explain PMFBY"',
    te: 'ఇక్కడ రాయండి, ఉదా. "నాకు 3 ఆవులు, 2 ఎకరాలు ఉన్నాయి"',
  },
  send: { en: 'Send', te: 'పంపండి' },
  understood: {
    en: 'Did I understand correctly? Untick anything wrong.',
    te: 'సరిగ్గా అర్థం చేసుకున్నానా? తప్పు ఉంటే టిక్ తీసేయండి.',
  },
  confirm: { en: 'Yes, use these', te: 'అవును, వాడండి' },
  nothing: {
    en: "I couldn't find family details in that. You can also tap an answer below.",
    te: 'అందులో కుటుంబ వివరాలు కనిపించలేదు. కింద ఉన్న సమాధానాన్ని కూడా నొక్కవచ్చు.',
  },
  thinking: { en: 'Reading…', te: 'చదువుతున్నాను…' },
  recording: {
    en: 'Listening… keep holding, release when you finish.',
    te: 'వింటున్నాను… నొక్కి పట్టుకోండి, మాట్లాడటం అయ్యాక వదలండి.',
  },
  holdToSpeak: { en: 'Hold to speak', te: 'నొక్కి పట్టి మాట్లాడండి' },
  tooShort: { en: 'Hold the button while you speak, then let go.', te: 'మాట్లాడుతున్నంత సేపు బటన్ నొక్కి పట్టుకోండి, తర్వాత వదలండి.' },
  heard: { en: 'Check what I heard. Fix it if needed, then send.', te: 'నేను విన్నది సరిచూడండి. అవసరమైతే సరిచేసి పంపండి.' },
  tryAgain: { en: 'Try again', te: 'మళ్లీ ప్రయత్నించండి' },
  transcribing: {
    en: 'Converting your voice into text...',
    te: 'మీ మాటలను టెక్స్ట్‌గా మారుస్తున్నాము...',
  },
  voiceError: {
    en: 'Voice processing failed. Please try again.',
    te: 'వాయిస్ ప్రాసెసింగ్ విఫలమైంది. మళ్లీ ప్రయత్నించండి.',
  },
  answerKind: {
    model: {
      en: 'Explained by the local AI, using only verified scheme information',
      te: 'ధృవీకరించిన పథక సమాచారంతో మాత్రమే స్థానిక AI వివరించింది',
    },
    summary: {
      en: 'Short summary from verified scheme information',
      te: 'ధృవీకరించిన పథక సమాచారం నుండి సంక్షిప్త వివరణ',
    },
  },
  sources: { en: 'Sources', te: 'ఆధారాలు' },
  listen: { en: 'Listen', te: 'వినండి' },
  mode: {
    llm: {
      en: 'Read by the local AI model',
      te: 'స్థానిక AI మోడల్ చదివింది',
    },
    rules: {
      en: 'AI model busy: read by keyword rules',
      te: 'AI బిజీగా ఉంది: కీవర్డ్ నియమాలతో చదివాం',
    },
    offline: {
      en: 'Offline: read on this phone',
      te: 'ఇంటర్నెట్ లేదు: ఈ ఫోన్‌లోనే చదివాం',
    },
  },
}

function speak(text: string, lang: Lang) {
  if (!window.speechSynthesis) return

  window.speechSynthesis.cancel()

  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = lang === 'te' ? 'te-IN' : 'en-IN'

  window.speechSynthesis.speak(utterance)
}

type Props = {
  profile: Profile
  plan: LifePlan
  lang: Lang
  onProfile: (profile: Profile) => void
  policies: PolicySummary[] | null
}

export function ChatPanel({
  profile,
  plan,
  lang,
  onProfile,
  policies,
}: Props) {
  const t = (x: Text) => x[lang]

  const nextId = useRef(1)
  const id = () => nextId.current++

  const [messages, setMessages] = useState<Message[]>(() => [
    {
      id: 0,
      role: 'bot',
      text: greeting(plan),
      options: plan.nextQuestion?.options,
    },
  ])

  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)

  // Whisper voice recording state
  const [recording, setRecording] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const [voiceError, setVoiceError] = useState('')

  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  /** Hold-to-speak: true while the button is held; the release may come before the mic is ready. */
  const holdingRef = useRef(false)
  const startedAtRef = useRef(0)
  /** Whisper's text, waiting for the person to check it before it is sent. */
  const [heard, setHeard] = useState('')

  const [unticked, setUnticked] = useState<Set<string>>(new Set())
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    })
  }, [messages, busy, transcribing])

  // Stop microphone resources if the chatbot is unmounted.
  useEffect(() => {
    return () => {
      if (recorderRef.current?.state === 'recording') {
        recorderRef.current.stop()
      }

      streamRef.current?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  /** Applies extracted facts to the existing family profile. */
  function apply(patch: Partial<Facts>) {
    const next = applyFields(profile, patch, 'CHAT')
    const after = buildLifePlan(next)

    onProfile(next)

    setMessages((m) => [
      ...m,
      {
        id: id(),
        role: 'bot',
        text: composeReply(plan, after),
        options: after.nextQuestion?.options,
      },
    ])
  }

  function tapOption(option: AnswerOption) {
    setMessages((m) => [
      ...m,
      { id: id(), role: 'user', text: t(option.label) },
    ])

    apply(option.patch)
  }

  /**
   * Shared chatbot submission function.
   * Both typed questions and Whisper transcripts use this same RAG + LLM flow.
   */
  async function submitQuestion(text: string) {
    const question = text.trim()

    if (!question || busy) return

    setMessages((m) => [
      ...m,
      { id: id(), role: 'user', text: question },
    ])

    setBusy(true)

    try {
      const result = await askAgent(
        question,
        profile,
        lang,
        policies,
      )

      const next: Message[] = []

      if (result.answer) {
        next.push({
          id: id(),
          role: 'answer',
          answer: result.answer,
          options: result.facts.length
            ? undefined
            : plan.nextQuestion?.options,
        })
      }

      if (result.facts.length) {
        setUnticked(new Set())

        next.push({
          id: id(),
          role: 'confirm',
          facts: result.facts,
          mode: result.mode,
          done: false,
        })
      }

      if (!next.length) {
        next.push({
          id: id(),
          role: 'bot',
          text: COPY.nothing,
          options: plan.nextQuestion?.options,
        })
      }

      setMessages((m) => [...m, ...next])
    } catch (error) {
      console.error('Chat request failed:', error)

      setMessages((m) => [
        ...m,
        {
          id: id(),
          role: 'bot',
          text: COPY.nothing,
        },
      ])
    } finally {
      setBusy(false)
    }
  }

  /** Handles normal typed questions. */
  async function send(event: FormEvent) {
    event.preventDefault()

    const text = input.trim()

    if (!text || busy || transcribing || recording) return

    setInput('')
    setHeard('')
    await submitQuestion(text)
  }

  /** Hold to speak: releasing the button stops recording. */
  function stopRecording() {
    holdingRef.current = false
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
  }

  /**
   * Hold to speak: starts recording while the button is held. The audio goes to the Whisper
   * service and the text is shown for checking before anything is sent.
   */
  async function startRecording() {
    if (busy || transcribing || recorderRef.current) return
    holdingRef.current = true
    setHeard('')

    try {
      setVoiceError('')

      if (
        !navigator.mediaDevices?.getUserMedia ||
        !window.MediaRecorder
      ) {
        throw new Error('Audio recording is not supported in this browser.')
      }

      // Ask permission to access the microphone.
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      })

      streamRef.current = stream

      // Prefer WebM with Opus encoding in Chrome.
      const mimeType = MediaRecorder.isTypeSupported(
        'audio/webm;codecs=opus',
      )
        ? 'audio/webm;codecs=opus'
        : ''

      const recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined,
      )

      recorderRef.current = recorder

      const audioChunks: BlobPart[] = []

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunks.push(event.data)
        }
      }

      recorder.onerror = (event) => {
        console.error('MediaRecorder error:', event)
        setVoiceError(t(COPY.voiceError))
      }

      recorder.onstop = async () => {
        setRecording(false)
        // A tap, not a hold: nothing useful was said.
        if (performance.now() - startedAtRef.current < 500) {
          setVoiceError(t(COPY.tooShort))
          stream.getTracks().forEach((track) => track.stop())
          streamRef.current = null
          recorderRef.current = null
          return
        }
        setTranscribing(true)

        try {
          const audioBlob = new Blob(audioChunks, {
            type: recorder.mimeType || 'audio/webm',
          })

          if (!audioBlob.size) {
            throw new Error('No audio was recorded.')
          }

          const formData = new FormData()

          formData.append(
            'audio',
            audioBlob,
            'recording.webm',
          )

          // Vite proxies this request to FastAPI port 8000.
          const response = await fetch('/voice/transcribe', {
            method: 'POST',
            body: formData,
          })

          if (!response.ok) {
            const errorData = await response
              .json()
              .catch(() => null)

            throw new Error(
              errorData?.detail || 'Whisper transcription failed.',
            )
          }

          const data: {
            text: string
            language?: string
            language_probability?: number
          } = await response.json()

          const transcript = data.text?.trim()

          if (!transcript) {
            throw new Error('No speech was detected.')
          }

          console.log('Whisper transcript:', transcript)
          console.log('Detected language:', data.language)

          // Don't send yet: speech recognition can mishear ("ill" → "still"). Show it for checking.
          setInput(transcript)
          setHeard(transcript)
        } catch (error) {
          console.error('Whisper transcription error:', error)
          setVoiceError(t(COPY.voiceError))
        } finally {
          setTranscribing(false)

          stream.getTracks().forEach((track) => track.stop())
          streamRef.current = null
          recorderRef.current = null
        }
      }

      recorder.start()
      startedAtRef.current = performance.now()
      setRecording(true)
      // Released while the microphone was still starting: stop right away.
      if (!holdingRef.current) recorder.stop()
    } catch (error) {
      console.error('Microphone access error:', error)

      setVoiceError(
        error instanceof Error
          ? error.message
          : t(COPY.voiceError),
      )

      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
      recorderRef.current = null
    }
  }

  function confirm(messageId: number, facts: ExtractedFact[]) {
    const patch = factsToPatch(
      facts.filter((f) => !unticked.has(f.field)),
      profile.facts,
    )

    setMessages((m) =>
      m.map((msg) =>
        msg.id === messageId && msg.role === 'confirm'
          ? { ...msg, done: true }
          : msg,
      ),
    )

    if (Object.keys(patch).length) {
      apply(patch)
    }
  }

  /** Only the latest bot or answer bubble shows tappable answers. */
  const lastBot = [...messages]
    .reverse()
    .find((m) => m.role === 'bot' || m.role === 'answer')

  return (
    <section className="flex flex-col overflow-hidden rounded-card border-2 border-saffron/50 bg-white shadow-soft">
      {/* Chat messages */}
      <div
        className="flex max-h-[28rem] min-h-[14rem] flex-col gap-3 overflow-y-auto p-4"
        aria-live="polite"
      >
        {messages.map((msg) => {
          // User message
          if (msg.role === 'user') {
            return (
              <p
                key={msg.id}
                className="max-w-[85%] self-end rounded-2xl rounded-br-md bg-forest px-4 py-2.5 text-base text-white"
              >
                {msg.text}
              </p>
            )
          }

          // Normal bot message
          if (msg.role === 'bot') {
            return (
              <div
                key={msg.id}
                className="flex max-w-[92%] flex-col gap-2 self-start"
              >
                <div className="flex items-start gap-2 rounded-2xl rounded-bl-md bg-ivory px-4 py-2.5">
                  <p className="min-w-0 flex-1 text-base text-ink">
                    {t(msg.text)}
                  </p>

                  <button
                    type="button"
                    onClick={() => speak(t(msg.text), lang)}
                    aria-label={t(COPY.listen)}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-forest hover:bg-white"
                  >
                    <Volume2 className="h-4 w-4" aria-hidden />
                  </button>
                </div>

                {msg === lastBot && msg.options?.length ? (
                  <div className="flex flex-wrap gap-2">
                    {msg.options.map((option) => (
                      <button
                        key={t(option.label)}
                        type="button"
                        onClick={() => tapOption(option)}
                        className="min-h-11 rounded-full border-2 border-line bg-white px-4 py-1.5 text-base font-semibold text-ink hover:border-forest"
                      >
                        {t(option.label)}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            )
          }

          // RAG + LLM answer
          if (msg.role === 'answer') {
            const Icon =
              msg.answer.kind === 'model' ? Sparkles : BookOpen

            return (
              <div
                key={msg.id}
                className="flex max-w-[92%] flex-col gap-2 self-start"
              >
                <div className="flex flex-col gap-2 rounded-2xl rounded-bl-md bg-ivory px-4 py-3">
                  <div className="flex items-start gap-2">
                    <p className="min-w-0 flex-1 whitespace-pre-line text-base text-ink">
                      {msg.answer.text}
                    </p>

                    <button
                      type="button"
                      onClick={() =>
                        speak(
                          msg.answer.text,
                          /[ఀ-౿]/.test(msg.answer.text) ? 'te' : 'en',
                        )
                      }
                      aria-label={t(COPY.listen)}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-forest hover:bg-white"
                    >
                      <Volume2 className="h-4 w-4" aria-hidden />
                    </button>
                  </div>

                  {msg.answer.sources.length ? (
                    <div className="flex flex-col gap-1 border-t border-line pt-2 text-sm">
                      <span className="font-semibold text-muted">
                        {t(COPY.sources)}
                      </span>

                      {msg.answer.sources.map((source) => (
                        <a
                          key={source.n}
                          href={source.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-forest underline"
                        >
                          [{source.n}] {source.title}: {source.section}
                        </a>
                      ))}
                    </div>
                  ) : null}

                  <p className="flex items-center gap-1.5 text-xs text-muted">
                    <Icon className="h-3.5 w-3.5" aria-hidden />
                    {t(COPY.answerKind[msg.answer.kind])}
                  </p>
                </div>

                {msg === lastBot && msg.options?.length ? (
                  <div className="flex flex-wrap gap-2">
                    {msg.options.map((option) => (
                      <button
                        key={t(option.label)}
                        type="button"
                        onClick={() => tapOption(option)}
                        className="min-h-11 rounded-full border-2 border-line bg-white px-4 py-1.5 text-base font-semibold text-ink hover:border-forest"
                      >
                        {t(option.label)}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            )
          }

          // Extracted facts confirmation
          return (
            <div
              key={msg.id}
              className="flex max-w-[92%] flex-col gap-2 self-start rounded-2xl border border-line p-3"
            >
              <p className="text-base font-semibold text-ink">
                {t(COPY.understood)}
              </p>

              <ul className="flex flex-col gap-1.5">
                {msg.facts.map((fact) => {
                  const on = !unticked.has(fact.field)

                  return (
                    <li key={fact.field}>
                      <button
                        type="button"
                        disabled={msg.done}
                        aria-pressed={on}
                        onClick={() =>
                          setUnticked((s) => {
                            const next = new Set(s)

                            if (next.has(fact.field)) {
                              next.delete(fact.field)
                            } else {
                              next.add(fact.field)
                            }

                            return next
                          })
                        }
                        className={cn(
                          'flex w-full items-center gap-2.5 rounded-control border px-3 py-2 text-left text-base',
                          on
                            ? 'border-leaf/50 bg-leaf/10'
                            : 'border-line bg-white text-muted line-through',
                        )}
                      >
                        {on ? (
                          <Check
                            className="h-4 w-4 shrink-0 text-forest"
                            aria-hidden
                          />
                        ) : (
                          <X
                            className="h-4 w-4 shrink-0"
                            aria-hidden
                          />
                        )}

                        <span className="min-w-0">
                          <span className="block font-semibold">
                            {fact.add
                              ? lang === 'te'
                                ? 'అదనంగా '
                                : 'Add '
                              : ''}
                            {t(fact.label)}
                          </span>

                          <span className="block text-sm text-muted">
                            “{fact.quote}”
                          </span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>

              <p className="text-xs text-muted">
                {t(COPY.mode[msg.mode])}
              </p>

              {!msg.done ? (
                <button
                  type="button"
                  onClick={() => confirm(msg.id, msg.facts)}
                  className="min-h-11 rounded-control bg-forest px-4 text-base font-bold text-white"
                >
                  {t(COPY.confirm)}
                </button>
              ) : null}
            </div>
          )
        })}

        {busy ? (
          <p className="flex items-center gap-2 self-start text-base text-muted">
            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
            {t(COPY.thinking)}
          </p>
        ) : null}

        <div ref={endRef} />
      </div>

      {heard ? (
        <div className="flex flex-col gap-2 border-t border-line bg-saffron/10 px-3 py-2" aria-live="polite">
          <p className="text-sm font-semibold text-ink">{t(COPY.heard)}</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                const text = input.trim()
                if (!text) return
                setInput('')
                setHeard('')
                void submitQuestion(text)
              }}
              className="min-h-11 flex-1 rounded-control bg-forest px-4 text-base font-bold text-white"
            >
              {t(COPY.send)}
            </button>
            <button
              type="button"
              onClick={() => {
                setInput('')
                setHeard('')
              }}
              className="min-h-11 flex-1 rounded-control border border-line bg-white px-4 text-base font-semibold text-ink"
            >
              {t(COPY.tryAgain)}
            </button>
          </div>
        </div>
      ) : null}

      {/* Voice recording and text input */}
      <form
        onSubmit={send}
        className="flex gap-2 border-t border-line p-3"
      >
        <label htmlFor="chat-input" className="sr-only">
          {t(COPY.placeholder)}
        </label>

        <input
          id="chat-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t(COPY.placeholder)}
          maxLength={500}
          disabled={busy || recording || transcribing}
          className="min-h-12 min-w-0 flex-1 rounded-control border border-line bg-ivory px-3 text-base text-ink disabled:opacity-60"
        />

        {/* Whisper microphone button */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault()
            e.currentTarget.setPointerCapture?.(e.pointerId)
            void startRecording()
          }}
          onPointerUp={stopRecording}
          onPointerCancel={stopRecording}
          onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
              e.preventDefault()
              void startRecording()
            }
          }}
          onKeyUp={(e) => {
            if (e.key === ' ' || e.key === 'Enter') stopRecording()
          }}
          disabled={busy || transcribing}
          aria-label={t(COPY.holdToSpeak)}
          aria-pressed={recording}
          title={t(COPY.holdToSpeak)}
          className={cn(
            'grid min-h-12 w-12 shrink-0 touch-none select-none place-items-center rounded-control disabled:opacity-50',
            recording
              ? 'animate-pulse bg-red-600 text-white'
              : 'bg-saffron text-ink',
          )}
        >
          {recording ? (
            <Square className="h-5 w-5" aria-hidden />
          ) : (
            <Mic className="h-5 w-5" aria-hidden />
          )}
        </button>

        {/* Existing Send button */}
        <button
          type="submit"
          disabled={
            busy ||
            recording ||
            transcribing ||
            !input.trim()
          }
          aria-label={t(COPY.send)}
          className="grid min-h-12 w-12 shrink-0 place-items-center rounded-control bg-forest text-white disabled:opacity-50"
        >
          <Send className="h-5 w-5" aria-hidden />
        </button>
      </form>

      {/* Voice status messages */}
      {recording ? (
        <p className="px-3 pb-2 text-sm text-red-600" aria-live="polite">
          {t(COPY.recording)}
        </p>
      ) : null}

      {transcribing ? (
        <p className="flex items-center gap-2 px-3 pb-2 text-sm text-muted" aria-live="polite">
          <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
          {t(COPY.transcribing)}
        </p>
      ) : null}

      {voiceError ? (
        <p
          role="alert"
          className="px-3 pb-2 text-sm text-red-600"
        >
          {voiceError}
        </p>
      ) : null}
    </section>
  )
}
