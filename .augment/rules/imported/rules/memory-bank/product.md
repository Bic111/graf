---
type: "always_apply"
---

# Opis Produktu: LadybirdGraf

## Dlaczego ten projekt istnieje?

Projekt LadybirdGraf powstał, aby rozwiązać złożony i czasochłonny problem ręcznego tworzenia grafików pracy w środowisku, które musi być zgodne z polskim Kodeksem Pracy. Ręczne planowanie jest podatne na błędy, prowadzi do naruszeń przepisów i nieefektywnego wykorzystania zasobów ludzkich. Celem jest zautomatyzowanie tego procesu, zapewniając zgodność z prawem, optymalizację obsady i oszczędność czasu dla menedżerów.

## Jakie problemy rozwiązuje?

1.  **Złożoność przepisów prawa pracy:** Automatycznie pilnuje zasad takich jak 11-godzinny odpoczynek dobowy, 35-godzinny odpoczynek tygodniowy, limity godzinowe dla różnych typów etatów oraz ograniczenia pracy w niedziele i święta.
2.  **Czasochłonność:** Redukuje czas potrzebny na stworzenie grafiku z wielu godzin do kilku minut.
3.  **Błędy ludzkie:** Minimalizuje ryzyko kosztownych pomyłek i naruszeń, które mogą wynikać z ręcznego planowania.
4.  **Optymalizacja obsady:** Inteligentnie dopasowuje pracowników do zapotrzebowania na zmiany, uwzględniając ich umiejętności, dostępność i etat.
5.  **Brak przejrzystości:** Dostarcza czytelne raporty i statystyki dotyczące czasu pracy, nadgodzin i wykorzystania etatów.

## Jak to powinno działać?

Użytkownik (menedżer) definiuje parametry, takie jak:
*   Dane pracowników (etat, rola, umiejętności).
*   Zapotrzebowanie na obsadę w poszczególnych dniach i zmianach.
*   Urlopy i inne nieobecności.
*   Dni świąteczne.
Wszystkie te parametry, w tym zasady walidacji, limity godzin i zasady AI, są konfigurowane w panelu ustawień aplikacji (`/settings`) i trwale przechowywane w Firestore.

Następnie, jednym kliknięciem, system oparty na AI (Google Gemini) generuje kompletny, zwalidowany i zoptymalizowany grafik pracy. Aplikacja prezentuje go w kilku widokach (kalendarz, lista, oś czasu) i pozwala na ręczne modyfikacje. Wszelkie zmiany są natychmiast walidowane, a system ostrzega o potencjalnych konfliktach. AI może również sugerować optymalizacje i automatycznie naprawiać proste błędy.

## Główne cele User Experience (UX)

*   **Prostota i intuicyjność:** Interfejs ma być czysty i łatwy w obsłudze, nawet dla użytkowników nietechnicznych.
*   **Szybkość:** Generowanie grafiku i walidacja zmian powinny odbywać się niemal natychmiast.
*   **Wizualna przejrzystość:** Grafiki i raporty muszą być czytelne i łatwe do zrozumienia na pierwszy rzut oka.
*   **Zaufanie:** Użytkownik musi mieć pewność, że wygenerowany grafik jest w 100% zgodny z prawem i wprowadzonymi danymi.
*   **Elastyczność:** System powinien pozwalać na łatwe wprowadzanie ręcznych korekt, jednocześnie chroniąc przed błędami.