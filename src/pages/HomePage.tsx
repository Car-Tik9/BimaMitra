import { Compass } from 'lucide-react'
import { Link } from 'react-router-dom'
import { FeaturesSection } from '@/components/FeaturesSection'
import { HeroSection } from '@/components/HeroSection'
import { HomeAuthCard } from '@/components/HomeAuthCard'
import { PageContainer } from '@/components/PageContainer'
import { useLanguage } from '@/i18n/LanguageProvider'

export function HomePage() {
  const { locale } = useLanguage()
  const te = locale === 'te'
  return (
    <>
      <div className="relative">
        <HeroSection />
        <PageContainer className="relative z-10 -mt-12 sm:-mt-16 lg:-mt-20">
          <HomeAuthCard />
        </PageContainer>
      </div>
      <PageContainer className="pt-6">
        <Link
          to="/plan"
          className="flex items-center gap-4 rounded-card border-2 border-saffron/50 bg-white p-5 shadow-soft"
        >
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-control bg-saffron/15 text-[#8a4f00]">
            <Compass className="h-6 w-6" aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block text-lg font-bold text-ink">
              {te ? 'మీకు ఏ పథకాలు వస్తాయో చూడండి' : 'See which schemes your family can get'}
            </span>
            <span className="block text-base text-muted">
              {te ? 'లాగిన్ అవసరం లేదు. ఇంటర్నెట్ లేకున్నా పనిచేస్తుంది.' : 'No login needed. Works offline.'}
            </span>
          </span>
        </Link>
      </PageContainer>
      <FeaturesSection />
    </>
  )
}
