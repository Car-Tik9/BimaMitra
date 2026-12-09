/** Which model wrote an AI answer: Gemini in the cloud, or Qwen on the laptop (agent/llm.ts). */
export type WrittenBy = 'gemini' | 'qwen'

/** " · Gemini (cloud)" or " · Qwen (on this laptop)", added after the "AI answer" label. Empty when unknown. */
export function writtenBy(by: WrittenBy | undefined, lang: string): string {
  if (!by) return ''
  const te = lang === 'te'
  if (by === 'gemini') return te ? ' · Gemini (క్లౌడ్)' : ' · Gemini (cloud)'
  return te ? ' · Qwen (ఈ ల్యాప్‌టాప్‌లో)' : ' · Qwen (on this laptop)'
}
