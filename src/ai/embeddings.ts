/**
 * Local embedding model, run in the browser with Transformers.js. No API key, and no policy
 * text leaves the device. The model (~23 MB) downloads from Hugging Face once, then is cached.
 * English only: for Telugu, switch to 'Xenova/multilingual-e5-small' (~120 MB) and prefix
 * queries with "query: " and passages with "passage: ".
 */
export const EMBEDDING_MODEL = 'Xenova/all-MiniLM-L6-v2'

type Extractor = (
  texts: string[],
  options: { pooling: 'mean'; normalize: boolean },
) => Promise<{ tolist(): number[][] }>

let extractor: Promise<Extractor> | null = null

function getExtractor() {
  extractor ??= import('@huggingface/transformers').then(
    ({ pipeline }) => pipeline('feature-extraction', EMBEDDING_MODEL, { dtype: 'q8' }) as unknown as Promise<Extractor>,
  )
  extractor.catch(() => {
    extractor = null // allow a retry, e.g. after the network returns
  })
  return extractor
}

export async function embed(texts: string[]): Promise<number[][]> {
  const run = await getExtractor()
  const vectors: number[][] = []
  for (let i = 0; i < texts.length; i += 16) {
    const output = await run(texts.slice(i, i + 16), { pooling: 'mean', normalize: true })
    vectors.push(...output.tolist())
  }
  return vectors
}
