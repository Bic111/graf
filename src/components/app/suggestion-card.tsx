"use client"

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useActionState, useEffect, useState } from 'react';
import { getOptimizationSuggestionsAction } from '@/lib/actions';
import { useFirestore, useCollection, useDoc, useMemoFirebase } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { Employee, ScheduleParameters } from '@/lib/types';
import { Alert, AlertDescription, AlertTitle } from '../ui/alert';
import { Sparkles, AlertTriangle, Loader2 } from 'lucide-react';
import { useFormStatus } from 'react-dom';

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

function RefreshButton() {
    const { pending } = useFormStatus();
    return (
        <Button type="submit" disabled={pending} size="sm">
            {pending ? (
                <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Analizuję...
                </>
            ) : "Odśwież sugestie"}
        </Button>
    )
}


export function SuggestionCard() {
    const [state, formAction] = useActionState(getOptimizationSuggestionsAction, initialState);
    const [apiKey, setApiKey] = useState<string>('');

    useEffect(() => {
        const savedApiKey = localStorage.getItem("ai_api_key");
        if (savedApiKey) {
            setApiKey(savedApiKey);
        }
    }, []);

    const firestore = useFirestore();
    const employeesCollection = useMemoFirebase(() => firestore ? collection(firestore, 'employees') : null, [firestore]);
    const scheduleParamsRef = useMemoFirebase(() => firestore ? doc(firestore, 'scheduleParameters', 'default') : null, [firestore]);

    const { data: employees } = useCollection<Employee>(employeesCollection);
    const { data: scheduleParameters } = useDoc<ScheduleParameters>(scheduleParamsRef);

    const renderSuggestions = () => {
        const { pending } = useFormStatus();
        if (pending && !state.error) return <p className="text-sm text-muted-foreground">AI analizuje dane...</p>;
        if (!state.suggestions) return <p className="text-sm text-muted-foreground">Brak dostępnych sugestii. Kliknij "Odśwież", aby je wygenerować.</p>;
        
        let suggestionsList: string[] = [];
        try {
            if (Array.isArray(state.suggestions)) {
                suggestionsList = state.suggestions;
            } else if (typeof state.suggestions === 'string') {
                const parsed = JSON.parse(state.suggestions);
                if (Array.isArray(parsed)) {
                    suggestionsList = parsed;
                } else if (parsed.suggestions && Array.isArray(parsed.suggestions)) {
                    suggestionsList = parsed.suggestions;
                }
            }
        } catch (e) {
            return <p className="text-sm">{String(state.suggestions)}</p>;
        }

        if (suggestionsList.length === 0) {
             return <p className="text-sm text-muted-foreground">AI nie znalazło żadnych sugestii optymalizacji.</p>;
        }

        return (
            <ul className="space-y-2 text-sm">
                {suggestionsList.map((suggestion: string, index: number) => (
                    <li key={index} className="flex gap-2 items-start">
                        <Sparkles className="h-4 w-4 mt-0.5 text-primary flex-shrink-0" />
                        <span>{suggestion}</span>
                    </li>
                ))}
            </ul>
        );
    }

    const renderAlerts = () => {
        if (!state.alerts) return null;
        
        let alertsList: string[] = [];
        try {
            if (Array.isArray(state.alerts)) {
                alertsList = state.alerts;
            } else if (typeof state.alerts === 'string') {
                const parsed = JSON.parse(state.alerts);
                 if (Array.isArray(parsed)) {
                    alertsList = parsed;
                } else if (parsed.complianceAlerts && Array.isArray(parsed.complianceAlerts)) {
                    alertsList = parsed.complianceAlerts;
                }
            }
        } catch (e) {
            return <p className="text-sm text-destructive">{String(state.alerts)}</p>;
        }

        if (alertsList.length === 0) {
            return null;
        }

        return (
             <div className="mt-4">
                <h3 className="font-semibold flex items-center gap-2 mb-2"><AlertTriangle className="h-4 w-4 text-destructive"/> Alerty zgodności</h3>
                <ul className="list-disc pl-5 space-y-1 text-sm">
                    {alertsList.map((a, i) => <li key={`al-${i}`}>{a}</li>)}
                </ul>
            </div>
        );
    }
    
    return (
        <Card>
            <form action={formAction}>
                <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="font-semibold text-lg">Sugestie AI</CardTitle>
                    <input type="hidden" name="employeeData" value={JSON.stringify(employees || [])} />
                    <input type="hidden" name="configParams" value={JSON.stringify(scheduleParameters || {})} />
                    {apiKey && <input type="hidden" name="apiKey" value={apiKey} />}
                    <input type="hidden" name="scheduleData" value="{}" />
                    <input type="hidden" name="laborRegulations" value="" />
                   <RefreshButton />
                </CardHeader>
            </form>
            <CardContent className="space-y-4">
                {state.error && (
                    <Alert variant="destructive">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertTitle>Błąd</AlertTitle>
                        <AlertDescription>{state.error}</AlertDescription>
                    </Alert>
                )}
                {!state.error && renderSuggestions()}
                {!state.error && renderAlerts()}
            </CardContent>
        </Card>
    );
}
    