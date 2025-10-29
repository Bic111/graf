# 📦 Katalog: Pliki Zbędne / Nieużywane

## 📋 Co to jest?

Ten katalog zawiera pliki i foldery, które zostały przeniesione z głównego katalogu projektu, ponieważ:
- Są zbędne / nieużywane
- Są duplikatami
- Są artefaktami starych narzędzi
- Są danymi testowymi
- Nie są potrzebne do działania aplikacji

## 🗂️ Co jest tutaj?

### 📜 Skrypty jednorazowe (jednorazowe migracje/debugging)
- `add-employees-to-db.js` - Skrypt dodający pracowników do bazy (już użyty)
- `check-employees.js` - Skrypt sprawdzania pracowników w bazie (debug)
- `cleanup-duplicates.js` - Skrypt usuwający duplikaty (już użyty)

### 📊 Dane testowe
- `grafik-ai-z-godzinami.csv` - Stary plik CSV z danymi testowymi
- `grafik-ai.csv` - Stary plik CSV z danymi testowymi
- `grafik-ai.json` - Stary plik JSON z danymi testowymi

### 🖼️ Obrazy (niewykorzystane w projekcie)
- `icon.png` - Ikona (duplikat lub nieużywana)
- `logo.png` - Logo (duplikat lub nieużywane)
- `img_1761576948149.png` - Przypadkowy obraz (artefakt)

### 📝 Logi debug (stare)
- `database-debug.log` - Stary log debugowania bazy
- `firebase-debug.log` - Stary log Firebase
- `firestore-debug.log` - Stary log Firestore

### ⚙️ Konfiguracje edytorów (nieużywane)
- `.claude/` - Konfiguracja Claude AI
- `.zed/` - Konfiguracja Zed editor
- `.idx/` - Konfiguracja Google Project IDX
- `.kilocode/` - Starsza wersja reguł (duplikat `.augment/`)

### 🔧 Narzędzia zewnętrzne (niezwiązane z projektem)
- `browser-tools-context-server/` - MCP server dla Zed editor (nie część projektu)
- `dev.nix` - Konfiguracja Nix (związana z Project IDX)

### 📚 Stara dokumentacja
- `doku/` - Stare notatki i logi
  - `logi 1.txt` - Stare logi
  - `migration-plan-employment-limits.md` - Plan migracji (nieaktualny)

### 🧪 Duplikaty testów
- `tests/` - Stary katalog testów (duplikat `src/lib/__tests__/`)
  - `workflows/schedule-workflow-chain.test.ts` - Ten sam test jest w `src/lib/workflows/__tests__/`

### 🔨 Konfiguracje zbędne
- `.eslintrc.json` - Stary config ESLint (używasz `eslint.config.mjs`)
- `package-lock.json` - Lock file dla npm (używasz pnpm, więc masz `pnpm-lock.yaml`)
- `tsconfig.tsbuildinfo` - Cache TypeScript (regeneruje się automatycznie)
- `.modified` - Nie wiadomo co to (artefakt)

---

## ❓ Co zrobić z tymi plikami?

### ✅ Bezpieczne do usunięcia (po weryfikacji):

**Natychmiast:**
- Logi debug (`.log`)
- Cache (`.tsbuildinfo`)
- Nieznane artefakty (`.modified`)

**Po weryfikacji projektu:**
- Skrypty jednorazowe (jeśli dane są już w bazie)
- Dane testowe CSV/JSON (jeśli nie używane)
- Obrazy niewykorzystane
- Stare testy (jeśli są duplikatami)

### ⚠️ Zachowaj przez jakiś czas:
- Dokumentację (`doku/`) - może być przydatna historycznie
- Konfiguracje edytorów - jeśli kiedyś będziesz używać tych edytorów

### 🗑️ Usuń bezpiecznie (jeśli pewien):
```bash
# Po weryfikacji że wszystko działa:
Remove-Item -Path "d:\graf\ladybirdgraf\znak_zapytania" -Recurse -Force
```

---

## 📌 Notatki

**Data przeniesienia:** 29 października 2025

**Powód:** Czyszczenie struktury projektu przed refaktoryzacją

**Weryfikacja:**
- ✅ Projekt kompiluje się: `npx tsc --noEmit`
- ✅ Testy przechodzą: `npm test`
- ✅ Aplikacja działa: `npm run dev`

**Ważne:** Jeśli coś przestanie działać, sprawdź czy przypadkiem nie było używane.

---

## 🔍 Jak sprawdzić czy plik był używany?

```bash
# Szukaj referencji w kodzie
grep -r "nazwa-pliku" src/ --include="*.ts" --include="*.tsx"

# Szukaj importów
grep -r "import.*nazwa" src/
```

---

*README wygenerowane automatycznie podczas czyszczenia projektu*
