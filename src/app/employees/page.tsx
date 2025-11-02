"use client";

import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { CalendarIcon, File, ListFilter, MoreHorizontal, PlusCircle, Trash2 } from 'lucide-react';
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { pl } from "date-fns/locale";

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter, SheetClose } from '@/components/ui/sheet';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { toFTE, fteToDisplayString } from '@/lib/utils';
import type { Employee, LeaveRequest, SickLeave, FTE } from '@/lib/types';
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from '@/components/ui/skeleton';

import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { setDocumentNonBlocking, addDocumentNonBlocking, deleteDocumentNonBlocking, updateDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { toDate } from '@/lib/date-utils';

const employeeSchema = z.object({
    firstName: z.string().min(2, "Imię musi mieć co najmniej 2 znaki."),
    lastName: z.string().min(2, "Nazwisko musi mieć co najmniej 2 znaki."),
    role: z.enum(['Kierownik', 'Z-ca kierownika', 'Kasjer', 'SSK']),
    status: z.enum(['Aktywny', 'Na urlopie', 'Chorobowe']),
    etat: z.coerce.number()
        .refine((val) => val === 1 || val === 0.75 || val === 0.5 || val === 0.25, {
            message: "Etat musi być jedną z wartości: 1, 0.75, 0.5, 0.25"
        }),
});

const dateRangeSchema = z.object({
    from: z.date({ required_error: "Musisz wybrać datę początkową." }),
    to: z.date({ required_error: "Musisz wybrać datę końcową." }),
});

const leaveSchema = z.object({
    employeeId: z.string().min(1, "Musisz wybrać pracownika."),
    dateRange: dateRangeSchema,
    reason: z.string().optional(),
});

const sickLeaveSchema = z.object({
    employeeId: z.string().min(1, "Musisz wybrać pracownika."),
    dateRange: dateRangeSchema,
    notes: z.string().optional(),
});

export default function EmployeesPage() {
    const searchParams = useSearchParams();
    const tab = searchParams.get('tab');
    const [activeTab, setActiveTab] = useState(tab || "all");
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
    const { toast } = useToast();
    const firestore = useFirestore();

    const employeesCollection = useMemoFirebase(() => firestore ? collection(firestore, 'employees'): null, [firestore]);
    const leavesCollection = useMemoFirebase(() => firestore ? collection(firestore, 'leaveRequests') : null, [firestore]);
    const sickLeavesCollection = useMemoFirebase(() => firestore ? collection(firestore, 'sickLeave') : null, [firestore]);
    
    const { data: employees, isLoading: isLoadingEmployees } = useCollection<Employee>(employeesCollection);
    const { data: leaves, isLoading: isLoadingLeaves } = useCollection<LeaveRequest>(leavesCollection);
    const { data: sickLeaves, isLoading: isLoadingSickLeaves } = useCollection<SickLeave>(sickLeavesCollection);

    const employeeForm = useForm<z.infer<typeof employeeSchema>>({
        resolver: zodResolver(employeeSchema),
        defaultValues: { firstName: "", lastName: "", role: "Kasjer", status: "Aktywny", etat: 1 },
    });

    const leaveForm = useForm<z.infer<typeof leaveSchema>>({
        resolver: zodResolver(leaveSchema),
    });

    const sickLeaveForm = useForm<z.infer<typeof sickLeaveSchema>>({
        resolver: zodResolver(sickLeaveSchema),
    });

    useEffect(() => {
        const newTab = searchParams.get('tab');
        if (newTab) {
            setActiveTab(newTab);
        }
    }, [searchParams]);

    const handleAddNew = () => {
        setEditingEmployee(null);
        employeeForm.reset({ firstName: "", lastName: "", role: "Kasjer", status: "Aktywny", etat: 1 });
        setIsSheetOpen(true);
    };

    const handleEdit = (employee: Employee) => {
        setEditingEmployee(employee);
        employeeForm.reset({
            firstName: employee.firstName,
            lastName: employee.lastName,
            role: employee.role,
            status: employee.status,
            etat: employee.etat,
        });
        setIsSheetOpen(true);
    };

    const handleDelete = async (id: string) => {
        if (!firestore) return;
        const docRef = doc(firestore, 'employees', id);
        try {
            await deleteDocumentNonBlocking(docRef);
            toast({
                title: "Pracownik usunięty",
                description: "Dane pracownika zostały usunięte.",
            });
        } catch (error) {
            toast({
                title: "Błąd",
                description: "Nie udało się usunąć pracownika. Spróbuj ponownie.",
                variant: "destructive"
            });
        }
    };

    const onEmployeeSubmit = (values: z.infer<typeof employeeSchema>) => {
        if (!firestore || !employeesCollection) return;
        try {
            if (editingEmployee) {
                const docRef = doc(firestore, 'employees', editingEmployee.id);
                updateDocumentNonBlocking(docRef, { ...values, etat: values.etat as FTE });
                toast({
                    title: "Pracownik zaktualizowany",
                    description: "Dane pracownika zostały pomyślnie zaktualizowane.",
                });
            } else {
                const newEmployee = {
                    ...values,
                    etat: values.etat as FTE,
                    skills: []
                };
                addDocumentNonBlocking(employeesCollection, newEmployee);
                toast({
                    title: "Pracownik dodany",
                    description: "Nowy pracownik został pomyślnie dodany.",
                });
            }
            setIsSheetOpen(false);
            employeeForm.reset();
        } catch (error) {
            toast({
                title: "Błąd",
                description: error instanceof Error ? error.message : "Nie udało się zapisać pracownika",
                variant: "destructive"
            });
        }
    };

    const onLeaveSubmit = (values: z.infer<typeof leaveSchema>) => {
        if (!firestore || !leavesCollection) return;

        try {
            // Check for conflicts with approved sick leaves
            const conflictingSickLeave = sickLeaves?.find(sickLeave => {
                if (sickLeave.employeeId !== values.employeeId || sickLeave.status !== 'approved') return false;

                const sickStart = toDate(sickLeave.startDate);
                const sickEnd = toDate(sickLeave.endDate);
                const leaveStart = values.dateRange.from;
                const leaveEnd = values.dateRange.to;

                // Check if date ranges overlap (with null checks)
                if (!sickStart || !sickEnd) return false;
                return (leaveStart <= sickEnd && leaveEnd >= sickStart);
            });

            if (conflictingSickLeave) {
                const conflictStart = toDate(conflictingSickLeave.startDate);
                const conflictEnd = toDate(conflictingSickLeave.endDate);
                if (conflictStart && conflictEnd) {
                    toast({
                        title: "Konflikt ze zwolnieniem lekarskim",
                        description: `Nie można dodać urlopu. Pracownik ma już zarejestrowane zwolnienie lekarskie od ${format(conflictStart, "PPP", {locale: pl})} do ${format(conflictEnd, "PPP", {locale: pl})}.`,
                        variant: "destructive",
                    });
                    return;
                }
            }

            const newLeave = {
                employeeId: values.employeeId,
                startDate: values.dateRange.from,
                endDate: values.dateRange.to,
                status: 'approved', // Default to approved for simplicity
                reason: values.reason || 'Urlop',
            };
            addDocumentNonBlocking(leavesCollection, newLeave);

            toast({
                title: "Dodano urlop",
                description: `Zaplanowano urlop dla pracownika od ${format(values.dateRange.from, "PPP", {locale: pl})} do ${format(values.dateRange.to, "PPP", {locale: pl})}.`,
            });

            leaveForm.reset({ employeeId: '', reason: '', dateRange: undefined });
        } catch (error) {
            toast({
                title: "Błąd",
                description: error instanceof Error ? error.message : "Nie udało się dodać urlopu",
                variant: "destructive"
            });
        }
    };

    const onSickLeaveSubmit = (values: z.infer<typeof sickLeaveSchema>) => {
        if (!firestore || !sickLeavesCollection) return;

        try {
            // Check for conflicts with approved leave requests
            const conflictingLeave = leaves?.find(leave => {
                if (leave.employeeId !== values.employeeId || leave.status !== 'approved') return false;

                const leaveStart = toDate(leave.startDate);
                const leaveEnd = toDate(leave.endDate);
                const sickStart = values.dateRange.from;
                const sickEnd = values.dateRange.to;

                // Check if date ranges overlap (with null checks)
                if (!leaveStart || !leaveEnd) return false;
                return (sickStart <= leaveEnd && sickEnd >= leaveStart);
            });

            if (conflictingLeave) {
                const conflictStart = toDate(conflictingLeave.startDate);
                const conflictEnd = toDate(conflictingLeave.endDate);
                if (conflictStart && conflictEnd) {
                    toast({
                        title: "Konflikt z urlopem",
                        description: `Nie można dodać zwolnienia. Pracownik ma już zatwierdzony urlop od ${format(conflictStart, "PPP", {locale: pl})} do ${format(conflictEnd, "PPP", {locale: pl})}.`,
                        variant: "destructive",
                    });
                    return;
                }
            }

            const newSickLeave = {
                employeeId: values.employeeId,
                startDate: values.dateRange.from,
                endDate: values.dateRange.to,
                status: 'approved', // Default to approved
                notes: values.notes || 'Zwolnienie lekarskie',
                createdAt: new Date(),
            };
            addDocumentNonBlocking(sickLeavesCollection, newSickLeave);

            toast({
                title: "Dodano zwolnienie lekarskie",
                description: `Zarejestrowano zwolnienie dla pracownika od ${format(values.dateRange.from, "PPP", {locale: pl})} do ${format(values.dateRange.to, "PPP", {locale: pl})}.`,
            });

            sickLeaveForm.reset({ employeeId: '', notes: '', dateRange: undefined });
        } catch (error) {
            toast({
                title: "Błąd",
                description: error instanceof Error ? error.message : "Nie udało się dodać zwolnienia lekarskiego",
                variant: "destructive"
            });
        }
    };

    const deleteLeave = async (leaveId: string) => {
        if (!firestore) return;
        const docRef = doc(firestore, 'leaveRequests', leaveId);
        try {
            await deleteDocumentNonBlocking(docRef);
            toast({
                title: "Usunięto urlop",
                description: "Urlop został usunięty z grafiku.",
            });
        } catch (error) {
            toast({
                title: "Błąd",
                description: "Nie udało się usunąć urlopu. Spróbuj ponownie.",
                variant: "destructive"
            });
        }
    }
    
    const deleteSickLeave = async (sickLeaveId: string) => {
        if (!firestore) return;
        const docRef = doc(firestore, 'sickLeave', sickLeaveId);
        try {
            await deleteDocumentNonBlocking(docRef);
            toast({
                title: "Usunięto zwolnienie",
                description: "Zwolnienie lekarskie zostało usunięte.",
            });
        } catch (error) {
            toast({
                title: "Błąd",
                description: "Nie udało się usunąć zwolnienia. Spróbuj ponownie.",
                variant: "destructive"
            });
        }
    }

    const allLeaves = useMemo(() => {
        if (!leaves || !employees) return [];
        return leaves.map(leave => {
            const employee = employees.find(e => e.id === leave.employeeId);
            const startDate = toDate(leave.startDate);
            const endDate = toDate(leave.endDate);
            return {
                ...leave,
                employeeName: employee ? `${employee.firstName} ${employee.lastName}` : 'Nieznany',
                startDate: startDate || new Date(),
                endDate: endDate || new Date(),
            };
        });
    }, [leaves, employees]);

    const allSickLeaves = useMemo(() => {
        if (!sickLeaves || !employees) return [];
        return sickLeaves.map(sickLeave => {
            const employee = employees.find(e => e.id === sickLeave.employeeId);
            const startDate = toDate(sickLeave.startDate);
            const endDate = toDate(sickLeave.endDate);
            return {
                ...sickLeave,
                employeeName: employee ? `${employee.firstName} ${employee.lastName}` : 'Nieznany',
                startDate: startDate || new Date(),
                endDate: endDate || new Date(),
            };
        });
    }, [sickLeaves, employees]);


    const renderEmployeeRows = () => {
        if (isLoadingEmployees) {
            return Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                    <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-20 rounded-full" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                    <TableCell><Skeleton className="h-8 w-8" /></TableCell>
                </TableRow>
            ));
        }

        return (employees || []).map(employee => (
            <TableRow key={employee.id}>
                <TableCell className="font-medium">{employee.firstName} {employee.lastName}</TableCell>
                <TableCell>{employee.role}</TableCell>
                <TableCell>
                    <Badge variant={employee.status === 'Aktywny' ? 'default' : 'secondary'} className={employee.status === 'Aktywny' ? 'bg-green-600' : ''}>
                        {employee.status}
                    </Badge>
                </TableCell>
                <TableCell>{fteToDisplayString(employee.etat)}</TableCell>
                <TableCell>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button aria-haspopup="true" size="icon" variant="ghost">
                                <MoreHorizontal className="h-4 w-4" />
                                <span className="sr-only">Przełącz menu</span>
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Akcje</DropdownMenuLabel>
                            <DropdownMenuItem onClick={() => handleEdit(employee)}>Edytuj</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleDelete(employee.id)}>Usuń</DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </TableCell>
            </TableRow>
        ));
    }


    return (
        <>
            <div className="grid flex-1 items-start gap-4 sm:gap-8">
                <Tabs value={activeTab} onValueChange={setActiveTab}>
                    <div className="flex items-center">
                        <TabsList>
                            <TabsTrigger value="all">Wszyscy</TabsTrigger>
                            <TabsTrigger value="leave">Urlopy</TabsTrigger>
                            <TabsTrigger value="sick-leave">Zwolnienia lekarskie</TabsTrigger>
                        </TabsList>
                        <div className="ml-auto flex items-center gap-2">
                            <Button size="sm" className="h-8 gap-1" onClick={handleAddNew}>
                                <PlusCircle className="h-3.5 w-3.5" />
                                <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
                                    Dodaj pracownika
                                </span>
                            </Button>
                        </div>
                    </div>
                    <TabsContent value="all">
                        <Card>
                            <CardHeader>
                                <CardTitle className="font-headline">Pracownicy</CardTitle>
                                <CardDescription>
                                    Zarządzaj swoimi pracownikami i przeglądaj ich dane.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Imię i nazwisko</TableHead>
                                            <TableHead>Stanowisko</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead>Etat</TableHead>
                                            <TableHead>
                                                <span className="sr-only">Akcje</span>
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {renderEmployeeRows()}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                    </TabsContent>
                    <TabsContent value="leave">
                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
                            <Card className="lg:col-span-3">
                                <CardHeader>
                                    <CardTitle>Zaplanuj urlop</CardTitle>
                                    <CardDescription>Wybierz pracownika i zakres dat, aby dodać urlop.</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <Form {...leaveForm}>
                                        <form onSubmit={leaveForm.handleSubmit(onLeaveSubmit)} className="space-y-6">
                                            <FormField
                                                control={leaveForm.control}
                                                name="employeeId"
                                                render={({ field }) => (
                                                    <FormItem>
                                                        <FormLabel>Pracownik</FormLabel>
                                                        <Select onValueChange={field.onChange} value={field.value}>
                                                            <FormControl>
                                                                <SelectTrigger>
                                                                    <SelectValue placeholder="Wybierz pracownika" />
                                                                </SelectTrigger>
                                                            </FormControl>
                                                            <SelectContent>
                                                                {(employees || []).map(emp => (
                                                                    <SelectItem key={emp.id} value={emp.id}>{emp.firstName} {emp.lastName}</SelectItem>
                                                                ))}
                                                            </SelectContent>
                                                        </Select>
                                                        <FormMessage />
                                                    </FormItem>
                                                )}
                                            />
                                            <FormField
                                                control={leaveForm.control}
                                                name="dateRange"
                                                render={({ field }) => (
                                                    <FormItem className="flex flex-col">
                                                        <FormLabel>Okres urlopu</FormLabel>
                                                        <Popover>
                                                            <PopoverTrigger asChild>
                                                                <FormControl>
                                                                    <Button
                                                                        variant={"outline"}
                                                                        className={cn(
                                                                            "pl-3 text-left font-normal",
                                                                            !field.value?.from && "text-muted-foreground"
                                                                        )}
                                                                    >
                                                                        {field.value?.from ? (
                                                                            field.value.to ? (
                                                                                <>
                                                                                    {format(field.value.from, "PPP", { locale: pl })} -{" "}
                                                                                    {format(field.value.to, "PPP", { locale: pl })}
                                                                                </>
                                                                            ) : (
                                                                                format(field.value.from, "PPP", { locale: pl })
                                                                            )
                                                                        ) : (
                                                                            <span>Wybierz zakres dat</span>
                                                                        )}
                                                                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                                                    </Button>
                                                                </FormControl>
                                                            </PopoverTrigger>
                                                            <PopoverContent className="w-auto p-0" align="start">
                                                                <Calendar
                                                                    initialFocus
                                                                    mode="range"
                                                                    defaultMonth={field.value?.from}
                                                                    selected={{ from: field.value?.from!, to: field.value?.to }}
                                                                    onSelect={field.onChange}
                                                                    numberOfMonths={2}
                                                                    locale={pl}
                                                                />
                                                            </PopoverContent>
                                                        </Popover>
                                                        <FormMessage />
                                                    </FormItem>
                                                )}
                                            />
                                            <Button type="submit">Dodaj urlop</Button>
                                        </form>
                                    </Form>
                                </CardContent>
                            </Card>
                            <Card className="lg:col-span-4">
                                <CardHeader>
                                    <CardTitle>Zaplanowane urlopy</CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Pracownik</TableHead>
                                                <TableHead>Od</TableHead>
                                                <TableHead>Do</TableHead>
                                                <TableHead><span className="sr-only">Akcje</span></TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {isLoadingLeaves ? (
                                                <TableRow><TableCell colSpan={4}>Ładowanie...</TableCell></TableRow>
                                            ) : allLeaves.length === 0 ? (
                                                <TableRow><TableCell colSpan={4}>Brak zaplanowanych urlopów.</TableCell></TableRow>
                                            ) : allLeaves.map(leave => (
                                                <TableRow key={leave.id}>
                                                    <TableCell>{leave.employeeName}</TableCell>
                                                    <TableCell>{format(leave.startDate, "PPP", { locale: pl })}</TableCell>
                                                    <TableCell>{format(leave.endDate, "PPP", { locale: pl })}</TableCell>
                                                    <TableCell>
                                                        <Button variant="ghost" size="icon" onClick={() => deleteLeave(leave.id)}>
                                                            <Trash2 className="h-4 w-4"/>
                                                            <span className="sr-only">Usuń</span>
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </CardContent>
                            </Card>
                        </div>
                    </TabsContent>
                    <TabsContent value="sick-leave">
                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
                            <Card className="lg:col-span-3">
                                <CardHeader>
                                    <CardTitle>Zarejestruj zwolnienie lekarskie</CardTitle>
                                    <CardDescription>Wybierz pracownika i zakres dat, aby dodać zwolnienie.</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <Form {...sickLeaveForm}>
                                        <form onSubmit={sickLeaveForm.handleSubmit(onSickLeaveSubmit)} className="space-y-6">
                                            <FormField
                                                control={sickLeaveForm.control}
                                                name="employeeId"
                                                render={({ field }) => (
                                                    <FormItem>
                                                        <FormLabel>Pracownik</FormLabel>
                                                        <Select onValueChange={field.onChange} value={field.value}>
                                                            <FormControl>
                                                                <SelectTrigger>
                                                                    <SelectValue placeholder="Wybierz pracownika" />
                                                                </SelectTrigger>
                                                            </FormControl>
                                                            <SelectContent>
                                                                {(employees || []).map(emp => (
                                                                    <SelectItem key={emp.id} value={emp.id}>{emp.firstName} {emp.lastName}</SelectItem>
                                                                ))}
                                                            </SelectContent>
                                                        </Select>
                                                        <FormMessage />
                                                    </FormItem>
                                                )}
                                            />
                                            <FormField
                                                control={sickLeaveForm.control}
                                                name="dateRange"
                                                render={({ field }) => (
                                                    <FormItem className="flex flex-col">
                                                        <FormLabel>Okres zwolnienia</FormLabel>
                                                        <Popover>
                                                            <PopoverTrigger asChild>
                                                                <FormControl>
                                                                    <Button
                                                                        variant={"outline"}
                                                                        className={cn(
                                                                            "pl-3 text-left font-normal",
                                                                            !field.value?.from && "text-muted-foreground"
                                                                        )}
                                                                    >
                                                                        {field.value?.from ? (
                                                                            field.value.to ? (
                                                                                <>
                                                                                    {format(field.value.from, "PPP", { locale: pl })} -{" "}
                                                                                    {format(field.value.to, "PPP", { locale: pl })}
                                                                                </>
                                                                            ) : (
                                                                                format(field.value.from, "PPP", { locale: pl })
                                                                            )
                                                                        ) : (
                                                                            <span>Wybierz zakres dat</span>
                                                                        )}
                                                                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                                                    </Button>
                                                                </FormControl>
                                                            </PopoverTrigger>
                                                            <PopoverContent className="w-auto p-0" align="start">
                                                                <Calendar
                                                                    initialFocus
                                                                    mode="range"
                                                                    defaultMonth={field.value?.from}
                                                                    selected={{ from: field.value?.from!, to: field.value?.to }}
                                                                    onSelect={field.onChange}
                                                                    numberOfMonths={2}
                                                                    locale={pl}
                                                                />
                                                            </PopoverContent>
                                                        </Popover>
                                                        <FormMessage />
                                                    </FormItem>
                                                )}
                                            />
                                            <FormField
                                                control={sickLeaveForm.control}
                                                name="notes"
                                                render={({ field }) => (
                                                    <FormItem>
                                                        <FormLabel>Notatki / Numer L4</FormLabel>
                                                        <FormControl>
                                                            <Textarea placeholder="np. L4 kardiologiczne" {...field} />
                                                        </FormControl>
                                                        <FormMessage />
                                                    </FormItem>
                                                )}
                                            />
                                            <Button type="submit">Dodaj zwolnienie</Button>
                                        </form>
                                    </Form>
                                </CardContent>
                            </Card>
                            <Card className="lg:col-span-4">
                                <CardHeader>
                                    <CardTitle>Zarejestrowane zwolnienia</CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Pracownik</TableHead>
                                                <TableHead>Od</TableHead>
                                                <TableHead>Do</TableHead>
                                                <TableHead>Notatki</TableHead>
                                                <TableHead><span className="sr-only">Akcje</span></TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {isLoadingSickLeaves ? (
                                                <TableRow><TableCell colSpan={5}>Ładowanie...</TableCell></TableRow>
                                            ) : allSickLeaves.length === 0 ? (
                                                <TableRow><TableCell colSpan={5}>Brak zarejestrowanych zwolnień.</TableCell></TableRow>
                                            ) : allSickLeaves.map(sl => (
                                                <TableRow key={sl.id}>
                                                    <TableCell>{sl.employeeName}</TableCell>
                                                    <TableCell>{format(sl.startDate, "PPP", { locale: pl })}</TableCell>
                                                    <TableCell>{format(sl.endDate, "PPP", { locale: pl })}</TableCell>
                                                    <TableCell>{sl.notes}</TableCell>
                                                    <TableCell>
                                                        <Button variant="ghost" size="icon" onClick={() => deleteSickLeave(sl.id)}>
                                                            <Trash2 className="h-4 w-4"/>
                                                            <span className="sr-only">Usuń</span>
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </CardContent>
                            </Card>
                        </div>
                    </TabsContent>
                </Tabs>
            </div>
            <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
                <SheetContent>
                    <SheetHeader>
                        <SheetTitle className="font-headline">{editingEmployee ? 'Edytuj pracownika' : 'Dodaj nowego pracownika'}</SheetTitle>
                        <SheetDescription>
                            {editingEmployee ? 'Zaktualizuj dane pracownika.' : 'Wypełnij dane nowego pracownika.'}
                        </SheetDescription>
                    </SheetHeader>
                    <Form {...employeeForm}>
                        <form onSubmit={employeeForm.handleSubmit(onEmployeeSubmit)} className="space-y-8 py-4">
                            <FormField
                                control={employeeForm.control}
                                name="firstName"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Imię</FormLabel>
                                        <FormControl>
                                            <Input placeholder="Jan" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                             <FormField
                                control={employeeForm.control}
                                name="lastName"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Nazwisko</FormLabel>
                                        <FormControl>
                                            <Input placeholder="Kowalski" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={employeeForm.control}
                                name="role"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Stanowisko</FormLabel>
                                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                                            <FormControl>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Wybierz stanowisko" />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                <SelectItem value="Kierownik">Kierownik</SelectItem>
                                                <SelectItem value="Z-ca kierownika">Z-ca kierownika</SelectItem>
                                                <SelectItem value="Kasjer">Kasjer</SelectItem>
                                                <SelectItem value="SSK">SSK</SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                             <FormField
                                control={employeeForm.control}
                                name="status"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Status</FormLabel>
                                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                                            <FormControl>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Wybierz status" />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                <SelectItem value="Aktywny">Aktywny</SelectItem>
                                                <SelectItem value="Na urlopie">Na urlopie</SelectItem>
                                                <SelectItem value="Chorobowe">Chorobowe</SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                             <FormField
                                control={employeeForm.control}
                                name="etat"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Etat</FormLabel>
                                        <Select onValueChange={(value) => field.onChange(Number(value))} value={String(field.value)}>
                                            <FormControl>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Wybierz etat" />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                <SelectItem value="1">Pełen etat (1.0)</SelectItem>
                                                <SelectItem value="0.75">3/4 etatu (0.75)</SelectItem>
                                                <SelectItem value="0.5">1/2 etatu (0.5)</SelectItem>
                                                <SelectItem value="0.25">1/4 etatu (0.25)</SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <SheetFooter>
                                <SheetClose asChild>
                                    <Button type="button" variant="outline">Anuluj</Button>
                                </SheetClose>
                                <Button type="submit">Zapisz zmiany</Button>
                            </SheetFooter>
                        </form>
                    </Form>
                </SheetContent>
            </Sheet>
        </>
    );
}
