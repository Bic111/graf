"use client"

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Search } from 'lucide-react';
import type { Employee } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';

interface EmployeeListProps {
  employees?: Employee[] | null;
  isLoading: boolean;
}

export function EmployeeList({ employees, isLoading }: EmployeeListProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-semibold text-lg">Lista pracowników</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Szukaj pracowników" className="pl-9" />
        </div>
        <div className="space-y-4">
          {isLoading && (
            <>
              <div className="flex items-center gap-4">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="space-y-1">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
              <div className="flex items-center gap-4">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="space-y-1">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
            </>
          )}
          {!isLoading && employees?.map(employee => (
            <div key={employee.id} className="flex items-center gap-4">
              <Avatar className="h-10 w-10">
                <AvatarFallback>{employee.firstName.charAt(0)}{employee.lastName.charAt(0)}</AvatarFallback>
              </Avatar>
              <div>
                <p className="font-medium">{employee.firstName} {employee.lastName}</p>
                <p className="text-sm text-muted-foreground">{employee.role}</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
