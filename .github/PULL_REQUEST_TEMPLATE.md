# 🚀 PR: Multi-Stage Flow Integration (Phase 1 Backend)

Krótki opis zmian i kontekstu.

## ✅ Checklist QA
- [ ] Oba flow działają (ENV toggle):
  - [ ] `NEXT_PUBLIC_USE_MULTI_STAGE=false` – stary flow PASS
  - [ ] `NEXT_PUBLIC_USE_MULTI_STAGE=true` – nowy flow PASS
- [ ] Po zmianie flagi wykonano restart dev servera
- [ ] Lint PASS (`npm run lint`)
- [ ] Build/typecheck weryfikacja (przynajmniej lokalna): PASS/NOT APPLICABLE
- [ ] Zaktualizowana dokumentacja:
  - [ ] README – sekcja Feature Flags
  - [ ] ROLLOUT-PLAN.md
  - [ ] performance-results.md (jeśli pomiary wykonane)
  - [ ] test-plan-backend.md
- [ ] Dodano wpis do `docs/refactoring-plan/STATUS-LOG.md`
- [ ] Rollback plan: ustaw flagę na `false`

## 🔧 Zmiany
- [ ] `src/lib/actions.ts` – przełącznik env → multi-stage/old flow
- [ ] Inne (wypisz):

## 🧪 Jak przetestować
1. Ustaw `.env.local` zgodnie z wybranym scenariuszem
2. Uruchom `npm run dev`
3. Przejdź do `/schedule` i wygeneruj grafik
4. Sprawdź konsolę i wynik

## 🔗 Linki
- Ticket/Issue: …
- Rollout plan: `docs/refactoring-plan/ROLLOUT-PLAN.md`
- Performance: `docs/refactoring-plan/performance-results.md`
- Test plan: `docs/test-plan-backend.md`
