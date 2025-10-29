---
type: "always_apply"
---

# Stos Technologiczny: LadybirdGraf

## Frontend

*   **Framework:** Next.js (App Router)
*   **Język:** TypeScript
*   **UI:** React, shadcn/ui, Tailwind CSS
*   **Zarządzanie stanem:** React Hooks, `useActionState` dla Server Actions
*   **Formularze:** React Hook Form z resolverem Zod
*   **Wykresy i wizualizacje:** Recharts
*   **Narzędzia dodatkowe:**
    *   `date-fns` do operacji na datach
    *   `html2canvas` i `jspdf` do generowania eksportów

## Backend i Baza Danych

*   **Platforma:** Firebase
*   **Usługi:**
    *   **Firestore:** Główna baza danych NoSQL, **stanowiąca jedyne źródło prawdy dla wszystkich danych konfiguracyjnych aplikacji i AI.**
    *   **Firebase Authentication:** Uwierzytelnianie użytkowników
*   **SDK:** `firebase` (modularny Web SDK v9+)

## Sztuczna Inteligencja (AI)

*   **Orkiestracja:** Google Genkit
*   **Model językowy:** Google Gemini (specyficznie `gemini-2.5-pro`)
*   **Biblioteki:** `@genkit-ai/google-genai`, `@genkit-ai/next`

## Narzędzia i Środowisko Deweloperskie

*   **Manager pakietów:** npm
*   **Build tool:** Next.js (z Turbopack w trybie deweloperskim)
*   **Linter:** ESLint
*   **Sprawdzanie typów:** TypeScript (`tsc --noEmit`)
*   **Testowanie:**
    *   **Framework:** Jest
    *   **Biblioteki:** React Testing Library, `@testing-library/jest-dom`
*   **Kontrola wersji:** Git

## Konfiguracja i Uruchomienie

*   **Tryb deweloperski:** `npm run dev` (uruchamia aplikację na `http://localhost:9002`)
*   **Build produkcyjny:** `npm run build`
*   **Emulatory Firebase:** Opcjonalne, uruchamiane przez `npm run emulators`. Wymaga Javy i ustawienia zmiennej `NEXT_PUBLIC_USE_EMULATORS=true` w pliku `.env.local`.
*   **Serwer AI (Genkit):** Uruchamiany osobno za pomocą `npm run genkit:dev`.