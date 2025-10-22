import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/google-genai';
import { devLocalVectorstore } from '@genkit-ai/dev-local-vectorstore';

// Configure Genkit with Google AI (Gemini)
// API key is read from GOOGLE_GENAI_API_KEY env variable
// Using Gemini 2.5 Pro for better reasoning and JSON compliance
export const ai = genkit({
  plugins: [
    googleAI({ apiKey: process.env.GOOGLE_GENAI_API_KEY || process.env.GEMINI_API_KEY }),
    devLocalVectorstore([
      {
        indexName: 'scheduleRAG',
        embedder: 'googleai/text-embedding-004',
      },
    ]),
  ],
  model: 'googleai/gemini-2.5-pro',
});
