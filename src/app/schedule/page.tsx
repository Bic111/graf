"use client";

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useActionState } from 'react';
import { AlertTriangle, Bot, Loader2, Sparkles, FileText, ChevronLeft, ChevronRight, Save, Download, TrendingUp } from "lucide-react";
import { generateScheduleAction } from '@/lib/actions';
import { convertAIOutputV2ToSchedule } from '@/lib/ai-input-builder';
import { validateSchedule } from '@/lib/validation/validator';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import type { Employee, Schedule, ScheduleParameters, LeaveRequest, SavedSchedule, SickLeave, PublicHoliday } from '@/lib/types';
import { AutoFixAlert } from '@/components/app/AutoFixAlert';
import { AutoFixDetailsDialog } from '@/components/app/AutoFixDetailsDialog';
import type { ValidationResult, ValidationConfig } from '@/lib/validation/types';
import type { OptimizationResult } from '@/lib/optimization/balance-optimizer';
import { optimizeScheduleBalance } from '@/lib/optimization/balance-optimizer';
import { useFirestore, useCollection, useDoc, useMemoFirebase } from '@/firebase';
import { collection, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { format, getDaysInMonth, startOfMonth, getDay, addMonths, subMonths, getYear, getMonth, set, differenceInMinutes } from 'date-fns';
import { pl } from 'date-fns/locale';

import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from '@/components/ui/skeleton';
import { useFormStatus } from 'react-dom';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from '@/lib/utils';
import { EditDayDialog } from '@/components/app/edit-day-dialog';
import { ValidationPanel } from '@/components/schedule/ValidationPanel';
import { TimelineView } from '@/components/schedule/TimelineView';
import { EmployeeChartView } from '@/components/schedule/EmployeeChartView';
import { BalanceOptimizerPanel } from '@/components/app/BalanceOptimizerPanel';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { isFeatureEnabled } from '@/lib/feature-flags';
import type { DailySchedule, EmploymentTypeLimit } from '@/lib/types';

const initialState = {
  schedule: null,
  suggestions: null,
  error: null,
  generatedMonth: undefined,
  generatedYear: undefined,
  autoFixApplied: false,
  fixes: [],
};

const shiftMappings: { [key: string]: string } = {
  morning: "Rano",
  middle: "Środek",
  afternoon: "Popołudniu",
}

const shiftOrder = ['morning', 'middle', 'afternoon'];

const months = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: format(new Date(0, i), 'LLLL', { locale: pl }) }));
const currentYear = new Date().getFullYear();
const years = Array.from({ length: 10 }, (_, i) => currentYear - 5 + i);


function GenerateButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Generowanie...
        </>
      ) : (
        <>
          <Bot className="mr-2 h-4 w-4" />
          Generuj grafik z AI
        </>
      )}
    </Button>
  )
}

export default function SchedulePage() {
  const [state, formAction, isPending] = useActionState(generateScheduleAction, initialState);
  // Balance optimizer state
  const [optimizationResult, setOptimizationResult] = useState<OptimizationResult | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [optimizeError, setOptimizeError] = useState<string | null>(null);

  // Feature flags
  const enableAIGeneration = isFeatureEnabled('enableAIGeneration');
  const enableValidationPanel = isFeatureEnabled('enableValidationPanel');
  const enableBalanceOptimizerUI = isFeatureEnabled('enableBalanceOptimizerUI');
  const enableCSVExport = isFeatureEnabled('enableCSVExport');
  const enablePDFExport = isFeatureEnabled('enablePDFExport');
  const enableTimelineView = isFeatureEnabled('enableTimelineView');
  const enableChartView = isFeatureEnabled('enableChartView');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [editingDay, setEditingDay] = useState<number | null>(null);
  const [localSchedule, setLocalSchedule] = useState<Schedule | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const calendarRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLDivElement>(null);
  const [aiGuidelines, setAiGuidelines] = useState<string>('');
  const [apiKey, setApiKey] = useState<string>('');
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [viewMode, setViewMode] = useState('calendar');
  const [showAutoFixDetails, setShowAutoFixDetails] = useState(false);
  const [autoFixDetails, setAutoFixDetails] = useState<Array<{
    type: string;
    description: string;
    before: string;
    after: string;
  }>>([]);

  const firestore = useFirestore();

  // Load AI settings from localStorage
  useEffect(() => {
    const savedGuidelines = localStorage.getItem("ai_guidelines");
    const savedApiKey = localStorage.getItem("ai_api_key");
    if (savedGuidelines) setAiGuidelines(savedGuidelines);
    if (savedApiKey) setApiKey(savedApiKey);
  }, []);

  const employeesCollection = useMemoFirebase(() => firestore ? collection(firestore, 'employees') : null, [firestore]);
  const scheduleParamsRef = useMemoFirebase(() => firestore ? doc(firestore, 'scheduleParameters', 'default') : null, [firestore]);
  const leavesCollection = useMemoFirebase(() => firestore ? collection(firestore, 'leaveRequests') : null, [firestore]);
  const sickLeavesCollection = useMemoFirebase(() => firestore ? collection(firestore, 'sickLeave') : null, [firestore]);
  const validationConfigRef = useMemoFirebase(() => firestore ? doc(firestore, 'validationRules', 'default') : null, [firestore]);
  const employmentLimitsCollection = useMemoFirebase(() => firestore ? collection(firestore, 'employmentTypeLimits') : null, [firestore]);
  const publicHolidaysCollection = useMemoFirebase(() => firestore ? collection(firestore, 'publicHolidays') : null, [firestore]);

  // Load saved schedule for current month/year
  const scheduleDocId = `${getMonth(currentDate) + 1}-${getYear(currentDate)}`;
  const savedScheduleRef = useMemoFirebase(() => firestore ? doc(firestore, 'schedules', scheduleDocId) : null, [firestore, scheduleDocId]);

  const { data: employees, isLoading: isLoadingEmployees } = useCollection<Employee>(employeesCollection);
  const { data: scheduleParameters, isLoading: isLoadingParams } = useDoc<ScheduleParameters>(scheduleParamsRef);
  const { data: leaveRequests, isLoading: isLoadingLeaves } = useCollection<LeaveRequest>(leavesCollection);
  const { data: sickLeave, isLoading: isLoadingSickLeaves } = useCollection<SickLeave>(sickLeavesCollection);
  const { data: validationConfig } = useDoc<ValidationConfig>(validationConfigRef);
  const { data: publicHolidays } = useCollection<PublicHoliday>(publicHolidaysCollection);
  const { data: employmentLimits } = useCollection<EmploymentTypeLimit>(employmentLimitsCollection);
  const { data: savedSchedule } = useDoc<SavedSchedule>(savedScheduleRef);

  const schedule: Schedule | null = useMemo(() => {
    // Prioritize local edits
    if (localSchedule) {
      return localSchedule;
    }

    // Check if freshly generated schedule matches current month/year
    if (state.schedule && state.generatedMonth && state.generatedYear) {
      const generatedMonth = parseInt(state.generatedMonth || '', 10);
      const generatedYear = parseInt(state.generatedYear || '', 10);
      if (isNaN(generatedMonth) || isNaN(generatedYear)) {
        return null;
      }
      const currentMonth = getMonth(currentDate) + 1;
      const currentYear = getYear(currentDate);

      // Only use state.schedule if it matches current viewing month
      if (generatedMonth === currentMonth && generatedYear === currentYear) {
        try {
          const parsed = JSON.parse(state.schedule);
          return parsed;
        } catch (e) {
          console.error("Failed to parse schedule JSON", e);
          return null;
        }
      }
    }

    // Fall back to saved schedule from database
    if (savedSchedule?.schedule) {
      return savedSchedule.schedule;
    }
    return null;
  }, [localSchedule, state.schedule, state.generatedMonth, state.generatedYear, currentDate, savedSchedule]);

  // Reset localSchedule when month/year changes
  useEffect(() => {
    setLocalSchedule(null);
  }, [scheduleDocId]);

  // Initialize localSchedule when a NEW AI schedule is generated
  useEffect(() => {
    if (state.schedule) {
      try {
        const parsed = JSON.parse(state.schedule);
        // Automatically convert AIOutput v2 format to Schedule if needed
        const converted = convertAIOutputV2ToSchedule(parsed);
        setLocalSchedule(converted);
      } catch (e) {
        console.error("Failed to parse schedule JSON", e);
      }
    }
  }, [state.schedule]);

  // Capture auto-fix details from action state
  useEffect(() => {
    const anyState: any = state as any;
    if (anyState && Array.isArray(anyState.fixes)) {
      setAutoFixDetails(anyState.fixes);
    }
  }, [state]);

  // Memoize schedule to prevent unnecessary re-validation runs
  const memoSchedule = useMemo(() => schedule, [schedule]);

  // Run validation when schedule or its dependencies change
  useEffect(() => {
    if (memoSchedule && employees && leaveRequests && sickLeave && validationConfig && scheduleParameters) {
      setIsValidating(true);
      // Extract config without WithId wrapper
      const { id: _, ...config } = validationConfig;
      const yearNum = getYear(currentDate);
      const monthNum = getMonth(currentDate) + 1;
      const holidays = (publicHolidays || [])
        .filter(h => h.active !== false)
        .filter(h => {
          const parts = (h.date || '').split('-');
          if (parts.length !== 3) return false;
          const y = parseInt(parts[0], 10);
          const m = parseInt(parts[1], 10);
          return y === yearNum && m === monthNum;
        })
        .map(h => ({ date: h.date, workPolicy: h.workPolicy || 'closed' }));
      const result = validateSchedule(
        memoSchedule,
        employees,
        leaveRequests,
        sickLeave,
        { ...(config as ValidationConfig), holidays, enableHolidayWorkChecks: true } as ValidationConfig,
        scheduleParameters,
        getMonth(currentDate) + 1,
        getYear(currentDate)
      );
      setValidationResult(result);
      setIsValidating(false);
    }
  }, [memoSchedule, employees, leaveRequests, sickLeave, validationConfig, scheduleParameters, currentDate, publicHolidays]);

  
  const displayError = useMemo(() => {
      if (state.schedule && !schedule) {
          return "AI zwróciło nieprawidłowy format grafiku. Spróbuj wygenerować ponownie.";
      }
      return state.error;
  }, [state.error, state.schedule, schedule]);

  const handleMonthChange = (direction: 'prev' | 'next') => {
    setCurrentDate(currentDate => direction === 'prev' ? subMonths(currentDate, 1) : addMonths(currentDate, 1));
  };
  const handleSelectMonth = (month: string) => {
    setCurrentDate(currentDate => set(currentDate, { month: parseInt(month) - 1 }));
  }
  const handleSelectYear = (year: string) => {
    setCurrentDate(currentDate => set(currentDate, { year: parseInt(year) }));
  }


  const getEmployeeName = (employeeId: string) => {
    const employee = employees?.find(emp => emp.id === employeeId);
    return employee ? `${employee.firstName.charAt(0)}. ${employee.lastName}` : 'Nieznany';
  };

  const handleSaveSchedule = async () => {
    const generatedMonth = state.generatedMonth ? parseInt(state.generatedMonth || '', 10) : NaN;
    const generatedYear = state.generatedYear ? parseInt(state.generatedYear || '', 10) : NaN;
    const scheduleMonth = !isNaN(generatedMonth) ? generatedMonth : savedSchedule?.month;
    const scheduleYear = !isNaN(generatedYear) ? generatedYear : savedSchedule?.year;

    if (!schedule || !scheduleMonth || !scheduleYear || !firestore) return;

    setIsSaving(true);
    setSaveSuccess(false);

    try {
      // Create document ID from month-year (e.g., "10-2025")
      const docId = `${scheduleMonth}-${scheduleYear}`;
      const scheduleRef = doc(firestore, 'schedules', docId);

      const scheduleData: SavedSchedule = {
        month: scheduleMonth,
        year: scheduleYear,
        schedule,
        suggestions: state.suggestions || savedSchedule?.suggestions, // Save AI suggestions
        updatedAt: serverTimestamp(),
        ...(savedSchedule ? {} : { createdAt: serverTimestamp() }),
      };

      await setDoc(scheduleRef, scheduleData, { merge: true });

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000); // Hide success message after 3s
    } catch (error) {
      console.error('Error saving schedule:', error);
      alert('Wystąpił błąd podczas zapisywania grafiku');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDayEdit = (day: number, updatedDaySchedule: DailySchedule) => {
    if (!schedule) return;

    const newSchedule = {
      ...schedule,
      [day]: updatedDaySchedule,
    };

    setLocalSchedule(newSchedule);
  };

  // Zbuduj listę pracowników z limitami (EmployeeWithLimits)
  const buildEmployeesWithLimits = () => {
    if (!employees || !employmentLimits) return [];
    return employees.map((emp) => {
      let etatNum: number;
      if (emp.etat === 'Pełen') etatNum = 1;
      else if (emp.etat === '0,75') etatNum = 0.75;
      else {
        const parsed = parseFloat((emp.etat as unknown as string).replace(',', '.'));
        etatNum = isNaN(parsed) ? 1 : parsed;
      }

      const limit = employmentLimits.find((l) => l.etat === etatNum);
      return {
        ...emp,
        limits: {
          dailyMax: limit?.dailyMax ?? 10,
          weeklyMax: limit?.weeklyMax ?? (etatNum === 1 ? 40 : 30),
          monthlyTarget: limit?.monthlyMax ?? (etatNum === 1 ? 160 : 120),
          quarterlyMax: limit?.quarterlyMax ?? (etatNum === 1 ? 480 : 360),
        },
      } as any;
    });
  };

  const handleOptimizeBalance = async () => {
    try {
      if (!schedule || !employees || !scheduleParameters) return;
      setIsOptimizing(true);
      setOptimizeError(null);

      const employeesWithLimits = buildEmployeesWithLimits();
      const { id: _id, ...config } = (validationConfig || {}) as any;
      const result = await optimizeScheduleBalance(
        schedule,
        employeesWithLimits as any,
        scheduleParameters,
        getMonth(currentDate) + 1,
        getYear(currentDate),
        (config as ValidationConfig) || {}
      );

      setOptimizationResult(result);
    } catch (e) {
      console.error('Optimization error', e);
      setOptimizeError('Wystąpił błąd podczas optymalizacji balansu.');
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleAcceptOptimization = () => {
    try {
      if (!optimizationResult || !employees || !scheduleParameters) return;

      const { id: _id, ...config } = (validationConfig || {}) as any;

      // Zbuduj listę aktywnych świąt (spójnie z walidacją wyżej)
      const holidays = (publicHolidays || [])
        .filter(h => h.active !== false)
        .filter(h => {
          const parts = (h.date || '').split('-');
          if (parts.length !== 3) return false;
          const y = parseInt(parts[0], 10);
          const m = parseInt(parts[1], 10);
          return y === getYear(currentDate) && m === (getMonth(currentDate) + 1);
        })
        .map(h => ({ date: h.date, workPolicy: h.workPolicy || 'closed' }));

      const revalidation = validateSchedule(
        optimizationResult.schedule,
        employees,
        leaveRequests || [],
        sickLeave || [],
        { ...(config as ValidationConfig), holidays, enableHolidayWorkChecks: true } as ValidationConfig,
        scheduleParameters,
        getMonth(currentDate) + 1,
        getYear(currentDate)
      );

      if (revalidation.criticalErrors && revalidation.criticalErrors.length > 0) {
        setOptimizeError('Optymalizacja wprowadza krytyczne błędy. Zmiany zostały odrzucone.');
        return;
      }

      setLocalSchedule(optimizationResult.schedule);
      setOptimizationResult(null);
      setOptimizeError(null);
    } catch (e) {
      console.error('Accept optimization error', e);
      setOptimizeError('Nie udało się zastosować optymalizacji.');
    }
  };

  const handleRejectOptimization = () => {
    setOptimizationResult(null);
    setOptimizeError(null);
  };

  const handleExportPDF = async () => {
    let refToExport = calendarRef;
    if (viewMode === 'timeline' && timelineRef.current) {
      refToExport = timelineRef;
    } else if (viewMode === 'table' && tableRef.current) {
      refToExport = tableRef;
    }

    if (!refToExport.current || !schedule) return;

    setIsExporting(true);

    try {
      // Capture the element as canvas
      const canvas = await html2canvas(refToExport.current, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        allowTaint: true,
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();

      // Set font with Unicode support for Polish characters
      pdf.setFont('helvetica', 'bold');

      // Calculate dimensions to fit the page properly
      const maxWidth = pageWidth - 10;
      const maxHeight = pageHeight - 35;

      let imgWidth = maxWidth;
      let imgHeight = (canvas.height * imgWidth) / canvas.width;

      // If height exceeds max, scale down width too
      if (imgHeight > maxHeight) {
        imgHeight = maxHeight;
        imgWidth = (canvas.width * imgHeight) / canvas.height;
      }

      // Center horizontally if needed
      const offsetX = (pageWidth - imgWidth) / 2;

      // Add title with Unicode support
      pdf.setFontSize(16);
      const viewTitle = viewMode === 'timeline' ? 'Oś czasu' : viewMode === 'table' ? 'Tabela' : 'Grafik pracy';
      const titleText = `${viewTitle} - ${format(currentDate, 'LLLL yyyy', { locale: pl })}`;
      pdf.text(titleText, pageWidth / 2, 15, { align: 'center' });

      // Add image with proper positioning
      pdf.addImage(imgData, 'PNG', offsetX, 25, imgWidth, imgHeight);

      // Add quarterly limits section if we have employment limits
      if (employmentLimits && employmentLimits.length > 0) {
        const sectionY = 25 + imgHeight + 10;
        pdf.setFontSize(12);
        pdf.setFont('helvetica', 'bold');
        pdf.text('Limity godzin pracy', 10, sectionY);
        
        pdf.setFontSize(10);
        pdf.setFont('helvetica', 'normal');
        
        let currentY = sectionY + 8;
        employmentLimits.forEach((limit, index) => {
          const etatText = limit.etat === 1 ? 'Pełen etat' : `${limit.etat} etatu`;
          const limitText = `${etatText}: Tygodniowo ${limit.weeklyMax}h, Miesięcznie ${limit.monthlyMax}h, Kwartalnie ${limit.quarterlyMax || 'N/A'}h`;
          
          pdf.text(limitText, 10, currentY);
          currentY += 6;
          
          // Add new page if needed
          if (currentY > pageHeight - 20) {
            pdf.addPage();
            currentY = 20;
          }
        });
      }

      // Save PDF
      const fileName = `${viewMode}-${format(currentDate, 'yyyy-MM', { locale: pl })}.pdf`;
      pdf.save(fileName);
    } catch (error) {
      console.error('Error exporting PDF:', error);
      alert('Wystąpił błąd podczas eksportu do PDF');
    } finally {
      setIsExporting(false);
    }
  };

  // Helper function to get shift times from scheduleParameters based on day of month
  const getShiftTimes = (shiftKey: string, dayOfMonth: number, scheduleParams: ScheduleParameters | null | undefined): string => {
    if (!scheduleParams) return 'N/A';

    // Create a date for the specified day of the current month to get correct day of week
    const dateForDay = new Date(getYear(currentDate), getMonth(currentDate), dayOfMonth);
    const dayOfWeek = getDay(dateForDay); // 0 = Sunday, 1 = Monday, ...
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const dayName = dayNames[dayOfWeek] as keyof ScheduleParameters;
    const dayData = scheduleParams[dayName] as any;

    if (!dayData) return 'N/A';

    let shiftSetting = null;
    if (dayData.rows && Array.isArray(dayData.rows)) {
      // Use first row's setting (default shifts)
      shiftSetting = dayData.rows[0]?.[shiftKey];
    } else {
      // Old format: direct shift access
      shiftSetting = dayData[shiftKey];
    }

    return shiftSetting?.start && shiftSetting?.end ? `${shiftSetting.start}-${shiftSetting.end}` : 'N/A';
  };

  // Helper function to escape CSV fields with commas or quotes
  const escapeCSV = (field: string): string => {
    if (field.includes(',') || field.includes('"') || field.includes('\n')) {
      return `"${field.replace(/"/g, '""')}"`;
    }
    return field;
  };

  // Helper function to calculate hours for a shift based on day of month
  const calculateHoursForShift = (shiftKey: string, dayOfMonth: number, scheduleParams: ScheduleParameters | null | undefined): number => {
    if (!scheduleParams) return 0;

    // Create a date for the specified day of the current month to get correct day of week
    const dateForDay = new Date(getYear(currentDate), getMonth(currentDate), dayOfMonth);
    const dayOfWeek = getDay(dateForDay); // 0 = Sunday, 1 = Monday, ...
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const dayName = dayNames[dayOfWeek] as keyof ScheduleParameters;
    const dayData = scheduleParams[dayName] as any;

    if (!dayData) return 0;

    let shiftSetting = null;
    if (dayData.rows && Array.isArray(dayData.rows)) {
      shiftSetting = dayData.rows[0]?.[shiftKey];
    } else {
      // Old format: direct shift access
      shiftSetting = dayData[shiftKey];
    }

    if (!shiftSetting?.start || !shiftSetting?.end) return 0;

    // Use differenceInMinutes for consistent calculation with EmployeeChartView
    const baseDate = new Date(2000, 0, 1);
    const [startHour, startMin] = shiftSetting.start.split(':').map(Number);
    const [endHour, endMin] = shiftSetting.end.split(':').map(Number);

    const startDate = new Date(baseDate.getTime());
    startDate.setHours(startHour, startMin, 0, 0);

    const endDate = new Date(baseDate.getTime());
    endDate.setHours(endHour, endMin, 0, 0);

    let calculatedHours = differenceInMinutes(endDate, startDate) / 60;
    if (calculatedHours < 0) calculatedHours += 24; // Handle overnight shifts

    return calculatedHours;
  };

  const handleExportCSV = () => {
    if (!schedule || !employees || !scheduleParameters) return;

    setIsExporting(true);
    try {
      let csvContent = '';
      const daysInMonth = getDaysInMonth(currentDate);

      if (viewMode === 'calendar') {
        // Calendar view CSV export - separated shift times and hours into individual columns
        csvContent = 'Data,Dzień tygodnia,Przesunięcie,Pracownik,Czas start,Czas koniec,Liczba godzin,Prowadzący\n';

        for (let day = 1; day <= daysInMonth; day++) {
          const dayOfWeek = getDayOfWeekName(day);
          const daySchedule = schedule[day.toString()];
          if (daySchedule) {
            shiftOrder.forEach((shiftKey) => {
              const shiftData = daySchedule[shiftKey];
              if (shiftData && shiftData.assignedEmployeeIds && shiftData.assignedEmployeeIds.length > 0) {
                shiftData.assignedEmployeeIds.forEach((empId) => {
                  const employee = employees.find(e => e.id === empId);
                  const isSupervisor = employee ? ['Kierownik', 'Z-ca kierownika', 'SSK'].includes(employee.role) : false;
                  const shiftTimes = getShiftTimes(shiftKey, day, scheduleParameters);
                  const hours = calculateHoursForShift(shiftKey, day, scheduleParameters);
                  const employeeName = employee ? `${employee.firstName} ${employee.lastName}` : empId;

                  // Parse shift times
                  let startTime = '';
                  let endTime = '';
                  if (shiftTimes && shiftTimes !== 'N/A') {
                    const [start, end] = shiftTimes.split('-');
                    startTime = start || '';
                    endTime = end || '';
                  }

                  csvContent += `${day},"${dayOfWeek}","${shiftMappings[shiftKey]}","${employeeName}","${startTime}","${endTime}",${hours.toFixed(1)},"${isSupervisor ? 'Tak' : 'Nie'}"\n`;
                });
              }
            });
          }
        }
      } else if (viewMode === 'timeline') {
        // Timeline view CSV export - separate columns for shift name and hours for each day
        csvContent = 'Pracownik,Etat';
        for (let day = 1; day <= daysInMonth; day++) {
          csvContent += `,Dzień ${day} Zmiana,Dzień ${day} Godziny`;
        }
        csvContent += ',Razem godzin,Dni pracy,Średnia godz/dzień\n';

        employees?.forEach((employee) => {
          let totalHours = 0;
          const row = [
            escapeCSV(`${employee.firstName} ${employee.lastName}`),
            employee.etat
          ];

          for (let day = 1; day <= daysInMonth; day++) {
            const daySchedule = schedule[day.toString()];
            let dayShiftName = '-';
            let dayHours = 0;

            if (daySchedule) {
              shiftOrder.forEach((shiftKey) => {
                const shiftData = daySchedule[shiftKey];
                if (shiftData?.assignedEmployeeIds?.includes(employee.id)) {
                  dayShiftName = shiftMappings[shiftKey];
                  dayHours = calculateHoursForShift(shiftKey, day, scheduleParameters);
                }
              });
            }

            row.push(dayShiftName);
            row.push(dayHours > 0 ? dayHours.toFixed(1) : '0');
            totalHours += dayHours;
          }

          const workingDays = countWorkingDays(employee.id);
          const avgHoursPerDay = workingDays > 0 ? (totalHours / workingDays).toFixed(1) : '0';

          row.push(totalHours.toFixed(2));
          row.push(workingDays.toString());
          row.push(avgHoursPerDay);

          csvContent += row.join(',') + '\n';
        });
      } else if (viewMode === 'chart') {
        // Chart view CSV export - one row per employee with detailed stats
        csvContent = 'Pracownik,Etat,Rola,Razem godzin,Limit tygodniowy,Limit miesięczny,Limit kwartalny,Różnica,Procent wykorzystania,Nadgodziny,Dni pracy,Średnia godz/dzień\n';

        employees?.forEach((employee) => {
          let totalHours = 0;

          for (let day = 1; day <= daysInMonth; day++) {
            const daySchedule = schedule[day.toString()];
            if (daySchedule) {
              shiftOrder.forEach((shiftKey) => {
                const shiftData = daySchedule[shiftKey];
                if (shiftData?.assignedEmployeeIds?.includes(employee.id)) {
                  totalHours += calculateHoursForShift(shiftKey, day, scheduleParameters);
                }
              });
            }
          }

          const monthlyLimit = getEmployeeMonthlyLimit(employee);
          const weeklyLimit = getEmployeeWeeklyLimit(employee);
          const quarterlyLimit = getEmployeeQuarterlyLimit(employee);
          const workingDays = countWorkingDays(employee.id);
          const avgHoursPerDay = workingDays > 0 ? (totalHours / workingDays) : 0;
          const difference = totalHours - monthlyLimit;
          const percentageUtilization = monthlyLimit > 0 ? (totalHours / monthlyLimit * 100) : 0;
          const overtime = difference > 0 ? difference : 0;

          csvContent += `"${employee.firstName} ${employee.lastName}","${employee.etat}","${employee.role}",${totalHours.toFixed(2)},${weeklyLimit},${monthlyLimit},${quarterlyLimit},${difference.toFixed(2)},${percentageUtilization.toFixed(1)},${overtime.toFixed(2)},${workingDays},${avgHoursPerDay.toFixed(1)}\n`;
        });
      }

      // Trigger CSV download
      const element = document.createElement('a');
      // Add BOM for Excel compatibility with UTF-8
      const bomPrefixed = '\uFEFF' + csvContent;
      element.setAttribute('href', `data:text/csv;charset=utf-8,${encodeURIComponent(bomPrefixed)}`);
      element.setAttribute('download', `${viewMode}-${format(currentDate, 'yyyy-MM')}.csv`);
      element.style.display = 'none';
      document.body.appendChild(element);
      element.click();
      document.body.removeChild(element);
    } catch (error) {
      console.error('Error exporting CSV:', error);
      alert('Wystąpił błąd podczas eksportu do CSV');
    } finally {
      setIsExporting(false);
    }
  };

  // Helper function to get employee monthly hour limit based on etat
  const getEmployeeMonthlyLimit = (employee: Employee): number => {
    const limit = employmentLimits?.find(l => l.etat === parseFloat(employee.etat));
    return limit?.monthlyMax || 160; // Default to standard 160 for full-time
  };

  // Helper function to get weekly limit for employee based on etat
  const getEmployeeWeeklyLimit = (employee: Employee): number => {
    const limit = employmentLimits?.find(l => l.etat === parseFloat(employee.etat));
    return limit?.weeklyMax || 40; // Default to standard 40 for full-time
  };

  // Helper function to get quarterly limit for employee based on etat
  const getEmployeeQuarterlyLimit = (employee: Employee): number => {
    const limit = employmentLimits?.find(l => l.etat === parseFloat(employee.etat));
    return limit?.quarterlyMax || 480; // Default to standard 480 for full-time
  };

  // Helper function to get day of week name in Polish
  const getDayOfWeekName = (dayOfMonth: number): string => {
    const dateForDay = new Date(getYear(currentDate), getMonth(currentDate), dayOfMonth);
    const dayOfWeek = getDay(dateForDay); // 0 = Sunday, 1 = Monday, ...
    const polishDayNames = ['Niedziela', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota'];
    return polishDayNames[dayOfWeek];
  };

  // Helper: zwróć nazwę dnia tygodnia w formacie klucza ScheduleParameters
  const getDayKeyForParams = (dayOfMonth: number): keyof ScheduleParameters => {
    const dateForDay = new Date(getYear(currentDate), getMonth(currentDate), dayOfMonth);
    const dayOfWeek = getDay(dateForDay); // 0 = Sunday
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
    return dayNames[dayOfWeek] as keyof ScheduleParameters;
  };

  // Helper: meta danego wiersza (typ + godziny) dla tooltips
  const getRowDetails = (
    shiftKey: string,
    dayOfMonth: number,
    rowId?: string
  ): { type?: string; start?: string; end?: string } => {
    if (!scheduleParameters || !rowId) return {};
    const dayKey = getDayKeyForParams(dayOfMonth);
    const dayData = scheduleParameters[dayKey] as any;
    const rows = (dayData && Array.isArray(dayData.rows)) ? (dayData.rows as any[]) : [];
    const row = rows.find(r => r?.id === rowId);
    if (!row) return {};
    const setting = row?.[shiftKey];
    return {
      type: row?.type,
      start: setting?.start,
      end: setting?.end,
    };
  };

  // Helper: kolory per-row (stała paleta na podstawie hash rowId)
  const getRowColorClass = (rowId?: string): string => {
    if (!rowId) return 'bg-gray-200 text-gray-800';
    const palette = [
      'bg-emerald-200 text-emerald-900',
      'bg-indigo-200 text-indigo-900',
      'bg-rose-200 text-rose-900',
      'bg-amber-200 text-amber-900',
      'bg-teal-200 text-teal-900',
      'bg-cyan-200 text-cyan-900',
    ];
    let hash = 0;
    for (let i = 0; i < rowId.length; i++) hash = (hash * 31 + rowId.charCodeAt(i)) >>> 0;
    const idx = hash % palette.length;
    return palette[idx];
  };

  // Helper function to count working days for an employee in the month
  const countWorkingDays = (employeeId: string): number => {
    if (!schedule) return 0;
    const daysInMonth = getDaysInMonth(currentDate);
    let workingDays = 0;

    for (let day = 1; day <= daysInMonth; day++) {
      const daySchedule = schedule[day.toString()];
      if (daySchedule) {
        for (const shiftKey in daySchedule) {
          if (daySchedule[shiftKey].assignedEmployeeIds?.includes(employeeId)) {
            workingDays++;
            break; // Count day only once even if multiple shifts
          }
        }
      }
    }
    return workingDays;
  };

  const renderScheduleCalendar = () => {
    if (isPending) {
        return (
          <div className="h-[400px] w-full flex flex-col items-center justify-center space-y-4">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <div className="text-center">
              <p className="text-lg font-semibold">AI generuje grafik...</p>
              <p className="text-sm text-muted-foreground">To może potrwać kilka sekund</p>
            </div>
          </div>
        )
    }
    if (!schedule) {
      return <p className="text-center text-muted-foreground py-12">Grafik nie został jeszcze wygenerowany.</p>;
    }

    // Check if viewing the same month/year as the generated/saved schedule
    const scheduleMonth = state.generatedMonth ? parseInt(state.generatedMonth) : savedSchedule?.month;
    const scheduleYear = state.generatedYear ? parseInt(state.generatedYear) : savedSchedule?.year;

    if (scheduleMonth && scheduleYear) {
      const currentMonth = getMonth(currentDate) + 1; // getMonth returns 0-11, we need 1-12
      const currentYear = getYear(currentDate);

      if (scheduleMonth !== currentMonth || scheduleYear !== currentYear) {
        const generatedDate = new Date(scheduleYear, scheduleMonth - 1, 1);
        return (
          <p className="text-center text-muted-foreground py-12">
            Grafik został wygenerowany dla {format(generatedDate, 'LLLL yyyy', { locale: pl })}.
            <br />
            Przełącz na ten miesiąc, aby go zobaczyć.
          </p>
        );
      }
    }

    const daysInMonth = getDaysInMonth(currentDate);
    const firstDayOfMonth = startOfMonth(currentDate);
    const startingDayOfWeek = (getDay(firstDayOfMonth) + 6) % 7; // 0 for Monday

    const dayHeaders = ['Pon', 'Wt', 'Śr', 'Czw', 'Pt', 'Sob', 'Ndz'];
    const emptyDays = Array.from({ length: startingDayOfWeek });
    const dayCells = Array.from({ length: daysInMonth }, (_, i) => i + 1);

    const getShiftColor = (shiftKey: string) => {
      switch(shiftKey) {
        case 'morning': return 'bg-yellow-200 text-yellow-900 font-semibold';
        case 'middle': return 'bg-sky-200 text-sky-900 font-semibold';
        case 'afternoon': return 'bg-purple-200 text-purple-900 font-semibold';
        default: return 'bg-gray-200 text-gray-900';
      }
    };

    // Mapowanie osób z błędami walidacji
    const employeesWithErrors = new Set<string>();
    if (validationResult?.criticalErrors) {
      validationResult.criticalErrors.forEach(error => {
        employeesWithErrors.add(error.employeeId);
      });
    }
    if (validationResult?.warnings) {
      validationResult.warnings.forEach(warning => {
        employeesWithErrors.add(warning.employeeId);
      });
    }

    // Funkcja do sprawdzenia czy pracownik jest prowadzącym zmianę
    const isShiftSupervisor = (employeeId: string): boolean => {
      const employee = employees?.find(e => e.id === employeeId);
      return employee ? ['Kierownik', 'Z-ca kierownika', 'SSK'].includes(employee.role) : false;
    };

    // Etap 7.5: Helper function - pobierz pracowników z shift (obsługuje zarówno nowy jak i stary format)
    const getShiftEmployees = (shiftData: any): Array<{ id: string; rowId?: string; index?: number }> => {
      // Nowy format (AIOutput v2) - tablica assignment objectów
      if (shiftData?.assignments && Array.isArray(shiftData.assignments)) {
        return shiftData.assignments
          .filter((a: any) => a.assignedEmployeeId)
          .map((a: any) => ({
            id: a.assignedEmployeeId,
            rowId: a.rowId,
            index: a.index,
          }));
      }
      // Stary format - flat assignedEmployeeIds array
      if (shiftData?.assignedEmployeeIds && Array.isArray(shiftData.assignedEmployeeIds)) {
        return shiftData.assignedEmployeeIds.map((id: string) => ({ id }));
      }
      return [];
    };

    return (
        <div className="space-y-4">
          {/* Legend */}
          <div className="flex items-center justify-center gap-8 text-sm pb-4 mb-4 border-b-2 border-gray-300 flex-wrap">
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
              <span className="font-semibold text-emerald-900">Osoba prowadząca zmianę</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-4 h-4 bg-red-200 border border-red-900"></div>
              <span className="font-semibold text-red-900">Błąd walidacji</span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1">
            {dayHeaders.map(day => <div key={day} className="text-center font-bold text-xs py-1 bg-muted rounded">{day}</div>)}
            {emptyDays.map((_, i) => <div key={`empty-${i}`}></div>)}
            {dayCells.map(day => {
                const daySchedule = schedule[day.toString()];
                const isWeekend = (startingDayOfWeek + day - 1) % 7 >= 5; // Saturday or Sunday

                return (
                    <div
                      key={day}
                      className={cn(
                        "border rounded p-1 min-h-[80px] flex flex-col transition-all hover:shadow-md cursor-pointer",
                        isWeekend ? "bg-gray-50 border-gray-300" : "bg-white border-gray-200"
                      )}
                      onClick={() => setEditingDay(day)}
                    >
                        <span className={cn(
                          "font-bold text-sm mb-1",
                          isWeekend ? "text-red-600" : "text-gray-700"
                        )}>{day}</span>
                        <div className="flex-1 space-y-1">
                            {daySchedule && shiftOrder.map((shiftKey) => {
                                const shiftData = daySchedule[shiftKey];
                                const shiftEmployees = getShiftEmployees(shiftData);
                                if (shiftEmployees.length > 0) {
                                    return (
                                        <div
                                          key={shiftKey}
                                          className={cn(
                                            "rounded p-0.5 text-xs",
                                            getShiftColor(shiftKey)
                                          )}
                                        >
                                            <div className="space-y-0">
                                                {shiftEmployees.map((emp, idx) => {
                                                  const hasError = employeesWithErrors.has(emp.id);
                                                  const isSupervisor = isShiftSupervisor(emp.id);
                                                  const meta = getRowDetails(shiftKey, day, emp.rowId);
                                                  return (
                                                    <div
                                                      key={`${emp.id}-${idx}`}
                                                      className={cn(
                                                        "truncate text-xs flex items-baseline gap-1",
                                                        hasError && "text-red-600 font-bold"
                                                      )}
                                                      title={emp.rowId ? `Wiersz: ${emp.rowId} [${emp.index}]${meta.start && meta.end ? ` • ${meta.start}-${meta.end}` : ''}${meta.type ? ` • Typ: ${meta.type}` : ''}` : undefined}
                                                    >
                                                      {/* Badge per-row */}
                                                      {emp.rowId && (
                                                        <span className={cn("px-1 py-0.5 rounded text-[10px] leading-none", getRowColorClass(emp.rowId))}>
                                                          {emp.rowId}
                                                        </span>
                                                      )}
                                                      <span>{getEmployeeName(emp.id)}</span>
                                                      {isSupervisor && <div className="flex-shrink-0 bg-emerald-200 border border-emerald-900" style={{width: '0.75em', height: '0.75em'}}></div>}
                                                    </div>
                                                  );
                                                })}
                                            </div>
                                        </div>
                                    )
                                }
                                return null;
                            })}
                        </div>
                    </div>
                )
            })}
          </div>
        </div>
    );
  }

  const renderSuggestions = () => {
    // Try to get suggestions from state (freshly generated) or savedSchedule (from database)
    const suggestionsSource = state.suggestions || savedSchedule?.suggestions;
    if (!suggestionsSource) return null;

    let suggestionsList = [];
    try {
        const parsed = JSON.parse(suggestionsSource);
        if (Array.isArray(parsed)) {
            suggestionsList = parsed;
        } else if (parsed && Array.isArray(parsed.suggestions)) {
            suggestionsList = parsed.suggestions;
        } else {
            return <p className="text-sm">{state.suggestions}</p>;
        }

        if (suggestionsList.length === 0) return <p className="text-muted-foreground text-sm">AI nie znalazło żadnych sugestii.</p>;

        // Post-process suggestions - replace employee IDs with names
        const processedSuggestions = suggestionsList.map((suggestion: string) => {
          let processed = suggestion;
          // Regex to find patterns like (ID) and replace with employee names
          employees?.forEach(emp => {
            const idPattern = new RegExp(`\\(${emp.id}\\)`, 'g');
            if (idPattern.test(processed)) {
              processed = processed.replace(idPattern, `(${emp.firstName} ${emp.lastName})`);
            }
          });
          return processed;
        });

        return (
            <ul className="space-y-2 text-sm">
                {processedSuggestions.map((suggestion: string, index: number) => (
                    <li key={index} className="flex gap-2">
                        <Sparkles className="h-4 w-4 mt-1 text-primary flex-shrink-0" /> <span>{suggestion}</span>
                    </li>
                ))}
            </ul>
        );

    } catch (e) {
        return <p className="text-sm">{state.suggestions}</p>;
    }
  }


  return (
    <div className="grid gap-6">
      <Card>
        <form action={formAction}>
          <CardHeader className="flex flex-col lg:flex-row lg:items-center lg:justify-between py-3 px-4">
            <div className='mb-2 lg:mb-0'>
              <CardTitle className="font-headline">Generator Grafików AI</CardTitle>
              <CardDescription>Stwórz nowy grafik pracy na podstawie dostępności pracowników i parametrów zmian.</CardDescription>
            </div>
            <div className="flex items-center gap-2">
                <Select value={(currentDate ? (getMonth(currentDate) + 1) : 1).toString()} onValueChange={handleSelectMonth}>
                    <SelectTrigger className="w-[150px]">
                        <SelectValue placeholder="Miesiąc" />
                    </SelectTrigger>
                    <SelectContent>
                        {months.map(m => <SelectItem key={m.value} value={m.value.toString()}>{m.label}</SelectItem>)}
                    </SelectContent>
                </Select>
                <Select value={(currentDate ? getYear(currentDate) : new Date().getFullYear()).toString()} onValueChange={handleSelectYear}>
                    <SelectTrigger className="w-[100px]">
                        <SelectValue placeholder="Rok" />
                    </SelectTrigger>
                    <SelectContent>
                        {years.map(y => <SelectItem key={y} value={y.toString()}>{y}</SelectItem>)}
                    </SelectContent>
                </Select>
                <input type="hidden" name="month" value={getMonth(currentDate) + 1} />
                <input type="hidden" name="year" value={getYear(currentDate)} />
                <input type="hidden" name="employeeData" value={JSON.stringify(employees || [])} />
                <input type="hidden" name="scheduleParams" value={JSON.stringify(scheduleParameters || {})} />
                <input type="hidden" name="leaveRequests" value={JSON.stringify(leaveRequests || [])} />
                <input type="hidden" name="sickLeave" value={JSON.stringify(sickLeave || [])} />
                <input type="hidden" name="aiGuidelines" value={aiGuidelines} />
                <input type="hidden" name="apiKey" value={apiKey} />
                <input type="hidden" name="validationConfig" value={JSON.stringify(validationConfig || {})} />
                <input type="hidden" name="publicHolidays" value={JSON.stringify((publicHolidays || []).filter(h => h.active !== false).map(h => h.date))} />
                <input type="hidden" name="employmentLimits" value={JSON.stringify(employmentLimits || [])} />
                <input type="hidden" name="objectives" value={JSON.stringify({ perEmployeeTarget: true, minimizeDeviation: true, balanceStrategy: 'prefer_fte_1_first' })} />
                <GenerateButton />
                <Button type="button" variant="secondary" className="ml-2" onClick={() => {
                  try {
                    const payload = {
                      month: getMonth(currentDate) + 1,
                      year: getYear(currentDate),
                      employees: employees || [],
                      scheduleParameters: scheduleParameters || {},
                      leaveRequests: leaveRequests || [],
                      sickLeave: sickLeave || [],
                      validationConfig: validationConfig || {},
                      holidaysISO: (function(){
                        try {
                          const { getPolishHolidaysISO } = require('@/lib/date-utils');
                          return getPolishHolidaysISO(getYear(currentDate), getMonth(currentDate) + 1);
                        } catch { return []; }
                      })(),
                      employmentLimits: employmentLimits || [],
                      objectives: {
                        perEmployeeTarget: true,
                        minimizeDeviation: true,
                        balanceStrategy: 'prefer_fte_1_first'
                      }
                    };
                    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `ai-payload-preview-${getYear(currentDate)}-${getMonth(currentDate) + 1}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                  } catch (e) {
                    console.error('Preview payload error', e);
                    alert('Nie udało się wygenerować podglądu payloadu AI');
                  }
                }}>Pokaż payload AI</Button>
                {enableBalanceOptimizerUI && (
                  <Button 
                    type="button" 
                    variant="outline" 
                    className="ml-2" 
                    disabled={!schedule || isOptimizing}
                    onClick={handleOptimizeBalance}
                  >
                    {isOptimizing ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Optymalizowanie...
                      </>
                    ) : (
                      <>
                        <TrendingUp className="mr-2 h-4 w-4" />
                        Optymalizuj Balans
                      </>
                    )}
                  </Button>
                )}
            </div>
          </CardHeader>
        </form>
      </Card>
      {/* Calendar Card with View Switcher */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between py-2 px-4">
          <div className='flex items-center gap-4'>
            <Button variant="ghost" size="icon" onClick={() => handleMonthChange('prev')}><ChevronLeft /></Button>
            <CardTitle className='capitalize text-lg'>{format(currentDate, 'LLLL yyyy', { locale: pl })}</CardTitle>
            <Button variant="ghost" size="icon" onClick={() => handleMonthChange('next')}><ChevronRight /></Button>
          </div>
          <div className="flex items-center gap-2">
            {saveSuccess && (
              <span className="text-sm text-green-600 mr-2">✓ Zapisano</span>
            )}
            <Button
              variant="default"
              size="sm"
              disabled={!schedule || isSaving}
              onClick={handleSaveSchedule}
            >
              {isSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Zapisywanie...
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4"/>
                  Zapisz
                </>
              )}
            </Button>
            <div className="flex gap-1">
              {enablePDFExport && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!schedule || isExporting}
                  onClick={handleExportPDF}
                >
                  {isExporting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Eksportowanie...
                    </>
                  ) : (
                    <>
                      <Download className="mr-2 h-4 w-4"/>
                      PDF
                    </>
                  )}
                </Button>
              )}
              {enableCSVExport && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!schedule || isExporting}
                  onClick={handleExportCSV}
                >
                  {isExporting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Eksportowanie...
                    </>
                  ) : (
                    <>
                      <Download className="mr-2 h-4 w-4"/>
                      CSV
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="py-2 px-4">
            <Tabs value={viewMode} onValueChange={setViewMode} className="w-full">
                <TabsList className={`grid w-full mb-4 ${enableTimelineView && enableChartView ? 'grid-cols-3' : enableTimelineView || enableChartView ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    <TabsTrigger value="calendar">Kalendarz</TabsTrigger>
                    {enableTimelineView && <TabsTrigger value="timeline">Oś czasu</TabsTrigger>}
                    {enableChartView && <TabsTrigger value="chart">Wykres</TabsTrigger>}
                </TabsList>
                <TabsContent value="calendar">
                    <div ref={calendarRef}>
                        {renderScheduleCalendar()}
                    </div>
                </TabsContent>
                {enableTimelineView && (
                    <TabsContent value="timeline">
                        <div ref={timelineRef}>
                            <TimelineView schedule={schedule} employees={employees} currentDate={currentDate} scheduleParams={scheduleParameters} />
                        </div>
                    </TabsContent>
                )}
                {enableChartView && (
                    <TabsContent value="chart">
                        <EmployeeChartView schedule={schedule} employees={employees} currentDate={currentDate} employmentLimits={employmentLimits} scheduleParams={scheduleParameters} />
                    </TabsContent>
                )}
            </Tabs>
        </CardContent>
      </Card>

      {/* Balance Optimizer Panel */}
      {enableBalanceOptimizerUI && optimizationResult && (
        <BalanceOptimizerPanel
          optimizationResult={optimizationResult}
          onAccept={handleAcceptOptimization}
          onReject={handleRejectOptimization}
          isLoading={isOptimizing}
        />
      )}

      {/* Error Alert for Balance Optimizer */}
      {optimizeError && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Błąd optymalizacji</AlertTitle>
          <AlertDescription>{optimizeError}</AlertDescription>
        </Alert>
      )}

      {/* Auto-fix Alert */}
      {state.autoFixApplied && (
        <>
          <AutoFixAlert onShowDetails={() => setShowAutoFixDetails(true)} />
          <AutoFixDetailsDialog
            open={showAutoFixDetails}
            onOpenChange={setShowAutoFixDetails}
            fixes={autoFixDetails}
          />
        </>
      )}

      {/* Suggestions and Validation - Below Calendar */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Left: Suggestions */}
        <Card>
          <CardHeader>
            <CardTitle>Sugestie Optymalizacji</CardTitle>
          </CardHeader>
          <CardContent>
            {isPending && !displayError && <p className="text-muted-foreground text-sm">AI analizuje dane...</p>}
            {!isPending && displayError && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Błąd</AlertTitle>
                <AlertDescription>{displayError}</AlertDescription>
              </Alert>
            )}
            {!isPending && !displayError && (
              renderSuggestions() || <p className="text-muted-foreground text-sm">Uruchom generator, aby otrzymać sugestie.</p>
            )}
          </CardContent>
        </Card>

        {/* Right: Validation */}
        {enableValidationPanel && (
          <Card>
            <CardHeader>
              <CardTitle>Walidacja grafiku pracy</CardTitle>
            </CardHeader>
            <CardContent>
              <ValidationPanel 
                validationResult={validationResult} 
                isLoading={isValidating || isLoadingEmployees || isLoadingLeaves || isLoadingSickLeaves || isLoadingParams}
                employeeFetcher={getEmployeeName}
              />
            </CardContent>
          </Card>
        )}
      </div>

      {/* Edit Day Dialog */}
      <EditDayDialog
        open={editingDay !== null}
        onOpenChange={(open) => !open && setEditingDay(null)}
        day={editingDay || 1}
        daySchedule={schedule && editingDay ? schedule[editingDay] : undefined}
        employees={employees || undefined}
        onSave={handleDayEdit}
      />
    </div>
  );
}
