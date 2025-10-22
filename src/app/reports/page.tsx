"use client";

import React, { useState, useMemo } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CalendarIcon, Download, AlertTriangle, Clock, Users, TrendingUp } from 'lucide-react';
import { format } from 'date-fns';
import { pl } from 'date-fns/locale';
import { DateRange } from 'react-day-picker';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection } from 'firebase/firestore';
import type { Employee, Schedule, EmploymentTypeLimit } from '@/lib/types';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { cn } from '@/lib/utils';

export default function ReportsPage() {
    const [dateRange, setDateRange] = useState<DateRange | undefined>();
    const [reportGenerated, setReportGenerated] = useState(false);
    const [selectedEmployee, setSelectedEmployee] = useState<string>('all');
    const firestore = useFirestore();
    
    // Collections
    const employeesCollection = useMemoFirebase(() => firestore ? collection(firestore, 'employees') : null, [firestore]);
    const schedulesCollection = useMemoFirebase(() => firestore ? collection(firestore, 'schedules') : null, [firestore]);
    const employmentLimitsCollection = useMemoFirebase(() => firestore ? collection(firestore, 'employmentTypeLimits') : null, [firestore]);
    
    const { data: employees, isLoading: isLoadingEmployees } = useCollection<Employee>(employeesCollection);
    const { data: schedules, isLoading: isLoadingSchedules } = useCollection<Schedule>(schedulesCollection);
    const { data: employmentLimits, isLoading: isLoadingLimits } = useCollection<EmploymentTypeLimit>(employmentLimitsCollection);

    // Helper functions
    const getEmployeeMonthlyLimit = (employee: Employee): number => {
        const limit = employmentLimits?.find(l => l.etat === parseFloat(employee.etat.replace(',', '.')));
        return limit?.monthlyMax || 160;
    };

    const getEmployeeWeeklyLimit = (employee: Employee): number => {
        const limit = employmentLimits?.find(l => l.etat === parseFloat(employee.etat.replace(',', '.')));
        return limit?.weeklyMax || 40;
    };

    const getEmployeeQuarterlyLimit = (employee: Employee): number => {
        const limit = employmentLimits?.find(l => l.etat === parseFloat(employee.etat.replace(',', '.')));
        return limit?.quarterlyMax || 480;
    };

    // Report data calculations
    const overtimeReport = useMemo(() => {
        if (!employees || !employmentLimits || !reportGenerated) return [];
        
        return employees
            .filter(emp => selectedEmployee === 'all' || emp.id === selectedEmployee)
            .map(employee => {
                const monthlyLimit = getEmployeeMonthlyLimit(employee);
                const weeklyLimit = getEmployeeWeeklyLimit(employee);
                const quarterlyLimit = getEmployeeQuarterlyLimit(employee);
                
                // Mock data - in real implementation, calculate from schedules
                const totalHours = Math.floor(Math.random() * (200 - 100 + 1) + 100);
                const overtime = Math.max(0, totalHours - monthlyLimit);
                const weeklyOvertime = Math.max(0, totalHours - weeklyLimit);
                const quarterlyOvertime = Math.max(0, totalHours - quarterlyLimit);
                
                return {
                    id: employee.id,
                    name: `${employee.firstName} ${employee.lastName}`,
                    role: employee.role,
                    etat: employee.etat,
                    totalHours,
                    monthlyLimit,
                    weeklyLimit,
                    quarterlyLimit,
                    overtime,
                    weeklyOvertime,
                    quarterlyOvertime,
                    percentageUtilization: (totalHours / monthlyLimit * 100)
                };
            });
    }, [employees, employmentLimits, selectedEmployee, reportGenerated]);

    const nightShiftViolations = useMemo(() => {
        if (!employees || !reportGenerated) return [];
        
        return employees
            .filter(emp => selectedEmployee === 'all' || emp.id === selectedEmployee)
            .map(employee => ({
                id: employee.id,
                name: `${employee.firstName} ${employee.lastName}`,
                role: employee.role,
                violations: Math.floor(Math.random() * 5), // Mock data
                lastViolation: '2025-01-15' // Mock data
            }));
    }, [employees, selectedEmployee, reportGenerated]);

    const restViolations = useMemo(() => {
        if (!employees || !reportGenerated) return [];
        
        return employees
            .filter(emp => selectedEmployee === 'all' || emp.id === selectedEmployee)
            .map(employee => ({
                id: employee.id,
                name: `${employee.firstName} ${employee.lastName}`,
                role: employee.role,
                dailyRestViolations: Math.floor(Math.random() * 3), // Mock data
                weeklyRestViolations: Math.floor(Math.random() * 2), // Mock data
                totalViolations: Math.floor(Math.random() * 5) // Mock data
            }));
    }, [employees, selectedEmployee, reportGenerated]);

    const monthlySummary = useMemo(() => {
        if (!overtimeReport.length) return null;
        
        const totalHours = overtimeReport.reduce((sum, emp) => sum + emp.totalHours, 0);
        const totalOvertime = overtimeReport.reduce((sum, emp) => sum + emp.overtime, 0);
        const avgUtilization = overtimeReport.reduce((sum, emp) => sum + emp.percentageUtilization, 0) / overtimeReport.length;
        const employeesWithOvertime = overtimeReport.filter(emp => emp.overtime > 0).length;
        
        return {
            totalHours,
            totalOvertime,
            avgUtilization,
            employeesWithOvertime,
            totalEmployees: overtimeReport.length
        };
    }, [overtimeReport]);

    const handleGenerateReport = () => {
        if(dateRange?.from && dateRange.to) {
            setReportGenerated(true);
        }
    }


    return (
        <div className="grid gap-6">
            <Card>
                <CardHeader>
                    <CardTitle className="font-headline">Raporty i telemetria</CardTitle>
                    <CardDescription>Wygeneruj szczegółowe raporty godzin pracy, naruszeń i podsumowania miesięczne.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="flex items-center gap-4">
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button
                                    id="date"
                                    variant={"outline"}
                                    className={cn(
                                        "w-[300px] justify-start text-left font-normal",
                                        !dateRange && "text-muted-foreground"
                                    )}
                                >
                                    <CalendarIcon className="mr-2 h-4 w-4" />
                                    {dateRange?.from ? (
                                        dateRange.to ? (
                                            <>
                                                {format(dateRange.from, "LLL dd, y", { locale: pl })} -{" "}
                                                {format(dateRange.to, "LLL dd, y", { locale: pl })}
                                            </>
                                        ) : (
                                            format(dateRange.from, "LLL dd, y")
                                        )
                                    ) : (
                                        <span>Wybierz zakres dat</span>
                                    )}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start">
                                <Calendar
                                    initialFocus
                                    mode="range"
                                    defaultMonth={dateRange?.from}
                                    selected={dateRange}
                                    onSelect={setDateRange}
                                    numberOfMonths={2}
                                    locale={pl}
                                />
                            </PopoverContent>
                        </Popover>
                        <Button onClick={handleGenerateReport} disabled={!dateRange?.from || !dateRange.to}>
                            Generuj raport
                        </Button>
                    </div>

                    {reportGenerated && (
                        <Tabs defaultValue="overtime" className="w-full">
                            <TabsList className="grid w-full grid-cols-4">
                                <TabsTrigger value="overtime">
                                    <TrendingUp className="mr-2 h-4 w-4" />
                                    Nadgodziny
                                </TabsTrigger>
                                <TabsTrigger value="night-shifts">
                                    <AlertTriangle className="mr-2 h-4 w-4" />
                                    Nocne zmiany
                                </TabsTrigger>
                                <TabsTrigger value="rest-violations">
                                    <Clock className="mr-2 h-4 w-4" />
                                    Odpoczynek
                                </TabsTrigger>
                                <TabsTrigger value="summary">
                                    <Users className="mr-2 h-4 w-4" />
                                    Podsumowanie
                                </TabsTrigger>
                            </TabsList>

                            <TabsContent value="overtime" className="space-y-4">
                                <Card>
                                    <CardHeader className="flex flex-row items-center justify-between">
                                        <div>
                                            <CardTitle>Raport nadgodzin</CardTitle>
                                            <CardDescription>Szczegółowe informacje o nadgodzinach pracowników</CardDescription>
                                        </div>
                                        <Button variant="outline" size="sm" disabled={overtimeReport.length === 0}>
                                            <Download className="mr-2 h-4 w-4" />
                                            Pobierz CSV
                                        </Button>
                                    </CardHeader>
                                    <CardContent>
                                        {isLoadingEmployees || isLoadingLimits ? (
                                            <div className="space-y-2">
                                                <Skeleton className="h-4 w-full" />
                                                <Skeleton className="h-4 w-full" />
                                                <Skeleton className="h-4 w-full" />
                                            </div>
                                        ) : (
                                            <Table>
                                                <TableHeader>
                                                    <TableRow>
                                                        <TableHead>Pracownik</TableHead>
                                                        <TableHead>Etat</TableHead>
                                                        <TableHead>Razem godzin</TableHead>
                                                        <TableHead>Limit miesięczny</TableHead>
                                                        <TableHead>Nadgodziny</TableHead>
                                                        <TableHead>Wykorzystanie</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {overtimeReport.map((employee) => (
                                                        <TableRow key={employee.id}>
                                                            <TableCell className="font-medium">{employee.name}</TableCell>
                                                            <TableCell>{employee.etat}</TableCell>
                                                            <TableCell>{employee.totalHours}h</TableCell>
                                                            <TableCell>{employee.monthlyLimit}h</TableCell>
                                                            <TableCell>
                                                                <Badge variant={employee.overtime > 0 ? "destructive" : "default"}>
                                                                    {employee.overtime}h
                                                                </Badge>
                                                            </TableCell>
                                                            <TableCell>{employee.percentageUtilization.toFixed(1)}%</TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        )}
                                    </CardContent>
                                </Card>
                            </TabsContent>

                            <TabsContent value="night-shifts" className="space-y-4">
                                <Card>
                                    <CardHeader>
                                        <CardTitle>Naruszenia zasad nocnych zmian</CardTitle>
                                        <CardDescription>Pracownicy z naruszeniami zasady 11h odpoczynku po zmianie nocnej</CardDescription>
                                    </CardHeader>
                                    <CardContent>
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    <TableHead>Pracownik</TableHead>
                                                    <TableHead>Rola</TableHead>
                                                    <TableHead>Liczba naruszeń</TableHead>
                                                    <TableHead>Ostatnie naruszenie</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {nightShiftViolations.map((employee) => (
                                                    <TableRow key={employee.id}>
                                                        <TableCell className="font-medium">{employee.name}</TableCell>
                                                        <TableCell>{employee.role}</TableCell>
                                                        <TableCell>
                                                            <Badge variant={employee.violations > 0 ? "destructive" : "default"}>
                                                                {employee.violations}
                                                            </Badge>
                                                        </TableCell>
                                                        <TableCell>{employee.lastViolation}</TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </CardContent>
                                </Card>
                            </TabsContent>

                            <TabsContent value="rest-violations" className="space-y-4">
                                <Card>
                                    <CardHeader>
                                        <CardTitle>Naruszenia zasad odpoczynku</CardTitle>
                                        <CardDescription>Naruszenia 11h odpoczynku dobowego i 35h odpoczynku tygodniowego</CardDescription>
                                    </CardHeader>
                                    <CardContent>
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    <TableHead>Pracownik</TableHead>
                                                    <TableHead>Rola</TableHead>
                                                    <TableHead>Naruszenia dobowe</TableHead>
                                                    <TableHead>Naruszenia tygodniowe</TableHead>
                                                    <TableHead>Razem</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {restViolations.map((employee) => (
                                                    <TableRow key={employee.id}>
                                                        <TableCell className="font-medium">{employee.name}</TableCell>
                                                        <TableCell>{employee.role}</TableCell>
                                                        <TableCell>
                                                            <Badge variant={employee.dailyRestViolations > 0 ? "destructive" : "default"}>
                                                                {employee.dailyRestViolations}
                                                            </Badge>
                                                        </TableCell>
                                                        <TableCell>
                                                            <Badge variant={employee.weeklyRestViolations > 0 ? "destructive" : "default"}>
                                                                {employee.weeklyRestViolations}
                                                            </Badge>
                                                        </TableCell>
                                                        <TableCell>
                                                            <Badge variant={employee.totalViolations > 0 ? "destructive" : "default"}>
                                                                {employee.totalViolations}
                                                            </Badge>
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </CardContent>
                                </Card>
                            </TabsContent>

                            <TabsContent value="summary" className="space-y-4">
                                <Card>
                                    <CardHeader>
                                        <CardTitle>Podsumowanie miesięczne</CardTitle>
                                        <CardDescription>Ogólne statystyki wykorzystania godzin pracy</CardDescription>
                                    </CardHeader>
                                    <CardContent>
                                        {monthlySummary && (
                                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                                <div className="text-center">
                                                    <div className="text-2xl font-bold">{monthlySummary.totalHours}h</div>
                                                    <div className="text-sm text-muted-foreground">Razem godzin</div>
                                                </div>
                                                <div className="text-center">
                                                    <div className="text-2xl font-bold text-red-600">{monthlySummary.totalOvertime}h</div>
                                                    <div className="text-sm text-muted-foreground">Nadgodziny</div>
                                                </div>
                                                <div className="text-center">
                                                    <div className="text-2xl font-bold">{monthlySummary.avgUtilization.toFixed(1)}%</div>
                                                    <div className="text-sm text-muted-foreground">Średnie wykorzystanie</div>
                                                </div>
                                                <div className="text-center">
                                                    <div className="text-2xl font-bold">{monthlySummary.employeesWithOvertime}/{monthlySummary.totalEmployees}</div>
                                                    <div className="text-sm text-muted-foreground">Z nadgodzinami</div>
                                                </div>
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            </TabsContent>
                        </Tabs>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}

    