import { PolicyInsuranceType } from '@/components/policies/PolicyInsuranceType'
import type { InsuranceType } from '@/policies/types'

type PolicyDetailsInsuranceTypeProps = {
  type?: InsuranceType | string | null
  className?: string
}

/** Insurance-type header for policy details screens. */
export function PolicyDetailsInsuranceType({ type, className }: PolicyDetailsInsuranceTypeProps) {
  return <PolicyInsuranceType type={type} context="details" size="lg" className={className} />
}
