# Import starych grafików Excel do RAG

Ten dokument opisuje jak zaimportować stare grafiki z plików Excel do bazy wiedzy RAG, aby AI używał ich jako wzorców przy generowaniu nowych grafików.

## 📋 Przegląd narzędzi

System zawiera 3 narzędzia do importu:

1. **CLI Script** - import z terminala
2. **Web UI** - interfejs graficzny uploadu
3. **API Endpoint** - backend do przetwarzania

## 🚀 Szybki start

### Krok 1: Instalacja zależności

```bash
npm install xlsx
```

### Krok 2: Przygotuj plik Excel

Upewnij się że twój plik Excel ma odpowiedni format:

| Date | Morning | Morning_Time | Middle | Middle_Time | Afternoon | Afternoon_Time | Evening | Evening_Time |
|------|---------|--------------|--------|-------------|-----------|----------------|---------|--------------|
| 1    | Jan Kowalski,Anna Nowak | 06:00-14:00 | Piotr Wiśniewski | 10:00-18:00 | | | | |
| 2    | Ewa Nowak | 06:00-14:00 | Jan Kowalski | 10:00-18:00 | Piotr Wiśniewski | 14:00-22:00 | Tomasz Kowalski | 22:00-02:00 |
| 3    | Anna Nowak | 06:00-14:00 | | | | | Ewa Nowak | 22:00-02:00 |

**Wymagane kolumny:**
- `Date` - numer dnia (1-31) 🔴 ** wymagana**
- `Morning` - pracownicy na zmianie porannej (przecinek separator) 🔴 ** wymagana**
- **Opcjonalne kolumny godzin:** `Morning_Time`, `Middle_Time`, `Afternoon_Time`, `Evening_Time`
- **Opcjonalne zmiany:** `Middle`, `Evening` (jeśli brak, traktowane jako puste)
- **Format nazw plików:** `.xlsx`, `.xls`, `.csv` z Google Sheets, Apple Numbers, LibreOffice

**⚠️ Walidacja:**
- **BŁĄD:** Brak nagłówków `Date` lub `Morning` w pierwszym wierszu
- **BŁĄD:** Plik nie ma formatu obsługiwanego przez silnik Excel
- **OK:** Brak danych w kolumnach zmian (niepełne archiwum)
- **OK:** Brak godzin w kolumnach `_Time` (system użyje domyślnych)

**📋 Pełny format grafiku w systemie:**
System LadybirdGraf wyświetla 4 typy zmian z kodowaniem kolorów:
- **Rano (Yellow):** `morning` - 06:00-14:00 (8 godzin)
- **Środek (Sky):** `middle` - typowo 10:00-18:00 (8 godzin) 
- **Popołudniu (Purple):** `afternoon` - 14:00-22:00 (8 godzin)
- **Wieczór (Night):** `evening` - 22:00-02:00 (4 godziny)

**👥 Dodatkowe dane wyświetlane:**
- **Row ID:** Wiersz zmiany (dla różnych typów umów/pracowników)
- **Index:** Pozycja pracownika w zmianie (przy wielokrotnych przypisaniach)
- **Prowadzący zmianę:** Kierownik, Z-ca kierownika, SSK (zielony znacznik)
- **Błędy walidacji:** Czerwone oznaczenia przy naruszeniach Kodeksu Pracy

**🔧 Elastyczność danych:**
- **Brak danych w kolumnie = 0 przypisań** - nie jest traktowany jako błąd
- **Brakujące godziny** - system używa domyślnych godzin dla danego typu zmiany
- **Różny format nazwisk** - system automatycznie formatuje: "Kowalski Jan", "Anna Nowak" → "Jan Kowalski"

### Krok 3: Importuj grafiki

#### Opcja A: Web UI (zalecane)

1. Przejdź na: `http://localhost:9002/admin/rag-import`
2. Wybierz plik Excel
3. Kliknij "Importuj grafik"
4. Poczekaj na potwierdzenie

#### Opcja B: CLI - pojedynczy plik

```bash
node scripts/import-excel-schedules-to-rag.js grafik-10-2024.xlsx
```

#### Opcja C: CLI - batch import

```bash
# Importuj wszystkie pliki Excel z folderu
node scripts/import-excel-schedules-to-rag.js ./old-schedules/
```

### Krok 4: Zindeksuj w Genkit

1. Uruchom Genkit dev server:
```bash
npm run genkit:dev
```

2. Otwórz Genkit UI: `http://localhost:4000`

3. Idź do sekcji "Index"

4. Uruchom flow `indexRagDocuments`

5. Sprawdź czy dokumenty zostały zindeksowane

## 🔧 Techniczne szczegóły

### Proces konwersji

```
Excel → JSON → Schedule Format → RAG Text → rag_data.json
```

1. **Excel parsing** - xlsx biblioteka konwertuje kolumny na JSON
2. **Format conversion** - dane konwertowane są do struktury aplikacji
3. **RAG text generation** - formatowanie dla embedding vectorów
4. **File update** - dodanie do istniejącego `rag_data.json`

### Struktura wyjściowa

Każdy importowany grafik staje się dokumentem RAG:

```json
{
  "id": "schedule-10-2024",
  "content": "Grafik dla miesiąca 10/2024:\n\nDzień 1: poranna[06:00-14:00] Kowalski Jan, Nowak Anna | popołudniowa[14:00-22:00] Wiśniewski Piotr | wieczorowa[22:00-02:00] \nDzień 2: poranna[06:00-14:00] Nowak Ewa | popołudniowa[14:00-22:00] Kowalski Jan, Wiśniewski Piotr | wieczorowa[22:00-02:00] Kowalski Tomasz...",
  "metadata": {
    "source": "import-grafik-10-2024.xlsx",
    "month": 10,
    "year": 2024,
    "employeeCount": 31,
    "importedAt": "2024-10-03T...",
    "importType": "excel",
    "shiftPattern": {
      "morning": "06:00-14:00",
      "afternoon": "14:00-22:00", 
      "evening": "22:00-02:00"
    }
  }
}
```

## 📁 Lokalizacje plików

- **CLI Script:** `scripts/import-excel-schedules-to-rag.js`
- **Web UI:** `src/app/admin/rag-import/page.tsx`
- **API:** `src/app/api/admin/import-rag/route.ts`
- **RAG data:** `src/ai/rag_data/rag_data.json`

## 🎯 Korzyści importu

1. **Lepsza jakość generowania** - AI uczy się z Twoich historycznych grafików
2. **Kontekst biznesowy** - zachowanie specyficznych patternów i zmian
3. **Wzorce przypisań** - AI używa sprawdzonych kombinacji pracowników
4. **Szybkość** - już podczas pierwszego generowania ma dostęp do wiedzy

## 🔍 Rozwiązywanie problemów

### Błąd: "Brakujące kolumny"

**Uzasadnienie:** Twój Excel nie ma wymaganych kolumn.

**Rozwiązanie:** Dodaj kolumny o nazwach: `Date`, `Morning`, `Middle`, `Afternoon`, `Evening` (kolumny `_Time` opcjonalne)

### Błąd: "Nie można ustanowić miesiąca/roku"

**Uzasadnienie:** Nazwa pliku nie ma formatu MM-RRRR.xlsx

**Rozwiązanie:** Zmień nazwę pliku na np. `10-2024.xlsx`

### Błąd: "Plik Excel jest pusty"

**Uzasadnienie:** Plik nie ma danych lub złe formatowanie

**Rozwiązanie:** Upewnij się że pierwsza linia ma nagłówki i są dane w wierszach

### Konflikt dokumentów

Jeśli importujesz grafik o tym samym miesiącu/roku, istniejący dokument będzie nadpisany.

## 📚 Przykłady

### Przykład 1: Poprawny format pliku Excel

```excel
Date,Morning,Morning_Time,Middle,Middle_Time,Afternoon,Afternoon_Time,Evening,Evening_Time
1,Kowalski Jan,06:00-14:00,Nowak Anna,10:00-18:00,,,
2,Nowak Ewa,06:00-14:00,Kowalski Jan,10:00-18:00,Wiśniewski Piotr,14:00-22:00,Kowalski Tomasz,22:00-02:00
3,Nowak Anna,06:00-14:00,,,,,,Wiśniewski Ewa,22:00-02:00
4,Wiśniewski Piotr,06:00-14:00,Kowalski Jan,10:00-18:00,,,Novak Jana,22:00-02:00
5,Kowalski Tomasz,06:00-14:00,Kowalska Anna,10:00-18:00,,,
...
31,Wiśniewski Piotr,06:00-14:00,Tomasz Adam,10:00-18:00,,,
```

**Przykład 2: Realistyczne dane dla sklepu spożywczego**

```excel
Date,Morning,Morning_Time,Middle,Middle_Time,Afternoon,Afternoon_Time,Evening,Evening_Time
1,Kowalski Jan,06:00-14:00,Nowak Anna,10:00-18:00,Wiśniewski Piotr,14:00-22:00,Kowalski Tomasz,22:00-02:00
2,Nowak Ewa,06:00-14:00,Kowalski Jan,10:00-18:00,Kowalska Anna,14:00-22:00,Kowalski Tomasz,22:00-02:00
3,Kowalska Anna,06:00-14:00,Wiśniewski Piotr,10:00-18:00,Nowak Ewa,14:00-22:00,Wiśniewski Ewa,22:00-02:00
4,Wiśniewski Piotr,06:00-14:00,Kowalski Jan,10:00-18:00,Kowalski Tomasz,14:00-22:00,Kowalski Adam,22:00-02:00
5,Kowalski Tomasz,06:00-14:00,Nowak Anna,10:00-18:00,Kowalska Anna,14:00-22:00,Wiśniewski Piotr,22:00-02:00
6,Nowak Anna,06:00-14:00,Kowalski Jan,10:00-18:00,Wiśniewski Ewa,14:00-22:00,Kowalski Tomasz,22:00-02:00
7,Kowalski Jan,06:00-14:00,Wiśniewski Piotr,10:00-18:00,Kowalski Adam,14:00-22:00,Nowak Ewa,22:00-02:00
```

**Przykład 3: Niepełne archiwum (brak danych = OK)**

```excel
Date,Morning,Morning_Time,Middle,Middle_Time,Afternoon,Afternoon_Time,Evening,Evening_Time
1,Kowalski Jan,06:00-14:00,,,,,,  # tylko rano
2,,,,,,,,  # dzien wolny
3,Nowak Anna,06:00-14:00,Wiśniewski Piotr,10:00-18:00,,  # brak godzin下午
4,,,,,,,
5,Kowalski Tomasz,06:00-14:00,,,Nowak Anna,,  # brak godziny
...
```

### Przykład 4: Nazwy plików

✅ **Poprawne:**
- `01-2023.xlsx`
- `12-2024.xlsx`
- `old-schedules/06-2023.xlsx`

❌ **Niepoprawne:**
- `grafik.xlsx`
- `january.xlsx`
- `2024_01.xlsx`

### Przykład 5: CLI output

```bash
$ node scripts/import-excel-schedules-to-rag.js 10-2024.xlsx
📁 Importowanie grafiku z: 10-2024.xlsx
📊 Wczytano 31 wierszy z Excel
✅ Grafik 10/2024 dodany do RAG
📝 Liczba dokumentów RAG: 12
```

## 🔄 Proces po imporcie

1. **Import** - grafiki dodane do `rag_data.json`
2. **Indexowanie** - Genkit konwertuje na vector embeddings
3. **Wyszukiwanie** - RAG znajduje podobne grafiki przy generowaniu
4. **Kontekst** - AI używa znalezionych wzorców

## 📈 Monitorowanie

Sprawdzaj status importu:

- **Web UI** - pokazuje status i liczbę zaimportowanych grafików
- **Genkit UI** - pokazuje liczbę zindeksowanych dokumentów
- **Logi** - CLI wypisuje szczegóły importu

## 🔮 Przyszłe ulepszenia

- [ ] Import z CSV
- [ ] Walidacja poprawności nazw pracowników
- [ ] Preview grafiku przed importem
- [ ] Mass import z przeciągnięciem plików
- [ ] Automatyczne backupowanie starej bazy RAG

---

**Gotowe do użycia! Importuj swoje stare grafiki i pozwól AI uczyć się z Twojej historii.** 🎉
