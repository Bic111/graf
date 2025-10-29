---
type: "always_apply"
---

# Architektura Systemu: LadybirdGraf

## Przegląd Architektury

LadybirdGraf to nowoczesna aplikacja webowa zbudowana w oparciu o architekturę full-stack z wykorzystaniem Next.js. Kluczowe komponenty to:

*   **Frontend (Klient):** Interfejs użytkownika renderowany po stronie klienta i serwera, zbudowany z użyciem React i Next.js (App Router).
*   **Backend (Logika biznesowa):** Realizowany głównie przez Next.js Server Actions, które komunikują się z Firebase i AI.
*   **Baza Danych:** Firestore jako baza danych NoSQL do przechowywania wszystkich danych aplikacji (pracownicy, grafiki, ustawienia, **konfiguracja aplikacji i AI**).
*   **Sztuczna Inteligencja:** Google Genkit jako warstwa orkiestracji dla modelu językowego Gemini, odpowiedzialnego za generowanie i optymalizację grafików.

## Przepływ Danych

Główny przepływ danych w procesie generowania grafiku wygląda następująco:

```mermaid
graph TD
    A[Klient (React/Next.js)] -- 1. Uruchomienie akcji --> B(Server Action);
    B -- 2. Pobranie danych (grafik, konfiguracja) --> C{Firestore};
    C -- 3. Zwrócenie danych --> B;
    B -- 4. Zbudowanie promptu i wywołanie AI --> D[AI Flow (Genkit)];
    D -- 5. Przetwarzanie przez model --> E[Google Gemini];
    E -- 6. Zwrócenie wyniku (JSON) --> D;
    D -- 7. Walidacja i zwrócenie grafiku --> B;
    B -- 8. Zapisanie grafiku w Firestore --> C;
    B -- 9. Zwrócenie stanu do klienta --> A;
    A -- 10. Aktualizacja UI --> A;
```

**Szczegóły przepływu danych:**
W kroku 2, `Server Action` dynamicznie pobiera z Firestore nie tylko dane dotyczące grafiku, ale także całą niezbędną konfigurację, taką jak zasady walidacji (np. odpoczynek dobowy/tygodniowy), limity godzin dla różnych typów etatów, zasady AI (guidelines) oraz klucz API Gemini. Dzięki temu Firestore jest jedynym źródłem prawdy dla wszystkich ustawień aplikacji.

## Kluczowe Ścieżki Kodu

*   **Struktura Aplikacji (Routing):** `src/app/` - Główny katalog z podkatalogami odpowiadającymi za poszczególne strony (np. `/schedule`, `/employees`, `/settings`).
*   **Komponenty UI:**
    *   `src/components/ui/` - Generyczne komponenty z biblioteki `shadcn/ui`.
    *   `src/components/app/` - Komponenty specyficzne dla logiki aplikacji (np. `calendar-view.tsx`).
*   **Logika Biznesowa (Server Actions):** `src/lib/actions.ts` - Miejsce, gdzie zdefiniowane są akcje serwerowe, np. do generowania grafiku.
*   **Typy Danych:** `src/lib/types.ts` - Centralny plik definiujący wszystkie kluczowe interfejsy i typy (np. `Employee`, `Schedule`, `AIInputV2`, `AppSettings`).
*   **Konfiguracja Firebase:** `src/firebase/config.ts` i `src/firebase/provider.tsx` - Inicjalizacja i dostarczanie kontekstu Firebase do aplikacji.
*   **Logika AI (Genkit Flows):** `src/ai/flows/` - Definicje przepływów AI, w tym główny `ai-schedule-generation.ts`, który orkiestruje procesem generowania grafiku.
*   **Walidacja Grafiku:** `src/lib/validation/validator.ts` - Kluczowy plik zawierający logikę sprawdzającą zgodność grafiku z polskim Kodeksem Pracy.

## Wzorce Projektowe i Kluczowe Decyzje

*   **App Router:** Wykorzystanie nowoczesnego routera Next.js do organizacji struktury aplikacji i zarządzania routingiem.
*   **Server Actions:** Użycie Server Actions jako głównego sposobu komunikacji z backendem, co upraszcza architekturę i eliminuje potrzebę tworzenia osobnego API.
*   **Komponenty Kompozycyjne:** Budowanie interfejsu w oparciu o małe, reużywalne komponenty (zgodnie z filozofią `shadcn/ui`).
*   **Centralizacja typów:** Wszystkie typy danych są zdefiniowane w jednym miejscu (`src/lib/types.ts`), co zapewnia spójność i łatwość w zarządzaniu.
*   **Modularność AI:** Logika AI jest odizolowana w dedykowanych "flowach" Genkit, co ułatwia jej testowanie i rozwijanie.
*   **Ochrona przed re-renderami:** Krytyczny wzorzec `useMemoFirebase` jest używany do memoizacji referencji i zapytań Firestore, aby zapobiec nieskończonym pętlom renderowania w React.
*   **Firestore jako Single Source of Truth:** Cała konfiguracja aplikacji, w tym zasady walidacji, limity godzin i ustawienia AI, jest przechowywana w Firestore, co zapewnia spójność i łatwość zarządzania.