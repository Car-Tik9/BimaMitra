import type { Role } from '@prisma/client'

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string
        mobile: string
        role: Role
        jti: string
      }
    }
  }
}

export {}
