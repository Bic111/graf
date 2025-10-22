"use client";

import React, { useMemo, useState } from 'react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, addDoc, doc, deleteDoc, updateDoc } from 'firebase/firestore';
import type { PublicHoliday } from '@/lib/types';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from '@/components/ui/form';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

const holidaySchema = z.object({
  date: z.string().min(10), // YYYY-MM-DD
  name: z.string().min(3),
  workPolicy: z.enum(['closed', 'open', 'reduced']).default('closed'),
  source: z.enum(['system', 'import', 'manual']).default('manual'),
  type: z.enum(['fixed', 'movable', 'import']).default('fixed'),
  active: z.boolean().default(true),
});

type HolidayFormValues = z.infer<typeof holidaySchema>;

export default function HolidaysPage() {
  const firestore = useFirestore();
  const holidaysCollection = useMemoFirebase(() => (firestore ? collection(firestore, 'publicHolidays') : null), [firestore]);
  const { data: holidays } = useCollection<PublicHoliday>(holidaysCollection);

  const form = useForm<HolidayFormValues>({
    resolver: zodResolver(holidaySchema),
    defaultValues: { date: '', name: '', workPolicy: 'closed', source: 'manual', type: 'fixed', active: true },
  });

  const handleAdd = async (values: HolidayFormValues) => {
    if (!firestore || !holidaysCollection) return;
    await addDoc(holidaysCollection, { ...values, createdAt: new Date(), updatedAt: new Date() });
    form.reset();
  };

  const handleDelete = async (id?: string) => {
    if (!firestore || !id) return;
    await deleteDoc(doc(firestore, 'publicHolidays', id));
  };

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-6">
      <div className="grid gap-2">
        <h1 className="text-3xl font-bold font-headline">Święta i dni wolne</h1>
        <p className="text-muted-foreground">Lista najbliższych świąt/dni wolnych. Możesz dodać, edytować lub usunąć wpis.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Dodaj święto</CardTitle>
          <CardDescription>Wpisz datę (YYYY-MM-DD) i nazwę.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleAdd)} className="flex gap-2 flex-wrap items-end">
              <FormField control={form.control} name="date" render={({ field }) => (
                <FormItem>
                  <FormLabel>Data</FormLabel>
                  <FormControl>
                    <Input placeholder="YYYY-MM-DD" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem>
                  <FormLabel>Nazwa</FormLabel>
                  <FormControl>
                    <Input placeholder="np. Boże Ciało" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <Button type="submit">Dodaj</Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Najbliższe święta</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Nazwa</TableHead>
                <TableHead>Polityka</TableHead>
                <TableHead>Źródło</TableHead>
                <TableHead>Aktywne</TableHead>
                <TableHead className="w-20">Akcje</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(holidays || [])
                .filter(h => h.active !== false)
                .sort((a, b) => (a.date > b.date ? 1 : -1))
                .slice(0, 20)
                .map(h => (
                  <TableRow key={h.id || `${h.date}-${h.name}`}>
                    <TableCell>{h.date}</TableCell>
                    <TableCell>{h.name}</TableCell>
                    <TableCell>{h.workPolicy}</TableCell>
                    <TableCell>{h.source}</TableCell>
                    <TableCell>{h.active ? 'Tak' : 'Nie'}</TableCell>
                    <TableCell>
                      <Button variant="ghost" size="sm" onClick={() => handleDelete(h.id)}>Usuń</Button>
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

