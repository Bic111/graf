'use client';

import React, { useMemo, useState } from 'react';
import type { Employee, Schedule, EmploymentTypeLimit, ScheduleParameters, ShiftRow } from '@/lib/types';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { getDaysInMonth, parseISO, isWithinInterval, startOfMonth, endOfMonth, getDay, differenceInMinutes } from 'date-fns';

interface Props {
  schedule: Schedule | null;
  employees: Employee[] | null;
  currentDate: Date;
  employmentLimits?: EmploymentTypeLimit[] | null;
  scheduleParams?: ScheduleParameters | null;
}

interface EmployeeStats {
  employeeId: string;
  firstName: string;
  lastName: string;
  etat: string;
  totalHours: number;
  weeklyCapacity: number;
  monthlyCapacity: number;
  utilizationPercent: number;
  isOvertime: boolean;
}

/**
 * Oblicza liczbę godzin dla zmiany bazując na start/end time lub explicit hours
 */
function calculateShiftHours(start: string, end: string, hours?: number): number {
  if (hours !== undefined) {
    return hours;
  }

  const [startHour, startMinute] = start.split(':').map(Number);
  const [endHour, endMinute] = end.split(':').map(Number);

  const baseDate = new Date(2000, 0, 1);
  const startDate = new Date(baseDate.getTime());
  startDate.setHours(startHour, startMinute, 0, 0);

  const endDate = new Date(baseDate.getTime());
  endDate.setHours(endHour, endMinute, 0, 0);

  let calculatedHours = differenceInMinutes(endDate, startDate) / 60;
  if (calculatedHours < 0) calculatedHours += 24; // Obsługa nocnych zmian

  return calculatedHours;
}

export function EmployeeChartView({ schedule, employees, currentDate, employmentLimits, scheduleParams }: Props) {
  const [sortBy, setSortBy] = useState<'name' | 'hours' | 'overtime'>('name');

  const employeeStats = useMemo<EmployeeStats[]>(() => {
    if (!schedule || !employees || !employmentLimits) return [];

    const daysInMonth = getDaysInMonth(currentDate);

    return employees
      .map((employee) => {
        let totalHours = 0;

        // Calculate total hours from schedule - oblicz rzeczywiste godziny
        for (let day = 1; day <= daysInMonth; day++) {
          const daySchedule = schedule[day];
          if (!daySchedule) continue;

          const shiftDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
          const dayOfWeek = getDay(shiftDate); // 0 = Sunday, 1 = Monday, ...
          const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
          const dayName = dayNames[dayOfWeek] as keyof ScheduleParameters;

          for (const shiftKey in daySchedule) {
            if (daySchedule[shiftKey].assignedEmployeeIds.includes(employee.id)) {
              // Pobierz ustawienia dla tego dnia i zmiany z scheduleParams
              if (scheduleParams && scheduleParams[dayName]) {
                const daySettings = scheduleParams[dayName] as any;

                let shiftHours = 0;

                // Nowa struktura z rows
                if (daySettings && daySettings.rows && Array.isArray(daySettings.rows)) {
                  // Iteruj po wierszach i szukaj prawidłowego shiftu
                  for (const row of daySettings.rows) {
                    const shift = row[shiftKey as keyof ShiftRow];
                    if (shift) {
                      shiftHours = calculateShiftHours(shift.start, shift.end, shift.hours);
                      break; // Użyj pierwszego znalezionego wiersza
                    }
                  }
                }
                // Stara struktura
                else if (daySettings && daySettings[shiftKey]) {
                  const shift = daySettings[shiftKey];
                  shiftHours = calculateShiftHours(shift.start, shift.end, shift.hours);
                }

                totalHours += shiftHours;
              }
            }
          }
        }

        // Get employment limit for this employee
        const limit = employmentLimits.find((l) => {
          const etatStr = employee.etat === 'Pełen' ? '1' : employee.etat === '0,75' ? '0.75' : employee.etat;
          return Math.abs(l.etat - parseFloat(etatStr)) < 0.01;
        });

        const monthlyCapacity = limit?.monthlyMax || 160;
        const weeklyCapacity = limit?.weeklyMax || 40;
        const utilizationPercent = (totalHours / monthlyCapacity) * 100;
        const isOvertime = utilizationPercent > 100;

        return {
          employeeId: employee.id,
          firstName: employee.firstName,
          lastName: employee.lastName,
          etat: employee.etat,
          totalHours,
          weeklyCapacity,
          monthlyCapacity,
          utilizationPercent,
          isOvertime,
        };
      })
      .sort((a, b) => {
        if (sortBy === 'name') {
          return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`);
        } else if (sortBy === 'hours') {
          return b.totalHours - a.totalHours;
        } else if (sortBy === 'overtime') {
          return b.utilizationPercent - a.utilizationPercent;
        }
        return 0;
      });
  }, [schedule, employees, employmentLimits, currentDate, scheduleParams, sortBy]);

  const totalStats = useMemo(() => {
    const total = employeeStats.reduce(
      (acc, stat) => ({
        totalHours: acc.totalHours + stat.totalHours,
        totalCapacity: acc.totalCapacity + stat.monthlyCapacity,
      }),
      { totalHours: 0, totalCapacity: 0 }
    );
    return {
      ...total,
      utilizationPercent: (total.totalHours / total.totalCapacity) * 100,
    };
  }, [employeeStats]);

  if (!schedule || !employees || !employmentLimits) {
    return <p className="text-center text-muted-foreground py-12">Brak danych do wyświetlenia wykresu.</p>;
  }

  const billableHours = employeeStats.reduce((sum, stat) => sum + Math.min(stat.totalHours, stat.monthlyCapacity), 0);
  const nonBillableHours = employeeStats.reduce((sum, stat) => sum + Math.max(0, stat.totalHours - stat.monthlyCapacity), 0);

  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="bg-gradient-to-br from-blue-50 to-blue-100">
          <CardContent className="pt-4">
            <div className="text-2xl font-bold text-blue-900">{totalStats.totalHours.toFixed(1)}</div>
            <p className="text-xs text-blue-700">Razem godzin</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-purple-50 to-purple-100">
          <CardContent className="pt-4">
            <div className="text-2xl font-bold text-purple-900">{totalStats.totalCapacity.toFixed(0)}</div>
            <p className="text-xs text-purple-700">Maks. godziny</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-emerald-50 to-emerald-100">
          <CardContent className="pt-4">
            <div className="text-2xl font-bold text-emerald-900">{billableHours.toFixed(1)}</div>
            <p className="text-xs text-emerald-700">Fakturowane</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-amber-50 to-amber-100">
          <CardContent className="pt-4">
            <div className="text-2xl font-bold text-amber-900">{nonBillableHours.toFixed(1)}</div>
            <p className="text-xs text-amber-700">Nadgodziny</p>
          </CardContent>
        </Card>
      </div>

      {/* Overall Progress */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Wykorzystanie godzin</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Progress
            value={Math.min(totalStats.utilizationPercent, 100)}
            className="h-2"
          />
          <p className="text-xs text-muted-foreground">
            {totalStats.utilizationPercent.toFixed(1)}% ({totalStats.totalHours.toFixed(1)}h / {totalStats.totalCapacity.toFixed(0)}h)
          </p>
        </CardContent>
      </Card>

      {/* Employees List */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-base">Pracownicy</CardTitle>
            <CardDescription>Wykorzystanie czasu pracy</CardDescription>
          </div>
          <Select value={sortBy} onValueChange={(value: any) => setSortBy(value)}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Sortuj" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name">Alfabetycznie</SelectItem>
              <SelectItem value="hours">Po godzinach</SelectItem>
              <SelectItem value="overtime">Po przewyżeniu</SelectItem>
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {employeeStats.map((stat) => (
              <div
                key={stat.employeeId}
                className={cn(
                  'border rounded-lg p-3 transition-colors',
                  stat.isOvertime ? 'bg-red-50 border-red-200' : 'bg-background hover:bg-muted/50'
                )}
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm">
                      {stat.firstName} {stat.lastName}
                      <span className="ml-2 text-xs text-muted-foreground">({stat.etat})</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {stat.totalHours.toFixed(1)}h / {stat.monthlyCapacity}h
                      {stat.isOvertime && (
                        <span className="ml-2 font-semibold text-red-600">
                          +{(stat.totalHours - stat.monthlyCapacity).toFixed(1)}h nadgodzin
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="font-bold text-sm">{stat.utilizationPercent.toFixed(0)}%</p>
                  </div>
                </div>
                <Progress
                  value={Math.min(stat.utilizationPercent, 100)}
                  className={cn('h-2', stat.isOvertime ? 'bg-red-100' : '')}
                />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
