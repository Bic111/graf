"use client";

import { logger } from '@/lib/logger'

import React from 'react';
import { useForm, useFieldArray } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { MoreHorizontal, PlusCircle, Save, Bot, ShieldCheck, Trash2 } from 'lucide-react';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import type { ScheduleParameters, ScheduleTemplate, ValidationConfig, EmploymentTypeLimit, AIGuideline, ShiftRow, DailyShiftSettings } from "@/lib/types";
import { loadGuidelines, addGuideline, deleteGuideline, updateGuideline } from "@/lib/ai-guidelines";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
  SheetClose,
} from '@/components/ui/sheet';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';

import { useFirestore, useDoc, useCollection, useMemoFirebase } from '@/firebase';
import { collection, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { updateDocumentNonBlocking, addDocumentNonBlocking, deleteDocumentNonBlocking } from '@/firebase/non-blocking-updates';


const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
const invalidTimeMsg = "Nieprawidłowy format czasu (HH:MM)";

const shiftSettingSchema = z.object({
  start: z.string().regex(timeRegex, invalidTimeMsg).default('00:00'),
  end: z.string().regex(timeRegex, invalidTimeMsg).default('00:00'),
  count: z.coerce.number().min(0, "Liczba musi być nieujemna").default(0),
});

const shiftRowSchema = z.object({
  id: z.string().optional(),
  type: z.enum(['default', 'supervisor', 'custom']).optional().default('custom'),
  morning: shiftSettingSchema,
  middle: shiftSettingSchema,
  afternoon: shiftSettingSchema,
});

const dailyShiftSettingsSchema = z.object({
    rows: z.array(shiftRowSchema).optional(),
    // Backward compatibility - stara struktura
    morning: shiftSettingSchema.optional(),
    middle: shiftSettingSchema.optional(),
    afternoon: shiftSettingSchema.optional(),
}).refine(
  (data) => data.rows || (data.morning && data.middle && data.afternoon),
  "Wymagane są albo rows albo morning/middle/afternoon"
);

const scheduleParamsSchema = z.object({
  monday: dailyShiftSettingsSchema,
  tuesday: dailyShiftSettingsSchema,
  wednesday: dailyShiftSettingsSchema,
  thursday: dailyShiftSettingsSchema,
  friday: dailyShiftSettingsSchema,
  saturday: dailyShiftSettingsSchema,
  sunday: dailyShiftSettingsSchema,
});

const templateSchema = z.object({
    name: z.string().min(3, "Nazwa musi mieć co najmniej 3 znaki."),
    parameters: scheduleParamsSchema,
})

const employmentTypeLimitSchema = z.object({
  etat: z.coerce.number().min(0.1).max(1),
  dailyMax: z.coerce.number().min(1).max(24),
  weeklyMax: z.coerce.number().min(1).max(168),
  monthlyMax: z.coerce.number().min(1).max(744),
  quarterlyMax: z.coerce.number().min(1).max(2232).optional(),
});

const validationConfigSchema = z.object({
  dailyHoursMax: z.coerce.number().min(1).max(24),
  weeklyHoursMax: z.coerce.number().min(1).max(168),
  monthlyHoursMax: z.coerce.number().min(1),
  restBetweenShifts: z.coerce.number().min(0),
  weeklyRestPeriod: z.coerce.number().min(0),
  enableOvertimeWarnings: z.boolean().default(true),
  enableSundayWorkChecks: z.boolean().default(true),
});


type ScheduleParamsFormValues = z.infer<typeof scheduleParamsSchema>;
type TemplateFormValues = z.infer<typeof templateSchema>;
type ValidationConfigFormValues = z.infer<typeof validationConfigSchema>;
type EmploymentTypeLimitFormValues = z.infer<typeof employmentTypeLimitSchema>;

const dayMappings: { [key in keyof Omit<ScheduleParameters, 'id'>]: string } = {
    monday: "Poniedziałek",
    tuesday: "Wtorek",
    wednesday: "Środa",
    thursday: "Czwartek",
    friday: "Piątek",
    saturday: "Sobota",
    sunday: "Niedziela",
};
const shiftMappings: { [key: string]: string } = {
    morning: "Rano",
    middle: "Środek",
    afternoon: "Popołudniu",
}

/**
 * Migruje stare ustawienia zmian do nowego formatu z wierszami (client-side)
 */
function ensureRowsFormat(settings: DailyShiftSettings): { rows: ShiftRow[] } {
  // Jeśli już ma rows, zwróć bez zmian
  if (settings.rows && Array.isArray(settings.rows)) {
    return { rows: settings.rows };
  }

  // Jeśli to stary format (ma morning, middle, afternoon), konwertuj
  if (settings.morning && settings.middle && settings.afternoon) {
    const defaultRow: ShiftRow = {
      id: `default-${Date.now()}`,
      type: 'default',
      morning: settings.morning,
      middle: settings.middle,
      afternoon: settings.afternoon,
    };

    const supervisorRow: ShiftRow = {
      id: `supervisor-${Date.now()}`,
      type: 'supervisor',
      morning: { start: settings.morning.start, end: settings.morning.end, count: 1 },
      middle: { start: settings.middle.start, end: settings.middle.end, count: 1 },
      afternoon: { start: settings.afternoon.start, end: settings.afternoon.end, count: 1 },
    };

    return {
      rows: [defaultRow, supervisorRow],
    };
  }

  // Fallback - zwróć z domyślnymi wartościami
  return {
    rows: [
      {
        id: `default-${Date.now()}`,
        type: 'default',
        morning: { start: '00:00', end: '00:00', count: 0 },
        middle: { start: '00:00', end: '00:00', count: 0 },
        afternoon: { start: '00:00', end: '00:00', count: 0 },
      },
      {
        id: `supervisor-${Date.now()}`,
        type: 'supervisor',
        morning: { start: '00:00', end: '00:00', count: 0 },
        middle: { start: '00:00', end: '00:00', count: 0 },
        afternoon: { start: '00:00', end: '00:00', count: 0 },
      },
    ],
  };
}

/**
 * Komponent do edycji zmian dla jednego dnia
 * Wyświetla wiersze zmian (default, supervisor, custom) z możliwością dodawania nowych
 */
interface DayShiftSettingsProps {
  dayKey: keyof Omit<ScheduleParameters, 'id'>;
  dayName: string;
  control: any; // react-hook-form Control
}

function DayShiftSettings({ dayKey, dayName, control }: DayShiftSettingsProps) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: `${dayKey}.rows` as const,
  });

  const handleAddShift = () => {
    append({
      id: `custom-${Date.now()}`,
      type: 'custom',
      morning: { start: '00:00', end: '00:00', count: 0 },
      middle: { start: '00:00', end: '00:00', count: 0 },
      afternoon: { start: '00:00', end: '00:00', count: 0 },
    });
  };

  return (
    <div className="border rounded-lg p-4 space-y-4">
      <h3 className="font-semibold text-base">{dayName}</h3>

      {/* Wiersze zmian */}
      {fields.map((field, rowIndex) => {
        const rowType = control._formValues?.[dayKey]?.rows?.[rowIndex]?.type || 'custom';
        const isDefault = rowType === 'default';
        const isSupervisor = rowType === 'supervisor';
        const isCustom = rowType === 'custom';

        return (
          <div key={field.id} className="space-y-2 pb-3 border-b last:border-b-0">
            {/* Label wiersza */}
            {isSupervisor && (
              <p className="text-sm font-medium text-muted-foreground">Prowadzący zmianę</p>
            )}

            {/* Wiersze ze zmianami (Rano, Środek, Popołudniu) */}
            <div className="grid gap-3 sm:grid-cols-3">
              {(Object.keys(shiftMappings) as Array<'morning' | 'middle' | 'afternoon'>).map(
                (shiftKey) => (
                  <div key={`${field.id}-${shiftKey}`} className="flex flex-col gap-2">
                    <label className="text-xs font-medium text-muted-foreground">
                      {shiftMappings[shiftKey]}
                    </label>
                    <div className="flex gap-2">
                      {/* Start */}
                      <FormField
                        control={control}
                        name={`${dayKey}.rows.${rowIndex}.${shiftKey}.start`}
                        render={({ field }) => (
                          <FormItem className="flex-1">
                            <FormControl>
                              <Input
                                type="time"
                                {...field}
                                className="w-full"
                                placeholder="Start"
                              />
                            </FormControl>
                            <FormMessage className="text-xs" />
                          </FormItem>
                        )}
                      />

                      {/* End */}
                      <FormField
                        control={control}
                        name={`${dayKey}.rows.${rowIndex}.${shiftKey}.end`}
                        render={({ field }) => (
                          <FormItem className="flex-1">
                            <FormControl>
                              <Input
                                type="time"
                                {...field}
                                className="w-full"
                                placeholder="Koniec"
                              />
                            </FormControl>
                            <FormMessage className="text-xs" />
                          </FormItem>
                        )}
                      />

                      {/* Count */}
                      <FormField
                        control={control}
                        name={`${dayKey}.rows.${rowIndex}.${shiftKey}.count`}
                        render={({ field }) => (
                          <FormItem className="w-16">
                            <FormControl>
                              <Input
                                type="number"
                                min="0"
                                {...field}
                                className="w-full"
                                placeholder="Osób"
                              />
                            </FormControl>
                            <FormMessage className="text-xs" />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                )
              )}
            </div>

            {/* Przycisk Usuń dla custom wierszy */}
            {isCustom && (
              <div className="flex justify-end pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => remove(rowIndex)}
                  className="text-destructive"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Usuń
                </Button>
              </div>
            )}
          </div>
        );
      })}

      {/* Przycisk + dodaj kolejną */}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleAddShift}
        className="w-full"
      >
        <PlusCircle className="h-4 w-4 mr-2" />
        + dodaj kolejną
      </Button>
    </div>
  );
}

export default function SettingsPage() {
  const { toast } = useToast();
  const [isSheetOpen, setIsSheetOpen] = React.useState(false);
  const [editingTemplate, setEditingTemplate] = React.useState<ScheduleTemplate | null>(null);
  const [apiKey, setApiKey] = React.useState<string>('');
  const [guidelines, setGuidelines] = React.useState<AIGuideline[]>([]);
  const [isAddingGuideline, setIsAddingGuideline] = React.useState(false);
  const [editingGuideline, setEditingGuideline] = React.useState<AIGuideline | null>(null);
  const [guidelineText, setGuidelineText] = React.useState('');
  const [guidelinePriority, setGuidelinePriority] = React.useState<'wysoki' | 'sredni' | 'niski'>('wysoki');
  const [isAddingLimit, setIsAddingLimit] = React.useState(false);

  const firestore = useFirestore();

  // Load AI settings from localStorage
  React.useEffect(() => {
    const savedApiKey = localStorage.getItem("ai_api_key");
    if (savedApiKey) setApiKey(savedApiKey);
    const loaded = loadGuidelines();
    setGuidelines(loaded);
  }, []);

  const scheduleParamsRef = useMemoFirebase(() => firestore ? doc(firestore, 'scheduleParameters', 'default') : null, [firestore]);
  const templatesCollection = useMemoFirebase(() => firestore ? collection(firestore, 'scheduleTemplates') : null, [firestore]);
  const validationConfigRef = useMemoFirebase(() => firestore ? doc(firestore, 'validationRules', 'default') : null, [firestore]);
  const employmentLimitsCollection = useMemoFirebase(() => firestore ? collection(firestore, 'employmentTypeLimits') : null, [firestore]);

  const { data: scheduleParameters, isLoading: isLoadingParams } = useDoc<ScheduleParameters>(scheduleParamsRef);
  const { data: templates, isLoading: isLoadingTemplates } = useCollection<ScheduleTemplate>(templatesCollection);
  const { data: validationConfig, isLoading: isLoadingValidation } = useDoc<ValidationConfig>(validationConfigRef);
  const { data: employmentLimits, isLoading: isLoadingLimits } = useCollection<EmploymentTypeLimit>(employmentLimitsCollection);
  
  const defaultScheduleValues = React.useMemo(() => {
    const emptyRow = { start: '00:00', end: '00:00', count: 0 };
    const defaultRow: ShiftRow = {
      id: `default-${Date.now()}`,
      type: 'default',
      morning: emptyRow,
      middle: emptyRow,
      afternoon: emptyRow,
    };
    const supervisorRow: ShiftRow = {
      id: `supervisor-${Date.now()}`,
      type: 'supervisor',
      morning: emptyRow,
      middle: emptyRow,
      afternoon: emptyRow,
    };

    const dayDefaults = {
      rows: [defaultRow, supervisorRow],
    };

    return scheduleParamsSchema.parse({
      monday: dayDefaults,
      tuesday: dayDefaults,
      wednesday: dayDefaults,
      thursday: dayDefaults,
      friday: dayDefaults,
      saturday: dayDefaults,
      sunday: dayDefaults,
    });
  }, []);
  
  const defaultValidationValues = React.useMemo(
    () => validationConfigSchema.parse({
      dailyHoursMax: 12,
      weeklyHoursMax: 48,
      monthlyHoursMax: 208,
      restBetweenShifts: 11,
      weeklyRestPeriod: 35,
      enableOvertimeWarnings: true,
      enableSundayWorkChecks: true,
    }),
    []
  );

  const settingsForm = useForm<ScheduleParamsFormValues>({
    resolver: zodResolver(scheduleParamsSchema),
    defaultValues: defaultScheduleValues
  });

  const templateForm = useForm<TemplateFormValues>({
    resolver: zodResolver(templateSchema),
    defaultValues: {
      name: "",
      parameters: defaultScheduleValues,
    },
  });
  
  const validationForm = useForm<ValidationConfigFormValues>({
    resolver: zodResolver(validationConfigSchema),
    defaultValues: defaultValidationValues,
  });

  // Holidays helpers
  const [holidayYear, setHolidayYear] = React.useState<number>(new Date().getFullYear());
  const publicHolidaysCollection = useMemoFirebase(() => firestore ? collection(firestore, 'publicHolidays') : null, [firestore]);

  const limitForm = useForm<EmploymentTypeLimitFormValues>({
    resolver: zodResolver(employmentTypeLimitSchema),
    defaultValues: {
      etat: 1,
      dailyMax: 10,
      weeklyMax: 40,
      monthlyMax: 160,
      quarterlyMax: 480,
    },
  });

  React.useEffect(() => {
    if (scheduleParameters) {
        // Migruj stare dane do nowego formatu
        const migratedParams: Record<string, any> = { id: scheduleParameters.id };
        const days = Object.keys(scheduleParameters).filter(k => k !== 'id') as Array<keyof Omit<ScheduleParameters, 'id'>>;

        days.forEach(day => {
          const dailySettings = scheduleParameters[day];
          if (dailySettings) {
            migratedParams[day] = ensureRowsFormat(dailySettings);
          }
        });

        settingsForm.reset(scheduleParamsSchema.parse(migratedParams as ScheduleParameters));
    }
  }, [scheduleParameters, settingsForm, defaultScheduleValues]);

  React.useEffect(() => {
    if (validationConfig) {
        validationForm.reset(validationConfigSchema.parse(validationConfig));
    }
  }, [validationConfig, validationForm, defaultValidationValues]);

  function onSettingsSubmit(data: ScheduleParamsFormValues) {
    if (!scheduleParamsRef) return;
    updateDocumentNonBlocking(scheduleParamsRef, data);
    toast({
      title: "Ustawienia zapisane",
      description: "Twoje domyślne parametry grafiku zostały zaktualizowane.",
    });
  }
  
  function onValidationSubmit(data: ValidationConfigFormValues) {
    if (!validationConfigRef) return;
    updateDocumentNonBlocking(validationConfigRef, data);
    toast({
      title: "Reguły walidacji zapisane",
      description: "Twoje reguły walidacji zostały zaktualizowane.",
    });
  }

  const handleSaveApiKey = () => {
    localStorage.setItem("ai_api_key", apiKey);
    toast({
      title: "Klucz API zapisany",
      description: "Twój klucz API Gemini został zaktualizowany.",
    });
  };

  const handleAddGuideline = () => {
    if (!guidelineText.trim()) {
      toast({
        title: "Błąd",
        description: "Tekst zasady nie może być pusty.",
        variant: "destructive",
      });
      return;
    }

    try {
      if (editingGuideline) {
        updateGuideline(editingGuideline.id, guidelineText, guidelinePriority);
        const updated = loadGuidelines();
        setGuidelines(updated);
        toast({
          title: "Zasada zaktualizowana",
          description: "Twoja zasada została zmieniona.",
        });
      } else {
        addGuideline(guidelineText, guidelinePriority);
        const loaded = loadGuidelines();
        setGuidelines(loaded);
        toast({
          title: "Zasada dodana",
          description: "Nowa zasada została dodana do listy.",
        });
      }
      setGuidelineText('');
      setGuidelinePriority('wysoki');
      setIsAddingGuideline(false);
      setEditingGuideline(null);
    } catch (error) {
      toast({
        title: "Błąd",
        description: error instanceof Error ? error.message : "Nie udało się dodać zasady.",
        variant: "destructive",
      });
    }
  };

  const handleDeleteGuideline = (id: string) => {
    try {
      deleteGuideline(id);
      const loaded = loadGuidelines();
      setGuidelines(loaded);
      toast({
        title: "Zasada usunięta",
        description: "Wybrany zasada została usunięta.",
      });
    } catch (error) {
      toast({
        title: "Błąd",
        description: error instanceof Error ? error.message : "Nie udało się usunąć zasady.",
        variant: "destructive",
      });
    }
  };

  const handleEditGuideline = (guideline: AIGuideline) => {
    setEditingGuideline(guideline);
    setGuidelineText(guideline.text);
    setGuidelinePriority(guideline.priority);
    setIsAddingGuideline(true);
  };

  const handleCancelGuideline = () => {
    setIsAddingGuideline(false);
    setEditingGuideline(null);
    setGuidelineText('');
    setGuidelinePriority('wysoki');
  };
  
  const handleAddNewTemplate = () => {
    setEditingTemplate(null);
    const currentSettings = settingsForm.getValues();
    templateForm.reset({ name: "", parameters: currentSettings });
    setIsSheetOpen(true);
  };

  const handleEditTemplate = (template: ScheduleTemplate) => {
    setEditingTemplate(template);
    templateForm.reset(template);
    setIsSheetOpen(true);
  };

  const handleDeleteTemplate = (id: string) => {
    if (!firestore) return;
    const docRef = doc(firestore, 'scheduleTemplates', id);
    deleteDocumentNonBlocking(docRef);
    toast({
      title: "Wzorzec usunięty",
      description: "Wybrany wzorzec został usunięty.",
    });
  };

  const onTemplateSubmit = (data: TemplateFormValues) => {
    if (!firestore || !templatesCollection) return;
    if (editingTemplate) {
      const docRef = doc(firestore, 'scheduleTemplates', editingTemplate.id);
      updateDocumentNonBlocking(docRef, data);
      toast({
        title: "Wzorzec zaktualizowany",
        description: "Zmiany we wzorcu zostały zapisane.",
      });
    } else {
      addDocumentNonBlocking(templatesCollection, data);
      toast({
        title: "Wzorzec dodany",
        description: "Nowy wzorzec został utworzony.",
      });
    }
    setIsSheetOpen(false);
    templateForm.reset({ name: "", parameters: defaultScheduleValues });
  };

  const handleAddEmploymentLimit = (data: EmploymentTypeLimitFormValues) => {
    logger.debug('handleAddEmploymentLimit')
    logger.debug('employmentLimitsCollection:', employmentLimitsCollection)
    logger.debug('firestore:', firestore)
    logger.debug('Form data:', data)

    if (!employmentLimitsCollection || !firestore) {
      console.error('Missing collection or firestore:', { employmentLimitsCollection, firestore });
      return;
    }

    // Ensure all values are numbers
    const limitData = {
      etat: Number(data.etat),
      dailyMax: Number(data.dailyMax),
      weeklyMax: Number(data.weeklyMax),
      monthlyMax: Number(data.monthlyMax),
      quarterlyMax: data.quarterlyMax ? Number(data.quarterlyMax) : undefined,
    };

    logger.debug('Converted limit data:', limitData)
    logger.debug('About to call addDocumentNonBlocking...')

    try {
      const result = addDocumentNonBlocking(employmentLimitsCollection, limitData);
      logger.debug('addDocumentNonBlocking returned:', result)

      result.then((docRef) => {
        logger.debug('Document added successfully, ref:', docRef)
        toast({
          title: "Limit etatu dodany",
          description: `Limit dla etatu ${limitData.etat} został dodany.`,
        });
      }).catch((error) => {
        console.error('Error adding document:', error);
        toast({
          title: "Błąd",
          description: "Nie udało się dodać limitu etatu.",
          variant: "destructive"
        });
      });
    } catch (error) {
      console.error('Exception in addDocumentNonBlocking:', error);
    }

    setIsAddingLimit(false);
    limitForm.reset({ etat: 1, dailyMax: 10, weeklyMax: 40, monthlyMax: 160, quarterlyMax: 480 });
  };

  const handleDeleteEmploymentLimit = (id: string) => {
    if (!firestore) return;
    const docRef = doc(firestore, 'employmentTypeLimits', id);
    deleteDocumentNonBlocking(docRef);
    toast({
      title: "Limit usunięty",
      description: "Wybrany limit etatu został usunięty.",
    });
  };

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-6">
        <div className="grid gap-2">
            <h1 className="text-3xl font-bold font-headline">Ustawienia</h1>
            <p className="text-muted-foreground">Skonfiguruj parametry aplikacji, AI i walidacji grafiku.</p>
        </div>

        <Tabs defaultValue="shifts" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="shifts">Parametry zmian</TabsTrigger>
            <TabsTrigger value="ai"><Bot className="mr-2 h-4 w-4" />Konfiguracja AI</TabsTrigger>
            <TabsTrigger value="validation"><ShieldCheck className="mr-2 h-4 w-4" />Walidacja</TabsTrigger>
            <TabsTrigger value="holidays">Święta</TabsTrigger>
          </TabsList>

          {/* Shifts Tab */}
          <TabsContent value="shifts" className="space-y-6">
            <Form {...settingsForm}>
              <form onSubmit={settingsForm.handleSubmit(onSettingsSubmit)} className="grid gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="font-headline">Domyślne ustawienia zmian</CardTitle>
                    <CardDescription>Zdefiniuj domyślne godziny i wymaganą liczbę pracowników dla każdej zmiany. Będą one używane przy tworzeniu nowych wzorców.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {isLoadingParams ? (
                        <Skeleton className="h-64 w-full" />
                    ) : (
                    <div className="space-y-6">
                      {(Object.keys(dayMappings) as Array<keyof Omit<ScheduleParameters, 'id'>>).map((dayKey) => (
                        <DayShiftSettings
                          key={dayKey}
                          dayKey={dayKey}
                          dayName={dayMappings[dayKey]}
                          control={settingsForm.control}
                        />
                      ))}
                    </div>
                    )}
                  </CardContent>
                </Card>

                <div className="flex justify-end">
                  <Button type="submit" disabled={isLoadingParams}>Zapisz ustawienia</Button>
                </div>
              </form>
            </Form>

            <Card>
              <CardHeader className="flex flex-row items-center">
                  <div className="grid gap-2 flex-1">
                      <CardTitle className="font-headline">Wzorce grafików</CardTitle>
                      <CardDescription>
                      Zarządzaj wzorcami zmian do szybkiego tworzenia grafików.
                      </CardDescription>
                  </div>
                  <Button size="sm" className="h-8 gap-1" onClick={handleAddNewTemplate}>
                      <PlusCircle className="h-3.5 w-3.5" />
                      <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
                      Dodaj wzorzec
                      </span>
                  </Button>
              </CardHeader>
              <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Nazwa wzorca</TableHead>
                        <TableHead>
                          <span className="sr-only">Akcje</span>
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {isLoadingTemplates ? (
                          <TableRow><TableCell colSpan={2}><Skeleton className="h-4 w-full" /></TableCell></TableRow>
                      ) : (templates || []).map((template) => (
                        <TableRow key={template.id}>
                          <TableCell className="font-medium">{template.name}</TableCell>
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
                                <DropdownMenuItem onClick={() => handleEditTemplate(template)}>Edytuj</DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleDeleteTemplate(template.id)}>Usuń</DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Holidays Tab */}
          <TabsContent value="holidays" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Święta i dni wolne</CardTitle>
                <CardDescription>Zarządzaj listą świąt (dodaj/usuń). Pełna edycja dostępna również w zakładce /holidays.</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-2">Aby dodać nowe święta lub przeglądać pełną listę, przejdź do zakładki “Święta” w menu, lub skorzystaj z dedykowanej strony: /holidays.</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    try {
                      const year = new Date().getFullYear();
                      const { getPolishHolidaysDetailed } = require('@/lib/date-utils');
                      const list = getPolishHolidaysDetailed(year);
                      const text = list.map(h => `${h.date} – ${h.name}`).join('\n');
                      const blob = new Blob([text], { type: 'text/plain' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `swieta-${year}.txt`;
                      a.click();
                      URL.revokeObjectURL(url);
                    } catch (e) {
                      console.error('Generate holidays preview error', e);
                      alert('Nie udało się wygenerować listy świąt');
                    }
                  }}
                >Pokaż listę świąt (txt)</Button>

                <div className="mt-4 flex items-end gap-2 flex-wrap">
                  <div>
                    <label className="block text-sm font-medium mb-1">Rok</label>
                    <Input
                      type="number"
                      min={2000}
                      max={2100}
                      value={holidayYear}
                      onChange={(e) => setHolidayYear(parseInt(e.target.value || `${new Date().getFullYear()}`))}
                      className="w-28"
                    />
                  </div>
                  <Button
                    onClick={async () => {
                      try {
                        if (!firestore || !publicHolidaysCollection) {
                          alert('Brak połączenia z Firestore');
                          return;
                        }
                        const { getPolishHolidaysDetailed } = require('@/lib/date-utils');
                        const list = getPolishHolidaysDetailed(holidayYear);
                        for (const h of list) {
                          const id = h.date; // unikalnie po dacie
                          const ref = doc(firestore, 'publicHolidays', id);
                          await setDoc(ref, {
                            date: h.date,
                            name: h.name,
                            type: h.type,
                            source: 'system',
                            workPolicy: 'closed',
                            active: true,
                            updatedAt: serverTimestamp(),
                          }, { merge: true });
                        }
                        toast({ title: 'Święta zapisane', description: `Wygenerowano i zapisano święta dla roku ${holidayYear}.` });
                      } catch (e) {
                        console.error('Generate & save holidays error', e);
                        alert('Nie udało się zapisać świąt');
                      }
                    }}
                  >Generuj i zapisz święta (PL)</Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* AI Configuration Tab */}
          <TabsContent value="ai" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="font-headline flex items-center gap-2">
                  <Bot className="h-5 w-5" />
                  Konfiguracja AI
                </CardTitle>
                <CardDescription>
                  Skonfiguruj parametry generowania grafików przez AI, klucz API i zasady wytyczne.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="api-key">Klucz API Gemini</Label>
                  <p className="text-xs text-muted-foreground">
                    Klucz jest zapisywany w Twojej przeglądarce i nie jest nigdzie wysyłany.
                  </p>
                  <div className="flex gap-2">
                    <Input
                      id="api-key"
                      type="password"
                      placeholder="Wprowadź swój klucz API"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                    />
                    <Button onClick={handleSaveApiKey} size="sm">
                      <Save className="mr-2 h-4 w-4" />
                      Zapisz
                    </Button>
                  </div>
                </div>

                <div className="border-t pt-6 space-y-4">
                  <div>
                    <h4 className="font-semibold text-sm mb-3">Zasady dla AI</h4>
                    <p className="text-xs text-muted-foreground mb-3">
                      Dodaj nową zasadę poniżej lub edytuj istniejące. Wbudowane zasady (czerwone) edytuj tylko w ostateczności.
                    </p>
                  </div>

                  {/* Add/Edit Form - Always visible at top */}
                  {!isAddingGuideline ? (
                    <Button
                      variant="outline"
                      onClick={() => setIsAddingGuideline(true)}
                      className="w-full"
                    >
                      + Dodaj zasadę
                    </Button>
                  ) : (
                    <div className="border rounded-lg p-4 space-y-3 bg-muted/50">
                      <div className="space-y-2">
                        <Label htmlFor="guideline-text">
                          {editingGuideline && editingGuideline.isBuiltIn ? (
                            <span className="flex items-center gap-2 text-red-600">
                              ⚠️ Edytujesz wbudowaną zasadę!
                            </span>
                          ) : (
                            'Treść zasady'
                          )}
                        </Label>
                        <Textarea
                          id="guideline-text"
                          placeholder="Wpisz nową zasadę dla AI..."
                          value={guidelineText}
                          onChange={(e) => setGuidelineText(e.target.value)}
                          className="min-h-24"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="guideline-priority">Priorytet</Label>
                        <select
                          id="guideline-priority"
                          value={guidelinePriority}
                          onChange={(e) => setGuidelinePriority(e.target.value as 'wysoki' | 'sredni' | 'niski')}
                          className="w-full px-3 py-2 border rounded-md bg-background"
                        >
                          <option value="wysoki">🔴 Wysoki - Przepisy prawa, BHP, odpoczynek obowiązkowy</option>
                          <option value="sredni">🟡 Średni - Preferencje, zasady firmy, optymalizacja</option>
                          <option value="niski">🔵 Niski - Sugestie, nice-to-have bez wpływu na zgodność</option>
                        </select>
                      </div>

                      <p className="text-xs text-muted-foreground bg-background p-2 rounded border">
                        <strong>Hierarchia priorytetów:</strong><br/>
                        • <strong>WYSOKI</strong> - Przepisy prawa pracy, zasady BHP, minimum odpoczynek<br/>
                        • <strong>ŚREDNI</strong> - Preferencje pracowników, zasady wewnętrzne firmy, optymalne wykorzystanie<br/>
                        • <strong>NISKI</strong> - Sugestie optymalizacyjne, nie wpływające na zgodność prawną
                      </p>

                      {editingGuideline?.isBuiltIn && (
                        <div className="bg-yellow-50 border border-yellow-200 rounded p-2">
                          <p className="text-xs text-yellow-900">
                            <strong>⚠️ Uwaga!</strong> Edytujesz zasadę wbudowaną. Zmiany mogą spowodować niepoprawne generowanie grafików. Edytuj tylko w ostateczności!
                          </p>
                        </div>
                      )}

                      <div className="flex gap-2">
                        <Button onClick={handleAddGuideline} className="flex-1">
                          {editingGuideline ? 'Zaktualizuj zasadę' : 'Dodaj zasadę'}
                        </Button>
                        <Button
                          variant="outline"
                          onClick={handleCancelGuideline}
                          className="flex-1"
                        >
                          Anuluj
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* List of existing guidelines below form */}
                  <div className="space-y-2">
                    <h5 className="font-semibold text-sm">Wszystkie zasady</h5>
                    {guidelines.length === 0 ? (
                      <p className="text-xs text-muted-foreground text-center py-8 border rounded-lg">Brak zasad dla AI.</p>
                    ) : (
                      <div className="space-y-2">
                        {guidelines
                          .sort((a, b) => {
                            const priorityOrder = { wysoki: 0, sredni: 1, niski: 2 };
                            return priorityOrder[a.priority] - priorityOrder[b.priority];
                          })
                          .map((guideline) => {
                            const priorityColors = {
                              wysoki: 'bg-red-100 text-red-900',
                              sredni: 'bg-yellow-100 text-yellow-900',
                              niski: 'bg-blue-100 text-blue-900',
                            };
                            const priorityLabels = {
                              wysoki: 'WYSOKI',
                              sredni: 'ŚREDNI',
                              niski: 'NISKI',
                            };
                            const isBuiltin = guideline.isBuiltIn;

                            return (
                              <div key={guideline.id} className="border rounded-lg p-3 space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex-1 space-y-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className={`text-xs font-semibold px-2 py-1 rounded ${priorityColors[guideline.priority]}`}>
                                        {isBuiltin ? '🔴 ' : ''}{priorityLabels[guideline.priority]}{isBuiltin ? ' (HARDCODED)' : ''}
                                      </span>
                                    </div>
                                    <p className="text-sm text-foreground">{guideline.text}</p>
                                  </div>
                                  <div className="flex gap-1 flex-shrink-0">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => handleEditGuideline(guideline)}
                                    >
                                      Edytuj
                                    </Button>
                                    {!isBuiltin && (
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleDeleteGuideline(guideline.id)}
                                      >
                                        Usuń
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        }
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Validation Tab */}
          <TabsContent value="validation" className="space-y-6">
            <Form {...validationForm}>
              <form onSubmit={validationForm.handleSubmit(onValidationSubmit)} className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="font-headline flex items-center gap-2">
                      <ShieldCheck className="h-5 w-5" />
                      Reguły walidacji
                    </CardTitle>
                    <CardDescription>
                      Skonfiguruj parametry walidacji grafiku pracy zgodnie z Kodeksem Pracy. Zmiany zostaną zapisane w Firestore.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {isLoadingValidation ? <Skeleton className="h-64 w-full" /> : (
                      <div className="space-y-6">
                        <div className="rounded-lg border p-4 space-y-3">
                          <h4 className="font-semibold text-sm">Przerwy i odpoczynek</h4>
                          <div className="grid gap-4 sm:grid-cols-2">
                            <FormField
                              control={validationForm.control}
                              name="restBetweenShifts"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Minimalny odpoczynek dobowy (godziny)</FormLabel>
                                  <FormControl>
                                    <Input type="number" min="0" {...field} />
                                  </FormControl>
                                  <FormDescription>Zgodnie z KP: minimum 11h.</FormDescription>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={validationForm.control}
                              name="weeklyRestPeriod"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Minimalny odpoczynek tygodniowy (godziny)</FormLabel>
                                  <FormControl>
                                    <Input type="number" min="0" {...field} />
                                  </FormControl>
                                  <FormDescription>Zgodnie z KP: minimum 35h.</FormDescription>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          </div>
                        </div>

                        <div className="rounded-lg border p-4 space-y-3">
                          <h4 className="font-semibold text-sm">Limity godzin pracy</h4>
                          <div className="grid gap-4 sm:grid-cols-3">
                            <FormField
                              control={validationForm.control}
                              name="dailyHoursMax"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Maksymalnie dziennie</FormLabel>
                                  <FormControl>
                                    <Input type="number" min="0" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={validationForm.control}
                              name="weeklyHoursMax"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Maksymalnie tygodniowo</FormLabel>
                                  <FormControl>
                                    <Input type="number" min="0" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={validationForm.control}
                              name="monthlyHoursMax"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Maksymalnie miesięcznie</FormLabel>
                                  <FormControl>
                                    <Input type="number" min="0" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          </div>
                        </div>

  
                        <div className="rounded-lg border p-4 space-y-3">
                          <h4 className="font-semibold text-sm">Inne reguły</h4>
                           <div className="grid gap-4 sm:grid-cols-2">
                            <FormField
                              control={validationForm.control}
                              name="enableSundayWorkChecks"
                              render={({ field }) => (
                                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                                  <div className="space-y-0.5">
                                    <FormLabel>Sprawdzaj pracę w niedziele</FormLabel>
                                    <FormDescription>
                                      Włącz ostrzeżenia o pracy w niedziele.
                                    </FormDescription>
                                  </div>
                                  <FormControl>
                                    <Switch
                                      checked={field.value}
                                      onCheckedChange={field.onChange}
                                    />
                                  </FormControl>
                                </FormItem>
                              )}
                            />
                             <FormField
                              control={validationForm.control}
                              name="enableOvertimeWarnings"
                              render={({ field }) => (
                                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                                  <div className="space-y-0.5">
                                    <FormLabel>Ostrzeżenia o nadgodzinach</FormLabel>
                                     <FormDescription>
                                      Włącz ostrzeżenia o przekroczeniu limitów.
                                    </FormDescription>
                                  </div>
                                  <FormControl>
                                    <Switch
                                      checked={field.value}
                                      onCheckedChange={field.onChange}
                                    />
                                  </FormControl>
                                </FormItem>
                              )}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
                <div className="flex justify-end">
                  <Button type="submit" disabled={isLoadingValidation}>
                    <Save className="mr-2 h-4 w-4" />
                    Zapisz reguły walidacji
                  </Button>
                </div>
              </form>
            </Form>
            <Card className="mt-6">
              <CardHeader>
                <CardTitle className="font-headline flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5" />
                  Limity godzin według etatu
                </CardTitle>
                <CardDescription>
                  Skonfiguruj maksymalną liczbę godzin dla różnych etatów pracowników.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoadingLimits ? (
                  <Skeleton className="h-32 w-full" />
                ) : (
                  <div className="space-y-3">
                    <Table className="text-sm">
                      <TableHeader>
                        <TableRow>
                          <TableHead>Etat</TableHead>
                          <TableHead>Max dziennie</TableHead>
                          <TableHead>Max tydzień</TableHead>
                          <TableHead>Max miesiąc</TableHead>
                          <TableHead>Max kwartał</TableHead>
                          <TableHead className="w-12">Akcje</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {(employmentLimits || []).sort((a, b) => a.etat - b.etat).map((limit) => (
                          <TableRow key={limit.id}>
                            <TableCell className="font-medium">{limit.etat}</TableCell>
                            <TableCell>{limit.dailyMax}h</TableCell>
                            <TableCell>{limit.weeklyMax}h</TableCell>
                            <TableCell>{limit.monthlyMax}h</TableCell>
                            <TableCell>{limit.quarterlyMax ?? '-'}h</TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDeleteEmploymentLimit(limit.id!)}
                              >
                                Usuń
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    {!isAddingLimit ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setIsAddingLimit(true)}
                      >
                        + Dodaj limit
                      </Button>
                    ) : (
                      <Form {...limitForm}>
                        <form onSubmit={limitForm.handleSubmit(handleAddEmploymentLimit)} className="flex gap-2 flex-wrap">
                          <FormField
                            control={limitForm.control}
                            name="etat"
                            render={({ field }) => (
                              <FormItem>
                                <FormControl>
                                  <Input
                                    type="number"
                                    step="0.01"
                                    min="0.1"
                                    max="1"
                                    placeholder="Etat"
                                    className="w-24"
                                    value={field.value ?? ''}
                                    onChange={(e) => field.onChange(e.target.value === '' ? '' : parseFloat(e.target.value))}
                                    onBlur={field.onBlur}
                                    name={field.name}
                                    ref={field.ref}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={limitForm.control}
                            name="dailyMax"
                            render={({ field }) => (
                              <FormItem>
                                <FormControl>
                                  <Input
                                    type="number"
                                    min="1"
                                    max="24"
                                    placeholder="Dziennie"
                                    className="w-32"
                                    value={field.value ?? ''}
                                    onChange={(e) => field.onChange(e.target.value === '' ? '' : parseInt(e.target.value))}
                                    onBlur={field.onBlur}
                                    name={field.name}
                                    ref={field.ref}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={limitForm.control}
                            name="weeklyMax"
                            render={({ field }) => (
                              <FormItem>
                                <FormControl>
                                  <Input
                                    type="number"
                                    min="1"
                                    max="168"
                                    placeholder="Tygodniowo"
                                    className="w-32"
                                    value={field.value ?? ''}
                                    onChange={(e) => field.onChange(e.target.value === '' ? '' : parseInt(e.target.value))}
                                    onBlur={field.onBlur}
                                    name={field.name}
                                    ref={field.ref}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={limitForm.control}
                            name="monthlyMax"
                            render={({ field }) => (
                              <FormItem>
                                <FormControl>
                                  <Input
                                    type="number"
                                    min="1"
                                    max="744"
                                    placeholder="Miesięcznie"
                                    className="w-32"
                                    value={field.value ?? ''}
                                    onChange={(e) => field.onChange(e.target.value === '' ? '' : parseInt(e.target.value))}
                                    onBlur={field.onBlur}
                                    name={field.name}
                                    ref={field.ref}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={limitForm.control}
                            name="quarterlyMax"
                            render={({ field }) => (
                              <FormItem>
                                <FormControl>
                                  <Input
                                    type="number"
                                    min="1"
                                    max="2232"
                                    placeholder="Kwartalnie"
                                    className="w-36"
                                    value={field.value ?? ''}
                                    onChange={(e) => field.onChange(e.target.value === '' ? '' : parseInt(e.target.value))}
                                    onBlur={field.onBlur}
                                    name={field.name}
                                    ref={field.ref}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <div className="flex gap-2 items-end">
                            <Button type="submit" size="sm">Dodaj</Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setIsAddingLimit(false)}
                            >
                              Anuluj
                            </Button>
                          </div>
                        </form>
                      </Form>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

        </Tabs>

      <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
        <SheetContent className="sm:max-w-4xl flex flex-col">
          <SheetHeader>
            <SheetTitle className="font-headline">
              {editingTemplate ? 'Edytuj wzorzec' : 'Dodaj nowy wzorzec'}
            </SheetTitle>
            <SheetDescription>
              {editingTemplate
                ? 'Zaktualizuj dane wzorca.'
                : 'Wypełnij dane nowego wzorca grafiku.'}
            </SheetDescription>
          </SheetHeader>
          <ScrollArea className="flex-1">
            <Form {...templateForm}>
              <form onSubmit={templateForm.handleSubmit(onTemplateSubmit)} className="space-y-8 py-4 pr-6">
                  <FormField
                      control={templateForm.control}
                      name="name"
                      render={({ field }) => (
                          <FormItem>
                              <FormLabel>Nazwa wzorca</FormLabel>
                              <FormControl>
                                  <Input placeholder="np. Wzorzec standardowy" {...field} />
                              </FormControl>
                              <FormMessage />
                          </FormItem>
                      )}
                  />
                
                <Card>
                  <CardHeader>
                    <CardTitle className="font-headline text-lg">Ustawienia zmian</CardTitle>
                    <CardDescription>Zdefiniuj godziny i wymaganą liczbę pracowników dla każdej zmiany.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-6">
                      {(Object.keys(dayMappings) as Array<keyof Omit<ScheduleParameters, 'id'>>).map((dayKey) => (
                        <DayShiftSettings
                          key={dayKey}
                          dayKey={dayKey}
                          dayName={dayMappings[dayKey]}
                          control={templateForm.control}
                        />
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <SheetFooter className="sticky bottom-0 bg-background py-4">
                  <SheetClose asChild>
                    <Button type="button" variant="outline">Anuluj</Button>
                  </SheetClose>
                  <Button type="submit">Zapisz</Button>
                </SheetFooter>
              </form>
            </Form>
          </ScrollArea>
        </SheetContent>
      </Sheet>
    </div>
  );
}


