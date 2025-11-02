/**
 * Feature Flags dla bezpiecznego rolloutu funkcji
 * Etap 12 - Feature flags i rollout
 */

import React from 'react';
import { logger } from '@/lib/logger';

export interface FeatureFlags {
  // AI i generowanie grafiku
  enableAIInputV2: boolean;
  enableAIGeneration: boolean;
  useMultiStageFlow: boolean; // NOWE: Multi-stage AI flow z streamingiem
  
  // Walidacja i auto-fix
  enableAutoFix: boolean;
  enableNightShiftRule: boolean;
  enableValidationPanel: boolean;
  
  // Balance Optimizer
  enableBalanceOptimizer: boolean;
  enableBalanceOptimizerUI: boolean;
  
  // Eksporty
  enableCSVExport: boolean;
  enablePDFExport: boolean;
  enableQuarterlyLimits: boolean;
  
  // Raporty
  enableReports: boolean;
  enableOvertimeReports: boolean;
  enableViolationReports: boolean;
  
  // UI/UX
  enableMultiRowShifts: boolean;
  enableTimelineView: boolean;
  enableChartView: boolean;
}

export const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  // AI i generowanie grafiku - domyślnie włączone
  enableAIInputV2: true,
  enableAIGeneration: true,
  useMultiStageFlow: false, // NOWE: Domyślnie wyłączone (safe rollout)
  
  // Walidacja i auto-fix - domyślnie włączone
  enableAutoFix: true,
  enableNightShiftRule: true,
  enableValidationPanel: true,
  
  // Balance Optimizer - domyślnie włączone
  enableBalanceOptimizer: true,
  enableBalanceOptimizerUI: true,
  
  // Eksporty - domyślnie włączone
  enableCSVExport: true,
  enablePDFExport: true,
  enableQuarterlyLimits: true,
  
  // Raporty - domyślnie włączone
  enableReports: true,
  enableOvertimeReports: true,
  enableViolationReports: true,
  
  // UI/UX - domyślnie włączone
  enableMultiRowShifts: true,
  enableTimelineView: true,
  enableChartView: true,
};

/**
 * Pobiera feature flags z localStorage lub zwraca domyślne
 */
export function getFeatureFlags(): FeatureFlags {
  if (typeof window === 'undefined') {
    return DEFAULT_FEATURE_FLAGS;
  }
  
  try {
    const stored = localStorage.getItem('feature_flags');
    if (stored) {
      const parsed = JSON.parse(stored);
      return { ...DEFAULT_FEATURE_FLAGS, ...parsed };
    }
  } catch (error) {
    logger.warn('[FeatureFlags:getFeatureFlags] Błąd parsowania feature flags z localStorage:', error);
  }

  return DEFAULT_FEATURE_FLAGS;
}

/**
 * Zapisuje feature flags do localStorage
 */
export function setFeatureFlags(flags: Partial<FeatureFlags>): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    const current = getFeatureFlags();
    const updated = { ...current, ...flags };
    localStorage.setItem('feature_flags', JSON.stringify(updated));
  } catch (error) {
    logger.error('[FeatureFlags:setFeatureFlags] Błąd zapisu feature flags do localStorage:', error);
  }
}

/**
 * Resetuje feature flags do domyślnych wartości
 */
export function resetFeatureFlags(): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    localStorage.removeItem('feature_flags');
  } catch (error) {
    logger.error('[FeatureFlags:resetFeatureFlags] Błąd resetowania feature flags:', error);
  }
}

/**
 * Hook React do używania feature flags
 */
export function useFeatureFlags(): [FeatureFlags, (flags: Partial<FeatureFlags>) => void, () => void] {
  const [flags, setFlags] = React.useState<FeatureFlags>(getFeatureFlags);
  
  const updateFlags = React.useCallback((newFlags: Partial<FeatureFlags>) => {
    setFeatureFlags(newFlags);
    setFlags(getFeatureFlags());
  }, []);
  
  const resetFlags = React.useCallback(() => {
    resetFeatureFlags();
    setFlags(getFeatureFlags());
  }, []);
  
  return [flags, updateFlags, resetFlags];
}

/**
 * Sprawdza czy konkretna flaga jest włączona
 */
export function isFeatureEnabled(flag: keyof FeatureFlags): boolean {
  const flags = getFeatureFlags();
  return flags[flag];
}

/**
 * Sprawdza czy wszystkie podane flagi są włączone
 */
export function areFeaturesEnabled(...flags: (keyof FeatureFlags)[]): boolean {
  const featureFlags = getFeatureFlags();
  return flags.every(flag => featureFlags[flag]);
}

/**
 * Sprawdza czy którakolwiek z podanych flag jest włączona
 */
export function isAnyFeatureEnabled(...flags: (keyof FeatureFlags)[]): boolean {
  const featureFlags = getFeatureFlags();
  return flags.some(flag => featureFlags[flag]);
}
