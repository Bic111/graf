"use client";

import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { CheckCircle, XCircle, ArrowRight, Clock, Users, TrendingUp } from "lucide-react";
import type { OptimizationResult } from "@/lib/optimization/balance-optimizer";

interface BalanceOptimizerPanelProps {
  optimizationResult: OptimizationResult | null;
  onAccept: () => void;
  onReject: () => void;
  isLoading?: boolean;
}

export function BalanceOptimizerPanel({ 
  optimizationResult, 
  onAccept, 
  onReject, 
  isLoading = false 
}: BalanceOptimizerPanelProps) {
  if (!optimizationResult) {
    return null;
  }

  const { moveCount, movesApplied, employeeBalances } = optimizationResult;

  if (moveCount === 0) {
    return (
      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Optymalizacja Balansu
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Alert>
            <CheckCircle className="h-4 w-4" />
            <AlertDescription>
              Grafik jest już zoptymalizowany! Nie znaleziono możliwości poprawy balansu godzin pracowników.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mt-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5" />
          Optymalizacja Balansu
          <Badge variant="secondary">{moveCount} przesunięć</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Podsumowanie zmian */}
        <div>
          <h4 className="font-medium mb-2 flex items-center gap-2">
            <ArrowRight className="h-4 w-4" />
            Proponowane przesunięcia
          </h4>
          <div className="space-y-2">
            {movesApplied.map((move, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="text-sm font-medium">
                    Dzień {move.day}, {move.shift === 'morning' ? 'Rano' : move.shift === 'middle' ? 'Środek' : 'Popołudniu'}
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  <div className="text-sm">
                    <span className="font-medium">{move.fromEmployeeId}</span>
                    <span className="text-muted-foreground"> → </span>
                    <span className="font-medium">{move.toEmployeeId}</span>
                  </div>
                </div>
                <Badge variant="outline" className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {move.hoursTransferred}h
                </Badge>
              </div>
            ))}
          </div>
        </div>

        <Separator />

        {/* Balans pracowników */}
        <div>
          <h4 className="font-medium mb-2 flex items-center gap-2">
            <Users className="h-4 w-4" />
            Balans godzin pracowników
          </h4>
          <div className="space-y-2">
            {employeeBalances.map((balance) => (
              <div key={balance.employeeId} className="flex items-center justify-between p-2 rounded-lg bg-muted/30">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{balance.employeeName}</span>
                  {balance.moved && (
                    <Badge variant="default" className="text-xs">Zmieniony</Badge>
                  )}
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <span className="text-muted-foreground">
                    {balance.currentHours}h / {balance.targetHours}h
                  </span>
                  <Badge 
                    variant={balance.deviation > 0 ? "destructive" : balance.deviation < 0 ? "secondary" : "default"}
                    className="text-xs"
                  >
                    {balance.deviation > 0 ? '+' : ''}{balance.deviation}h
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </div>

        <Separator />

        {/* Przyciski akcji */}
        <div className="flex gap-2 justify-end">
          <Button 
            variant="outline" 
            onClick={onReject}
            disabled={isLoading}
          >
            <XCircle className="mr-2 h-4 w-4" />
            Odrzuć
          </Button>
          <Button 
            onClick={onAccept}
            disabled={isLoading}
          >
            <CheckCircle className="mr-2 h-4 w-4" />
            Zaakceptuj zmiany
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
