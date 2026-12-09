/**
 * Hold to speak: record while the button is held, send the audio to the local Whisper service
 * (ai-service, proxied at /voice), and hand back the text for the person to check before sending.
 * Used by the Life Plan chat and the Ask AI chat.
 */
import { useEffect, useRef, useState } from 'react'

/** Shorter than this is a tap, not speech. */
const MIN_HOLD_MS = 500

export type HoldToSpeak = {
  recording: boolean
  transcribing: boolean
  /** 'too-short' | 'failed' | a browser message, or '' */
  error: string
  start: () => Promise<void>
  stop: () => void
}

export function useHoldToSpeak(onHeard: (text: string) => void, disabled = false): HoldToSpeak {
  const [recording, setRecording] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const [error, setError] = useState('')
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  /** True while the button is held; the release may come before the microphone is ready. */
  const holdingRef = useRef(false)
  const startedAtRef = useRef(0)
  const onHeardRef = useRef(onHeard)
  useEffect(() => {
    onHeardRef.current = onHeard
  }, [onHeard])

  // Release the microphone if the chat closes while recording.
  useEffect(
    () => () => {
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
      streamRef.current?.getTracks().forEach((track) => track.stop())
    },
    [],
  )

  function release(stream: MediaStream) {
    stream.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    recorderRef.current = null
  }

  function stop() {
    holdingRef.current = false
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
  }

  async function start() {
    if (disabled || transcribing || recorderRef.current) return
    holdingRef.current = true
    setError('')
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        throw new Error('Audio recording is not supported in this browser.')
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : ''
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      recorderRef.current = recorder
      const chunks: BlobPart[] = []
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data)
      }
      recorder.onerror = () => setError('failed')
      recorder.onstop = async () => {
        setRecording(false)
        if (performance.now() - startedAtRef.current < MIN_HOLD_MS) {
          setError('too-short')
          release(stream)
          return
        }
        setTranscribing(true)
        try {
          const audio = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' })
          if (!audio.size) throw new Error('No audio was recorded.')
          const form = new FormData()
          form.append('audio', audio, 'recording.webm')
          const response = await fetch('/voice/transcribe', { method: 'POST', body: form })
          if (!response.ok) throw new Error('Whisper transcription failed.')
          const data = (await response.json()) as { text?: string }
          const text = data.text?.trim()
          if (!text) throw new Error('No speech was detected.')
          // Not sent yet: speech recognition can mishear ("ill" → "still"), so the person checks it first.
          onHeardRef.current(text)
        } catch {
          setError('failed')
        } finally {
          setTranscribing(false)
          release(stream)
        }
      }
      recorder.start()
      startedAtRef.current = performance.now()
      setRecording(true)
      if (!holdingRef.current) recorder.stop() // released while the mic was starting
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'failed')
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
      recorderRef.current = null
    }
  }

  return { recording, transcribing, error, start, stop }
}
