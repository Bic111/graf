import {genkit, type GenkitOptions} from 'genkit';
import {googleAI} from '@genkit-ai/google-genai';
import { devLocalVectorstore } from '@genkit-ai/dev-local-vectorstore';

// Pobierz klucz API z env na starcie (fallback)
const envApiKey = process.env.GOOGLE_GENAI_API_KEY || process.env.GEMINI_API_KEY;

/**
 * Tworzy instancję Genkit z podanym kluczem API
 * Używane zarówno do inicjalizacji globalnej jak i dynamicznej w Server Actions
 */
function createGenkitInstance(apiKey?: string): ReturnType<typeof genkit> {
  const keyToUse = apiKey || envApiKey;

  const options: GenkitOptions = {
    plugins: [
      googleAI({ apiKey: keyToUse }),
      devLocalVectorstore([
        {
          indexName: 'scheduleRAG',
          embedder: 'googleai/text-embedding-004',
        },
      ]),
    ],
    model: 'googleai/gemini-2.5-pro',
  };

  return genkit(options);
}

// Globalna instancja Genkit (używana jako fallback)
export const ai = createGenkitInstance();

/**
 * Tworzy nową instancję Genkit z kluczem API z Firestore
 * Używane w Server Actions gdy klucz jest przechowywany w Firestore
 */
export function createGenkitWithApiKey(apiKey: string): ReturnType<typeof genkit> {
  return createGenkitInstance(apiKey);
}
