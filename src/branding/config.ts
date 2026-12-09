/** Central Suraksha Saathi brand configuration — display name is always two words. */
export const brand = {
  appName: 'Suraksha Saathi',
  tagline: 'Your Insurance Companion',
  shortId: 'suraksha-saathi',
  colors: {
    primary: '#293477',
    secondary: '#5868C8',
    amber: '#F2A541',
    amberLight: '#FFF3DD',
    background: '#F5F6FD',
    text: '#20243A',
    lightIndigo: '#EEF0FF',
    border: '#E5E7F2',
    white: '#FFFFFF',
  },
  assets: {
    icon: '/branding/suraksha-saathi-icon.svg',
    compact: '/branding/suraksha-saathi-compact.svg',
    horizontal: '/branding/suraksha-saathi-horizontal.svg',
    mono: '/branding/suraksha-saathi-mono.svg',
    favicon: '/favicon.svg',
  },
  documentTitle: 'Suraksha Saathi — Your Insurance Companion',
  metaDescription:
    'Suraksha Saathi is a simple guide for insurance policies, renewal reminders, and claim assistance. English, Telugu and Hindi.',
} as const

export type BrandConfig = typeof brand
