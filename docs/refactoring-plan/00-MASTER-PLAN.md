# 🚀 Master Plan Refaktoryzacji - Przegląd

## 📋 Spis Treści

1. [Przegląd Projektu](#przegląd-projektu)
2. [Fazy Wdrożenia](#fazy-wdrożenia)
3. [Struktura Plików](#struktura-plików)
4. [Glossary (Słownik)](#glossary)

---

## 🎯 Przegląd Projektu

### Cel
Zrefaktoryzować system generowania grafiku z AI, dodając:
- ✅ Multi-stage flow (proces wieloetapowy)
- ✅ Real-time progress streaming (postęp na żywo)
- ✅ Lepszą obsługę błędów
- ✅ Czysty, maintainable kod

### Założenia
- **ZERO downtime** - aplikacja działa cały czas
- **Zachowanie funkcjonalności** - nic nie tracimy
- **Testowanie na każdym etapie** - bezpieczeństwo
- **Małe kroki** - łatwe do wycofania

### Czas Realizacji
- **Faza 1 (Backend):** 3-5 dni
- **Faza 2 (Frontend):** 3-5 dni
- **Faza 3 (Cleanup):** 2-3 dni
- **RAZEM:** 8-13 dni (2 tygodnie)

---

## 📊 Fazy Wdrożenia

### 🔵 Faza 1: Backend - Multi-Stage Flow
**Czas:** 3-5 dni  
**Pliki:**
- `PHASE-1-BACKEND.md` - szczegółowe instrukcje
- `PHASE-1-CHECKLIST.md` - checklist do odhaczania
- `PHASE-1-TESTS.md` - testy do wykonania

**Co robimy:**
1. Integracja multi-stage-schedule-generation.ts
2. Feature flag do przełączania
3. Testy backendowe

**Rezultat:** Nowy flow działa równolegle ze starym

---

### 🟢 Faza 2: Frontend - Progress Bar & UI
**Czas:** 3-5 dni  
**Pliki:**
- `PHASE-2-FRONTEND.md` - szczegółowe instrukcje
- `PHASE-2-CHECKLIST.md` - checklist do odhaczania
- `PHASE-2-TESTS.md` - testy do wykonania

**Co robimy:**
1. Komponent ScheduleGenerationProgress
2. Refaktoryzacja schedule/page.tsx
3. Hooks do zarządzania stanem

**Rezultat:** Użytkownik widzi postęp generowania

---

### 🔴 Faza 3: Cleanup & Optimization
**Czas:** 2-3 dni  
**Pliki:**
- `PHASE-3-CLEANUP.md` - szczegółowe instrukcje
- `PHASE-3-CHECKLIST.md` - checklist do odhaczania
- `PHASE-3-TESTS.md` - testy końcowe

**Co robimy:**
1. Usuwanie starego kodu
2. Dokumentacja
3. Testy finalne

**Rezultat:** Czysty, zoptymalizowany kod

---

## 📁 Struktura Plików Planu

```
docs/refactoring-plan/
├── 00-MASTER-PLAN.md                    ← TEN PLIK (przegląd)
├── 01-PREREQUISITES.md                  ← Wymagania wstępne
├── 02-ARCHITECTURE-DIAGRAM.md           ← Diagram architektury
│
├── PHASE-1-BACKEND.md                   ← Faza 1: Szczegóły
├── PHASE-1-CHECKLIST.md                 ← Faza 1: Checklist
├── PHASE-1-TESTS.md                     ← Faza 1: Testy
│
├── PHASE-2-FRONTEND.md                  ← Faza 2: Szczegóły
├── PHASE-2-CHECKLIST.md                 ← Faza 2: Checklist
├── PHASE-2-TESTS.md                     ← Faza 2: Testy
│
├── PHASE-3-CLEANUP.md                   ← Faza 3: Szczegóły
├── PHASE-3-CHECKLIST.md                 ← Faza 3: Checklist
├── PHASE-3-TESTS.md                     ← Faza 3: Testy
│
├── TROUBLESHOOTING.md                   ← Rozwiązywanie problemów
├── ROLLBACK-PLAN.md                     ← Plan wycofania zmian
└── GLOSSARY.md                          ← Słownik pojęć
```

---

## 🎨 Diagram Przepływu Danych

### PRZED Refaktoryzacją
```
┌──────────┐
│   USER   │
└────┬─────┘
     │ Klik "Generuj"
     ▼
┌─────────────────────────┐
│  schedule/page.tsx      │
│  (300 linii, chaos)     │
└────┬────────────────────┘
     │
     ▼
┌─────────────────────────────────────┐
│  ai-schedule-generation.ts          │
│  ❌ Brak streamingu                 │
│  ❌ Jeden duży try-catch            │
│  ❌ Trudne debugowanie              │
└────┬────────────────────────────────┘
     │
     ▼
┌──────────────┐
│   Gemini AI  │
└──────┬───────┘
       │
       ▼ (po 2-3 min)
┌──────────────┐
│   Rezultat   │ ← Użytkownik nie wie co się dzieje!
└──────────────┘
```

### PO Refaktoryzacji
```
┌──────────┐
│   USER   │
└────┬─────┘
     │ Klik "Generuj"
     ▼
┌─────────────────────────────────────────┐
│  schedule/page.tsx                      │
│  ✅ Czysty (~150 linii)                │
│  ✅ Wykorzystuje hooks                 │
└────┬────────────────────────────────────┘
     │
     ├─→ useScheduleGeneration() ← Hook
     │
     ▼
┌─────────────────────────────────────────┐
│  multi-stage-schedule-generation.ts     │
│  ✅ 5 etapów z logiką                  │
│  ✅ Streaming postępu                  │
│  ✅ Retry logic                        │
└────┬────────────────────────────────────┘
     │
     │ Real-time updates ⚡
     ├─→ [Validation] 20% ✓
     ├─→ [Generation] 50% ⏳
     ├─→ [Optimization] 75% ⏳
     ├─→ [Finalization] 100% ✓
     │
     ▼
┌──────────────┐
│   Gemini AI  │
└──────┬───────┘
       │
       ▼
┌────────────────────────────────┐
│  ScheduleGenerationProgress    │
│  ┌──────────────────────────┐  │
│  │ ▓▓▓▓▓▓▓▓░░░░░░░░ 50%    │  │
│  │ Generuję grafik...        │  │
│  └──────────────────────────┘  │
└────────────────────────────────┘
       │
       ▼
┌──────────────┐
│   Rezultat   │ ← Użytkownik widział każdy krok!
└──────────────┘
```

---

## 🛠️ Narzędzia i Technologie

### Obecne (Nie zmieniamy)
- ✅ Next.js 14
- ✅ TypeScript
- ✅ Firebase/Firestore
- ✅ Genkit (Firebase AI)
- ✅ shadcn/ui
- ✅ Zod (walidacja schematów)

### Nowe (Dodajemy)
- ➕ Multi-stage flows (Genkit feature)
- ➕ Streaming API (Genkit feature)
- ➕ Custom hooks (React patterns)
- ➕ Progress components

---

## 📈 Metryki Sukcesu

### KPI (Key Performance Indicators)

| Metryka | Przed | Po | Target |
|---------|-------|-----|--------|
| **Linie kodu schedule/page.tsx** | ~300 | ~150 | < 200 |
| **User feedback podczas generowania** | ❌ Brak | ✅ Real-time | ✅ |
| **Czas debugowania błędów** | 30+ min | 5-10 min | < 15 min |
| **Success rate generowania** | ~70% | ~90% | > 85% |
| **Retry przy błędach** | ❌ Manual | ✅ Auto | ✅ |
| **Testability** | Trudna | Łatwa | ✅ |

---

## 🎓 Wymagania (Prerequisites)

### Wiedza
- [ ] Podstawy Git (commit, branch, merge)
- [ ] Podstawy TypeScript/JavaScript
- [ ] Podstawy React (komponenty, hooks)
- [ ] Znajomość VS Code

### Narzędzia
- [ ] VS Code zainstalowane
- [ ] Node.js (v18+)
- [ ] Git
- [ ] Emulatory Firebase (opcjonalnie)

### Dostęp
- [ ] Kod projektu w VS Code
- [ ] Możliwość uruchamiania `npm run dev`
- [ ] Dostęp do Firebase Console (opcjonalnie)

---

## 🚦 Status Plików

| Plik | Status | Uwagi |
|------|--------|-------|
| `multi-stage-schedule-generation.ts` | ✅ Gotowy | Już napisany! |
| `PHASE-1-BACKEND.md` | 🔄 W trakcie | Tworzę teraz |
| `PHASE-2-FRONTEND.md` | ⏳ Oczekuje | Po Fazie 1 |
| `PHASE-3-CLEANUP.md` | ⏳ Oczekuje | Po Fazie 2 |

---

## 📞 Wsparcie

### Gdy masz problem:
1. Sprawdź `TROUBLESHOOTING.md`
2. Sprawdź `ROLLBACK-PLAN.md` (jak cofnąć zmiany)
3. Sprawdź `GLOSSARY.md` (znaczenie pojęć)

### Gdy chcesz cofnąć zmiany:
```bash
# Zobacz ROLLBACK-PLAN.md dla szczegółów
git checkout main
git branch -D feature/multi-stage-flow
```

---

## 🎯 Następny Krok

**Przeczytaj w kolejności:**
1. ✅ `00-MASTER-PLAN.md` (TEN PLIK) ← Jesteś tutaj
2. ➡️ `01-PREREQUISITES.md` - Sprawdź wymagania
3. ➡️ `02-ARCHITECTURE-DIAGRAM.md` - Zobacz architekturę
4. ➡️ `PHASE-1-BACKEND.md` - Rozpocznij Fazę 1

---

## 📊 Timeline (Oś Czasu)

```
TYDZIEŃ 1
├─ Dzień 1-2: Przygotowanie + Faza 1 (Backend)
├─ Dzień 3-4: Faza 1 - Testy
└─ Dzień 5: Faza 1 - Finalizacja

TYDZIEŃ 2
├─ Dzień 6-7: Faza 2 (Frontend)
├─ Dzień 8-9: Faza 2 - Testy
├─ Dzień 10-11: Faza 3 (Cleanup)
└─ Dzień 12: Testy finalne + Deploy
```

---

## ✨ Co Zyskujesz?

Po zakończeniu refaktoryzacji będziesz miał:

1. **Lepsze UX** 🎨
   - Użytkownik widzi postęp generowania
   - Komunikaty o błędach są czytelne
   - Możliwość przerwania procesu

2. **Łatwiejszy Maintenance** 🔧
   - Czysty, modularny kod
   - Łatwe debugowanie
   - Dobre praktyki React/TypeScript

3. **Większa Niezawodność** 🛡️
   - Automatyczny retry przy błędach
   - Walidacja na każdym etapie
   - Graceful error handling

4. **Gotowość na Przyszłość** 🚀
   - Łatwe dodawanie AI Tools
   - Możliwość interrupt points
   - Skalowalna architektura

---

**Gotowy na rozpoczęcie? Przejdź do `01-PREREQUISITES.md`!** 🚀

---

*Dokument stworzony: 29 października 2025*
*Wersja: 1.0*
*Autor: AI Assistant*
