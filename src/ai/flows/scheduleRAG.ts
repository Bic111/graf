import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { Document } from 'genkit/doc';
import {
  devLocalIndexerRef,
  devLocalRetrieverRef,
} from '@genkit-ai/dev-local-vectorstore';
import { readFileSync } from 'fs';
import { join } from 'path';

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