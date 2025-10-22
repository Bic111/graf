
"use client";

import React from 'react';
import type { Employee, ScheduleParameters } from '@/lib/types';
import { useFirestore, useCollection, useDoc, useMemoFirebase } from '@/firebase';
import { collection, doc } from 'firebase/firestore';

import { CalendarView } from '@/components/app/calendar-view';
import { StatsCard } from '@/components/app/stats-card';
import { EmployeeList } from '@/components/app/employee-list';
import { SuggestionCard } from '@/components/app/suggestion-card';

export default function DashboardPage() {
  const firestore = useFirestore();

  const employeesCollection = useMemoFirebase(() => firestore ? collection(firestore, 'employees') : null, [firestore]);
  const scheduleParamsRef = useMemoFirebase(() => firestore ? doc(firestore, 'scheduleParameters', 'default') : null, [firestore]);
  
  const { data: employees, isLoading: isLoadingEmployees } = useCollection<Employee>(employeesCollection);
  const { data: scheduleParameters, isLoading: isLoadingParams } = useDoc<ScheduleParameters>(scheduleParamsRef);

  return (
    <div className="grid gap-8 lg:grid-cols-3">
      <div className="lg:col-span-2 space-y-8">
        <CalendarView />
        <SuggestionCard />
      </div>
      <div className="space-y-8">
        <StatsCard employeeCount={employees?.length} />
        <EmployeeList employees={employees} isLoading={isLoadingEmployees} />
      </div>
    </div>
  );
}
