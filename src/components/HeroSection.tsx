import { PageContainer } from '@/components/PageContainer'
import { useLanguage } from '@/i18n/LanguageProvider'

export function HeroSection() {
  const { messages } = useLanguage()

  return (
    <section className="relative overflow-hidden">
      <div
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(105deg,rgb(245_246_253)_0%,rgb(238_240_255)_52%,rgb(255_243_221_/_0.55)_100%)]"
        aria-hidden
      />
      <PageContainer className="relative">
        <div className="grid items-center gap-7 pt-8 pb-16 sm:gap-8 sm:pt-10 sm:pb-20 md:grid-cols-[0.45fr_0.55fr] md:gap-8 lg:gap-12 lg:pt-12 lg:pb-24">
          <div className="hero-copy max-w-xl">
            <h1 className="text-[2rem] leading-[1.2] font-bold tracking-tight text-ink sm:text-[2.5rem] lg:text-[2.875rem] lg:leading-[1.15]">
              {messages.heroTitle}
            </h1>
            <p className="mt-4 max-w-md text-lg leading-relaxed text-muted">{messages.heroBody}</p>
            <span className="mt-5 block h-1.5 w-14 rounded-full bg-amber" aria-hidden />
          </div>

          <div className="hero-media relative mx-auto w-full max-w-[26rem] md:mx-0 md:max-w-[28rem] lg:max-w-[30rem] lg:justify-self-end">
            <div className="overflow-hidden rounded-[1.375rem] shadow-[0_18px_40px_-24px_rgb(41_52_119_/_0.4)] ring-1 ring-line/70">
              <img
                src="/rural-family.jpg"
                alt={messages.heroImageAlt}
                width={960}
                height={640}
                fetchPriority="high"
                className="aspect-[3/2] h-auto w-full object-cover object-[center_28%] md:h-[17.5rem] lg:h-[20rem]"
              />
            </div>
          </div>
        </div>
      </PageContainer>
    </section>
  )
}
