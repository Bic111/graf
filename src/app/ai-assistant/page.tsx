"use client";
import React, { useActionState, useState, useEffect } from 'react';
import { useFormStatus } from 'react-dom';

import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Bot, Loader2, Sparkles, AlertTriangle, Settings, Save } from 'lucide-react';
import { getOptimizationSuggestionsAction } from '@/lib/actions';
import { useFirestore, useCollection, useDoc, useMemoFirebase } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import type { Employee } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { ScheduleParameters } from '@/lib/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';


type ActionState = {
  suggestions: string[] | null;
  alerts: string[] | null;
  error: string | null;
};

const initialState: ActionState = {
  suggestions: null,
  alerts: null,
  error: null,
};

function SubmitButton() {
    const { pending } = useFormStatus();
    return (
        <Button type="submit" disabled={pending} className="w-full sm:w-auto">
            {pending ? (
            <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Analizuję...
            </>
            ) : (
            <>
                <Sparkles className="mr-2 h-4 w-4" />
                Wyślij polecenie
            </>
            )}
        </Button>
    )
}

export default function AiAssistantPage() {
  const [state, formAction] = useActionState(getOptimizationSuggestionsAction, initialState);
  const [apiKey, setApiKey] = useState<string>('');
  const { toast } = useToast();

  const firestore = useFirestore();
  const employeesCollection = useMemoFirebase(() => firestore ? collection(firestore, 'employees') : null, [firestore]);
  const scheduleParamsRef = useMemoFirebase(() => firestore ? doc(firestore, 'scheduleParameters', 'default') : null, [firestore]);

  const { data: employees, isLoading: isLoadingEmployees } = useCollection<Employee>(employeesCollection);
  const { data: scheduleParameters, isLoading: isLoadingParams } = useDoc<ScheduleParameters>(scheduleParamsRef);
  const { pending: isPending } = useFormStatus();

  useEffect(() => {
    const savedApiKey = localStorage.getItem("ai_api_key");
    if (savedApiKey) {
      setApiKey(savedApiKey);
    }
  }, []);

  const handleSaveSettings = () => {
    localStorage.setItem("ai_api_key", apiKey);
    toast({
      title: "Ustawienia AI zapisane",
      description: "Twój klucz API został zaktualizowany.",
    });
  };

  const isLoading = isPending || isLoadingEmployees || isLoadingParams;

  return (
    <div className="grid gap-6 max-w-3xl mx-auto">
      <Card>
        <CardHeader>
          <CardTitle className="font-headline text-2xl flex items-center gap-3"><Bot className="h-6 w-6"/>Asystent AI</CardTitle>
          <CardDescription>
            Poproś AI o sugestie dotyczące optymalizacji grafiku lub sprawdź zgodność z przepisami, wpisując swoje założenia.
          </CardDescription>
        </CardHeader>
        <form action={formAction}>
            <input type="hidden" name="employeeData" value={JSON.stringify(employees || [])} />
            <input type="hidden" name="configParams" value={JSON.stringify(scheduleParameters || {})} />
            <input type="hidden" name="scheduleData" value="{}" /> 
            {apiKey && <input type="hidden" name="apiKey" value={apiKey} />}
            
            <CardContent>
                <Textarea
                    name="laborRegulations"
                    id="ai-prompt"
                    placeholder="Wprowadź swoje polecenia i wytyczne tutaj. Przykłady:
- 'Jan Kowalski i Anna Nowak nie mogą pracować razem na tej samej zmianie.'
- 'Sprawdź, czy grafik jest zgodny z 35-godzinnym odpoczynkiem tygodniowym.'
- 'Zaproponuj, jak można zoptymalizować obsadę w weekendy.'"
                    className="min-h-[120px] text-sm"
                />
            </CardContent>
            <CardFooter>
                <SubmitButton />
            </CardFooter>
        </form>
      </Card>
      
       <Accordion type="single" collapsible className="w-full">
        <AccordionItem value="item-1">
          <AccordionTrigger>
            <h3 className="text-lg font-semibold flex items-center gap-2"><Settings className="h-5 w-5" />Ustawienia zaawansowane AI</h3>
          </AccordionTrigger>
          <AccordionContent>
            <Card className="border-none shadow-none">
              <CardContent className="pt-6">
                <div className="space-y-2">
                    <Label htmlFor="api-key" className="font-medium">Klucz API (Gemini)</Label>
                    <p className="text-xs text-muted-foreground">Klucz jest zapisywany w Twojej przeglądarce i nie jest nigdzie wysyłany.</p>
                    <div className="flex items-center gap-2">
                        <Input 
                            id="api-key" 
                            type="password" 
                            placeholder="Wprowadź swój klucz API"
                            value={apiKey}
                            onChange={(e) => setApiKey(e.target.value)}
                            className="w-full max-w-sm"
                        />
                        <Button onClick={handleSaveSettings} variant="outline" size="icon"><Save className="h-4 w-4"/></Button>
                    </div>
                </div>
              </CardContent>
            </Card>
          </AccordionContent>
        </AccordionItem>
      </Accordion>


      {isLoading && !state.error && (
          <Card>
              <CardHeader><CardTitle>Odpowiedź AI</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-4 w-1/2" />
              </CardContent>
          </Card>
      )}

      {!isLoading && (state.suggestions || state.alerts || state.error) && (
        <Card>
            <CardHeader>
                <CardTitle>Odpowiedź AI</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
                {state.error && (
                    <Alert variant="destructive">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertTitle>Błąd</AlertTitle>
                        <AlertDescription>{state.error}</AlertDescription>
                    </Alert>
                )}
                {state.suggestions && Array.isArray(state.suggestions) && state.suggestions.length > 0 && (
                    <div>
                        <h3 className="font-semibold flex items-center gap-2 mb-2"><Sparkles className="h-4 w-4 text-primary"/> Sugestie optymalizacji</h3>
                        <ul className="list-disc pl-5 space-y-1 text-sm">
                            {state.suggestions.map((s, i) => <li key={`sug-${i}`}>{s}</li>)}
                        </ul>
                    </div>
                )}
                 {state.alerts && Array.isArray(state.alerts) && state.alerts.length > 0 && (
                    <div>
                        <h3 className="font-semibold flex items-center gap-2 mb-2"><AlertTriangle className="h-4 w-4 text-destructive"/> Alerty zgodności</h3>
                        <ul className="list-disc pl-5 space-y-1 text-sm">
                            {state.alerts.map((a, i) => <li key={`al-${i}`}>{a}</li>)}
                        </ul>
                    </div>
                )}
                {!isLoading && !state.suggestions && !state.alerts && !state.error && <p className="text-muted-foreground">AI nie zwróciło żadnych sugestii ani alertów.</p>}
            </CardContent>
        </Card>
      )}
    </div>
  );
}
