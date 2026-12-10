# BimaMitra AI: Reasoning Engine, Chat Agent & Life Plan

Branch: `ai/rag-bayesian-plan` (merged into `main` on 9 Dec) · Owner: Shubham (reasoning, agent, claim assistance, offline sync) · Chatbot / RAG: Vrinda · App name: **Suraksha Saathi**

This file tracks progress on this branch. It is updated with every commit.

## What this branch adds

A family tells us **only what they know**, by tapping answers or by typing in English or Telugu. The app works out which government schemes they can get, how likely the uncertain ones are, and asks **one question at a time**: the question that helps the most.

```
"I am 45, grow paddy, 3 cows"
        │
        ▼
 Agent (laptop / Trust server)          Phone (₹6,000–20,000 Android)
 local LLM proposes facts ──► quote check + "no" guard + keyword rules
                                        │
                                        ▼
                         "Did I understand correctly?" ✓ / ✗
                                        │
                                        ▼
               Rules ──► Bayesian network ──► next best question
                                        │
                                        ▼
               Reply built from the engine (never invented by the LLM)
```

**Design rules**
- Rules decide what's certain, the Bayesian network handles what's uncertain, and the LLM only *reads* what people say. It never decides eligibility or writes facts about schemes.
- A missed fact is cheap (the engine just asks about it). A wrong fact is not, so every fact is grounded in the user's own words and confirmed by the user.
- **The phone does no heavy work.** The LLM runs on a laptop or Trust server. The phone runs the engine and keyword rules (a few KB, milliseconds), and chat falls back to them with no network.

## Run the demo

You need Node 24+ and, for the AI model, [Ollama](https://ollama.com).

```bash
npm install
ollama pull qwen2.5:3b        # once, ~1.9 GB: reads facts and writes explanations
ollama pull bge-m3            # once, ~1.2 GB: multilingual search for scheme Q&A (RAG)
ollama serve                  # if it isn't already running

npm run agent                 # terminal 1: AI agent on :4100 (first start ~10 min to build its search index; later starts reuse agent/.cache)
npm run demo                  # terminal 2: production build with offline support on :5173
cd server && npx prisma generate && npm run dev        # terminal 3: login + database API on :4000 (needs server/.env)
cd ai-service && ./venv/bin/uvicorn main:app --port 8000   # terminal 4 (optional): Whisper speech-to-text
```

Open `http://localhost:5173`. Sign in with demo account **9988776655** (Anita Devi) or any new number; the OTP is always **123456** in development.
Life Plan alone: `http://localhost:5173/plan` (no sign-in). It starts with **"What is your ambition?"**: type *I want to buy a tractor next year, I have 3 acres*. Without Ollama or the agent, chat still works using the keyword rules.

**Database on college / office Wi-Fi:** Neon uses port 5432, which some networks block (login then hangs). Use a phone hotspot.

**Two phones (family + field worker):** put the laptop and phones on the same hotspot, run the app with `npx vite build && npx vite preview --port 5173 --host`, and open `http://<laptop IP>:5173` on each phone (the app forwards `/api`, `/agent` and `/voice` to the laptop). Family: 9988776655 (Anita, has field worker Lakshmi). Field worker: 9876543210 (Lakshmi Reddy, BM-1001). OTP 123456. Open help-request conversations refresh every 8 s, the bell every 20 s. The microphone needs https on phones, so typing only over `http://<IP>`.

**Sample policies to upload:** `sample-policies/` has Health (`Health_Arogya_Raksha_Policy.pdf`), Crop, Life, Livestock, Motor and Personal Accident.

**Languages:** English, Telugu and Hindi across the family pages (the header switch). Still English for Hindi users: the claim health check text (written by the server in English and Telugu), scheme facts in Ask Saathi, and Life Plan.

### Claim and offline test (5 minutes)

1. **My Policies → Add insurance policy**, upload the Health sample, check the fields, confirm.
2. **Ask Saathi:** "My son has dengue fever, is it covered?" · "Can I get spectacles?" · "My husband broke his leg".
3. **Claim Assistance → Prepare a Claim:** "My husband fell from the tractor and broke his leg yesterday" → Continue → *Your Health insurance can cover this*, then documents, where to get them, next steps and the claim chat.
4. New claim: "our cow died" → *None of your saved policies covers this*, then NGO suggestions and government schemes.
5. **Offline:** Edge DevTools → Network → Offline, tick a document → "1 change saved on this phone"; back online → sent.

**Using the model drive instead of downloading:** create a file `Modelfile` containing
`FROM /Volumes/PENTAGON128/1_llamacpp_gguf/q4_0/Qwen2.5-3B-Instruct-Q4_0-pure-embq8.gguf`, then run
`ollama create qwen2.5-3b-drive -f Modelfile` and start the agent with `AGENT_MODEL=qwen2.5-3b-drive npm run agent`.

### 3-minute demo script

1. **Start again.** Type: *I am 45, I grow paddy on 2 acres and I have 3 cows. We have a bank account.*
   The bot shows each fact with the words it came from. Tap **Yes, use these**. Five schemes turn green.
2. The bot asks the **one most useful question**: *Which ration card?* Tap **White card**. PM-JAY becomes eligible.
3. Type in Telugu: *మట్టి ఇంట్లో ఉంటాం, మాకు ఎవరూ ఆదాయపు పన్ను కట్టరు* ("we live in a mud house, nobody pays income tax").
   The "no" is read correctly, PMAY-G becomes eligible, and all 8 schemes are now checked.
4. **Turn off Wi-Fi and reload.** The app still opens, the answers are still there, and chat still understands *We have 2 goats* on the phone itself.

Points to say: the AI never decides eligibility; every fact is confirmed by the user; nothing heavy runs on the phone.

### Other commands

```bash
npm run dev                   # development server (no offline support)
npm run test:engine           # engine, extraction, agent, Gemini fallback and voice-digit tests (58)
npx vitest run src            # frontend tests: claims, coverage, offline sync, chat, field worker access, life plan goals (130)
cd server && npx vitest run   # server tests (Karthik's; use the shared Neon database, some delete demo-account rows)
node shared/engine/demo.ts    # terminal demo of the engine (add "te" for Telugu)
```

## Where things are

| Path | What it is |
|---|---|
| `shared/engine/contracts.ts` | Shared types: `Profile`, `LifePlan`, `SchemeResult`, `Question` |
| `shared/engine/schemes.ts` | 8 scheme rules (PM-JAY, PMAY-G, PMFBY, KCC, PMSBY, PMJJBY, livestock, APY) |
| `shared/engine/network.ts` | Bayesian network: 9 nodes incl. a hidden "economic situation" node, probability tables |
| `shared/engine/rules.ts` · `infer.ts` · `nextQuestion.ts` | Three-way rule check · exact inference · best next question |
| `shared/engine/buildLifePlan.ts` | One call → ranked schemes, reasons (en/te), risks, next question |
| `shared/engine/extract.ts` | Facts from text: keyword rules (en/te), quote check, "no" guard, merge with LLM facts |
| `shared/engine/existingCover.ts` | Saved policies → schemes already held + kinds of cover |
| `shared/engine/reply.ts` | The bot's reply, built from what changed in the plan |
| `agent/server.ts` · `agent/ollama.ts` | Agent service: `/agent/chat`, `/agent/plan`, `/agent/health`; Ollama client |
| `agent/knowledge.ts` · `agent/rag.ts` · `agent/answer.ts` | Scheme Q&A: verified knowledge (59 passages), bge-m3 retrieval, context-only answers by Qwen |
| `src/ai/claimIntake.ts` · `agent/claimIntake.ts` · `src/components/claims/WhatHappenedCard.tsx` | Claim intake: rules, LLM fallback, the step-1 card |
| `agent/directory.ts` | Reads the Neon `support_directory_entries` table (read-only) for the agent's search |
| `shared/engine/questions.ts` | Is it a question, which scheme; offline summary on the phone |
| `src/pages/plan/LifePlanPage.tsx` · `src/components/plan/ChatPanel.tsx` | The `/plan` screen and chat |
| `src/components/auth/VoiceDigits.tsx` · `src/voice/digits.ts` | Voice sign-in: say your phone number and OTP, read-back of what was heard |
| `src/ai/coverageCheck.ts` · `src/ai/rag.ts` | Coverage rules: quote the policy's own covered / waiting / not-covered lines; policy text split by section |
| `src/claims/claimCoverage.ts` · `autoDecide.ts` | C-2 coverage per policy, and the automatic "covered / maybe / none" answer after the claim questions |
| `src/claims/nextSteps.ts` · `documentGuide.ts` · `claimHelper.ts` | C-3 what to do next · C-4 where to get each document (AP / TS) · C-5 claim helper chat rules |
| `src/components/claims/` | WhatHappenedCard, PolicyCoverageCheck, CoverageDecisionBanner, NextStepsPanel, ClaimHelperChat |
| `src/offline/` · `src/components/SyncStatusBar.tsx` | Offline backup and sync (see below) |
| `src/voice/useHoldToSpeak.ts` · `src/components/voice/HoldToSpeak.tsx` | Hold-to-speak with "check what I heard" and a speech-language dropdown (English default) |
| `public/sw.js` · `public/site.webmanifest` | Offline support and install-to-home-screen |
| `sample-policies/` | Sample policy PDFs for testing uploads and coverage |
| `src/i18n/hi.ts` · `src/i18n/pick.ts` | Hindi text for the app's sections · `tri()` / `inLang()` helpers (English, Telugu, Hindi; English when a Hindi line is missing) |
| `src/components/ui/PageTitle.tsx` · `BackLink.tsx` · `layout/AppSidebar.tsx` | One page heading and back link everywhere · sticky sidebar, one menu, phone bottom bar |
| `src/lib/useLiveRefresh.ts` | Refreshes a page every few seconds while it is open and online (help conversations, bell) |
| `src/plan/goals.ts` · `src/components/plan/AmbitionPlanner.tsx` | Life Plan ambitions: reads "I want to buy a tractor next year", lists the schemes, subsidies, loans and insurance for it (with a fit badge from the family's answers and the official source), the steps, and a calendar (phone calendar export) |
| `src/schemes/familyBenefit.ts` | National Family Benefit Scheme note for deaths (₹20,000 one time, BPL), checked on myScheme |
| `src/policies/policyDates.ts` · `src/ai/deathAnswer.ts` | Is a policy in force on a day · death answer from saved policy details |
| `agent/.cache/` (not in git) | Saved search vectors and a copy of the Neon directory: fast restarts, works when Neon is unreachable |

`shared/engine` has no dependencies, so the phone, the agent and any server use the same code. In the frontend, import it as `@engine/...`.

## Cloud option: Gemini with fallback to Qwen

Rules answer first, as before. When the AI is needed, Gemini (cloud) writes the answer if keys are set; if every key is
rate-limited, a key is wrong, or there is no internet, **Qwen on the laptop answers instead**. Every AI answer in the app
shows who wrote it: "· Gemini (cloud)" or "· Qwen (on this laptop)".

1. Get a key at https://aistudio.google.com/apikey (each person from their own Google account).
2. `cp agent/.env.example agent/.env` and set `GEMINI_API_KEYS=key1,key2` (the file is ignored by git).
3. Restart the agent (`npm run agent`). `GET /agent/health` shows `cloud: { scope, model, keys, resting }`.

| Setting `AGENT_CLOUD` | What goes to Gemini |
|---|---|
| `schemes` (default with keys) | Only questions with no family data, e.g. "explain PMFBY". Answers that include saved policies stay on Qwen |
| `all` | Also policy answers, the claim chat and claim checks. Sends policy and claim text to Google: **sample data only** (presentation) |
| `off` | Never |

Model: `gemini-3.5-flash-lite` (about 8–10 s per answer; Qwen on the laptop is about 2–3 s once loaded). Keys take turns; a rate-limited key rests for the time Google asks (usually ~1 min) and the next is used. The same question within an hour reuses the answer. Code: `agent/gemini.ts`, `agent/llm.ts`; tests in `agent/gemini.test.ts`.

## Agent API (for Vrinda's service or any client)

```
POST /agent/chat  { "message": "...", "profile": {...}, "lang": "en", "policies": [...] }  →  { facts: [...], mode, ms, answer: { text, sources } | null }
POST /agent/plan  { "profile": {...} }                    →  LifePlan
POST /agent/policy-ask { question, policyLabel, details, passages } →  { text, sources }   (Chandan: answers about one saved policy)
POST /agent/claim-intake { text, today? }                 →  intake + mode   (C-1: the LLM fills only the parts the rules missed)
POST /agent/claim-ask  { question, claim: [lines], passages } →  { text, notSure }   (C-5: questions about one claim)
GET  /agent/health                                        →  { model, llm: true|false, cloud: { scope, model, keys, resting } }
```

`/agent/chat` only *proposes* facts. The client shows them for confirmation, then calls `applyFields` + `buildLifePlan`.

## Test results (9 Dec, MacBook with 8 GB RAM)

| What | Result |
|---|---|
| Fact extraction, plain LLM (qwen2.5:1.5b) | 11/14 facts found, **14 invented** |
| With quote check (1.5B) | 10/14, 2 wrong (Telugu "no bank account" read as yes) |
| With quote check (3B) | 7/14, **0 wrong** |
| Final pipeline (3B + rules + guards), 10 test sentences | All correct in automated tests; English 2.4 s, Telugu 1.9 s end to end |
| Engine speed | Typical <5 ms, empty profile ~150 ms |
| App bundle on first load | 126 KB compressed (was 152 KB). OCR and AI-search libraries load only when used |

## Model comparison (9 Dec, 14 test sentences, en + te)

| | Pen-drive `Qwen2.5-3B` pure Q4_0 | **Official `qwen2.5:3b`** (Q4_K_M) |
|---|---|---|
| Model alone: right / wrong facts | 18/24 · 14 wrong | **20/24 · 4 wrong** |
| Final (model + guards + rules) | 20/24 · 3 wrong | **22/24 · 2 wrong** |
| Runaway answers (model never closes a quote) | 1 of 14 | **0 of 14** |
| Average time | 2.3 s | **1.9 s** |

The agent now uses the official build by default (`npm run agent`). Known misses: "pink card" without the word "ration", and Telugu number words ("యాభై").

## Overlap to resolve with Chandan

Partly done: Ask Saathi (`/individual/assistant`) now sends event questions ("my cow died", "broke my leg") to the policy types that can pay and uses the coverage rules first. Original note: his assistant has its own question flow and rules for 6 schemes, separate from the engine and agent used by `/plan`. Both work. Before the demo, agree on one path, e.g. his corner button opens `/plan`'s chat, or his finder uses `shared/engine` rules, so families don't get two different answers.

## Claim assistance (three levels everywhere)

| Feature | Agent (rules) | LLM (only if rules can't) | Otherwise |
|---|---|---|---|
| C-1 Tell us what happened | type, date, who, where from the words | missing parts, kept only if quoted | person fills in |
| C-2 Does this policy cover it? | policy's own covered / waiting / excluded lines | grounded answer from the policy text | "Not sure, ask the insurer" |
| C-3 What to do next | always rules | (explain via C-5) | |
| C-4 Where do I get this? | fixed AP / TS guidance | never (wrong office = wasted trip) | "Ask insurer / bank / field worker" |
| C-5 Claim helper chat | documents, deadline, readiness, next steps, where, approval | other questions, from the claim + policy text | "Not sure, ask the insurer" |

**Straight to the answer (individuals):** after the claim questions every saved policy is checked automatically. Covered → the claim opens with that policy, a banner quoting the policy, then documents and steps. None covers it → the reason per policy, then NGO suggestions and government schemes (Karthik's panels, unchanged). Field workers keep the manual list.

## Offline backup and sync (`src/offline/`)

The family's policies and claims are kept on the phone, and changes made with no connection are sent when one comes.
Plain web code (IndexedDB + fetch), so the Android app can reuse it. **No server changes:** queued changes replay through the existing API.

| Piece | What it does |
|---|---|
| `store.ts` | Storage on the phone, one database per signed-in person: saved copies, outbox, refused changes, files waiting to upload |
| `outbox.ts` | Sends changes in the order they were made. Things made offline get a temporary id (`local-…`), swapped for the server's id in later changes. No connection or server down → stop, keep, retry. Sign-in expired → keep, ask to sign in. Server refuses → kept in "failed", never lost |
| `sync.ts` | Reads: server first, saved copy when offline. Writes: sent now if possible, else saved, shown at once, sent later. Syncs on app start, when the connection returns, when the app is reopened, and every 5 min |
| `PolicyService` / `ClaimService` | Same functions as before, now with offline backup (list, open, create, edit, delete, checklist, document upload) |
| `SyncStatusBar` | One line under the header: "3 changes saved on this phone…", "Try now", sign-in needed, or refused changes |

Also changed: the app no longer signs the person out when it opens without a connection (only a refused sign-in does). Sign-out removes the phone copy unless some changes were never sent. Claim errors now separate "no connection" from "refused", so refused changes are never queued.

**Still open (needs Karthik):** login lasts 8 hours with no renewal, so after a long time offline the person must sign in again to send changes (they are kept meanwhile). Photos are not yet shrunk before upload. A claim started offline gets its document list only once it reaches the server.

## Status

| Area | Status | Notes |
|---|---|---|
| Rules engine, Bayesian network, next question | ✅ Done | 8 schemes, reasons in English and Telugu |
| Life Plan screen `/plan` | ✅ Done | Likelihood bars, remove facts, read aloud |
| Chat agent with confirmations | ✅ Done | LLM + rules, quote check, "no" guard, number guard |
| Works offline | ✅ Done | After one visit; chat falls back to on-phone rules |
| Lighter first load for cheap phones | ✅ Done | Pages other than Home and Life Plan load on demand |
| Scheme rules verified | ✅ Done (9 Dec) | All 8 checked against official sources; each card shows what the family must still confirm |
| Saved policies → existing cover | ✅ Done | Signed-in families: confirmed, unexpired policies mark schemes "Already have it" and remove matching risks. Tested with unit tests; needs the team's DB server for a live check |
| Claim assistance C-1 to C-5 + straight to the answer | ✅ Done | Rules first, LLM only when rules can't, else "not sure". Tested in Edge with the real database (9 Dec) |
| Policy coverage check | ✅ Done (10 Dec) | Bullets quoted one at a time, wrapped lines kept whole, "unless" exclusions answered "Maybe" with the exception, headings like "Scope of cover" recognised. Checked on 3 real sample PDFs and with the real server (answer in ~1 s) |
| Offline backup and sync | ✅ Done | Policies and claims on the phone, changes sent when connected. Edge check: still signed in offline, saved data shown. Login renewal and photo shrinking need Karthik |
| Voice | ✅ Done | Hold-to-speak in chat, Ask Saathi and claims; speech-language dropdown; voice sign-in (not yet browser-checked) |
| Life Plan: ambitions and calendar | ✅ Done (10 Dec) | "What is your ambition?" → schemes and help for it (tractor, drip, pucca house, health, pension, or the family's own goal) → simple calendar of steps; AI chat opens as a window |
| Hindi | ✅ Done (10 Dec) | Family pages, claim steps, coverage answers, claim chat, Ask Saathi, voice controls. Server-written claim health text and Life Plan still English for Hindi |
| Site cleanup (15 fixes) | ✅ Done (10 Dec) | Sticky sidebar, one menu (+ phone bottom bar), one page each for claims and renewals, welcome banner on Overview only, app name once, compact claim steps on phones, family wording, one date format, 44 px buttons, same page widths and back links |
| Family ↔ field worker on two devices | ✅ Done (10 Dec) | Through the server; conversations refresh every 8 s, bell every 20 s. Field workers have no bell yet |
| Death with no policy | ✅ Done (10 Dec) | National Family Benefit Scheme note in Ask Saathi, the claim answer and the agent |
| Agent startup | ✅ Done (10 Dec) | Restarts reuse saved vectors (seconds instead of ~10 min) |
| Merged with the team | ✅ Done (9 Dec) | Karthik's redesign, Chandan's Ask Saathi; whole branch merged into `main` (`7656c8c`) |
| Probabilities | 🟡 Estimates | Expert guesses; to be checked with Trust staff |
| Scheme Q&A with RAG | 🟡 English done | "explain PMFBY", "what is a waiting period?", "I have 3 cows, what is livestock insurance?" answered by Qwen from verified context, with sources. **Telugu on hold**: qwen2.5:3b writes unreadable Telugu, so Telugu questions get the verified Telugu summary. **Known bug:** "when does my insurance expire" while not signed in can make up a date |

**How the scheme rules were checked (9 Dec 2026)**

| Scheme | Official rule | In the app |
|---|---|---|
| PMSBY | Age 18–70, bank or post office account, ₹20/yr | Same |
| PMJJBY | Join at 18–50 (cover to 55), ₹436/yr | Same |
| APY | Age 18–40, savings account, not an income-tax payer (since 1 Oct 2022) | Same |
| PM-JAY | Family on SECC 2011 / state list, **or anyone aged 70+** | White ration card used as the AP/Telangana list; 70+ always eligible. Note: confirm on the PM-JAY list |
| PMAY-G | Kutcha / no house, not a taxpayer, plus exclusions (govt job, income >₹15k/month, >2.5 acres irrigated) | Main conditions; the exclusions are shown as a note |
| PMFBY | Farmers incl. tenants and sharecroppers, notified crops and areas | Any farmer; note covers notified crops and tenancy proof |
| KCC | Owner cultivators, tenants, oral lessees, sharecroppers, animal husbandry | Farmer or has livestock |
| Livestock insurance | Owners of cattle, buffalo, sheep, goats etc.; ear tag required | Has livestock; note covers ear tag and state subsidy |

The app says "you can apply / you are likely covered", never "approved". Sources are linked on every scheme card.

## Changelog

| Commit | What changed |
|---|---|
| *(this commit)* | **Life Plan: "What is your ambition?"** (`src/plan/goals.ts`, `AmbitionPlanner.tsx`). The page now starts with one question. The family writes their ambition (or holds the mic, or taps an idea); facts in the same sentence ("3 acres") are read offline. **Step 1, schemes and help for you:** one card per scheme, best fit first, each with what they get, who can get it, how to apply, "from your answers", the official source and a badge (You may qualify / Needed when you buy / Already have it / Check with the office / Not for you). Tractor: SMAM subsidy (AP up to 50% for small and marginal farmers; the state sets the maximum by tractor size; one per family; not 2024-25 beneficiaries), Custom Hiring Centre, farm loan up to ₹2 lakh without collateral (RBI, from 1 Jan 2025), tractor insurance, PMSBY. Drip: PMKSY 55% / 45% up to 5 ha (APMIP / TGMIP), loan, PMFBY. House: PMAY-G. Health: PM-JAY, PMSBY. Pension: APY, PMJJBY. Own goals point to Ask Saathi. **Step 2, steps and calendar:** month-by-month steps to the goal month, optional farming / crop-insurance / PMSBY-PMJJBY / saved-policy renewal dates, and "Add to my phone's calendar" (.ics). No money to type in. The AI chat and the full scheme list open on demand (window / section). English, Telugu, Hindi. Facts checked 10 Dec against RBI, the AP budget (SMAM), PMKSY, PIB/MyGov (PMFBY dates). Fixed while testing: renewal reminders one day early (time zone), last step cut off at 12 months, engine reasons not passed to cards. Checked: 130 frontend + 58 engine/agent tests, both type checks, build; Edge on desktop and phone (English, Hindi), and with the real database as qwerrr (4 saved policies' renewals on the calendar, chat window answers) |
| `0d498e5` | **Site cleanup, Hindi, coverage fixes, family benefit, live updates, faster agent start.** (1) **15 UI fixes** from a check of every family page on desktop and phone: sidebar stays in place; one menu (same order and icons; Ask Saathi and Life Plan added) and a **phone bottom bar** (Home, Policies, Claims, Ask Saathi, More) instead of the dashboard tab row, cut-off tabs and floating buttons; claims and renewals each one page (old `?section=` links forward); welcome banner on Overview only; app name only in the header; claim page title first, compact step line on phones, family wording, "2 Dec 2026" dates, 44 px buttons; "1 claim being prepared", no "0 pending" chip; same page widths and "← Back to dashboard"; policy card shows the insurer instead of the type twice. (2) **Hindi**: ~490 app texts (`src/i18n/hi.ts`) plus Hindi in claim steps, coverage answers, claim chat, document guide, Ask Saathi, voice controls; server text falls back to English. (3) **Coverage rules**: bullets split, wrapped lines joined, duplicates removed, "unless" = "Maybe", normal-case headings, best-matching line quoted; the rules no longer wait for the in-browser AI model (they read the policy text directly: answer in ~1 s). (4) **National Family Benefit Scheme** note for deaths (checked on myScheme). (5) **Live refresh**: help conversations every 8 s, bell every 20 s, only while open and online. (6) **Agent cache** in `agent/.cache` (vectors + directory copy). Checked: 113 frontend + 58 engine/agent tests, both type checks, build; Edge with pretend data on desktop and phone, and with the real database (qwerrr: sign-in, 6 policies, 2 claims, claim page, rules answer from the uploaded policy, Hindi) |
| `703ea8c` | **Field worker access shows one card per worker** (`IndividualConsentPanel`, `consentView.ts`). Each "Grant access" makes a new server record and ends the old one (kept as a privacy record), and the panel listed every record, so the same worker appeared again and again as REVOKED. Now: one card per worker with the current state ("Has access · until 16 Dec 2026" or "No access · you removed it on …"), Revoke or **Give access again** on the card, older records folded under "Past access (n)", and workers who already have access are not offered again. English, Telugu, Hindi. Server unchanged. Browser-checked on the demo account (13 records → one card). 108 frontend tests |
| `9a2617f` | Gemini model set to **`gemini-3.5-flash-lite`**: `gemini-2.5-flash` is closed to new users (404). Compared on 9 Dec: 3.5 Flash Lite answered fully in ~8 s; 3.5 Flash cut its answer short (its thinking used the token budget); 3.8 Flash and flash-latest took over 20 s. Newer models get room for thinking (at least 1,024 output tokens). Checked live: two keys take turns, and the agent's `/agent/chat` answered "what is PMSBY?" through Gemini with sources |
| `c1da29d` | **Cloud option: Gemini with automatic fallback to Qwen** (`agent/gemini.ts`, `agent/llm.ts`, `agent/.env.example`). Several keys take turns; a rate-limited (429), wrong (400/401/403) or failing key rests and the next is used; all resting or no internet → Qwen on the laptop. `AGENT_CLOUD=schemes` (default with keys: only answers with no family data) / `all` (sample-data demos) / `off`. Same question within an hour reuses the cloud answer. Every AI answer in the app now says who wrote it (Life Plan chat, Ask Saathi, coverage check, decision banner, claim chat). Checked against Google's real API with fake keys: both refused, Qwen answered. 57 engine/agent tests (7 new) + 105 frontend |
| `b101fa0` | **Ask Saathi and claim fixes from testing** ("my son has dengue" and "my father died… i need money" both asked "which one policy?"): (1) policies that have **ended or not started** are never offered for something happening now; if only ended ones fit, it says so ("This policy ended on 1 Jan 2026… renew it"). The claim check does the same against the **incident date** (`src/policies/policyDates.ts`); (2) new **death** event (a person, after animal deaths) → life and personal-accident policies, not health; (3) **death answer from saved details** when there is no document (`src/ai/deathAnswer.ts`): whose name the policy is in, amount, nominee, papers, and "if he or she was not insured under this policy, it does not pay". Also: vitest no longer picks up the `node:test` voice tests (they run in `npm run test:engine`). Browser-checked on the demo account. 105 frontend + 50 engine tests |
| `44acdf3` | README brought up to date: how to run the full app (server, Whisper, demo login, hotspot tip), sample policies and a 5-minute claim and offline test, new files, claim agent API, status rows for claim assistance, coverage check, offline sync, voice and the merge, test counts |
| `7656c8c` | **Merged into `main`** (approved by Shubham). Main's own commits were already on this branch (same changes, different ids), so this branch's files are kept; `server/.env` stays tracked on main so nobody's local setup breaks (rotate the Neon password and remove it later). Added `sample-policies/Health_Arogya_Raksha_Policy.pdf` (sample family health policy). Tested on 9 Dec: 95 frontend + 45 engine tests; 55 of 56 server tests in 9 suites against Neon (1 test expects INDIVIDUAL for a FAMILY policy, a test mistake); Edge with the real database: sign-in, policies, claims, and offline (still signed in, saved policies and claims shown). Known, fix next: bullet points merged in coverage quotes; "unless" exceptions answered as a flat No |
| `43574aa` | **Voice sign-in** (`src/components/auth/VoiceDigits.tsx`, `src/voice/digits.ts`): on the mobile-number and OTP steps, **Listen** reads the step aloud ("Please say your 10 digit mobile number", "Please say the code"; the code step reads it on arrival) and **hold the mic** to say the number. Whisper hears it in the app language, the digits fill the box and are read back ("I heard 9 8 4 8 0... press Continue"); nothing is submitted by voice. Understands numerals, "double five", English/Hindi/Telugu number words and scripts, ordinals Whisper writes for Telugu, and a spoken +91 or 0. Hindi voice for read-back. Also: the API server no longer crashes when the Neon database is asleep (renewal scheduler errors are caught). Checked in Edge with a fake mic in English, Telugu and Hindi (number → code → Verify accepted); 50 engine tests (5 new), type check, build |
| `545b346` | Applied Chandan's `d9c8109` from `main`: the assistant is now called **Ask Saathi** (floating button and page title). His `0882b91` (assistant route and button after the redesign) was already here. 95 frontend tests, type check, build |
| `708e4c1` | **Offline backup and sync** (`src/offline/`): policies and claims saved on the phone; changes made offline (new or edited policy or claim, checklist, document and photo uploads) are saved, shown at once, and sent in order when a connection comes. Temporary ids are swapped for server ids; refused changes are kept, not lost. No server changes. The app stays signed in when opened offline. Sync notice under the header. 95 frontend tests (10 new) plus a check in Edge that queued changes and photos survive closing the app |
| `573206e` | docs: the UI redesign merge |
| `d02cb27` | Applied Karthik's **"redesign the UI"** from `main` (`9d15827`): sidebar layout, UI kit (Card, Button, Input, Alert, Badge, ProgressSteps), **Suraksha Saathi** branding, Hindi app language, claims list (`/individual/claims`), claim assistance requests (`/individual/assistance/:id`, `/field-worker/assistance/:id`) and the real `claimReference` server code (the local workaround is removed). Kept on top: on-demand page loading, Life Plan link, Ask BIMA button, and on the claim page Tell us what happened, the automatic answer, coverage check, what to do next, document guide and claim chat, now in the new design. Our claim helpers have English and Telugu text, so Hindi readers see English there for now. Offline cache now uses `site.webmanifest` (cache version `bimamitra-v2`). 85 frontend + 45 engine tests, both type checks, build. **Not browser-tested yet:** Neon was unreachable from this laptop (port 5432 timed out) |
| `142878d` | **Claims go straight to the answer** (individuals): after "Tell us what happened" and the details, every saved policy is checked automatically (C-2: rules, then AI, then unsure). **Covered** → the claim opens with that policy linked and a banner ("Your Health insurance can cover this" + the policy's own lines), then documents, where to get them, next steps and the chat. **None covers it** → a clear "None of your saved policies covers this" with the reason per policy, then NGO suggestions and government schemes (panels unchanged), plus "Prepare the claim papers anyway" / "Choose a policy myself". Field workers keep the manual list. Fixes from testing: coverage is decided from the family's own words for broad incidents (a collapsed roof was read as a covered illness), and the AI's "who / where" must be words the person said. 85 frontend tests. |
| `2531b55` | Pulled the UI work from `main` (Chandan, 5 new commits; the rest of `main` were rewritten copies of this branch's commits, already here): **Ask BIMA** (renamed assistant, new icon), **one policy at a time** (with several policies it asks which one, showing only names), better auto-fill (insurer from letterhead or known names such as LIC). Combined with this branch: event questions first narrow to the policy types that can pay (illness → health, animal death → livestock), then "which one?" only among those. Fixed a leftover `/family/assistant` link. 80 frontend + 45 engine tests, both type checks, build |
| `fc6013c` | **Claim assistance C-5, claim helper chat** on the claim page (`src/claims/claimHelper.ts`, `ClaimHelperChat`, `POST /agent/claim-ask`), with hold-to-speak: **rules** answer documents still needed, deadline, readiness, next steps, where to get a document, "explain" a readiness item and "will it be approved" (only the insurer decides) → **LLM** only for other questions, from this claim's details and its policy's text → "Not sure, ask the insurer". "Ask about this" in What to do next sends the step to the chat. Browser-checked on an existing claim (no new data created); NGO panel untouched. 75 frontend tests |
| `6f66c03` | **Claim assistance C-4, "Where do I get this?"** under every checklist item (`src/claims/documentGuide.ts`): which office or person issues it in AP / Telangana, plus a practical tip (death registration within 21 days, FIR copy, itemised bills, 72-hour notice for local crop damage, "no tag, no claim"...), in English and Telugu. Covers every document the checklist can ask for; unknown documents get "ask the insurer / bank / field worker", never an AI guess |
| `c0376ba` | **Claim assistance C-3, "What to do next"** on the claim page (`src/claims/nextSteps.ts`, `NextStepsPanel`): ranked to-do list from the readiness check, deadline and checklist: red fixes (urgent) → deadline → documents to get and amber fixes (soon) → uploads of documents marked "have" (later). Rules only: deadlines and documents are never guessed by the AI |
| `e4d617f` | **Claim assistance C-2, "Does this policy cover it?"** on step 3, under each suggested policy (`src/claims/claimCoverage.ts`, `PolicyCoverageCheck`): wrong kind of policy said at once → **rules** quote the policy's covered / waiting / not-covered lines ("Checked against your policy") → **LLM** only if the rules can't decide ("AI explanation, please verify") → "Not sure, ask the insurer". Animal deaths now checked before illness ("cows died of disease"). Browser-checked: accident → health policy quoted, crop / livestock / life marked as a different kind; cows → livestock policy with "no tag, no claim" |
| `0e8416c` | **Claim assistance C-1, "Tell us what happened"**: one spoken or typed sentence on step 1 of claim preparation fills incident type, date, who/what and where. Three levels: fixed rules (`src/ai/claimIntake.ts`: relative dates like "on Monday" / "last night", relations, animals, crops, places; en + te) → local LLM only for missing parts, kept only if it quotes the sentence (`agent/claimIntake.ts`, `POST /agent/claim-intake`) → otherwise left for the person. Each value labelled "Read from your words" or "AI suggestion, check"; nothing is filled until "Yes, use these". NGO recommendations and government schemes untouched. 59 frontend + 45 engine tests |
| `66f22a1` | **Speech language: English by default**, with a "Speaking language" dropdown under the input in both chats (Telugu, Hindi, Tamil, Kannada, Marathi, Bengali, Auto-detect), remembered on the phone. Whisper service takes a `language` form field (default `en`, `auto` = detect, others rejected). Includes the local `whisper_service.py` fix (decodes browser audio with PyAV for Python 3.14 and accepts a language) |
| `18890e1` | **Mic in the Ask AI chat** (`/individual/assistant`): same hold-to-speak + "Check what I heard" as the Life Plan chat. Voice code is now shared: `src/voice/useHoldToSpeak.ts` + `src/components/voice/HoldToSpeak.tsx` (button, status, check bar); the Life Plan chat uses it too (−230 lines). Browser-checked with a simulated mic: "When does my health policy expire" → "Expiry date: 2027-03-31" |
| `8eea70b` | **Hold-to-speak** 🎤 (mouse, touch, keyboard) and **"Check what I heard"** before sending (Whisper misheard "ill" as "still"). Agent answers by **what happened**: illness/injury → PM-JAY (+PMSBY), death → PMJJBY/PMSBY, crop loss → PMFBY, animal death → livestock; adds the family's matching saved policies; asks "What happened?" when a cover question is vague; no unrelated schemes (crop insurance was offered for a sick child); statements like "my husband broke his leg" get answers; clean citations; says whose life a policy covers. 45 engine/agent + 49 frontend tests; browser-checked with a simulated microphone |
| `aeb025d` | Took Chandan's 5 new commits from `feature/ai-policy-assist` (his older ones were already here, identical): "Ask AI" corner button; same policy can't be added twice; policy FAQ card removed; **coverage page reads summary / covered / not covered from the uploaded document** (`src/ai/policySections.ts`) for health, life, livestock, crop, motor and personal-accident layouts; 5 sample policy PDFs in `sample-policies/`. 49 frontend + 40 engine tests, both type checks, build |
| `5e42b22` | Merged `main` (Karthik: unified login, FAMILY → INDIVIDUAL accounts, `/individual/...` pages, admin dashboard, fixed schema + seed). Life Plan at `/plan`, assistant at `/individual/assistant`, corner chat button and saved-cover banner moved to the new role and URLs. Old `/family/...` links redirect. Server type check, 45 frontend + 40 engine tests, build |
| `988c559` | Coverage check fixes from testing with Anita's sample policies: each event asks only the policy types that can pay (illness/injury/spectacles → health, animal death → livestock); quotes single sentences, not merged blocks; "will it pay" no longer answers with premiums; "my cow died, what will I get?" no longer blocked by the claim-decision rule; more illnesses (dengue, malaria, typhoid…). Browser-checked: leg fracture, dengue, spectacles, nominee. 45 frontend tests |
| `021b879` | Policy questions like "leg fracture": (1) routed to the right policy type; (2) search adds insurance words; (3) **policy documents keep their section headings** (WHAT IS COVERED / WAITING / NOT COVERED) on every passage; (4) **rule-based coverage check** (`src/ai/coverageCheck.ts`) answers injury, illness, operation, animal death, cosmetic, spectacles, dental and hearing-aid questions by quoting the policy's own covered / waiting / exclusion lines, before any AI; (5) one "Sorry, I couldn't find this" instead of one per policy. 41 frontend + 40 engine tests. Browser check pending: login broken by an unpushed database change (FAMILY role renamed INDIVIDUAL) |
| `be98582` | Merged Chandan's `feature/ai-policy-assist`: chat answers questions across a family's saved policies, and `/agent/policy-ask` lets Qwen answer from a policy's own uploaded text (`agent/policyAnswer.ts`, `src/ai/policyChat.ts`, `/family/assistant`). One conflict in `agent/server.ts` (imports) resolved keeping both his route and the directory refresh. Checks: 40 engine/agent + 28 frontend tests, type check, build |
| `a156915` · `774fa85` | Merged `main`: Pawan's directory (448 entries: 64 schemes + 384 NGOs, `server/data/support-directory.json`, 3 migrations) and Karthik's NGO recommendations on the claim screen (`/api/v1/ngos`, `NgoRecommendationsPanel`). `server/.env` removed from tracking on this branch (still tracked on `main`). Checks: 36 engine + 18 frontend + 3 data tests, both type checks, build |
| `1f7f7f5` | Neon scheme & NGO directory (105 entries, read-only) added to the agent's search; re-checked every 10 min, rebuilt when it changes. Questions about our 8 schemes use verified facts only. Startup ~2 min while embedding |
| `aed0c65` | Merged Chandan's `feature/ai-policy-assist`: corner chat button on family pages and `/family/assistant` (no-insurance scheme finder, 6 health/protection schemes in `src/schemes/governmentSchemes.ts`). All checks pass (36 engine + 18 frontend tests, build) |
| `2bccd85` | Scheme Q&A with RAG: Qwen explains schemes in its own words from retrieved, verified context (`agent/knowledge.ts`, `agent/rag.ts` with bge-m3, `agent/answer.ts`); answers shown in chat with sources; Telugu on hold (verified Telugu summary shown instead) |
| `41341f1` | Cut-off model answers keep their complete facts (`agent/parse.ts`); default model is the official `qwen2.5:3b` (see model comparison); 36 tests |
| `a0f7fe8` | "We also have 2 goats" adds to the known animal count (English and Telugu); 32 tests |
| `f4a4431` | Saved policies count as existing cover (`shared/engine/existingCover.ts`); risks use real cover, new accident-cover risk; 31 tests |
| `646603b` | Scheme rules checked against official sources; age 70 handled exactly (PMSBY to 70, PM-JAY from 70); "what to confirm" note on every scheme card; 29 tests |
| `2b382f7` | Chat agent (`agent/`), grounded fact extraction (en/te), chat with confirmations on `/plan`, offline support, lazy-loaded pages, demo script |
| `cd3db33` | This README |
| `ef6a380` | Life Plan screen at `/plan`, linked from header and home page |
| `44d512a` | Reasoning engine: rules, Bayesian network, next-best-question, tests, terminal demo |
| `784d2f9` | `docs/AI_WORK_SPLIT.md`: how the AI work is split between Shubham and Vrinda |
