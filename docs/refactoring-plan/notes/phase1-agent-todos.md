# 📋 TODO List — Phase 1 (Backend) Implementation

Agent: Backend Specialist  
Czas: 2-3 dni  
Branch: `feature/multi-stage-backend-integration`

---

## Dzień 1: Setup i Feature Flag

- [ ] **1.1 Backup i Branch**
  - Utworzyć backup branch: `backup-before-multistage-YYYYMMDD`
  - Utworzyć roboczy branch: `feature/multi-stage-backend-integration`
  - Potwierdzić przełączenie na roboczy branch

- [ ] **1.2 Sprawdzić Obecne Pliki**
  - Sprawdzić strukturę `src/ai/flows/`
  - Potwierdzić istnienie `ai-schedule-generation.ts` (stary)
  - Potwierdzić istnienie `multi-stage-schedule-generation.ts` (nowy)

- [ ] **1.3 Feature Flag w .env**
  - Dodać `NEXT_PUBLIC_USE_MULTI_STAGE=false` do `.env.local`
  - Potwierdzić że `.env.local` jest w `.gitignore`

- [ ] **1.4 Feature Flag w Kodzie**
  - Otworzyć `src/lib/feature-flags.ts`
  - Dodać `useMultiStageFlow: boolean` do interfejsu `FeatureFlags`
  - Dodać `useMultiStageFlow: false` do `DEFAULT_FEATURE_FLAGS`
  - Commit: `feat(flags): add useMultiStageFlow feature flag`

- [ ] **1.5 Commit Day 1**
  - `git add .env.local.example src/lib/feature-flags.ts`
  - `git commit -m "feat(backend): setup feature flag for multi-stage flow"`

---

## Dzień 2: Integracja Flow

- [ ] **2.1 Znajdź Punkt Integracji**
  - Znaleźć `src/app/schedule/page.tsx` (lub podobny)
  - Zlokalizować funkcję generowania grafiku (np. `handleGenerateSchedule`)

- [ ] **2.2 Import Flow**
  - Dodać import starego flow: `import { scheduleFlow } from '@/ai/flows/ai-schedule-generation'`
  - Dodać import nowego flow: `import { multiStageScheduleFlow } from '@/ai/flows/multi-stage-schedule-generation'`
  - Dodać import feature flags: `import { isFeatureEnabled } from '@/lib/feature-flags'`

- [ ] **2.3 Conditional Routing**
  - W funkcji generowania dodać:
    ```typescript
    const useMultiStage = isFeatureEnabled('useMultiStageFlow');
    
    if (useMultiStage) {
      // Nowy flow
      await multiStageScheduleFlow.runFlow(input);
    } else {
      // Stary flow (fallback)
      await scheduleFlow.runFlow(input);
    }
    ```

- [ ] **2.4 Commit Day 2**
  - `git add src/app/schedule/page.tsx`
  - `git commit -m "feat(backend): integrate multi-stage flow with conditional routing"`

---

## Dzień 3: Finalizacja i Commit

- [ ] **3.1 Weryfikacja Kodu**
  - Uruchomić `pnpm run lint` (ostrzeżenia OK)
  - Uruchomić `pnpm run typecheck` (jeśli dostępne)
  - Sprawdzić `git status` i `git diff`

- [ ] **3.2 Commit Finalny**
  - `git add .` (wszystkie pliki)
  - `git commit -m "feat(backend): complete multi-stage flow integration

- Add multi-stage-schedule-generation.ts flow
- Add useMultiStageFlow feature flag
- Integrate conditional routing in schedule page
- Maintain backward compatibility"`

- [ ] **3.3 Push**
  - `git push origin feature/multi-stage-backend-integration`

- [ ] **3.4 Aktualizacja Dokumentacji**
  - Dodać wpis do `docs/refactoring-plan/STATUS-LOG.md`:
    ```markdown
    ### 2025-10-XX — Phase 1 (Backend) — Finalizacja
    - Wykonane: Integracja multi-stage flow zakończona
    - Wyniki: Lint PASS, kod zcommitowany
    - Następne kroki: Testy końcowe (opcjonalne), przejście do Phase 2
    ```
  - Zaznaczyć wykonane kroki w `PHASE-1-CHECKLIST.md`

---

## Po zakończeniu Phase 1 (opcjonalnie)

- [ ] **Testy Backend**
  - Uruchomić dev server: `pnpm dev`
  - Przetestować stary flow (flag=false)
  - Przetestować nowy flow (flag=true)
  - Uruchomić suite testów: `pnpm test`
  - Dodać raport do STATUS-LOG.md

---

## Definition of Done (Phase 1)

✅ Branch `feature/multi-stage-backend-integration` utworzony  
✅ `useMultiStageFlow` feature flag dodana  
✅ Multi-stage flow zintegrowany z conditional routing  
✅ Backward compatibility zachowana  
✅ Kod zcommitowany i zpushowany  
✅ Dokumentacja zaktualizowana  
⏳ Testy wykonane (opcjonalnie, przed Phase 2)

---

## Jak przełączyć na agenta

**Instrukcje dla użytkownika:**

1. Otwórz nową sesję czatu lub wyraźnie zaznacz zmianę kontekstu:
   ```
   @agent-backend Realizuj Phase 1 Backend według TODO z docs/refactoring-plan/notes/phase1-agent-todos.md
   ```

2. Agent powinien:
   - Przeczytać `docs/refactoring-plan/PHASE-1-BACKEND.md` (Day 1-3)
   - Wykonać zadania z tej listy TODO krok po kroku
   - Commitować po każdym dniu prac
   - Aktualizować STATUS-LOG.md po każdym etapie

3. Podczas prac agent może pytać o:
   - Lokalizację pliku `page.tsx` (jeśli ścieżka nieznana)
   - Nazwę funkcji generowania (jeśli nie jest oczywista)
   - Czy uruchomić testy (odpowiedź: "na koniec Phase 1")

4. Ty sprawdzasz działanie na bieżąco:
   - Po Day 1: sprawdź czy feature flag działa
   - Po Day 2: sprawdź czy routing działa (opcjonalnie uruchom dev)
   - Po Day 3: sprawdź commit i dokumentację

5. Po zakończeniu Phase 1:
   - Wykonaj testy końcowe (opcjonalnie)
   - Przejdź do Phase 2 (Frontend) z nową listą TODO

---

**Ścieżka do tego pliku:** `docs/refactoring-plan/notes/phase1-agent-todos.md`
