/**
 * The scheme & NGO directory that the team keeps in Neon (`support_directory_entries`, ~105 rows).
 * Read-only: the agent never writes to it. Each row becomes a few searchable passages, so the chat
 * can answer "which NGO helps with education?" with names, contacts and links.
 *
 * Uses DATABASE_URL from the environment, or from server/.env. Without it (or offline), the agent
 * simply runs without the directory.
 */
import { existsSync } from 'node:fs'
import pg from 'pg'
import type { KnowledgeDoc } from './knowledge.ts'

type Row = {
  slug: string
  type: string
  name: string
  description: string
  whoCanUse: string
  services: string[]
  serviceAreas: string[]
  category: string
  contactPhone: string | null
  contactEmail: string | null
  website: string | null
  applicationUrl: string | null
  sourceUrl: string
  sourceCheckedAt: string | null
}

function databaseUrl(): string | undefined {
  if (!process.env.DATABASE_URL) {
    const file = new URL('../server/.env', import.meta.url)
    if (existsSync(file)) process.loadEnvFile(file)
  }
  return process.env.DATABASE_URL
}

async function query<T>(sql: string): Promise<T[]> {
  const url = databaseUrl()
  if (!url) throw new Error('DATABASE_URL not set')
  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 8000, query_timeout: 15000 })
  await client.connect()
  try {
    return (await client.query(sql)).rows as T[]
  } finally {
    await client.end()
  }
}

/** A cheap fingerprint of the table, so the agent only rebuilds its index when the data changed. */
export async function directoryVersion(): Promise<string> {
  const [r] = await query<{ n: number; latest: string | null }>(
    `select count(*)::int as n, max("updatedAt")::text as latest from support_directory_entries`,
  )
  return `${r.n}@${r.latest}`
}

const kind = (type: string) => (type === 'NGO' ? 'NGO' : type === 'GOVERNMENT_SCHEME' ? 'Government scheme' : type.toLowerCase())

export async function loadDirectory(): Promise<KnowledgeDoc[]> {
  const rows = await query<Row>(
    `select slug, type::text as type, name, description, "whoCanUse", services, "serviceAreas", category,
            "contactPhone", "contactEmail", website, "applicationUrl", "sourceUrl", "sourceCheckedAt"::text as "sourceCheckedAt"
       from support_directory_entries order by name`,
  )
  return rows.map((r) => {
    const contact = [
      r.contactPhone && `phone ${r.contactPhone}`,
      r.contactEmail && `email ${r.contactEmail}`,
      r.website && `website ${r.website}`,
      r.applicationUrl && `apply at ${r.applicationUrl}`,
    ].filter(Boolean)
    return {
      id: `DIR:${r.slug}`,
      title: r.name,
      url: r.website ?? r.sourceUrl,
      sections: [
        ['About', `${r.name} is a ${kind(r.type)} (${r.category}). ${r.description}`],
        ['Who can use it', r.whoCanUse],
        ['Services', r.services.join(' ')],
        ['Where', r.serviceAreas.join(' ')],
        ...(contact.length ? ([['How to contact', `Contact ${r.name}: ${contact.join(', ')}.`]] as [string, string][]) : []),
      ],
    }
  })
}
