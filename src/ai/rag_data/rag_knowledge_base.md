## Krótkie opisy kluczowych danych (dla laika)

- Pracownicy: Imię i nazwisko, Stanowisko (Kierownik/Z-ca/SSK/Kasjer), Status (Aktywny/Na urlopie/Chorobowe), Etat (pełen=1.0 lub 0.75).
- Urlopy/Zwolnienie lekarskie: zakresy dat, kiedy nie można planować pracy.
- Ustawienia zmian: godziny i liczba osób dla Rano/Środek/Popołudniu; wiersze: Default (zwykli), Supervisor (prowadzący), Custom (dodatkowe).
- Reguły walidacji: odpoczynek dobowy/tygodniowy, maks. dziennie/tygodniowo/miesięcznie.
- Zasada nocnych zmian: koniec 00:00–06:00 → następny dzień wolny, praca dopiero pojutrze.
- Cele (per etat): miesięczne cele godzin (1.0→160h, 0.75→120h), kwartalne limity (480h/360h).
- Strategia bilansowania: preferuj najpierw pełen etat, wyrównuj odchylenia.

## Szablony AI (AIInput v2 / AIOutput v2)

### AIInput v2 (wejście dla AI)
- schemaVersion: wersja kontraktu wejścia (np. "2.0.0").
- context: opis miesiąca/roku i realnych świąt (daty ISO).
- employees: lista pracowników z limitem godzin per etat.
- absences: urlopy i chorobowe jako zakresy dat.
- shiftModel: pełny model zmian (z wierszami rows; default/supervisor/custom).
- rules: globalne limity/zasady (odpoczynki, maks. godziny).
- guidelines: krótkie wytyczne biznesowe.
- objectives: cele i strategia bilansowania godzin.

#### Przykładowy AIInput v2 (JSON):
'''json
{
  "schemaVersion": "2.0.0",
  "context": {
    "month": 10,
    "year": 2025,
    "daysInMonth": 31,
    "holidays": ["2025-11-01"]
  },
  "employees": [
    {
      "id": "e1",
      "name": "Jan Kowalski",
      "role": "Kasjer",
      "fte": 1,
      "status": "Aktywny",
      "limits": { "dailyMax": 10, "weeklyMax": 40, "monthlyTarget": 160, "quarterlyMax": 480 }
    },
    {
      "id": "e2",
      "name": "Anna Nowak",
      "role": "SSK",
      "fte": 0.75,
      "status": "Chorobowe",
      "limits": { "dailyMax": 10, "weeklyMax": 30, "monthlyTarget": 120, "quarterlyMax": 360 }
    }
  ],
  "absences": [
    { "employeeId": "e2", "start": "2025-10-12", "end": "2025-10-15", "type": "sick" }
  ],
  "shiftModel": {
    "days": {
      "monday": {
        "rows": [
          {
            "id": "r-default",
            "type": "default",
            "morning": { "start": "08:00", "end": "16:00", "count": 2 },
            "middle":  { "start": "10:00", "end": "18:00", "count": 1 },
            "afternoon": { "start": "12:00", "end": "20:00", "count": 2 }
          },
          {
            "id": "r-supervisor",
            "type": "supervisor",
            "morning": { "start": "08:00", "end": "16:00", "count": 1 },
            "middle":  { "start": "10:00", "end": "18:00", "count": 0 },
            "afternoon": { "start": "12:00", "end": "20:00", "count": 1 }
          }
        ]
      }
    },
    "rules": {
      "restBetweenShiftsHours": 11,
      "weeklyHoursMaxGlobal": 48,
      "dailyHoursMaxGlobal": 10,
      "sundayWorkChecksEnabled": true
    }
  },
  "guidelines": [
    "Nie planuj w czasie urlopu/chorobowego",
    "W godzinach pracy zawsze obecny supervisor"
  ],
  "objectives": {
    "perEmployeeTarget": true,
    "minimizeDeviation": true,
    "balanceStrategy": "prefer_fte_1_first"
  }
}
'''

### AIOutput v2 (wyjście z AI)
- schemaVersion: wersja kontraktu wyjścia.
- schedule: dni 1..N; każda zmiana to lista instancji (po 1 na count i row).
- stats: podsumowanie godzin i wykorzystania per pracownik.
- suggestions/warnings/errors: komunikaty (PL) i ewentualne ostrzeżenia.

#### Przykładowy AIOutput v2 (JSON):
'''json
{
  "schemaVersion": "2.0.0",
  "schedule": {
    "1": {
      "morning": [
        { "rowId": "r-default", "index": 0, "assignedEmployeeId": "e1" },
        { "rowId": "r-supervisor", "index": 0, "requiredRole": "supervisor", "assignedEmployeeId": "e2" }
      ],
      "middle": [],
      "afternoon": []
    }
  },
  "stats": {
    "employees": [
      { "employeeId": "e1", "totalHours": 8, "utilizationPercent": 5.0, "overtimeHours": 0 }
    ]
  },
  "suggestions": ["Rotacja weekendów dla równomiernego obciążenia"],
  "warnings": [],
  "errors": []
}
'''
