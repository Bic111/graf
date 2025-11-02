/**
 * JSON parsing utilities z obsługą błędów
 *
 * Zapewnia bezpieczne parsowanie JSON z graceful fallback i logging.
 * Wyeliminowuje powtarzające się try-catch bloki w całym kodzie.
 */

import { logger } from '@/lib/logger';

/**
 * Typ dla wyników parsowania - Success lub Error
 */
export type ParseResult<T> =
  | { success: true; data: T }
  | { success: false; error: Error; data: null };

/**
 * Parsuje JSON string z graceful error handling
 *
 * @param json - JSON string do sparowania
 * @param fallback - Opcjonalna fallback wartość jeśli parsowanie nie powiedzie się
 * @param context - Kontekst dla logowania (np. "ScheduleData" lub "AIInput")
 * @returns Sparsowany obiekt lub fallback
 *
 * @example
 * ```typescript
 * const data = safeJsonParse(jsonString, {}, 'UserData');
 * if (data) {
 *   // Użyj data
 * }
 * ```
 */
export function safeJsonParse<T = any>(
  json: string | null | undefined,
  fallback?: T,
  context?: string
): T | null {
  if (!json) {
    return fallback ?? null;
  }

  try {
    return JSON.parse(json) as T;
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    const ctx = context ? `[JsonUtils:safeJsonParse:${context}]` : '[JsonUtils:safeJsonParse]';

    logger.warn(
      `${ctx} Błąd parsowania JSON string (długość: ${json.length}):`,
      errorMsg
    );

    return fallback ?? null;
  }
}

/**
 * Parsuje JSON string i zwraca Result type
 * Użyj gdy potrzebujesz dokładnych informacji o błędzie
 *
 * @param json - JSON string do sparowania
 * @param context - Kontekst dla logowania
 * @returns ParseResult<T> - Success z data lub Failure z error
 *
 * @example
 * ```typescript
 * const result = parseJsonStrict(jsonString, 'ScheduleGeneration');
 * if (result.success) {
 *   console.log('Parsed:', result.data);
 * } else {
 *   console.error('Parse error:', result.error.message);
 * }
 * ```
 */
export function parseJsonStrict<T = any>(
  json: string | null | undefined,
  context?: string
): ParseResult<T> {
  if (!json) {
    const error = new Error('JSON string jest pusty lub null');
    return { success: false, error, data: null };
  }

  try {
    const data = JSON.parse(json) as T;
    return { success: true, data };
  } catch (error) {
    const err = error instanceof Error
      ? error
      : new Error(String(error));

    const ctx = context ? `[JsonUtils:parseJsonStrict:${context}]` : '[JsonUtils:parseJsonStrict]';
    logger.error(`${ctx} Błąd parsowania JSON:`, err);

    return { success: false, error: err, data: null };
  }
}

/**
 * Bezpiecznie konwertuje obiekt do JSON string
 *
 * @param obj - Obiekt do konwersji
 * @param fallback - Fallback string jeśli konwersja nie powiedzie się
 * @param context - Kontekst dla logowania
 * @returns JSON string lub fallback (domyślnie '{}')
 *
 * @example
 * ```typescript
 * const json = safeJsonStringify(schedule, '{}', 'ScheduleSave');
 * ```
 */
export function safeJsonStringify<T = any>(
  obj: T,
  fallback?: string,
  context?: string
): string {
  if (obj === null || obj === undefined) {
    return fallback ?? '{}';
  }

  try {
    return JSON.stringify(obj);
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    const ctx = context ? `[JsonUtils:safeJsonStringify:${context}]` : '[JsonUtils:safeJsonStringify]';

    logger.warn(
      `${ctx} Błąd konwersji obiektu do JSON:`,
      errorMsg
    );

    return fallback ?? '{}';
  }
}

/**
 * Parsuje JSON z typed validation
 * Przydatne gdy znasz dokładną strukturę danych
 *
 * @param json - JSON string
 * @param validator - Funkcja walidacyjna (rzuca błąd jeśli invalid)
 * @param context - Kontekst dla logowania
 * @returns Sparsowany i zwalidowany obiekt lub null
 *
 * @example
 * ```typescript
 * const data = parseJsonWithValidator(
 *   json,
 *   (parsed) => {
 *     if (!parsed.id || !parsed.name) throw new Error('Missing fields');
 *     return parsed;
 *   },
 *   'UserData'
 * );
 * ```
 */
export function parseJsonWithValidator<T = any>(
  json: string | null | undefined,
  validator: (parsed: any) => T,
  context?: string
): T | null {
  if (!json) {
    return null;
  }

  try {
    const parsed = JSON.parse(json);
    const validated = validator(parsed);
    return validated;
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    const ctx = context ? `[JsonUtils:parseJsonWithValidator:${context}]` : '[JsonUtils:parseJsonWithValidator]';

    logger.warn(
      `${ctx} Błąd parsowania lub walidacji JSON:`,
      errorMsg
    );

    return null;
  }
}

/**
 * Helper do warunkowego JSON stringification z właściwościami
 * Przydatne przy budowaniu kompleksowych objektów
 *
 * @example
 * ```typescript
 * const obj = {
 *   name: 'Jan',
 *   schedule: includeIfNot(filterActive, schedule),
 *   metadata: includeIfNot(isProduction, metadata)
 * };
 * ```
 */
export function includeIfNot<T>(condition: boolean, value: T): T | undefined {
  return condition ? undefined : value;
}

/**
 * Głębokie sprawdzenie czy dwa obiekty JSON są równe
 * (nie polegaj na === dla JSON!)
 */
export function isJsonEqual<T = any>(a: T, b: T): boolean {
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return a === b;
  }
}

/**
 * Usuwa właściwości null/undefined z obiektu (shallow)
 * Przydatne przy przygotowaniu danych do Firestore
 */
export function cleanNullValues<T extends Record<string, any>>(obj: T): Partial<T> {
  const result: Partial<T> = {};

  Object.entries(obj).forEach(([key, value]) => {
    if (value !== null && value !== undefined) {
      (result as any)[key] = value;
    }
  });

  return result;
}
