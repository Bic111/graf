"use client"

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { format, addMonths, subMonths, getDaysInMonth, getDay, startOfMonth, getMonth, getYear } from 'date-fns';
import { pl } from 'date-fns/locale';
import { useFirestore, useDoc, useMemoFirebase, useCollection } from '@/firebase';
import { doc, collection } from 'firebase/firestore';
import type { SavedSchedule, Employee } from '@/lib/types';
import Link from 'next/link';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

interface MonthCalendarProps {
    date: Date;
    schedule?: SavedSchedule;
    employees?: Employee[];
}

const MonthCalendar = ({ date, schedule, employees }: MonthCalendarProps) => {
    const monthName = format(date, 'LLLL yyyy', { locale: pl });
    const daysInMonth = getDaysInMonth(date);
    const firstDayOfMonth = startOfMonth(date);
    const startingDayOfWeek = (getDay(firstDayOfMonth) + 6) % 7; // 0 for Monday

    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
    const emptyDays = Array.from({ length: startingDayOfWeek });

    const dayHeaders = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'];

    const hasScheduleForDay = (day: number) => {
        if (!schedule?.schedule) return false;
        const daySchedule = schedule.schedule[day];
        if (!daySchedule) return false;

        // Check if any shift has assigned employees
        return Object.values(daySchedule).some(shift =>
            shift.assignedEmployeeIds && shift.assignedEmployeeIds.length > 0
        );
    };

    const getEmployeesForDay = (day: number) => {
        if (!schedule?.schedule || !employees) return [];
        const daySchedule = schedule.schedule[day];
        if (!daySchedule) return [];

        const shiftNames: { [key: string]: string } = {
            morning: 'Rano',
            middle: 'Środek',
            afternoon: 'Popołudniu',
        };

        const shifts: { shift: string; employees: string[] }[] = [];

        Object.entries(daySchedule).forEach(([shiftKey, shiftData]) => {
            if (shiftData.assignedEmployeeIds && shiftData.assignedEmployeeIds.length > 0) {
                const employeeNames = shiftData.assignedEmployeeIds
                    .map(id => {
                        const emp = employees.find(e => e.id === id);
                        return emp ? `${emp.firstName} ${emp.lastName}` : 'Nieznany';
                    });
                shifts.push({
                    shift: shiftNames[shiftKey] || shiftKey,
                    employees: employeeNames,
                });
            }
        });

        return shifts;
    };

    return (
        <div>
            <h3 className="text-center font-semibold mb-4 capitalize">{monthName}</h3>
            <div className="grid grid-cols-7 gap-2 text-center text-sm text-muted-foreground">
                {dayHeaders.map(day => <div key={day}>{day}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-2 text-center text-sm mt-2">
                {emptyDays.map((_, i) => <div key={`empty-${i}`}></div>)}
                {days.map(day => {
                    const hasSchedule = hasScheduleForDay(day);
                    const isWeekend = (startingDayOfWeek + day - 1) % 7 >= 5;
                    const dayEmployees = getEmployeesForDay(day);

                    if (hasSchedule && dayEmployees.length > 0) {
                        return (
                            <Tooltip key={day}>
                                <TooltipTrigger asChild>
                                    <div
                                        className={`flex items-center justify-center h-8 w-8 rounded-full cursor-pointer hover:bg-accent relative ${
                                            isWeekend ? 'text-red-600 font-semibold' : ''
                                        }`}
                                    >
                                        {day}
                                        <div className="absolute bottom-0.5 w-1 h-1 bg-primary rounded-full"></div>
                                    </div>
                                </TooltipTrigger>
                                <TooltipContent side="top" className="max-w-xs">
                                    <div className="space-y-2">
                                        <p className="font-semibold text-xs">Dzień {day}</p>
                                        {dayEmployees.map((s, idx) => (
                                            <div key={idx} className="text-xs">
                                                <p className="font-medium">{s.shift}:</p>
                                                <ul className="pl-2">
                                                    {s.employees.map((emp, empIdx) => (
                                                        <li key={empIdx}>• {emp}</li>
                                                    ))}
                                                </ul>
                                            </div>
                                        ))}
                                    </div>
                                </TooltipContent>
                            </Tooltip>
                        );
                    }

                    return (
                        <div
                            key={day}
                            className={`flex items-center justify-center h-8 w-8 rounded-full cursor-pointer hover:bg-accent relative ${
                                isWeekend ? 'text-red-600 font-semibold' : ''
                            }`}
                        >
                            {day}
                            {hasSchedule && (
                                <div className="absolute bottom-0.5 w-1 h-1 bg-primary rounded-full"></div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    )
}

export function CalendarView() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const firestore = useFirestore();

  const handlePrevMonth = () => {
    setCurrentDate(subMonths(currentDate, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(addMonths(currentDate, 1));
  };

  const nextMonthDate = addMonths(currentDate, 1);

  // Load schedules for both months
  const currentScheduleId = `${getMonth(currentDate) + 1}-${getYear(currentDate)}`;
  const nextScheduleId = `${getMonth(nextMonthDate) + 1}-${getYear(nextMonthDate)}`;

  const currentScheduleRef = useMemoFirebase(() =>
    firestore ? doc(firestore, 'schedules', currentScheduleId) : null,
    [firestore, currentScheduleId]
  );
  const nextScheduleRef = useMemoFirebase(() =>
    firestore ? doc(firestore, 'schedules', nextScheduleId) : null,
    [firestore, nextScheduleId]
  );

  // Load employees for tooltip
  const employeesCollection = useMemoFirebase(() =>
    firestore ? collection(firestore, 'employees') : null,
    [firestore]
  );

  const { data: currentSchedule } = useDoc<SavedSchedule>(currentScheduleRef);
  const { data: nextSchedule } = useDoc<SavedSchedule>(nextScheduleRef);
  const { data: employees } = useCollection<Employee>(employeesCollection);

  return (
    <TooltipProvider>
      <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="font-semibold text-lg">Aktualny grafik pracy</CardTitle>
        <Link href="/schedule">
          <Button>Zobacz pełny grafik</Button>
        </Link>
      </CardHeader>
      <CardContent>
          <div className="flex items-center justify-between mb-4">
            <Button variant="ghost" size="icon" onClick={handlePrevMonth}>
              <ChevronLeft />
            </Button>
            <div className="flex-1 grid grid-cols-2 gap-8 px-4">
                <MonthCalendar
                  date={currentDate}
                  schedule={currentSchedule || undefined}
                  employees={employees || undefined}
                />
                <MonthCalendar
                  date={nextMonthDate}
                  schedule={nextSchedule || undefined}
                  employees={employees || undefined}
                />
            </div>
            <Button variant="ghost" size="icon" onClick={handleNextMonth}>
              <ChevronRight />
            </Button>
          </div>
      </CardContent>
    </Card>
    </TooltipProvider>
  );
}
