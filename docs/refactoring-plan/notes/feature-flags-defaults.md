# Feature Flags - Stan domyślny (DEV)

Wygenerowano: 2025-10-30  
Źródło: `src/lib/feature-flags.ts` → `DEFAULT_FEATURE_FLAGS`

## Tabela flag i domyślnych wartości

| Grupa | Flaga | Domyślna wartość | Opis |
|-------|-------|------------------|------|
| **AI i generowanie** | `enableAIInputV2` | `true` | Nowy format danych dla AI |
| | `enableAIGeneration` | `true` | Automatyczne generowanie grafiku przez AI |
| | `useMultiStageFlow` | `false` | **NOWA**: Multi-stage AI flow z streamingiem (safe rollout) |
| **Walidacja i auto-fix** | `enableAutoFix` | `true` | Automatyczne naprawianie błędów walidacji |
| | `enableNightShiftRule` | `true` | Walidacja 11h odpoczynku po zmianie nocnej |
| | `enableValidationPanel` | `true` | Wyświetlanie błędów i ostrzeżeń |
| **Balance Optimizer** | `enableBalanceOptimizer` | `true` | Algorytm optymalizacji balansu |
| | `enableBalanceOptimizerUI` | `true` | Interfejs użytkownika dla optymalizacji |
| **Eksporty** | `enableCSVExport` | `true` | Eksport danych do formatu CSV |
| | `enablePDFExport` | `true` | Eksport grafiku do PDF |
| | `enableQuarterlyLimits` | `true` | Obsługa limitów kwartalnych w eksportach |
| **Raporty** | `enableReports` | `true` | Strona raportów i telemetrii |
| | `enableOvertimeReports` | `true` | Raporty nadgodzin pracowników |
| | `enableViolationReports` | `true` | Raporty naruszeń zasad pracy |
| **UI/UX** | `enableMultiRowShifts` | `true` | Wielowierszowe zmiany w UI |
| | `enableTimelineView` | `true` | Widok timeline grafiku |
| | `enableChartView` | `true` | Widok wykresów |

## Uwagi

- **useMultiStageFlow** = `false` domyślnie — safe rollout, przełącznik nowy/stary flow zgodnie z architekturą (02-ARCHITECTURE-DIAGRAM.md).
- Pozostałe flagi włączone domyślnie, ponieważ odpowiadają istniejącej funkcjonalności.
- Flagi można przełączać przez:
  1. localStorage (`feature_flags` key)
  2. UI: `/settings/feature-flags` (jeśli strona istnieje)
  3. Kod: `setFeatureFlags({ useMultiStageFlow: true })` (React hook: `useFeatureFlags()`)

## Rekomendacje dla DEV

- **useMultiStageFlow**: pozostaw `false` do czasu zakończenia Fazy 1 (Backend).
- Po testach Backend (PHASE-1): ustaw `true` w localStorage i przetestuj z UI (Faza 2).
- Dokumentacja flag: `docs/refactoring-plan/GLOSSARY.md` (wymienione w PHASE-1-BACKEND.md).
