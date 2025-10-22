"use client";

import React from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Settings, Bot, Shield, TrendingUp, Download, BarChart3, RefreshCw } from 'lucide-react';
import { useFeatureFlags, FeatureFlags } from '@/lib/feature-flags';

export default function FeatureFlagsPage() {
  const [flags, updateFlags, resetFlags] = useFeatureFlags();

  const handleToggleFlag = (flag: keyof FeatureFlags) => {
    updateFlags({ [flag]: !flags[flag] });
  };

  const handleResetFlags = () => {
    resetFlags();
  };

  const flagGroups = [
    {
      title: "AI i generowanie grafiku",
      description: "Funkcje związane z generowaniem grafiku przez AI",
      icon: Bot,
      flags: [
        { key: 'enableAIInputV2' as keyof FeatureFlags, label: 'AIInput v2', description: 'Nowy format danych dla AI' },
        { key: 'enableAIGeneration' as keyof FeatureFlags, label: 'Generowanie AI', description: 'Automatyczne generowanie grafiku przez AI' },
      ]
    },
    {
      title: "Walidacja i auto-fix",
      description: "Funkcje walidacji i automatycznego naprawiania błędów",
      icon: Shield,
      flags: [
        { key: 'enableAutoFix' as keyof FeatureFlags, label: 'Auto-fix', description: 'Automatyczne naprawianie błędów walidacji' },
        { key: 'enableNightShiftRule' as keyof FeatureFlags, label: 'Zasada nocnych zmian', description: 'Walidacja 11h odpoczynku po zmianie nocnej' },
        { key: 'enableValidationPanel' as keyof FeatureFlags, label: 'Panel walidacji', description: 'Wyświetlanie błędów i ostrzeżeń' },
      ]
    },
    {
      title: "Balance Optimizer",
      description: "Funkcje optymalizacji balansu godzin pracowników",
      icon: TrendingUp,
      flags: [
        { key: 'enableBalanceOptimizer' as keyof FeatureFlags, label: 'Balance Optimizer', description: 'Algorytm optymalizacji balansu' },
        { key: 'enableBalanceOptimizerUI' as keyof FeatureFlags, label: 'UI Balance Optimizer', description: 'Interfejs użytkownika dla optymalizacji' },
      ]
    },
    {
      title: "Eksporty",
      description: "Funkcje eksportu danych",
      icon: Download,
      flags: [
        { key: 'enableCSVExport' as keyof FeatureFlags, label: 'Eksport CSV', description: 'Eksport danych do formatu CSV' },
        { key: 'enablePDFExport' as keyof FeatureFlags, label: 'Eksport PDF', description: 'Eksport grafiku do PDF' },
        { key: 'enableQuarterlyLimits' as keyof FeatureFlags, label: 'Limity kwartalne', description: 'Obsługa limitów kwartalnych w eksportach' },
      ]
    },
    {
      title: "Raporty",
      description: "Funkcje raportowania i telemetrii",
      icon: BarChart3,
      flags: [
        { key: 'enableReports' as keyof FeatureFlags, label: 'Raporty', description: 'Strona raportów i telemetrii' },
        { key: 'enableOvertimeReports' as keyof FeatureFlags, label: 'Raporty nadgodzin', description: 'Raporty nadgodzin pracowników' },
        { key: 'enableViolationReports' as keyof FeatureFlags, label: 'Raporty naruszeń', description: 'Raporty naruszeń zasad pracy' },
      ]
    },
    {
      title: "UI/UX",
      description: "Funkcje interfejsu użytkownika",
      icon: Settings,
      flags: [
        { key: 'enableMultiRowShifts' as keyof FeatureFlags, label: 'Multi-row zmiany', description: 'Obsługa wielu wierszy zmian' },
        { key: 'enableTimelineView' as keyof FeatureFlags, label: 'Widok osi czasu', description: 'Widok grafiku jako oś czasu' },
        { key: 'enableChartView' as keyof FeatureFlags, label: 'Widok wykresu', description: 'Widok grafiku jako wykres' },
      ]
    }
  ];

  const enabledCount = Object.values(flags).filter(Boolean).length;
  const totalCount = Object.keys(flags).length;

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Feature Flags
          </CardTitle>
          <CardDescription>
            Zarządzaj funkcjami aplikacji dla bezpiecznego rolloutu. 
            Zmiany są zapisywane lokalnie w przeglądarce.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Podsumowanie */}
          <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
            <div>
              <div className="font-medium">Status funkcji</div>
              <div className="text-sm text-muted-foreground">
                {enabledCount} z {totalCount} funkcji włączonych
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={enabledCount === totalCount ? "default" : "secondary"}>
                {Math.round((enabledCount / totalCount) * 100)}% włączonych
              </Badge>
              <Button variant="outline" size="sm" onClick={handleResetFlags}>
                <RefreshCw className="mr-2 h-4 w-4" />
                Resetuj
              </Button>
            </div>
          </div>

          {/* Ostrzeżenie */}
          <Alert>
            <Settings className="h-4 w-4" />
            <AlertDescription>
              <strong>Uwaga:</strong> Wyłączenie funkcji może wpłynąć na działanie aplikacji. 
              Upewnij się, że rozumiesz konsekwencje przed wprowadzeniem zmian.
            </AlertDescription>
          </Alert>

          {/* Grupy flag */}
          {flagGroups.map((group, groupIndex) => (
            <div key={group.title}>
              <div className="flex items-center gap-3 mb-4">
                <group.icon className="h-5 w-5 text-muted-foreground" />
                <div>
                  <h3 className="font-medium">{group.title}</h3>
                  <p className="text-sm text-muted-foreground">{group.description}</p>
                </div>
              </div>
              
              <div className="space-y-3">
                {group.flags.map((flag) => (
                  <div key={flag.key} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex-1">
                      <Label htmlFor={flag.key} className="font-medium">
                        {flag.label}
                      </Label>
                      <p className="text-sm text-muted-foreground mt-1">
                        {flag.description}
                      </p>
                    </div>
                    <Switch
                      id={flag.key}
                      checked={flags[flag.key]}
                      onCheckedChange={() => handleToggleFlag(flag.key)}
                    />
                  </div>
                ))}
              </div>
              
              {groupIndex < flagGroups.length - 1 && <Separator className="mt-6" />}
            </div>
          ))}

          {/* Informacje o rolloucie */}
          <Card className="bg-blue-50 border-blue-200">
            <CardHeader>
              <CardTitle className="text-blue-900">Strategia rolloutu</CardTitle>
            </CardHeader>
            <CardContent className="text-blue-800">
              <div className="space-y-2 text-sm">
                <p><strong>Etap 1:</strong> Włącz wszystkie funkcje dla testów wewnętrznych</p>
                <p><strong>Etap 2:</strong> Stopniowo włączaj funkcje dla użytkowników beta</p>
                <p><strong>Etap 3:</strong> Pełny rollout dla wszystkich użytkowników</p>
                <p><strong>Etap 4:</strong> Usuń flagi po stabilizacji funkcji</p>
              </div>
            </CardContent>
          </Card>
        </CardContent>
      </Card>
    </div>
  );
}
