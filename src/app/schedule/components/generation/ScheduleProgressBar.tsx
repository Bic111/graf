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
  { key: 'validation', label: 'Walidacja', progress: 0, icon: '📋' },
  { key: 'validation', label: 'Dane OK', progress: 20, icon: '✅' },
  { key: 'generation', label: 'AI tworzy', progress: 30, icon: '🤖' },
  { key: 'generation', label: 'Harmonogram', progress: 40, icon: '📅' },
  { key: 'optimization', label: 'Optymalizacja', progress: 50, icon: '⚡' },
  { key: 'optimization', label: 'Balansowanie', progress: 60, icon: '⚖️' },
  { key: 'review', label: 'Sprawdzanie', progress: 70, icon: '🔍' },
  { key: 'review', label: 'Kodeks Pracy', progress: 80, icon: '📜' },
  { key: 'finalization', label: 'Finalizacja', progress: 100, icon: '🎉' },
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
      <div className="flex flex-wrap gap-2 justify-center sm:grid sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-9">
        {stages.map((stage, index) => {
          const isComplete = currentProgress >= stage.progress;
          const isCurrent = Math.abs(currentProgress - stage.progress) <= 5;
          const isPending = currentProgress < stage.progress;

          return (
            <div
              key={`${stage.key}-${index}`}
              className={cn(
                'flex flex-col items-center text-center p-1 rounded transition-all duration-300',
                isCurrent && 'bg-blue-100 border-2 border-blue-300 scale-105',
                isComplete && !isCurrent && 'bg-green-50 border border-green-200',
                isPending && 'bg-gray-50 border border-gray-200',
                'min-w-[80px]'
              )}
            >
              <div className="text-lg mb-1">
                {isComplete ? (
                  <span className="text-green-600">{stage.icon}</span>
                ) : isCurrent ? (
                  <Loader2 className="h-5 w-5 text-blue-600 animate-spin" />
                ) : (
                  <span className="text-gray-400">{stage.icon}</span>
                )}
              </div>
              <span
                className={cn(
                  'text-xs font-medium leading-tight',
                  isComplete && 'text-green-700',
                  isCurrent && 'text-blue-700 font-semibold',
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
