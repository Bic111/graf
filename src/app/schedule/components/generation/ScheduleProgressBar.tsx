// src/app/schedule/components/generation/ScheduleProgressBar.tsx

'use client';

import { Progress } from '@/components/ui/progress';
import { CheckCircle2, Circle, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ScheduleProgress } from '../../hooks/useScheduleGeneration';

interface ScheduleProgressBarProps {
  progress: ScheduleProgress | null;
  isGenerating: boolean;
}

const stages = [
  { key: 'validation', label: 'Walidacja', progress: 20 },
  { key: 'generation', label: 'Generowanie', progress: 40 },
  { key: 'optimization', label: 'Optymalizacja', progress: 60 },
  { key: 'review', label: 'Sprawdzanie', progress: 80 },
  { key: 'finalization', label: 'Finalizacja', progress: 100 },
] as const;

export function ScheduleProgressBar({ progress, isGenerating }: ScheduleProgressBarProps) {
  if (!progress && !isGenerating) {
    return null;
  }

  const currentProgress = progress?.progress || 0;
  const currentStage = progress?.stage || 'validation';

  return (
    <div className="space-y-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
      {/* Progress Bar */}
      <div className="space-y-2">
        <div className="flex justify-between text-sm">
          <span className="font-medium text-blue-900">
            {progress?.message || 'Przetwarzanie...'}
          </span>
          <span className="text-blue-700 font-semibold">
            {currentProgress}%
          </span>
        </div>
        <Progress value={currentProgress} className="h-2" />
      </div>

      {/* Stage Indicators */}
      <div className="grid grid-cols-5 gap-2">
        {stages.map((stage) => {
          const isComplete = currentProgress >= stage.progress;
          const isCurrent = currentStage === stage.key;
          const isPending = currentProgress < stage.progress;

          return (
            <div
              key={stage.key}
              className={cn(
                'flex flex-col items-center text-center p-2 rounded',
                isCurrent && 'bg-blue-100',
                isComplete && !isCurrent && 'bg-green-50'
              )}
            >
              {isComplete ? (
                <CheckCircle2 className="h-5 w-5 text-green-600 mb-1" />
              ) : isCurrent ? (
                <Loader2 className="h-5 w-5 text-blue-600 mb-1 animate-spin" />
              ) : (
                <Circle className="h-5 w-5 text-gray-400 mb-1" />
              )}
              <span
                className={cn(
                  'text-xs font-medium',
                  isComplete && 'text-green-700',
                  isCurrent && 'text-blue-700',
                  isPending && 'text-gray-500'
                )}
              >
                {stage.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
