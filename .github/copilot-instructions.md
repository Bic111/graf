# Copilot project guide: LadybirdGraf

This repo is a Next.js 15 + Firebase app with Genkit-powered AI for scheduling. Follow these conventions to be productive fast.

## Architecture and key modules
- App shell: Next.js App Router in `src/app/**`. Global providers live in `src/app/layout.tsx` and wrap the UI with `FirebaseClientProvider` and shadcn/ui sidebar.
- Firebase client runtime: `src/firebase/index.ts` initializes SDKs; toggles emulators when `NEXT_PUBLIC_USE_EMULATORS=true`. Never modify `initializeFirebase`.
- Firebase context/hooks:
  - Provider and hooks in `src/firebase/provider.tsx` expose `useFirebase`, `useAuth`, `useFirestore`, `useUser`.
  - Firestore hooks: `src/firebase/firestore/use-collection.tsx` and `use-doc.tsx`. CRITICAL: Always memoize refs/queries with `useMemoFirebase` (from `src/firebase/provider.tsx`). The hooks enforce this and throw if not memoized.
  - Permission errors propagate via `errorEmitter` and `FirestorePermissionError`; `src/components/FirebaseErrorListener.tsx` throws to `src/app/global-error.tsx` for UX.
- AI/Genkit:
  - Genkit config in `src/ai/genkit.ts` (Gemini 2.5 Pro; local vector store dev plugin). Global instance `ai`, plus `createGenkitWithApiKey(apiKey)` for per-request keys stored in Firestore (`config/ai_config`).
  - Flows: `src/ai/flows/*` registered via `src/ai/dev.ts` for the dev server (`genkit:dev`). Examples: `ai-schedule-generation.ts` (main schedule generator), `scheduleRAG.ts` (RAG index + QA).
  - Prompts and rules in `src/ai/prompts.ts`; business guidelines persisted via `src/lib/ai-guidelines.ts` (Firestore admin).
- Scheduling domain:
  - Types in `src/lib/types.ts` define AIInputV2/AIOutputV2 and UI Schedule types.
  - Conversion helpers: `convertAIOutputV2ToSchedule` in `src/lib/ai-input-builder.ts` adapts AI output to the UI format while preserving multi-row assignments.
  - Validation pipeline in `src/lib/validation/*` with rules for rest periods, hours, Sundays/holidays, and night shifts. Auto-fix in `src/lib/validation/auto-fix.ts`.
  - Workflow chain: `src/lib/workflows/schedule-workflow-chain.ts` orchestrates generate → validate → auto-fix → optional balance optimize.

## Data and environment
- Firestore security: `firestore.rules` currently requires `request.auth != null` for all documents.
- Emulators: ports Firestore 8080, Auth 9099, UI 4001. Toggle with `NEXT_PUBLIC_USE_EMULATORS=true` (client) and same variable checked in `src/firebase/admin.ts` (server). Admin mode requires `FIREBASE_SERVICE_ACCOUNT_KEY` JSON when not using emulators.
- Genkit/Gemini: API key reads from `GOOGLE_GENAI_API_KEY` or `GEMINI_API_KEY`, and may be loaded from Firestore by `loadApiKey()`.

## Developer workflows
- Package scripts (npm/pnpm both fine; lockfile is pnpm):
  - Dev app: `npm run dev` (Next.js on http://localhost:9002, Turbopack).
  - Genkit dev: `npm run genkit:dev` (flows from `src/ai/dev.ts`, default port 4000).
  - Emulators: `npm run emulators` (imports `./emulator-data`).
  - One-shot Windows startup: `scripts/start-all.bat` launches Emulators, Genkit, and Next in separate terminals and waits until all are ready.
  - Build: `npm run build`. Note: `next.config.ts` ignores TS/ESLint errors during build—run `npm run typecheck` and `npm run lint` explicitly.
  - Tests: `npm test` (Jest with `next/jest`, jsdom env). Test paths under `src/**/__tests__/**` or `src/**/?(*.)+(spec|test).tsx?`. Example: see `tests/workflows/schedule-workflow-chain.test.ts`.

## Coding patterns and conventions
- Client vs server:
  - UI components and Firebase hooks are client components (`'use client'`).
  - AI flows that call Genkit are server-side files and may use `'use server'` where applicable.
- Firestore access:
  - Always build refs/queries with `useMemoFirebase(() => collection(db, 'x') | doc(db, 'x','y'), [db])` before passing to `useCollection`/`useDoc`.
  - Handle permission failures centrally; do not sprinkle try/catch—let hooks emit and the global error boundary render the message.
- Scheduling data shapes:
  - AIOutput v2: day keys are strings "1".."N"; each shift is an array of `{ rowId, index, assignedEmployeeId, requiredRole? }`.
  - UI Schedule still exposes `assignedEmployeeIds` for backward compatibility; use `assignments` for multi-row awareness. Use `convertAIOutputV2ToSchedule` on AI responses.
- Validation inputs: `validateSchedule(schedule, employees, leaveRequests, sickLeave, validationConfig, scheduleParams, employmentLimits, month, year)`. Many helpers accept either legacy or row-based shift settings.
- Anonymous auth: On client mount `FirebaseClientProvider` triggers `initiateAnonymousSignIn(auth)` and seeds initial data; don’t block on auth promises.

## Where to add things
- New UI pages: `src/app/<route>/page.tsx`. Shared components under `src/components/app` and `src/components/ui`.
- New AI flows: place in `src/ai/flows/`, import in `src/ai/dev.ts` for dev server, and use `ai.defineFlow(...)`.
- Domain logic: prefer `src/lib/**` with pure helpers; avoid coupling Genkit code to React.

## Gotchas
- If Firestore queries error under emulators, confirm `.env.local` sets `NEXT_PUBLIC_USE_EMULATORS=true` and emulators are running.
- Build won’t fail on types/eslint—run `typecheck` and `lint` locally/CI.
- For date math in validation, shift end <= start means the shift crosses midnight; validators already account for that and enforce “night-shift next day off”.

References: `src/app/layout.tsx`, `src/firebase/*`, `src/ai/**`, `src/lib/**`, `jest.config.js`, `firebase.json`, `scripts/start-all.bat`.
