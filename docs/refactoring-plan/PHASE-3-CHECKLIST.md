# ✅ Faza 3 - Checklist: Cleanup & Finalization

## 📅 Dzień 1: Remove Old Code

### 🔧 Setup & Backup

- [ ] **1.1** Backup branch created: `backup-before-cleanup-YYYYMMDD`
- [ ] **1.2** Feature branch created: `feature/cleanup-old-code`
- [ ] **1.3** Git status clean (wszystkie zmiany z Fazy 2 committed)

### 🗑️ Remove Old Flow (Optional)

**⚠️ TYLKO jeśli nowy flow działa 100%!**

- [ ] **2.1** Sprawdzono użycia starego flow: `grep -r "scheduleFlow" src/`
- [ ] **2.2** Wszystkie użycia są zastąpione multi-stage flow
- [ ] **2.3** Stary flow przeniesiony do `_DEPRECATED_*` lub usunięty
- [ ] **2.4** Nieużywane importy usunięte
- [ ] **2.5** TypeScript kompiluje się bez błędów: `npx tsc --noEmit`
- [ ] **2.6** Apka działa w dev: `npm run dev`
- [ ] **2.7** Manual test: Wygenerowano grafik pomyślnie

### 🏳️ Remove Feature Flag (Optional)

**⚠️ TYLKO jeśli nowy flow jest domyślny!**

- [ ] **3.1** Usunięto logikę `if (useMultiStage)` z `useScheduleGeneration.ts`
- [ ] **3.2** Usunięto `useMultiStageFlow` z `FeatureFlags` interface
- [ ] **3.3** Usunięto z `DEFAULT_FEATURE_FLAGS`
- [ ] **3.4** Usunięto z feature-flags testy (lub zaktualizowano)
- [ ] **3.5** TypeScript kompiluje się: `npx tsc --noEmit`
- [ ] **3.6** Wszystkie testy przechodzą: `npm test`
- [ ] **3.7** Manual smoke test: Generowanie działa

### 🧹 Clean Dependencies

- [ ] **4.1** Run `npx depcheck`
- [ ] **4.2** Nieużywane dependencies usunięte: `npm uninstall <package>`
- [ ] **4.3** `package.json` i `pnpm-lock.yaml` zaktualizowane
- [ ] **4.4** Reinstall: `pnpm install`
- [ ] **4.5** Build test: `npm run build`

### 💾 Commit Day 1

- [ ] **5.1** `git add .`
- [ ] **5.2** `git commit -m "feat(phase3): Remove old code and feature flags"`
- [ ] **5.3** Commit message zawiera listę zmian
- [ ] **5.4** Git log wygląda OK: `git log --oneline -3`

---

## 📅 Dzień 2: Optimize & Document

### 📊 Bundle Analysis

- [ ] **1.1** Bundle analyzer zainstalowany: `npm i -D @next/bundle-analyzer`
- [ ] **1.2** Skonfigurowany w `next.config.ts`
- [ ] **1.3** Analiza przeprowadzona: `ANALYZE=true npm run build`
- [ ] **1.4** Duże chunki zidentyfikowane
- [ ] **1.5** Plan optymalizacji utworzony (jeśli potrzeba)

### ⚡ Performance Optimizations

- [ ] **2.1** React.memo dodane do często renderowanych komponentów
- [ ] **2.2** useMemo/useCallback użyte w hooks
- [ ] **2.3** Lazy loading dodany do dużych komponentów
- [ ] **2.4** Build size sprawdzony przed/po (baseline)
- [ ] **2.5** Dev performance sprawdzony (czy nie wolniejszy)
- [ ] **2.6** Wszystkie testy przechodzą: `npm test`

### 📚 Documentation Updates

- [ ] **3.1** README.md zaktualizowany z nowymi features
- [ ] **3.2** ARCHITECTURE.md utworzony (diagramy skopiowane)
- [ ] **3.3** API docs zaktualizowane (jeśli są)
- [ ] **3.4** Changelog utworzony: `CHANGELOG.md`
- [ ] **3.5** Release notes draft napisany
- [ ] **3.6** Wszystkie diagramy aktualne

### 💾 Commit Day 2

- [ ] **4.1** `git add .`
- [ ] **4.2** `git commit -m "feat(phase3): Optimize and document"`
- [ ] **4.3** Changes reviewed: `git diff HEAD~1`

---

## 📅 Dzień 3: Final Testing & Deploy Prep

### 🧪 Full Regression Testing

- [ ] **1.1** Wszystkie unit tests: `npm test` ✅
- [ ] **1.2** Integration tests: `npm run test:integration` (jeśli są)
- [ ] **1.3** E2E tests wykonane (manual checklist)

#### E2E Smoke Test:

- [ ] **1.4** Generate schedule - podstawowy case
- [ ] **1.5** Generate schedule - with validation errors
- [ ] **1.6** Save schedule to Firestore
- [ ] **1.7** Export PDF
- [ ] **1.8** Export CSV
- [ ] **1.9** Edit day dialog
- [ ] **1.10** Balance optimizer
- [ ] **1.11** Wszystkie widoki: Calendar/Timeline/Chart
- [ ] **1.12** Error states widoczne i jasne
- [ ] **1.13** Loading states działają
- [ ] **1.14** Mobile view responsive

### ✅ Production Checklist

#### Code Quality

- [ ] **2.1** All tests passing
- [ ] **2.2** No TypeScript errors: `npx tsc --noEmit`
- [ ] **2.3** No ESLint warnings: `npm run lint`
- [ ] **2.4** Code coverage > 70% (check `npm test -- --coverage`)

#### Performance

- [ ] **2.5** Bundle size OK (not significantly larger)
- [ ] **2.6** No memory leaks (Chrome DevTools check)
- [ ] **2.7** Lighthouse score > 90 (Performance, Accessibility, SEO)

#### Security

- [ ] **2.8** No console.logs with sensitive data
- [ ] **2.9** API keys w .env.local (nie w kodzie)
- [ ] **2.10** Input validation na wszystkich user inputs

#### Documentation

- [ ] **2.11** README up-to-date
- [ ] **2.12** API docs current
- [ ] **2.13** Deployment guide ready
- [ ] **2.14** Rollback procedure documented

#### Monitoring

- [ ] **2.15** Error tracking skonfigurowany (Sentry/etc)
- [ ] **2.16** Performance monitoring setup
- [ ] **2.17** User analytics (jeśli używane)

#### Deployment

- [ ] **2.18** Staging deployment successful
- [ ] **2.19** Production deployment plan gotowy
- [ ] **2.20** Rollback plan gotowy
- [ ] **2.21** Stakeholders powiadomieni o wdrożeniu

### 📝 Release Notes

- [ ] **3.1** Release notes created z template
- [ ] **3.2** Version number zaktualizowany w `package.json`
- [ ] **3.3** CHANGELOG.md zaktualizowany
- [ ] **3.4** Breaking changes wymienione (jeśli są)
- [ ] **3.5** Migration guide napisany (jeśli potrzeba)

### 💾 Final Commit & Tag

- [ ] **4.1** `git add .`
- [ ] **4.2** `git commit -m "chore(phase3): Production ready"`
- [ ] **4.3** Tag created: `git tag -a v2.0.0 -m "Multi-Stage Flow"`
- [ ] **4.4** Push with tags: `git push origin --tags`

---

## 🎊 FAZA 3 COMPLETE!

### Final Verification:

- [ ] Wszystkie checklisty z Fazy 1, 2, 3 wykonane
- [ ] Build działa: `npm run build`
- [ ] Dev server działa: `npm run dev`
- [ ] Production build testowany lokalnie
- [ ] Wszystkie stakeholders zaakceptowali zmiany
- [ ] Deployment date ustalony

---

## 🚀 Next Steps:

- [ ] **Deploy to Staging** (see ROLLOUT-PLAN.md)
- [ ] **Monitor Staging** (1-2 dni)
- [ ] **Deploy to Production** (gradual rollout)
- [ ] **Monitor Production** (1 tydzień close monitoring)
- [ ] **Post-deployment Review** (retrospektywa zespołowa)

---

## 📊 Metrics to Track Post-Deploy:

- [ ] Error rate (powinno być ≤ baseline)
- [ ] Generation success rate (powinno wzrosnąć)
- [ ] User satisfaction (surveys/feedback)
- [ ] Performance metrics (load times, API response)
- [ ] AI parsing errors (powinno być ~0)

---

**🎉 Congratulations! Multi-Stage Schedule Generation Refactoring Complete!**

*Checklist Fazy 3 - Ostatnia aktualizacja: 29 października 2025*
