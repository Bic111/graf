/**
 * Logger utility - wrapper wokół console z type-safe logging
 *
 * Wspiera format [ModuleName:FunctionName] Message dla consistency
 * Wszystkie komunikaty powinny być po polsku
 *
 * Użycie:
 * ```typescript
 * logger.debug('[SchedulePage:handleSave] Zapisuję grafik...');
 * logger.warn('[DateUtils:toDate] Nie udało się sparsować daty:', error);
 * logger.error('[Validation:validateSchedule] Błąd krytyczny:', error);
 * ```
 */

export const isDev = process.env.NODE_ENV !== 'production';

// Type for logger arguments - supports various types like console
type LogArgs = Parameters<typeof console.log>;

/**
 * Logger object with type-safe methods
 * - debug: Tylko w development mode
 * - warn: Pomarańczowe w console (warnings)
 * - error: Czerwone w console (errors)
 *
 * Wszystkie metody wspierają variadic arguments jak console.log
 */
export const logger = {
  /**
   * Debug logging - widoczne tylko w development
   */
  debug: (...args: LogArgs) => {
    if (isDev) console.log(...args);
  },

  /**
   * Warning logging - zawsze widoczne
   */
  warn: (...args: LogArgs) => console.warn(...args),

  /**
   * Error logging - zawsze widoczne
   */
  error: (...args: LogArgs) => console.error(...args),
} as const;
