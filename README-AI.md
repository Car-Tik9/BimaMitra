# BimaMitra AI: Reasoning Engine & Life Plan

Branch: `ai/rag-bayesian-plan` · Owner: Shubham (reasoning) · Chatbot / RAG: Vrinda

This file tracks progress on this branch. It is updated with every commit.

## What this branch adds

A family tells us **only what they know**. The app works out which government schemes they can get, how likely the uncertain ones are, and asks **one question at a time**: the question that helps the most. It runs fully offline on the phone.

```
Profile (partial facts) ──► Rules ──► ELIGIBLE / NOT / UNKNOWN
                              │
                              ▼
                     Bayesian network ──► "PM-JAY 39% likely"
                              │
                              ▼
                     Next best question ──► "Which ration card do you have?"
```

**Design rule:** rules decide what's certain, the Bayesian network handles what's uncertain, and the LLM chatbot only talks. It never decides eligibility.

## Try it

```bash
npm install
npm run dev                       # open http://localhost:5173/plan → "Load example family"

node shared/engine/demo.ts        # terminal demo (add "te" for Telugu)
node --test shared/engine/engine.test.ts
```

No login, no server, no internet needed for `/plan`.

## Where things are

| Path | What it is |
|---|---|
| `shared/engine/contracts.ts` | Shared types: `Profile`, `LifePlan`, `SchemeResult`, `Question` |
| `shared/engine/schemes.ts` | 8 scheme rules (PM-JAY, PMAY-G, PMFBY, KCC, PMSBY, PMJJBY, livestock, APY) |
| `shared/engine/network.ts` | Bayesian network: 9 nodes incl. a hidden "economic situation" node, probability tables |
| `shared/engine/rules.ts` | Three-way rule check |
| `shared/engine/infer.ts` | Exact inference by enumeration (milliseconds) |
| `shared/engine/nextQuestion.ts` | Picks the question with the biggest expected drop in uncertainty |
| `shared/engine/buildLifePlan.ts` | One call → ranked schemes, reasons (en/te), risks, next question |
| `src/pages/plan/LifePlanPage.tsx` | The `/plan` screen |

`shared/engine` has no dependencies, so the app, the server and the chatbot all use the same code. In the frontend, import it as `@engine/...`.

## For the chatbot (Vrinda)

```ts
import { applyFields, buildLifePlan } from '@engine/index.ts'

profile = applyFields(profile, { livestockCount: 3 }, 'CHAT')   // facts the LLM extracted
const plan = buildLifePlan(profile)
// plan.schemes      → status, probability, reason.en / reason.te, source
// plan.nextQuestion → text.en / text.te + options[] (each option has a ready-made `patch`)
```

The LLM should explain `plan`, cite `source`, and end with `plan.nextQuestion`. It must not judge eligibility itself.

## Status

| Area | Status | Notes |
|---|---|---|
| Rules engine | ✅ Done | 8 schemes, reasons in English and Telugu |
| Bayesian network + inference | ✅ Done | Exact; empty profile ~150 ms, typical <5 ms |
| Next best question | ✅ Done | Ration card → house → income tax for the demo family |
| Life Plan screen `/plan` | ✅ Done | Tap answers, read aloud, remove facts, likelihood bars |
| Scheme rules verified | 🟡 In progress | All marked `verified: false`; check against official sites |
| Risks | 🟡 Basic | Become accurate once saved policies count as "enrolled" |
| Probabilities | 🟡 Estimates | Expert guesses; to be checked with Trust staff, later learned from data |
| Saved policies → enrolled | ⬜ Next | |
| Chatbot + RAG integration | ⬜ Next | Vrinda |

⚠️ Scheme rules are simplified for the demo (e.g. a white ration card stands in for the PM-JAY SECC list). Don't show them to real families until they're verified.

## Changelog

| Commit | What changed |
|---|---|
| `ef6a380` | Life Plan screen at `/plan`, linked from header and home page |
| `44d512a` | Reasoning engine: rules, Bayesian network, next-best-question, tests, terminal demo |
| `784d2f9` | `docs/AI_WORK_SPLIT.md`: how the AI work is split between Shubham and Vrinda |
