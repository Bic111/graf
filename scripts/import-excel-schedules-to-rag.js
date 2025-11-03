/**
 * Script do importu starych grafików z Excel do RAG
 * Użycie: node scripts/import-excel-schedules-to-rag.js <plik_excel.xlsx>
 * 
 * Wymaga: npm install xlsx
 */

const xlsx = require('xlsx');
const fs = require('fs');
const path = require('path');

// Helper do konwersji formatu Excel do JSON formatu aplikacji
function convertExcelToScheduleFormat(excelData) {
  const schedule = {};
  
  // Zakładam, że Excel ma kolumny: Date, Morning, Afternoon, Evening
  // i wiersze dla każdego dnia
  excelData.forEach(row => {
    const day = row.Date; // np. "1", "2", ..., "31"
    if (!day) return;
    
    schedule[day] = {
      morning: { assignedEmployeeIds: row.Morning ? row.Morning.split(',').filter(Boolean) : [] },
      afternoon: { assignedEmployeeIds: row.Afternoon ? row.Afternoon.split(',').filter(Boolean) : [] },
      evening: { assignedEmployeeIds: row.Evening ? row.Evening.split(',').filter(Boolean) : [] }
    };
  });
  
  return schedule;
}

// Konwersja do formatu RAG
function scheduleToText(schedule, employees = []) {
  const employeeMap = new Map(employees.map(emp => [emp.id, `${emp.firstName} ${emp.lastName}`]));
  
  const lines = [`Grafik dla miesiąca: ${schedule.month || 'nieznany'}/${schedule.year || 'nieznany'}`];
  lines.push(''); // Pusta linia
  
  Object.keys(schedule.schedule)
    .sort((a, b) => parseInt(a) - parseInt(b))
    .forEach(day => {
      const daySchedule = schedule.schedule[day];
      if (!daySchedule) return;
      
      const shiftLines = [];
      
      Object.entries(daySchedule).forEach(([shiftName, shift]) => {
        const employeeIds = shift.assignedEmployeeIds || [];
        if (employeeIds.length === 0) return;
        
        const employeeNames = employeeIds
          .map(id => employeeMap.get(id) || id)
          .filter(Boolean);
          
        const polishShiftName = {
          morning: 'rano',
          afternoon: 'popołudniu', 
          evening: 'wieczór',
          night: 'w nocy'
        }[shiftName] || shiftName;
        
        if (employeeNames.length > 0) {
          shiftLines.push(`${polishShiftName}[${employeeNames.join(', ')}]`);
        }
      });
      
      if (shiftLines.length > 0) {
        lines.push(`Dzień ${day}: ${shiftLines.join(' ')}`);
      }
    });
  
  return lines.join('\n');
}

// Główna funkcja importu
async function importExcelToRAG(excelFilePath) {
  try {
    console.log(`📁 Importowanie grafiku z: ${excelFilePath}`);
    
    // Wczytaj plik Excel
    const workbook = xlsx.readFile(excelFilePath);
    const sheetName = workbook.SheetNames[0]; // Pierwszy arkusz
    const worksheet = workbook.Sheets[sheetName];
    
    // Konwertuj na JSON
    const excelData = xlsx.utils.sheet_to_json(worksheet);
    console.log(`📊 Wczytano ${excelData.length} wierszy z Excel`);
    
    // Konwertuj do formatu aplikacji
    const schedule = convertExcelToScheduleFormat(excelData);
    
    // Przygotuj dane RAG
    const ragData = {
      month: path.basename(excelFilePath, '.xlsx').match(/(\d{1,2})-(\d{4})/)?.[1] || 'nieznany',
      year: path.basename(excelFilePath, '.xlsx').match(/(\d{1,2})-(\d{4})/)?.[2] || 'nieznany',
      schedule: schedule,
      source: `import-${path.basename(excelFilePath)}`,
      employeeCount: Object.keys(schedule).length
    };
    
    // Dodaj do pliku RAG danych
    const ragDataPath = path.join(process.cwd(), 'src/ai/rag_data/rag_data.json');
    let existingData = [];
    
    if (fs.existsSync(ragDataPath)) {
      const existingContent = fs.readFileSync(ragDataPath, 'utf8');
      try {
        existingData = JSON.parse(existingContent);
      } catch (e) {
        console.warn('⚠️ Błąd parsowania istniejących RAG danych, tworzę nowy plik');
        existingData = [];
      }
    }
    
    // Przygotuj dokument RAG
    const ragDocument = {
      id: `schedule-${ragData.month}-${ragData.year}`,
      content: scheduleToText(ragData),
      metadata: {
        source: ragData.source,
        month: parseInt(ragData.month),
        year: parseInt(ragData.year),
        employeeCount: ragData.employeeCount,
        importedAt: new Date().toISOString(),
        importType: 'excel'
      }
    };
    
    // Dodaj do istniejących danych
    existingData.push(ragDocument);
    
    // Zapisz zaktualizowane dane
    fs.writeFileSync(ragDataPath, JSON.stringify(existingData, null, 2));
    
    console.log(`✅ Grafik ${ragData.month}/${ragData.year} dodany do RAG`);
    console.log(`📝 Liczba dokumentów RAG: ${existingData.length}`);
    
    return ragDocument;
    
  } catch (error) {
    console.error('❌ Błąd importu:', error.message);
    throw error;
  }
}

// Batch import dla wielu plików
async function importMultipleExcelFiles(directoryPath) {
  try {
    const files = fs.readdirSync(directoryPath)
      .filter(file => file.endsWith('.xlsx') || file.endsWith('.xls'));
    
    console.log(`📁 Znaleziono ${files.length} plików Excel w ${directoryPath}`);
    
    for (const file of files) {
      const filePath = path.join(directoryPath, file);
      await importExcelToRAG(filePath);
    }
    
    console.log('✅ Wszystkie pliki zaimportowane pomyślnie');
    
  } catch (error) {
    console.error('❌ Błąd importu wsadowego:', error.message);
    throw error;
  }
}

// CLI interface
if (require.main === module) {
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    console.log(`
🤖 Importer grafików Excel do RAG

Użycie:
  node scripts/import-excel-schedules-to-rag.js <plik.xlsx>
  node scripts/import-excel-schedules-to-rag.js <directory/>  # dla wielu plików

Format Excel:
  Wymagane kolumny: Date, Morning, Afternoon, Evening
  Przykład: "1","Jan Kowalski,Anna Nowak","Piotr Wiśniewski",""
  
Po imporze uruchom: npm run genkit:dev i indeksuj dane w Genkit UI
    `);
    process.exit(1);
  }
  
  const targetPath = args[0];
  
  if (fs.statSync(targetPath).isDirectory()) {
    importMultipleExcelFiles(targetPath);
  } else {
    importExcelToRAG(targetPath);
  }
}

module.exports = {
  importExcelToRAG,
  importMultipleExcelFiles,
  scheduleToText,
  convertExcelToScheduleFormat
};
