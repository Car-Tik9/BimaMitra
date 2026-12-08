import { PolicyInsuranceType } from '@/components/policies/PolicyInsuranceType'
import type { InsuranceType } from '@/policies/types'

type RenewalInsuranceTypeProps = {
  type?: InsuranceType | string | null
  className?: string
}

/** Compact insurance-type marker for renewal reminder rows. */
export function RenewalInsuranceType({ type, className }: RenewalInsuranceTypeProps) {
  return <PolicyInsuranceType type={type} context="renewal" size="sm" className={className} />
}
