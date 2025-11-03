import { NextRequest, NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { readFile } from 'fs/promises';
import * as xlsx from 'xlsx';

// Helper do konwersji Excel do formatu aplikacji
function convertExcelToScheduleFormat(excelData: any[]) {
  const schedule: any = {};
  
  excelData.forEach(row => {
    const day = row.Date?.toString().trim();
    if (!day || isNaN(parseInt(day))) return;
    
    schedule[day] = {
      morning: { assignedEmployeeIds: row.Morning ? row.Morning.split(',').map((s: string) => s.trim()).filter(Boolean) : [] },
      afternoon: { assignedEmployeeIds: row.Afternoon ? row.Afternoon.split(',').map((s: string) => s.trim()).filter(Boolean) : [] },
      evening: { assignedEmployeeIds: row.Evening ? row.Evening.split(',').map((s: string) => s.trim()).filter(Boolean) : [] }
    };
  });
  
  return schedule;
}

// Konwersja do formatu RAG
function scheduleToText(schedule: any, month?: string, year?: string) {
  const lines: string[] = [];
  
  if (month && year) {
    lines.push(`Grafik dla miesiąca ${month}/${year}:`);
  }
  lines.push('');
  
  Object.keys(schedule)
    .sort((a, b) => parseInt(a) - parseInt(b))
    .forEach(day => {
      const daySchedule = schedule[day];
      if (!daySchedule) return;
      
      const shiftLines: string[] = [];
      
      Object.entries(daySchedule).forEach(([shiftName, shift]: [string, any]) => {
        const employeeIds = shift.assignedEmployeeIds || [];
        if (employeeIds.length === 0) return;
        
        const polishShiftName = {
          morning: 'rano',
          afternoon: 'popołudniu', 
          evening: 'wieczór',
          night: 'w nocy'
        }[shiftName] || shiftName;
        
        if (employeeIds.length > 0) {
          shiftLines.push(`${polishShiftName}[${employeeIds.join(', ')}]`);
        }
      });
      
      if (shiftLines.length > 0) {
        lines.push(`Dzień ${day}: ${shiftLines.join(' ')}`);
      }
    });
  
  return lines.join('\n');
}

// Ekstrakcja miesiąca/roku z nazwy pliku
function extractMonthYear(filename: string): { month: string; year: string } | null {
  const match = filename.match(/(\d{1,2})-(\d{4})/);
  if (!match) return null;
  
  return {
    month: match[1].padStart(2, '0'),
    year: match[2]
  };
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    
    if (!file) {
      return NextResponse.json({ message: 'Brak pliku' }, { status: 400 });
    }

    // Sprawdź typ pliku
    if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      return NextResponse.json({ 
        message: 'Nieprawidłowy format pliku. Wymagany .xlsx lub .xls' 
      }, { status: 400 });
    }

    // Przeczytaj plik
    const buffer = await file.arrayBuffer();
    const workbook = xlsx.read(buffer);
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    
    // Konwertuj na JSON
    const excelData = xlsx.utils.sheet_to_json(worksheet) as any[];
    
    if (excelData.length === 0) {
      return NextResponse.json({ 
        message: 'Plik Excel jest pusty lub ma zły format' 
      }, { status: 400 });
    }

    // Sprawdź wymagane kolumny
    const firstRow = excelData[0];
    const requiredColumns = ['Date', 'Morning', 'Afternoon', 'Evening'];
    const missingColumns = requiredColumns.filter(col => !(col in firstRow));
    
    if (missingColumns.length > 0) {
      return NextResponse.json({ 
        message: `Brakujące kolumny: ${missingColumns.join(', ')}` 
      }, { status: 400 });
    }

    // Konwertuj do formatu aplikacji
    const schedule = convertExcelToScheduleFormat(excelData);
    
    // Ekstrahuj miesiąc/rok z nazwy pliku
    const monthYear = extractMonthYear(file.name);
    if (!monthYear) {
      return NextResponse.json({ 
        message: 'Nie można ustanowić miesiąca/roku z nazwy pliku. Użyj formatu "MM-RRRR.xlsx"' 
      }, { status: 400 });
    }

    // Przygotuj dane RAG
    const ragDocument = {
      id: `schedule-${monthYear.month}-${monthYear.year}`,
      content: scheduleToText(schedule, monthYear.month, monthYear.year),
      metadata: {
        source: `import-${file.name}`,
        month: parseInt(monthYear.month),
        year: parseInt(monthYear.year),
        employeeCount: Object.keys(schedule).length,
        importedAt: new Date().toISOString(),
        importType: 'excel'
      }
    };

    // Zapisz do istniejącego pliku RAG
    const ragDataPath = join(process.cwd(), 'src/ai/rag_data/rag_data.json');
    let existingData: any[] = [];
    
    try {
      // Upewnij się że katalog istnieje
      await mkdir(join(process.cwd(), 'src/ai/rag_data'), { recursive: true });
      
      const existingContent = await readFile(ragDataPath, 'utf8');
      existingData = JSON.parse(existingContent);
      
      // Sprawdź czy dokument już istnieje
      const existingIndex = existingData.findIndex((doc: any) => doc.id === ragDocument.id);
      if (existingIndex >= 0) {
        existingData[existingIndex] = ragDocument;
      } else {
        existingData.push(ragDocument);
      }
      
    } catch (error) {
      // Jeśli plik nie istnieje, stwórz nowy
      existingData = [ragDocument];
    }
    
    // Zapisz zaktualizowane dane
    await writeFile(ragDataPath, JSON.stringify(existingData, null, 2));
    
    return NextResponse.json({ 
      message: 'Grafik zaimportowany pomyślnie',
      month: monthYear.month,
      year: monthYear.year,
      documentId: ragDocument.id
    });

  } catch (error) {
    console.error('Błąd importu RAG:', error);
    return NextResponse.json({ 
      message: `Błąd serwera: ${error instanceof Error ? error.message : 'Nieznany błąd'}` 
    }, { status: 500 });
  }
}
