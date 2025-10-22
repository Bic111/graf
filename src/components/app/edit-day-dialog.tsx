"use client";

import React, { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import type { DailySchedule, Employee } from '@/lib/types';

interface EditDayDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  day: number;
  daySchedule: DailySchedule | undefined;
  employees: Employee[] | undefined;
  onSave: (day: number, updatedSchedule: DailySchedule) => void;
}

const shiftNames = {
  morning: 'Rano',
  middle: 'Środek',
  afternoon: 'Popołudniu',
};

export function EditDayDialog({
  open,
  onOpenChange,
  day,
  daySchedule,
  employees,
  onSave,
}: EditDayDialogProps) {
  const [editedSchedule, setEditedSchedule] = useState<DailySchedule>(
    daySchedule || {
      morning: { name: 'morning', assignedEmployeeIds: [] },
      middle: { name: 'middle', assignedEmployeeIds: [] },
      afternoon: { name: 'afternoon', assignedEmployeeIds: [] },
    }
  );

  // Reset when dialog opens with new data
  React.useEffect(() => {
    setEditedSchedule(
      daySchedule || {
        morning: { name: 'morning', assignedEmployeeIds: [] },
        middle: { name: 'middle', assignedEmployeeIds: [] },
        afternoon: { name: 'afternoon', assignedEmployeeIds: [] },
      }
    );
  }, [daySchedule, open]);

  const toggleEmployee = (shiftKey: 'morning' | 'middle' | 'afternoon', employeeId: string) => {
    setEditedSchedule((prev) => {
      const shift = prev[shiftKey];
      const currentIds = shift.assignedEmployeeIds || [];
      const isAssigned = currentIds.includes(employeeId);

      return {
        ...prev,
        [shiftKey]: {
          ...shift,
          assignedEmployeeIds: isAssigned
            ? currentIds.filter((id) => id !== employeeId)
            : [...currentIds, employeeId],
        },
      };
    });
  };

  const handleSave = () => {
    onSave(day, editedSchedule);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edytuj grafik - Dzień {day}</DialogTitle>
          <DialogDescription>
            Zaznacz pracowników dla każdej zmiany
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {(['morning', 'middle', 'afternoon'] as const).map((shiftKey) => (
            <div key={shiftKey} className="space-y-3">
              <Label className="text-base font-semibold">
                {shiftNames[shiftKey]}
              </Label>
              <div className="space-y-2 pl-4">
                {employees && employees.length > 0 ? (
                  employees.map((employee) => {
                    const isChecked =
                      editedSchedule[shiftKey]?.assignedEmployeeIds?.includes(employee.id) || false;

                    return (
                      <div key={employee.id} className="flex items-center space-x-2">
                        <Checkbox
                          id={`${shiftKey}-${employee.id}`}
                          checked={isChecked}
                          onCheckedChange={() => toggleEmployee(shiftKey, employee.id)}
                        />
                        <label
                          htmlFor={`${shiftKey}-${employee.id}`}
                          className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                        >
                          {employee.firstName} {employee.lastName} ({employee.role})
                        </label>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-sm text-muted-foreground">Brak pracowników</p>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Anuluj
          </Button>
          <Button onClick={handleSave}>Zapisz zmiany</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
