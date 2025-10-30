# 🧩 Plan naprawy typecheck – `etat`

Cel: Ujednolicić typ `etat` w całej bazie kodu (np. `1 | 0.75 | 0.5 | 0.25` lub spójny string enum), zredukować błędy TS i uprościć walidację.

## Aktualny problem
- Rozbieżności: `etat` używany naprzemiennie jako string ("1", "0.75") i jako liczba (1, 0.75)
- Skutki: błędy TS w funkcjach optymalizacji, konwersji i testach

## Docelowy model
- Preferencja: liczby zmiennoprzecinkowe (union) lub enum stringowy – decyzja po przeglądzie danych
- Kontrakt (jeśli liczby): `type FTE = 1 | 0.75 | 0.5 | 0.25`
- Pola: w typach domenowych: `employee.employmentType?: FTE`

## Zakres (pliki do audytu)
- `src/lib/types.ts` – definicje domenowe
- `src/lib/ai-input-builder.ts` – konwersje wejścia/wyjścia AI
- `src/ai/**` – wykorzystanie `etat` w promptach/heurystykach
- `src/lib/optimizers/**` – obliczenia zależne od FTE
- Testy: `src/**/__tests__/**`

## Kroki migracji
1. Zdefiniuj centralny typ `FTE` + helper konwersji: `toFTE(value: string | number): FTE`
2. Zaktualizuj typy w modelach i funkcjach – minimalne API surface najpierw
3. Dodaj konwersję przy wejściu (z bazy/UI) i przy wyjściu (do AI/serializacji)
4. Napraw miejsca porównań (strict equality vs przybliżenia)
5. Zaktualizuj testy – wykorzystaj helper i typ `FTE`

## Bezpieczeństwo migracji
- Rozbij na PR-y: typy → konwersje → użycia → testy
- Zachowaj backward-compat: akceptuj starsze wartości (string/number), normalizuj na brzegach

## Kryteria akceptacji
- `npm run typecheck` – 0 błędów związanych z `etat`
- Testy przechodzą w optymalizatorach i konwersjach
- Brak zmian behawioralnych w generowaniu grafiku
