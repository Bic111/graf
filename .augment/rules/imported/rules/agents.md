---
type: "always_apply"
---

# LadybirdGraf Agent Guidelines

## Build/Test Commands
- `npm run dev` - Next.js dev server on localhost:9002
- `npm run build` - Production build
- `npm run typecheck` - TypeScript type checking
- `npm run lint` - ESLint check
- `npm test` - Run all Jest tests
- `npm test <file>` - Run single test file (e.g., `npm test src/lib/__tests__/actions.test.ts`)
- `npm run test:watch` - Jest watch mode
- `npm run genkit:dev` - Dev server AI (Genkit)
- `npm run genkit:watch` - Genkit watch mode
- `npm run emulators` - Firebase emulators (optional, requires Java)

## Code Style
- **Language**: All UI, comments, and messages in Polish (język polski)
- **Imports**: External packages first, then internal (`@/...`)
- **Formatting**: 2-space indent, no trailing whitespace, LF line endings
- **Types**: Strict TypeScript (`strict: true`), avoid `any`, prefer explicit types
- **Variables**: Use `const` over `let`, descriptive camelCase names
- **Components**: shadcn/ui from `@/components/ui/*`, react-hook-form + Zod for forms
- **Firebase**: Always wrap Firestore hooks in `useMemoFirebase` to prevent re-renders
- **Naming**: camelCase for variables/functions, PascalCase for types/components
- **ESLint**: No `console` (except `console.warn/error`), no `debugger` in production

## Project-Specific Rules
- Never commit API keys (use localStorage for `ai_api_key`, `ai_guidelines`)
- Date handling: Zero-based months in date-fns vs 1-based in Firestore/display
- **Firebase**: Uses production Firebase (no local emulators required)
- Server Actions use `useActionState` for state management
- To use local emulators (optional): Set `NEXT_PUBLIC_USE_EMULATORS=true` in `.env.local` (requires Java)

## Critical Firebase Pattern - MUST FOLLOW

### ✅ CORRECT - Always wrap Firestore refs/queries in useMemoFirebase:
```typescript
const employeesRef = useMemoFirebase(() => 
  firestore ? collection(firestore, 'employees') : null, 
  [firestore]
);
const { data: employees } = useCollection(employeesRef);
```

### ❌ WRONG - Never use Firestore refs/queries directly:
```typescript
// This causes infinite re-renders!
const { data: employees } = useCollection(
  firestore ? collection(firestore, 'employees') : null
);
```

## Data Flow Architecture
```
Client → Server Actions → Genkit AI → Client
   ↓                                    ↑
Firestore ←→ useMemoFirebase ←→ useCollection/useDoc
```

### Schedule Priority Sources
1. **localSchedule** (client edits) - highest priority
2. **state.schedule** (AI generated, if matches current month/year)
3. **savedSchedule** (from Firestore) - fallback

## Date Handling - CRITICAL

### Zero-based vs 1-based months
```typescript
// date-fns uses 0-based months (0 = January)
const date = new Date(2025, 9, 27); // October 27, 2025

// Firestore/display uses 1-based months (1 = January)
const scheduleDocId = `${10}-${2025}`; // October 2025

// Always convert when needed:
const currentMonth = getMonth(currentDate) + 1; // For Firestore
const dateForDisplay = new Date(year, month - 1, day); // For date-fns
```

### Timestamp conversion
```typescript
// Firestore Timestamps MUST be converted before date-fns
if (typeof date.toDate === 'function') {
  const jsDate = date.toDate(); // Now safe for date-fns
  const formatted = format(jsDate, 'yyyy-MM-dd');
}
```

## AI Integration

### Genkit AI Flow (src/ai/flows/ai-schedule-generation.ts)
- **Model**: `googleai/gemini-2.5-pro`
- **Input**: AIInputV2 (pełna struktura + legacy parametry dla backward compatibility)
- **Output**: AIOutputV2 (schedule z assignments)
- **Workflow chain**: generacja → walidacja → auto-fix (do 3 iteracji)

### AI Configuration
- **NEVER** store API keys in `.env` files
- **ALWAYS** use localStorage: `ai_api_key`, `ai_guidelines`
- Access in settings page: `/settings`

## Validation Rules (Kodeks Pracy PL)

### Critical Rules (MUST ENFORCE)
1. **Min. 11h rest between shifts** - `restBetweenShifts: 11`
2. **Min. 35h weekly rest** - `weeklyRestPeriod: 35`
3. **Daily hours limits** - based on etat (1.0 = 10h, 0.75 = 8h)
4. **Weekly hours limits** - based on etat (1.0 = 40h, 0.75 = 30h)
5. **Monthly hours limits** - based on etat (1.0 = 160h, 0.75 = 120h)
6. **Night shift rule**: If shift ends 00:00-06:00, next day MUST be free

### Night Shift Rule - CRITICAL
```typescript
// Example: Sunday 23:00 – Monday 02:00
// → Monday MUST be free
// → Earliest return to work: Tuesday

// Validation checks:
if (shift.end > shift.start && endDay > shift.day && endHour < 6) {
  // This is night shift - next day must be free!
}
```

## Component Patterns

### Forms (react-hook-form + Zod)
```typescript
const schema = z.object({
  field: z.string().min(1, "Pole wymagane"),
});

const form = useForm<z.infer<typeof schema>>({
  resolver: zodResolver(schema),
});
```

### Server Actions (useActionState)
```typescript
// Action definition
export async function myAction(prevState: any, formData: FormData) {
  return { data: null, error: null };
}

// Component usage
const [state, formAction, isPending] = useActionState(myAction, initialState);

return (
  <form action={formAction}>
    {/* form fields */}
    <Button type="submit" disabled={isPending}>
      {isPending ? "Loading..." : "Submit"}
    </Button>
  </form>
);
```

## Common Pitfalls - AVOID

### ❌ Infinite Re-renders
```typescript
// WRONG - creates new ref on every render
const { data } = useCollection(
  firestore ? collection(firestore, 'employees') : null
);

// CORRECT - memoized ref
const ref = useMemoFirebase(() => 
  firestore ? collection(firestore, 'employees') : null, 
  [firestore]
);
const { data } = useCollection(ref);
```

### ❌ Date Conversion Errors
```typescript
// WRONG - mixing 0-based and 1-based
const date = new Date(2025, 10, 27); // This is November!

// CORRECT - explicit conversion
const date = new Date(2025, 10 - 1, 27); // October
```

### ❌ API Keys in Environment
```typescript
// WRONG - never commit API keys
// .env.local
AI_API_KEY=secret_key

// CORRECT - use localStorage
localStorage.setItem('ai_api_key', key);
```

## File Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── schedule/          # Schedule generation & editing
│   ├── employees/         # Employee CRUD
│   ├── settings/          # Configuration
│   └── reports/           # Reports
├── components/
│   ├── app/              # App-specific components
│   └── ui/               # shadcn/ui components
├── firebase/
│   ├── config.ts         # Firebase config
│   ├── provider.tsx      # Firebase provider
│   ├── firestore/        # Custom hooks
│   └── non-blocking-updates.tsx
├── lib/
│   ├── types.ts          # All TypeScript types
│   ├── actions.ts        # Server Actions
│   ├── utils.ts          # Utility functions
│   ├── validation/       # Validation logic
│   ├── optimization/     # Balance optimizer
│   └── workflows/        # AI workflow chains
└── ai/
    ├── genkit.ts         # Genkit config
    └── flows/            # AI flows
```

## Polish Labor Law Constants

### Fixed Holidays (2025)
```typescript
const publicHolidays = [
  "2025-01-01", "2025-01-06", "2025-04-20", "2025-04-21",
  "2025-05-01", "2025-05-03", "2025-06-08", "2025-06-19",
  "2025-08-15", "2025-11-01", "2025-11-11", "2025-12-25", "2025-12-26"
];
```

### Employment Type Limits (Default)
```typescript
const limits = {
  fullTime: { etat: 1.0, dailyMax: 10, weeklyMax: 40, monthlyMax: 160, quarterlyMax: 480 },
  partTime: { etat: 0.75, dailyMax: 8, weeklyMax: 30, monthlyMax: 120, quarterlyMax: 360 },
};
```

## Performance Best Practices

1. **Always memoize Firestore refs** - prevents infinite loops
2. **Use non-blocking updates** - better UX, no blocking UI
3. **Lazy load components** - use dynamic imports where possible
4. **Optimize re-renders** - use `useMemo`, `useCallback` appropriately
5. **Batch Firestore operations** - where possible

## Debugging Tips

### Infinite Re-renders
- Check: All Firestore refs wrapped in `useMemoFirebase`?
- Check: Dependencies in useMemo/useCallback stable?

### Date Issues
- Check: Month conversion (0-based vs 1-based)?
- Check: Timestamp converted with `.toDate()`?

### Validation Errors
- Check: employmentLimits loaded from Firestore?
- Check: scheduleParameters in correct format (rows vs legacy)?

### AI Generation Fails
- Check: localStorage has `ai_api_key`?
- Check: All required data (employees, scheduleParams, etc.) present?
- Check: Month/year within valid range?

## Resources

- [Next.js Docs](https://nextjs.org/docs)
- [Firebase Docs](https://firebase.google.com/docs)
- [Genkit Docs](https://firebase.google.com/docs/genkit)
- [shadcn/ui](https://ui.shadcn.com/)
- [date-fns](https://date-fns.org/)
- [Polish Labor Code](https://www.gov.pl/web/rodzina/kodeks-pracy)