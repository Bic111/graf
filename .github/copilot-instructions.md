# Copilot project guide: LadybirdGraf# Copilot project guide: LadybirdGraf



Polski system do automatycznego generowania grafików pracy z AI (Gemini 2.5 Pro). Next.js 15 + Firebase + Genkit, z kompleksowym workflow walidacji i optymalizacji.This repo is a Next.js 15 + Firebase app with Genkit-powered AI for scheduling. Follow these conventions to be productive fast.



## Architecture and key modules## Architecture and key modules

- App shell: Next.js App Router in `src/app/**`. Global providers live in `src/app/layout.tsx` and wrap the UI with `FirebaseClientProvider` and shadcn/ui sidebar.

### App structure- Firebase client runtime: `src/firebase/index.ts` initializes SDKs; toggles emulators when `NEXT_PUBLIC_USE_EMULATORS=true`. Never modify `initializeFirebase`.

- **Next.js App Router** (`src/app/**`): Polish UI, layout w `src/app/layout.tsx` z `FirebaseClientProvider` + shadcn/ui sidebar- Firebase context/hooks:

- **Main routes**: `/schedule` (calendar/timeline), `/employees`, `/holidays`, `/reports`, `/settings`  - Provider and hooks in `src/firebase/provider.tsx` expose `useFirebase`, `useAuth`, `useFirestore`, `useUser`.

- **Component library**: `src/components/ui/*` (shadcn/ui), `src/components/app/*` (business logic)  - Firestore hooks: `src/firebase/firestore/use-collection.tsx` and `use-doc.tsx`. CRITICAL: Always memoize refs/queries with `useMemoFirebase` (from `src/firebase/provider.tsx`). The hooks enforce this and throw if not memoized.

  - Permission errors propagate via `errorEmitter` and `FirestorePermissionError`; `src/components/FirebaseErrorListener.tsx` throws to `src/app/global-error.tsx` for UX.

### Firebase integration- AI/Genkit:

- **Initialization**: `src/firebase/index.ts` exports `initializeFirebase()` (call once). Emulator toggle: `NEXT_PUBLIC_USE_EMULATORS=true`  - Genkit config in `src/ai/genkit.ts` (Gemini 2.5 Pro; local vector store dev plugin). Global instance `ai`, plus `createGenkitWithApiKey(apiKey)` for per-request keys stored in Firestore (`config/ai_config`).

- **React context**: `src/firebase/provider.tsx` provides `useFirebase()`, `useFirestore()`, `useAuth()`, `useUser()`  - Flows: `src/ai/flows/*` registered via `src/ai/dev.ts` for the dev server (`genkit:dev`). Examples: `ai-schedule-generation.ts` (main schedule generator), `scheduleRAG.ts` (RAG index + QA).

- **Firestore hooks** (`src/firebase/firestore/`):  - Prompts and rules in `src/ai/prompts.ts`; business guidelines persisted via `src/lib/ai-guidelines.ts` (Firestore admin).

  - `useCollection(memoizedQuery)` and `useDoc(memoizedRef)` for real-time data- Scheduling domain:

  - **CRITICAL**: Must wrap refs/queries in `useMemoFirebase(() => collection(db,'x'), [db])` before passing to hooks  - Types in `src/lib/types.ts` define AIInputV2/AIOutputV2 and UI Schedule types.

  - Hooks validate memoization and throw if missing; prevents infinite re-render loops  - Conversion helpers: `convertAIOutputV2ToSchedule` in `src/lib/ai-input-builder.ts` adapts AI output to the UI format while preserving multi-row assignments.

  - Example: `const employeesRef = useMemoFirebase(() => collection(firestore, 'employees'), [firestore]); const { data } = useCollection(employeesRef);`  - Validation pipeline in `src/lib/validation/*` with rules for rest periods, hours, Sundays/holidays, and night shifts. Auto-fix in `src/lib/validation/auto-fix.ts`.

- **Error handling**: Permission errors emit via `errorEmitter` → caught by `FirebaseErrorListener` → thrown to `global-error.tsx`  - Workflow chain: `src/lib/workflows/schedule-workflow-chain.ts` orchestrates generate → validate → auto-fix → optional balance optimize.



### AI/Genkit scheduling## Data and environment

- **Config**: `src/ai/genkit.ts` exports global `ai` instance (Gemini 2.5 Pro, local vectorstore dev plugin) + `createGenkitWithApiKey(key)` for per-request keys from Firestore- Firestore security: `firestore.rules` currently requires `request.auth != null` for all documents.

- **Flows** (`src/ai/flows/`):- Emulators: ports Firestore 8080, Auth 9099, UI 4001. Toggle with `NEXT_PUBLIC_USE_EMULATORS=true` (client) and same variable checked in `src/firebase/admin.ts` (server). Admin mode requires `FIREBASE_SERVICE_ACCOUNT_KEY` JSON when not using emulators.

  - `ai-schedule-generation.ts`: Legacy single-stage generator (still used as default)- Genkit/Gemini: API key reads from `GOOGLE_GENAI_API_KEY` or `GEMINI_API_KEY`, and may be loaded from Firestore by `loadApiKey()`.

  - `multi-stage-schedule-generation.ts`: NEW streaming multi-stage flow with progress updates (validation → generation → optimization → review → finalization). See `docs/AI_SCHEDULE_GENERATION_STRATEGY.md` for design

  - `scheduleRAG.ts`: RAG indexer for schedule Q&A## Developer workflows

  - Register flows in `src/ai/dev.ts` for Genkit dev UI (`npm run genkit:dev` on port 4000)- Package scripts (npm/pnpm both fine; lockfile is pnpm):

- **Prompts**: `src/ai/prompts.ts` contains `SCHEDULE_GENERATION_SYSTEM_PROMPT` with Polish labor law rules  - Dev app: `npm run dev` (Next.js on http://localhost:9002, Turbopack).

- **Guidelines**: `src/lib/ai-guidelines.ts` manages business rules persisted in Firestore (`config/ai_guidelines`)  - Genkit dev: `npm run genkit:dev` (flows from `src/ai/dev.ts`, default port 4000).

  - Emulators: `npm run emulators` (imports `./emulator-data`).

### Scheduling domain model  - One-shot Windows startup: `scripts/start-all.bat` launches Emulators, Genkit, and Next in separate terminals and waits until all are ready.

- **Types** (`src/lib/types.ts`):  - Build: `npm run build`. Note: `next.config.ts` ignores TS/ESLint errors during build—run `npm run typecheck` and `npm run lint` explicitly.

  - `Employee`: role, etat (1, 0.75), skills, status  - Tests: `npm test` (Jest with `next/jest`, jsdom env). Test paths under `src/**/__tests__/**` or `src/**/?(*.)+(spec|test).tsx?`. Example: see `tests/workflows/schedule-workflow-chain.test.ts`.

  - `Schedule`: nested structure `{ [day]: { [shift]: { assignments: ShiftAssignment[] } } }`

  - `ShiftAssignment`: `{ rowId, index, assignedEmployeeId, requiredRole? }` (multi-row support)## Coding patterns and conventions

  - `AIInputV2`/`AIOutputV2`: v2 format with schemaVersion, context, employees, absences, shiftModel, objectives- Client vs server:

- **Conversion**: `convertAIOutputV2ToSchedule()` in `src/lib/ai-input-builder.ts` transforms AI output to UI format  - UI components and Firebase hooks are client components (`'use client'`).

- **Validation** (`src/lib/validation/`):  - AI flows that call Genkit are server-side files and may use `'use server'` where applicable.

  - `validator.ts`: Checks rest periods (11h between shifts), weekly rest (35h), daily/weekly hours, Sundays, holidays, night shifts- Firestore access:

  - `auto-fix.ts`: Repairs `leave_conflict` (removes shifts on vacation) and `night_shift_violation` (enforces 24h after night shift)  - Always build refs/queries with `useMemoFirebase(() => collection(db, 'x') | doc(db, 'x','y'), [db])` before passing to `useCollection`/`useDoc`.

  - Signature: `validateSchedule(schedule, employees, leaveRequests, sickLeave, validationConfig, scheduleParams, employmentLimits, month, year)`  - Handle permission failures centrally; do not sprinkle try/catch—let hooks emit and the global error boundary render the message.

- **Workflow** (`src/lib/workflows/schedule-workflow-chain.ts`):- Scheduling data shapes:

  - Orchestrates: AI generate → validate → auto-fix → re-validate → (retry up to 3x) → optional balance-optimize  - AIOutput v2: day keys are strings "1".."N"; each shift is an array of `{ rowId, index, assignedEmployeeId, requiredRole? }`.

  - Returns `{ schedule, validationResult, stats: { iterationCount, autoFixApplied, finalErrorCount }, suggestions, fixes }`  - UI Schedule still exposes `assignedEmployeeIds` for backward compatibility; use `assignments` for multi-row awareness. Use `convertAIOutputV2ToSchedule` on AI responses.

- Validation inputs: `validateSchedule(schedule, employees, leaveRequests, sickLeave, validationConfig, scheduleParams, employmentLimits, month, year)`. Many helpers accept either legacy or row-based shift settings.

### Data flow: AI schedule generation- Anonymous auth: On client mount `FirebaseClientProvider` triggers `initiateAnonymousSignIn(auth)` and seeds initial data; don’t block on auth promises.

```

User clicks "Wygeneruj" → buildAIInputV2() → generateSchedule(aiInputV2)## Where to add things

  ↓ AI generates with Gemini 2.5 Pro (aiOutput.schedule as JSON string)- New UI pages: `src/app/<route>/page.tsx`. Shared components under `src/components/app` and `src/components/ui`.

  ↓ convertAIOutputV2ToSchedule() → Schedule object- New AI flows: place in `src/ai/flows/`, import in `src/ai/dev.ts` for dev server, and use `ai.defineFlow(...)`.

  ↓ validateSchedule() → ValidationResult- Domain logic: prefer `src/lib/**` with pure helpers; avoid coupling Genkit code to React.

  ↓ if errors: autoFixSchedule() → re-validate

  ↓ if still errors & retries < 3: regenerate## Gotchas

  ↓ else: optimizeScheduleBalance() (optional)- If Firestore queries error under emulators, confirm `.env.local` sets `NEXT_PUBLIC_USE_EMULATORS=true` and emulators are running.

  ↓ Save to Firestore savedSchedules collection- Build won’t fail on types/eslint—run `typecheck` and `lint` locally/CI.

```- For date math in validation, shift end <= start means the shift crosses midnight; validators already account for that and enforce “night-shift next day off”.



## Data and environmentReferences: `src/app/layout.tsx`, `src/firebase/*`, `src/ai/**`, `src/lib/**`, `jest.config.js`, `firebase.json`, `scripts/start-all.bat`.


### Firestore structure
- Collections: `employees`, `leaveRequests`, `sickLeave`, `savedSchedules`, `scheduleParameters`, `employmentTypeLimits`, `publicHolidays`, `aiGuidelines`, `config/ai_config`, `config/validation_config`
- Security: `firestore.rules` requires `request.auth != null` for all documents (anonymous auth enabled)

### Environment variables
- **Client** (`.env.local`):
  - `NEXT_PUBLIC_USE_EMULATORS=true` → connects to Firebase emulators (Firestore 8080, Auth 9099, UI 4001)
  - `NEXT_PUBLIC_FIREBASE_*` → Firebase project config
- **Server**:
  - `GOOGLE_GENAI_API_KEY` or `GEMINI_API_KEY` → Gemini API key (fallback if not in Firestore)
  - `FIREBASE_SERVICE_ACCOUNT_KEY` → JSON for admin SDK (not needed with emulators)

### Emulators setup
1. Start emulators: `npm run emulators` (imports `./emulator-data`, exports on exit)
2. Set `.env.local`: `NEXT_PUBLIC_USE_EMULATORS=true`
3. Dev server: `npm run dev`
4. **Windows shortcut**: `scripts/start-all.bat` launches emulators + Genkit + Next in parallel terminals

## Developer workflows

### Commands (pnpm lockfile, npm also works)
```bash
npm run dev              # Next.js dev server on http://localhost:9002 (Turbopack)
npm run genkit:dev       # Genkit dev UI for flows (port 4000)
npm run emulators        # Firebase emulators (Firestore 8080, Auth 9099, UI 4001)
npm run build            # Production build (ignores TS/ESLint errors—see next.config.ts)
npm run typecheck        # TypeScript validation (must run manually for CI)
npm run lint             # ESLint check
npm test                 # Jest tests (jsdom env, patterns: **/__tests__/**, **/*.test.tsx)
npm run test:watch       # Jest watch mode
npm run test:coverage    # Coverage report
```

### Testing patterns
- **Location**: `src/**/__tests__/**` or `src/**/*.test.tsx`
- **Config**: `jest.config.js` (uses `next/jest`, module alias `@/*` → `src/*`)
- **Example**: `src/lib/workflows/__tests__/schedule-workflow-chain.test.ts`
- **Mocks**: Mock Firebase in tests; see `jest.setup.js` for global setup

### Debugging AI flows
1. Run `npm run genkit:dev` → opens Genkit dev UI
2. Test flows with sample inputs, inspect traces, check tool calls
3. Flows auto-register from `src/ai/dev.ts`

## Coding patterns and conventions

### Client vs. server components
- **Client components** (`'use client'`): All React components with hooks, Firebase context, UI state
- **Server components**: Default in App Router; use for static content, initial data fetching
- **Server actions** (`'use server'`): AI flows, Firestore admin operations (e.g., `src/lib/actions.ts`)

### Firestore access patterns
```typescript
// ✅ CORRECT: Always memoize refs/queries before passing to hooks
const employeesRef = useMemoFirebase(
  () => collection(firestore, 'employees'),
  [firestore]
);
const { data: employees, isLoading, error } = useCollection<Employee>(employeesRef);

// ❌ WRONG: Direct collection() call causes infinite re-renders
const { data } = useCollection(collection(firestore, 'employees')); // THROWS ERROR!

// Complex queries also need memoization
const activeEmployeesQuery = useMemoFirebase(
  () => firestore ? query(collection(firestore, 'employees'), where('status', '==', 'Aktywny')) : null,
  [firestore]
);
```

### Error handling philosophy
- **Firestore errors**: Let `useCollection`/`useDoc` emit errors → `FirebaseErrorListener` catches → `global-error.tsx` renders user-friendly message
- **AI errors**: Retry logic in `generateScheduleWithRetry()` (up to 3 attempts with exponential backoff)
- **Validation errors**: Return `ValidationResult` with `isValid`, `criticalErrors`, `warnings`; UI displays inline

### Scheduling data conventions
- **Day keys**: Strings "1" to "31" (day of month)
- **Shift names**: "morning", "middle", "afternoon" (Polish UI uses translated labels)
- **Multi-row assignments**: Each shift has `assignments: ShiftAssignment[]` (new format) and legacy `assignedEmployeeIds: string[]` (kept for backward compat)
- **Date handling**: Use `date-fns` helpers; shift end <= start indicates overnight shift (validators handle this)
- **Night shift rule**: If shift ends after midnight, employee gets next calendar day off (enforced in `night-shift-validator.ts`)

### Polish language conventions
- All UI text, comments, and error messages in Polish
- Variable names in English (standard practice)
- Firestore document fields in camelCase English

## Where to add things

### New features
- **UI pages**: `src/app/<route>/page.tsx` (e.g., `/reports/page.tsx`)
- **Components**: `src/components/app/*` (business logic), `src/components/ui/*` (shadcn primitives)
- **AI flows**: `src/ai/flows/new-flow.ts` → register in `src/ai/dev.ts` → use `ai.defineFlow({...})`
- **Validation rules**: `src/lib/validation/rules/*` → add to `validator.ts` pipeline
- **Auto-fix strategies**: `src/lib/validation/auto-fix.ts` → extend `autoFixSchedule()`

### Extending AI capabilities
- **New tools**: Define in `src/ai/tools/` using `ai.defineTool({...})` → attach to flow
- **RAG sources**: Add documents to `src/ai/rag_data/` → re-run `scheduleRAG.ts` indexer
- **Prompt tuning**: Edit `src/ai/prompts.ts` → test in Genkit dev UI

## Common gotchas

### Build and type checking
- `next.config.ts` sets `typescript.ignoreBuildErrors: true` and `eslint.ignoreDuringBuilds: true`
- **Must run** `npm run typecheck` and `npm run lint` separately for CI/local validation
- Rationale: Allows rapid iteration; enforce checks in pre-commit hooks

### Firebase emulator issues
- If Firestore queries fail with "Missing or insufficient permissions":
  1. Check `.env.local` has `NEXT_PUBLIC_USE_EMULATORS=true`
  2. Verify emulators running: `firebase emulators:start` (should see Firestore on 8080)
  3. Check `src/firebase/index.ts` reads env var and calls `connectFirestoreEmulator()`
- If auth state stuck "loading": Anonymous sign-in happens in `FirebaseClientProvider`; check browser console for errors

### AI generation problems
- **Parsing errors**: AI returns malformed JSON → retry with simplified prompt (handled in `generateScheduleWithRetry()`)
- **Empty schedule**: Check `aiInputV2` has employees, shiftModel.days is populated
- **API key issues**: If "API key invalid", check Firestore `config/ai_config` doc or env var `GOOGLE_GENAI_API_KEY`

### Performance
- **Firestore re-renders**: Always use `useMemoFirebase` with stable deps (usually `[db]` or `[firestore]`)
- **Large schedules**: Multi-stage flow (`multi-stage-schedule-generation.ts`) streams progress; use for 20+ employees

## References and deep dives
- **Architecture**: `docs/O-APLIKACJI.md` (Polish overview), `docs/refactoring-plan/00-MASTER-PLAN.md` (refactor roadmap)
- **AI strategy**: `docs/AI_SCHEDULE_GENERATION_STRATEGY.md` (multi-stage design), `docs/AI_RESEARCH_SUMMARY.md`
- **Auto-fix spec**: `docs/AUTO_FIX_SPEC.md`
- **Key files**: `src/app/layout.tsx`, `src/firebase/provider.tsx`, `src/ai/flows/`, `src/lib/validation/validator.ts`, `src/lib/workflows/schedule-workflow-chain.ts`
- **Windows workflow**: `scripts/start-all.bat` (all-in-one startup)
