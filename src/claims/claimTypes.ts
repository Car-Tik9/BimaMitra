import { CarFront, Hospital, PawPrint, Sprout, Users, type LucideIcon } from 'lucide-react'

export const CLAIM_TYPES = [
  'ILLNESS_HOSPITALISATION',
  'ACCIDENT',
  'CROP_LOSS',
  'LIVESTOCK_LOSS',
  'DEATH_OF_EARNING_MEMBER',
] as const

export type ClaimType = (typeof CLAIM_TYPES)[number]

export const claimTypeConfig: Record<
  ClaimType,
  { label: string; icon: LucideIcon; description: string }
> = {
  ILLNESS_HOSPITALISATION: {
    label: 'Hospitalisation',
    icon: Hospital,
    description: 'Illness, treatment, or a hospital stay',
  },
  ACCIDENT: {
    label: 'Accident',
    icon: CarFront,
    description: 'A road, work, or other accident',
  },
  CROP_LOSS: {
    label: 'Crop Loss',
    icon: Sprout,
    description: 'Damage or loss affecting a crop',
  },
  LIVESTOCK_LOSS: {
    label: 'Livestock Loss',
    icon: PawPrint,
    description: 'Illness, death, or loss of livestock',
  },
  DEATH_OF_EARNING_MEMBER: {
    label: 'Death',
    icon: Users,
    description: 'Death of an earning family member',
  },
}

const CLAIM_TYPE_ALIASES: Record<string, ClaimType> = {
  HOSPITALISATION: 'ILLNESS_HOSPITALISATION',
  ILLNESS: 'ILLNESS_HOSPITALISATION',
  DEATH: 'DEATH_OF_EARNING_MEMBER',
}

export function isClaimType(value: string): value is ClaimType {
  return CLAIM_TYPES.includes(value as ClaimType)
}

export function resolveClaimType(value: string): ClaimType {
  if (isClaimType(value)) return value
  return CLAIM_TYPE_ALIASES[value] ?? 'ILLNESS_HOSPITALISATION'
}

export function getClaimTypeConfig(value: string) {
  return claimTypeConfig[resolveClaimType(value)]
}
