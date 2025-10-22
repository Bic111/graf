"use client";

import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { CheckCircle2, AlertTriangle, FileUp, Loader2 } from 'lucide-react';

type RuleStatus = 'success' | 'warning' | 'error' | 'idle';

const initialValidationRules = [
  { id: 'rule1', text: 'Zapewnienie co najmniej 11 godzin nieprzerwanego odpoczynku dobowego.', status: 'idle' as RuleStatus, details: '' },
  { id: 'rule2', text: 'Zapewnienie co najmniej 35 godzin nieprzerwanego odpoczynku tygodniowego.', status: 'idle' as RuleStatus, details: '' },
  { id: 'rule3', text: 'Przestrzeganie normy 5-dniowego tygodnia pracy.', status: 'idle' as RuleStatus, details: '' },
  { id: 'rule4', text: 'Nieprzekraczanie przeciętnie 40 godzin pracy w tygodniu.', status: 'idle' as RuleStatus, details: '' },
  { id: 'rule5', text: 'Praca w niedziele i święta jest rekompensowana.', status: 'idle' as RuleStatus, details: '' },
];

export default function ValidationPage() {
    const [validationRules, setValidationRules] = useState(initialValidationRules);
    const [isLoading, setIsLoading] = useState(false);
    const [scheduleInput, setScheduleInput] = useState("");

    const handleValidate = () => {
        setIsLoading(true);
        // Simulate AI validation
        setTimeout(() => {
            setValidationRules(prevRules => {
                const newRules = [...prevRules];
                newRules[0].status = 'success';
                newRules[1].status = 'success';
                newRules[2].status = 'warning';
                newRules[2].details = 'Wykryto pracę w 6 dniu tygodnia dla Jana Kowalskiego.';
                newRules[3].status = 'success';
                newRules[4].status = 'idle';
                return newRules;
            });
            setIsLoading(false);
        }, 2000);
    }

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="font-headline">Walidacja Grafiku</CardTitle>
          <CardDescription>
            Sprawdź zgodność swojego grafiku z przepisami prawa pracy i wewnętrznymi regulacjami.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
            <div className="p-6 border rounded-lg space-y-4">
                <h3 className="font-semibold text-lg">Wklej lub załaduj swój grafik</h3>
                <Textarea 
                    placeholder="Wklej tutaj dane grafiku w formacie JSON lub tekstowym..." 
                    className="min-h-[200px] font-mono text-sm"
                    value={scheduleInput}
                    onChange={(e) => setScheduleInput(e.target.value)}
                />
                <div className="flex justify-between items-center">
                    <Button variant="outline"><FileUp className="mr-2 h-4 w-4" /> Załaduj plik</Button>
                    <Button onClick={handleValidate} disabled={isLoading || !scheduleInput}>
                        {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Waliduj Grafik
                    </Button>
                </div>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Wyniki walidacji</CardTitle>
                    <CardDescription>Poniżej znajduje się status zgodności Twojego grafiku z kluczowymi przepisami.</CardDescription>
                </CardHeader>
                <CardContent>
                    {isLoading ? (
                        <p className="text-muted-foreground">Trwa analiza grafiku...</p>
                    ) : (
                        <ul className="space-y-3">
                            {validationRules.map(rule => (
                                <li key={rule.id} className="flex items-start gap-3">
                                    <div>
                                        {rule.status === 'success' && <CheckCircle2 className="h-5 w-5 text-green-500" />}
                                        {rule.status === 'warning' && <AlertTriangle className="h-5 w-5 text-yellow-500" />}
                                        {rule.status === 'error' && <AlertTriangle className="h-5 w-5 text-red-500" />}
                                        {rule.status === 'idle' && <CheckCircle2 className="h-5 w-5 text-muted-foreground" />}
                                    </div>
                                    <div className="flex-1">
                                        <p className="text-sm">{rule.text}</p>
                                        {(rule.status === 'warning' || rule.status === 'error') && rule.details && (
                                            <Alert variant="destructive" className="w-auto py-2 px-4 mt-2">
                                                <AlertTriangle className="h-4 w-4" />
                                                <AlertDescription>{rule.details}</AlertDescription>
                                            </Alert>
                                        )}
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </CardContent>
            </Card>

        </CardContent>
      </Card>
    </div>
  );
}

    