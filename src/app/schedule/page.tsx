"use client";

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { AlertTriangle, Bot, Loader2, Sparkles, FileText, ChevronLeft, ChevronRight, Save, TrendingUp } from "lucide-react";
import { useScheduleGeneration } from './hooks/useScheduleGeneration';
import { useScheduleState } from './hooks/useScheduleState';
import { ScheduleGenerationPanel } from './components/generation/ScheduleGenerationPanel';
import { ScheduleProgressBar } from './components/generation/ScheduleProgressBar';
import { ExportButtons } from './components/actions/ExportButtons';
import { generateScheduleAction, indexScheduleForRAGAction } from '@/lib/actions';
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
import { collection, doc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { format, getDaysInMonth, startOfMonth, getDay, addMonths, subMonths, getYear, getMonth, set, differenceInMinutes } from 'date-fns';
import { pl } from 'date-fns/locale';
import { logger } from '@/lib/logger';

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
import { logger } from '@/lib/logger';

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
  // Balance optimizer state
  const [optimizationResult, setOptimizationResult] = useState<OptimizationResult | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [optimizeError, setOptimizeError] = useState<string | null>(null);

  // Feature flags
  const enableAIGeneration = isFeatureEnabled('enableAIGeneration');
  const enableValidationPanel = isFeatureEnabled('enableValidationPanel');
  const enableBalanceOptimizerUI = isFeatureEnabled('enableBalanceOptimizerUI');
  const enableTimelineView = isFeatureEnabled('enableTimelineView');
  const enableChartView = isFeatureEnabled('enableChartView');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [editingDay, setEditingDay] = useState<number | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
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
  const employmentLimitsCollection = useMemoFirebase(() => firestore ? collection(firestore, 'employmentTypeLimits') : null, [firestore]);
  const publicHolidaysCollection = useMemoFirebase(() => firestore ? collection(firestore, 'publicHolidays') : null, [firestore]);

  // Load saved schedule for current month/year
  const scheduleDocId = `${getMonth(currentDate) + 1}-${getYear(currentDate)}`;
  const savedScheduleRef = useMemoFirebase(() => firestore ? doc(firestore, 'schedules', scheduleDocId) : null, [firestore, scheduleDocId]);

  const { data: employees, isLoading: isLoadingEmployees } = useCollection<Employee>(employeesCollection);
  const { data: scheduleParameters, isLoading: isLoadingParams } = useDoc<ScheduleParameters>(scheduleParamsRef);
  const { data: leaveRequests, isLoading: isLoadingLeaves } = useCollection<LeaveRequest>(leavesCollection);
  const { data: sickLeave, isLoading: isLoadingSickLeaves } = useCollection<SickLeave>(sickLeavesCollection);
  const { data: publicHolidays } = useCollection<PublicHoliday>(publicHolidaysCollection);
  const { data: employmentLimits } = useCollection<EmploymentTypeLimit>(employmentLimitsCollection);
  const { data: savedSchedule } = useDoc<SavedSchedule>(savedScheduleRef);

  // NOWE: Custom hooks dla generowania i stanu
  const {
    isGenerating,
    progress,
    generatedSchedule: generatedScheduleFromHook,
    suggestions: suggestionsFromHook,
    error: errorFromHook,
    generatedMonth,
    generatedYear,
    generate,
  } = useScheduleGeneration({
    month: getMonth(currentDate) + 1,
    year: getYear(currentDate),
    employees: employees || undefined,
    scheduleParameters: scheduleParameters || undefined,
    leaveRequests: leaveRequests || undefined,
    sickLeave: sickLeave || undefined,
    publicHolidays: publicHolidays || undefined,
    employmentLimits: employmentLimits || undefined,
    aiGuidelines,
    apiKey,
  });

  const {
    schedule,
    localSchedule,
    setLocalSchedule,
    handleDayEdit: handleDayEditFromHook,
  } = useScheduleState({
    currentDate,
    generatedSchedule: generatedScheduleFromHook,
    generatedMonth,
    generatedYear,
    savedSchedule,
  });

  // Schedule state teraz zarządzany przez useScheduleState hook

  // Memoize schedule to prevent unnecessary re-validation runs
  const memoSchedule = useMemo(() => schedule, [schedule]);

  // Run validation when schedule or its dependencies change
  useEffect(() => {
    if (memoSchedule && employees && leaveRequests && sickLeave && scheduleParameters) {
      setIsValidating(true);
      // Extract config without WithId wrapper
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
        { holidays, enableHolidayWorkChecks: true } as ValidationConfig,
        scheduleParameters,
        employmentLimits || [],
        getMonth(currentDate) + 1,
        getYear(currentDate)
      );
      setValidationResult(result);
      setIsValidating(false);
    }
  }, [memoSchedule, employees, leaveRequests, sickLeave, scheduleParameters, currentDate, publicHolidays]);

  
  const displayError = useMemo(() => {
      if (generatedScheduleFromHook && !schedule) {
          return "AI zwróciło nieprawidłowy format grafiku. Spróbuj wygenerować ponownie.";
      }
      return errorFromHook;
  }, [errorFromHook, generatedScheduleFromHook, schedule]);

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

  const handleClearSchedule = async () => {
    if (!firestore) return;

    const currentMonth = getMonth(currentDate) + 1;
    const currentYear = getYear(currentDate);

    const confirmed = window.confirm(
      `Czy na pewno chcesz wyczyścić grafik dla ${format(currentDate, 'LLLL yyyy', { locale: pl })}?\n\nTa operacja usunie wszystkie dane wygenerowanego grafiku z bazy danych.`
    );

    if (!confirmed) return;

    setIsClearing(true);

    try {
      const docId = `${currentMonth}-${currentYear}`;
      const scheduleRef = doc(firestore, 'schedules', docId);

      // Delete the schedule document completely from Firestore
      await deleteDoc(scheduleRef);

      // Clear local state
      setLocalSchedule(null);

      alert('Grafik został wyczyszczony');
    } catch (error) {
      logger.error('[SchedulePage:clearSchedule] Błąd czyszczenia grafiku:', error);
      alert('Wystąpił błąd podczas czyszczenia grafiku');
    } finally {
      setIsClearing(false);
    }
  };

  const handleSaveSchedule = async () => {
    const generatedMonthNum = generatedMonth ? parseInt(generatedMonth || '', 10) : NaN;
    const generatedYearNum = generatedYear ? parseInt(generatedYear || '', 10) : NaN;
    const scheduleMonth = !isNaN(generatedMonthNum) ? generatedMonthNum : savedSchedule?.month;
    const scheduleYear = !isNaN(generatedYearNum) ? generatedYearNum : savedSchedule?.year;

    if (!schedule || !scheduleMonth || !scheduleYear || !firestore) return;

    setIsSaving(true);
    setSaveSuccess(false);

    try {
      // Create document ID from month-year (e.g., "10-2025")
      const docId = `${scheduleMonth}-${scheduleYear}`;
      const scheduleRef = doc(firestore, 'schedules', docId);

      // Zbuduj obiekt scheduleData - warunkowo exclude suggestions jeśli jest undefined
      const scheduleData: SavedSchedule = {
        month: scheduleMonth,
        year: scheduleYear,
        schedule,
        updatedAt: serverTimestamp(),
        ...(savedSchedule ? {} : { createdAt: serverTimestamp() }),
      };

      // Dodaj suggestions tylko jeśli ma wartość (nie undefined)
      const suggestionsValue = suggestionsFromHook || savedSchedule?.suggestions;
      if (suggestionsValue !== undefined) {
        scheduleData.suggestions = suggestionsValue;
      }

      await setDoc(scheduleRef, scheduleData, { merge: true });

      // ETAP 1: Indeksuj grafik do RAG (nieblokujące - nie czekamy na wynik)
      if (employees && employees.length > 0) {
        indexScheduleForRAGAction(scheduleData, employees).catch(error => {
          // Nie blokuj zapisu jeśli indexing się nie powiedzie
          logger.warn('[SchedulePage] Błąd indeksowania do RAG (nieblokujące):', error);
        });
      }

      setSaveSuccess(true);
      // WAŻNE: Użyj useEffect zamiast inline setTimeout, aby uniknąć memory leak
      // Zmieniamy na state-driven w componentDidUpdate patrz poniżej
    } catch (error) {
      logger.error('[SchedulePage:handleSaveSchedule] Błąd zapisu grafiku:', error);
      alert('Wystąpił błąd podczas zapisywania grafiku');
    } finally {
      setIsSaving(false);
    }
  };

  // Cleanup timeout dla saveSuccess message - uniknięcie memory leak
  useEffect(() => {
    if (!saveSuccess) return;

    const timer = setTimeout(() => setSaveSuccess(false), 3000);
    return () => clearTimeout(timer); // Cleanup: wyczyść timeout jeśli komponent się unmountuje
  }, [saveSuccess]);

  const handleDayEdit = (day: number, updatedDaySchedule: DailySchedule) => {
    if (!schedule) return;

    const newSchedule = {
      ...schedule,
      [day]: updatedDaySchedule,
    };

    setLocalSchedule(newSchedule);
  };

  // Helper function to convert etat to number (handles both old and new formats)
  const convertEtat = (etat: unknown): number => {
    if (typeof etat === 'number') {
      return etat;
    }
    if (typeof etat === 'string') {
      // Legacy format support (Firestore may still have old data)
      if (etat === 'Pełen' || etat === '1' || etat === '1.0') return 1;
      if (etat === '0,75' || etat === '0.75') return 0.75;
      if (etat === '0,5' || etat === '0.5') return 0.5;
      if (etat === '0,25' || etat === '0.25') return 0.25;
      const cleaned = etat.replace(',', '.');
      const parsed = parseFloat(cleaned);
      return isNaN(parsed) ? 1 : parsed;
    }
    return 1;
  };

  // Zbuduj listę pracowników z limitami (EmployeeWithLimits)
  const buildEmployeesWithLimits = () => {
    if (!employees || !employmentLimits) return [];
    return employees.map((emp) => {
      const etatNum = convertEtat(emp.etat);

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
      if (!schedule || !employees || !scheduleParameters || !employmentLimits) return;
      setIsOptimizing(true);
      setOptimizeError(null);

      const employeesWithLimits = buildEmployeesWithLimits();
      const result = await optimizeScheduleBalance(
        schedule,
        employeesWithLimits as any,
        scheduleParameters,
        employmentLimits.map(({ id, ...rest }) => rest), // Remove 'id' field
        getMonth(currentDate) + 1,
        getYear(currentDate),
        {} as ValidationConfig
      );

      setOptimizationResult(result);
    } catch (e) {
      logger.error('[SchedulePage:optimizeBalance] Błąd optymalizacji balansu:', e);
      setOptimizeError('Wystąpił błąd podczas optymalizacji balansu.');
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleAcceptOptimization = () => {
    try {
      if (!optimizationResult || !employees || !scheduleParameters) return;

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
        { holidays, enableHolidayWorkChecks: true } as ValidationConfig,
        scheduleParameters,
        (employmentLimits || []).map(({ id, ...rest }) => rest), // Remove 'id' field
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
      logger.error('[SchedulePage:handleAcceptOptimization] Błąd zastosowania optymalizacji:', e);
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
      logger.error('[SchedulePage:handleExportPDF] Błąd eksportu do PDF:', error);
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
      logger.error('[SchedulePage:handleExportCSV] Błąd eksportu do CSV:', error);
      alert('Wystąpił błąd podczas eksportu do CSV');
    } finally {
      setIsExporting(false);
    }
  };

  // Helper function to get employee monthly hour limit based on etat
  const getEmployeeMonthlyLimit = (employee: Employee): number => {
    const etatNum = convertEtat(employee.etat);
    const limit = employmentLimits?.find(l => l.etat === etatNum);
    return limit?.monthlyMax || 160; // Default to standard 160 for full-time
  };

  // Helper function to get weekly limit for employee based on etat
  const getEmployeeWeeklyLimit = (employee: Employee): number => {
    const etatNum = convertEtat(employee.etat);
    const limit = employmentLimits?.find(l => l.etat === etatNum);
    return limit?.weeklyMax || 40; // Default to standard 40 for full-time
  };

  // Helper function to get quarterly limit for employee based on etat
  const getEmployeeQuarterlyLimit = (employee: Employee): number => {
    const etatNum = convertEtat(employee.etat);
    const limit = employmentLimits?.find(l => l.etat === etatNum);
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
    if (isGenerating) {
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
    const scheduleMonth = generatedMonth ? parseInt(generatedMonth) : savedSchedule?.month;
    const scheduleYear = generatedYear ? parseInt(generatedYear) : savedSchedule?.year;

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
    const suggestionsSource = suggestionsFromHook || savedSchedule?.suggestions;
    if (!suggestionsSource) return null;

    let suggestionsList = [];
    try {
        const parsed = JSON.parse(suggestionsSource);
        if (Array.isArray(parsed)) {
            suggestionsList = parsed;
        } else if (parsed && Array.isArray(parsed.suggestions)) {
            suggestionsList = parsed.suggestions;
        } else {
            return <p className="text-sm">{suggestionsFromHook}</p>;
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
                {processedSuggestions.map((suggestion: any, index: number) => {
                    // Handle both string suggestions and structured objects {type, title, message}
                    const suggestionText = typeof suggestion === 'string' 
                      ? suggestion 
                      : (suggestion?.message || suggestion?.title || JSON.stringify(suggestion));
                    
                    return (
                      <li key={index} className="flex gap-2">
                          <Sparkles className="h-4 w-4 mt-1 text-primary flex-shrink-0" /> 
                          <span>{suggestionText}</span>
                      </li>
                    );
                })}
            </ul>
        );

    } catch (e) {
        return <p className="text-sm">{suggestionsFromHook}</p>;
    }
  }


  const handlePreviewPayload = () => {
    try {
      const payload = {
        month: getMonth(currentDate) + 1,
        year: getYear(currentDate),
        employees: employees || [],
        scheduleParameters: scheduleParameters || {},
        leaveRequests: leaveRequests || [],
        sickLeave: sickLeave || [],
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
      logger.error('[SchedulePage:downloadPayloadPreview] Błąd podglądu payloadu AI:', e);
      alert('Nie udało się wygenerować podglądu payloadu AI');
    }
  };

  return (
    <div className="grid gap-6">
      {/* Generation Panel */}
      <ScheduleGenerationPanel
        currentDate={currentDate}
        isGenerating={isGenerating}
        onGenerateClick={generate}
        onOptimizeClick={enableBalanceOptimizerUI ? handleOptimizeBalance : undefined}
        onPreviewPayloadClick={handlePreviewPayload}
        onMonthChange={(month) => setCurrentDate(currentDate => set(currentDate, { month: month - 1 }))}
        onYearChange={(year) => setCurrentDate(currentDate => set(currentDate, { year }))}
      />

      {/* Progress Bar (NEW) */}
      <ScheduleProgressBar progress={progress} isGenerating={isGenerating} />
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
            <ExportButtons
              onClear={handleClearSchedule}
              onExportPDF={handleExportPDF}
              onExportCSV={handleExportCSV}
              isExporting={isExporting}
              isClearing={isClearing}
              disabled={!schedule}
            />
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
      {autoFixDetails.length > 0 && (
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
            {isGenerating && !displayError && <p className="text-muted-foreground text-sm">AI analizuje dane...</p>}
            {!isGenerating && displayError && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Błąd</AlertTitle>
                <AlertDescription>{displayError}</AlertDescription>
              </Alert>
            )}
            {!isGenerating && !displayError && (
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
