import {
  CarFront,
  FileText,
  HeartPulse,
  PawPrint,
  Sprout,
  Users,
  type LucideIcon,
} from 'lucide-react'
import type { InsuranceType } from '@/policies/types'
import { INSURANCE_TYPE_OPTIONS } from '@/policies/types'

export type InsuranceTypeVisual = {
  icon: LucideIcon
  /** Subtle tinted chip background */
  backgroundClass: string
  /** Icon / accent colour on the chip */
  foregroundClass: string
}

/**
 * Single source of truth for insurance-type icons and colours.
 * Do not duplicate this mapping in feature components.
 */
export const INSURANCE_TYPE_VISUALS: Record<InsuranceType, InsuranceTypeVisual> = {
  HEALTH: {
    icon: HeartPulse,
    backgroundClass: 'bg-[#FDE8E8]',
    foregroundClass: 'text-[#B42318]',
  },
  LIFE: {
    icon: Users,
    backgroundClass: 'bg-indigo-light',
    foregroundClass: 'text-forest',
  },
  MOTOR: {
    icon: CarFront,
    backgroundClass: 'bg-[#E8F1F8]',
    foregroundClass: 'text-[#1D4E89]',
  },
  CROP: {
    icon: Sprout,
    backgroundClass: 'bg-success/10',
    foregroundClass: 'text-[#0B7A4B]',
  },
  LIVESTOCK: {
    icon: PawPrint,
    backgroundClass: 'bg-[#FFF1D6]',
    foregroundClass: 'text-[#9A6700]',
  },
  OTHER: {
    icon: FileText,
    backgroundClass: 'bg-[#EEF1EE]',
    foregroundClass: 'text-muted',
  },
}

export const FALLBACK_INSURANCE_TYPE_VISUAL: InsuranceTypeVisual = {
  icon: FileText,
  backgroundClass: 'bg-[#EEF1EE]',
  foregroundClass: 'text-muted',
}

export function isInsuranceType(value: unknown): value is InsuranceType {
  return typeof value === 'string' && (INSURANCE_TYPE_OPTIONS as readonly string[]).includes(value)
}

export function getInsuranceTypeVisual(type?: string | null): InsuranceTypeVisual {
  if (isInsuranceType(type)) return INSURANCE_TYPE_VISUALS[type]
  return FALLBACK_INSURANCE_TYPE_VISUAL
}
