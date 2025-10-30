// src/app/schedule/hooks/useScheduleState.ts

'use client';

import { useState, useMemo, useEffect } from 'react';
import { getMonth, getYear } from 'date-fns';
import type { Schedule, DailySchedule, SavedSchedule } from '@/lib/types';
import { convertAIOutputV2ToSchedule } from '@/lib/ai-input-builder';
import { logger } from '@/lib/logger';

interface UseScheduleStateProps {
  currentDate: Date;
  generatedSchedule: Schedule | null;
  generatedMonth?: string;
  generatedYear?: string;
  savedSchedule: SavedSchedule | null | undefined;
}

export function useScheduleState(props: UseScheduleStateProps) {
  const {
    currentDate,
    generatedSchedule,
    generatedMonth,
    generatedYear,
    savedSchedule,
  } = props;

  const [localSchedule, setLocalSchedule] = useState<Schedule | null>(null);

  // Aktualny scheduleDocId (dla resetu przy zmianie miesiąca)
  const scheduleDocId = `${getMonth(currentDate) + 1}-${getYear(currentDate)}`;

  // Reset localSchedule gdy zmienia się miesiąc/rok
  useEffect(() => {
    setLocalSchedule(null);
  }, [scheduleDocId]);

  // Inicjalizuj localSchedule z wygenerowanego grafiku
  useEffect(() => {
    if (generatedSchedule) {
      try {
        const converted = convertAIOutputV2ToSchedule(generatedSchedule);
        setLocalSchedule(converted);
      } catch (e) {
        logger.error('Failed to convert schedule:', e);
      }
    }
  }, [generatedSchedule]);

  // Finalny schedule (priority: local > generated > saved)
  const schedule: Schedule | null = useMemo(() => {
    // 1. Local edits (najwyższy priorytet)
    if (localSchedule) {
      return localSchedule;
    }

    // 2. Freshly generated schedule
    if (generatedSchedule && generatedMonth && generatedYear) {
      const genMonth = parseInt(generatedMonth, 10);
      const genYear = parseInt(generatedYear, 10);
      const currentMonth = getMonth(currentDate) + 1;
      const currentYear = getYear(currentDate);

      if (genMonth === currentMonth && genYear === currentYear) {
        return generatedSchedule;
      }
    }

    // 3. Saved schedule from database
    if (savedSchedule?.schedule) {
      return savedSchedule.schedule;
    }

    return null;
  }, [localSchedule, generatedSchedule, generatedMonth, generatedYear, currentDate, savedSchedule]);

  // Handler dla edycji dnia
  const handleDayEdit = (day: number, updatedDaySchedule: DailySchedule) => {
    if (!schedule) return;

    const newSchedule = {
      ...schedule,
      [day]: updatedDaySchedule,
    };

    setLocalSchedule(newSchedule);
  };

  return {
    schedule,
    localSchedule,
    setLocalSchedule,
    handleDayEdit,
  };
}
