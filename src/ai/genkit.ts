import {genkit, type GenkitOptions} from 'genkit';
import {googleAI} from '@genkit-ai/google-genai';
import { devLocalVectorstore } from '@genkit-ai/dev-local-vectorstore';

// Pobierz klucz API z env na starcie (fallback)
// Debug: Log dostępnych kluczy API
console.log('[GENKIT] Available env vars:', {
  GOOGLE_GENAI_API_KEY: !!process.env.GOOGLE_GENAI_API_KEY,
  GEMINI_API_KEY: !!process.env.GEMINI_API_KEY,
  GOOGLE_GEMINI_API_KEY: !!process.env.GOOGLE_GEMINI_API_KEY,
});

const envApiKey = process.env.GOOGLE_GENAI_API_KEY || process.env.GEMINI_API_KEY || process.env.GOOGLE_GEMINI_API_KEY;

console.log('[GENKIT] Using API key from:', 
  process.env.GOOGLE_GENAI_API_KEY ? 'GOOGLE_GENAI_API_KEY' :
  process.env.GEMINI_API_KEY ? 'GEMINI_API_KEY' :
  process.env.GOOGLE_GEMINI_API_KEY ? 'GOOGLE_GEMINI_API_KEY' :
  'NONE - THIS WILL FAIL!');

/**
 * Tworzy instancję Genkit z podanym kluczem API
 * Używane zarówno do inicjalizacji globalnej jak i dynamicznej w Server Actions
 */
function createGenkitInstance(apiKey?: string): ReturnType<typeof genkit> {
  const keyToUse = apiKey || envApiKey;
  
  console.log('[GENKIT] createGenkitInstance called with:', {
    hasApiKeyParam: !!apiKey,
    hasEnvApiKey: !!envApiKey,
    keyLength: keyToUse?.length || 0
  });

  const options: GenkitOptions = {
    plugins: [
      googleAI({ apiKey: keyToUse }),
      devLocalVectorstore([
        {
          indexName: 'scheduleRAG',
          embedder: 'googleai/gemini-embedding-001',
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
