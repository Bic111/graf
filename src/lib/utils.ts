import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function convertEtatToNumber(etat: string | number): number {
  if (typeof etat === 'number') {
    return etat;
  }
  switch (etat) {
    case 'Pełen':
      return 1;
    case '0,75':
      return 0.75;
    default:
      return 1; // Domyślna wartość, jeśli nieznany etat
  }
}

export function convertNumberToEtat(etat: number | string): 'Pełen' | '0,75' {
  if (typeof etat === 'string') {
    return etat as 'Pełen' | '0,75';
  }
  switch (etat) {
    case 1:
      return 'Pełen';
    case 0.75:
      return '0,75';
    default:
      return 'Pełen'; // Domyślna wartość
  }
}
