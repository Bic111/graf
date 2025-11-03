'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Upload, FileText, CheckCircle, AlertCircle } from 'lucide-react';

export default function RAGImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [importStatus, setImportStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [importedCount, setImportedCount] = useState(0);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile && (selectedFile.name.endsWith('.xlsx') || selectedFile.name.endsWith('.xls'))) {
      setFile(selectedFile);
      setImportStatus('idle');
      setMessage('');
    } else {
      setMessage('Wybierz plik Excel (.xlsx lub .xls)');
      setImportStatus('error');
    }
  };

  const handleImport = async () => {
    if (!file) return;

    setImportStatus('loading');
    setMessage('Trwa importowanie grafiku...');

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/admin/import-rag', {
        method: 'POST',
        body: formData,
      });

      if (response.ok) {
        const result = await response.json();
        setImportStatus('success');
        setMessage(`Grafik ${result.month}/${result.year} pomyślnie zaimportowany do RAG!`);
        setImportedCount(prev => prev + 1);
      } else {
        const error = await response.json();
        setImportStatus('error');
        setMessage(`Błąd: ${error.message}`);
      }
    } catch (error) {
      setImportStatus('error');
      setMessage('Błąd połączenia z serwerem');
    }
  };

  return (
    <div className="container mx-auto py-8 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold">Import starych grafików do RAG</h1>
        <p className="text-muted-foreground">
          Dodaj grafiki z plików Excel do bazy wiedzy, aby AI używał ich jako wzorców
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Import pliku Excel
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="file-upload" className="text-sm font-medium">
              Wybierz plik grafiku (.xlsx lub .xls)
            </label>
            <Input
              id="file-upload"
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileSelect}
              className="file:text-blue-600"
            />
          </div>

          {file && (
            <div className="flex items-center gap-2 p-3 bg-muted rounded">
              <FileText className="h-4 w-4 text-blue-600" />
              <span className="text-sm">{file.name}</span>
              <span className="text-xs text-muted-foreground">
                ({(file.size / 1024).toFixed(1)} KB)
              </span>
            </div>
          )}

          <Button 
            onClick={handleImport} 
            disabled={!file || importStatus === 'loading'}
            className="w-full"
          >
            {importStatus === 'loading' ? 'Importowanie...' : 'Importuj grafik'}
          </Button>

          {message && (
            <Alert className={
              importStatus === 'success' ? 'border-green-200 bg-green-50' : 
              importStatus === 'error' ? 'border-red-200 bg-red-50' : 
              'border-blue-200 bg-blue-50'
            }>
              <AlertCircle className={`h-4 w-4 ${
                importStatus === 'success' ? 'text-green-600' :
                importStatus === 'error' ? 'text-red-600' :
                'text-blue-600'
              }`} />
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          )}

          {importedCount > 0 && (
            <Alert className="border-green-200 bg-green-50">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <AlertDescription>
                Zaimportowano {importedCount} grafik(ów) do RAG.
                Zrestartuj Genkit dev server i zindeksuj dane w UI.
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Wymagany format Excel</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="text-sm space-y-1">
            <p className="font-semibold">Wymagane kolumny:</p>
            <ul className="list-disc list-inside space-y-1 text-muted-foreground">
              <li><code>Date</code> - numer dnia (1-31)</li>
              <li><code>Morning</code> - pracownicy na zmianie porannej (przecinek separator)</li>
              <li><code>Afternoon</code> - pracownicy na zmianie popołudniowej</li>
              <li><code>Evening</code> - pracownicy na zmianie wieczorowej</li>
            </ul>
          </div>
          
          <div className="bg-muted p-3 rounded text-sm">
            <p className="font-semibold mb-2">Przykład:</p>
            <pre className="text-xs">| Date | Morning | Afternoon | Evening |
|------|---------|------------|---------|
| 1    | Jan Kowalski,Anna Nowak | Piotr Wiśniewski | |
| 2    | Ewa Nowak | Jan Kowalski,Piotr Wiśniewski | Tomasz Kowalski |</pre>
          </div>

          <div className="text-sm text-muted-foreground">
            <p className="font-semibold text-foreground">Nazwa pliku:</p>
            <p>Zalecany format: <code>Miesiąc-Rok.xlsx</code> np. <code>10-2024.xlsx</code></p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Kroki po imporcie</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="list-decimal list-inside space-y-2 text-sm">
            <li>Zaimportuj pliki Excel za pomocą formularza powyżej</li>
            <li>Uruchom Genkit dev server: <code>npm run genkit:dev</code></li>
            <li>Otwórz <a href="http://localhost:4000" target="_blank" className="text-blue-600 hover:underline">Genkit UI</a></li>
            <li>Idź do "Index" i uruchom <code>indexRagDocuments</code></li>
            <li>Sprawdź w UI czy dokumenty zostały zindeksowane</li>
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
