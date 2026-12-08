import { BriefcaseBusiness, CalendarClock, FileText, Languages, ShieldCheck, type LucideIcon } from 'lucide-react'
import { FeatureCard } from '@/components/FeatureCard'
import { PageContainer } from '@/components/PageContainer'
import { useLanguage } from '@/i18n/LanguageProvider'

export function FeaturesSection() {
  const { messages } = useLanguage()
  const features: Array<{ id: string; icon: LucideIcon; label: string; description: string }> = [
    {
      id: 'coverage',
      icon: ShieldCheck,
      label: messages.features.coverage,
      description: messages.features.coverageBody,
    },
    {
      id: 'renewal',
      icon: CalendarClock,
      label: messages.features.renewal,
      description: messages.features.renewalBody,
    },
    {
      id: 'claims',
      icon: FileText,
      label: messages.features.claims,
      description: messages.features.claimsBody,
    },
    {
      id: 'language',
      icon: Languages,
      label: messages.features.language,
      description: messages.features.languageBody,
    },
    {
      id: 'field-worker',
      icon: BriefcaseBusiness,
      label: messages.features.fieldWorker,
      description: messages.features.fieldWorkerBody,
    },
  ]

  return (
    <section className="pt-12 pb-16 sm:pt-14 sm:pb-20" aria-labelledby="features-heading">
      <PageContainer>
        <h2 id="features-heading" className="text-2xl font-bold text-ink sm:text-3xl">
          {messages.featuresTitle}
        </h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:gap-4">
          {features.map((feature) => (
            <FeatureCard
              key={feature.id}
              icon={feature.icon}
              label={feature.label}
              description={feature.description}
            />
          ))}
        </div>
      </PageContainer>
    </section>
  )
}
