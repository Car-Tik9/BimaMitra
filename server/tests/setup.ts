import { config } from 'dotenv'

config({ path: '.env' })
process.env.NODE_ENV = 'test'
process.env.OTP_PROVIDER = 'mock'
process.env.STORAGE_DRIVER = 'local'
