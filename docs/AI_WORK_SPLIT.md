# BimaMitra – AI & Chatbot Work Split

**Owners:** Shubham (reasoning: rules + Bayesian network) · Vrinda (language: Ollama/Qwen + RAG + chatbot)

## Core principle

The chatbot **never decides eligibility on its own**. It asks the reasoning engine for facts and then explains them in plain language, with sources. This keeps answers correct and explainable.

## Request flow

```
User: "నాకు 3 ఆవులు ఉన్నాయి, ఏ పథకాలు వస్తాయి?"
        │
        ▼
[Vrinda] 1. extractFields(message) → { cows: 3 }            (Qwen, JSON output)
        │                                   │
        │                                   ▼
        │                     [Shubham] 2. applyFields() → buildLifePlan()
        │                              → { schemes, probabilities, risks, nextQuestion }
        ▼                                   │
[Vrinda] 3. retrieve() → scheme text chunks (RAG)
        │                                   │
        └──────────────┬────────────────────┘
                       ▼
[Vrinda] 4. Qwen answers from FACTS + SOURCES only, cites them,
            and ends with the engine's nextQuestion
```

Result: the chat is also the profile form. The user talks naturally, and the Bayesian network decides what to ask next.

## Vrinda: LLM, RAG, chat

| Task | Details |
|---|---|
| Ollama + Qwen setup | Small Qwen (~1.5–4B) for speed. Test Telugu quality on day one; if weak, reason in English and translate (Bhashini). |
| Field extraction | Message → `Partial<Profile>` JSON using Ollama structured/JSON output. Only fields the user stated clearly. |
| RAG pipeline | Chunk scheme docs → multilingual embeddings via Ollama (e.g. bge-m3) → vector store (Chroma, or JSON + cosine for <1k chunks) → top-k retrieval filtered by `schemeIds`. |
| Answer prompt | "Answer ONLY from FACTS and SOURCES. If unsure, tell the user to check with the field worker." Short, simple sentences. |
| Chat API | `POST /chat` → `{ reply, citations, updatedFields, nextQuestion }` and connect it to the UI. |

## Shubham: rules, Bayesian network, facts

| Task | Details |
|---|---|
| Rules evaluator | Scheme JSON rules → `ELIGIBLE` / `NOT` / `UNKNOWN` + reason + missing fields. |
| Bayesian network | Nodes for fields the user may not have filled (land, BPL card, income band, family size) → P(eligible) for `UNKNOWN` schemes. Risk nodes: health shock, crop loss, policy lapse. |
| Next best question | Pick the unknown field with the highest expected information gain on scheme probabilities. |
| `buildLifePlan(profile)` | Pure function → `LifePlan`. Runs **offline on the phone** and on the server for the chatbot. |
| Scheme source data | Collect official text/PDFs for each scheme (same ones as the rules) and hand them to Vrinda for indexing. |

## Interface contract (agree first, then build in parallel)

Put the shared types in `src/shared/contracts.ts`. Changing it needs both people to agree.

```ts
type Field<T> = {
  value: T | null
  source: 'SELF' | 'FIELD_WORKER' | 'OCR' | 'CHAT' | 'INFERRED'
  confidence: number // 0..1
}

type SchemeResult = {
  schemeId: string
  status: 'ELIGIBLE' | 'NOT' | 'UNKNOWN'
  probability?: number // from the Bayesian network when UNKNOWN
  reason_en: string
  reason_te: string
  missingFields: string[]
}

type Question = { field: string; text_en: string; text_te: string; infoGain: number }

type LifePlan = {
  schemes: SchemeResult[]
  risks: { id: string; p: number }[]
  nextQuestion: Question | null
  generatedAt: string
}

// Shubham exports
buildLifePlan(profile: Profile): LifePlan
applyFields(profile: Profile, fields: Partial<Profile>, source: 'CHAT'): Profile

// Vrinda exports
extractFields(message: string, lang: 'te' | 'en'): Promise<Partial<Profile>>
retrieve(query: string, schemeIds?: string[], k?: number): Promise<Chunk[]>
chat(message: string, profile: Profile): Promise<{
  reply: string
  citations: { schemeId: string; source: string }[]
  updatedFields: Partial<Profile>
  nextQuestion: Question | null
}>
```

Until the real engine is ready, Vrinda builds against a **stub `buildLifePlan`** that returns mock JSON.

## Schemes for the MVP (8–10)

PMJAY · PMFBY · PMSBY · PMJJBY · APY · Livestock insurance · KCC · PMAY-G (+ 1–2 Andhra Pradesh / Telangana state schemes if time allows)

Banks and NGOs come **after** the MVP.

## Deployment note

Ollama + Qwen runs on a **laptop or server, not on villagers' phones**.

- **Online / field camp:** full chatbot on the Trust or field-worker laptop. No paid API, and data stays local.
- **Offline phone:** `buildLifePlan` (rules + Bayesian network) plus cached explanations still work.

Pitch line: *"The chatbot runs on a field worker's laptop with no paid API, and no data leaves the village. Villagers' phones get the same reasoning offline through the Bayesian network."*

## Order of work

1. **Together:** agree the contract and the scheme list. Commit `contracts.ts`.
2. **Parallel:**
   - Shubham: rules evaluator → Bayesian network → next-best-question
   - Vrinda: Ollama setup → field extraction → RAG
3. **Integrate:** `/chat` calls `buildLifePlan` + `retrieve`, and the reply includes `nextQuestion`.
4. **Evaluate together:** 10 scripted Telugu + English questions. Fix hallucinations by tightening the facts-only prompt.

## Definition of done (AI part)

- [ ] User says 3–4 facts in chat → profile updates → eligible schemes shown with reasons
- [ ] Bot asks the network's next question; answering it changes a scheme from `UNKNOWN` to `ELIGIBLE`/`NOT`
- [ ] Every scheme claim in a reply has a citation
- [ ] `buildLifePlan` works with no network
- [ ] All 10 scripted test questions pass
