# ✅ PHASE 2: Frontend Refactoring - Checklist

## 📋 Jak Używać

1. Zaznacz [ ] → [x] gdy zadanie ukończone
2. Dodaj datę wykonania
3. Notes dla problemów

---

## 📅 DZIEŃ 1: Custom Hooks

### Backup i Setup

```
[ ] Zatwierdzone zmiany z Fazy 1
[ ] Utworzono branch: feature/multi-stage-frontend-refactor
[ ] Sprawdzono branch (git branch)
```

**Data:** _______________

---

### Folder Structure

```
[ ] Utworzono src/app/schedule/hooks/
[ ] Sprawdzono strukturę (ls)
```

---

### useScheduleGeneration Hook

```
[ ] Utworzono plik: useScheduleGeneration.ts
[ ] Skopiowano kod ze specyfikacji
[ ] Zapisano plik (Ctrl+S)
[ ] Sprawdzono kompilację: npx tsc --noEmit
[ ] Brak błędów TypeScript
```

**Notes:**
```
_________________________________________________________________________
```

---

### useScheduleState Hook

```
[ ] Utworzono plik: useScheduleState.ts
[ ] Skopiowano kod
[ ] Zapisano
[ ] Sprawdzono kompilację
[ ] Brak błędów
```

---

### Commit Dnia 1

```
[ ] git status - sprawdzono
[ ] git add src/app/schedule/hooks/
[ ] git commit -m "feat(phase2): Extract custom hooks..."
[ ] Sprawdzono commit: git log -1
```

**Commit hash:** _______________

**Status Dzień 1:**
- [ ] ✅ Complete
- [ ] ⚠️ Issues (see notes)

**Notes:**
```
_________________________________________________________________________
_________________________________________________________________________
```

---

## 📅 DZIEŃ 2: Component Splitting

### Folder Structure

```
[ ] Utworzono src/app/schedule/components/generation/
[ ] Utworzono src/app/schedule/components/display/
[ ] Utworzono src/app/schedule/components/actions/
[ ] Sprawdzono strukturę
```

---

### ScheduleGenerationPanel Component

```
[ ] Utworzono ScheduleGenerationPanel.tsx
[ ] Skopiowano kod
[ ] Zapisano
[ ] Kompiluje się bez błędów
```

---

### ScheduleProgressBar Component

```
[ ] Utworzono ScheduleProgressBar.tsx
[ ] Skopiowano kod
[ ] Zapisano
[ ] Sprawdzono czy komponent Progress istnieje
```

**Czy komponent Progress istnieje?**
- [ ] TAK - kontynuuj
- [ ] NIE - zainstalowano: npx shadcn@latest add progress

```
[ ] ScheduleProgressBar kompiluje się
```

---

### Refactor page.tsx

**1. Importy:**
```
[ ] Dodano import useScheduleGeneration
[ ] Dodano import useScheduleState
[ ] Dodano import ScheduleGenerationPanel
[ ] Dodano import ScheduleProgressBar
```

**2. Zamiana state management:**
```
[ ] Usunięto stary useActionState
[ ] Dodano useScheduleGeneration hook
[ ] Dodano useScheduleState hook
[ ] Zaktualizowano zmienne (state.x → xFromHook)
```

**3. Zamiana UI komponentów:**
```
[ ] Zamieniono Card generowania na ScheduleGenerationPanel
[ ] Dodano ScheduleProgressBar
[ ] Zaktualizowano handlery (onGenerateClick={generate})
```

**4. Aktualizacja referencji:**
```
[ ] state.error → errorFromHook
[ ] state.suggestions → suggestionsFromHook
[ ] isPending → isGenerating
[ ] Wszystkie referencje zaktualizowane
```

---

### Testing Refactored Page

```
[ ] npx tsc --noEmit - brak błędów
[ ] npm run dev - uruchomiono
[ ] Otwarto http://localhost:3000/schedule
[ ] Aplikacja się ładuje
[ ] Brak błędów w konsoli (F12)
[ ] Button "Generuj" wyświetla się
[ ] Kliknięcie "Generuj" działa
[ ] Month/Year selects działają
```

**Test Generowania:**
```
[ ] Wybrano miesiąc i rok
[ ] Kliknięto "Generuj"
[ ] Loader pokazuje się
[ ] (Jeśli multi-stage ON) Progress bar pokazuje się
[ ] Grafik się generuje
[ ] Wynik wyświetla się poprawnie
```

**Status Test:**
- [ ] ✅ PASS
- [ ] ❌ FAIL

**Jeśli FAIL:**
```
_________________________________________________________________________
_________________________________________________________________________
```

---

### Commit Dnia 2

```
[ ] git add src/app/schedule/
[ ] git commit -m "feat(phase2): Split schedule page..."
[ ] git log -1 - sprawdzono
```

**Commit hash:** _______________

**Status Dzień 2:**
- [ ] ✅ Complete
- [ ] ⚠️ Issues

**Notes:**
```
_________________________________________________________________________
_________________________________________________________________________
```

---

## 📅 DZIEŃ 3: Progress UI & Polish

### ExportButtons Component

```
[ ] Utworzono components/actions/ExportButtons.tsx
[ ] Skopiowano kod
[ ] Zapisano
[ ] Kompiluje się
[ ] Dodano do page.tsx
[ ] Przetestowano w przeglądarce
[ ] Export PDF działa (jeśli włączony)
[ ] Export CSV działa (jeśli włączony)
```

---

### Component Tests

```
[ ] Utworzono folder: components/generation/__tests__/
[ ] Utworzono plik: ScheduleProgressBar.test.tsx
[ ] Skopiowano kod testu
[ ] Zapisano
[ ] Uruchomiono: npm test -- ScheduleProgressBar
```

**Test Results:**
```
[ ] Test "should render nothing" - PASS
[ ] Test "should show progress bar" - PASS
[ ] Test "should show all 5 stages" - PASS
[ ] Test "should mark completed stages" - PASS
```

**All tests passed?**
- [ ] ✅ YES
- [ ] ❌ NO (see issues below)

**Issues:**
```
_________________________________________________________________________
```

---

### Documentation

```
[ ] Utworzono components/README.md
[ ] Dodano opis struktury
[ ] Dodano przykłady użycia
[ ] Zapisano
```

---

### Final Testing

**Smoke Test Checklist:**
```
[ ] npm run dev działa
[ ] Strona /schedule ładuje się
[ ] Wszystkie istniejące funkcje działają:
    [ ] Generowanie grafiku
    [ ] Zapisywanie grafiku
    [ ] Edycja dnia
    [ ] Export PDF (jeśli enabled)
    [ ] Export CSV (jeśli enabled)
    [ ] Walidacja panel
    [ ] Sugestie AI
[ ] Nowe funkcje działają:
    [ ] Progress bar (jeśli multi-stage ON)
    [ ] Stage indicators
    [ ] Month/Year controls w nowym UI
[ ] Brak błędów w konsoli
[ ] Brak regresji w funkcjonalności
```

**Status Smoke Test:**
- [ ] ✅ All tests PASS
- [ ] ⚠️ Minor issues
- [ ] ❌ Major issues

**Issues:**
```
_________________________________________________________________________
_________________________________________________________________________
```

---

### Final Commit & Push

```
[ ] git status - wszystko committed
[ ] git add .
[ ] git commit -m "feat(phase2): Complete frontend refactoring..."
[ ] git log --oneline - przejrzano commity
[ ] git push -u origin feature/multi-stage-frontend-refactor
[ ] Branch pushed na remote
```

**Remote branch:** _______________

---

### Pull Request

```
[ ] Utworzono Pull Request
[ ] Dodano tytuł: "🎨 Multi-Stage Frontend Refactoring - Phase 2"
[ ] Dodano description
[ ] Przypisano reviewerów (jeśli ma)
[ ] Label: "enhancement", "frontend"
[ ] PR utworzony
```

**PR URL:** _______________

**Status Dzień 3:**
- [ ] ✅ Complete
- [ ] ⚠️ Issues

---

## 🎯 FAZA 2 - FINAL CHECKLIST

### All Days Complete

```
[ ] Dzień 1: Custom Hooks (COMPLETE)
[ ] Dzień 2: Component Splitting (COMPLETE)
[ ] Dzień 3: Progress UI & Polish (COMPLETE)
```

---

### Code Quality

```
[ ] TypeScript kompiluje się: npx tsc --noEmit
[ ] ESLint: npm run lint (brak błędów)
[ ] Testy przechodzą: npm test
[ ] Kod sformatowany (jeśli masz prettier)
```

---

### Metrics

**Przed refaktoryzacją:**
- schedule/page.tsx: ~800 linii

**Po refaktoryzacji:**
- schedule/page.tsx: _____ linii
- Liczba nowych komponentów: _____
- Liczba nowych hooków: _____
- Liczba testów: _____

**Target:**
- page.tsx < 600 linii ✓
- Co najmniej 3 nowe komponenty ✓
- Co najmniej 2 hooki ✓

---

### Feature Parity

**Wszystkie istniejące funkcje działają:**
```
[ ] Generowanie grafiku (stary flow)
[ ] Generowanie grafiku (nowy multi-stage flow)
[ ] Wybór miesiąca/roku
[ ] Zapisywanie grafiku
[ ] Edycja dnia (EditDayDialog)
[ ] Walidacja grafiku
[ ] Auto-fix
[ ] Balance optimizer
[ ] Export PDF
[ ] Export CSV
[ ] Wyświetlanie sugestii AI
[ ] Przełączanie widoków (calendar/timeline/chart)
```

---

### New Features Work

```
[ ] Progress bar wyświetla się (multi-stage ON)
[ ] Stage indicators działają
[ ] Real-time progress updates
[ ] Nowe komponenty są reużywalne
[ ] Custom hooki działają poprawnie
```

---

### Documentation

```
[ ] README.md dla komponentów
[ ] README.md dla hooków (opcjonalnie)
[ ] JSDoc comments w kodzie (opcjonalnie)
[ ] PHASE-2-FRONTEND.md zaktualizowane
```

---

### Ready for Merge

```
[ ] Wszystkie checklisty odhaczone
[ ] Wszystkie testy PASS
[ ] Code review requested
[ ] CI/CD pipeline passed (jeśli masz)
[ ] Brak conflictów z main
[ ] Gotowy do merge
```

---

## ✅ FAZA 2 UKOŃCZONA!

**Data rozpoczęcia:** _______________

**Data zakończenia:** _______________

**Total duration:** _______________ dni

**Status:**
- [ ] ✅ SUCCESS - Wszystko działa
- [ ] ⚠️ PARTIAL - Drobne issues
- [ ] ❌ FAIL - Duże problemy

---

**Improvement Metrics:**

**Code Quality:**
- Lines in page.tsx reduced: _____ → _____
- Cyclomatic complexity reduced: Y/N
- Test coverage increased: ____%

**Performance:**
- Rendering time: Same / Better / Worse
- Bundle size: Same / Smaller / Larger

**Developer Experience:**
- Easier to understand: Y/N
- Easier to test: Y/N
- Easier to extend: Y/N

---

**Final Notes:**
```
_________________________________________________________________________
_________________________________________________________________________
_________________________________________________________________________
_________________________________________________________________________
```

---

## 🚀 Next Steps

**Co dalej?**

```
[ ] Czekam na code review
[ ] Merge do main branch
[ ] Deploy na staging
[ ] Rozpoczynam Fazę 3: Cleanup
```

**Link do Fazy 3:**
➡️ `PHASE-3-CLEANUP.md`

---

*Checklist Fazy 2 - Frontend Refactoring*  
*Wersja: 1.0*  
*Ostatnia aktualizacja: 29 października 2025*
