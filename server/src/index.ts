import { createApp } from './app.js'
import { env } from './config/env.js'
import { startRenewalScheduler } from './modules/renewals/renewal.scheduler.js'

const app = createApp()

app.listen(env.PORT, () => {
  console.info(`Suraksha Saathi API listening on http://localhost:${env.PORT}`)
  console.info(`OTP provider: ${env.otpProvider}`)
  startRenewalScheduler()
})
