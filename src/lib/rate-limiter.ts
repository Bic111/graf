/**
 * Rate Limiter - Chroni przed nadmiernymi zapytaniami do API
 *
 * Implementuje token bucket algorithm:
 * - Każde zapytanie wymaga "tokenu"
 * - Tokeny są uzupełniane w określonym oknie czasowym
 * - Jeśli nie ma tokenów, metoda `acquire()` czeka
 *
 * Użycie:
 * ```typescript
 * const limiter = new RateLimiter(60, 60000); // 60 req/min
 * await limiter.acquire();
 * await aiInstance.generate({...});
 * ```
 */

import { logger } from '@/lib/logger';

export class RateLimiter {
  private requests: number[] = [];
  private isWaiting = false;

  constructor(
    private maxRequests: number,
    private timeWindow: number // milliseconds
  ) {
    logger.debug(
      `[RateLimiter] Initialized: ${maxRequests} requests per ${timeWindow}ms`
    );
  }

  /**
   * Czeka aż będzie dostępny token do użycia
   * Jeśli mamy tokeny dostępne, zwraca się natychmiast
   * Jeśli nie, czeka aż będzie miejsce
   */
  async acquire(): Promise<void> {
    const now = Date.now();

    // Usuń stare requesty spoza okna czasowego
    this.requests = this.requests.filter((time) => time > now - this.timeWindow);

    // Jeśli jest miejsce, dodaj request
    if (this.requests.length < this.maxRequests) {
      this.requests.push(now);
      return;
    }

    // Brak miejsca - czekaj
    if (!this.isWaiting) {
      this.isWaiting = true;
      const oldestRequest = this.requests[0];
      const waitTime = oldestRequest + this.timeWindow - now + 10; // +10ms safety margin

      logger.warn(
        `[RateLimiter] Rate limit reached, waiting ${waitTime}ms before next request`
      );

      await new Promise((resolve) => setTimeout(resolve, Math.max(0, waitTime)));
      this.isWaiting = false;
    }

    // Spróbuj ponownie
    return this.acquire();
  }

  /**
   * Zwraca ile requestów można jeszcze zrobić w aktualnym oknie
   */
  getRemainingRequests(): number {
    const now = Date.now();
    this.requests = this.requests.filter((time) => time > now - this.timeWindow);
    return Math.max(0, this.maxRequests - this.requests.length);
  }

  /**
   * Zwraca ile czasu (w ms) do normalnego tempa
   */
  getResetTime(): number {
    if (this.requests.length === 0) {
      return 0;
    }
    const now = Date.now();
    const oldestRequest = this.requests[0];
    const resetTime = oldestRequest + this.timeWindow - now;
    return Math.max(0, resetTime);
  }
}

/**
 * GLOBALNY RATE LIMITER DLA GEMINI API
 * 60 requests per minute (Google free tier limit)
 */
export const geminiRateLimiter = new RateLimiter(60, 60 * 1000);

/**
 * HELPER: Wrapper dla AI calls z rate limiting
 *
 * Użycie:
 * ```typescript
 * const result = await withRateLimit(() =>
 *   generateSchedule(input)
 * );
 * ```
 */
export async function withRateLimit<T>(
  fn: () => Promise<T>,
  limiter: RateLimiter = geminiRateLimiter
): Promise<T> {
  await limiter.acquire();
  try {
    const result = await fn();
    return result;
  } catch (error) {
    logger.error('[RateLimiter] Error during rate-limited call:', error);
    throw error;
  }
}

/**
 * CHECK: Sprawdź czy jest dostępny rate limit bez czekania
 */
export function canMakeRequest(
  limiter: RateLimiter = geminiRateLimiter
): boolean {
  return limiter.getRemainingRequests() > 0;
}

/**
 * STATUS: Pobierz status rate limitera
 */
export function getRateLimitStatus(
  limiter: RateLimiter = geminiRateLimiter
): {
  remaining: number;
  resetTimeMs: number;
  isRateLimited: boolean;
} {
  return {
    remaining: limiter.getRemainingRequests(),
    resetTimeMs: limiter.getResetTime(),
    isRateLimited: limiter.getRemainingRequests() === 0,
  };
}
