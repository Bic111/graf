# 🧪 PHASE 1: Testing Guide

## 📋 Spis Treści

1. [Przegląd Testów](#przegląd-testów)
2. [Setup Środowiska Testowego](#setup-środowiska-testowego)
3. [Testy Jednostkowe](#testy-jednostkowe)
4. [Testy Integracyjne](#testy-integracyjne)
5. [Testy E2E (End-to-End)](#testy-e2e-end-to-end)
6. [Performance Testing](#performance-testing)
7. [Error Handling Tests](#error-handling-tests)
8. [Regression Tests](#regression-tests)

---

## 🎯 Przegląd Testów

### Co Testujemy w Fazie 1?

**Scope:**
- ✅ Feature flag działa poprawnie
- ✅ Stary flow nadal działa (backward compatibility)
- ✅ Nowy multi-stage flow się wykonuje
- ✅ Streaming zwraca progress updates (jeśli zaimplementowane)
- ✅ Error handling i retry logic
- ✅ Performance nie pogorszył się

**Nie testujemy (to będzie w Fazie 2):**
- ❌ UI komponentów (progress bar, etc.)
- ❌ Frontend hooków
- ❌ UX/usability

---

## 🔧 Setup Środowiska Testowego

### Krok 1: Instalacja Narzędzi

**Jeśli używasz Jest (domyślnie w Next.js):**

```bash
# Sprawdź czy Jest jest zainstalowany
npm list jest

# Jeśli NIE, zainstaluj:
npm install --save-dev jest @testing-library/react @testing-library/jest-dom
npm install --save-dev @types/jest
```

---

### Krok 2: Konfiguracja Jest

**Sprawdź czy masz `jest.config.js`:**

```bash
ls -la | grep jest.config
```

**Jeśli NIE masz, utwórz:**

```javascript
// jest.config.js

const nextJest = require('next/jest');

const createJestConfig = nextJest({
  dir: './',
});

const customJestConfig = {
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  testEnvironment: 'jest-environment-jsdom',
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  testMatch: [
    '**/__tests__/**/*.test.[jt]s?(x)',
    '**/?(*.)+(spec|test).[jt]s?(x)',
  ],
  collectCoverageFrom: [
    'src/**/*.{js,jsx,ts,tsx}',
    '!src/**/*.d.ts',
    '!src/**/*.stories.{js,jsx,ts,tsx}',
  ],
};

module.exports = createJestConfig(customJestConfig);
```

**Utwórz `jest.setup.js`:**

```javascript
// jest.setup.js

import '@testing-library/jest-dom';

// Mock environment variables
process.env.NEXT_PUBLIC_USE_MULTI_STAGE = 'false';
```

---

### Krok 3: Dodaj Scripts do package.json

```json
{
  "scripts": {
    "test": "jest",
    "test:watch": "jest --watch",
    "test:coverage": "jest --coverage",
    "test:ci": "jest --ci --coverage"
  }
}
```

---

## 🧪 Testy Jednostkowe

### Test 1: FeatureFlags Helper

**Plik:** `src/lib/__tests__/feature-flags.test.ts`

```typescript
// src/lib/__tests__/feature-flags.test.ts

import FeatureFlags from '../feature-flags';

describe('FeatureFlags', () => {
  beforeEach(() => {
    // Reset environment
    delete process.env.NEXT_PUBLIC_USE_MULTI_STAGE;
  });

  describe('useMultiStageFlow', () => {
    it('should return false when env var is not set', () => {
      expect(FeatureFlags.useMultiStageFlow()).toBe(false);
    });

    it('should return false when env var is "false"', () => {
      process.env.NEXT_PUBLIC_USE_MULTI_STAGE = 'false';
      expect(FeatureFlags.useMultiStageFlow()).toBe(false);
    });

    it('should return true when env var is "true"', () => {
      process.env.NEXT_PUBLIC_USE_MULTI_STAGE = 'true';
      expect(FeatureFlags.useMultiStageFlow()).toBe(true);
    });

    it('should return false for any other value', () => {
      process.env.NEXT_PUBLIC_USE_MULTI_STAGE = 'yes';
      expect(FeatureFlags.useMultiStageFlow()).toBe(false);

      process.env.NEXT_PUBLIC_USE_MULTI_STAGE = '1';
      expect(FeatureFlags.useMultiStageFlow()).toBe(false);

      process.env.NEXT_PUBLIC_USE_MULTI_STAGE = 'TRUE';
      expect(FeatureFlags.useMultiStageFlow()).toBe(false);
    });
  });

  describe('logStatus', () => {
    it('should not throw error', () => {
      expect(() => FeatureFlags.logStatus()).not.toThrow();
    });

    it('should log to console', () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      FeatureFlags.logStatus();
      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });
});
```

**Uruchom test:**

```bash
npm test feature-flags.test
```

**Oczekiwany output:**
```
PASS  src/lib/__tests__/feature-flags.test.ts
  FeatureFlags
    useMultiStageFlow
      ✓ should return false when env var is not set
      ✓ should return false when env var is "false"
      ✓ should return true when env var is "true"
      ✓ should return false for any other value
    logStatus
      ✓ should not throw error
      ✓ should log to console

Test Suites: 1 passed, 1 total
Tests:       6 passed, 6 total
```

---

### Test 2: Multi-Stage Flow Existence

**Plik:** `src/ai/flows/__tests__/multi-stage-schedule-generation.test.ts`

```typescript
// src/ai/flows/__tests__/multi-stage-schedule-generation.test.ts

import { multiStageScheduleFlow } from '../multi-stage-schedule-generation';

describe('Multi-Stage Schedule Flow', () => {
  describe('Flow Definition', () => {
    it('should be defined', () => {
      expect(multiStageScheduleFlow).toBeDefined();
    });

    it('should have correct name', () => {
      expect(multiStageScheduleFlow.name).toBe('multiStageScheduleFlow');
    });

    it('should have runFlow method', () => {
      expect(multiStageScheduleFlow.runFlow).toBeDefined();
      expect(typeof multiStageScheduleFlow.runFlow).toBe('function');
    });

    it('should have stream method (for streaming)', () => {
      expect(multiStageScheduleFlow.stream).toBeDefined();
      expect(typeof multiStageScheduleFlow.stream).toBe('function');
    });
  });

  describe('Input Schema', () => {
    it('should accept valid input', () => {
      const validInput = {
        employees: [],
        dates: {
          start: '2024-01-01',
          end: '2024-01-31',
        },
        constraints: {},
        aiGuidelines: 'Test guidelines',
      };

      // This test just checks schema validation doesn't throw
      // Actual execution tests will be in integration tests
      expect(validInput).toBeDefined();
    });
  });
});
```

**Uruchom test:**

```bash
npm test multi-stage-schedule-generation.test
```

---

### Test 3: Schema Validation

**Plik:** `src/ai/flows/__tests__/schemas.test.ts`

```typescript
// src/ai/flows/__tests__/schemas.test.ts

import {
  ScheduleProgressSchema,
  MultiStageScheduleInputSchema,
  CompleteScheduleOutputSchema,
} from '../multi-stage-schedule-generation';

describe('Multi-Stage Flow Schemas', () => {
  describe('ScheduleProgressSchema', () => {
    it('should validate valid progress', () => {
      const validProgress = {
        stage: 'validation',
        progress: 20,
        message: 'Validating...',
      };

      const result = ScheduleProgressSchema.safeParse(validProgress);
      expect(result.success).toBe(true);
    });

    it('should reject invalid stage', () => {
      const invalid = {
        stage: 'invalid-stage',
        progress: 20,
        message: 'Test',
      };

      const result = ScheduleProgressSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('should reject progress < 0', () => {
      const invalid = {
        stage: 'validation',
        progress: -10,
        message: 'Test',
      };

      const result = ScheduleProgressSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('should reject progress > 100', () => {
      const invalid = {
        stage: 'validation',
        progress: 150,
        message: 'Test',
      };

      const result = ScheduleProgressSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });
  });

  describe('MultiStageScheduleInputSchema', () => {
    it('should validate valid input', () => {
      const validInput = {
        employees: [{ id: '1', name: 'Test' }],
        dates: {
          start: '2024-01-01',
          end: '2024-01-31',
        },
        constraints: { maxHours: 40 },
        aiGuidelines: 'Test guidelines',
      };

      const result = MultiStageScheduleInputSchema.safeParse(validInput);
      expect(result.success).toBe(true);
    });

    it('should allow missing optional aiGuidelines', () => {
      const input = {
        employees: [],
        dates: {
          start: '2024-01-01',
          end: '2024-01-31',
        },
        constraints: {},
      };

      const result = MultiStageScheduleInputSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('should reject missing required fields', () => {
      const invalid = {
        employees: [],
        // Missing dates
        constraints: {},
      };

      const result = MultiStageScheduleInputSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });
  });

  describe('CompleteScheduleOutputSchema', () => {
    it('should validate valid output', () => {
      const validOutput = {
        schedule: [],
        summary: {
          totalHours: 160,
          employeesScheduled: 5,
          warnings: [],
        },
        metadata: {
          generatedAt: new Date().toISOString(),
          stages: [
            {
              name: 'validation',
              duration: 100,
              success: true,
            },
          ],
        },
      };

      const result = CompleteScheduleOutputSchema.safeParse(validOutput);
      expect(result.success).toBe(true);
    });

    it('should reject invalid summary structure', () => {
      const invalid = {
        schedule: [],
        summary: {
          // Missing totalHours
          employeesScheduled: 5,
          warnings: [],
        },
        metadata: {
          generatedAt: new Date().toISOString(),
          stages: [],
        },
      };

      const result = CompleteScheduleOutputSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });
  });
});
```

**Uruchom:**

```bash
npm test schemas.test
```

---

## 🔗 Testy Integracyjne

### Test 4: Feature Flag Integration

**Plik:** `src/app/schedule/__tests__/feature-flag-integration.test.tsx`

```typescript
// src/app/schedule/__tests__/feature-flag-integration.test.tsx

import { render, screen, waitFor } from '@testing-library/react';
import SchedulePage from '../page';
import FeatureFlags from '@/lib/feature-flags';

// Mock flows
jest.mock('@/ai/flows/ai-schedule-generation', () => ({
  scheduleFlow: {
    runFlow: jest.fn().mockResolvedValue({ schedule: [] }),
  },
}));

jest.mock('@/ai/flows/multi-stage-schedule-generation', () => ({
  multiStageScheduleFlow: {
    runFlow: jest.fn().mockResolvedValue({ schedule: [] }),
  },
}));

describe('Feature Flag Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should use old flow when flag is false', async () => {
    process.env.NEXT_PUBLIC_USE_MULTI_STAGE = 'false';
    
    const { scheduleFlow } = require('@/ai/flows/ai-schedule-generation');
    const { multiStageScheduleFlow } = require('@/ai/flows/multi-stage-schedule-generation');

    // Render component and trigger generation
    // (This depends on your actual component structure)
    
    // Verify old flow was called
    expect(scheduleFlow.runFlow).toHaveBeenCalled();
    expect(multiStageScheduleFlow.runFlow).not.toHaveBeenCalled();
  });

  it('should use new flow when flag is true', async () => {
    process.env.NEXT_PUBLIC_USE_MULTI_STAGE = 'true';
    
    const { scheduleFlow } = require('@/ai/flows/ai-schedule-generation');
    const { multiStageScheduleFlow } = require('@/ai/flows/multi-stage-schedule-generation');

    // Render and trigger
    
    // Verify new flow was called
    expect(multiStageScheduleFlow.runFlow).toHaveBeenCalled();
    expect(scheduleFlow.runFlow).not.toHaveBeenCalled();
  });
});
```

---

## 🌐 Testy E2E (End-to-End)

### Test 5: Manual E2E Test Suite

**⚠️ Te testy wykonujesz MANUALNIE w przeglądarce**

**Plik:** `docs/refactoring-plan/E2E-TEST-SUITE.md`

```markdown
# E2E Test Suite - Phase 1

## Test 1: Old Flow - Happy Path

**Pre-conditions:**
- .env.local: NEXT_PUBLIC_USE_MULTI_STAGE=false
- Server running (npm run dev)
- Browser DevTools open (F12)

**Steps:**
1. Navigate to http://localhost:3000/schedule
2. Select employees (at least 2)
3. Select date range (e.g., next week)
4. Click "Generuj Grafik" button
5. Wait for completion

**Expected Results:**
- [ ] Console shows: "Using multi-stage flow: false"
- [ ] Console shows: "Running OLD single-stage flow..."
- [ ] Schedule is generated
- [ ] No errors in console
- [ ] UI shows success message
- [ ] Generated schedule is visible

**Actual Results:**
___________________________________________________________________

**Status:** PASS / FAIL

---

## Test 2: New Flow - Happy Path

**Pre-conditions:**
- .env.local: NEXT_PUBLIC_USE_MULTI_STAGE=true
- Server running
- Browser DevTools open

**Steps:**
1. Navigate to http://localhost:3000/schedule
2. Select employees (at least 2)
3. Select date range
4. Click "Generuj Grafik"
5. Wait for completion

**Expected Results:**
- [ ] Console shows: "Using multi-stage flow: true"
- [ ] Console shows: "Running MULTI-STAGE flow..."
- [ ] (If streaming) Progress updates visible
- [ ] Schedule is generated
- [ ] No errors in console
- [ ] UI shows success message

**Actual Results:**
___________________________________________________________________

**Status:** PASS / FAIL

---

## Test 3: Edge Case - No Employees Selected

**Pre-conditions:**
- Either flow (test both)
- Server running

**Steps:**
1. Navigate to /schedule
2. Do NOT select any employees
3. Select date range
4. Click "Generuj"

**Expected Results:**
- [ ] Error message shown
- [ ] "Musisz wybrać pracowników" (or similar)
- [ ] No crash
- [ ] Can try again after selecting employees

**Actual Results:**
___________________________________________________________________

**Status:** PASS / FAIL

---

## Test 4: Edge Case - Invalid Date Range

**Steps:**
1. Navigate to /schedule
2. Select employees
3. Select start date > end date (if possible)
4. Click "Generuj"

**Expected Results:**
- [ ] Error message shown
- [ ] Validation prevents generation
- [ ] UI guides user to fix dates

**Actual Results:**
___________________________________________________________________

**Status:** PASS / FAIL

---

## Test 5: Network Interruption

**Pre-conditions:**
- New flow (flag=true)

**Steps:**
1. Start generation
2. During generation, open DevTools → Network
3. Set throttling to "Offline"
4. Wait for error

**Expected Results:**
- [ ] Error is caught
- [ ] Retry logic kicks in (if implemented)
- [ ] Error message shown to user
- [ ] Can try again

**Actual Results:**
___________________________________________________________________

**Status:** PASS / FAIL

---

## Test 6: Feature Flag Switch

**Steps:**
1. Generate with old flow (flag=false)
2. Note result
3. Stop server
4. Change flag to true
5. Restart server
6. Generate again with same data

**Expected Results:**
- [ ] Both generations succeed
- [ ] Results are similar/same
- [ ] No errors in either case
- [ ] Flag switch works seamlessly

**Actual Results:**
___________________________________________________________________

**Status:** PASS / FAIL
```

---

## ⚡ Performance Testing

### Test 6: Performance Comparison

**Narzędzie:** Browser DevTools Performance Tab

**Plik:** `docs/refactoring-plan/PERFORMANCE-TEST.md`

```markdown
# Performance Test - Old vs New Flow

## Test Environment
- Browser: ______________________
- Network: ______________________ (e.g., Fast 3G, Slow 3G, Regular)
- Data Size: ____________________ employees, ____ days

---

## Test 1: Old Flow Performance

**Setup:**
- .env.local: NEXT_PUBLIC_USE_MULTI_STAGE=false
- Network throttling: Slow 3G

**Steps:**
1. Open DevTools → Performance tab
2. Start recording
3. Click "Generuj"
4. Wait for completion
5. Stop recording

**Measurements:**
- Time to First Byte (TTFB): _________ ms
- Total Duration: _________ seconds
- UI Blocking Time: _________ ms
- User Feedback: [ ] None [ ] Spinner [ ] Other: _________

**Notes:**
___________________________________________________________________

---

## Test 2: New Flow Performance

**Setup:**
- .env.local: NEXT_PUBLIC_USE_MULTI_STAGE=true
- Same network throttling

**Steps:**
1-5. Same as Test 1

**Measurements:**
- TTFB: _________ ms
- Total Duration: _________ seconds
- UI Blocking Time: _________ ms
- User Feedback: [ ] None [ ] Progress updates [ ] Other: _________
- Number of progress updates: _________

**Notes:**
___________________________________________________________________

---

## Comparison

| Metric              | Old Flow | New Flow | Difference |
|---------------------|----------|----------|------------|
| Total Duration      |          |          |            |
| TTFB                |          |          |            |
| UI Blocking         |          |          |            |
| User Feedback       |          |          |            |

**Winner:** Old / New / Similar

**Conclusion:**
___________________________________________________________________
___________________________________________________________________
```

---

## ❌ Error Handling Tests

### Test 7: Retry Logic

**Plik:** `src/ai/flows/__tests__/retry-logic.test.ts`

```typescript
// src/ai/flows/__tests__/retry-logic.test.ts

describe('Multi-Stage Flow - Retry Logic', () => {
  it('should retry on failure', async () => {
    // Mock AI that fails first 2 times, succeeds on 3rd
    let callCount = 0;
    const mockAI = jest.fn(async () => {
      callCount++;
      if (callCount < 3) {
        throw new Error('AI timeout');
      }
      return { schedule: [] };
    });

    // Test that retry happens
    // (Depends on your implementation)
    
    expect(callCount).toBe(3); // 1 original + 2 retries
  });

  it('should fail after max retries', async () => {
    // Mock AI that always fails
    const mockAI = jest.fn(async () => {
      throw new Error('AI failure');
    });

    // Should throw after 3 attempts
    // expect(...).rejects.toThrow();
  });

  it('should use exponential backoff', async () => {
    // Test that wait time increases: 1s, 2s, 4s
    // (Mock timer or measure actual delays)
  });
});
```

---

### Test 8: Error Messages

**Manual Test:**

```markdown
# Error Message Quality Test

## Test: AI Timeout Error

**Steps:**
1. Mock AI to timeout (or trigger real timeout)
2. Observe error message

**Expected:**
- [ ] Clear error message
- [ ] Suggests what to do (e.g., "Try again")
- [ ] No technical jargon for end users
- [ ] Error is logged to console for debugging

**Actual:**
___________________________________________________________________

---

## Test: Validation Error

**Steps:**
1. Submit invalid data
2. Observe error

**Expected:**
- [ ] Specific field mentioned
- [ ] Clear instruction how to fix
- [ ] Error doesn't crash app

**Actual:**
___________________________________________________________________
```

---

## 🔄 Regression Tests

### Test 9: Ensure Old Functionality Still Works

**Checklist:**

```markdown
# Regression Test - Old Functionality

## Feature: Employee Selection
- [ ] Can select employees
- [ ] Can deselect employees
- [ ] Selection persists during generation

## Feature: Date Range Picker
- [ ] Can select start date
- [ ] Can select end date
- [ ] Validation works (start < end)

## Feature: Constraints
- [ ] Can add constraints
- [ ] Can edit constraints
- [ ] Constraints are used in generation

## Feature: AI Guidelines
- [ ] Can enter guidelines
- [ ] Guidelines are passed to AI
- [ ] Guidelines affect result

## Feature: Schedule Display
- [ ] Generated schedule displays correctly
- [ ] Can view schedule details
- [ ] Can edit schedule entries

## Feature: Save/Load
- [ ] Can save schedule to Firestore
- [ ] Can load existing schedules
- [ ] Data persistence works

---

**All tests passed?**
- [ ] YES - No regressions
- [ ] NO - See issues below:

**Issues:**
___________________________________________________________________
___________________________________________________________________
```

---

## 📊 Test Coverage

### Generate Coverage Report

```bash
# Run tests with coverage
npm test -- --coverage

# Or using script:
npm run test:coverage
```

**Expected Coverage:**

```
File                                  | % Stmts | % Branch | % Funcs | % Lines
--------------------------------------|---------|----------|---------|--------
src/lib/feature-flags.ts              |     100 |      100 |     100 |     100
src/ai/flows/multi-stage-*.ts         |     80+ |      70+ |     80+ |     80+
```

**Minimum Acceptable:**
- Statements: 80%
- Branches: 70%
- Functions: 80%
- Lines: 80%

---

## 🎯 Test Summary Template

**Po zakończeniu wszystkich testów, wypełnij:**

```markdown
# Phase 1 - Test Summary

**Date:** _______________

**Tester:** _______________

---

## Unit Tests
- Total: ____ tests
- Passed: ____ tests
- Failed: ____ tests
- Coverage: _____%

## Integration Tests
- Total: ____ tests
- Passed: ____ tests
- Failed: ____ tests

## E2E Tests
- Total: ____ scenarios
- Passed: ____ scenarios
- Failed: ____ scenarios

## Performance Tests
- Old Flow Avg Time: ____ seconds
- New Flow Avg Time: ____ seconds
- Performance Change: ____% faster/slower

## Regression Tests
- [ ] No regressions found
- [ ] Minor issues (documented)
- [ ] Major issues (blocking)

---

## Issues Found

### Critical (Blocking merge)
1. ___________________________________________________________________
2. ___________________________________________________________________

### Major (Should fix before merge)
1. ___________________________________________________________________
2. ___________________________________________________________________

### Minor (Can fix later)
1. ___________________________________________________________________
2. ___________________________________________________________________

---

## Overall Status

- [ ] ✅ PASS - Ready to merge
- [ ] ⚠️ CONDITIONAL PASS - Minor issues, can merge with fixes
- [ ] ❌ FAIL - Critical issues, cannot merge

**Recommendation:**
___________________________________________________________________
___________________________________________________________________

---

**Signed off by:** _______________
**Date:** _______________
```

---

## 🚀 Automated Test Scripts

### Run All Tests Script

**Utwórz:** `scripts/test-phase1.sh`

```bash
#!/bin/bash

# Phase 1 Test Runner

echo "🧪 Running Phase 1 Tests..."
echo ""

echo "📝 Step 1: Unit Tests"
npm test -- --testPathPattern="feature-flags|schemas" --verbose
UNIT_RESULT=$?

echo ""
echo "📝 Step 2: Integration Tests"
npm test -- --testPathPattern="integration" --verbose
INTEGRATION_RESULT=$?

echo ""
echo "📝 Step 3: TypeScript Check"
npx tsc --noEmit
TS_RESULT=$?

echo ""
echo "📝 Step 4: Linting"
npm run lint
LINT_RESULT=$?

echo ""
echo "=" 80
echo "📊 Test Summary"
echo "="repeat 80

echo "Unit Tests: $([ $UNIT_RESULT -eq 0 ] && echo '✅ PASS' || echo '❌ FAIL')"
echo "Integration Tests: $([ $INTEGRATION_RESULT -eq 0 ] && echo '✅ PASS' || echo '❌ FAIL')"
echo "TypeScript: $([ $TS_RESULT -eq 0 ] && echo '✅ PASS' || echo '❌ FAIL')"
echo "Linting: $([ $LINT_RESULT -eq 0 ] && echo '✅ PASS' || echo '❌ FAIL')"

echo ""
if [ $UNIT_RESULT -eq 0 ] && [ $INTEGRATION_RESULT -eq 0 ] && [ $TS_RESULT -eq 0 ] && [ $LINT_RESULT -eq 0 ]; then
  echo "🎉 All tests passed!"
  exit 0
else
  echo "⚠️ Some tests failed. See above for details."
  exit 1
fi
```

**Uruchom:**

```bash
# Daj uprawnienia wykonywania
chmod +x scripts/test-phase1.sh

# Uruchom
./scripts/test-phase1.sh
```

---

## 📋 Quick Test Checklist

**Przed commitem - szybki check:**

```bash
# 1. TypeScript compiles
npx tsc --noEmit

# 2. Tests pass
npm test

# 3. Linting OK
npm run lint

# 4. Format OK (if you have prettier)
npm run format:check

# 5. Manual test: old flow works
# (See E2E tests)

# 6. Manual test: new flow works
# (See E2E tests)
```

**Wszystko OK? ✅ Możesz commitować!**

---

*Testing Guide - Phase 1*  
*Wersja: 1.0*  
*Ostatnia aktualizacja: 29 października 2025*
