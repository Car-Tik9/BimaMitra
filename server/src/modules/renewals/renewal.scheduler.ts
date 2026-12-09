import { env } from '../../config/env.js'
import { processDueReminders } from './renewal.service.js'

const DAY_MS = 24 * 60 * 60 * 1000
const HOUR_MS = 60 * 60 * 1000

let timer: NodeJS.Timeout | null = null
let running = false

export async function runRenewalSchedulerTick() {
  if (running) return { skipped: true as const }
  running = true
  try {
    const result = await processDueReminders()
    console.info('[renewals] processed due reminders', {
      today: result.today,
      due: result.due,
      processed: result.processed,
      failed: result.failed,
    })
    return { skipped: false as const, ...result }
  } finally {
    running = false
  }
}

/**
 * A failed tick (e.g. the Neon database still waking up) is logged and retried next hour.
 * Without the catch it is an unhandled rejection, and Node stops the whole API server.
 */
function safeTick() {
  runRenewalSchedulerTick().catch((error: unknown) => {
    console.error('[renewals] reminder run failed; will retry next hour:', (error as Error).message?.split('\n').pop())
  })
}

/** Starts a safe interval scheduler. Disabled in automated tests. */
export function startRenewalScheduler() {
  if (env.isTest) return
  if (timer) return

  safeTick()
  // Hourly tick catches delayed runs; idempotent processing prevents duplicates.
  timer = setInterval(safeTick, HOUR_MS)
  timer.unref?.()

  console.info('[renewals] scheduler started (hourly catch-up, Asia/Kolkata dates)')
}

export function stopRenewalScheduler() {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

export const __test = { DAY_MS }
