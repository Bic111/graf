# LadybirdGraf Agent Guidelines

## Build/Test Commands
- `npm run dev` - Next.js dev server on localhost:9002
- `npm run build` - Production build
- `npm run typecheck` - TypeScript type checking
- `npm run lint` - ESLint check
- `npm test` - Run all Jest tests
- `npm test <file>` - Run single test file (e.g., `npm test src/lib/__tests__/actions.test.ts`)
- `npm run test:watch` - Jest watch mode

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
