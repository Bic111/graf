# 🔧 Troubleshooting Guide - Multi-Stage Schedule Generation

## 📋 Spis Treści

1. [Compilation Errors](#compilation-errors)
2. [Runtime Errors](#runtime-errors)
3. [AI Flow Issues](#ai-flow-issues)
4. [Feature Flag Problems](#feature-flag-problems)
5. [Testing Issues](#testing-issues)
6. [Git & Merge Conflicts](#git--merge-conflicts)
7. [Performance Issues](#performance-issues)
8. [Deployment Problems](#deployment-problems)

---

## 🛠️ Compilation Errors

### Problem: TypeScript Errors po dodaniu nowego kodu

**Objawy:**

```
error TS2345: Argument of type 'string' is not assignable to parameter of type 'ScheduleStage'.
```

**Rozwiązanie:**

1. Sprawdź czy wszystkie typy są zaimportowane:

```typescript
import type { ScheduleStage, ScheduleProgress } from '@/ai/flows/multi-stage-schedule-generation';
```

2. Sprawdź czy enum `ScheduleStage` ma wszystkie wymagane wartości:

```typescript
export enum ScheduleStage {
  VALIDATION = 'validation',
  GENERATION = 'generation',
  OPTIMIZATION = 'optimization',
  REVIEW = 'review',
  FINALIZATION = 'finalization',
}
```

3. Run type check:

```bash
npx tsc --noEmit
```

---

### Problem: "Cannot find module" errors

**Objawy:**

```
Cannot find module '@/hooks/useScheduleGeneration'
```

**Rozwiązanie:**

1. Sprawdź path alias w `tsconfig.json`:

```json
{
  "compilerOptions": {
    "paths": {
      "@/*": ["./src/*"]
    }
  }
}
```

2. Restart TypeScript server:
   - VS Code: Ctrl+Shift+P → "TypeScript: Restart TS Server"

3. Clear cache i rebuild:

```bash
rm -rf .next
npm run dev
```

---

### Problem: Circular dependency warnings

**Objawy:**

```
Warning: Circular dependency detected
```

**Rozwiązanie:**

1. Znajdź circular dependencies:

```bash
npx madge --circular src/
```

2. Refactor - stwórz shared types file:

```typescript
// src/types/schedule.ts - shared types
export type { ScheduleData, GenerationState };
```

3. Import z shared file zamiast z komponentów.

---

## 💥 Runtime Errors

### Problem: "Hydration mismatch" w Next.js

**Objawy:**

```
Error: Hydration failed because the initial UI does not match what was rendered on the server.
```

**Rozwiązanie:**

1. Sprawdź czy używasz `localStorage` w SSR:

```typescript
// ❌ ZŁE
const isEnabled = localStorage.getItem('flag');

// ✅ DOBRE
const [isEnabled, setIsEnabled] = useState(false);
useEffect(() => {
  setIsEnabled(localStorage.getItem('flag') === 'true');
}, []);
```

2. Użyj dynamic import z `ssr: false`:

```typescript
const SchedulePage = dynamic(() => import('./SchedulePage'), { ssr: false });
```

---

### Problem: "Feature flag nie działa"

**Objawy:**

- Flag ustawiony na `true`, ale kod używa starego flow

**Rozwiązanie:**

1. Sprawdź czy feature-flags.ts jest poprawnie zaimportowany:

```typescript
import { isFeatureEnabled } from '@/lib/feature-flags';

const useMultiStage = isFeatureEnabled('useMultiStageFlow');
```

2. Sprawdź localStorage w DevTools:
   - F12 → Application → Local Storage
   - Szukaj klucza: `feature_flags`

3. Clear localStorage i zrestartuj:

```typescript
localStorage.removeItem('feature_flags');
window.location.reload();
```

4. Sprawdź console log:

```typescript
console.log('🏳️ Feature Flags:', {
  useMultiStageFlow: isFeatureEnabled('useMultiStageFlow'),
});
```

---

### Problem: "Firebase Auth errors"

**Objawy:**

```
FirebaseError: Missing or insufficient permissions
```

**Rozwiązanie:**

1. Sprawdź czy user jest zalogowany:

```typescript
const { user } = useAuth();
if (!user) {
  console.error('User not authenticated');
  return;
}
```

2. Sprawdź Firestore rules:

```
allow read, write: if request.auth != null;
```

3. Restart Firebase emulator (jeśli używasz):

```bash
firebase emulators:start
```

---

## 🤖 AI Flow Issues

### Problem: "Błąd parsowania AI output"

**Objawy:**

- Multi-stage flow kończy się błędem parsowania
- Otrzymujesz niepoprawny JSON

**Rozwiązanie:**

1. Sprawdź czy AI response ma wymaganą strukturę:

```typescript
// W multi-stage-schedule-generation.ts
const parsed = ScheduleProgressSchema.parse(response);
```

2. Dodaj lepsze error handling:

```typescript
try {
  const result = await runFlow(multiStageScheduleFlow, input);
} catch (error) {
  if (error instanceof z.ZodError) {
    console.error('❌ Validation error:', error.errors);
    // Show user friendly message
  }
}
```

3. Debug AI output:

```typescript
console.log('🔍 Raw AI output:', rawOutput);
console.log('🔍 Parsed output:', parsedOutput);
```

4. Sprawdź czy prompt w `prompts.ts` jest poprawny.

---

### Problem: "AI flow trwa zbyt długo"

**Objawy:**

- Generowanie przekracza 5 minut
- User otrzymuje timeout

**Rozwiązanie:**

1. Sprawdź czy retry logic działa:

```typescript
const result = await generateScheduleWithRetry(input, 3);
```

2. Zwiększ timeout w Genkit config (jeśli potrzeba):

```typescript
export const multiStageScheduleFlow = defineFlow(
  {
    name: 'multiStageScheduleFlow',
    inputSchema: MultiStageScheduleInputSchema,
    outputSchema: ScheduleDataSchema,
    timeout: 300000, // 5 minutes ← sprawdź tę wartość
  },
  async (input) => { /* ... */ }
);
```

3. Zredukuj complexity:
   - Mniej employees
   - Krótszy period (1 tydzień zamiast miesiąca)

---

### Problem: "Streaming progress nie działa"

**Objawy:**

- Progress bar nie aktualizuje się
- User nie widzi etapów

**Rozwiązanie:**

1. Sprawdź czy używasz `streamFlow`:

```typescript
// ❌ ZŁE
const result = await runFlow(multiStageScheduleFlow, input);

// ✅ DOBRE
const { stream } = streamFlow(multiStageScheduleFlow, input);
for await (const chunk of stream) {
  onProgress(chunk);
}
```

2. Sprawdź czy `onProgress` callback jest poprawnie przekazany:

```typescript
useScheduleGeneration({
  onProgress: (progress) => {
    console.log('📊 Progress:', progress);
    setProgress(progress);
  },
});
```

3. Check network tab w DevTools:
   - Powinieneś widzieć streaming response (typ: `text/event-stream`)

---

## 🏳️ Feature Flag Problems

### Problem: "Flag nie zapisuje się"

**Objawy:**

- Zmiana flagi w UI, ale po refresh wraca do domyślnej wartości

**Rozwiązanie:**

1. Sprawdź czy `setFeatureFlag` używa `localStorage`:

```typescript
export function setFeatureFlag(flag: keyof FeatureFlags, value: boolean) {
  const flags = getFeatureFlags();
  flags[flag] = value;
  localStorage.setItem(FEATURE_FLAGS_KEY, JSON.stringify(flags));
}
```

2. Sprawdź czy localStorage nie jest full:

```typescript
try {
  localStorage.setItem('test', 'test');
  localStorage.removeItem('test');
} catch (e) {
  console.error('LocalStorage full!');
}
```

3. Clear old data:

```typescript
localStorage.clear(); // nuclear option
```

---

### Problem: "Environment variable nie działa"

**Objawy:**

- `NEXT_PUBLIC_USE_MULTI_STAGE=true` w `.env.local`, ale flag jest `false`

**Rozwiązanie:**

1. Sprawdź czy env var jest prefixed `NEXT_PUBLIC_`:

```bash
# ✅ DOBRE
NEXT_PUBLIC_USE_MULTI_STAGE=true

# ❌ ZŁE (nie będzie dostępne w browser)
USE_MULTI_STAGE=true
```

2. Restart dev server po zmianie `.env.local`:

```bash
# Ctrl+C
npm run dev
```

3. Sprawdź w kodzie:

```typescript
console.log('Env var:', process.env.NEXT_PUBLIC_USE_MULTI_STAGE);
```

---

## 🧪 Testing Issues

### Problem: "Mock nie działa w testach"

**Objawy:**

```
Error: Cannot find module 'firebase/app'
```

**Rozwiązanie:**

1. Dodaj mock w `jest.setup.js`:

```javascript
jest.mock('firebase/app', () => ({
  initializeApp: jest.fn(),
}));
```

2. Mock localStorage:

```javascript
global.localStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
```

3. Clear mocks między testami:

```typescript
afterEach(() => {
  jest.clearAllMocks();
});
```

---

### Problem: "Test timeout"

**Objawy:**

```
Timeout - Async callback was not invoked within the 5000 ms timeout
```

**Rozwiązanie:**

1. Zwiększ timeout:

```typescript
test('long test', async () => {
  // ...
}, 10000); // 10 seconds
```

2. Sprawdź czy async/await jest poprawnie użyte:

```typescript
// ❌ ZŁE
test('test', () => {
  someAsyncFunction(); // nie czeka
});

// ✅ DOBRE
test('test', async () => {
  await someAsyncFunction();
});
```

3. Use fake timers:

```typescript
jest.useFakeTimers();
// ... test code
jest.runAllTimers();
jest.useRealTimers();
```

---

## 🔀 Git & Merge Conflicts

### Problem: "Merge conflict w package-lock.json"

**Rozwiązanie:**

```bash
# Option 1: Accept theirs
git checkout --theirs package-lock.json
npm install

# Option 2: Accept ours
git checkout --ours package-lock.json
npm install

# Option 3: Nuclear (usually safest)
rm package-lock.json
npm install
git add package-lock.json
```

---

### Problem: "Lost commits after rebase"

**Rozwiązanie:**

```bash
# Find lost commit
git reflog

# Output:
# abc1234 HEAD@{0}: rebase: ...
# def5678 HEAD@{1}: commit: My lost work ← this one!

# Restore
git cherry-pick def5678

# Or reset to before rebase
git reset --hard HEAD@{1}
```

---

### Problem: "Cannot push - branch diverged"

**Rozwiązanie:**

```bash
# Pull with rebase
git pull --rebase origin main

# Resolve conflicts
git add .
git rebase --continue

# Force push (⚠️ only on feature branches!)
git push --force-with-lease
```

---

## ⚡ Performance Issues

### Problem: "App is slow after refactor"

**Rozwiązanie:**

1. Profile with React DevTools:
   - Install React DevTools extension
   - Profiler tab → Record → Flamegraph

2. Check for unnecessary re-renders:

```typescript
// Add this to components
useEffect(() => {
  console.log('Component rendered');
});
```

3. Add React.memo:

```typescript
export const ExpensiveComponent = React.memo(({ data }) => {
  // ...
});
```

4. Use useMemo/useCallback:

```typescript
const memoizedValue = useMemo(() => computeExpensiveValue(a, b), [a, b]);
const memoizedCallback = useCallback(() => doSomething(a, b), [a, b]);
```

---

### Problem: "Bundle size increased significantly"

**Rozwiązanie:**

1. Analyze bundle:

```bash
ANALYZE=true npm run build
```

2. Check for duplicate dependencies:

```bash
npm ls <package-name>
```

3. Use dynamic imports:

```typescript
const HeavyComponent = lazy(() => import('./HeavyComponent'));
```

4. Remove unused imports:

```bash
npx depcheck
```

---

## 🚀 Deployment Problems

### Problem: "Build fails in production"

**Objawy:**

```
Error: Process completed with exit code 1
```

**Rozwiązanie:**

1. Test production build locally:

```bash
npm run build
npm start
```

2. Check environment variables:
   - Są w deployment platform (Vercel/etc)?
   - Czy mają prefix `NEXT_PUBLIC_`?

3. Check for dev dependencies used in production:

```bash
npx depcheck --skip-missing
```

---

### Problem: "Environment variables undefined in production"

**Rozwiązanie:**

1. Vercel: Dodaj w Settings → Environment Variables

2. Sprawdź czy używasz `NEXT_PUBLIC_` prefix:

```bash
# Client-side
NEXT_PUBLIC_FIREBASE_API_KEY=xxx

# Server-side only
FIREBASE_ADMIN_KEY=xxx
```

3. Redeploy after adding vars.

---

### Problem: "Firebase emulator issues"

**Rozwiązanie:**

```bash
# Clear emulator data
rm -rf emulator-data/

# Restart
firebase emulators:start

# If port in use
lsof -ti:9099 | xargs kill -9  # Linux/Mac
netstat -ano | findstr :9099   # Windows
```

---

## 🆘 Rollback Procedures

### Quick Rollback (Production Emergency)

```bash
# 1. Revert to previous deployment
git revert HEAD
git push origin main

# 2. Or use platform rollback
# Vercel: Deployments → Previous deployment → Promote to Production

# 3. Or disable feature flag
# Set NEXT_PUBLIC_USE_MULTI_STAGE=false
```

---

### Full Rollback (Remove all changes)

```bash
# 1. Switch to backup branch
git checkout backup-before-phase1-YYYYMMDD

# 2. Create rollback branch
git checkout -b rollback/remove-multi-stage

# 3. Verify everything works
npm install
npm run build
npm run dev

# 4. Deploy
git push origin rollback/remove-multi-stage
```

---

## 📞 Get Help

### Debug Checklist:

1. [ ] Check console for errors (F12)
2. [ ] Check Network tab (failed requests?)
3. [ ] Check TypeScript errors (`npx tsc --noEmit`)
4. [ ] Check tests (`npm test`)
5. [ ] Clear cache (`.next/`, `node_modules/`)
6. [ ] Restart dev server
7. [ ] Check Git status (`git status`)
8. [ ] Read error message carefully
9. [ ] Google exact error message
10. [ ] Check this troubleshooting guide

### Still Stuck?

1. **Create minimal reproduction**
2. **Document steps to reproduce**
3. **Gather logs** (console, terminal, network)
4. **Ask for help** (team/Stack Overflow)

---

## 🔍 Useful Debug Commands

```bash
# TypeScript check
npx tsc --noEmit

# Lint check
npm run lint

# Test specific file
npm test -- path/to/file.test.ts

# Build check
npm run build

# Bundle analysis
ANALYZE=true npm run build

# Find dependencies of package
npm ls <package-name>

# Check for unused dependencies
npx depcheck

# Git reflog (find lost commits)
git reflog

# Kill process on port
# Mac/Linux:
lsof -ti:3000 | xargs kill -9
# Windows:
netstat -ano | findstr :3000
taskkill /PID <PID> /F
```

---

**💡 Pro Tips:**

- Always read error messages carefully
- Use `console.log` debugging liberally
- Test in incognito mode (fresh state)
- Clear cache when in doubt
- Commit often (easy rollback)
- Keep backups before major changes

---

*Troubleshooting Guide - Ostatnia aktualizacja: 29 października 2025*
