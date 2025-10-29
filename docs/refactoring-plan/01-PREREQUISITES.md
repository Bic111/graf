# 📋 Wymagania Wstępne (Prerequisites)

## ✅ Checklist - Sprawdź Przed Rozpoczęciem

### 1. Oprogramowanie i Narzędzia

#### Git
```bash
# Sprawdź czy Git jest zainstalowany
git --version
```
**Oczekiwany output:** `git version 2.x.x` lub nowszy

**Jeśli NIE działa:**
- Pobierz z: https://git-scm.com/downloads
- Zainstaluj
- Uruchom ponownie terminal

---

#### Node.js
```bash
# Sprawdź wersję Node.js
node --version
```
**Oczekiwany output:** `v18.0.0` lub nowszy

**Jeśli NIE działa:**
- Pobierz z: https://nodejs.org/
- Zainstaluj wersję LTS
- Uruchom ponownie terminal

---

#### npm/pnpm
```bash
# Sprawdź npm
npm --version

# LUB jeśli używasz pnpm
pnpm --version
```
**Oczekiwany output:** `8.x.x` lub nowszy (npm) / `8.x.x` lub nowszy (pnpm)

---

#### VS Code
- [ ] VS Code zainstalowane
- [ ] Możesz otworzyć folder projektu
- [ ] Terminal w VS Code działa

**Skrót klawiszowy do terminala:** `Ctrl + ` (backtick)

---

### 2. Rozszerzenia VS Code (Opcjonalne, ale zalecane)

#### Niezbędne:
```
ESLint - Microsoft
TypeScript Vue Plugin (Volar) - Vue
```

#### Pomocne:
```
Prettier - Code formatter
GitLens
Error Lens
```

**Jak zainstalować:**
1. Otwórz VS Code
2. Naciśnij `Ctrl+Shift+X`
3. Wyszukaj nazwę rozszerzenia
4. Kliknij "Install"

---

### 3. Projekt

#### Klonowanie/Otwarcie Projektu
```bash
# Jeśli jeszcze nie masz projektu:
git clone <url-do-repozytorium>
cd ladybirdgraf

# Otwórz w VS Code
code .
```

#### Instalacja Zależności
```bash
# W terminalu (w folderze projektu):
npm install
# LUB
pnpm install
```

**Oczekiwany rezultat:** 
- Folder `node_modules` utworzony
- Brak błędów w terminalu

---

#### Test - Uruchomienie Aplikacji
```bash
# Uruchom aplikację deweloperską
npm run dev
# LUB
pnpm dev
```

**Oczekiwany rezultat:**
```
✓ Ready in 2.5s
○ Local:    http://localhost:3000
```

**Sprawdź:**
1. Otwórz przeglądarkę
2. Wejdź na: http://localhost:3000
3. Aplikacja powinna się załadować

**Jeśli NIE działa:**
- Sprawdź czy port 3000 nie jest zajęty
- Sprawdź logi błędów w terminalu
- Zobacz sekcję Troubleshooting

---

### 4. Znajomość Git (Podstawy)

#### Musisz umieć:

**Sprawdzić aktualną gałąź:**
```bash
git branch
```

**Utworzyć nową gałąź:**
```bash
git checkout -b feature/test-branch
```

**Zrobić commit:**
```bash
git add .
git commit -m "Test commit"
```

**Wrócić do poprzedniej gałęzi:**
```bash
git checkout main
```

**Usunąć testową gałąź:**
```bash
git branch -D feature/test-branch
```

---

### 5. Backup - WAŻNE! 🚨

#### Przed rozpoczęciem MUSISZ zrobić backup:

```bash
# 1. Sprawdź czy wszystko jest zatwierdzone
git status

# 2. Jeśli są niezatwierdzone zmiany:
git add .
git commit -m "Backup przed refaktoryzacją"

# 3. Utwórz backup branch
git checkout -b backup-$(date +%Y%m%d)
git checkout main

# 4. Utwórz branch do pracy
git checkout -b feature/multi-stage-flow
```

**Teraz masz:**
- ✅ Backup na `backup-YYYYMMDD`
- ✅ Branch roboczy `feature/multi-stage-flow`
- ✅ Możliwość wycofania zmian w każdej chwili

---

### 6. Dostęp do Plików Projektu

#### Sprawdź czy masz te pliki:

```bash
# W terminalu:
ls src/ai/flows/

# Powinieneś zobaczyć:
# - ai-schedule-generation.ts (stary)
# - multi-stage-schedule-generation.ts (nowy - już istnieje!)
```

**Jeśli `multi-stage-schedule-generation.ts` NIE istnieje:**
- To znaczy, że nie został jeszcze utworzony
- Nie martw się - zostanie utworzony w Fazie 1

---

### 7. Znajomość TypeScript/React (Minimalna)

#### Musisz rozumieć:

**Import/Export:**
```typescript
// Import
import { something } from './file';

// Export
export function myFunction() {}
export const myVariable = 123;
```

**Komponenty React:**
```typescript
function MyComponent() {
  return <div>Hello</div>;
}
```

**Hooks (useState, useEffect):**
```typescript
const [value, setValue] = useState(0);

useEffect(() => {
  console.log('Effect runs');
}, [dependency]);
```

**Jeśli NIE rozumiesz powyższego:**
- To OK! Instrukcje będą bardzo szczegółowe
- Będziesz kopiować/wklejać kod
- Wszystko będzie wytłumaczone krok po kroku

---

### 8. Środowisko (Environment Variables)

#### Sprawdź czy masz plik `.env.local`:

```bash
# W terminalu:
ls -la | grep .env
```

**Powinieneś zobaczyć:**
```
.env.local
```

**Jeśli NIE masz:**
```bash
# Utwórz plik:
touch .env.local

# LUB w Windows:
type nul > .env.local
```

---

### 9. Firebase (Opcjonalnie)

**Jeśli używasz Firebase Emulators:**

```bash
# Sprawdź czy są zainstalowane
firebase --version
```

**Jeśli używasz produkcyjnego Firebase:**
- Upewnij się, że masz dostęp do konsoli Firebase
- Masz klucze API skonfigurowane

---

### 10. Final Check - Lista Kontrolna

#### Przed rozpoczęciem upewnij się:

- [ ] Git działa (`git --version`)
- [ ] Node.js działa (`node --version`)
- [ ] npm/pnpm działa
- [ ] Projekt otwarty w VS Code
- [ ] `npm install` wykonane bez błędów
- [ ] `npm run dev` uruchamia aplikację
- [ ] Aplikacja ładuje się w przeglądarce (http://localhost:3000)
- [ ] Zrobiłem backup (`git checkout -b backup-YYYYMMDD`)
- [ ] Utworzyłem branch roboczy (`git checkout -b feature/multi-stage-flow`)
- [ ] Plik `.env.local` istnieje

---

## ⚠️ Rozwiązywanie Problemów

### Problem: `npm install` pokazuje błędy

**Rozwiązanie:**
```bash
# Usuń node_modules i lock file
rm -rf node_modules
rm package-lock.json  # lub pnpm-lock.yaml

# Zainstaluj ponownie
npm install
```

---

### Problem: Port 3000 jest zajęty

**Rozwiązanie:**
```bash
# Windows (PowerShell):
netstat -ano | findstr :3000
taskkill /PID <PID> /F

# Linux/Mac:
lsof -ti:3000 | xargs kill -9
```

---

### Problem: Git nie działa

**Rozwiązanie:**
1. Uruchom ponownie terminal
2. Sprawdź czy Git jest w PATH:
   ```bash
   # Windows:
   echo $env:PATH
   
   # Linux/Mac:
   echo $PATH
   ```
3. Przeinstaluj Git

---

### Problem: TypeScript pokazuje błędy

**Rozwiązanie:**
```bash
# Restart TypeScript server w VS Code
Ctrl+Shift+P → "TypeScript: Restart TS Server"
```

---

## 🎯 Jesteś Gotowy!

**Jeśli wszystkie checklisty są odhaczone ✅, możesz przejść do:**

➡️ **`02-ARCHITECTURE-DIAGRAM.md`** - Zobacz architekturę

**Lub od razu:**

➡️ **`PHASE-1-BACKEND.md`** - Rozpocznij Fazę 1

---

## 📞 Potrzebujesz Pomocy?

**Jeśli masz problem:**
1. Sprawdź sekcję "Rozwiązywanie Problemów" powyżej
2. Zobacz `TROUBLESHOOTING.md`
3. Uruchom `git status` i sprawdź stan

**Jeśli chcesz cofnąć zmiany:**
```bash
git checkout main
git branch -D feature/multi-stage-flow
```

---

*Checklist wykonany? Przejdź do następnego pliku!* ✅

---

*Dokument stworzony: 29 października 2025*
