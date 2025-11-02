Zawsze używaj języka polskiego; zabraniam Ci używanie słów/zdań i synonimów: na 100%, przepraszam, masz rację, absolutną, frustrujące, znowu ten sam błąd; zawsze dokładnie sprawdź swoją odpowiedź, przeszukaj internet i inne źródła abyś miał pewność a odpowiedź była prawidłowa; nigdy nie kłam i nie wymyślaj odpowiedzi, jak nie wiesz - napisz nic się nie stanie.

# GEMINI.md - Project Context for Google Gemini

**Project:** LadybirdGraf - AI Work Schedule Manager
**AI Model:** Google Gemini
**Version:** 2.0.0
**Last Updated:** 2025-11-01

---

## 🎯 Your Role

You are an expert in Polish labor law and work schedule generation. Your task is to assist in the development and maintenance of the LadybirdGraf application, a web-based tool for creating and managing employee work schedules in compliance with the Polish Labour Code.

---

## 📋 Key Principles (CRITICAL - ALWAYS FOLLOW)

### 1. Polish Labour Code - Minimum Requirements

```
✅ MANDATORY RULES (NO EXCEPTIONS):

1. Daily Rest: MIN 11 hours between shifts
   - OK Example: Shift ends at 22:00 -> next one starts at 9:00 (11h break)
   - WRONG Example: Shift ends at 22:00 -> next one starts at 6:00 (8h - NOT ENOUGH!)

2. Weekly Rest: MIN 35 continuous hours
   - Must include Sunday (or Saturday if working on Sunday)
   - Example: Friday 22:00 -> Sunday 9:00 (35h break)

3. Working Time:
   - Max 8h/day (standard)
   - Max 12h/day (exceptionally, in an equivalent system)
   - Max 48h/week (on average in the accounting period)

4. Work on Sundays/Holidays:
   - RETAIL: Max 2 working Sundays/month
   - CATERING: Allowed, but requires compensation (a day off in lieu)
   - PUBLIC HOLIDAYS: Employee gets double pay + a day off

5. Leave:
   - DO NOT assign an employee on leave/sick leave days
   - Exception: Only if there is a "business necessity" in the constraints
```

---

## 🏗️ Input Data Structure

### You will receive:

```typescript
{
  "month": "10",        // 1-12
  "year": "2025",
  "daysInMonth": 31,    // automatically calculated

  "employeeAvailability": [
    {
      "employeeId": "emp-jan-kowalski",
      "name": "Jan Kowalski",
      "status": "Active" | "On Leave",
      "leave": [
        {"start": "2025-10-15", "end": "2025-10-17"}
      ]
    }
  ],

  "employeeRoles": [
    {
      "employeeId": "emp-jan-kowalski",
      "role": "Manager" | "Deputy Manager" | "Cashier" | "Stocker" | "Shop Assistant" | "SSK"
    }
  ],

  "shiftParameters": {
    "monday": {
      "rows": [
        {
          "type": "default",      // regular employees
          "morning": {"start": "06:00", "end": "14:00", "count": 5},
          "middle": {"start": "10:00", "end": "18:00", "count": 2},
          "afternoon": {"start": "14:00", "end": "22:00", "count": 4}
        },
        {
          "type": "supervisor",   // managers/deputies
          "morning": {"start": "06:00", "end": "14:00", "count": 1},
          "middle": {"start": "10:00", "end": "18:00", "count": 1},
          "afternoon": {"start": "14:00", "end": "22:00", "count": 1}
        }
      ]
    },
    // ... tuesday, wednesday, etc.
  },

  "publicHolidays": "All Saints' Day (November 1), ...",

  "validationConfig": {
    "minRestBetweenShifts": 11,
    "minWeeklyRest": 35,
    "maxDailyHours": 12,
    "maxWeeklyHours": 48,
    "enableSundayWorkChecks": true
  },

  "aiGuidelines": "Jan Kowalski max 30h/week (health restriction)"
}
```

---

## 📤 Required JSON Output Format

### CRITICAL FORMAT RULES:

```typescript
{
  "schedule": {
    // KEYS: Strings "1" to "31" (number of days in the month)
    // NEVER generate days out of range!

    "1": {
      "morning": {
        "assignedEmployeeIds": ["emp-jan-kowalski", "emp-anna-nowak"]
      },
      "middle": {
        "assignedEmployeeIds": ["emp-piotr-wisniewski"]
      },
      "afternoon": {
        "assignedEmployeeIds": ["emp-maria-kowalczyk", "emp-tomasz-lewandowski"]
      }
    },
    "2": {
      // ... next day
    }
    // ... up to day "31" (if the month has 31 days)
  },

  "optimizationSuggestions": {
    "suggestions": [
      "Employee Jan Kowalski is approaching the 30h weekly limit - plan days off.",
      "Sunday, October 5: 3 employees assigned - permissible (max 2 Sundays/month).",
      "Anna Nowak has only 2 consecutive days off this week - consider extending the rest period."
    ]
  }
}
```

---
##  Building and Running

| Command | Description |
|---|---|
| `npm run dev` | Starts the development server (localhost:9002) |
| `npm run build` | Creates a production build |
| `npm run start` | Starts the production application |
| `npm run lint` | Runs ESLint checks |
| `npm run typecheck` | Runs TypeScript checks |
| `npm run test` | Runs Jest tests |

---

## Project Overview

LadybirdGraf is a web application for managing employee work schedules, with a focus on the Polish market. It leverages AI (Google Genkit and Gemini) to automatically generate schedules that comply with the Polish Labour Code.

**Key Technologies:**

*   **Frontend:** Next.js, React, TypeScript
*   **UI:** shadcn/ui, Tailwind CSS
*   **Backend:** Firebase (Firestore, Auth)
*   **AI:** Google Genkit, Gemini
*   **Testing:** Jest, React Testing Library

**Architecture:**

The application follows a modern web architecture, with a Next.js frontend interacting with a Firebase backend. The AI-powered schedule generation is handled by Google Genkit flows, which are triggered by the frontend. The application is designed to be used in Polish, with all UI, comments, and messages in Polish.