// src/app/schedule/components/generation/ScheduleGenerationPanel.tsx

'use client';

import { Bot, Loader2, TrendingUp, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format } from 'date-fns';
import { pl } from 'date-fns/locale';
import { isFeatureEnabled } from '@/lib/feature-flags';

interface ScheduleGenerationPanelProps {
  currentDate: Date;
  isGenerating: boolean;
  onGenerateClick: () => void;
  onOptimizeClick?: () => void;
  onPreviewPayloadClick?: () => void;
  onMonthChange: (month: number) => void;
  onYearChange: (year: number) => void;
}

const months = Array.from({ length: 12 }, (_, i) => ({
  value: i + 1,
  label: format(new Date(0, i), 'LLLL', { locale: pl })
}));

const currentYear = new Date().getFullYear();
const years = Array.from({ length: 10 }, (_, i) => currentYear - 5 + i);

export function ScheduleGenerationPanel({
  currentDate,
  isGenerating,
  onGenerateClick,
  onOptimizeClick,
  onPreviewPayloadClick,
  onMonthChange,
  onYearChange,
}: ScheduleGenerationPanelProps) {
  const enableBalanceOptimizerUI = isFeatureEnabled('enableBalanceOptimizerUI');

  return (
    <Card>
      <CardHeader className="flex flex-col lg:flex-row lg:items-center lg:justify-between py-3 px-4">
        <div className="mb-2 lg:mb-0">
          <CardTitle className="font-headline">Generator Grafików AI</CardTitle>
          <CardDescription>
            Stwórz nowy grafik pracy na podstawie dostępności pracowników i parametrów zmian.
          </CardDescription>
        </div>
        
        <div className="flex items-center gap-2 flex-wrap">
          {/* Month Select */}
          <Select
            value={String(currentDate.getMonth() + 1)}
            onValueChange={(value) => onMonthChange(parseInt(value))}
          >
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Miesiąc" />
            </SelectTrigger>
            <SelectContent>
              {months.map((m) => (
                <SelectItem key={m.value} value={m.value.toString()}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Year Select */}
          <Select
            value={currentDate.getFullYear().toString()}
            onValueChange={(value) => onYearChange(parseInt(value))}
          >
            <SelectTrigger className="w-[100px]">
              <SelectValue placeholder="Rok" />
            </SelectTrigger>
            <SelectContent>
              {years.map((y) => (
                <SelectItem key={y} value={y.toString()}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Generate Button */}
          <Button onClick={onGenerateClick} disabled={isGenerating}>
            {isGenerating ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Generowanie...
              </>
            ) : (
              <>
                <Bot className="mr-2 h-4 w-4" />
                Generuj grafik z AI
              </>
            )}
          </Button>

          {/* Preview Payload Button */}
          {onPreviewPayloadClick && (
            <Button
              type="button"
              variant="secondary"
              onClick={onPreviewPayloadClick}
              disabled={isGenerating}
            >
              <FileText className="mr-2 h-4 w-4" />
              Pokaż payload AI
            </Button>
          )}

          {/* Optimize Button */}
          {enableBalanceOptimizerUI && onOptimizeClick && (
            <Button
              type="button"
              variant="outline"
              onClick={onOptimizeClick}
              disabled={isGenerating}
            >
              <TrendingUp className="mr-2 h-4 w-4" />
              Optymalizuj Balans
            </Button>
          )}
        </div>
      </CardHeader>
    </Card>
  );
}
