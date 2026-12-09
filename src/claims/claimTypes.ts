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
  { label: string; icon: LucideIcon; description: { en: string; te: string; hi: string } }
> = {
  ILLNESS_HOSPITALISATION: {
    label: 'Hospitalisation',
    icon: Hospital,
    description: { en: 'Illness, treatment, or a hospital stay', te: 'అనారోగ్యం, చికిత్స లేదా ఆసుపత్రిలో ఉండటం', hi: 'बीमारी, इलाज या अस्पताल में भर्ती' },
  },
  ACCIDENT: {
    label: 'Accident',
    icon: CarFront,
    description: { en: 'A road, work, or other accident', te: 'రోడ్డు, పని లేదా ఇతర ప్రమాదం', hi: 'सड़क, काम या कोई और दुर्घटना' },
  },
  CROP_LOSS: {
    label: 'Crop Loss',
    icon: Sprout,
    description: { en: 'Damage or loss affecting a crop', te: 'పంటకు నష్టం లేదా దెబ్బ', hi: 'फ़सल का नुकसान या खराबी' },
  },
  LIVESTOCK_LOSS: {
    label: 'Livestock Loss',
    icon: PawPrint,
    description: { en: 'Illness, death, or loss of livestock', te: 'పశువుల అనారోగ్యం, మరణం లేదా నష్టం', hi: 'पशुओं की बीमारी, मौत या नुकसान' },
  },
  DEATH_OF_EARNING_MEMBER: {
    label: 'Death',
    icon: Users,
    description: { en: 'Death of an earning family member', te: 'సంపాదించే కుటుంబ సభ్యుని మరణం', hi: 'कमाने वाले परिवार के सदस्य की मृत्यु' },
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
