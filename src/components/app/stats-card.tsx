"use client"

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

interface StatsCardProps {
  employeeCount?: number;
}

export function StatsCard({ employeeCount }: StatsCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-semibold text-lg">Kluczowe statystyki</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-4">
        <div className="flex flex-col p-4 bg-accent/50 rounded-lg">
          <span className="text-sm text-muted-foreground">Liczba pracowników</span>
          {employeeCount === undefined ? (
            <Skeleton className="h-8 w-12 mt-1" />
          ) : (
            <span className="text-2xl font-bold">{employeeCount}</span>
          )}
        </div>
        <div className="flex flex-col p-4 bg-accent/50 rounded-lg">
          <span className="text-sm text-muted-foreground">Liczba ról</span>
          <span className="text-2xl font-bold">5</span>
        </div>
      </CardContent>
    </Card>
  );
}
