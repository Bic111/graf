import type { ValidationResult, ValidationRule } from "@/lib/validation/types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, CheckCircle, ShieldAlert, Loader2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from 'date-fns';
import { pl } from 'date-fns/locale';

interface Props {
  validationResult: ValidationResult | null;
  isLoading: boolean;
  employeeFetcher: (id: string) => string;
}

const ruleTypeToPolish = (type: ValidationRule['type']): string => {
  const mapping: Record<ValidationRule['type'], string> = {
    rest_period: "Odpoczynek dobowy",
    hours_exceeded: "Przekroczenie godzin",
    leave_conflict: "Konflikt z urlopem",
    sunday_work: "Praca w niedzielę",
    holiday_work: "Praca w święto",
    night_shift_violation: "Naruszenie zasady nocnych zmian",
  };
  return mapping[type] || type; // Fallback to original type if not found
};

export function ValidationPanel({ validationResult, isLoading, employeeFetcher }: Props) {
  if (isLoading) {
    return (
        <div className="space-y-4">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
        </div>
    );
  }

  if (!validationResult) {
    return <p className="text-muted-foreground text-sm">Uruchom walidację, aby zobaczyć wyniki.</p>;
  }

  const { criticalErrors, warnings } = validationResult;

  const renderErrorTable = (errors: ValidationRule[]) => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Pracownik</TableHead>
          <TableHead>Data</TableHead>
          <TableHead>Typ reguły</TableHead>
          <TableHead className="w-[50%]">Opis</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {errors.map((error) => (
          <TableRow key={error.id}>
            <TableCell className="font-medium">{employeeFetcher(error.employeeId)}</TableCell>
            <TableCell>{format(error.date, 'dd.MM.yyyy', { locale: pl })}</TableCell>
            <TableCell>
                <Badge variant="outline">{ruleTypeToPolish(error.type)}</Badge>
            </TableCell>
            <TableCell>{error.description}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );

  return (
      <div className="space-y-4">
        {criticalErrors.length === 0 && warnings.length === 0 ? (
            <div className="text-center py-8 flex flex-col items-center justify-center border-2 border-dashed rounded-lg">
                <CheckCircle className="h-12 w-12 text-green-500 mb-2" />
                <p className="font-semibold text-lg">Grafik jest zgodny!</p>
                <p className="text-sm text-muted-foreground">Nie znaleziono żadnych błędów ani ostrzeżeń.</p>
            </div>
        ) : (
            <>
                {criticalErrors.length > 0 && (
                    <Alert variant="destructive">
                        <AlertCircle className="h-4 w-4" />
                        <AlertTitle>Błędy krytyczne ({criticalErrors.length})</AlertTitle>
                        <AlertDescription>
                            Te błędy naruszają Kodeks Pracy i muszą zostać poprawione.
                        </AlertDescription>
                    </Alert>
                )}
                {warnings.length > 0 && (
                     <Alert variant="default" className="bg-amber-50 border-amber-200 text-amber-900">
                        <ShieldAlert className="h-4 w-4 !text-amber-500" />
                        <AlertTitle>Ostrzeżenia ({warnings.length})</AlertTitle>
                        <AlertDescription>
                            Te elementy są zgodne z prawem, ale mogą wymagać uwagi.
                        </AlertDescription>
                    </Alert>
                )}
            </>
        )}

        {criticalErrors.length > 0 && (
          <div className="rounded-lg border">
            {renderErrorTable(criticalErrors)}
          </div>
        )}
        {warnings.length > 0 && (
          <div className="rounded-lg border">
            {renderErrorTable(warnings)}
          </div>
        )}
      </div>
  );
}

