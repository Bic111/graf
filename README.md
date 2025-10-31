# LadybirdGraf - AI Work Schedule Manager

Polska aplikacja webowa do zarządzania grafikami pracy z wsparciem AI (Google Genkit).

## 🚀 Quick Start

### Wymagania
- Node.js 18+
- npm lub yarn

### Instalacja
```bash
npm install
```

### Uruchomienie
```bash
npm run dev
```

Aplikacja będzie dostępna na: **http://localhost:9002**

## 📖 Dostępne Komendy

| Komenda | Opis |
|---------|------|
| `npm run dev` | Dev server (localhost:9002) |
| `npm run build` | Produkcyjny build |
| `npm run start` | Uruchom produkcyjną aplikację |
| `npm run lint` | ESLint sprawdzenie |
| `npm run typecheck` | TypeScript sprawdzenie |
| `npm test` | Uruchom testy Jest |
| `npm test:watch` | Testy w trybie watch |
| `npm test:coverage` | Coverage report |

## 🔧 Firebase

Aplikacja domyślnie łączy się z **produkcyjnym Firebase w chmurze**.

### Opcja: Emulatory lokalne

Jeśli chcesz testować lokalnie bez internetu:

1. Zainstaluj Java JDK 21+ (wymagane dla Firebase Emulator Suite)
2. Zmień w `.env.local`:
   ```
   NEXT_PUBLIC_USE_EMULATORS=true
   ```
3. W innym terminalu uruchom:
   ```bash
   firebase emulators:start --import=./emulator-data --export-on-exit
   ```
4. Uruchom dev server:
   ```bash
   npm run dev
   ```

## 🧩 Feature Flags

Ta aplikacja wspiera włączanie/wyłączanie wybranych funkcji za pomocą zmiennych środowiskowych.

### 🆕 Multi-Stage Flow (Zalecane)

**Nowy wieloetapowy proces generowania grafików z real-time progress!**

Steruje wyborem ścieżki generowania grafiku:
- **Nowy flow** (multi-stage) - 5 etapów z progress bar i streaming ✨
- **Legacy flow** - dotychczasowy, jednofazowy (fallback dla stabilności)

**Konfiguracja:**

- Zmienna: `NEXT_PUBLIC_USE_MULTI_STAGE`
- Wartości: 
  - `true` - Nowy multi-stage flow (zalecane) ✅
  - `false` - Legacy flow (domyślnie - bezpieczny fallback)

**Jak włączyć nowy flow:**

1) Dodaj do pliku `.env.local` w katalogu głównym projektu:

```env
NEXT_PUBLIC_USE_MULTI_STAGE=true
```

2) Zapisz i zrestartuj serwer deweloperski.

**W PowerShell (Windows)** możesz tymczasowo ustawić tylko na bieżącą sesję:

```powershell
$env:NEXT_PUBLIC_USE_MULTI_STAGE = "true"; npm run dev
```

**💡 Zalety nowego flow:**
- Real-time progress updates (widzisz co AI robi)
- Lepsza obsługa błędów i retry logic
- Bardziej przejrzysty UX podczas 2-3 min generowania
- Progress bar z 5 etapami: Validation → Generation → Optimization → Review → Finalization

**⚠️ Uwaga:** 
- Po zmianie flagi **zrestartuj dev server** (Next.js musi odczytać nowe env)
- Legacy flow będzie usunięty po walidacji w produkcji (~1 tydzień)

## 📁 Struktura Projektu

```
src/
├── app/           # Next.js strony (App Router)
├── components/    # React komponenty
│   ├── app/       # Komponenty specyficzne dla aplikacji
│   └── ui/        # shadcn/ui komponenty
├── firebase/      # Firebase konfiguracja i hooks
├── lib/           # Utilities, types, akcje
│   ├── actions.ts # Server Actions
│   ├── types.ts   # TypeScript type definitions
│   └── validation/ # Walidacja grafików
├── ai/            # Google Genkit AI flows
└── hooks/         # Custom React hooks
```

## 🎯 Funkcje

- 📅 **Generowanie Grafików AI** - Automatyczne tworzenie grafików zgodnie z Kodeksem Pracy
  - 🔄 **Multi-Stage Flow** - Wieloetapowy proces generowania z real-time progress
  - 📊 **5 Etapów**: Walidacja → Generowanie → Optymalizacja → Przegląd → Finalizacja
  - 🎯 **Streaming Progress** - Na żywo widzisz co AI robi na każdym etapie
  - 🔁 **Auto Retry** - Automatyczne ponawianie z exponential backoff
- ✅ **Walidacja** - Sprawdzenie wymogów prawa pracy (odpoczynek, limity godzin)
- 🔧 **Auto-Fix** - Automatyczne naprawianie prostych konfliktów
- 📊 **Raporty** - Nadgodziny, naruszenia, statystyki
- 💾 **Eksporty** - PDF, CSV
- 🎨 **UI Multi-widokowy** - Kalendarz, timeline, wykresy
- 🎨 **Progress Bar** - Wizualizacja postępu generowania (multi-stage flow)

## 🛠️ Tech Stack

- **Frontend**: Next.js 15.5 + React 18 + TypeScript
- **UI**: shadcn/ui + Tailwind CSS
- **Backend**: Firebase (Firestore, Auth)
- **AI**: Google Genkit + Gemini
- **Forms**: react-hook-form + Zod
- **Testing**: Jest + React Testing Library

## 📝 Języki

Wszystkie UI, komentarze i komunikaty w **języku polskim**.

## 🧪 Testy

```bash
# Wszystkie testy
npm test

# Konkretny test
npm test src/lib/__tests__/actions.test.ts

# Watch mode
npm test:watch

# Coverage
npm test:coverage
```

## 📚 Dokumentacja

- `CLAUDE.md` - Kontekst dla Claude
- `GEMINI.md` - Prompt dla Google Gemini
- `AGENTS.md` - Wytyczne dla agentic AI
- `docs/AUTO_FIX_SPEC.md` - Specyfikacja auto-fix

## 🤝 Wsparcie

Dla pytań lub problemów, sprawdź:
1. `CLAUDE.md` - Architektura i kontekst
2. `docs/` folder - Dokumentacja techniczna
3. Git history - Historia zmian

## 📄 Licencja

Projekt wewnętrzny.
