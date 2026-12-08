export function normalizeMobile(value: string) {
  return value.replace(/\D/g, '').slice(0, 10)
}

export function isIndianMobile(value: string) {
  return /^[6-9]\d{9}$/.test(value)
}

export function normalizeWorkerId(value: string) {
  return value.toUpperCase().replace(/\s+/g, '').slice(0, 7)
}

export function isWorkerId(value: string) {
  return /^BM-\d{4}$/.test(value)
}
