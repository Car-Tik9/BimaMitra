import { ButtonLink } from '@/components/ui/ButtonLink'
import { PageContainer } from '@/components/PageContainer'
import { useLanguage } from '@/i18n/LanguageProvider'
import type { InfoPageId } from '@/i18n/messages'

export function InfoPage({ page }: { page: InfoPageId }) {
  const { messages } = useLanguage()
  const content = messages.pages[page]

  return (
    <section className="py-14 sm:py-section">
      <PageContainer width="reading">
        <h1 className="text-4xl font-bold text-ink">{content.title}</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">{content.body}</p>
        <ButtonLink to="/" className="mt-8">
          {messages.backHome}
        </ButtonLink>
      </PageContainer>
    </section>
  )
}
