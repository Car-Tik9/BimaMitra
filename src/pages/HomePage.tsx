import { FeaturesSection } from '@/components/FeaturesSection'
import { HeroSection } from '@/components/HeroSection'
import { HomeAuthCard } from '@/components/HomeAuthCard'
import { PageContainer } from '@/components/PageContainer'

export function HomePage() {
  return (
    <>
      <div className="relative">
        <HeroSection />
        <PageContainer className="relative z-10 -mt-12 sm:-mt-16 lg:-mt-20">
          <HomeAuthCard />
        </PageContainer>
      </div>
      <FeaturesSection />
    </>
  )
}
