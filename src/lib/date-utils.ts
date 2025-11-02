import { parseISO } from 'date-fns';
import { addDays } from 'date-fns';
import { logger } from '@/lib/logger';

/**
 * Converts various date formats (Firebase Timestamp, ISO string, Date object, etc.) to a Date object.
 * Returns null if conversion fails or input is falsy.
 */
export function toDate(value: any): Date | null {
  if (!value) return null;

  // Already a Date object
  if (value instanceof Date) return value;

  // Firebase Timestamp or similar with toDate() method
  if (typeof value.toDate === 'function') {
    try {
      return value.toDate();
    } catch (e) {
      logger.warn('[DateUtils:toDate] Błąd konwersji Firebase Timestamp:', e);
      return null;
    }
  }

  // ISO string
  if (typeof value === 'string') {
    try {
      return parseISO(value);
    } catch (e) {
      logger.warn('[DateUtils:toDate] Błąd parsowania ISO string:', value, e);
      return null;
    }
  }

  // Timestamp in milliseconds or seconds
  if (typeof value === 'number') {
    // Assume it's milliseconds if > 10^10, otherwise seconds
    const timestamp = value > 10000000000 ? value : value * 1000;
    try {
      const date = new Date(timestamp);
      if (isNaN(date.getTime())) {
        throw new Error('Invalid timestamp');
      }
      return date;
    } catch (e) {
      logger.warn('[DateUtils:toDate] Błąd konwersji timestamp:', value, e);
      return null;
    }
  }

  // Firebase Timestamp-like object with seconds field
  if (typeof value === 'object' && value.seconds && typeof value.seconds === 'number') {
    try {
      return new Date(value.seconds * 1000);
    } catch (e) {
      logger.warn('[DateUtils:toDate] Błąd konwersji Firestore Timestamp:', e);
      return null;
    }
  }

  logger.warn('[DateUtils:toDate] Nieznany format daty:', typeof value, value);
  return null;
}

/**
 * Safely converts a date to ensure it's a valid Date object.
 * Throws an error if conversion fails.
 */
export function toDateStrict(value: any): Date {
  const date = toDate(value);
  if (!date) {
    throw new Error(`Cannot convert value to Date: ${JSON.stringify(value)}`);
  }
  return date;
}

/**
 * Zwraca listę świąt państwowych w PL jako daty ISO (YYYY-MM-DD) dla danego miesiąca/roku.
 * Uwaga: uproszczona wersja – obejmuje stałe święta; ruchome (Wielkanoc, Boże Ciało, Zielone Świątki) do uzupełnienia w kolejnych iteracjach.
 */
export function getPolishHolidaysISO(year: number, month: number): string[] {
  const pad = (n: number) => n.toString().padStart(2, '0');
  const y = year;
  const m = month; // 1..12
  const fixed: [number, number][] = [
    [1, 1],   // Nowy Rok
    [1, 6],   // Trzech Króli
    [5, 1],   // Święto Pracy
    [5, 3],   // Konstytucja 3 Maja
    [8, 15],  // Wniebowzięcie NMP
    [11, 1],  // Wszystkich Świętych
    [11, 11], // Święto Niepodległości
    [12, 25], // Boże Narodzenie
    [12, 26], // Drugi dzień Świąt
  ];
  return fixed
    .filter(([mm]) => mm === m)
    .map(([mm, dd]) => `${y}-${pad(mm)}-${pad(dd)}`);
}

// Algorytm wyznaczania daty Wielkanocy (Meeus/Jones/Butcher) dla kalendarza gregoriańskiego
function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31); // 3=Marzec, 4=Kwiecień
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

export function getPolishMovableHolidaysDetailed(year: number): { date: string; name: string; type: 'movable' }[] {
  const pad = (n: number) => n.toString().padStart(2, '0');
  const easter = easterSunday(year);
  const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const easterMonday = addDays(easter, 1);
  const pentecostSunday = addDays(easter, 49);
  const corpusChristi = addDays(easter, 60);
  return [
    { date: iso(easterMonday), name: 'Poniedziałek Wielkanocny', type: 'movable' },
    { date: iso(pentecostSunday), name: 'Zielone Świątki (niedziela)', type: 'movable' },
    { date: iso(corpusChristi), name: 'Boże Ciało', type: 'movable' },
  ];
}

export function getPolishFixedHolidaysDetailed(year: number): { date: string; name: string; type: 'fixed' }[] {
  const pad = (n: number) => n.toString().padStart(2, '0');
  const y = year;
  const fixed: Array<[number, number, string]> = [
    [1, 1, 'Nowy Rok'],
    [1, 6, 'Trzech Króli'],
    [5, 1, 'Święto Pracy'],
    [5, 3, 'Święto Konstytucji 3 Maja'],
    [8, 15, 'Wniebowzięcie NMP'],
    [11, 1, 'Wszystkich Świętych'],
    [11, 11, 'Narodowe Święto Niepodległości'],
    [12, 25, 'Boże Narodzenie'],
    [12, 26, 'Drugi dzień Świąt Bożego Narodzenia'],
  ];
  return fixed.map(([mm, dd, name]) => ({ date: `${y}-${pad(mm)}-${pad(dd)}`, name, type: 'fixed' as const }));
}

export function getPolishHolidaysDetailed(year: number): { date: string; name: string; type: 'fixed' | 'movable' }[] {
  return [...getPolishFixedHolidaysDetailed(year), ...getPolishMovableHolidaysDetailed(year)];
}
