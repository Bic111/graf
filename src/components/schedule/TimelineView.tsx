import type { Schedule, Employee, ScheduleParameters } from "@/lib/types";
import { getDaysInMonth, getDay, startOfMonth } from "date-fns";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

interface Props {
  schedule: Schedule | null;
  employees: Employee[] | null;
  currentDate: Date;
  scheduleParams?: ScheduleParameters | null;
}

/**
 * Sprawdza czy pracownik ma rolę "prowadzącego zmianę" (Kierownik, Z-ca, SSK)
 */
const isSupervisorRole = (employee: Employee): boolean => {
  return ['Kierownik', 'Z-ca kierownika', 'SSK'].includes(employee.role);
};

const getShiftClass = (shiftKey: string, isSupervisor: boolean = false) => {
  if (isSupervisor) return 'bg-emerald-200 text-emerald-900';

  switch (shiftKey) {
    case 'morning': return 'bg-yellow-200 text-yellow-900';
    case 'middle': return 'bg-sky-200 text-sky-900';
    case 'afternoon': return 'bg-purple-200 text-purple-900';
    default: return 'bg-gray-200 text-gray-900';
  }
};

const getShiftTimes = (day: number, shiftKey: string, currentDate: Date, params: ScheduleParameters | null | undefined): { start: string; end: string } | null => {
  if (!params) return null;

  const dayOfWeek = getDay(new Date(currentDate.getFullYear(), currentDate.getMonth(), day)); // Sunday = 0, Monday = 1, ...
  const dayName = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][dayOfWeek] as keyof ScheduleParameters;
  const daySettings = params[dayName];

  if (!daySettings || typeof daySettings !== 'object') return null;

  // Nowa struktura z rows
  if ((daySettings as any).rows && Array.isArray((daySettings as any).rows)) {
    const rows = (daySettings as any).rows;
    for (const row of rows) {
      if (row[shiftKey]) {
        const shift = row[shiftKey];
        return { start: shift.start, end: shift.end };
      }
    }
    return null;
  }

  // Stara struktura
  if (shiftKey in daySettings) {
    const shiftSetting = (daySettings as any)[shiftKey];
    return { start: shiftSetting.start, end: shiftSetting.end };
  }
  return null;
};

export function TimelineView({ schedule, employees, currentDate, scheduleParams }: Props) {
  if (!schedule || !employees) {
    return <p className="text-center text-muted-foreground py-12">Brak danych do wyświetlenia osi czasu.</p>;
  }

  const daysInMonth = getDaysInMonth(currentDate);
  const dayCells = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const firstDayOfMonth = startOfMonth(currentDate);
  const startingDayOfWeek = (getDay(firstDayOfMonth) + 6) % 7; // 0 for Monday

  return (
    <div className="space-y-4">
      {/* Legend */}
      <div className="flex items-center justify-center gap-8 text-sm pb-2 mb-2 border-b flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-4 h-4 rounded bg-yellow-200 border border-yellow-900"></div>
          <span className="font-semibold text-yellow-900">Rano</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-4 h-4 rounded bg-sky-200 border border-sky-900"></div>
          <span className="font-semibold text-sky-900">Środek</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-4 h-4 rounded bg-purple-200 border border-purple-900"></div>
          <span className="font-semibold text-purple-900">Popołudniu</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-4 h-4 bg-emerald-200 border border-emerald-900"></div>
          <span className="font-semibold text-emerald-900">Prowadzący zmianę</span>
        </div>
      </div>

      <div className="overflow-x-auto border rounded-lg bg-background">
      <Table className="min-w-max border-collapse">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="sticky left-0 bg-background z-10 w-[200px] border-r">Pracownik</TableHead>
            {dayCells.map(day => {
                const isWeekend = (startingDayOfWeek + day - 1) % 7 >= 5;
                return (
                    <TableHead key={day} className={cn("text-center w-12 p-2", isWeekend && "bg-muted")}>
                        {day}
                    </TableHead>
                )
            })}
          </TableRow>
        </TableHeader>
        <TableBody>
          {employees.map(employee => (
            <TableRow key={employee.id}>
              <TableCell className="sticky left-0 bg-background z-10 font-medium w-[200px] border-r">{`${employee.firstName} ${employee.lastName}`}</TableCell>
              {dayCells.map(day => {
                let shiftKey = "";
                const daySchedule = schedule[day];
                if (daySchedule) {
                    for (const sKey in daySchedule) {
                        if (daySchedule[sKey].assignedEmployeeIds.includes(employee.id)) {
                            shiftKey = sKey;
                            break;
                        }
                    }
                }
                const isWeekend = (startingDayOfWeek + day - 1) % 7 >= 5;
                const times = shiftKey ? getShiftTimes(day, shiftKey, currentDate, scheduleParams) : null;
                const isSupervisor = !!shiftKey && isSupervisorRole(employee);
                return (
                    <TableCell key={day} className={cn("text-center p-1", isWeekend && "bg-muted")}>
                        {shiftKey && times ? (
                            <div className={cn("rounded-md px-1 py-1 font-semibold flex flex-col items-center justify-center", getShiftClass(shiftKey, isSupervisor))}>
                                <span className="text-[10px] leading-tight">{times.start}</span>
                                <span className="text-[10px] leading-tight">{times.end}</span>
                            </div>
                        ) : (
                            <span className="text-muted-foreground text-xs">-</span>
                        )}
                    </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      </div>
    </div>
  );
}
