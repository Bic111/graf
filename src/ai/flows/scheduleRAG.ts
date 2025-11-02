import { ai } from '@/ai/genkit';
import { z, Document } from 'genkit';
import {
  devLocalIndexerRef,
  devLocalRetrieverRef,
} from '@genkit-ai/dev-local-vectorstore';
import { readFileSync } from 'fs';
import { join } from 'path';
import type { Schedule, Employee, SavedSchedule } from '@/lib/types';
import { logger } from '@/lib/logger';

// Define references to the indexer and retriever we configured in genkit.ts
export const scheduleIndexer = devLocalIndexerRef('scheduleRAG');
export const scheduleRetriever = devLocalRetrieverRef('scheduleRAG');

// Define the structure of our source documents
const RagDocument = z.object({
  id: z.string(),
  content: z.string(),
  metadata: z.object({
    source: z.string(),
    section: z.string(),
  }),
});

// Structure for schedule documents in RAG
const ScheduleDocumentMetadata = z.object({
  source: z.string().describe('Source identifier (e.g., "schedule-10-2025")'),
  month: z.number().describe('Month (1-12)'),
  year: z.number().describe('Year (YYYY)'),
  employeeCount: z.number().describe('Total number of employees'),
  roleDistribution: z.string().describe('Distribution of roles (e.g., "2 Kierownik, 5 Kasjer")'),
  shiftPattern: z.string().optional().describe('Pattern description (e.g., "wiele zmian nocnych")'),
});

// FLOW 1: Indexing
// This flow reads the JSON file and loads it into the local vector store.
// It only needs to be run once, or when the source documents change.
export const indexRagDocuments = ai.defineFlow(
  {
    name: 'indexRagDocuments',
  },
  async () => {
    // Load the JSON data
    const ragDataPath = join(__dirname, '../rag_data/rag_data.json');
    const ragFileContent = readFileSync(ragDataPath, 'utf-8');
    const ragJson = JSON.parse(ragFileContent);
    const validatedDocs = z.array(RagDocument).parse(ragJson);

    // Convert to Genkit Document objects
    const documents = validatedDocs.map((doc) => {
      return Document.fromText(doc.content, doc.metadata);
    });

    // Index the documents
    await ai.index({
      indexer: scheduleIndexer,
      documents,
    });

    return {
      success: true,
      documentsIndexed: documents.length,
    };
  }
);

// FLOW 2: Retrieval and Generation (The main RAG flow)
// This flow uses the indexed data to answer questions.
export const askScheduleRAG = ai.defineFlow(
  {
    name: 'askScheduleRAG',
    inputSchema: z.string(),
    outputSchema: z.string(),
  },
  async (query: string): Promise<string> => {
    // 1. Retrieve relevant documents from the vector store
    const relevantDocs = await ai.retrieve({
      retriever: scheduleRetriever,
      query: query,
      options: { k: 3 }, // Get top 3 results
    });

    // 2. Define the prompt template
    const prompt = `
      Jesteś ekspertem od tworzenia grafików pracy.
      Odpowiedz na poniższe pytanie, opierając się na dostarczonym kontekście.

      KONTEKST:
      ${relevantDocs.map((doc) => doc.content).join('\n---\n')}

      PYTANIE:
      ${query}
    `;

    // 3. Generate the response
    const response = await ai.generate({
      prompt: prompt,
    });

    return response.text;
  }
);

// ============================================================================
// ETAP 1: Funkcje pomocnicze do konwersji grafiku do tekstu
// ============================================================================

/**
 * Konwertuje Schedule (JSON) do tekstu sformatowanego dla embedding
 * Format: "Grafik dla miesiąca X: Dzien 1: rano[emp1,emp2] popołudnie[emp3]..."
 */
export function scheduleToText(
  schedule: Schedule,
  employees: Employee[],
  month: number,
  year: number
): string {
  const employeeMap = new Map(employees.map(emp => [emp.id, `${emp.firstName} ${emp.lastName}`]));
  
  const lines: string[] = [];
  lines.push(`Grafik dla miesiąca ${month}/${year}:`);
  
  // Przejdź przez wszystkie dni miesiąca (1-31)
  Object.keys(schedule)
    .sort((a, b) => parseInt(a) - parseInt(b))
    .forEach(day => {
      const daySchedule = schedule[day];
      if (!daySchedule) return;
      
      const shiftLines: string[] = [];
      
      Object.entries(daySchedule).forEach(([shiftName, shift]) => {
        const employeeIds = shift.assignedEmployeeIds || [];
        if (employeeIds.length === 0) return;
        
        const employeeNames = employeeIds
          .map(id => employeeMap.get(id) || id)
          .filter(Boolean);
        
        if (employeeNames.length > 0) {
          shiftLines.push(`${shiftName}[${employeeNames.join(', ')}]`);
        }
      });
      
      if (shiftLines.length > 0) {
        lines.push(`Dzień ${day}: ${shiftLines.join(' ')}`);
      }
    });
  
  return lines.join('\n');
}

/**
 * Ekstrahuje metadata z grafiku dla lepszego search
 */
export function extractScheduleMetadata(
  schedule: Schedule,
  employees: Employee[],
  month: number,
  year: number
): z.infer<typeof ScheduleDocumentMetadata> {
  const employeeCount = employees.length;
  
  // Oblicz rozkład ról
  const roleCounts = new Map<string, number>();
  employees.forEach(emp => {
    const count = roleCounts.get(emp.role) || 0;
    roleCounts.set(emp.role, count + 1);
  });
  
  const roleDistribution = Array.from(roleCounts.entries())
    .map(([role, count]) => `${count} ${role}`)
    .join(', ');
  
  // Sprawdź wzorce zmian (np. wiele zmian nocnych)
  const hasNightShifts = Object.values(schedule).some(daySchedule => {
    if (!daySchedule) return false;
    // Sprawdź czy są zmiany które kończą się między 00:00-06:00
    // Na razie uproszczone - można rozszerzyć
    return Object.keys(daySchedule).length > 0;
  });
  
  const shiftPattern = hasNightShifts ? 'zmiany nocne obecne' : 'tylko zmiany dzienne';
  
  return {
    source: `schedule-${month}-${year}`,
    month,
    year,
    employeeCount,
    roleDistribution,
    shiftPattern,
  };
}

// ============================================================================
// ETAP 1: Funkcja do indeksowania grafiku do RAG
// ============================================================================

/**
 * Indeksuje wygenerowany/zapisany grafik do RAG vectorstore
 * Wywoływane po zapisaniu grafiku do Firestore
 */
export async function indexScheduleForRAG(
  savedSchedule: SavedSchedule,
  employees: Employee[]
): Promise<void> {
  try {
    if (!savedSchedule.schedule || !savedSchedule.month || !savedSchedule.year) {
      logger.warn('[RAG] Nie można zindeksować grafiku - brak wymaganych danych');
      return;
    }
    
    // Konwertuj grafik do tekstu
    const scheduleText = scheduleToText(
      savedSchedule.schedule,
      employees,
      savedSchedule.month,
      savedSchedule.year
    );
    
    // Ekstrahuj metadata
    const metadata = extractScheduleMetadata(
      savedSchedule.schedule,
      employees,
      savedSchedule.month,
      savedSchedule.year
    );
    
    // Utwórz Document dla Genkit
    const document = Document.fromText(scheduleText, {
      source: metadata.source,
      section: `schedule-${metadata.month}-${metadata.year}`,
      ...metadata,
    });
    
    // Indeksuj do vectorstore
    await ai.index({
      indexer: scheduleIndexer,
      documents: [document],
    });
    
    logger.debug(`[RAG] Grafik zindeksowany: ${metadata.source} (${metadata.employeeCount} pracowników)`);
  } catch (error) {
    // Nie blokuj zapisu grafiku jeśli indexing się nie powiedzie
    logger.error('[RAG] Błąd indeksowania grafiku:', error);
  }
}