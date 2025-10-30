import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { FTE } from "./types"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Converts string or legacy string representations to FTE type
 * Supports: numeric values, "Pełen", "0,75", "0.75", "0.5", "0.25"
 */
export function toFTE(value: string | number): FTE {
  if (typeof value === 'number') {
    // Validate and return if it's already a valid FTE
    if (value === 1 || value === 0.75 || value === 0.5 || value === 0.25) {
      return value as FTE;
    }
    // Fallback for invalid numbers
    return 1;
  }

  // Handle string representations
  const normalized = value.replace(',', '.').toLowerCase().trim();
  
  switch (normalized) {
    case 'pełen':
    case 'full':
    case '1':
    case '1.0':
    case '1.00':
      return 1;
    case '0.75':
    case '0,75':
    case '3/4':
      return 0.75;
    case '0.5':
    case '0,5':
    case '1/2':
    case 'half':
      return 0.5;
    case '0.25':
    case '0,25':
    case '1/4':
      return 0.25;
    default:
      return 1; // Fallback to full-time
  }
}

/**
 * Legacy compatibility: converts FTE to number
 * @deprecated Use FTE type directly instead
 */
export function convertEtatToNumber(etat: string | number): number {
  return toFTE(etat);
}

/**
 * Converts FTE to display string (Polish locale)
 */
export function fteToDisplayString(fte: FTE): string {
  switch (fte) {
    case 1:
      return 'Pełen etat';
    case 0.75:
      return '3/4 etatu';
    case 0.5:
      return '1/2 etatu';
    case 0.25:
      return '1/4 etatu';
  }
}

/**
 * Legacy compatibility: converts number to old string format
 * @deprecated Use fteToDisplayString() for display purposes
 */
export function convertNumberToEtat(etat: number | string): 'Pełen' | '0,75' {
  const fte = typeof etat === 'number' ? etat : toFTE(etat);
  switch (fte) {
    case 1:
      return 'Pełen';
    case 0.75:
      return '0,75';
    default:
      return 'Pełen';
  }
}
