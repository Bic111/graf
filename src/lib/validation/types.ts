export interface ValidationRule {
  id: string;
  type: 'rest_period' | 'hours_exceeded' | 'leave_conflict' | 'sunday_work' | 'holiday_work' | 'night_shift_violation';
  severity: 'critical' | 'warning';
  employeeId: string;
  date: Date;
  description: string; // Polish description
  details?: Record<string, any>;
}

export interface ValidationConfig {
  dailyHoursMax: number;
  weeklyHoursMax: number;
  monthlyHoursMax: number;
  restBetweenShifts: number;
  weeklyRestPeriod: number;
  enableOvertimeWarnings: boolean;
  enableSundayWorkChecks: boolean;
  // Dni wolne/święta (opcjonalnie): lista dat ISO oraz polityka pracy
  holidays?: Array<{ date: string; workPolicy?: 'closed' | 'open' | 'reduced' }>;
  enableHolidayWorkChecks?: boolean;
}

export interface ValidationResult {
  isValid: boolean;
  criticalErrors: ValidationRule[];
  warnings: ValidationRule[];
  compliantCount: number;
  totalChecks: number;
}
