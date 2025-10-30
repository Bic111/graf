# ✅ PHASE 1: Backend Integration - Checklist

## 📋 Jak Używać Tej Checklisty

**Instrukcje:**
1. Zaznacz [ ] → [x] gdy zadanie jest UKOŃCZONE
2. Dodaj datę wykonania obok (opcjonalnie)
3. Jeśli coś poszło nie tak, zanotuj w sekcji Notes
4. Commit checklisty po każdym dniu

**Status Indicators:**
- [ ] = Nie rozpoczęte
- [x] = Ukończone
- [~] = W trakcie
- [!] = Blokowane/Problem

---

## 🚀 PRE-START CHECKLIST

### Przygotowanie Środowiska

```
[x] Git zainstalowany i działa (`git --version`)
[x] Node.js zainstalowany (`node --version`)
[x] npm/pnpm działa (`npm --version`)
[x] VS Code otwarty w folderze projektu
[x] Terminal w VS Code działa (Ctrl+`)
[~] Projekt się kompiluje (`npm run dev`) — pending smoke test
[~] Aplikacja ładuje się (http://localhost:3000) — pending smoke test
```

**Data przygotowania:** 2025-10-30

**Notes:**
```
_________________________________________________________________________
_________________________________________________________________________
```

---

## 📅 DZIEŃ 1: Setup i Feature Flag

### Backup i Branch Management

```
[ ] Sprawdzono status git (`git status`)
[ ] Zatwierdzone wszystkie pending changes
[ ] Utworzono backup branch (`backup-before-multistage-YYYYMMDD`)
[ ] Utworzono roboczy branch (`feature/multi-stage-backend-integration`)
[ ] Potwierdzono że jesteśmy na poprawnym branchu (`git branch`)
```

**Data:** _______________

**Backup branch name:** _______________

**Roboczy branch name:** _______________

---

### Sprawdzenie Plików

```
[x] Sprawdzono strukturę src/ai/flows/
[x] Plik ai-schedule-generation.ts istnieje (STARY)
[x] Sprawdzono czy multi-stage-schedule-generation.ts istnieje
```

**Czy multi-stage-schedule-generation.ts istnieje?**
- [x] TAK - Przejdź do następnej sekcji
- [ ] NIE - Wykonaj kroki tworzenia poniżej

#### Jeśli NIE istnieje - Tworzenie Multi-Stage Flow

```
[ ] Utworzono plik: touch src/ai/flows/multi-stage-schedule-generation.ts
[ ] Otwarto w VS Code
[ ] Skopiowano kod ze specyfikacji/dokumentacji
[ ] Zapisano plik (Ctrl+S)
[ ] Sprawdzono kompilację (`npx tsc --noEmit`)
[ ] Brak błędów kompilacji
```

**Data utworzenia pliku:** _______________

---

### Feature Flag Setup

```
[x] Otwarto/utworzono plik .env.local
[x] Dodano linię: NEXT_PUBLIC_USE_MULTI_STAGE=false
[x] Zapisano plik
[x] Sprawdzono .gitignore (czy .env.local jest ignorowany)
[x] Dodano .env.local do .gitignore (jeśli trzeba — już był)
```

**Zawartość .env.local:**
```
NEXT_PUBLIC_USE_MULTI_STAGE=false
```

---

### FeatureFlags Helper

```
[ ] Utworzono plik src/lib/feature-flags.ts
[ ] Dodano kod FeatureFlags
[ ] Zapisano plik
[ ] Sprawdzono kompilację TypeScript
[ ] Brak błędów
```

---

### Test Feature Flag

```
[ ] Uruchomiono `npm run dev`
[ ] Otwarto src/app/schedule/page.tsx
[ ] Dodano testowy console.log z FeatureFlags.useMultiStageFlow()
[ ] Otwarto http://localhost:3000/schedule
[ ] Otwarto DevTools (F12) → Console
[ ] Console pokazuje: "Feature Flag Test: false"
```

**Test - Zmiana Flaga:**

```
[ ] Zatrzymano serwer (Ctrl+C)
[ ] Zmieniono .env.local na: NEXT_PUBLIC_USE_MULTI_STAGE=true
[ ] Uruchomiono ponownie npm run dev
[ ] Odświeżono przeglądarkę
[ ] Console pokazuje: "Feature Flag Test: true"
```

**Test - Przywrócenie:**

```
[ ] Zatrzymano serwer
[ ] Zmieniono .env.local na: NEXT_PUBLIC_USE_MULTI_STAGE=false
[ ] Uruchomiono ponownie
[ ] Usunięto testowy console.log
```

---

### Commit Dnia 1

```
[ ] Sprawdzono git status
[ ] Dodano pliki do stage: git add .env.local src/lib/feature-flags.ts
[ ] (Jeśli tworzony) Dodano: git add src/ai/flows/multi-stage-schedule-generation.ts
[ ] Wykonano commit z message:
    "feat: Add feature flag for multi-stage flow"
[ ] Sprawdzono commit: git log -1
```

**Commit hash:** _______________

**Data:** _______________

---

### 🎉 Dzień 1 - Podsumowanie

**Pliki utworzone/zmienione:**
- [ ] .env.local
- [ ] src/lib/feature-flags.ts
- [ ] src/ai/flows/multi-stage-schedule-generation.ts (jeśli tworzony)

**Status:**
- [ ] Wszystkie checkboxy odhaczone
- [ ] Commit wykonany
- [ ] Gotowy do Dnia 2

**Notes:**
```
_________________________________________________________________________
_________________________________________________________________________
_________________________________________________________________________
```

---

## 📅 DZIEŃ 2: Integracja Flow

### Analiza Obecnego API

```
[ ] Uruchomiono grep: grep -r "scheduleFlow" src/
[ ] Znaleziono plik z wywołaniem (np. src/app/schedule/page.tsx)
[ ] Otwarto plik w VS Code
[ ] Znaleziono funkcję handleGenerateSchedule (lub podobną)
[ ] Zanotowano linię wywołania
```

**Plik z wywołaniem:** _______________

**Nazwa funkcji:** _______________

**Linia:** _______________

---

### Import Nowego Flow

```
[ ] Otwarto plik z wywołaniem
[ ] Znaleziono sekcję imports
[ ] Dodano import multiStageScheduleFlow
[ ] Dodano import FeatureFlags
[ ] Zapisano plik (Ctrl+S)
[ ] Sprawdzono błędy TypeScript (powinno być 0)
```

**Dodane imports:**
```typescript
import { multiStageScheduleFlow } from '@/ai/flows/multi-stage-schedule-generation';
import FeatureFlags from '@/lib/feature-flags';
```

---

### Refactor handleGenerateSchedule

```
[ ] Znaleziono funkcję handleGenerateSchedule
[ ] Dodano sprawdzenie feature flaga
[ ] Dodano console.log dla debugowania
[ ] Utworzono if/else dla obu flow
[ ] Branch IF: nowy multi-stage flow
[ ] Branch ELSE: stary single-stage flow
[ ] Zapisano plik
[ ] Sprawdzono kompilację TypeScript
```

**Naprawiono błędy kompilacji:**
```
[ ] Dodano brakujące state (error, success, etc.) - jeśli potrzeba
[ ] Dodano type guards - jeśli potrzeba
[ ] Wszystkie błędy naprawione
```

---

### Test - Stary Flow

```
[ ] Ustawiono .env.local: NEXT_PUBLIC_USE_MULTI_STAGE=false
[ ] Restart serwera (Ctrl+C, npm run dev)
[ ] Otwarto http://localhost:3000/schedule
[ ] Otwarto DevTools → Console
[ ] Kliknięto "Generuj Grafik"
```

**Console Output:**
```
[ ] Console pokazuje: "Using multi-stage flow: false"
[ ] Console pokazuje: "Running OLD single-stage flow..."
[ ] Console pokazuje: "Old flow completed: {...}"
[ ] Grafik się wygenerował poprawnie
[ ] Brak błędów w konsoli
```

**Status Testu:**
- [ ] ✅ PASS - Stary flow działa
- [ ] ❌ FAIL - Zobacz troubleshooting

**Jeśli FAIL, opis problemu:**
```
_________________________________________________________________________
_________________________________________________________________________
```

---

### Test - Nowy Flow (Bez Streamingu)

```
[ ] Zmieniono .env.local: NEXT_PUBLIC_USE_MULTI_STAGE=true
[ ] Restart serwera
[ ] Otwarto aplikację i DevTools
[ ] Kliknięto "Generuj Grafik"
```

**Console Output:**
```
[ ] Console pokazuje: "Using multi-stage flow: true"
[ ] Console pokazuje: "Running MULTI-STAGE flow..."
[ ] Console pokazuje: "Multi-stage flow completed: {...}"
[ ] Grafik się wygenerował poprawnie
[ ] Brak błędów w konsoli
```

**Status Testu:**
- [ ] ✅ PASS - Nowy flow działa
- [ ] ❌ FAIL - Zobacz troubleshooting

**Jeśli FAIL, opis problemu:**
```
_________________________________________________________________________
_________________________________________________________________________
```

---

### Streaming Support (OPCJONALNIE)

**⚠️ Możesz pominąć ten krok i zrobić w Dzień 3 lub Fazie 2**

```
[ ] Dodano state dla progress
[ ] Zmieniono wywołanie na multiStageScheduleFlow.stream()
[ ] Dodano for await loop dla streamingu
[ ] Dodano setProgress w chunk handler
[ ] Dodano tymczasowy UI dla progress
[ ] Przetestowano streaming
```

**Status Streaming:**
- [ ] ✅ Zaimplementowane i działa
- [ ] ⏭️ SKIP - Zrobię później
- [ ] ❌ Próbowałem, ale są problemy

**Jeśli są problemy:**
```
_________________________________________________________________________
_________________________________________________________________________
```

---

### Commit Dnia 2

```
[ ] git status
[ ] git diff (przejrzano zmiany)
[ ] git add src/app/schedule/page.tsx (lub inny plik)
[ ] git commit -m "feat: Integrate multi-stage flow with feature flag"
[ ] git log -1 (sprawdzono commit)
```

**Commit hash:** _______________

**Data:** _______________

---

### 🎉 Dzień 2 - Podsumowanie

**Pliki zmienione:**
- [ ] src/app/schedule/page.tsx (lub inny)

**Status:**
- [ ] Stary flow działa (PASS)
- [ ] Nowy flow działa (PASS)
- [ ] Streaming: Zaimplementowane / Skip / TODO
- [ ] Commit wykonany
- [ ] Gotowy do Dnia 3

**Notes:**
```
_________________________________________________________________________
_________________________________________________________________________
_________________________________________________________________________
```

---

## 📅 DZIEŃ 3: Testing i Rollout

### Testy Jednostkowe

**⚠️ Opcjonalne - możesz pominąć jeśli brak czasu**

```
[ ] Utworzono folder: src/ai/flows/__tests__/
[ ] Utworzono plik: multi-stage-schedule-generation.test.ts
[ ] Dodano podstawowe testy
[ ] Uruchomiono: npm test
[ ] Testy przechodzą
```

**Status:**
- [ ] ✅ Testy utworzone i przechodzą
- [ ] ⏭️ SKIP - Zrobię później

---

### Testy E2E

#### Test 1: Stary Flow

```
[ ] .env.local: NEXT_PUBLIC_USE_MULTI_STAGE=false
[ ] Restart serwera
[ ] Otwarto /schedule
[ ] Wybrano pracowników
[ ] Wybrano zakres dat
[ ] Kliknięto "Generuj"
[ ] Grafik wygenerowany poprawnie
[ ] Brak błędów w konsoli
```

**Status Test 1:**
- [ ] ✅ PASS
- [ ] ❌ FAIL

---

#### Test 2: Nowy Flow

```
[ ] .env.local: NEXT_PUBLIC_USE_MULTI_STAGE=true
[ ] Restart serwera
[ ] Otwarto /schedule
[ ] Wybrano pracowników
[ ] Wybrano zakres dat
[ ] Kliknięto "Generuj"
[ ] Grafik wygenerowany poprawnie
[ ] Console pokazuje etapy multi-stage
```

**Status Test 2:**
- [ ] ✅ PASS
- [ ] ❌ FAIL

---

#### Test 3: Streaming (Jeśli zaimplementowane)

```
[ ] Powtórzono Test 2
[ ] Progress bar się aktualizuje
[ ] Widzisz kolejne etapy (20%, 40%, 60%, 80%, 100%)
[ ] Final result się wyświetla
```

**Status Test 3:**
- [ ] ✅ PASS
- [ ] ⏭️ SKIP (nie zaimplementowane)
- [ ] ❌ FAIL

---

#### Test 4: Edge Cases

```
[ ] Test: Brak pracowników → Błąd obsłużony
[ ] Test: Niepoprawne daty → Walidacja działa
[ ] Test: Symulacja błędu AI → Retry działa
[ ] Test: Przerwanie generowania → Stan się czyści
```

**Status Test 4:**
- [ ] ✅ PASS (wszystkie edge cases OK)
- [ ] ⚠️ PARTIAL (niektóre nie działają)
- [ ] ❌ FAIL

**Które edge cases nie działają:**
```
_________________________________________________________________________
```

---

### Performance Comparison

```
[ ] Utworzono plik: docs/refactoring-plan/performance-results.md
[ ] Otwarto DevTools → Network → Slow 3G
```

#### Test Starego Flow:

```
[ ] .env.local: USE_MULTI_STAGE=false
[ ] Restart
[ ] Kliknięto "Generuj"
[ ] Zmierzono czas
```

**Wyniki:**
- Czas rozpoczęcia: _______________
- Czas zakończenia: _______________
- Total duration: _______________ sekund
- User feedback: [ ] TAK [ ] NIE

---

#### Test Nowego Flow:

```
[ ] .env.local: USE_MULTI_STAGE=true
[ ] Restart
[ ] Kliknięto "Generuj"
[ ] Zmierzono czas
```

**Wyniki:**
- Czas rozpoczęcia: _______________
- Czas zakończenia: _______________
- Total duration: _______________ sekund
- User feedback: [ ] TAK [ ] NIE
- Ile razy update: _______________

---

**Porównanie:**
```
[ ] Nowy flow jest szybszy / wolniejszy / podobny
[ ] Nowy flow daje lepszy UX
[ ] Nowy flow jest łatwiejszy do debug
```

**Zapisano wyniki w performance-results.md:**
- [ ] ✅ TAK

---

### Documentation Update

```
[ ] Otwarto README.md
[ ] Dodano sekcję "Feature Flags"
[ ] Opisano NEXT_PUBLIC_USE_MULTI_STAGE
[ ] Zapisano plik
[ ] git add README.md
[ ] git add docs/refactoring-plan/performance-results.md
[ ] git commit -m "docs: Add feature flag documentation"
```

---

### Rollout Plan

```
[ ] Utworzono plik: docs/refactoring-plan/ROLLOUT-PLAN.md
[ ] Dodano 4 fazy rollout (Internal, Canary, Gradual, Cleanup)
[ ] Dodano rollback plan
[ ] Dodano success criteria
[ ] Dodano monitoring plan
[ ] Zapisano plik
[ ] git add ROLLOUT-PLAN.md
[ ] git commit -m "docs: Add rollout plan"
```

---

### Final Commit i Push

```
[ ] git status (powinno być: nothing to commit)
[ ] git log --oneline (sprawdzono wszystkie commity)
[ ] git push -u origin feature/multi-stage-backend-integration
[ ] Branch został push'nięty na remote
```

**Remote branch:** _______________

---

### Pull Request

```
[ ] Utworzono Pull Request na GitHub/GitLab
[ ] Dodano tytuł: "🚀 Multi-Stage Flow Integration - Phase 1 Backend"
[ ] Dodano description z checklistą
[ ] Dodano label: "enhancement", "backend"
[ ] Przypisano reviewerów (jeśli ma)
[ ] PR został utworzony
```

**PR URL:** _______________

**PR Number:** _______________

---

### 🎉 Dzień 3 - Podsumowanie

**Status:**
- [ ] Testy jednostkowe: PASS / SKIP
- [ ] Testy E2E: PASS / PARTIAL / FAIL
- [ ] Performance porównany: Gotowy
- [ ] Dokumentacja zaktualizowana: TAK
- [ ] Rollout plan utworzony: TAK
- [ ] Branch pushed: TAK
- [ ] Pull Request utworzony: TAK

**Notes:**
```
_________________________________________________________________________
_________________________________________________________________________
_________________________________________________________________________
```

---

## 🎯 FAZA 1 - FINAL CHECKLIST

### Wszystkie Dni Ukończone

```
[ ] Dzień 1: Setup i Feature Flag (COMPLETE)
[ ] Dzień 2: Integracja Flow (COMPLETE)
[ ] Dzień 3: Testing i Rollout (COMPLETE)
```

---

### Code Quality

```
[ ] Kod się kompiluje bez błędów (`npx tsc --noEmit`)
[ ] ESLint nie pokazuje błędów (`npm run lint`)
[ ] Wszystkie testy przechodzą (`npm test`)
[ ] Kod jest sformatowany (`npm run format` - jeśli masz)
```

---

### Backward Compatibility

```
[ ] Stary flow nadal działa (flag=false)
[ ] Nowy flow działa (flag=true)
[ ] Można łatwo przełączyć między nimi
[ ] Rollback jest możliwy bez zmian kodu
```

---

### Documentation

```
[ ] README.md zaktualizowany
[ ] ROLLOUT-PLAN.md utworzony
[ ] performance-results.md utworzony
[ ] Code ma komentarze (jeśli potrzeba)
```

---

### Git

```
[ ] Wszystkie zmiany są committed
[ ] Branch jest pushed na remote
[ ] Pull Request jest utworzony
[ ] Brak conflictów z main
```

---

### Ready for Review

```
[ ] Code review requested
[ ] CI/CD pipeline passed (jeśli masz)
[ ] Wszystkie checklisty odhaczone
[ ] Gotowy do merge
```

---

## ✅ FAZA 1 UKOŃCZONA!

**Data rozpoczęcia:** _______________

**Data zakończenia:** _______________

**Total duration:** _______________ dni

**Status:** 
- [ ] ✅ SUCCESS - Wszystko działa
- [ ] ⚠️ PARTIAL - Są drobne issues
- [ ] ❌ FAIL - Duże problemy

---

**Final Notes:**
```
_________________________________________________________________________
_________________________________________________________________________
_________________________________________________________________________
_________________________________________________________________________
_________________________________________________________________________
```

---

## 🚀 Next Steps

**Co dalej?**

- [ ] Czekam na code review
- [ ] Merge do main branch
- [ ] Deploy na staging
- [ ] Rozpoczynam Fazę 2: Frontend Refactoring

**Link do Fazy 2:**
➡️ `PHASE-2-FRONTEND.md`

---

*Checklist Fazy 1 - Backend Integration*  
*Wersja: 1.0*  
*Ostatnia aktualizacja: 29 października 2025*
