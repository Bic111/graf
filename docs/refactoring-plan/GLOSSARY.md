# 📖 Glossary - Multi-Stage Schedule Generation

## A

### **Action**
W Next.js 14 App Router - server-side funkcja wywoływana z client component. Używamy `useActionState` hook.

**Przykład:**
```typescript
export async function generateScheduleAction(input: GenerateInput) {
  'use server';
  // server-side logic
}
```

### **AI Flow**
Przepływ AI w Genkit - definiuje etapy przetwarzania przez model AI.

**Zobacz:** [Genkit](#genkit), [Multi-Stage Flow](#multi-stage-flow)

---

## B

### **Backoff (Exponential)**
Strategia retry - każda kolejna próba czeka dłużej (np. 1s, 2s, 4s, 8s).

**Przykład:**
```typescript
const delay = Math.min(1000 * Math.pow(2, attempt), 30000);
```

### **Bundle Size**
Rozmiar JavaScript/CSS wysyłanych do przeglądarki. Mniejszy = szybszy load.

**Sprawdź:**
```bash
ANALYZE=true npm run build
```

---

## C

### **Client Component**
React component renderowany w przeglądarce. Może używać hooks, event handlers.

**Next.js:** Pliki z `'use client'` na górze.

### **Custom Hook**
React hook zaczynający się od `use`. Hermetyzuje logikę, może używać innych hooks.

**Przykład:**
```typescript
function useScheduleGeneration() {
  const [state, setState] = useState();
  // ...
  return { state, generate, save };
}
```

---

## D

### **Deterministic**
Zawsze ten sam output dla tego samego input. AI nie jest deterministyczne.

### **Dynamic Import**
Lazy loading komponentu - ładowany dopiero gdy potrzebny.

**Przykład:**
```typescript
const HeavyComponent = lazy(() => import('./HeavyComponent'));
```

---

## E

### **Environment Variable**
Zmienna konfiguracyjna w `.env.local`.

**Next.js:** Musi mieć prefix `NEXT_PUBLIC_` żeby być dostępna w przeglądarce.

```bash
NEXT_PUBLIC_USE_MULTI_STAGE=true
```

### **Exponential Backoff**
**Zobacz:** [Backoff](#backoff-exponential)

---

## F

### **Feature Flag**
Boolean flag włączający/wyłączający feature. Używamy do A/B testing i gradual rollout.

**Przykład:**
```typescript
const useMultiStage = isFeatureEnabled('useMultiStageFlow');
```

### **Firebase**
Backend-as-a-Service platform. Używamy:
- **Firestore** - NoSQL database
- **Auth** - user authentication
- **Hosting** - static hosting

### **Flow (Genkit)**
**Zobacz:** [Genkit](#genkit)

---

## G

### **Genkit**
Google's framework do AI applications. Używamy do:
- Definiowania AI flows
- Streaming responses
- Retry logic
- Structured output (Zod schemas)

**Link:** https://firebase.google.com/docs/genkit

### **Gradual Rollout**
Stopniowe wdrażanie feature - najpierw 10% userów, potem 50%, potem 100%.

---

## H

### **Hook (React)**
Funkcja zaczynająca się od `use`. Pozwala używać state i lifecycle w functional components.

**Built-in:** `useState`, `useEffect`, `useMemo`, `useCallback`
**Custom:** `useScheduleGeneration`, `useScheduleState`

### **Hydration**
Next.js proces - matching server-rendered HTML z client-side React.

**Hydration mismatch** = błąd gdy server i client renderują coś innego.

---

## I

### **Idempotent**
Operacja którą można wykonać wiele razy z tym samym rezultatem.

**Przykład:** `PUT /api/schedule/123` z tym samym payload.

### **Input Schema (Zod)**
Definicja struktury input data używając Zod library.

**Przykład:**
```typescript
const InputSchema = z.object({
  employees: z.array(z.string()),
  startDate: z.string(),
});
```

---

## J

### **Jest**
JavaScript testing framework. Używamy do unit i integration tests.

```bash
npm test
```

---

## L

### **Lazy Loading**
**Zobacz:** [Dynamic Import](#dynamic-import)

### **LocalStorage**
Browser storage do zapisywania key-value pairs. Używamy do feature flags.

```typescript
localStorage.setItem('feature_flags', JSON.stringify(flags));
```

---

## M

### **Memoization**
Cachowanie wyniku funkcji. React: `useMemo`, `useCallback`, `React.memo`.

**Przykład:**
```typescript
const memoizedValue = useMemo(() => heavyComputation(a, b), [a, b]);
```

### **Multi-Stage Flow**
Nasz 5-etapowy AI flow:
1. **Validation** - sprawdź input
2. **Generation** - wygeneruj bazowy grafik
3. **Optimization** - zoptymalizuj (balance, reguły)
4. **Review** - quality check
5. **Finalization** - finalne poprawki

**Zobacz:** `src/ai/flows/multi-stage-schedule-generation.ts`

---

## O

### **Optimistic Update**
Aktualizacja UI przed otrzymaniem odpowiedzi z serwera. Jeśli fail - revert.

**Przykład:** Like button - natychmiast zmienia kolor, nawet jeśli request jeszcze nie wrócił.

---

## P

### **Progress Streaming**
Real-time przesyłanie progress updates z backendu do frontendu.

**Używamy:** Server-Sent Events (SSE) lub Genkit streaming.

### **Prompt**
Instrukcja dla AI model. Znajduje się w `src/ai/prompts.ts`.

**Przykład:**
```typescript
const SCHEDULE_PROMPT = `
Generate employee schedule with following requirements:
- ${employees.length} employees
- Period: ${startDate} to ${endDate}
...
`;
```

---

## R

### **RAG (Retrieval-Augmented Generation)**
Technika AI - retrieve relevant info z bazy wiedzy, dodaj do prompt.

**Mamy:** `src/ai/rag_data/rag_knowledge_base.md`

### **Refactoring**
Zmiana struktury kodu bez zmiany funkcjonalności. Cel: czytelność, maintainability.

### **Retry Logic**
Automatyczne ponawianie failed request.

**Przykład:**
```typescript
for (let i = 0; i < maxRetries; i++) {
  try {
    return await doRequest();
  } catch (error) {
    if (i === maxRetries - 1) throw error;
    await sleep(exponentialBackoff(i));
  }
}
```

### **Rollback**
Cofnięcie zmian do poprzedniej wersji. Emergency procedure.

**Zobacz:** [TROUBLESHOOTING.md - Rollback](#)

---

## S

### **Schema (Zod)**
Definicja struktury i walidacji data używając Zod library.

**Przykład:**
```typescript
const ScheduleSchema = z.object({
  id: z.string(),
  date: z.string(),
  shifts: z.array(ShiftSchema),
});
```

### **Server Action**
**Zobacz:** [Action](#action)

### **Shadcn/ui**
UI component library. Używamy do: Button, Dialog, Card, Toast, etc.

**Link:** https://ui.shadcn.com

### **Single-Stage Flow**
Stary flow AI - jeden długi prompt, jeden request, brak progress updates.

**Problem:** Parsing errors, brak feedback dla usera.

**Zastąpiony przez:** [Multi-Stage Flow](#multi-stage-flow)

### **SSR (Server-Side Rendering)**
Next.js renderuje komponenty na serwerze, wysyła HTML do browser.

**Problem:** `localStorage` nie działa w SSR (no `window` object).

### **Streaming**
Przesyłanie danych w chunks, nie czekając na cały response.

**Używamy:** Genkit `streamFlow` dla progress updates.

---

## T

### **Tree Shaking**
Build process - usuwa nieużywany kod z bundle.

**Działa z:** ES6 imports (`import { x } from 'y'`)
**Nie działa z:** CommonJS (`require()`)

### **TypeScript**
Typed superset of JavaScript. Wszystkie nasze pliki: `.ts` / `.tsx`.

```bash
# Type check without compile
npx tsc --noEmit
```

---

## U

### **useActionState**
Next.js 14 hook do server actions. Zarządza pending state i errors.

**Przykład:**
```typescript
const [state, formAction, isPending] = useActionState(
  generateScheduleAction,
  initialState
);
```

### **useMemo / useCallback**
React hooks do memoization.

- `useMemo` - memoize wartość
- `useCallback` - memoize funkcję

**Przykład:**
```typescript
const expensiveValue = useMemo(() => compute(a, b), [a, b]);
const memoizedFn = useCallback(() => doSth(a, b), [a, b]);
```

---

## V

### **Validation (Zod)**
Sprawdzanie czy data pasuje do schema.

**Przykład:**
```typescript
const result = ScheduleSchema.safeParse(data);
if (!result.success) {
  console.error(result.error);
}
```

---

## W

### **Workspace**
VS Code workspace - folder z projektem + konfiguracja.

### **Workflow**
Sekwencja kroków do osiągnięcia celu. 

**Przykład:** Multi-stage flow to workflow generowania grafiku.

---

## Z

### **Zod**
TypeScript-first schema validation library.

**Używamy do:**
- Input/output validation
- Genkit schemas
- Type inference

**Przykład:**
```typescript
import { z } from 'zod';

const UserSchema = z.object({
  name: z.string(),
  age: z.number().min(0),
});

type User = z.infer<typeof UserSchema>; // TypeScript type
```

---

## Akronimy

- **AI** - Artificial Intelligence
- **API** - Application Programming Interface
- **CSS** - Cascading Style Sheets
- **E2E** - End-to-End (testing)
- **HTML** - HyperText Markup Language
- **HTTP** - HyperText Transfer Protocol
- **JSON** - JavaScript Object Notation
- **JWT** - JSON Web Token
- **NoSQL** - Non-relational database
- **PWA** - Progressive Web App
- **RAG** - Retrieval-Augmented Generation
- **REST** - Representational State Transfer
- **SSE** - Server-Sent Events
- **SSR** - Server-Side Rendering
- **UI** - User Interface
- **UX** - User Experience
- **URL** - Uniform Resource Locator

---

## Przydatne Komendy

```bash
# Development
npm run dev              # Start dev server
npm run build            # Production build
npm start                # Start production server

# Testing
npm test                 # Run all tests
npm test -- --watch      # Watch mode
npm test -- --coverage   # Coverage report

# Type checking
npx tsc --noEmit         # Type check without compile

# Linting
npm run lint             # ESLint check

# Bundle analysis
ANALYZE=true npm run build

# Firebase
firebase emulators:start # Start emulators
firebase deploy          # Deploy to production

# Git
git status               # Check status
git log --oneline -10    # Last 10 commits
git reflog               # Find lost commits
```

---

## Przydatne Linki

- **Next.js Docs:** https://nextjs.org/docs
- **React Docs:** https://react.dev
- **Genkit Docs:** https://firebase.google.com/docs/genkit
- **Zod Docs:** https://zod.dev
- **Shadcn/ui:** https://ui.shadcn.com
- **TypeScript Docs:** https://www.typescriptlang.org/docs
- **Firebase Docs:** https://firebase.google.com/docs

---

**❓ Nie znalazłeś terminu?**

Przeglądnij:
- [00-MASTER-PLAN.md](./00-MASTER-PLAN.md) - szczegóły projektu
- [02-ARCHITECTURE-DIAGRAM.md](./02-ARCHITECTURE-DIAGRAM.md) - architektura
- [TROUBLESHOOTING.md](./TROUBLESHOOTING.md) - rozwiązywanie problemów

---

*Glossary - Ostatnia aktualizacja: 29 października 2025*
