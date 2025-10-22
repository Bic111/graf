import type { Schedule, Employee, ScheduleParameters, ShiftSetting } from "@/lib/types";
import { getDay, format } from "date-fns";
import { pl } from "date-fns/locale";
import { useMemo } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface Props {
  schedule: Schedule | null;
  employees: Employee[] | null;
  currentDate: Date;
  scheduleParams: ScheduleParameters | null;
}

const shiftMappings: { [key: string]: string } = {
  morning: "Rano",
  middle: "Środek",
  afternoon: "Popołudniu",
};

function getShiftSettingForDay(date: Date, shiftName: string, params: ScheduleParameters): ShiftSetting | undefined {
  const dayOfWeek = getDay(date); // Sunday = 0, Monday = 1, ...
  const dayName = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][dayOfWeek] as keyof ScheduleParameters;
  const daySettings = params[dayName];
  if (typeof daySettings === 'object' && daySettings && shiftName in daySettings) {
    return (daySettings as any)[shiftName];
  }
  return undefined;
}

export function TableView({ schedule, employees, currentDate, scheduleParams }: Props) {

  const flatSchedule = useMemo(() => {
    if (!schedule || !employees || !scheduleParams) {
        return [];
    }

    const allShifts: any[] = [];
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    for (const day in schedule) {
        const shiftDate = new Date(year, month, parseInt(day));
        const daySchedule = schedule[day];
        for (const shiftName in daySchedule) {
            const shift = daySchedule[shiftName];
            for (const employeeId of shift.assignedEmployeeIds) {
                const employee = employees.find(e => e.id === employeeId);
                const shiftSetting = getShiftSettingForDay(shiftDate, shiftName, scheduleParams);

                if (employee) {
                    allShifts.push({
                        id: `${day}-${shiftName}-${employeeId}`,
                        date: shiftDate,
                        employeeName: `${employee.firstName} ${employee.lastName}`,
                        shiftName: shiftMappings[shiftName] || shiftName,
                        hours: shiftSetting ? `${shiftSetting.start} - ${shiftSetting.end}` : 'N/A',
                    });
                }
            }
        }
    }
    // Sort by date, then by employee name
    return allShifts.sort((a, b) => {
        if (a.date.getTime() !== b.date.getTime()) {
            return a.date.getTime() - b.date.getTime();
        }
        return a.employeeName.localeCompare(b.employeeName);
    });

  }, [schedule, employees, currentDate, scheduleParams]);

  if (!schedule || !employees || !scheduleParams) {
    return <p className="text-center text-muted-foreground py-12">Brak danych do wyświetlenia tabeli.</p>;
  }

  return (
    <div className="border rounded-lg">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[150px]">Data</TableHead>
            <TableHead>Pracownik</TableHead>
            <TableHead>Zmiana</TableHead>
            <TableHead>Godziny</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
            {flatSchedule.length === 0 ? (
                <TableRow>
                    <TableCell colSpan={4} className="text-center h-24">Brak zaplanowanych zmian.</TableCell>
                </TableRow>
            ) : (
                flatSchedule.map(shift => (
                    <TableRow key={shift.id}>
                        <TableCell className="font-medium">{format(shift.date, "d MMMM yyyy (EEEE)", { locale: pl })}</TableCell>
                        <TableCell>{shift.employeeName}</TableCell>
                        <TableCell>{shift.shiftName}</TableCell>
                        <TableCell>{shift.hours}</TableCell>
                    </TableRow>
                ))
            )}
        </TableBody>
      </Table>
    </div>
  );
}
