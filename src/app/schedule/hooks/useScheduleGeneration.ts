// src/app/schedule/hooks/useScheduleGeneration.ts

'use client';

import { useState, useCallback } from 'react';
import { isFeatureEnabled } from '@/lib/feature-flags';
import { generateScheduleAction } from '@/lib/actions';
import type { Schedule, Employee, ScheduleParameters, LeaveRequest, SickLeave, PublicHoliday, EmploymentTypeLimit } from '@/lib/types';
import { logger } from '@/lib/logger';

export interface ScheduleProgress {
  stage: 'validation' | 'generation' | 'optimization' | 'review' | 'finalization';
  progress: number;
  message: string;
}

interface UseScheduleGenerationProps {
  month: number;
  year: number;
  employees: Employee[] | undefined;
  scheduleParameters: ScheduleParameters | null | undefined;
  leaveRequests: LeaveRequest[] | undefined;
  sickLeave: SickLeave[] | undefined;
  publicHolidays: PublicHoliday[] | undefined;
  employmentLimits: EmploymentTypeLimit[] | undefined;
  aiGuidelines?: string;
  apiKey?: string;
}

export function useScheduleGeneration(props: UseScheduleGenerationProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState<ScheduleProgress | null>(null);
  const [generatedSchedule, setGeneratedSchedule] = useState<Schedule | null>(null);
  const [suggestions, setSuggestions] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [generatedMonth, setGeneratedMonth] = useState<string | undefined>();
  const [generatedYear, setGeneratedYear] = useState<string | undefined>();

  const generate = useCallback(async () => {
    const {
      month,
      year,
      employees,
      scheduleParameters,
      leaveRequests,
      sickLeave,
      publicHolidays,
      employmentLimits,
      aiGuidelines = '',
      apiKey = '',
    } = props;

    setIsGenerating(true);
    setError(null);
    setProgress(null);
    setSuggestions(null);

    try {
      // Sprawdź feature flag
      const useMultiStage = isFeatureEnabled('useMultiStageFlow');

      // Przygotuj FormData
      const formData = new FormData();
      formData.append('month', month.toString());
      formData.append('year', year.toString());
      formData.append('employeeData', JSON.stringify(employees || []));
      formData.append('scheduleParams', JSON.stringify(scheduleParameters || {}));
      formData.append('leaveRequests', JSON.stringify(leaveRequests || []));
      formData.append('sickLeave', JSON.stringify(sickLeave || []));
      formData.append('aiGuidelines', aiGuidelines);
      formData.append('apiKey', apiKey);
      formData.append('publicHolidays', JSON.stringify((publicHolidays || [])
        .filter(h => h.active !== false)
        .map(h => h.date)
      ));
      formData.append('employmentLimits', JSON.stringify(employmentLimits || []));
      formData.append('objectives', JSON.stringify({
        perEmployeeTarget: true,
        minimizeDeviation: true,
        balanceStrategy: 'prefer_fte_1_first'
      }));

      if (useMultiStage) {
        // Multi-stage flow z progress updates
  logger.debug('🔵 Using MULTI-STAGE flow');
        setProgress({
          stage: 'validation',
          progress: 0,
          message: 'Rozpoczynam generowanie...',
        });
        
        // TODO: W przyszłości można dodać streaming z real-time updates
        // Na razie używamy standardowego wywołania
        const result = await generateScheduleAction(null, formData);
        
        if (result.error) {
          setError(result.error);
        } else {
          const parsed = result.schedule ? JSON.parse(result.schedule) : null;
          setGeneratedSchedule(parsed);
          setSuggestions(result.suggestions || null);
          setGeneratedMonth(result.generatedMonth);
          setGeneratedYear(result.generatedYear);
          
          // Symuluj końcowy progress
          setProgress({
            stage: 'finalization',
            progress: 100,
            message: 'Grafik wygenerowany pomyślnie!',
          });
        }
      } else {
        // Stary flow
  logger.debug('🟡 Using OLD single-stage flow');
        const result = await generateScheduleAction(null, formData);
        
        if (result.error) {
          setError(result.error);
        } else {
          const parsed = result.schedule ? JSON.parse(result.schedule) : null;
          setGeneratedSchedule(parsed);
          setSuggestions(result.suggestions || null);
          setGeneratedMonth(result.generatedMonth);
          setGeneratedYear(result.generatedYear);
        }
      }
    } catch (err) {
  logger.error('Generation error:', err);
      setError(err instanceof Error ? err.message : 'Nieznany błąd');
    } finally {
      setIsGenerating(false);
    }
  }, [props]);

  return {
    isGenerating,
    progress,
    generatedSchedule,
    suggestions,
    error,
    generatedMonth,
    generatedYear,
    generate,
  };
}
